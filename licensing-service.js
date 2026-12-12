const { machineIdSync } = require('node-machine-id');
const forge = require('node-forge');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

// --- CONFIGURATION ---
const PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA3t9RZB9zRnCE+byE4ys3
IqDTiJYSKkGtjWTvkqR/slSYXWoPQL3juhBBMkB0BawQ4kmY1VET4VxW4B3BldYj
eURGnsPTGb2C5nMN77Ig1f7TQAxFNlkAdCQ0YDuWI8N3A2JIgwFT1/w9zGYGosnt
W7E2J47qCa9Z+2VDb2p4407JXbM3DepoT3S59zyTlli2owaPhTtIeFIQgBufN3Db
RTfqMZQEn/UYc9DLiiFx91vJf3YD8mDRHYljIyJIrkEE+FcKfpqRR3C5odNOlZD+
n/H/Z5CYUjCU+H6TQGpGMGs4f+x9AsAvrUkLf51OMX4H98PsEgtkHp8NKWzcOFNd
5QIDAQAB
-----END PUBLIC KEY-----`;

const CLOCK_SKEW_TOLERANCE_MS = 60 * 60 * 1000; // 1 hour tolerance for NTP/DST

class LicensingService {
    constructor() {
        this.userDataPath = app.getPath('userData');
        this.licensePath = path.join(this.userDataPath, 'license.dat');
        this.statePath = path.join(this.userDataPath, 'license.state');
        this.publicKeyPem = PUBLIC_KEY_PEM.trim();
    }

    getKeyHash(key) {
        return crypto.createHash('sha256').update(String(key || '').trim()).digest('hex');
    }

    getHWID() {
        try {
            const id = machineIdSync({ original: true });
            return id;
        } catch (error) {
            console.error('❌ Failed to get HWID:', error);
            return 'UNKNOWN-DEVICE';
        }
    }

    _stateSecret() {
        return crypto
            .createHash('sha256')
            .update(`${this.getHWID()}::${this.publicKeyPem}`)
            .digest();
    }

    _readLastSeenAt() {
        try {
            if (!fs.existsSync(this.statePath)) return 0;
            const raw = JSON.parse(fs.readFileSync(this.statePath, 'utf8'));
            const expectedSig = crypto
                .createHmac('sha256', this._stateSecret())
                .update(String(raw.lastSeenAt))
                .digest('hex');
            if (raw.sig !== expectedSig) return Number.MAX_SAFE_INTEGER; // Tampered state file
            return Number(raw.lastSeenAt) || 0;
        } catch {
            return Number.MAX_SAFE_INTEGER;
        }
    }

    _writeLastSeenAt(tsMs) {
        try {
            const prev = fs.existsSync(this.statePath) ? this._readLastSeenAt() : 0;
            const nextTs = prev === Number.MAX_SAFE_INTEGER ? tsMs : Math.max(prev, tsMs);
            const sig = crypto
                .createHmac('sha256', this._stateSecret())
                .update(String(nextTs))
                .digest('hex');
            fs.writeFileSync(this.statePath, JSON.stringify({ lastSeenAt: nextTs, sig }));
        } catch (err) {
            console.error('Failed to write clock state:', err);
        }
    }

    _resetClockState(serverTimeIso) {
        try {
            const ts = serverTimeIso ? new Date(serverTimeIso).getTime() : Date.now();
            const safeTs = Number.isFinite(ts) ? ts : Date.now();
            const sig = crypto
                .createHmac('sha256', this._stateSecret())
                .update(String(safeTs))
                .digest('hex');
            fs.writeFileSync(this.statePath, JSON.stringify({ lastSeenAt: safeTs, sig }));
        } catch (err) {
            console.error('Failed to reset clock state:', err);
        }
    }

    verifyLicense() {
        if (!fs.existsSync(this.licensePath)) {
            return { valid: false, reason: 'LICENSE_MISSING' };
        }

        try {
            const licenseContent = fs.readFileSync(this.licensePath, 'utf8');
            const { payload, signature } = JSON.parse(licenseContent);

            const publicKey = forge.pki.publicKeyFromPem(this.publicKeyPem);
            const md = forge.md.sha256.create();
            md.update(payload, 'utf8');

            const signatureBytes = forge.util.decode64(signature);
            const verified = publicKey.verify(md.digest().bytes(), signatureBytes);

            if (!verified) {
                return { valid: false, reason: 'INVALID_SIGNATURE' };
            }

            const data = JSON.parse(payload);
            const currentHWID = this.getHWID();

            if (data.hwid !== currentHWID) {
                return { valid: false, reason: 'HARDWARE_MISMATCH' };
            }

            // Anti-clock-rollback check
            const nowMs = Date.now();
            const lastSeenAt = this._readLastSeenAt();
            if (lastSeenAt > 0 && nowMs < lastSeenAt - CLOCK_SKEW_TOLERANCE_MS) {
                return { valid: false, reason: 'CLOCK_TAMPERED', data };
            }

            // Check Expiry + Grace Period
            if (data.expiry) {
                const expiryMs = new Date(data.expiry).getTime();
                const graceDays = Number(data.graceDays ?? 7);
                const graceEndMs = expiryMs + Math.max(0, graceDays) * 86400000;

                if (nowMs > graceEndMs) {
                    return { valid: false, reason: 'LICENSE_EXPIRED', data };
                }
                if (nowMs > expiryMs) {
                    const graceDaysLeft = Math.max(1, Math.ceil((graceEndMs - nowMs) / 86400000));
                    this._writeLastSeenAt(nowMs);
                    return { valid: true, inGrace: true, graceDaysLeft, data };
                }
            }

            this._writeLastSeenAt(nowMs);
            return { valid: true, inGrace: false, data };
        } catch (error) {
            console.error('License verification error:', error);
            return { valid: false, reason: 'VERIFICATION_ERROR' };
        }
    }

    getSyncStatus() {
        const TEST_FORCE_SYNC = process.env.TEST_LICENSE_ALERT === 'GRACE_PERIOD';
        const check = this.verifyLicense();

        if (!check.valid && !TEST_FORCE_SYNC) {
            return { needsSync: true, isExpired: true, daysSinceSync: 999 };
        }

        if (TEST_FORCE_SYNC) {
            return { needsSync: true, isExpired: false, daysSinceSync: 30 };
        }

        const issuedAtMs = new Date(check.data.issuedAt).getTime();
        const nowMs = Date.now();
        const diffMs = nowMs - issuedAtMs;

        if (diffMs < -CLOCK_SKEW_TOLERANCE_MS) {
            return { needsSync: true, isExpired: true, daysSinceSync: 999 };
        }

        const diffDays = Math.max(0, Math.floor(diffMs / 86400000));

        return {
            needsSync: diffDays >= 30,
            isExpired: diffDays >= 32,
            daysSinceSync: diffDays
        };
    }

    saveLicense(signedPayload, serverTimeIso = null) {
        try {
            fs.writeFileSync(this.licensePath, JSON.stringify(signedPayload, null, 2));
            this._resetClockState(serverTimeIso || Date.now());
            return true;
        } catch (error) {
            console.error('Failed to save license:', error);
            return false;
        }
    }

    async syncWithServer() {
        if (!fs.existsSync(this.licensePath)) return false;

        try {
            const licenseContent = fs.readFileSync(this.licensePath, 'utf8');
            const { payload } = JSON.parse(licenseContent);
            const data = JSON.parse(payload);
            const { net, session } = require('electron');

            return new Promise((resolve) => {
                const directSession = session.fromPartition('persist:direct', { cache: false });
                directSession.setProxy({ proxyRules: 'direct://' });

                const request = net.request({
                    method: 'POST',
                    url: 'https://license.inzeedo.lk/sync',
                    session: directSession
                });

                request.setHeader('Content-Type', 'application/json');
                request.setHeader('User-Agent', 'Inzeedo-POS-Desktop/1.0');
                request.setHeader('X-Inzeedo-Token', 'INZEEDO_SECURE_2026_PROD');

                request.on('response', (response) => {
                    let responseData = '';
                    response.on('data', (chunk) => { responseData += chunk; });
                    response.on('end', () => {
                        try {
                            const result = JSON.parse(responseData);
                            if (result.success) {
                                this.saveLicense(result.certificate, result.serverTime);
                                console.log('🔄 License synced successfully via Native Net.');
                                resolve(true);
                            } else {
                                console.warn('⚠️ License sync rejected:', result.message);
                                resolve(false);
                            }
                        } catch {
                            resolve(false);
                        }
                    });
                });

                request.on('error', (err) => {
                    console.error('⚠️ License sync network error:', err.message);
                    resolve(false);
                });

                request.write(JSON.stringify({
                    licenseKey: data.licenseKey,
                    hwid: data.hwid,
                    role: data.role || 'server',
                    serverHwid: data.serverHwid || null
                }));
                request.end();
            });
        } catch (error) {
            console.error('⚠️ License sync error:', error.message);
            return false;
        }
    }
}

module.exports = new LicensingService();
