import { useState, useEffect, useCallback } from 'react';
import { hardwareService } from '@/lib/qz-service';
import { toast } from 'sonner';

/**
 * useHardware Hook
 * Manages printer selection and hardware actions (print/kick).
 */
export const useHardware = () => {
  const [isReady, setIsReady] = useState(false);
  const [selectedPrinter, setSelectedPrinter] = useState(null);
  const [selectedScalePort, setSelectedScalePort] = useState(null);
  const [selectedDisplayPort, setSelectedDisplayPort] = useState(null);
  const [currentWeight, setCurrentWeight] = useState(0);
  const [isConnecting, setIsConnecting] = useState(false);

  // Connect (and reconnect) to the hardware service.
  // Exposed as `connect` so callers can retry without reloading the app.
  const connect = useCallback(async () => {
    setIsConnecting(true);
    try {
      const connected = await hardwareService.connect();
      setIsReady(connected);

      if (connected) {
        // Load saved devices, falling back to OS default printer if none saved
        const savedPrinter = localStorage.getItem("pos_selected_printer");
        let found = savedPrinter ? await hardwareService.findPrinter(savedPrinter) : null;
        if (!found) {
          found = await hardwareService.getDefaultPrinter();
        }
        if (found) setSelectedPrinter(found);

        setSelectedScalePort(localStorage.getItem("pos_selected_scale_port"));
        setSelectedDisplayPort(localStorage.getItem("pos_selected_display_port"));
      }

      return connected;
    } catch (err) {
      console.error("[Hardware] Connection attempt failed:", err);
      setIsReady(false);
      return false;
    } finally {
      setIsConnecting(false);
    }
  }, []);

  // Initialize connection on mount & sync printer changes across components
  useEffect(() => {
    connect();

    const syncPrinter = (e) => {
      if (e.type === "storage" && e.key && e.key !== "pos_selected_printer") return;
      const name = localStorage.getItem("pos_selected_printer");
      if (name) {
        hardwareService.findPrinter(name).then((p) => {
          if (p) setSelectedPrinter(p);
        });
      }
    };
    window.addEventListener("pos-printer-changed", syncPrinter);
    window.addEventListener("storage", syncPrinter);
    return () => {
      window.removeEventListener("pos-printer-changed", syncPrinter);
      window.removeEventListener("storage", syncPrinter);
    };
  }, [connect]);

  /**
   * Resolve active printer dynamically (handles uninitialized state, cross-component selection, or OS default)
   */
  const resolvePrinter = useCallback(async () => {
    if (selectedPrinter) return selectedPrinter;
    const connected = isReady || (await hardwareService.connect());
    if (!connected) return null;

    const savedPrinter = localStorage.getItem("pos_selected_printer");
    let found = savedPrinter ? await hardwareService.findPrinter(savedPrinter) : null;
    if (!found) {
      found = await hardwareService.getDefaultPrinter();
    }
    if (found) {
      setSelectedPrinter(found);
      return found;
    }
    return null;
  }, [selectedPrinter, isReady]);

  /**
   * Device Selectors
   */
  const pickPrinter = useCallback(async (name) => {
    const printer = await hardwareService.findPrinter(name);
    if (printer) {
      setSelectedPrinter(printer);
      localStorage.setItem("pos_selected_printer", name);
      window.dispatchEvent(new Event("pos-printer-changed"));
      toast.success(`Printer "${name}" selected`);
    }
    return printer;
  }, []);

  const pickScalePort = useCallback((port) => {
    setSelectedScalePort(port);
    localStorage.setItem("pos_selected_scale_port", port);
    toast.success(`Scale port "${port}" selected`);
  }, []);

  const pickDisplayPort = useCallback((port) => {
    setSelectedDisplayPort(port);
    localStorage.setItem("pos_selected_display_port", port);
    toast.success(`Display port "${port}" selected`);
  }, []);

  /**
   * Action: Scale Reading
   */
  const startScaleListening = useCallback(async () => {
    if (!selectedScalePort) return;
    await hardwareService.readScale(selectedScalePort, (weight) => {
      setCurrentWeight(weight);
    });
  }, [selectedScalePort]);

  const stopScaleListening = useCallback(async () => {
    if (!selectedScalePort) return;
    await hardwareService.closeSerial(selectedScalePort);
  }, [selectedScalePort]);

  /**
   * Action: Customer Display
   */
  const updateDisplay = useCallback(async (line1, line2) => {
    if (!selectedDisplayPort) return;
    await hardwareService.updateDisplay(selectedDisplayPort, line1, line2);
  }, [selectedDisplayPort]);

  /**
   * Action: Open Cash Drawer
   */
  const openDrawer = useCallback(async () => {
    const targetPrinter = await resolvePrinter();
    if (!targetPrinter) {
      console.warn("[Hardware] No printer selected for cash drawer");
      return;
    }
    await hardwareService.openCashDrawer(targetPrinter);
  }, [resolvePrinter]);

  /**
   * Action: Print Receipt
   */
  const printReceipt = useCallback(async (html) => {
    const targetPrinter = await resolvePrinter();
    if (!targetPrinter) {
      toast.error("No printer selected. Please configure hardware settings.");
      return false;
    }
    try {
      const fullHtml = `
        <html>
          <head>
            <meta charset="utf-8">
            <style>
              body { 
                margin: 0; 
                padding: 0; 
                font-family: monospace; 
                color: black; 
                background: white; 
                text-transform: uppercase; 
              }
              /* Fallback basic grid layout if CDN is slow */
              .flex { display: flex; }
              .justify-between { justify-content: space-between; }
              .text-center { text-align: center; }
              .text-right { text-align: right; }
              .text-left { text-align: left; }
              .font-bold { font-weight: bold; }
              .font-black { font-weight: 900; }
              .w-full { width: 100%; }
              table { width: 100%; border-collapse: collapse; }
            </style>
            <link href="https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css" rel="stylesheet">
          </head>
          <body>${html}</body>
        </html>
      `;
      await hardwareService.printHTML(targetPrinter, fullHtml);
      return true;
    } catch (err) {
      toast.error(`Printing failed: ${err.message || err}`);
      return false;
    }
  }, [resolvePrinter]);

  /**
   * Action: Print Raw Receipt (ESC/POS)
   */
  const printRawReceipt = useCallback(async (buffer) => {
    const targetPrinter = await resolvePrinter();
    if (!targetPrinter) {
      toast.error("No printer selected. Please configure hardware settings.");
      return false;
    }
    try {
      await hardwareService.printRaw(targetPrinter, buffer);
      return true;
    } catch (err) {
      toast.error(`Raw printing failed: ${err.message || err}`);
      return false;
    }
  }, [resolvePrinter]);

  return {
    isReady,
    isConnecting,
    connect,
    selectedPrinter,
    selectedScalePort,
    selectedDisplayPort,
    currentWeight,
    pickPrinter,
    pickScalePort,
    pickDisplayPort,
    startScaleListening,
    stopScaleListening,
    updateDisplay,
    openDrawer,
    printReceipt,
    printRawReceipt
  };
};
