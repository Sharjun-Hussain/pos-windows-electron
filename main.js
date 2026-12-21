const { app, BrowserWindow, ipcMain, screen, shell, dialog, Menu } = require('electron');
const semver = require('semver');
const path = require('path');
const { fork } = require('child_process');
const fs = require('fs');
const os = require('os');
const axios = require('axios');
const mysql = require('mysql2/promise');
const userDataPath = app.getPath('userData');
const dotenvPath = app.isPackaged 
    ? path.join(userDataPath, '.env')
    : path.join(__dirname, '../backend/.env');

// Ensure .env exists in userData for production
if (app.isPackaged) {
    const templatePath = path.join(process.resourcesPath, 'backend/.env.example');
    
    if (!fs.existsSync(dotenvPath)) {
        try {
            if (fs.existsSync(templatePath)) {
                let tpl = fs.readFileSync(templatePath, 'utf8');
                tpl = tpl.replace(/^APP_PLATFORM=.*$/m, 'APP_PLATFORM=DESKTOP');
                tpl = tpl.replace(/^NODE_ENV=.*$/m, 'NODE_ENV=production');
                fs.writeFileSync(dotenvPath, tpl);
            } else {
                fs.writeFileSync(dotenvPath, 'PORT=5000\nNODE_ENV=production\nAPI_VERSION=v1\nAPP_PLATFORM=DESKTOP\n');
            }
        } catch (err) {
            console.error('Failed to initialize .env:', err);
        }
    } else {
        // Migration: enforce DESKTOP + production and append QZ_PRIVATE_KEY if missing
        try {
            let currentEnv = fs.readFileSync(dotenvPath, 'utf8');
            let changed = false;
            if (/^APP_PLATFORM=VPS/m.test(currentEnv)) {
                currentEnv = currentEnv.replace(/^APP_PLATFORM=.*$/m, 'APP_PLATFORM=DESKTOP');
                changed = true;
            }
            if (/^NODE_ENV=development/m.test(currentEnv)) {
                currentEnv = currentEnv.replace(/^NODE_ENV=.*$/m, 'NODE_ENV=production');
                changed = true;
            }
            if (changed) {
                fs.writeFileSync(dotenvPath, currentEnv);
            }
            if (!currentEnv.includes('QZ_PRIVATE_KEY') && fs.existsSync(templatePath)) {
                const templateEnv = fs.readFileSync(templatePath, 'utf8');
                const qzMatch = templateEnv.match(/QZ_PRIVATE_KEY=["']?(.+?)["']?(?:\r?\n|$)/s) || templateEnv.match(/QZ_PRIVATE_KEY=.*$/sm);
                if (qzMatch) {
                    fs.appendFileSync(dotenvPath, `\n\n${qzMatch[0]}\n`);
                    console.log('Appended missing QZ_PRIVATE_KEY to existing .env');
                }
            }
        } catch (err) {
            console.error('Failed to migrate .env:', err);
        }
    }
}
require('dotenv').config({ path: dotenvPath, override: true });

const licensingService = require('./licensing-service');

let setupWindow;
let splashWindow;
let updateModalWindow = null;
let windows = new Set();
let backendProcess;

function createSplashWindow() {
    splashWindow = new BrowserWindow({
        width: 560,
        height: 340,
        resizable: false,
        frame: false,
        transparent: true,
        center: true,
        show: false,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        }
    });

    // Pass the real app version (from package.json) so the splash badge never goes stale.
    splashWindow.loadFile('splash.html', { query: { version: app.getVersion() } });
    splashWindow.once('ready-to-show', () => {
        if (splashWindow && !splashWindow.isDestroyed()) {
            splashWindow.show();
            splashWindow.focus();
        }
    });
    return splashWindow;
}

function sendSplashStatus(message, percent) {
    if (splashWindow && !splashWindow.isDestroyed()) {
        splashWindow.webContents.send('splash-status', { message, percent });
    }
}

async function verifyClientServerPairing(serverUrl, licenseData) {
    const base = String(serverUrl || '').replace(/\/+$/, '');
    if (!base) return { paired: false, reason: 'Server URL is not configured.' };

    try {
        const res = await axios.get(`${base}/api/v1/desktop/server-identity`, { timeout: 3500 });
        const identity = res.data;
        if (!identity || !identity.desktopMode || !identity.serverHwid || !identity.keyHash) {
            return { paired: false, reason: 'Target server is not a valid CoDesk Main Server PC.' };
        }

        const localKeyHash = licensingService.getKeyHash(licenseData?.licenseKey);
        if (identity.keyHash !== localKeyHash) {
            return { paired: false, reason: 'License mismatch: The Main Server PC is running a different license key.' };
        }

        const allowedServers = Array.isArray(licenseData?.serverHwids) && licenseData.serverHwids.length
            ? licenseData.serverHwids
            : (licenseData?.serverHwid ? [licenseData.serverHwid] : []);

        if (allowedServers.length > 0 && !allowedServers.includes(identity.serverHwid)) {
            return { paired: false, reason: 'Unauthorized Server: This Server PC is not the registered Main Server for your license.' };
        }

        return { paired: true, identity };
    } catch (err) {
        if (err.response && err.response.status === 403) {
            return { paired: false, reason: err.response.data?.message || 'Connection blocked by Main Server PC security policy (LAN only).' };
        }
        // Server temporarily offline / booting — allow login retry screen without flagging mismatch
        return { paired: true, offline: true };
    }
}

async function waitForBackendReady(timeoutMs = 25000) {
    if (process.env.APP_MODE === 'client' && process.env.SERVER_URL) {
        sendSplashStatus('Verifying Main Server PC pairing...', 55);
        const check = licensingService.verifyLicense();
        if (check.valid && check.data) {
            const pairing = await verifyClientServerPairing(process.env.SERVER_URL, check.data);
            if (!pairing.paired) {
                return pairing;
            }
        }
        sendSplashStatus('Ready. Launching workspace...', 100);
        return { paired: true };
    }

    const start = Date.now();
    const port = process.env.PORT || 5000;
    const targetUrl = `http://127.0.0.1:${port}/api/v1/health`;

    sendSplashStatus('Starting local backend engine...', 25);

    while (Date.now() - start < timeoutMs) {
        try {
            await axios.get(targetUrl, {
                timeout: 1200,
                validateStatus: (status) => status >= 200 && status < 500
            });
            sendSplashStatus('Initializing database & POS services...', 75);
            await new Promise((r) => setTimeout(r, 700));
            sendSplashStatus('Ready. Launching workspace...', 100);
            await new Promise((r) => setTimeout(r, 250));
            return;
        } catch {
            const elapsed = Date.now() - start;
            const pct = Math.min(68, 25 + Math.floor((elapsed / timeoutMs) * 45));
            sendSplashStatus('Initializing database & POS services...', pct);
            await new Promise((r) => setTimeout(r, 400));
        }
    }

    sendSplashStatus('Launching workspace...', 100);
}

const UPDATE_PREFS_PATH = path.join(userDataPath, 'update-prefs.json');
const LIGHT_UPDATE_SNOOZE_MS = 24 * 60 * 60 * 1000;

function readUpdatePrefs() {
    try {
        if (!fs.existsSync(UPDATE_PREFS_PATH)) return {};
        return JSON.parse(fs.readFileSync(UPDATE_PREFS_PATH, 'utf8')) || {};
    } catch {
        return {};
    }
}

function writeUpdatePrefs(updates) {
    try {
        const next = { ...readUpdatePrefs(), ...updates };
        fs.writeFileSync(UPDATE_PREFS_PATH, JSON.stringify(next));
    } catch {
        /* ignore */
    }
}

function showUpdateModal(mainWin, { type, current, target, url }) {
    if (!mainWin || mainWin.isDestroyed()) return;
    if (updateModalWindow && !updateModalWindow.isDestroyed()) {
        updateModalWindow.focus();
        return;
    }

    const isHard = type === 'hard';
    updateModalWindow = new BrowserWindow({
        width: 480,
        height: 320,
        parent: mainWin,
        modal: true,
        resizable: false,
        frame: false,
        transparent: true,
        closable: !isHard,
        center: true,
        show: false,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        }
    });

    updateModalWindow.loadFile('update-modal.html', {
        query: { type, current, target, url }
    });
    updateModalWindow.once('ready-to-show', () => {
        if (updateModalWindow && !updateModalWindow.isDestroyed()) {
            updateModalWindow.show();
            updateModalWindow.focus();
        }
    });
    updateModalWindow.on('closed', () => {
        updateModalWindow = null;
    });
}

ipcMain.on('update-dismiss', (event, { snooze } = {}) => {
    if (snooze) {
        writeUpdatePrefs({ remindLaterUntil: Date.now() + LIGHT_UPDATE_SNOOZE_MS });
    }
    if (updateModalWindow && !updateModalWindow.isDestroyed()) {
        updateModalWindow.close();
        updateModalWindow = null;
    }
});

async function checkForAppUpdates(mainWin) {
    try {
        const updateUrl = process.env.UPDATE_CHECK_URL || 'https://pos-api-v2.inzeedo.lk/api/v1/mobile/app-version?app=desktop';
        const res = await axios.get(updateUrl, { timeout: 5000 });
        const cfg = res.data?.data || res.data || {};
        const currentVer = semver.coerce(app.getVersion());
        const minVer = cfg.minVersion ? semver.coerce(cfg.minVersion) : null;
        const latestVer = cfg.latestVersion ? semver.coerce(cfg.latestVersion) : null;
        const downloadUrl = cfg.storeUrl || 'https://pos.inzeedo.lk';

        if (!currentVer) return;

        // Hard / Mandatory Update: non-dismissible blocking modal
        if (minVer && semver.lt(currentVer, minVer)) {
            showUpdateModal(mainWin, {
                type: 'hard',
                current: currentVer.version,
                target: minVer.version,
                url: downloadUrl
            });
            return;
        }

        // Light / Soft Update: dismissible with 24h snooze
        if (latestVer && semver.lt(currentVer, latestVer)) {
            const prefs = readUpdatePrefs();
            if (prefs.remindLaterUntil && Date.now() < prefs.remindLaterUntil) {
                return;
            }
            showUpdateModal(mainWin, {
                type: 'light',
                current: currentVer.version,
                target: latestVer.version,
                url: downloadUrl
            });
        }
    } catch {
        // Offline or endpoint unreachable — allow app to run normally
    }
}

async function launchAppWithSplash() {
    createSplashWindow();
    startBackend();
    const ready = await waitForBackendReady();

    if (ready && ready.paired === false) {
        if (splashWindow && !splashWindow.isDestroyed()) {
            splashWindow.close();
            splashWindow = null;
        }
        await dialog.showMessageBox({
            type: 'error',
            title: 'Server Verification Failed',
            message: 'Unable to pair with Main Server PC',
            detail: ready.reason || 'Please reconfigure your Main Server PC connection.',
            buttons: ['OK']
        });
        createSetupWindow();
        return;
    }

    const mainWin = createWindow();
    mainWin.once('ready-to-show', () => {
        if (splashWindow && !splashWindow.isDestroyed()) {
            splashWindow.close();
            splashWindow = null;
        }
        checkForAppUpdates(mainWin);
    });
}

function createSetupWindow(mode = null) {
    setupWindow = new BrowserWindow({
        width: 900,
        height: 600,
        resizable: false,
        frame: false,
        transparent: true,
        center: true,
        show: false,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            devTools: !app.isPackaged || process.env.ELECTRON_IS_DEV === 'true',
            preload: path.join(__dirname, 'preload.js')
        }
    });

    // Use loadFile (safe for both dev & packaged builds).
    // Pass an optional query param to activate a specific mode in the UI.
    const query = { version: app.getVersion() };
    if (mode) query.mode = mode;
    const loadOptions = { query };
    setupWindow.loadFile('setup-wizard.html', loadOptions);
    setupWindow.once('ready-to-show', () => {
        setupWindow.show();
        setupWindow.focus();
    });
}

async function checkDbConfigured() {
    // Client mode: no local DB needed — just need a server URL
    if (process.env.APP_MODE === 'client') {
        return !!process.env.SERVER_URL;
    }
    if (!process.env.DB_NAME) return false;
    try {
        const connection = await mysql.createConnection({
            host: process.env.DB_HOST || '127.0.0.1',
            port: process.env.DB_PORT || 3306,
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            database: process.env.DB_NAME
        });
        await connection.end();
        return true;
    } catch (err) {
        return false;
    }
}

function updateEnv(updates) {
    try {
        let content = fs.readFileSync(dotenvPath, 'utf8');
        for (const [key, value] of Object.entries(updates)) {
            const regex = new RegExp(`^${key}=.*`, 'm');
            if (content.match(regex)) {
                content = content.replace(regex, `${key}=${value}`);
            } else {
                content += `\n${key}=${value}`;
            }
            // Manually update process.env because dotenv won't overwrite existing variables
            process.env[key] = value;
        }
        fs.writeFileSync(dotenvPath, content);
        // Reload just in case
        require('dotenv').config({ path: dotenvPath });
        return true;
    } catch (err) {
        console.error('Failed to update .env:', err);
        return false;
    }
}

function getAppPath(relativeProd, relativeDev) {
    if (app.isPackaged) {
        return path.join(process.resourcesPath, relativeProd);
    }
    return path.join(__dirname, '..', relativeDev || relativeProd);
}

function createWindow(url = null) {
    const { width, height } = screen.getPrimaryDisplay().workAreaSize;
    const isDev = !app.isPackaged || process.env.ELECTRON_IS_DEV === 'true';
    // Client mode: load from the remote server URL instead of localhost
    const baseUrl = process.env.APP_MODE === 'client' && process.env.SERVER_URL
        ? process.env.SERVER_URL
        : (isDev ? 'http://localhost:3000' : 'http://localhost:5000');
    
    const win = new BrowserWindow({
        width: width,
        height: height,
        title: "CoDesk",
        show: false,
        backgroundColor: '#f9fafb',
        webPreferences: {
            partition: 'persist:inzeedo',
            nodeIntegration: false,
            contextIsolation: true,
            devTools: isDev,
            preload: path.join(__dirname, 'preload.js')
        },
        icon: path.join(__dirname, 'assets/icon.png')
    });

    win.setMenuBarVisibility(false);
    if (!isDev) {
        Menu.setApplicationMenu(null);
    }

    // Block hard refresh shortcuts (Ctrl+R / Cmd+R / Ctrl+Shift+R / F5) in POS Windows
    // so cashiers never trigger an Electron reload flash or blank screen.
    win.webContents.on('before-input-event', (event, input) => {
        if (input.type !== 'keyDown') return;
        const key = (input.key || '').toLowerCase();
        if (((input.control || input.meta) && key === 'r') || key === 'f5') {
            event.preventDefault();
        }
    });

    const loadWithRetry = () => {
        const hash = url && url.includes('#') ? url.split('#')[1] : undefined;

        // In packaged production, load the Vite dist/index.html directly from disk
        // so navigation/reopen with HashRouter NEVER white-screens or 404s.
        if (app.isPackaged) {
            const indexPath = path.join(process.resourcesPath, 'frontend/index.html');
            win.loadFile(indexPath, hash ? { hash } : undefined).catch((err) => {
                console.error('Failed to load frontend index.html:', err);
            });
            return;
        }

        // Dev mode: load Vite dev server on 5173
        const devUrl = hash ? `http://localhost:5173/#${hash}` : 'http://localhost:5173';
        win.loadURL(devUrl).catch(() => {
            console.log('⏳ Vite dev server not ready, retrying in 500ms...');
            setTimeout(loadWithRetry, 500);
        });
    };

    win.once('ready-to-show', () => {
        if (!url) win.maximize();
        win.show();
        win.focus();
        if (isDev) {
            // ← TEMP DEBUG: open DevTools so we can see network errors on Client PCs (Dev only)
            win.webContents.openDevTools();
        }
    });

    // Handle window.open() cleanly in Electron so relative app routes (like Shift Z-Read
    // report /reports/sales/product?shift_id=...&auto_print=true) never spawn a blank
    // white "codesk-pos-windows" popup pointing to a nonexistent file:// path.
    win.webContents.setWindowOpenHandler(({ url: targetUrl }) => {
        if (!targetUrl || targetUrl === 'about:blank') {
            return {
                action: 'allow',
                overrideBrowserWindowOptions: {
                    autoHideMenuBar: true,
                    title: 'CoDesk',
                    backgroundColor: '#ffffff',
                    icon: path.join(__dirname, 'assets/icon.png')
                }
            };
        }

        try {
            const parsed = new URL(targetUrl);

            // Relative route opened from packaged file:// app (e.g. file:///C:/reports/sales/product?shift_id=...)
            if (parsed.protocol === 'file:') {
                const routePath = parsed.pathname.replace(/^\/[a-zA-Z]:/, '');
                const isStaticFile = /\.(pdf|png|jpe?g|webp|gif|svg|html?)$/i.test(routePath);
                if (!isStaticFile) {
                    const hashTarget = parsed.hash && parsed.hash.startsWith('#/')
                        ? parsed.hash
                        : `#${routePath.startsWith('/') ? '' : '/'}${routePath}${parsed.search}`;
                    createWindow(hashTarget);
                    return { action: 'deny' };
                }
                return {
                    action: 'allow',
                    overrideBrowserWindowOptions: {
                        autoHideMenuBar: true,
                        title: 'CoDesk',
                        backgroundColor: '#ffffff',
                        icon: path.join(__dirname, 'assets/icon.png')
                    }
                };
            }

            // Dev-mode relative route opened against Vite dev server
            if (
                (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') &&
                parsed.port === '5173'
            ) {
                const hashTarget = parsed.hash && parsed.hash.startsWith('#/')
                    ? parsed.hash
                    : `#${parsed.pathname}${parsed.search}`;
                createWindow(hashTarget);
                return { action: 'deny' };
            }

            // Backend uploaded files / PDFs on localhost or configured server
            const isLocalBackend =
                parsed.hostname === 'localhost' ||
                parsed.hostname === '127.0.0.1' ||
                (process.env.SERVER_URL && targetUrl.startsWith(process.env.SERVER_URL));
            if (isLocalBackend) {
                return {
                    action: 'allow',
                    overrideBrowserWindowOptions: {
                        autoHideMenuBar: true,
                        title: 'CoDesk',
                        backgroundColor: '#ffffff',
                        icon: path.join(__dirname, 'assets/icon.png')
                    }
                };
            }

            // External links open in the user's default system browser
            if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
                shell.openExternal(targetUrl);
                return { action: 'deny' };
            }
        } catch (err) {
            console.warn('Blocked invalid window.open URL:', targetUrl, err.message);
            return { action: 'deny' };
        }

        return { action: 'deny' };
    });

    loadWithRetry();

    // Context Menu Implementation
    win.webContents.on('context-menu', (event, params) => {
        const { Menu, MenuItem } = require('electron');
        const menu = new Menu();

        if (params.linkURL) {
            menu.append(new MenuItem({
                label: 'Open in New Window',
                click: () => {
                    const isDev = !app.isPackaged || process.env.ELECTRON_IS_DEV === 'true';
                    const baseUrl = isDev ? 'http://localhost:3000' : 'http://localhost:5000';
                    
                    if (params.linkURL.startsWith(baseUrl) || params.linkURL.startsWith('http://localhost') || params.linkURL.startsWith('http://127.0.0.1')) {
                        createWindow(params.linkURL);
                    } else {
                        shell.openExternal(params.linkURL);
                    }
                }
            }));
            menu.append(new MenuItem({ type: 'separator' }));
        }

        if (params.isEditable || params.selectionText.trim().length > 0) {
            if (params.editFlags.canCopy) menu.append(new MenuItem({ role: 'copy' }));
            if (params.editFlags.canPaste) menu.append(new MenuItem({ role: 'paste' }));
            if (params.editFlags.canCut) menu.append(new MenuItem({ role: 'cut' }));
            if (params.editFlags.canSelectAll) menu.append(new MenuItem({ role: 'selectAll' }));
        }

        if (menu.items.length > 0) {
            menu.popup({ window: win });
        }
    });

    win.on('closed', function () {
        windows.delete(win);
    });

    windows.add(win);
    return win;
}

function startBackend() {
    // Client mode: the backend runs on the remote server — don't start a local one
    if (process.env.APP_MODE === 'client') {
        console.log('ℹ️  Client mode: skipping local backend start.');
        return;
    }

    const licenseCheck = licensingService.verifyLicense();
    if (licenseCheck.valid && licenseCheck.data?.role === 'client') {
        console.error('🚫 Blocked local backend start: License is registered as a Client Terminal.');
        return;
    }

    console.log("🚀 Starting Inzeedo POS Backend...");
    const backendPath = getAppPath('backend/server.js');

    const nodeModulesPath = app.isPackaged 
        ? path.join(process.resourcesPath, 'app.asar/node_modules')
        : path.join(__dirname, 'node_modules');

    backendProcess = fork(backendPath, [], {
        cwd: getAppPath('backend'),
        env: {
            ...process.env,
            NODE_PATH: nodeModulesPath,
            NODE_ENV: 'production',
            ELECTRON_RUNNING: 'true',
            APP_PLATFORM: 'DESKTOP',
            APP_MODE: process.env.APP_MODE || 'server',
            USER_DATA_PATH: userDataPath,
            DESKTOP_HWID: licensingService.getHWID(),
            LOG_DIR: path.join(app.getPath('userData'), 'logs'),
            UPLOAD_PATH: path.join(app.getPath('userData'), 'uploads')
        },
        silent: false
    });

    backendProcess.on('exit', (code) => {
        console.log(`Backend process exited with code ${code}`);
    });
}

// --- IPC HANDLERS ---
ipcMain.on('set-theme-background', (event, isDark) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win && !win.isDestroyed()) {
        win.setBackgroundColor(isDark ? '#0f0f11' : '#f9fafb');
    }
});

ipcMain.handle('get-hwid', () => {
    return licensingService.getHWID();
});

ipcMain.handle('get-license-info', () => {
    const check = licensingService.verifyLicense();
    return check.valid ? check.data : null;
});

let pendingLicenseAlerts = [];
ipcMain.handle('get-license-alerts', () => {
    return pendingLicenseAlerts;
});
ipcMain.handle('clear-license-alerts', () => {
    pendingLicenseAlerts = [];
});

// --- ACTIVATION FLOW ---
ipcMain.on('get-server-url', (event) => {
    event.returnValue = process.env.APP_MODE === 'client' && process.env.SERVER_URL 
        ? process.env.SERVER_URL 
        : 'http://127.0.0.1:5000';
});

ipcMain.handle('activate-license', async (event, payload) => {
    const licenseKey = typeof payload === 'string' ? payload : payload?.licenseKey;
    const role = typeof payload === 'object' && payload?.role === 'client' ? 'client' : 'server';
    const serverHwid = typeof payload === 'object' ? (payload?.serverHwid || null) : null;
    const hwid = licensingService.getHWID();
    const { net, session } = require('electron');

    return new Promise((resolve) => {
        console.log(`📡 Sending Native Secure Request (${role}) to: https://license.inzeedo.lk/activate`);
        
        // Force direct connection for this request to bypass proxies
        const directSession = session.fromPartition('persist:direct', { cache: false });
        directSession.setProxy({ proxyRules: 'direct://' });

        const request = net.request({
            method: 'POST',
            url: 'https://license.inzeedo.lk/activate',
            session: directSession
        });

        request.setHeader('Content-Type', 'application/json');
        request.setHeader('User-Agent', 'Inzeedo-POS-Desktop/1.0');
        request.setHeader('X-Inzeedo-Token', 'INZEEDO_SECURE_2026_PROD');

        request.on('response', (response) => {
            let data = '';
            response.on('data', (chunk) => { data += chunk; });
            response.on('end', () => {
                try {
                    const result = JSON.parse(data);
                    if (result.success) {
                        licensingService.saveLicense(result.certificate, result.serverTime);
                        resolve({ success: true, certificate: result.certificate });
                    } else {
                        resolve({ success: false, message: result.message, code: result.code });
                    }
                } catch (e) {
                    resolve({ success: false, message: 'Invalid server response.' });
                }
            });
        });

        request.on('error', (error) => {
            console.error('--- NATIVE NETWORK ERROR ---', error);
            resolve({ success: false, message: `Connection failed: ${error.message}` });
        });

        const os = require('os');
        request.write(JSON.stringify({ licenseKey, hwid, deviceLabel: os.hostname(), role, serverHwid }));
        request.end();
    });
});

ipcMain.handle('sync-license', async () => {
    console.log('🔄 IPC Request: sync-license');
    // Use the boolean return value directly — avoids TEST_FORCE_SYNC interference
    const synced = await licensingService.syncWithServer();
    console.log('🔄 Sync result:', synced ? 'SUCCESS' : 'FAILED');
    return { success: synced };
});

ipcMain.handle('test-db-connection', async (event, config) => {
    try {
        const connection = await mysql.createConnection({
            host: config.host,
            port: config.port,
            user: config.user,
            password: config.password
        });
        await connection.end();
        return { success: true };
    } catch (err) {
        return { success: false, message: err.message };
    }
});

ipcMain.handle('get-printers', async (event) => {
    return await event.sender.getPrintersAsync();
});

let printPreviewWindow = null;
let printPreviewSourceContents = null;
let printTemplateWorkerWindow = null;
let printPreviewTempHtml = null;
let printPreviewDocTitle = 'Document';

function buildPdfOptions(opts = {}) {
    const marginPreset = opts.marginsType || 'default';
    const marginVal = marginPreset === 'none' ? 0 : marginPreset === 'minimum' ? 0.2 : 0.4;
    return {
        landscape: Boolean(opts.landscape),
        pageSize: opts.pageSize || 'A4',
        printBackground: opts.printBackground !== false,
        preferCSSPageSize: false,
        margins: {
            top: marginVal,
            bottom: marginVal,
            left: marginVal,
            right: marginVal
        }
    };
}

async function applyTemplatePageOverride(contents, opts = {}) {
    if (!contents || contents.isDestroyed()) return;
    if (!printTemplateWorkerWindow || contents !== printTemplateWorkerWindow.webContents) return;
    const pageSize = String(opts.pageSize || 'A4').replace(/[^a-zA-Z0-9]/g, '') || 'A4';
    const orient = opts.landscape ? 'landscape' : 'portrait';
    const isLandscape = Boolean(opts.landscape);
    await contents.executeJavaScript(`
        (() => {
            let styleEl = document.getElementById('__codesk_page_override');
            if (!styleEl) {
                styleEl = document.createElement('style');
                styleEl.id = '__codesk_page_override';
                document.body.appendChild(styleEl);
            }
            styleEl.textContent = '@page { size: ${pageSize} ${orient}; }';
            document.querySelectorAll('[style*="210mm"], [style*="297mm"]').forEach((el) => {
                if (el.dataset.origW === undefined) el.dataset.origW = el.style.width || '';
                if (el.dataset.origH === undefined) el.dataset.origH = el.style.minHeight || '';
                if (${isLandscape}) {
                    el.style.width = '100%';
                    el.style.minHeight = 'auto';
                } else {
                    el.style.width = el.dataset.origW;
                    el.style.minHeight = el.dataset.origH;
                }
            });
        })();
    `).catch(() => {});
}

function cleanupPrintPreviewResources() {
    if (printTemplateWorkerWindow && !printTemplateWorkerWindow.isDestroyed()) {
        printTemplateWorkerWindow.destroy();
    }
    printTemplateWorkerWindow = null;
    printPreviewSourceContents = null;
    if (printPreviewTempHtml) {
        try { fs.unlinkSync(printPreviewTempHtml); } catch { /* ignore */ }
        printPreviewTempHtml = null;
    }
}

function injectBaseHref(html, baseHref) {
    if (!baseHref || /<base\s/i.test(html)) return html;
    const baseTag = `<base href="${String(baseHref).replace(/"/g, '&quot;')}" />`;
    if (/<head[^>]*>/i.test(html)) {
        return html.replace(/<head([^>]*)>/i, `<head$1>${baseTag}`);
    }
    return `<!doctype html><html><head>${baseTag}</head><body>${html}</body></html>`;
}

ipcMain.handle('open-print-preview', async (event, payload = {}) => {
    const callerContents = event.sender;
    const parentWin = BrowserWindow.fromWebContents(callerContents);

    if (printPreviewWindow && !printPreviewWindow.isDestroyed()) {
        printPreviewWindow.close();
    }
    cleanupPrintPreviewResources();

    const docTitle = payload?.title || callerContents.getTitle() || 'Document Preview';
    printPreviewDocTitle = docTitle;
    const printersPromise = callerContents.getPrintersAsync().catch(() => []);

    if (payload?.html) {
        const preparedHtml = injectBaseHref(payload.html, payload.baseHref);
        const tmpFile = path.join(os.tmpdir(), `codesk-print-${Date.now()}.html`);
        fs.writeFileSync(tmpFile, preparedHtml, 'utf8');
        printPreviewTempHtml = tmpFile;

        printTemplateWorkerWindow = new BrowserWindow({
            show: false,
            width: 1024,
            height: 768,
            webPreferences: {
                nodeIntegration: false,
                contextIsolation: true
            }
        });

        await new Promise((resolve) => {
            printTemplateWorkerWindow.webContents.once('did-finish-load', () => {
                setTimeout(resolve, 120);
            });
            printTemplateWorkerWindow.loadFile(tmpFile);
        });

        printPreviewSourceContents = printTemplateWorkerWindow.webContents;
    } else {
        printPreviewSourceContents = callerContents;
    }

    const [printers, pdfBuffer] = await Promise.all([
        printersPromise,
        printPreviewSourceContents.printToPDF(buildPdfOptions({})).catch(() => null)
    ]);

    printPreviewWindow = new BrowserWindow({
        width: 1020,
        height: 740,
        minWidth: 760,
        minHeight: 540,
        parent: parentWin || undefined,
        modal: Boolean(parentWin),
        title: `Print Preview — ${docTitle}`,
        autoHideMenuBar: true,
        show: false,
        icon: path.join(__dirname, 'assets/icon.png'),
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        }
    });

    printPreviewWindow.setMenuBarVisibility(false);
    printPreviewWindow.loadFile(path.join(__dirname, 'print-preview.html'));

    printPreviewWindow.webContents.once('did-finish-load', () => {
        if (!printPreviewWindow || printPreviewWindow.isDestroyed()) return;
        printPreviewWindow.webContents.send('print-preview-init', {
            title: docTitle,
            printers,
            bytes: pdfBuffer ? new Uint8Array(pdfBuffer) : null
        });
        printPreviewWindow.show();
        printPreviewWindow.focus();
    });

    printPreviewWindow.on('closed', () => {
        printPreviewWindow = null;
        cleanupPrintPreviewResources();
    });

    return { success: true };
});

ipcMain.handle('render-print-preview-pdf', async (_event, opts = {}) => {
    if (!printPreviewSourceContents || printPreviewSourceContents.isDestroyed()) {
        return { success: false, message: 'Source document is no longer available.' };
    }
    try {
        await applyTemplatePageOverride(printPreviewSourceContents, opts);
        const pdfBuffer = await printPreviewSourceContents.printToPDF(buildPdfOptions(opts));
        return { success: true, bytes: new Uint8Array(pdfBuffer) };
    } catch (err) {
        return { success: false, message: err.message };
    }
});

ipcMain.handle('execute-print-job', async (_event, opts = {}) => {
    if (!printPreviewSourceContents || printPreviewSourceContents.isDestroyed()) {
        return { success: false, message: 'Source document is no longer available.' };
    }

    await applyTemplatePageOverride(printPreviewSourceContents, opts);

    if (opts.deviceName === '__SAVE_PDF__') {
        try {
            const now = new Date();
            const todayStr = `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;
            let baseName = (printPreviewDocTitle || printPreviewSourceContents.getTitle() || 'Document')
                .replace(/[<>:"/\\|?*]+/g, ' ')
                .replace(/_/g, ' ')
                .replace(/\s+/g, ' ')
                .trim() || 'Document';
            if (!/\([^)]+\)$/.test(baseName)) {
                baseName = `${baseName} (${todayStr})`;
            }
            const saveRes = await dialog.showSaveDialog(printPreviewWindow || undefined, {
                title: 'Save as PDF',
                defaultPath: `${baseName}.pdf`,
                filters: [{ name: 'PDF Document', extensions: ['pdf'] }]
            });
            if (saveRes.canceled || !saveRes.filePath) {
                return { success: false, cancelled: true };
            }
            const pdfBuffer = await printPreviewSourceContents.printToPDF(buildPdfOptions(opts));
            fs.writeFileSync(saveRes.filePath, pdfBuffer);
            if (printPreviewWindow && !printPreviewWindow.isDestroyed()) {
                printPreviewWindow.close();
            }
            return { success: true, filePath: saveRes.filePath };
        } catch (err) {
            return { success: false, message: err.message };
        }
    }

    return new Promise((resolve) => {
        printPreviewSourceContents.print({
            silent: true,
            deviceName: opts.deviceName || '',
            copies: Math.max(1, Number(opts.copies) || 1),
            landscape: Boolean(opts.landscape),
            pageSize: opts.pageSize || 'A4',
            printBackground: opts.printBackground !== false,
            color: opts.color !== false,
            margins: { marginType: opts.marginsType || 'default' }
        }, (success, failureReason) => {
            if (success && printPreviewWindow && !printPreviewWindow.isDestroyed()) {
                printPreviewWindow.close();
            }
            if (success) resolve({ success: true });
            else resolve({ success: false, message: failureReason || 'Print failed.' });
        });
    });
});

ipcMain.handle('open-system-print-dialog', async () => {
    const target = printPreviewSourceContents;
    if (printPreviewWindow && !printPreviewWindow.isDestroyed()) {
        printPreviewWindow.close();
    }
    if (target && !target.isDestroyed()) {
        target.print({ silent: false, printBackground: true });
    }
    return { success: true };
});

ipcMain.handle('print-silent', async (event, { html, printerName, options = {} }) => {
    const workerWindow = new BrowserWindow({
        show: false,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        }
    });

    workerWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);

    return new Promise((resolve) => {
        workerWindow.webContents.on('did-finish-load', () => {
            workerWindow.webContents.print({
                silent: true,
                deviceName: printerName || '',
                printBackground: true,
                margins: { marginType: 'none' },
                ...options
            }, (success, failureReason) => {
                workerWindow.close();
                if (success) resolve({ success: true });
                else resolve({ success: false, message: failureReason });
            });
        });
    });
});

ipcMain.handle('run-setup-wizard', async (event, data) => {
    try {
        // ── CLIENT MODE: just save the remote server URL ────────────────────
        if (data.mode === 'client') {
            updateEnv({ APP_MODE: 'client', SERVER_URL: data.serverUrl });
            console.log(`✅ Client mode configured. Server URL: ${data.serverUrl}`);
            return { success: true };
        }

        // ── SERVER MODE (default): full DB + bootstrap setup ─────────────────
        updateEnv({ APP_MODE: 'server' });

        // 1. Update .env with the new DB credentials
        updateEnv({
            DB_HOST: data.db.host,
            DB_PORT: data.db.port,
            DB_NAME: data.db.name,
            DB_USER: data.db.user,
            DB_PASSWORD: data.db.pass
        });

        // 2. Pre-check: Try to connect and create the database if it doesn't exist
        try {
            const preConn = await mysql.createConnection({
                host: data.db.host,
                port: data.db.port,
                user: data.db.user,
                password: data.db.pass
            });
            await preConn.query(`CREATE DATABASE IF NOT EXISTS \`${data.db.name}\``);
            await preConn.end();
            console.log(`✅ Database "${data.db.name}" verified/created on ${data.db.host}`);
        } catch (preErr) {
            console.error('❌ Pre-connection failed:', preErr.message);
            return { success: false, message: `Cannot connect to MySQL: ${preErr.message}` };
        }

        // 3. Run Bootstrap Script — capture stdout/stderr to surface real errors
        const bootstrapPath = getAppPath('backend/scripts/bootstrap-db.js');
        console.log('🌱 Running Bootstrap Setup:', bootstrapPath);

        const nodeModulesPath = app.isPackaged
            ? path.join(process.resourcesPath, 'app.asar/node_modules')
            : path.join(__dirname, 'node_modules');

        return new Promise((resolve) => {
            let errorOutput = '';

            const child = fork(bootstrapPath, [], {
                cwd: getAppPath('backend'),
                silent: true,
                env: {
                    ...process.env,
                    NODE_PATH: nodeModulesPath,
                    APP_PLATFORM: 'DESKTOP',
                    USER_DATA_PATH: userDataPath,
                    DESKTOP_HWID: licensingService.getHWID(),
                    LOG_DIR: path.join(app.getPath('userData'), 'logs'),
                    UPLOAD_PATH: path.join(app.getPath('userData'), 'uploads')
                }
            });

            // Pipe child stdout to parent console so we still see logs
            child.stdout.on('data', (data) => {
                const msg = data.toString();
                process.stdout.write(msg);
            });

            // Capture stderr to show real errors in the UI
            child.stderr.on('data', (data) => {
                const msg = data.toString();
                process.stderr.write(msg);
                errorOutput += msg;
            });

            child.on('exit', (code) => {
                if (code === 0) {
                    resolve({ success: true });
                } else {
                    // Extract the most useful part of the error for display
                    const shortError = errorOutput
                        .split('\n')
                        .find(l => l.includes('Error') || l.includes('error') || l.includes('denied') || l.includes('ECONNREFUSED'))
                        || errorOutput.slice(0, 300)
                        || `Bootstrap failed (exit code ${code})`;

                    console.error('❌ Bootstrap error output:', errorOutput);
                    resolve({ success: false, message: shortError.trim() });
                }
            });
        });
    } catch (err) {
        return { success: false, message: err.message };
    }
});

ipcMain.handle('test-server-connection', async (event, url) => {
    try {
        const base = String(url || '').trim().replace(/\/+$/, '');
        const identityUrl = `${base}/api/v1/desktop/server-identity`;
        console.log(`🔍 Testing Main Server identity: ${identityUrl}`);
        const response = await axios.get(identityUrl, { timeout: 5000 });
        const identity = response.data;
        if (identity && identity.desktopMode && identity.serverHwid && identity.keyHash) {
            return { success: true, serverIdentity: identity };
        }
        return { success: false, message: 'Target host is not an active CoDesk Main Server PC.' };
    } catch (err) {
        if (err.response) {
            const msg = err.response.data?.message || `Server rejected connection (HTTP ${err.response.status}).`;
            return { success: false, message: msg };
        }
        return { success: false, message: `Could not reach Main Server PC: ${err.message}` };
    }
});

ipcMain.on('activation-complete', async () => {
    // Check DB first to avoid a moment with no windows open
    const dbOk = await checkDbConfigured();
    
    // Store references to old window
    const oldSetupWindow = setupWindow;

    // Clear global so it doesn't get accidentally closed if we just recreated it
    setupWindow = null;
    
    if (!dbOk) {
        createSetupWindow();
    } else {
        launchAppWithSplash();
    }

    // Close the old window only after the next window is initiated
    if (oldSetupWindow) {
        oldSetupWindow.close();
    }
});

ipcMain.on('open-external', (event, url) => {
    shell.openExternal(url);
});

ipcMain.on('open-new-window', (event, url) => {
    createWindow(url);
});

ipcMain.on('exit-app', () => {
    app.quit();
});

// --- APP LIFECYCLE ---
app.whenReady().then(async () => {
    if (process.argv.includes('--setup')) {
        createSetupWindow();
        return;
    }
    if (process.argv.includes('--splash')) {
        createSplashWindow();
        return;
    }

    const check = licensingService.verifyLicense();

    if (check.valid) {
        console.log('✅ License Verified for HWID:', check.data.hwid);
        
        // 30-Day Mandatory Sync Check
        const syncStatus = licensingService.getSyncStatus();
        if (syncStatus.needsSync) {
            console.log(`⚠️ License sync required (${syncStatus.daysSinceSync} days since last check)`);
            
            // Try to sync silently first
            await licensingService.syncWithServer();
            const afterSyncStatus = licensingService.getSyncStatus();
            
            if (afterSyncStatus.isExpired) {
                console.log('❌ Silent sync failed and grace period over. Mandatory online check required.');
                createSetupWindow('sync');
                return;
            } else if (afterSyncStatus.needsSync) {
                const daysLeft = 32 - afterSyncStatus.daysSinceSync;
                console.log(`⚠️ Background sync failed. Offline grace period active (${daysLeft} days remaining).`);
                pendingLicenseAlerts.push({
                    type: 'warning',
                    title: 'Internet Connection Required Soon',
                    message: `Your system has been offline for ${afterSyncStatus.daysSinceSync} days. You must connect to the internet within ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} to verify your license, otherwise the system will be locked.`
                });
            } else {
                console.log('✅ Background sync successful.');
            }
        }

        // Native Expiry / Grace Alert
        if (check.inGrace) {
            pendingLicenseAlerts.push({
                type: 'warning',
                title: 'Subscription Expired — Grace Period',
                message: `Your subscription has expired. You have ${check.graceDaysLeft} grace ${check.graceDaysLeft === 1 ? 'day' : 'days'} remaining before the terminal locks. Please renew online.`
            });
        } else if (check.data && check.data.expiry) {
            const expiryDate = new Date(check.data.expiry);
            const daysToExpiry = Math.ceil((expiryDate - new Date()) / (1000 * 60 * 60 * 24));
            
            if (daysToExpiry > 0 && daysToExpiry <= 7) {
                pendingLicenseAlerts.push({
                    type: 'info',
                    title: 'Subscription Expiring Soon',
                    message: `Your software subscription will expire in ${daysToExpiry} ${daysToExpiry === 1 ? 'day' : 'days'}. Please ensure your payment is up to date on the cloud dashboard.`
                });
            }
        }

        // Role enforcement: A Client Terminal certificate cannot boot as a Server PC
        if (check.data?.role === 'client' && process.env.APP_MODE !== 'client') {
            console.log('⚠️ Client Terminal certificate requires Client mode. Opening Setup Wizard...');
            createSetupWindow();
            return;
        }

        const dbOk = await checkDbConfigured();
        if (dbOk) {
            launchAppWithSplash();
        } else {
            console.log('⚠️  Database not configured. Launching Setup Wizard...');
            createSetupWindow();
        }
    } else {
        console.log('❌ License Check Failed:', check.reason);
        
        // --- EMERGENCY SEAMLESS RENEWAL / CLOCK REPAIR ---
        // If local license hit timestamp expiry or system clock was rolled back,
        // attempt a seamless online sync before locking out to the wizard.
        if (check.reason === 'LICENSE_EXPIRED' || check.reason === 'CLOCK_TAMPERED') {
            console.log(`⚠️ ${check.reason}. Attempting online cloud sync...`);
            const synced = await licensingService.syncWithServer();
            if (synced) {
                const recheck = licensingService.verifyLicense();
                if (recheck.valid) {
                    console.log('✅ Cloud sync successful. License verified!');
                    const dbOk = await checkDbConfigured();
                    if (dbOk) {
                        launchAppWithSplash();
                    } else {
                        createSetupWindow();
                    }
                    return;
                }
            }
            if (check.reason === 'CLOCK_TAMPERED') {
                createSetupWindow('sync');
                return;
            }
            console.log('❌ Emergency sync failed or license is still expired on the cloud.');
        }

        createSetupWindow();
    }

    app.on('activate', async function () {
        if (windows.size === 0) {
            const check = licensingService.verifyLicense();
            if (check.valid) {
                const dbOk = await checkDbConfigured();
                if (dbOk) createWindow();
                else createSetupWindow();
            } else {
                createSetupWindow();
            }
        }
    });
});

app.on('window-all-closed', function () {
    if (process.platform !== 'darwin') {
        if (backendProcess) backendProcess.kill();
        app.quit();
    }
});

process.on('exit', () => {
    if (backendProcess) backendProcess.kill();
});
