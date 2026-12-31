"use client";
import { pageTitle } from "@/config/brand";

import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useTransition,
  useMemo,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import { useSession } from "next-auth/react";
import { useReactToPrint } from "react-to-print";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { useSettingsStore } from "@/store/useSettingsStore";
import { useDebounce } from "@/hooks/useDebounce";
import { useBeep } from "@/hooks/use-beep";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useHardware } from "./hooks/useHardware";
import { useTranslation } from "@/hooks/useTranslation";
import { useShift } from "@/app/hooks/swr/useShift";
import { useThemeTransition } from "@/hooks/use-theme-transition";

import { Button } from "@/components/ui/button";
import SerialEntryDialog from "@/components/pos/components/SerialEntryDialog";
import { MonitorX } from "lucide-react";
import { toast } from "sonner";

import { usePosData } from "./hooks/usePosData";
import { usePosCart } from "./hooks/usePosCart";
import { usePosActions } from "./hooks/usePosActions";
import { ProductGrid } from "./components/ProductGrid";
import { HeldSalesPanel } from "./components/HeldSalesPanel";
import { CartPanel } from "./components/CartPanel";
import { CheckoutPanel } from "./components/CheckoutPanel";
import {
  HoldListDialog,
  SaleListDialog,
  StockCheckDialog,
  OutOfStockWarningDialog,
  ReturnDialogWrapper,
  SaleDetailWrapper,
  VariantSelectorDialog,
  PaymentDialog,
} from "./components/PosDialogs";
import { ReceiptTemplate } from "./ReceiptTemplate";
import { InvoiceA4Template } from "./InvoiceA4Template";
import { ShiftManagerDialog } from "./components/ShiftManagerDialog";
import BatchSelectorDialog from "./components/BatchSelectorDialog";
import Calculator from "./components/Calculator";
import { PosHeader } from "./components/PosHeader";
import { UtilitySidebar } from "./components/UtilitySidebar";
import { SalesReturnModal } from "./components/SalesReturnModal";
import { db } from "@/lib/indexedDB/db";
import { useLiveQuery } from "dexie-react-hooks";
import { customModule } from "@/lib/moduleOverrides";

export default function RetailPosPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryDiningType = searchParams ? searchParams.get("dining_type") : null;
  const queryTableId = searchParams
    ? searchParams.get("dining_table_id")
    : null;
  const queryTableNum = searchParams ? searchParams.get("table_number") : null;
  const querySaleId = searchParams ? searchParams.get("sale_id") : null;
  const { theme, setTheme } = useTheme();
  const { data: nextAuthSession } = useSession();
  const {
    receipt: receiptSettings,
    setReceiptSettings,
    business: localBusiness,
    setBusinessSettings,
    setGeneralSettings,
    session: localSession,
  } = useSettingsStore();
  const session = nextAuthSession || localSession;
  const { useBusinessSettings, useModularSettings, updateModularSettings } =
    useSettings();
  const { data: businessResponse } = useBusinessSettings();
  const { data: posResponse } = useModularSettings("pos");
  const { data: generalResponse } = useModularSettings("general");
  const { business, can, loyalty, general, localization, refreshSettings } = useAppSettings();
  const { t } = useTranslation();
  const { playBeep } = useBeep();

  const { useActiveShift, openShift, closeShift } = useShift();
  const { data: activeShiftRes, isLoading: isShiftLoading } = useActiveShift();
  const activeShift = activeShiftRes?.data || null;
  const [isShiftManagerOpen, setIsShiftManagerOpen] = useState(false);

  // Shift module entitlement — mirrors Settings > POS toggle gating.
  // Without the module, shifts stay off even if stored requireShift is true.
  const isShiftEnabled = can('shift_management',
    business?.plan?.features?.includes('shift_management') ||
    business?.plan?.features?.includes('all_features') ||
    customModule(business?.module_overrides, 'shift_management') ||
    business?.subscription_tier === 'Enterprise'
  );

  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const { toggleTheme } = useThemeTransition();

  const handleThemeToggle = useCallback(
    async (e) => {
      // Wait for the transition to finish changing the internal theme context
      const resultingTheme = toggleTheme(e);

      // Update remote settings using the dynamically resulting theme
      if (general) {
        updateModularSettings("general", {
          ...general,
          interface: { ...(general.interface || {}), theme: resultingTheme },
        }).then(() => {
          if (refreshSettings) refreshSettings();
        });
      }
    },
    [general, updateModularSettings, refreshSettings, toggleTheme],
  );

  useEffect(() => {
    if (businessResponse?.data) setBusinessSettings(businessResponse.data);
    if (posResponse?.data) setReceiptSettings(posResponse.data);
    if (generalResponse?.data) setGeneralSettings(generalResponse.data);
  }, [
    businessResponse,
    posResponse,
    generalResponse,
    setBusinessSettings,
    setReceiptSettings,
    setGeneralSettings,
  ]);

  // ── Core hooks ─────────────────────────────────────────────────────────────
  const {
    allProducts,
    flattenedVariants,
    customers,
    distributors,
    activeEmployees,
    branches,
    promotions,
    selectedBranch,
    setSelectedBranch,
    addCustomerToList,
    addDistributorToList,
    refreshData,
    forceReset,
    isLoading,
  } = usePosData();

  const { state, dispatch, handleSelectCustomer, handleSelectDistributor } =
    usePosCart();

  const [isPending, startTransition] = useTransition();
  const [activeDialog, setActiveDialog] = useState(null); // 'calculator', 'holdList', 'saleList', 'stock', 'variants', 'batch', 'return', 'detail', 'shift'
  const [selectedProductForVariants, setSelectedProductForVariants] =
    useState(null);
  const [selectedReturnSale, setSelectedReturnSale] = useState(null);
  const [selectedSaleDetail, setSelectedSaleDetail] = useState(null);
  const [printableSale, setPrintableSale] = useState(null);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [stockSearch, setStockSearch] = useState("");
  const [terminalName, setTerminalName] = useState("");
  const [availableBatches, setAvailableBatches] = useState([]);
  const [itemPendingBatch, setItemPendingBatch] = useState(null);
  // Tracked product clicked (not scanned) → we need its IMEI before it enters the cart
  const [itemPendingSerial, setItemPendingSerial] = useState(null);
  const [itemPendingOutStock, setItemPendingOutStock] = useState(null);
  const [pendingPaymentArgs, setPendingPaymentArgs] = useState(null);
  const [isProductListVisible, setIsProductListVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const debouncedProductSearch = useDebounce(productSearch, 300);
  const debouncedStockSearch = useDebounce(stockSearch, 400);

  useEffect(() => {
    const saved = localStorage.getItem("pos_terminal_id");
    if (saved) setTerminalName(saved);

    // SEO & Branding
    document.title = pageTitle("Terminal Control Deck");
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "description";
      document.head.appendChild(meta);
    }
    meta.content =
      "High-velocity POS terminal with advanced inventory management and multi-branch synchronization.";
  }, []);

  const businessType = (
    session?.user?.organization?.business_type || ""
  ).toLowerCase();
  const isManufacturing = businessType === "manufacturing";
  const isRestaurant = businessType === "restaurant";

  useEffect(() => {
    if (isManufacturing && !state.isWholesale && flattenedVariants.length > 0) {
      dispatch({
        type: "TOGGLE_WHOLESALE",
        payload: {
          isWholesale: true,
          flatVariants: flattenedVariants,
          isManufacturing,
        },
      });
    }
  }, [isManufacturing, flattenedVariants, state.isWholesale, dispatch]);

  useEffect(() => {
    if (
      posResponse?.data?.enableWholesale &&
      flattenedVariants.length > 0 &&
      !state.isWholesale &&
      state.cart.length === 0 &&
      !state.customer
    ) {
      dispatch({
        type: "TOGGLE_WHOLESALE",
        payload: {
          isWholesale: true,
          flatVariants: flattenedVariants,
          isManufacturing,
        },
      });
    }
  }, [
    posResponse,
    flattenedVariants,
    dispatch,
    state.isWholesale,
    state.cart.length,
    state.customer,
    isManufacturing,
  ]);

  const editModeRef = useRef("search");
  const selectedIndexRef = useRef(0);
  const cartRef = useRef(state.cart);
  const isWholesaleRef = useRef(state.isWholesale);
  const cartItemRefs = useRef(new Map());
  const printRef = useRef(null);
  const searchRef = useRef(null);
  const checkoutRef = useRef(null);
  const barcodeBufferRef = useRef("");
  const lastKeyTimeRef = useRef(0);

  useEffect(() => {
    cartRef.current = state.cart;
  }, [state.cart]);

  useEffect(() => {
    isWholesaleRef.current = state.isWholesale;
  }, [state.isWholesale]);

  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (state.cart.length > 0) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    const handlePopState = (e) => {
      if (state.cart.length > 0) {
        if (
          !window.confirm(
            "Active sale in progress. Are you sure you want to leave?",
          )
        )
          window.history.pushState(null, "", window.location.href);
        else router.push("/");
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    window.history.pushState(null, "", window.location.href);
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("popstate", handlePopState);
    };
  }, [state.cart.length, router]);

  const handleDashboardExit = useCallback(() => {
    if (state.cart.length > 0) {
      if (
        window.confirm(
          "You have items in your cart. Are you sure you want to exit to the Dashboard?",
        )
      )
        router.push("/");
    } else router.push("/");
  }, [state.cart.length, router]);

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement
        .requestFullscreen()
        .then(() => setIsFullscreen(true));
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().then(() => setIsFullscreen(false));
      }
    }
  }, []);

  const {
    handlePayNow: rawHandlePayNow,
    handleHoldSale: rawHandleHoldSale,
    fetchSales,
    deleteSale,
    resumeSale,
    fetchStock,
    clearStockData,
    salesData,
    isLoadingSales,
    stockData,
    isLoadingStock,
    syncPendingSales,
    searchSales,
  } = usePosActions({
    state,
    dispatch,
    selectedBranch,
    setPrintableSale,
    flattenedVariants,
    customers,
    setIsHoldListOpen: (open) => setActiveDialog(open ? "holdList" : null),
  });

  const {
    isReady: isHardwareReady,
    selectedScalePort,
    selectedDisplayPort,
    currentWeight,
    openDrawer,
    printReceipt,
    printRawReceipt,
    updateDisplay,
    startScaleListening,
    stopScaleListening,
  } = useHardware();

  // Update Customer Display when cart changes
  useEffect(() => {
    if (isHardwareReady && selectedDisplayPort) {
      if (state.cart.length > 0) {
        const subtotal = state.cart.reduce(
          (sum, item) => sum + item.price * item.quantity,
          0,
        );

        // Grab the last item in the cart array (most recently scanned)
        const lastItem = state.cart[state.cart.length - 1];

        // Line 1: Item Name (Truncated to exactly 20 chars to prevent overflow)
        const line1 = lastItem.name.substring(0, 20);

        // Line 2: Qty x Price on left, Total on right
        const priceStr = `${lastItem.quantity}x${lastItem.price.toFixed(2)}`;
        const totalStr = `T:${subtotal.toFixed(2)}`;
        const spaceCount = Math.max(1, 20 - priceStr.length - totalStr.length);
        const line2 = `${priceStr}${" ".repeat(spaceCount)}${totalStr}`;

        updateDisplay(line1, line2);
      } else {
        updateDisplay("WELCOME", "-- HAVE A NICE DAY AND THANK YOU --");
      }
    }
  }, [state.cart, isHardwareReady, selectedDisplayPort, updateDisplay]);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Receipt_${printableSale?.invoice_number || "Draft"}`,
    onAfterPrint: () => setPrintableSale(null),
  });

  // Store handlePrint in a ref so the useEffect below has a stable reference
  // and doesn't re-run (and double-print) just because handlePrint was recreated.
  const handlePrintRef = useRef(handlePrint);
  useEffect(() => {
    handlePrintRef.current = handlePrint;
  });

  const isPrintingRef = useRef(false);

  useEffect(() => {
    if (printableSale) {
      if (isPrintingRef.current) return; // Already printing, ignore re-renders
      isPrintingRef.current = true;

      // Handle A4 generation from backend if it's a saved online sale
      if (
        receiptSettings?.invoiceTemplate === "a4_professional" &&
        printableSale.id &&
        printableSale.status !== "preview" &&
        !printableSale.isOffline
      ) {
        const fetchA4Pdf = async () => {
          try {
            toast.loading("Generating PDF...", { id: "pdf-gen" });
            const res = await fetch(
              `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/invoice/${printableSale.id}/pdf`,
              {
                headers: { Authorization: `Bearer ${session?.accessToken}` },
              },
            );

            if (!res.ok) throw new Error("Failed to generate PDF");

            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            window.open(url, "_blank");
            toast.success("PDF opened in new tab", { id: "pdf-gen" });
          } catch (error) {
            console.error(error);
            toast.error("Error generating PDF, falling back to local print", {
              id: "pdf-gen",
            });
            if (printRef.current) handlePrintRef.current();
          } finally {
            setPrintableSale(null);
          }
        };
        fetchA4Pdf();
        return;
      }

      // If hardware is ready, print SILENTLY and INSTANTLY
      if (
        isHardwareReady &&
        receiptSettings?.invoiceTemplate !== "a4_professional"
      ) {
        const printSilently = async () => {
          const isRawEscPos =
            receiptSettings?.invoiceTemplate === "raw_escpos_80" ||
            receiptSettings?.invoiceTemplate === "raw_escpos_58";
          let success = false;

          if (isRawEscPos) {
            const { generateRawReceiptBuffer } =
              await import("@/lib/raw-receipt-service");
            const buffer = await generateRawReceiptBuffer(
              printableSale,
              receiptSettings,
              business,
              selectedBranch,
              terminalName,
            );
            success = await printRawReceipt(buffer);
          } else if (printRef.current) {
            const html = printRef.current.innerHTML;
            success = await printReceipt(html);
          }

          if (success) {
            setPrintableSale(null); // Clear immediately so no preview shows
          } else {
            handlePrintRef.current(); // Fallback to browser if silent failed
          }
        };
        printSilently();
        return;
      }

      // If no hardware or is preview, use browser print with a small delay for rendering
      const t = setTimeout(() => {
        if (printRef.current) {
          handlePrintRef.current();
        }
      }, 500);
      return () => clearTimeout(t);
    } else {
      isPrintingRef.current = false; // Reset lock when sale is cleared
    }
  }, [
    printableSale,
    receiptSettings,
    session,
    isHardwareReady,
    printReceipt,
    printRawReceipt,
    business,
    selectedBranch,
    handlePrintRef,
  ]);

  const handlePayNow = useCallback((args) => {
    setPendingPaymentArgs(args);
    setActiveDialog("payment");
  }, []);

  const confirmFinalPayment = useCallback(
    async (paymentData) => {
      if (!pendingPaymentArgs) return;

      // Auto-open cash drawer if hardware is ready
      if (isHardwareReady) {
        openDrawer();
      }

      // Merge modal data with original checkout args
      const finalizedArgs = {
        ...pendingPaymentArgs,
        payments: paymentData.payments
          ? paymentData.payments.map((p) => ({
              payment_method: p.method,
              amount: p.received,
              transaction_reference: p.slip_number || null,
            }))
          : [
              {
                payment_method: paymentData.method,
                amount: paymentData.received,
              },
            ],
        paid_amount: paymentData.received,
        generalDiscountAmt: paymentData.generalDiscountAmt || 0,
        generalDiscount: paymentData.generalDiscount || 0,
        chequeDetails: paymentData.chequeDetails,
        activeShiftId: activeShift?.id,
        shouldPrint: paymentData.shouldPrint ?? true,
      };

      // Show change on customer display if applicable
      const change = paymentData.received - (pendingPaymentArgs?.netTotal || 0);
      if (isHardwareReady && selectedDisplayPort && change > 0) {
        const { useSettingsStore: _s } = await import('@/store/useSettingsStore');
        const _cur = _s.getState().general?.localization?.currency || 'LKR';
        updateDisplay("CHANGE DUE:", `${_cur} ${change.toFixed(2)}`);
        // Reset display after 5 seconds
        setTimeout(
          () => updateDisplay("WELCOME", "-- HAVE A NICE DAY AND THANK YOU --"),
          5000,
        );
      }

      rawHandlePayNow(finalizedArgs);
      setActiveDialog(null);
      setPendingPaymentArgs(null);
    },
    [
      rawHandlePayNow,
      pendingPaymentArgs,
      activeShift,
      isHardwareReady,
      openDrawer,
      selectedDisplayPort,
      updateDisplay,
    ],
  );

  const handleHoldSale = useCallback(
    (args) => rawHandleHoldSale({ ...args, activeShiftId: activeShift?.id }),
    [rawHandleHoldSale, activeShift],
  );

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncPendingSales();
    };
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    if (navigator.onLine) syncPendingSales();
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [syncPendingSales]);

  useEffect(() => {
    fetchSales("draft");
  }, [fetchSales]);

  const handleAddToCart = useCallback(
    (
      item,
      quantity = 1,
      skipBatchCheck = false,
      skipStockWarning = false,
      isScanner = false,
      serials = [],
    ) => {
      // Auto-scale detection for weighted items
      let finalQuantity = quantity;
      const unit = (item.unit || "").toLowerCase();
      const isWeighted =
        unit === "kg" || unit === "g" || unit === "gram" || unit === "kilogram";

      if (isWeighted && isHardwareReady && selectedScalePort) {
        if (currentWeight > 0) {
          finalQuantity = currentWeight;
          toast.success(`Weight captured: ${currentWeight.toFixed(3)} ${unit}`);
        } else {
          toast.info("Please place item on scale...");
          startScaleListening();
        }
      }

      if (item.variants) {
        if (item.variants.length === 1) {
          const v = item.variants[0];
          handleAddToCart(
            {
              variantId: v.id,
              productId: v.productId,
              barcode: v.barcode,
              name: v.name,
              size: v.variantName,
              unit: v.unit,
              retailPrice: v.retailPrice,
              mrpPrice: v.mrpPrice,
              wholesalePrice: v.wholesalePrice,
              costPrice: v.costPrice,
              stock: v.stock,
              batches: v.batches,
              // Tracked products must keep the flag through the recursion
              trackSerial: item.trackSerial || v.trackSerial,
            },
            finalQuantity,
          );
        } else {
          // Tracked products with several variants: the IMEI picker already
          // carries the variant dropdown (with price + unit count), so send
          // the cashier straight there instead of the generic variant dialog.
          const tracked =
            Boolean(item.trackSerial) ||
            Boolean(item.track_serials) ||
            Boolean(item.variants.some((v) => v.trackSerial));

          if (tracked) {
            startTransition(() => {
              setItemPendingSerial({ ...item, productId: item.id, variantId: null });
              setActiveDialog("serialEntry");
            });
          } else {
            startTransition(() => {
              setSelectedProductForVariants(item);
              setActiveDialog("variants");
            });
          }
        }
        return;
      }

      // Serial/IMEI units bypass batch selection and stock aggregation — each
      // unit carries its own batch on the backend, and every scan is its own
      // cart line. Availability is enforced by the backend at scan time.
      const isSerialUnit = Array.isArray(serials) && serials.length > 0;

      // Clicked (not scanned) a serial-tracked product → prompt for the IMEI
      // instead of adding an unidentifiable unit that the backend would reject.
      // Some add paths (stock check, search results) build their own item
      // objects, so fall back to the variant catalogue for the flag.
      const isTracked =
        Boolean(item.trackSerial) ||
        Boolean(item.track_serials) ||
        Boolean(
          flattenedVariants.find(
            (v) => String(v.id) === String(item.variantId || item.id),
          )?.trackSerial,
        );

      if (!isSerialUnit && isTracked) {
        startTransition(() => {
          setItemPendingSerial(item);
          setActiveDialog("serialEntry");
        });
        return;
      }

      const cart = cartRef.current;
      if (isSerialUnit && cart.some((ci) => Array.isArray(ci.serials) && ci.serials.some((s) => serials.includes(s)))) {
        toast.error(`Unit ${serials.join(", ")} is already in the cart.`);
        playBeep("error");
        return;
      }
      const existingIndex = isSerialUnit ? -1 : cart.findIndex(
        (ci) =>
          ci.variantId === (item.variantId || item.id) &&
          (!item.batchId || ci.batchId === item.batchId),
      );

      const existingQty = existingIndex > -1 ? cart[existingIndex].quantity : 0;
      const totalRequestedQty = existingQty + finalQuantity;

      const isOutOfStock = !isSerialUnit && (item.stock || 0) < totalRequestedQty;
      if (isOutOfStock && !skipStockWarning && receiptSettings?.showInsufficientStockAlert !== false) {
        const positiveBatches = (item.batches || []).filter(
          (b) => parseFloat(b.quantity) > 0,
        );
        startTransition(() => {
          setItemPendingOutStock({ item, quantity: finalQuantity, isScanner });
          setAvailableBatches(positiveBatches);
          setActiveDialog("outOfStock");
        });
        return;
      }

      // Serial/IMEI units bypass batch selection — each unit carries its own
      // batch on the backend, and every scan is its own cart line.
      if (!isSerialUnit && !skipBatchCheck && item.variantId) {
        const batches = item.batches || [];
        if (batches.length > 1) {
          const pricingMode = receiptSettings?.posPricingMode || "fifo";
          const forceOnConflict =
            receiptSettings?.enableBatchSelection === true;
          let shouldShowSelector = false;
          if (pricingMode === "manual_batch") shouldShowSelector = true;
          else if (pricingMode === "fifo" && forceOnConflict) {
            const prices = new Set(
              batches.map((b) => parseFloat(b.selling_price).toFixed(2)),
            );
            if (prices.size > 1) shouldShowSelector = true;
          }
          if (shouldShowSelector) {
            startTransition(() => {
              setAvailableBatches(batches);
              setItemPendingBatch({ item, quantity: finalQuantity, isScanner });
              setActiveDialog("batch");
            });
            return;
          }
        }
      }


      dispatch({
        type: "ADD_ITEM",
        payload: {
          product: { ...item, trackSerial: isTracked },
          quantity: finalQuantity,
          batchId: item.batchId,
          serials,
          // Use isWholesaleRef.current instead of state.isWholesale to avoid
          // stale closure — state.isWholesale was never in useCallback deps,
          // so it always read the initial value (false) after toggle.
          price: isWholesaleRef.current
            ? (item.wholesalePrice || item.retailPrice || item.price || 0)
            : (item.retailPrice || item.price || 0),
        },
      });
      playBeep("scan");
    },
    [
      dispatch,
      playBeep,
      session,
      receiptSettings,
      isHardwareReady,
      selectedScalePort,
      currentWeight,
      startScaleListening,
      flattenedVariants,
    ],
  );

  const handleBatchSelect = useCallback(
    (batch) => {
      const { item, quantity, isScanner } = itemPendingBatch || {};
      if (!item) return;
      handleAddToCart(
        {
          ...item,
          batchId: batch.id,
          price: state.isWholesale
            ? batch.wholesale_price
            : batch.selling_price,
        },
        quantity,
        true,
        false,
        isScanner
      );
      setActiveDialog(null);
      setItemPendingBatch(null);
    },
    [handleAddToCart, itemPendingBatch, state.isWholesale],
  );

  const handleBatchSelectOutStock = useCallback(
    (batch) => {
      const { item, quantity, isScanner } = itemPendingOutStock || {};
      if (!item) return;
      handleAddToCart(
        {
          ...item,
          batchId: batch.id,
          price: state.isWholesale
            ? batch.wholesale_price
            : batch.selling_price,
        },
        quantity,
        true,
        true,
        isScanner
      );
      setActiveDialog(null);
      setItemPendingOutStock(null);
    },
    [handleAddToCart, itemPendingOutStock, state.isWholesale],
  );

  const [wholesaleDiscount, setWholesaleDiscount] = useState(0);
  const handleWholesaleToggle = useCallback(() => {
    const next = !state.isWholesale;
    dispatch({
      type: "TOGGLE_WHOLESALE",
      payload: {
        isWholesale: next,
        flatVariants: flattenedVariants,
        isManufacturing,
      },
    });
    if (!next) setWholesaleDiscount(0);
  }, [state.isWholesale, flattenedVariants, dispatch, isManufacturing]);

  const resetSale = useCallback(() => {
    dispatch({ type: "CLEAR_CART" });
    editModeRef.current = "search";
    searchRef.current?.focus();
  }, [dispatch]);

  const toggleFullScreen = useCallback(() => {
    if (!document.fullscreenElement)
      document.documentElement.requestFullscreen();
    else document.exitFullscreen?.();
  }, []);

  useEffect(() => {
    const h = () => setIsFullScreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", h);
    return () => document.removeEventListener("fullscreenchange", h);
  }, []);

  useEffect(() => {
    const cart = state.cart;
    if (cart.length > 0) {
      setTimeout(() => {
        searchRef.current?.focus();
        editModeRef.current = "search";
      }, 50);
    }
  }, [state.cart.length]);

  const handleUpdateExceedsStock = useCallback((item, targetQty) => {
    const originalProduct = flattenedVariants.find(v => v.id === item.variantId);
    const positiveBatches = (originalProduct?.batches || []).filter(
      (b) => parseFloat(b.quantity) > 0,
    );
    startTransition(() => {
      setItemPendingOutStock({ item: originalProduct || item, quantity: targetQty, isUpdate: true, cartItemId: item.id, isScanner: false });
      setAvailableBatches(positiveBatches);
      setActiveDialog("outOfStock");
    });
  }, [flattenedVariants]);

  // ── Keyboard handler ────────────────────────────────────────────────────────
  useEffect(() => {
    const handler = async (e) => {
      const now = Date.now();
      const diff = now - lastKeyTimeRef.current;
      lastKeyTimeRef.current = now;

      if (e.key === "Enter" && barcodeBufferRef.current.length >= 4) {
        const code = barcodeBufferRef.current;
        barcodeBufferRef.current = "";
        if (code.startsWith("20") && code.length === 13) {
          const productId = code.substring(2, 7);
          const weight = parseInt(code.substring(7, 12), 10) / 1000;
          const match = flattenedVariants.find((v) => v.barcode === productId);
          if (match) {
            e.preventDefault();
            handleAddToCart(
              {
                variantId: match.id,
                productId: match.productId,
                barcode: match.barcode,
                name: match.fullName,
                size: match.variantName,
                unit: match.unit,
                retailPrice: match.retailPrice,
                wholesalePrice: match.wholesalePrice,
                costPrice: match.costPrice,
                stock: match.stock,
                batches: match.batches,
                mrpPrice: match.mrpPrice,
              },
              weight,
              false,
              false,
              true,
            );
            return;
          }
        }
        const match = flattenedVariants.find((v) => v.barcode === code);
        if (match) {
          e.preventDefault();
          handleAddToCart(
            {
              variantId: match.id,
              productId: match.productId,
              barcode: match.barcode,
              name: match.fullName,
              size: match.variantName,
              unit: match.unit,
              retailPrice: match.retailPrice,
              wholesalePrice: match.wholesalePrice,
              costPrice: match.costPrice,
              stock: match.stock,
              batches: match.batches,
              mrpPrice: match.mrpPrice,
            },
            1,
            false,
            false,
            true,
          );
          return;
        }

        // Not a product barcode — try an IMEI / serial unit scan
        e.preventDefault();
        try {
          const res = await fetch(
            `${process.env.NEXT_PUBLIC_API_BASE_URL}/serials/scan?code=${encodeURIComponent(code)}`,
            { headers: { Authorization: `Bearer ${session.accessToken}` } },
          );
          const result = await res.json();
          if (result.status === "success" && result.data) {
            const scan = result.data;
            if (scan.status !== "available") {
              toast.error(`Unit ${code} is "${scan.status}" — it cannot be sold.`);
              return;
            }
            handleAddToCart(
              {
                variantId: scan.variant?.id || scan.product_variant_id,
                productId: scan.product?.id || scan.product_id,
                barcode: scan.product?.barcode,
                name: scan.variant?.name && scan.product?.name && scan.variant.name !== scan.product.name
                  ? `${scan.product.name} - ${scan.variant.name}`
                  : (scan.product?.name || "Unknown Item"),
                unit: "pc",
                retailPrice: scan.variant?.price ?? null,
                wholesalePrice: scan.variant?.price ?? null,
                stock: 1,
                mrpPrice: scan.variant?.mrp_price ?? null,
              },
              1,
              false,
              false,
              true,
              [code],
            );
            toast.success(`Unit ${code} added to cart`);
            return;
          }
        } catch (err) {
          console.error("Serial scan failed", err);
        }
        toast.error(`Unknown barcode "${code}"`);
      }

      if (diff < 50 && e.key.length === 1) barcodeBufferRef.current += e.key;
      else barcodeBufferRef.current = e.key.length === 1 ? e.key : "";

      // ── Classic F-Key Shortcuts ───────────────────────────────────────────
      switch (e.key) {
        case "F1":
          e.preventDefault();
          const searchInput = document.getElementById("pos-global-search");
          if (searchInput) {
            searchInput.focus();
            searchInput.select();
          }
          break;
        case "F2":
          e.preventDefault();
          resetSale();
          break;
        case "F3":
          e.preventDefault();
          handleHoldSale({ onSuccess: resetSale });
          break;
        case "F4":
          e.preventDefault();
          setActiveDialog("holdList");
          fetchSales("draft");
          break;
        case "F7":
        case "F10":
          e.preventDefault();
          setActiveDialog("saleList");
          fetchSales("completed");
          break;
        case "F9":
          e.preventDefault();
          setActiveDialog("stock");
          clearStockData();
          setStockSearch("");
          break;
        case "F11":
          e.preventDefault();
          openDrawer();
          break;
        case "F12":
          e.preventDefault();
          if (cartRef.current.length > 0) {
            checkoutRef.current?.clickPayNow?.();
          }
          break;
      }

      if (e.key === "Escape") {
        setActiveDialog(null);
        editModeRef.current = "search";
        searchRef.current?.focus();
        return;
      }

      const activeEl = document.activeElement;
      const activeTag = activeEl?.tagName?.toLowerCase();
      const isQtyInput = activeEl?.getAttribute("data-cart-qty") === "true";
      const isTypingInField =
        (activeTag === "input" ||
          activeTag === "textarea" ||
          activeTag === "select") &&
        !isQtyInput;

      if (!isTypingInField && !e.ctrlKey && !e.altKey && !e.metaKey) {
        /* Single-key shortcuts if needed */
      }

      const cart = cartRef.current;
      if (editModeRef.current === "cart" && cart.length > 0) {
        if (e.key === "ArrowDown") {
          const isAtBottom = selectedIndexRef.current === cart.length - 1;
          if (isAtBottom) {
            e.preventDefault();
            checkoutRef.current?.focusCashIn();
            return;
          }
          e.preventDefault();
          const next = Math.min(cart.length - 1, selectedIndexRef.current + 1);
          selectedIndexRef.current = next;
          cartItemRefs.current.get(cart[next].id)?.focusQty();
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          const prev = Math.max(0, selectedIndexRef.current - 1);
          selectedIndexRef.current = prev;
          cartItemRefs.current.get(cart[prev].id)?.focusQty();
        }
        if (!isTypingInField && e.key === "Delete") {
          const target = cart[selectedIndexRef.current];
          if (target) {
            e.preventDefault();
            dispatch({ type: "REMOVE_ITEM", payload: target.id });
            setTimeout(() => {
              const newCart = cartRef.current;
              if (newCart.length > 0) {
                const nextIdx = Math.min(
                  selectedIndexRef.current,
                  newCart.length - 1,
                );
                selectedIndexRef.current = nextIdx;
                cartItemRefs.current.get(newCart[nextIdx].id)?.focusQty();
              } else {
                editModeRef.current = "search";
                searchRef.current?.focus();
              }
            }, 50);
          }
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [
    flattenedVariants,
    handleAddToCart,
    dispatch,
    resetSale,
    handleHoldSale,
    handlePayNow,
    fetchSales,
    clearStockData,
    state.cart.length,
    checkoutRef,
    searchRef,
    setActiveDialog,
    session?.accessToken,
  ]);

  useEffect(() => {
    if (debouncedStockSearch?.length >= 2) fetchStock(debouncedStockSearch);
    else if (!debouncedStockSearch) clearStockData();
  }, [debouncedStockSearch, fetchStock, clearStockData]);

  const handleLivePreview = useCallback(
    ({ grandTotal, totalDiscount, subtotal }) => {
      setPrintableSale({
        invoice_number: "PREVIEW",
        created_at: new Date().toISOString(),
        customer_name: state.customer?.name || "Guest Customer",
        items: state.cart.map((item) => ({
          product_name: item.name,
          quantity: item.quantity,
          unit_price: item.price,
          total_amount: item.price * item.quantity,
          discount_amount:
            item.price * item.quantity * ((item.discount || 0) / 100),
          product: { name: item.name },
          variant_name: item.size,
        })),
        total_amount: subtotal,
        discount_amount: totalDiscount,
        payable_amount: grandTotal,
        paid_amount: 0,
        payment_method: "preview",
        adjustment: 0,
        status: "preview",
      });
      playBeep("scan");
    },
    [state.customer, state.cart, playBeep],
  );

  const handleOpenCalculator = useCallback(() => setActiveDialog("calculator"), []);

  const handleEnterPress = useCallback(() => {
    const searchInput = document.getElementById("pos-global-search");
    if (searchInput) {
      searchInput.focus();
      searchInput.select();
    }
  }, []);

  const defaultPosTableColumns = useMemo(
    () => [
      "barcode",
      "name",
      "quantity",
      "mrp",
      "price",
      "discount",
      "discount_percent",
      "total",
      "batch",
      "expire",
    ],
    [],
  );
  const visibleColumns =
    receiptSettings?.posTableColumns || defaultPosTableColumns;

  const handlePayNowWrapper = useCallback(
    (args) =>
      handlePayNow({
        ...args,
        dining_type: queryDiningType || args.dining_type,
        dining_table_id: queryTableId || args.dining_table_id,
        sale_id: querySaleId || args.sale_id,
        waiter_id: session?.user?.id,
      }),
    [
      handlePayNow,
      queryDiningType,
      queryTableId,
      querySaleId,
      session?.user?.id,
    ],
  );

  const handleHoldSaleWrapper = useCallback(
    (args) =>
      handleHoldSale({
        ...args,
        dining_type: queryDiningType || args.dining_type,
        dining_table_id: queryTableId || args.dining_table_id,
        sale_id: querySaleId || args.sale_id,
        waiter_id: session?.user?.id,
      }),
    [
      handleHoldSale,
      queryDiningType,
      queryTableId,
      querySaleId,
      session?.user?.id,
    ],
  );

  const handleHoldListWrapper = useCallback(() => {
    setActiveDialog("holdList");
    fetchSales("draft");
  }, [fetchSales]);
  const handleSaleListWrapper = useCallback(() => {
    setActiveDialog("saleList");
    fetchSales("completed");
  }, [fetchSales]);
  const handleCheckStockWrapper = useCallback(() => {
    setActiveDialog("stock");
    clearStockData();
    setStockSearch("");
  }, [clearStockData, setStockSearch]);

  return (
    <>
      <div className="flex h-screen flex-col items-center justify-center bg-background p-4 text-center md:hidden">
        <MonitorX className="h-16 w-16 text-muted-foreground" />
        <h1 className="mt-6 text-2xl font-bold">
          {t("pos.optimal_experience")}
        </h1>
        <p className="mt-2 max-w-sm text-muted-foreground">
          {t("pos.designed_for")}
        </p>
      </div>

      <div className="hidden h-screen flex-col bg-slate-100/50 dark:bg-[#0f0f11] font-sans md:flex relative">
        <PosHeader
          handleDashboardExit={handleDashboardExit}
          handleThemeToggle={handleThemeToggle}
          theme={theme}
          refreshData={refreshData}
          isLoading={isLoading}
          branches={branches}
          selectedBranch={selectedBranch}
          setSelectedBranch={setSelectedBranch}
          activeShift={activeShift}
          setIsShiftManagerOpen={setIsShiftManagerOpen}
          requireShift={isShiftEnabled && posResponse?.data?.requireShift === true}
          customers={customers}
          distributors={distributors}
          selectedCustomer={state.customer}
          selectedDistributor={state.distributor}
          handleSelectCustomer={handleSelectCustomer}
          handleSelectDistributor={handleSelectDistributor}
          addCustomerToList={addCustomerToList}
          addDistributorToList={addDistributorToList}
          isManufacturing={isManufacturing}
          isRestaurant={isRestaurant}
          business={business}
          session={session}
          isOnline={isOnline}
          onForceReset={forceReset}
          t={t}
          isProductListVisible={isProductListVisible}
          onToggleProductList={() =>
            setIsProductListVisible(!isProductListVisible)
          }
          productSearch={productSearch}
          setProductSearch={setProductSearch}
          allProducts={allProducts}
          flattenedVariants={flattenedVariants}
          onAddToCart={handleAddToCart}
          onToggleCalculator={() =>
            setActiveDialog((prev) =>
              prev === "calculator" ? null : "calculator",
            )
          }
          isCalculatorOpen={activeDialog === "calculator"}
          onToggleFullscreen={handleToggleFullscreen}
          isFullscreen={isFullscreen}
          isWholesale={state.isWholesale}
          onWholesaleToggle={handleWholesaleToggle}
          onReset={resetSale}
          isHardwareReady={isHardwareReady}
        />

        <div className="flex-1 flex flex-col md:flex-row overflow-hidden pr-24">
          {/* Main Products Area - Left Side */}
          <div className="flex-1 flex flex-col h-full overflow-hidden transition-all duration-300 border-r border-border/40 p-4 bg-transparent">
            <div className="flex-1 overflow-hidden bg-card rounded-2xl border border-border/40 shadow-sm flex flex-col">
              {!isProductListVisible ? (
                <HeldSalesPanel
                  sales={salesData}
                  isLoading={isLoadingSales}
                  onResume={resumeSale}
                  onDelete={(id) =>
                    deleteSale(id).then((ok) => ok && fetchSales("draft"))
                  }
                  t={t}
                />
              ) : (
                <ProductGrid
                  ref={searchRef}
                  allProducts={allProducts}
                  flattenedVariants={flattenedVariants}
                  onAddToCart={handleAddToCart}
                  isWholesale={state.isWholesale}
                  productSearch={debouncedProductSearch}
                  defaultShowImages={true}
                  gridCols="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-5 gap-2"
                  currency={localization?.currency}
                />
              )}
            </div>
          </div>

          {/* Right Action Column: Cart + Checkout */}
          <aside className="w-full md:w-[50%] lg:w-[50%] xl:w-[45%] 2xl:w-[40%] flex flex-col h-full bg-transparent gap-4 p-4 pl-0">
            <div className="flex-1 overflow-hidden bg-card rounded-2xl border border-border/40 shadow-sm flex flex-col">
              <CartPanel
                cart={state.cart}
                dispatch={dispatch}
                cartItemRefs={cartItemRefs}
                terminalName={terminalName}
                isWholesale={state.isWholesale}
                wholesaleDiscount={wholesaleDiscount}
                setWholesaleDiscount={setWholesaleDiscount}
                onWholesaleToggle={handleWholesaleToggle}
                enableWholesale={receiptSettings.enableWholesale ?? true}
                isManufacturing={isManufacturing}
                isRestaurant={isRestaurant}
                compactProductCol={true}
                visibleColumns={visibleColumns}
                onOpenCalculator={handleOpenCalculator}
                onToggleFullScreen={toggleFullScreen}
                isFullScreen={isFullScreen}
                onReset={resetSale}
                onEnterPress={handleEnterPress}
                onManualQuantityChange={handleUpdateExceedsStock}
                flattenedVariants={flattenedVariants}
              />            </div>

            <div
              id="pos-actions"
              className="shrink-0 bg-card rounded-2xl border border-border/40 shadow-sm overflow-hidden"
            >
              <CheckoutPanel
                ref={checkoutRef}
                cart={state.cart}
                isWholesale={state.isWholesale}
                promotions={promotions}
                branchId={selectedBranch?.id}
                handlePayNow={handlePayNowWrapper}
                handleHoldSale={handleHoldSaleWrapper}
                onHoldList={handleHoldListWrapper}
                onSaleList={handleSaleListWrapper}
                onCheckStock={handleCheckStockWrapper}
                activeEmployees={activeEmployees}
                defaultEmployeeIds={useMemo(
                  () => (session?.user?.id ? [session.user.id] : []),
                  [session?.user?.id],
                )}
                showReceiptPreview={!!posResponse?.data?.showReceiptPreview}
                onLivePreview={handleLivePreview}
                activePaymentMethods={posResponse?.data?.activePaymentMethods}
                customerId={state.customer?.id}
                selectedCustomer={state.customer}
                distributorId={state.distributor?.id}
                selectedDistributor={state.distributor}
                queryDiningType={queryDiningType}
                queryTableNum={queryTableNum}
                querySaleId={querySaleId}
              />
            </div>
          </aside>
        </div>
      </div>

      <UtilitySidebar
        cartEmpty={state.cart.length === 0}
        isRestaurant={isRestaurant}
        onAction={(key) => {
          if (key === "salesReturn") {
            setActiveDialog("salesReturn");
          } else if (key === "hold" || key === "holdSale") {
            handleHoldSale({
              adjustment: 0,
              selectedEmployeeIds: [],
              generalDiscount: 0,
              wholesaleDiscount: 0,
              onSuccess: resetSale,
            });
          } else if (key === "openDrawer") {
            openDrawer();
          } else if (key === "holdList") {
            setActiveDialog("holdList");
            fetchSales("draft");
          } else if (key === "saleList") {
            setActiveDialog("saleList");
            fetchSales("completed");
          } else if (key === "checkStock" || key === "stock") {
            setActiveDialog("stock");
            clearStockData();
            setStockSearch("");
          } else if (key === "reports") router.push("/reports");
          else if (key === "printZRead") {
            if (activeShift) {
              window.open(
                `/reports/sales/product?shift_id=${activeShift.id}&view=generated&auto_print=true`,
                "_blank",
              );
            } else {
              toast.error("You must have an active shift to print the Z-Read.");
            }
          } else if (key === "purchase") router.push("/purchase/suppliers");
          else if (key === "inventory") router.push("/products");
        }}
      />

      {/* ── Dialogs ── */}
      <HoldListDialog
        isOpen={activeDialog === "holdList"}
        onOpenChange={(open) => setActiveDialog(open ? "holdList" : null)}
        salesData={salesData}
        isLoadingSales={isLoadingSales}
        onResume={resumeSale}
        onDelete={(id) =>
          deleteSale(id).then((ok) => ok && fetchSales("draft"))
        }
      />

      <BatchSelectorDialog
        isOpen={activeDialog === "batch"}
        onOpenChange={(open) => setActiveDialog(open ? "batch" : null)}
        batches={availableBatches}
        onSelect={handleBatchSelect}
        productName={itemPendingBatch?.item?.name}
      />

      <SerialEntryDialog
        isOpen={activeDialog === "serialEntry"}
        onOpenChange={(open) => {
          setActiveDialog(open ? "serialEntry" : null);
          if (!open) setItemPendingSerial(null);
        }}
        productName={itemPendingSerial?.name}
        productId={itemPendingSerial?.productId || itemPendingSerial?.id}
        variantId={itemPendingSerial?.variantId}
        branchId={selectedBranch?.id}
        currency={localization?.currency}
        accessToken={session?.accessToken}
        onSerialAccepted={(code, scan) => {
          const pending = itemPendingSerial;
          setActiveDialog(null);
          setItemPendingSerial(null);
          if (!pending && !scan) return;

          // Build the cart line from the unit that was actually picked — the
          // pending item is only the product/variant that opened the dialog.
          const fallbackVariant = pending?.variantName
            ? pending
            : (pending?.variants?.length === 1 ? pending.variants[0] : null);
          const variant = scan?.variant || null;
          const wholesale = isWholesaleRef.current;
          const price = wholesale
            ? (variant?.wholesale_price || fallbackVariant?.wholesalePrice || variant?.price || fallbackVariant?.retailPrice || 0)
            : (variant?.price || fallbackVariant?.retailPrice || 0);

          handleAddToCart(
            {
              productId: scan?.product_id || pending?.productId || pending?.id,
              variantId: variant?.id || scan?.product_variant_id || fallbackVariant?.id || null,
              barcode: fallbackVariant?.barcode || pending?.barcode,
              name: scan?.product?.name || pending?.name || "Item",
              size: variant?.name || fallbackVariant?.variantName || pending?.size,
              unit: fallbackVariant?.unit || pending?.unit,
              retailPrice: parseFloat(variant?.price ?? fallbackVariant?.retailPrice) || 0,
              mrpPrice: parseFloat(variant?.mrp_price ?? fallbackVariant?.mrpPrice) || 0,
              wholesalePrice: parseFloat(variant?.wholesale_price ?? fallbackVariant?.wholesalePrice) || 0,
              costPrice: fallbackVariant?.costPrice,
              stock: fallbackVariant?.stock,
              batches: [],
              price: parseFloat(price) || 0,
              trackSerial: true,
            },
            1,
            false,
            false,
            true,
            [code],
          );
          toast.success(`Unit ${code} added to cart`);
        }}
      />

      <SaleListDialog
        isOpen={activeDialog === "saleList"}
        onOpenChange={(open) => setActiveDialog(open ? "saleList" : null)}
        salesData={salesData}
        isLoadingSales={isLoadingSales}
        setPrintableSale={setPrintableSale}
        setSelectedReturnSale={setSelectedReturnSale}
        setIsReturnDialogOpen={(open) =>
          setActiveDialog(open ? "return" : null)
        }
        onSelectSaleDetail={(sale) => {
          setSelectedSaleDetail(sale);
          setActiveDialog("detail");
        }}
        searchSales={searchSales}
      />

      <StockCheckDialog
        isOpen={activeDialog === "stock"}
        onOpenChange={(open) => setActiveDialog(open ? "stock" : null)}
        stockData={stockData}
        isLoadingStock={isLoadingStock}
        stockSearch={stockSearch}
        setStockSearch={setStockSearch}
        selectedBranch={selectedBranch}
        onAddToCart={handleAddToCart}
      />

      <OutOfStockWarningDialog
        isOpen={activeDialog === "outOfStock"}
        onOpenChange={(open) => setActiveDialog(open ? "outOfStock" : null)}
        product={itemPendingOutStock?.item}
        availableBatches={availableBatches}
        onConfirm={() => {
          if (itemPendingOutStock?.isUpdate) {
            dispatch({ type: "UPDATE_ITEM", payload: { id: itemPendingOutStock.cartItemId || itemPendingOutStock.item.id, quantity: itemPendingOutStock.quantity } });
            setActiveDialog(null);
            setItemPendingOutStock(null);
          } else {
            handleAddToCart(
              itemPendingOutStock?.item,
              itemPendingOutStock?.quantity,
              false,
              true,
            );
          }
        }}
        onBatchSelect={(batch) => {
          if (itemPendingOutStock?.isUpdate) {
            dispatch({ 
              type: "UPDATE_ITEM", 
              payload: { 
                id: itemPendingOutStock.cartItemId || itemPendingOutStock.item.id, 
                quantity: itemPendingOutStock.quantity, 
                batchId: batch.id, 
                price: state.isWholesale ? batch.wholesale_price : batch.selling_price 
              } 
            });
            setActiveDialog(null);
            setItemPendingOutStock(null);
          } else {
            handleBatchSelectOutStock(batch);
          }
        }}
      />

      {activeDialog === "calculator" && (
        <Calculator onClose={() => setActiveDialog(null)} />
      )}

      <VariantSelectorDialog
        isOpen={activeDialog === "variants"}
        onOpenChange={(open) => setActiveDialog(open ? "variants" : null)}
        product={selectedProductForVariants}
        onSelect={handleAddToCart}
      />

      <ReturnDialogWrapper
        isOpen={activeDialog === "return"}
        onOpenChange={(open) => setActiveDialog(open ? "return" : "saleList")}
        sale={selectedReturnSale}
        onSuccess={() => fetchSales("completed")}
      />

      <SaleDetailWrapper
        isOpen={activeDialog === "detail"}
        onOpenChange={(open) => setActiveDialog(open ? "detail" : null)}
        sale={selectedSaleDetail}
        onReprint={setPrintableSale}
      />

      <PaymentDialog
        isOpen={activeDialog === "payment"}
        onOpenChange={(open) => setActiveDialog(open ? "payment" : null)}
        netTotal={pendingPaymentArgs?.netTotal || 0}
        onConfirm={confirmFinalPayment}
        paymentMethods={posResponse?.data?.activePaymentMethods || ["cash"]}
        allCustomers={customers}
        selectedCustomer={state.customer}
        onSelectCustomer={(c) => dispatch({ type: "SET_CUSTOMER", payload: c })}
        enableMultiplePayments={posResponse?.data?.enableMultiplePayments}
        settings={posResponse?.data}
      />

      <SalesReturnModal
        isOpen={activeDialog === "salesReturn"}
        onOpenChange={(open) => setActiveDialog(open ? "salesReturn" : null)}
        flattenedVariants={flattenedVariants}
        allProducts={allProducts}
      />

      <ShiftManagerDialog
        isOpen={isShiftManagerOpen || activeDialog === "shift"}
        onClose={() => {
          setIsShiftManagerOpen(false);
          setActiveDialog(null);
        }}
        forceOpen={
          isShiftEnabled &&
          posResponse?.data?.requireShift === true &&
          !isShiftLoading &&
          !activeShift
        }
        activeShift={activeShift}
        openShift={openShift}
        closeShift={closeShift}
        branchId={selectedBranch?.id}
      />

      <div
        style={{
          position: "absolute",
          left: "-9999px",
          top: 0,
          opacity: 0,
          pointerEvents: "none",
        }}
      >
        <div className="block print:block">
          {receiptSettings?.invoiceTemplate === "a4_professional" ? (
            <InvoiceA4Template
              ref={printRef}
              sale={printableSale}
              settings={receiptSettings}
              business={localBusiness}
              branch={selectedBranch}
              terminalName={terminalName}
            />
          ) : (
            <ReceiptTemplate
              ref={printRef}
              sale={printableSale}
              settings={receiptSettings}
              business={localBusiness}
              branch={selectedBranch}
              terminalName={terminalName}
            />
          )}
        </div>
      </div>
    </>
  );
}
