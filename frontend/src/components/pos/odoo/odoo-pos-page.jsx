"use client";

import { MonitorX } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useTheme } from "next-themes";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { useReactToPrint } from "react-to-print";
import { toast } from "sonner";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { useShift } from "@/app/hooks/swr/useShift";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { pageTitle } from "@/config/brand";
import { useBeep } from "@/hooks/use-beep";
import { useDebounce } from "@/hooks/useDebounce";
import { useTranslation } from "@/hooks/useTranslation";
import { calculatePromotions } from "@/lib/promotions/engine";
import { useSettingsStore } from "@/store/useSettingsStore";
import BatchSelectorDialog from "../components/BatchSelectorDialog";
import Calculator from "../components/Calculator";
import { CheckoutPanel } from "../components/CheckoutPanel";
import {
  HoldListDialog,
  OutOfStockWarningDialog,
  PaymentDialog,
  ReturnDialogWrapper,
  SaleDetailWrapper,
  SaleListDialog,
  StockCheckDialog,
  VariantSelectorDialog,
} from "../components/PosDialogs";
import { SalesReturnModal } from "../components/SalesReturnModal";
import { ShiftManagerDialog } from "../components/ShiftManagerDialog";
import { useHardware } from "../hooks/useHardware";
import { usePosActions } from "../hooks/usePosActions";
import { usePosCart } from "../hooks/usePosCart";
import { usePosData } from "../hooks/usePosData";
import { InvoiceA4Template } from "../InvoiceA4Template";
import { ReceiptTemplate } from "../ReceiptTemplate";
import { OdooActionBar } from "./OdooActionBar";
import { OdooCartList } from "./OdooCartList";
import { OdooNumpad } from "./OdooNumpad";
import { OdooProductPanel } from "./OdooProductPanel";
import { OdooTopBar } from "./OdooTopBar";
import { customModule } from "@/lib/moduleOverrides";

/**
 * Odoo-style POS layout.
 *
 * This is a NEW, additive layout. It reuses the exact same hooks and the
 * existing CheckoutPanel (mounted hidden) so all business logic — totals,
 * promotions, tax, tender, printing, offline sync — is unchanged.
 */
export default function OdooPosPage() {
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
  const { business, can, general, refreshSettings, finance, formatCurrency } =
    useAppSettings();
  const { t } = useTranslation();
  const { playBeep } = useBeep();

  const { useActiveShift, openShift, closeShift } = useShift();
  const { data: activeShiftRes, isLoading: isShiftLoading } = useActiveShift();
  const activeShift = activeShiftRes?.data || null;
  const [isShiftManagerOpen, setIsShiftManagerOpen] = useState(false);

  // Shift module entitlement — mirrors Settings > POS toggle gating.
  const isShiftEnabled = can(
    "shift_management",
    business?.plan?.features?.includes("shift_management") ||
      business?.plan?.features?.includes("all_features") ||
      customModule(business?.module_overrides, "shift_management") ||
      business?.subscription_tier === "Enterprise",
  );

  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );

  const handleThemeToggle = useCallback(async () => {
    const newTheme = theme === "dark" ? "light" : "dark";
    setTheme(newTheme);
    if (general) {
      await updateModularSettings("general", {
        ...general,
        interface: { ...(general.interface || {}), theme: newTheme },
      });
      if (refreshSettings) refreshSettings();
    }
  }, [theme, general, updateModularSettings, refreshSettings, setTheme]);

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
  } = usePosData();

  const { state, dispatch, handleSelectCustomer, handleSelectDistributor } =
    usePosCart();

  const [, startTransition] = useTransition();
  const [activeDialog, setActiveDialog] = useState(null);
  const [selectedProductForVariants, setSelectedProductForVariants] =
    useState(null);
  const [selectedReturnSale, setSelectedReturnSale] = useState(null);
  const [selectedSaleDetail, setSelectedSaleDetail] = useState(null);
  const [printableSale, setPrintableSale] = useState(null);
  const [, setIsFullScreen] = useState(false);
  const [stockSearch, setStockSearch] = useState("");
  const [terminalName, setTerminalName] = useState("");
  const [availableBatches, setAvailableBatches] = useState([]);
  const [itemPendingBatch, setItemPendingBatch] = useState(null);
  const [itemPendingOutStock, setItemPendingOutStock] = useState(null);
  const [pendingPaymentArgs, setPendingPaymentArgs] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const debouncedStockSearch = useDebounce(stockSearch, 400);

  // Odoo layout local UI state
  const [selectedLineId, setSelectedLineId] = useState(null);
  const [entryMode, setEntryMode] = useState("qty");
  const [entryBuffer, setEntryBuffer] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("pos_terminal_id");
    if (saved) setTerminalName(saved);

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
    const handleBeforeUnload = (e) => {
      if (state.cart.length > 0) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    const handlePopState = () => {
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
  } = useHardware();

  // Update Customer Display when cart changes
  useEffect(() => {
    if (isHardwareReady && selectedDisplayPort) {
      if (state.cart.length > 0) {
        const subtotal = state.cart.reduce(
          (sum, item) => sum + item.price * item.quantity,
          0,
        );
        const lastItem = state.cart[state.cart.length - 1];
        const line1 = lastItem.name.substring(0, 20);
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

  const handlePrintRef = useRef(handlePrint);
  useEffect(() => {
    handlePrintRef.current = handlePrint;
  });

  const isPrintingRef = useRef(false);

  useEffect(() => {
    if (printableSale) {
      if (isPrintingRef.current) return;
      isPrintingRef.current = true;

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
            const { generateRawReceiptBuffer } = await import(
              "@/lib/raw-receipt-service"
            );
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
            setPrintableSale(null);
          } else {
            handlePrintRef.current();
          }
        };
        printSilently();
        return;
      }

      const t = setTimeout(() => {
        if (printRef.current) {
          handlePrintRef.current();
        }
      }, 500);
      return () => clearTimeout(t);
    } else {
      isPrintingRef.current = false;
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
    terminalName,
  ]);

  const handlePayNow = useCallback((args) => {
    setPendingPaymentArgs(args);
    setActiveDialog("payment");
  }, []);

  const confirmFinalPayment = useCallback(
    async (paymentData) => {
      if (!pendingPaymentArgs) return;

      if (isHardwareReady) {
        openDrawer();
      }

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

      const change = paymentData.received - (pendingPaymentArgs?.netTotal || 0);
      const storeState = useSettingsStore.getState();
      const currencyStr =
        storeState.general?.localization?.currency ||
        business?.currency ||
        "LKR";
      if (isHardwareReady && selectedDisplayPort && change > 0) {
        updateDisplay("CHANGE DUE:", `${currencyStr} ${change.toFixed(2)}`);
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
      business?.currency,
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
    (item, quantity = 1, skipBatchCheck = false, skipStockWarning = false) => {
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
              stock: v.stock,
              batches: v.batches,
            },
            finalQuantity,
          );
        } else {
          startTransition(() => {
            setSelectedProductForVariants(item);
            setActiveDialog("variants");
          });
        }
        return;
      }

      const cart = cartRef.current;
      const existingIndex = cart.findIndex(
        (ci) =>
          ci.variantId === (item.variantId || item.id) &&
          (!item.batchId || ci.batchId === item.batchId),
      );

      const existingQty = existingIndex > -1 ? cart[existingIndex].quantity : 0;
      const totalRequestedQty = existingQty + finalQuantity;

      const isOutOfStock = (item.stock || 0) < totalRequestedQty;
      if (
        isOutOfStock &&
        !skipStockWarning &&
        receiptSettings?.showInsufficientStockAlert !== false
      ) {
        const positiveBatches = (item.batches || []).filter(
          (b) => parseFloat(b.quantity) > 0,
        );
        startTransition(() => {
          setItemPendingOutStock({ item, quantity: finalQuantity });
          setAvailableBatches(positiveBatches);
          setActiveDialog("outOfStock");
        });
        return;
      }

      if (!skipBatchCheck && item.variantId) {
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
              setItemPendingBatch({ item, quantity: finalQuantity });
              setActiveDialog("batch");
            });
            return;
          }
        }
      }

      dispatch({
        type: "ADD_ITEM",
        payload: {
          product: item,
          quantity: finalQuantity,
          batchId: item.batchId,
          price: item.price,
        },
      });
      playBeep("scan");
    },
    [
      dispatch,
      playBeep,
      receiptSettings,
      isHardwareReady,
      selectedScalePort,
      currentWeight,
      startScaleListening,
    ],
  );

  const handleBatchSelect = useCallback(
    (batch) => {
      const { item, quantity } = itemPendingBatch;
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
      );
      setActiveDialog(null);
      setItemPendingBatch(null);
    },
    [handleAddToCart, itemPendingBatch, state.isWholesale],
  );

  const handleBatchSelectOutStock = useCallback(
    (batch) => {
      const { item, quantity } = itemPendingOutStock;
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
      );
      setActiveDialog(null);
      setItemPendingOutStock(null);
    },
    [handleAddToCart, itemPendingOutStock, state.isWholesale],
  );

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
  }, [state.isWholesale, flattenedVariants, dispatch, isManufacturing]);

  const resetSale = useCallback(() => {
    dispatch({ type: "CLEAR_CART" });
    editModeRef.current = "search";
    searchRef.current?.focus();
    setSelectedLineId(null);
    setEntryBuffer("");
  }, [dispatch]);

  useEffect(() => {
    const h = () => setIsFullScreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", h);
    return () => document.removeEventListener("fullscreenchange", h);
  }, []);

  const cartLength = state.cart.length;
  useEffect(() => {
    if (cartLength > 0) {
      setTimeout(() => {
        searchRef.current?.focus();
        editModeRef.current = "search";
      }, 50);
    }
  }, [cartLength]);

  // ── Keyboard handler ──────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e) => {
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
                stock: match.stock,
                batches: match.batches,
                mrpPrice: match.mrpPrice,
              },
              weight,
            );
            return;
          }
        }
        const match = flattenedVariants.find((v) => v.barcode === code);
        if (match) {
          e.preventDefault();
          handleAddToCart({
            variantId: match.id,
            productId: match.productId,
            barcode: match.barcode,
            name: match.fullName,
            size: match.variantName,
            unit: match.unit,
            retailPrice: match.retailPrice,
            wholesalePrice: match.wholesalePrice,
            stock: match.stock,
            batches: match.batches,
            mrpPrice: match.mrpPrice,
          });
          return;
        }
      }

      if (diff < 50 && e.key.length === 1) barcodeBufferRef.current += e.key;
      else barcodeBufferRef.current = e.key.length === 1 ? e.key : "";

      switch (e.key) {
        case "F1": {
          e.preventDefault();
          const searchInput = document.getElementById("pos-global-search");
          if (searchInput) {
            searchInput.focus();
            searchInput.select();
          }
          break;
        }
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
        case "F8":
          e.preventDefault();
          setActiveDialog("salesReturn");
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
        default:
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
        /* reserved for single-key shortcuts */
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
    fetchSales,
    clearStockData,
    openDrawer,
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

  // ── Odoo display totals (read-only mirror of CheckoutPanel defaults) ───────
  const displayTotals = useMemo(() => {
    const subtotal = state.cart.reduce(
      (sum, item) => sum + (item.price || 0) * (item.quantity || 0),
      0,
    );
    const itemDiscount = state.cart.reduce((sum, item) => {
      const gross = (item.price || 0) * (item.quantity || 0);
      return (
        sum +
        gross * ((parseFloat(item.discount) || 0) / 100) +
        (parseFloat(item.discount_amt) || 0) * (item.quantity || 0)
      );
    }, 0);

    const promotionCart = state.cart.map((item, index) => {
      const gross = (item.price || 0) * (item.quantity || 0);
      const lineDiscount =
        gross * ((parseFloat(item.discount) || 0) / 100) +
        (parseFloat(item.discount_amt) || 0) * (item.quantity || 0);
      const netAmount = Math.max(0, gross - lineDiscount);
      return {
        lineId: item.id || `line-${index}`,
        productId: item.productId,
        variantId: item.variantId,
        categoryId: item.categoryId || null,
        subCategoryId: item.subCategoryId || null,
        brandId: item.brandId || null,
        quantity: item.quantity,
        unitPrice: item.quantity > 0 ? netAmount / item.quantity : item.price,
        amount: netAmount,
        costPrice: item.costPrice,
      };
    });

    let promotionDiscount = 0;
    let appliedPromotions = [];
    let nearMissOffer = null;
    try {
      const pricing = calculatePromotions(promotionCart, promotions, {
        channel: "pos",
        branchId: selectedBranch?.id || null,
        customerId: state.customer?.id || null,
        isWholesale: Boolean(state.isWholesale),
        paymentMethod: posResponse?.data?.activePaymentMethods?.[0] || "cash",
        couponCode: null,
      });
      promotionDiscount = pricing?.orderPromotionDiscount || 0;
      appliedPromotions = pricing?.appliedPromotions || [];
      nearMissOffer = (pricing?.rejected || []).find(
        (entry) =>
          entry?.details?.missing !== undefined &&
          entry?.details?.missing !== null,
      );
    } catch {
      promotionDiscount = 0;
      appliedPromotions = [];
      nearMissOffer = null;
    }

    const totalDiscount = Math.min(subtotal, itemDiscount + promotionDiscount);
    const grandTotal = Math.max(0, subtotal - totalDiscount);
    const enableTax =
      finance?.enableTax !== false && finance?.enableTax !== "false";
    const taxRate =
      enableTax && finance?.taxRate ? parseFloat(finance.taxRate) / 100 : 0;
    const taxAmount = grandTotal * taxRate;
    const netTotal = Math.round((grandTotal + taxAmount) * 100) / 100;

    return {
      subtotal,
      itemDiscount,
      promotionDiscount,
      appliedPromotions,
      nearMissOffer,
      totalDiscount,
      taxAmount,
      netTotal,
    };
  }, [
    state.cart,
    state.isWholesale,
    state.customer,
    promotions,
    selectedBranch,
    finance,
    posResponse,
  ]);

  const itemCount = state.cart.reduce(
    (sum, item) => sum + (parseFloat(item.quantity) || 0),
    0,
  );

  const selectedLine =
    state.cart.find((item) => item.id === selectedLineId) || null;

  const updateLine = useCallback(
    (item, patch) => {
      if (patch.quantity !== undefined) {
        const quantity = Math.max(0, parseFloat(patch.quantity) || 0);
        if (
          item.stock !== undefined &&
          item.stock !== null &&
          quantity > item.stock
        ) {
          toast.error(`Warning: Only ${item.stock} in stock!`, {
            id: `stock-warn-${item.id}`,
          });
        }
        patch = { ...patch, quantity };
      }

      dispatch({
        type: "UPDATE_ITEM",
        payload: { id: item.id, ...patch },
      });

      if (
        patch.price !== undefined ||
        patch.discount !== undefined ||
        patch.discount_amt !== undefined
      ) {
        const price = patch.price !== undefined ? patch.price : item.price || 0;
        const discount =
          patch.discount !== undefined ? patch.discount : item.discount || 0;
        const discountAmt =
          patch.discount_amt !== undefined
            ? patch.discount_amt
            : item.discount_amt || 0;
        const cost = parseFloat(item.costPrice) || 0;

        if (cost > 0) {
          const finalPrice = price - price * (discount / 100) - discountAmt;
          const currency =
            useSettingsStore.getState().general?.localization?.currency ||
            "LKR";
          if (finalPrice < cost) {
            toast.warning(
              `Warning: Selling price (${currency} ${finalPrice.toFixed(2)}) is below Cost Price (${currency} ${cost.toFixed(2)})`,
              { id: `cost-warn-${item.id}` },
            );
          } else {
            toast.dismiss(`cost-warn-${item.id}`);
          }
        }
      }
    },
    [dispatch],
  );

  const removeLine = useCallback(
    (id) => {
      dispatch({ type: "REMOVE_ITEM", payload: id });
      if (selectedLineId === id) setSelectedLineId(null);
    },
    [dispatch, selectedLineId],
  );

  const handleModeChange = useCallback((nextMode) => {
    setEntryMode(nextMode);
    setEntryBuffer("");
  }, []);

  const handleDigit = useCallback((digit) => {
    setEntryBuffer((prev) => {
      if (digit === "." && prev.includes(".")) return prev;
      if (digit === "00" && (prev === "" || prev === "0")) return prev;
      if (prev === "0" && digit !== ".") return digit;
      return prev + digit;
    });
  }, []);

  const handleBackspace = useCallback(() => {
    setEntryBuffer((prev) => prev.slice(0, -1));
  }, []);

  const handleClearEntry = useCallback(() => setEntryBuffer(""), []);

  const applyEntry = useCallback(() => {
    if (!selectedLine) {
      toast.error("Select a cart line first");
      return;
    }
    const value = parseFloat(entryBuffer);
    if (!Number.isFinite(value)) return;
    if (value < 0) {
      toast.error("Negative values are not allowed");
      return;
    }

    if (entryMode === "qty") {
      if (value <= 0)
        dispatch({ type: "REMOVE_ITEM", payload: selectedLine.id });
      else
        dispatch({
          type: "UPDATE_ITEM",
          payload: { id: selectedLine.id, quantity: value },
        });
    } else if (entryMode === "disc") {
      dispatch({
        type: "UPDATE_ITEM",
        payload: {
          id: selectedLine.id,
          discount: Math.min(100, Math.max(0, value)),
        },
      });
    } else {
      dispatch({
        type: "UPDATE_ITEM",
        payload: {
          id: selectedLine.id,
          price: Math.max(0, value),
          hasCustomPrice: true,
        },
      });
    }
    setEntryBuffer("");
  }, [selectedLine, entryBuffer, entryMode, dispatch]);

  const triggerPayment = useCallback(() => {
    if (!state.cart.length) return;
    const ok = checkoutRef.current?.clickPayNow?.();
    if (!ok) toast.error("Payment is not ready yet");
  }, [state.cart.length]);

  const holdCurrentSale = useCallback(() => {
    handleHoldSale({
      adjustment: 0,
      selectedEmployeeIds: [],
      generalDiscount: 0,
      wholesaleDiscount: 0,
      onSuccess: resetSale,
    });
  }, [handleHoldSale, resetSale]);

  const openStockCheck = useCallback(() => {
    setActiveDialog("stock");
    clearStockData();
    setStockSearch("");
  }, [clearStockData]);

  const clearSale = useCallback(() => {
    if (
      state.cart.length > 0 &&
      !window.confirm("Clear the current sale and start a new one?")
    ) {
      return;
    }
    resetSale();
  }, [state.cart.length, resetSale]);

  const handleAction = useCallback(
    (key) => {
      switch (key) {
        case "holdSale":
          holdCurrentSale();
          break;
        case "holdList":
          setActiveDialog("holdList");
          fetchSales("draft");
          break;
        case "saleList":
          setActiveDialog("saleList");
          fetchSales("completed");
          break;
        case "salesReturn":
          setActiveDialog("salesReturn");
          break;
        case "checkStock":
          openStockCheck();
          break;
        case "openDrawer":
          openDrawer();
          break;
        case "printZRead":
          if (activeShift) {
            window.open(
              `/reports/sales/product?shift_id=${activeShift.id}&view=generated&auto_print=true`,
              "_blank",
            );
          } else {
            toast.error("You must have an active shift to print the Z-Read.");
          }
          break;
        case "reports":
          router.push("/reports");
          break;
        case "inventory":
          router.push("/products");
          break;
        case "calculator":
          setActiveDialog("calculator");
          break;
        case "clear":
          clearSale();
          break;
        default:
          break;
      }
    },
    [
      holdCurrentSale,
      fetchSales,
      openStockCheck,
      openDrawer,
      activeShift,
      router,
      clearSale,
    ],
  );

  return (
    <>
      {/* Mobile blocker */}
      <div className="flex h-screen flex-col items-center justify-center bg-background p-4 text-center md:hidden">
        <MonitorX className="h-16 w-16 text-muted-foreground" />
        <h1 className="mt-6 text-2xl font-bold">
          {t("pos.optimal_experience")}
        </h1>
        <p className="mt-2 max-w-sm text-muted-foreground">
          {t("pos.designed_for")}
        </p>
      </div>

      <div className="relative hidden h-screen flex-col bg-background font-sans text-foreground md:flex">
        <OdooTopBar
          terminalName={terminalName}
          branches={branches}
          selectedBranch={selectedBranch}
          setSelectedBranch={setSelectedBranch}
          isOnline={isOnline}
          theme={theme}
          onThemeToggle={handleThemeToggle}
          onFullscreen={handleToggleFullscreen}
          isFullscreen={isFullscreen}
          onExit={handleDashboardExit}
          onOpenShift={() => setIsShiftManagerOpen(true)}
          activeShift={activeShift}
          isWholesale={state.isWholesale}
          onWholesaleToggle={handleWholesaleToggle}
          isHardwareReady={isHardwareReady}
          onSync={refreshData}
          session={session}
          customers={customers}
          distributors={distributors}
          selectedCustomer={state.customer}
          selectedDistributor={state.distributor}
          onSelectCustomer={handleSelectCustomer}
          onSelectDistributor={handleSelectDistributor}
          onCustomerCreated={addCustomerToList}
          onDistributorCreated={addDistributorToList}
          isManufacturing={isManufacturing}
          itemCount={itemCount}
          total={displayTotals.netTotal}
          formatCurrency={formatCurrency}
        />

        <div className="flex flex-1 overflow-hidden">
          {/* LEFT — order / cart / totals / payment */}
          <section className="flex w-[42%] flex-col overflow-hidden border-r border-border">
            <div className="min-h-0 flex-1 overflow-y-auto">
              <OdooCartList
                cart={state.cart}
                selectedId={selectedLineId}
                onSelect={setSelectedLineId}
                onUpdate={updateLine}
                onRemove={removeLine}
                formatCurrency={formatCurrency}
                flattenedVariants={flattenedVariants}
              />
            </div>

            <div className="shrink-0 border-t border-border px-5 py-3">
              <div className="flex flex-col gap-1 text-[12px]">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="font-semibold tabular-nums">
                    {formatCurrency(displayTotals.subtotal)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Discounts</span>
                  <span className="font-semibold tabular-nums text-rose-500">
                    -{formatCurrency(displayTotals.totalDiscount)}
                  </span>
                </div>

                {displayTotals.appliedPromotions.map((promo) => (
                  <div
                    key={promo.id}
                    className="flex items-center justify-between gap-3 pl-3 text-[11px]"
                  >
                    <span className="truncate text-emerald-600 dark:text-emerald-400">
                      {promo.name}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      -{formatCurrency(promo.discount_amount)}
                    </span>
                  </div>
                ))}

                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Taxes</span>
                  <span className="font-semibold tabular-nums">
                    {formatCurrency(displayTotals.taxAmount)}
                  </span>
                </div>
              </div>

              {displayTotals.appliedPromotions.length === 0 &&
                displayTotals.nearMissOffer && (
                  <p className="mt-1.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                    {displayTotals.nearMissOffer.name}: add{" "}
                    {displayTotals.nearMissOffer.details?.missing} more item(s)
                    to unlock.
                  </p>
                )}

              <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
                <span className="text-sm font-bold text-foreground">Total</span>
                <span className="text-2xl font-bold tabular-nums text-foreground">
                  {formatCurrency(displayTotals.netTotal)}
                </span>
              </div>
            </div>

            <div className="shrink-0 border-t border-border">
              <OdooActionBar
                onAction={handleAction}
                cartEmpty={state.cart.length === 0}
                hasActiveShift={!!activeShift}
              />
            </div>

            {/* Bottom section: Numpad & Payment in standard Odoo layout (seamless, zero gap, flush) */}
            <div className="shrink-0 border-t border-border bg-card">
              <div className="flex items-stretch h-[240px]">
                {/* Embedded Numpad */}
                <div className="flex-1 min-w-0 border-r border-border">
                  <OdooNumpad
                    buffer={entryBuffer}
                    mode={entryMode}
                    onMode={handleModeChange}
                    onDigit={handleDigit}
                    onBackspace={handleBackspace}
                    onClear={handleClearEntry}
                    onApply={applyEntry}
                    disabled={!selectedLine}
                    lineLabel={selectedLine?.name}
                  />
                </div>

                {/* Big Payment Action Button */}
                <button
                  type="button"
                  onClick={triggerPayment}
                  disabled={state.cart.length === 0}
                  className="w-32 sm:w-36 shrink-0 flex flex-col items-center justify-center gap-2 bg-emerald-600 p-3 text-white transition-all hover:bg-emerald-700 active:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-emerald-600/50"
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-100">
                    Pay Now
                  </span>
                  <span className="text-xl font-black uppercase tracking-wide">
                    Payment
                  </span>
                  <span className="rounded bg-black/20 px-2.5 py-1 text-sm font-bold tabular-nums">
                    {formatCurrency(displayTotals.netTotal)}
                  </span>
                </button>
              </div>
            </div>
          </section>

          {/* RIGHT — products */}
          <section className="flex w-[58%] flex-col overflow-hidden bg-muted/30">
            <OdooProductPanel
              allProducts={allProducts}
              flattenedVariants={flattenedVariants}
              isWholesale={state.isWholesale}
              onAddToCart={handleAddToCart}
              search={productSearch}
              setSearch={setProductSearch}
              searchRef={searchRef}
              formatCurrency={formatCurrency}
            />
          </section>
        </div>
      </div>

      {/* Hidden checkout engine — owns totals, promotions, tender state */}
      <div className="hidden" aria-hidden="true">
        <CheckoutPanel
          ref={checkoutRef}
          cart={state.cart}
          isWholesale={state.isWholesale}
          promotions={promotions}
          branchId={selectedBranch?.id}
          handlePayNow={(args) =>
            handlePayNow({
              ...args,
              dining_type: queryDiningType || args.dining_type,
              dining_table_id: queryTableId || args.dining_table_id,
              sale_id: querySaleId || args.sale_id,
              waiter_id: session?.user?.id,
            })
          }
          handleHoldSale={(args) =>
            handleHoldSale({
              ...args,
              dining_type: queryDiningType || args.dining_type,
              dining_table_id: queryTableId || args.dining_table_id,
              sale_id: querySaleId || args.sale_id,
              waiter_id: session?.user?.id,
            })
          }
          onHoldList={() => {
            setActiveDialog("holdList");
            fetchSales("draft");
          }}
          onSaleList={() => {
            setActiveDialog("saleList");
            fetchSales("completed");
          }}
          onCheckStock={openStockCheck}
          activeEmployees={activeEmployees}
          defaultEmployeeIds={session?.user?.id ? [session.user.id] : []}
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
        onConfirm={() =>
          handleAddToCart(
            itemPendingOutStock?.item,
            itemPendingOutStock?.quantity,
            false,
            true,
          )
        }
        onBatchSelect={handleBatchSelectOutStock}
      />

      {activeDialog === "calculator" && (
        <Calculator onClose={() => setActiveDialog(null)} />
      )}

      {/* Line keypad — Odoo keeps the keypad off the main order screen */}
      <Dialog
        open={activeDialog === "numpad"}
        onOpenChange={(open) => setActiveDialog(open ? "numpad" : null)}
      >
        <DialogContent className="max-w-sm gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b border-border px-4 py-3 pr-12">
            <DialogTitle className="text-sm font-bold">Edit line</DialogTitle>
          </DialogHeader>
          <div className="h-[420px]">
            <OdooNumpad
              buffer={entryBuffer}
              mode={entryMode}
              onMode={handleModeChange}
              onDigit={handleDigit}
              onBackspace={handleBackspace}
              onClear={handleClearEntry}
              onApply={applyEntry}
              disabled={!selectedLine}
              lineLabel={selectedLine?.name}
            />
          </div>
        </DialogContent>
      </Dialog>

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
