const { contextBridge, ipcRenderer, webFrame } = require('electron');

contextBridge.exposeInMainWorld(
    "api", {
        // Core functions for Activation & Setup
        getHWID: () => ipcRenderer.invoke('get-hwid'),
        activateLicense: (payload) => ipcRenderer.invoke('activate-license', payload),
        activationComplete: () => ipcRenderer.send('activation-complete'),
        exitApp: () => ipcRenderer.send('exit-app'),
        getLicenseInfo: () => ipcRenderer.invoke('get-license-info'),
        getLicenseAlerts: () => ipcRenderer.invoke('get-license-alerts'),
        getServerUrl: () => ipcRenderer.sendSync('get-server-url'),
        
        // Database Setup
        testDbConnection: (config) => ipcRenderer.invoke('test-db-connection', config),
        runSetupWizard: (data) => ipcRenderer.invoke('run-setup-wizard', data),
        testServerConnection: (url) => ipcRenderer.invoke('test-server-connection', url),
        syncLicense: () => ipcRenderer.invoke('sync-license'),
        
        // Printing
        getPrinters: () => ipcRenderer.invoke('get-printers'),
        printSilent: (data) => ipcRenderer.invoke('print-silent', data),
        openPrintPreview: (payload) => ipcRenderer.invoke('open-print-preview', payload),
        renderPrintPreviewPdf: (opts) => ipcRenderer.invoke('render-print-preview-pdf', opts),
        executePrintJob: (opts) => ipcRenderer.invoke('execute-print-job', opts),
        openSystemPrintDialog: () => ipcRenderer.invoke('open-system-print-dialog'),
        
        // Zoom
        setZoomFactor: (factor) => {
            const clamped = Math.min(2, Math.max(0.5, Number(factor) || 1));
            webFrame.setZoomFactor(clamped);
        },

        openNewWindow: (url) => ipcRenderer.send('open-new-window', url),
        setThemeBackground: (isDark) => ipcRenderer.send('set-theme-background', Boolean(isDark)),
        
        // Generic channels
        send: (channel, data) => {
            let validChannels = ["toMain", "activation-complete", "open-external", "exit-app", "open-new-window", "update-dismiss"];
            if (validChannels.includes(channel)) {
                ipcRenderer.send(channel, data);
            }
        },
        receive: (channel, func) => {
            let validChannels = ["fromMain", "splash-status", "print-preview-init"];
            if (validChannels.includes(channel)) {
                ipcRenderer.on(channel, (event, ...args) => func(...args));
            }
        }
    }
);
