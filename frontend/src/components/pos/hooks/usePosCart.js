"use client";

import { useReducer, useCallback, useEffect, useRef } from "react";

/** Accept an array (or JSON string) of add-ons and normalise the shape. */
export function normalizeModifiers(value) {
  let list = value;
  if (typeof list === "string") {
    try { list = JSON.parse(list); } catch { list = []; }
  }
  if (!Array.isArray(list)) return [];
  return list
    .filter((m) => m && (m.id || m.name))
    .map((m) => ({
      id: m.id,
      name: m.name || "Add-on",
      price: parseFloat(m.price) || 0,
      group_id: m.group_id || null,
      group_name: m.group_name || null,
    }));
}

export function getModifiersTotal(modifiers) {
  return normalizeModifiers(modifiers).reduce((sum, m) => sum + (parseFloat(m.price) || 0), 0);
}

export function getModifierKey(modifiers) {
  return normalizeModifiers(modifiers)
    .map((m) => m.id || m.name)
    .sort()
    .join(",") || "none";
}

function cartReducer(state, action) {
  switch (action.type) {
    case "ADD_ITEM": {
      const { product, quantity: payloadQty, batchId, serials: payloadSerials } = action.payload;
      const qtyToAdd = payloadQty !== undefined ? parseFloat(payloadQty) : 1;

      // Serial/IMEI-tracked units: each scanned unit stays on its own line
      const serials = Array.isArray(payloadSerials) ? payloadSerials.filter(Boolean) : [];
      const serialKey = serials.length ? `_${serials.join("|")}` : "";

      // Add-ons chosen in the POS picker. Stored on the line so they can be
      // shown in the cart, sent to the API, and printed on receipts.
      const modifiers = normalizeModifiers(product.modifiers);
      const modifiersTotal = getModifiersTotal(modifiers);
      const basePrice = action.payload.price || (state.isWholesale ? (product.wholesalePrice || 0) : (product.retailPrice || 0)) || 0;
      const price = parseFloat((basePrice + modifiersTotal).toFixed(2));

      // Items are unique by (variantId + batchId + selected add-ons) AND whether
      // they've been saved to the database or not. Two burgers with different
      // toppings must stay on separate lines.
      const modifierKey = getModifierKey(modifiers);
      const itemKey = `${product.variantId || product.id}_${batchId || 'default'}_${modifierKey}${serialKey}`;
      const existingIndex = state.cart.findIndex((i) => `${i.variantId}_${i.batchId || 'default'}_${getModifierKey(i.modifiers)}` === itemKey && !i.isSaved);

      if (existingIndex > -1) {
        const updated = [...state.cart];
        updated[existingIndex] = { ...updated[existingIndex], quantity: updated[existingIndex].quantity + qtyToAdd };
        return { ...state, cart: updated };
      }
      return {
        ...state,
        cart: [
          ...state.cart,
          {
            id: itemKey, // Unique key for cart items
            productId: product.productId || product.product_id || (product.variants ? product.id : null),
            variantId: product.variantId || (product.variants ? (product.variants[0]?.id) : product.id),
            batchId: batchId || null,
            barcode: product.barcode,
            name: product.name || product.fullName || "Unknown Item",
            size: product.size,
            quantity: qtyToAdd,
            price,
            basePrice,
            modifiers,
            categoryId: product.categoryId || product.mainCategoryId || null,
            subCategoryId: product.subCategoryId || null,
            brandId: product.brandId || null,
            mrp: product.mrpPrice || product.mrp || price,
            discount: 0,
            discount_amt: 0,
            unit: product.unit || 'pc',
            stock: product.stock || 0,
            costPrice: product.costPrice || 0,
            expiry_date: product.expiry_date || null,
            batch_number: product.batch_number || null,
            serials,
            trackSerial: product.trackSerial || false,
          },
        ],
      };
    }
    case "REMOVE_ITEM":
      return { ...state, cart: state.cart.filter((i) => i.id !== action.payload) };
    case "UPDATE_ITEM":
      return {
        ...state,
        cart: state.cart.map((i) =>
          i.id === action.payload.id ? { ...i, ...action.payload } : i
        ),
      };
    case "SET_CUSTOMER":
      return { ...state, customer: action.payload, distributor: null };
    case "SET_DISTRIBUTOR":
      return { ...state, distributor: action.payload, customer: null };
    case "TOGGLE_WHOLESALE": {
      const { isWholesale, flatVariants, isManufacturing } = action.payload;
      return {
        ...state,
        isWholesale,
        customer: (isWholesale && isManufacturing) ? null : state.customer,
        distributor: (isWholesale && isManufacturing) ? state.distributor : null,
        cart: state.cart.map((item) => {
          const v = flatVariants.find((p) => p.id === item.variantId);
          if (!v || item.hasCustomPrice) return item;
          const nextBase = isWholesale ? v.wholesalePrice : v.retailPrice;
          return {
            ...item,
            basePrice: nextBase,
            price: parseFloat((nextBase + getModifiersTotal(item.modifiers)).toFixed(2)),
          };
        }),
      };
    }
    case "RESUME_SALE": {
      const { cart, customer, distributor, isWholesale, activeTabId } = action.payload;
      return { ...state, cart, customer, distributor, isWholesale: isWholesale || false, activeTabId: activeTabId || null };
    }
    case "CLEAR_CART":
      return { ...state, customer: null, distributor: null, cart: [], isWholesale: false, activeTabId: null };
    default:
      return state;
  }
}

const INITIAL_STATE = { cart: [], customer: null, distributor: null, isWholesale: false, activeTabId: null };

// Lean hook — only cart + customer. ALL checkout inputs live in CheckoutPanel.
export function usePosCart() {
  const [state, dispatch] = useReducer(cartReducer, INITIAL_STATE);
  const channelRef = useRef(null);

  // Initialize a persistent BroadcastChannel once on mount
  useEffect(() => {
    if (typeof window !== "undefined" && typeof BroadcastChannel !== "undefined") {
      channelRef.current = new BroadcastChannel("pos_customer_display");
      return () => {
        channelRef.current?.close();
        channelRef.current = null;
      };
    }
  }, []);

  // Broadcast cart updates in real-time over the persistent channel
  useEffect(() => {
    if (channelRef.current) {
      try {
        channelRef.current.postMessage({
          type: "cart_update",
          payload: {
            cart: state.cart,
            customer: state.customer,
            isWholesale: state.isWholesale,
          },
        });
      } catch (e) {
        console.error("Failed to post cart_update to customer display:", e);
      }
    }
  }, [state.cart, state.customer, state.isWholesale]);

  const handleSelectCustomer = useCallback((customer) => {
    dispatch({ type: "SET_CUSTOMER", payload: customer });
  }, []);

  const handleSelectDistributor = useCallback((distributor) => {
    dispatch({ type: "SET_DISTRIBUTOR", payload: distributor });
  }, []);

  return { state, dispatch, handleSelectCustomer, handleSelectDistributor };
}
