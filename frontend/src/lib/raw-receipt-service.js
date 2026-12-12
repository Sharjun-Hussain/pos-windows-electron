// raw-receipt-service.js
import { BRAND } from "@/config/brand";
import { EscPosEncoder } from './esc-pos';
import { useSettingsStore } from '@/store/useSettingsStore';
import { formatInTimeZone } from 'date-fns-tz';

const cleanUnicode = (str) => {
  if (!str) return '';
  // 1. Remove all non-ASCII characters (which turn into '?')
  let cleaned = str.replace(/[^\x00-\x7F]/g, "");
  // 2. Remove empty brackets () or [] if the unicode removal left them empty
  cleaned = cleaned.replace(/\(\s*\)/g, "").replace(/\[\s*\]/g, "");
  // 3. Trim extra spaces
  return cleaned.trim();
};

// Variant label for receipts: prefers attribute pills (Color: Black), then the
// variant name from any shape (backend product_variant, saved sale, cart size).
const resolveReceiptVariantLabel = (item) => {
  if (!item) return '';
  const avs = item.product_variant?.attribute_values || item.variant?.attribute_values || item.attribute_values;
  if (avs && avs.length > 0) {
    return avs.map((av) => ((av.attribute?.name ? `${av.attribute.name}: ` : '') + (av.value || '')).trim()).filter(Boolean).join(' / ');
  }
  const nm = item.product_variant?.name || item.variant?.name || item.variant_name || item.size || '';
  return nm === 'Default' ? '' : nm;
};

const fetchLogoAsDataUri = async (url) => {
  if (!url) return null;
  if (url.startsWith('data:')) return url;
  if (!url.startsWith('http')) {
      const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.replace('/api/v1', '');
      url = `${baseUrl}/${url}`;
  }
  try {
    const token = localStorage.getItem('erp_token');
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const response = await fetch(url, { headers });
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch (e) {
    console.warn('[rawReceiptService] Logo fetch failed:', e);
    return null;
  }
};

const formatDate = (dateStr) => {
  try {
    const dateObj = new Date(dateStr || new Date());
    if (isNaN(dateObj.getTime())) return dateStr;

    const state = useSettingsStore.getState();
    const tz = state.general?.localization?.timeZone;

    if (tz) {
      // Use org timezone from settings — matches the date-utils.js pattern
      return formatInTimeZone(dateObj, tz, 'dd/MM/yyyy HH:mm');
    }

    // Fallback: browser local timezone
    return dateObj.toLocaleString('en-GB', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).replace(',', '');
  } catch (e) {
    return dateStr;
  }
};

export const generateRawReceiptBuffer = async (sale, settingsObj, business, branch, terminalName) => {
  // Use settings from params or fallback to store
  const settings = settingsObj || useSettingsStore.getState();
  
  const { 
      paperWidth, 
      showLogo, showHeader, headerText, 
      showFooter, footerText, 
      refundPolicy, showRefundPolicy, 
      showBarcode,
      showDateTime = true,
      showUser = true,
      showCustomer = true,
      showSalesType = true,
      showTax = true,
      showDiscount = true,
      showMrpSavings = true
  } = settings;

  const businessName = business?.name || BRAND.name.toUpperCase();
  const businessAddress = business?.address || branch?.address || '';
  const businessPhone = business?.phone || branch?.phone || '';
  const taxId = business?.tax_id || '';
  const businessLogo = business?.logo;

  // Shopify / e-commerce delivery details (stored as JSON in sale.notes)
  let deliveryFee = 0;
  let shippingAddress = null;
  try {
    const n = sale.notes ? JSON.parse(sale.notes) : {};
    deliveryFee = parseFloat(n.delivery_fees || n.ecommerce_shipping_fee || 0) || 0;
    if (n.shipping_address && typeof n.shipping_address === 'object') {
      shippingAddress = n.shipping_address;
    }
  } catch (e) {}

  const encoder = new EscPosEncoder({ printerModel: settings.printerModel || 'xprinter' });
  encoder.initialize();

  // FORCE BOLD FOR THE ENTIRE RECEIPT TO MAKE IT DARK
  encoder.bold(true);

  // Header
  encoder.align('center');

  if (showLogo && businessLogo) {
    try {
      const logoDataUri = await fetchLogoAsDataUri(businessLogo);
      if (logoDataUri) {
        await encoder.image(logoDataUri, paperWidth === '80mm' ? 384 : 256);
        encoder.feed(1);
      }
    } catch (err) {
      console.error("Failed to append logo", err);
    }
  }

  let formattedName = businessName.toUpperCase();
  if (settings.printerModel === 'sam4s') {
      const maxDW = paperWidth === '80mm' ? 23 : 16;
      if (formattedName.length < maxDW) {
          const pad = Math.floor((maxDW - formattedName.length) / 2);
          formattedName = ' '.repeat(Math.max(0, pad)) + formattedName;
      }
  }

  encoder.size(2, 2).line(formattedName).size(1, 1);

  if (businessAddress) encoder.line(businessAddress.toUpperCase());
  if (businessPhone) encoder.line(`TEL: ${businessPhone}`);
  if (taxId) encoder.line(`VAT/TIN: ${taxId}`);
  if (showHeader && headerText && headerText !== "Sale Invoice") {
      encoder.line(headerText.toUpperCase());
  }

  const lineLength = paperWidth === '80mm' ? 46 : 32;

  encoder.divider(lineLength, '=');
  const titleStr = showSalesType
    ? (sale.is_wholesale !== undefined ? (sale.is_wholesale ? 'WHOLESALE SALE' : 'RETAIL SALE') : 'SALE INVOICE')
    : 'SALE INVOICE';
  encoder.size(2, 1).line(titleStr).size(1, 1);
  encoder.divider(lineLength, '=').align('left');

  const invStr = sale.invoice_number || 'DRAFT';
  encoder.line(`INVOICE:${' '.repeat(Math.max(1, lineLength - 8 - invStr.length))}${invStr}`);
  
  if (showDateTime) {
      const dateStr = formatDate(sale.created_at);
      encoder.line(`DATE:${' '.repeat(Math.max(1, lineLength - 5 - dateStr.length))}${dateStr}`);
  }
  
  if (showCustomer) {
      const customerStr = (sale.distributor?.name || sale.customer?.name || sale.customer_name || '').toUpperCase();
      if (customerStr) {
        encoder.line(`CUSTOMER:${' '.repeat(Math.max(1, lineLength - 9 - customerStr.length))}${customerStr.substring(0, lineLength - 9)}`);
      }
  }
  
  if (showUser && sale.sellers && sale.sellers.length > 0) {
      const sellerStr = sale.sellers.map(s => s.name).join(", ").substring(0, lineLength - 5).toUpperCase();
      encoder.line(`USER:${' '.repeat(Math.max(1, lineLength - 5 - sellerStr.length))}${sellerStr}`);
  }
  
  if (terminalName) {
      encoder.line(`TERM:${' '.repeat(Math.max(1, lineLength - 5 - terminalName.length))}${terminalName.substring(0, lineLength - 5).toUpperCase()}`);
  }

  if (shippingAddress && (shippingAddress.address1 || shippingAddress.city)) {
    const shipName = cleanUnicode((shippingAddress.name || sale.customer?.name || sale.customer_name || '').toUpperCase());
    const shipLine1 = cleanUnicode([shippingAddress.address1, shippingAddress.address2].filter(Boolean).join(", ").toUpperCase());
    const shipLine2 = cleanUnicode([shippingAddress.city, shippingAddress.province, shippingAddress.zip, shippingAddress.country].filter(Boolean).join(", ").toUpperCase());

    if (shipName) {
      encoder.line(`SHIP TO:${' '.repeat(Math.max(1, lineLength - 8 - shipName.length))}${shipName.substring(0, lineLength - 8)}`);
    }

    const wrapToLines = (text, max) => {
      if (!text) return;
      const words = text.split(" ");
      let cur = "";
      for (const word of words) {
        if ((cur + (cur ? " " : "") + word).length <= max) {
          cur += (cur ? " " : "") + word;
        } else {
          if (cur) encoder.line(cur);
          cur = word;
        }
      }
      if (cur) encoder.line(cur);
    };
    wrapToLines(shipLine1, lineLength);
    wrapToLines(shipLine2, lineLength);

    if (shippingAddress.phone) {
      const phoneStr = cleanUnicode(shippingAddress.phone.toUpperCase());
      encoder.line(`PHONE:${' '.repeat(Math.max(1, lineLength - 6 - phoneStr.length))}${phoneStr.substring(0, lineLength - 6)}`);
    }
  }

  encoder.divider(lineLength, '=');

  // Items Table Header
  encoder.line(lineLength === 46 ? '# DESCRIPTION         QTY    PRICE      AMOUNT' : '# DESCRIPTION  QTY  PRICE AMOUNT');
  encoder.divider(lineLength, '=');

  // Items
  let totalMrpSaved = 0;
  const items = sale.items || sale.sale_items || [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const maxNameLen = lineLength === 46 ? 46 : 32;
    const rawProdName = cleanUnicode((item.product_name || item.product?.name || item.name || 'Item').toUpperCase());
    const variantName = cleanUnicode(resolveReceiptVariantLabel(item).toUpperCase());
    let fullItemName = `${i + 1} ${rawProdName}`;
    if (variantName && variantName !== rawProdName && variantName !== 'DEFAULT') {
      fullItemName += ` - ${variantName}`;
    }
    
    if (fullItemName.length <= maxNameLen) {
      encoder.line(fullItemName);
    } else {
      let currentLine = "";
      const words = fullItemName.split(" ");
      for (let w = 0; w < words.length; w++) {
        const word = words[w];
        if (currentLine.length + word.length + (currentLine ? 1 : 0) > maxNameLen) {
          if (currentLine) encoder.line(currentLine);
          currentLine = "  " + word; // Indent next line
        } else {
          currentLine += (currentLine ? " " : "") + word;
        }
      }
      if (currentLine) {
        encoder.line(currentLine);
      }
    }

    const priceStr = parseFloat(item.unit_price || item.price || 0).toLocaleString(undefined, { minimumFractionDigits: 2 });
    const lineTotal = parseFloat((item.unit_price || item.price || 0) * item.quantity).toLocaleString(undefined, { minimumFractionDigits: 2 });
    
    const numQty = Number(item.quantity);
    // Resolve unit: flat field (new sales from cart) OR nested product.unit (old sales from backend API)
    const rawUnit = item.unit || item.product?.unit?.short_name || item.product?.unit?.name || '';
    const itemUnit = rawUnit.toLowerCase();
    const isKgUnit = itemUnit === 'kg' || itemUnit === 'kilogram';
    let qtyStr;
    if (isKgUnit && !Number.isInteger(numQty) && numQty < 1 && numQty > 0) {
      qtyStr = `${parseFloat((numQty * 1000).toFixed(2))}g x ${priceStr}`;
    } else {
      qtyStr = `${numQty} x ${priceStr}`;
    }

    const spaces = lineLength - qtyStr.length - lineTotal.length - 3;
    encoder.line(`${' '.repeat(Math.max(0, spaces > 0 ? spaces : 16))}${qtyStr}   ${lineTotal}`);

    // Manual or apportioned discount
    const discount = item.manual_discount !== undefined ? parseFloat(item.manual_discount) : parseFloat(item.discount_amount || 0);
    if (showDiscount && discount > 0) {
      encoder.line(`  * DISCOUNT: ${discount.toLocaleString()}`);
    }
    
    // Tax
    const tax = parseFloat(item.tax_amount || 0);
    if (showTax && tax > 0) {
       encoder.line(`  TAX:  ${tax.toLocaleString(undefined, { minimumFractionDigits: 2 })}`);
    }

    if (showMrpSavings && !sale.is_wholesale && item.mrp_price > item.unit_price) {
        const lineMrpSave = (item.mrp_price - item.unit_price) * item.quantity;
        totalMrpSaved += lineMrpSave;
        encoder.line(`  MRP SAVE: ${lineMrpSave.toLocaleString()}`);
    }
  }

  encoder.divider(lineLength, '=');

  // Totals
  const goodsSubtotal = Math.max(0, parseFloat(sale.total_amount || 0) - deliveryFee);
  const subtotalStr = goodsSubtotal.toLocaleString(undefined, { minimumFractionDigits: 2 });
  encoder.line(`SUB TOTAL:${' '.repeat(Math.max(1, lineLength - 10 - subtotalStr.length))}${subtotalStr}`);

  if (deliveryFee > 0) {
    const feeStr = deliveryFee.toLocaleString(undefined, { minimumFractionDigits: 2 });
    encoder.line(`DELIVERY:${' '.repeat(Math.max(1, lineLength - 9 - feeStr.length))}${feeStr}`);
  }

  if (showMrpSavings && !sale.is_wholesale && totalMrpSaved > 0) {
    const savedStr = totalMrpSaved.toLocaleString();
    encoder.line(`YOU SAVED (MRP):${' '.repeat(Math.max(1, lineLength - 16 - savedStr.length))}${savedStr}`);
  } 
  
  if (showDiscount && parseFloat(sale.discount_amount) > 0) {
    const discountStr = `-${parseFloat(sale.discount_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
    const label = `YOUR TOTAL DISCOUNT:`;
    encoder.line(`${label}${' '.repeat(Math.max(1, lineLength - label.length - discountStr.length))}${discountStr}`);
  }

  if (showTax && parseFloat(sale.tax_amount) > 0) {
    const taxStr = parseFloat(sale.tax_amount).toLocaleString(undefined, { minimumFractionDigits: 2 });
    encoder.line(`TAX:${' '.repeat(Math.max(1, lineLength - 4 - taxStr.length))}${taxStr}`);
  }
  
  if (parseFloat(sale.adjustment || 0) !== 0) {
    const adjStr = parseFloat(sale.adjustment).toLocaleString(undefined, { minimumFractionDigits: 2 });
    encoder.line(`ADJUSTMENT:${' '.repeat(Math.max(1, lineLength - 11 - adjStr.length))}${adjStr}`);
  }

  encoder.divider(lineLength, '=');
  const storeState = useSettingsStore.getState();
  const currencyStr = storeState.general?.localization?.currency || business?.currency || settings.currency || 'LKR';
  const totalStr = `${currencyStr} ` + parseFloat(sale.payable_amount || sale.net_total || 0).toLocaleString();
  const bigLineLen = Math.floor(lineLength / 2);
  encoder.size(2, 2);
  encoder.line(`TOTAL:${' '.repeat(Math.max(1, bigLineLen - 6 - totalStr.length))}${totalStr}`);
  encoder.size(1, 1);
  encoder.divider(lineLength, '=');

  // Payments
  const parseAmt = (val) => parseFloat(String(val || 0).replace(/,/g, '')) || 0;

  if (sale.payments && sale.payments.length > 0) {
    let totalPaid = 0;
    sale.payments.forEach(pmt => {
      const amt = parseAmt(pmt.amount);
      totalPaid += amt;
      const methodStr = `${(pmt.payment_method || 'CASH').toUpperCase()} PAID:`;
      const amtStr = amt.toLocaleString(undefined, { minimumFractionDigits: 2 });
      encoder.line(`${methodStr}${' '.repeat(Math.max(1, lineLength - methodStr.length - amtStr.length))}${amtStr}`);
    });

    const payableAmount = parseAmt(sale.payable_amount || sale.net_total);
    if (totalPaid > payableAmount) {
      const changeStr = (totalPaid - payableAmount).toLocaleString(undefined, { minimumFractionDigits: 2 });
      encoder.line(`CHANGE:${' '.repeat(Math.max(1, lineLength - 7 - changeStr.length))}${changeStr}`);
    }
  } else {
    let paidAmount = parseAmt(sale.paid_amount || sale.payable_amount || sale.net_total);
    const payableAmount = parseAmt(sale.payable_amount || sale.net_total);

    const methodStr = `${(sale.payment_method || 'CASH').toUpperCase()} PAID:`;
    const amtStr = paidAmount.toLocaleString(undefined, { minimumFractionDigits: 2 });
    encoder.line(`${methodStr}${' '.repeat(Math.max(1, lineLength - methodStr.length - amtStr.length))}${amtStr}`);

    if (paidAmount > payableAmount) {
      const changeStr = (paidAmount - payableAmount).toLocaleString(undefined, { minimumFractionDigits: 2 });
      encoder.line(`CHANGE:${' '.repeat(Math.max(1, lineLength - 7 - changeStr.length))}${changeStr}`);
    }
  }

  encoder.divider(lineLength, '=');

  // Footer & Barcode
  encoder.align('center');
  
  const printWrappedLine = (text, maxLength) => {
      if (!text) return;
      const lines = text.split(/\r?\n/);
      for (const line of lines) {
          const words = line.split(" ");
          let currentLine = "";
          
          for (const word of words) {
              if ((currentLine + (currentLine ? " " : "") + word).length <= maxLength) {
                  currentLine += (currentLine ? " " : "") + word;
              } else {
                  if (currentLine) encoder.line(currentLine);
                  currentLine = word;
              }
          }
          if (currentLine) encoder.line(currentLine);
      }
  };

  if (showRefundPolicy && refundPolicy) {
      encoder.line("");
      encoder.line("REFUND & RETURN POLICY");
      printWrappedLine(refundPolicy.toUpperCase(), lineLength);
  }

  encoder.line("");
  
  if (showFooter) {
      if (footerText) {
          printWrappedLine(footerText.toUpperCase(), lineLength);
      } else {
          encoder.line('THANK YOU FOR YOUR BUSINESS!');
          encoder.line('PLEASE VISIT AGAIN.');
      }
  }

  encoder.newline();
  encoder.line(`POWERED BY ${BRAND.name.toUpperCase()}`);
  encoder.line(`(c) ${new Date().getFullYear()}  ${BRAND.domain.toUpperCase()}`);

  encoder.newline();
  try {
    if (showBarcode && sale.invoice_number) {
      encoder.barcode(sale.invoice_number);
    }
  } catch (e) { }

  encoder.cut();
  return encoder.encode(); // returns Uint8Array
};

export const generateRawRestaurantReceiptBuffer = async (sale, settingsObj, business, branch, terminalName) => {
  const settings = settingsObj || useSettingsStore.getState();
  
  const { 
      paperWidth, 
      showLogo, showHeader, headerText, 
      showFooter, footerText, 
      refundPolicy, showRefundPolicy, 
      showBarcode,
      showDateTime = true,
      showUser = true,
      showCustomer = true,
      showTax = true,
      showDiscount = true,
  } = settings;

  const businessName = business?.name || BRAND.name.toUpperCase();
  const businessAddress = business?.address || branch?.address || '';
  const businessPhone = business?.phone || branch?.phone || '';
  const taxId = business?.tax_id || '';
  const businessLogo = business?.logo;

  const encoder = new EscPosEncoder({ printerModel: settings.printerModel || 'xprinter' });
  encoder.initialize();

  // FORCE BOLD FOR THE ENTIRE RECEIPT TO MAKE IT DARK
  encoder.bold(true);

  // Header
  encoder.align('center');

  if (showLogo && businessLogo) {
    try {
      const logoDataUri = await fetchLogoAsDataUri(businessLogo);
      if (logoDataUri) {
        await encoder.image(logoDataUri, paperWidth === '80mm' ? 384 : 256);
        encoder.feed(1);
      }
    } catch (err) {
      console.error("Failed to append logo", err);
    }
  }

  let formattedName = businessName.toUpperCase();
  if (settings.printerModel === 'sam4s') {
      const maxDW = paperWidth === '80mm' ? 23 : 16;
      if (formattedName.length < maxDW) {
          const pad = Math.floor((maxDW - formattedName.length) / 2);
          formattedName = ' '.repeat(Math.max(0, pad)) + formattedName;
      }
  }

  encoder.size(2, 2).line(formattedName).size(1, 1);

  if (businessAddress) encoder.line(businessAddress.toUpperCase());
  if (businessPhone) encoder.line(`TEL: ${businessPhone}`);
  if (taxId) encoder.line(`VAT/TIN: ${taxId}`);
  if (showHeader && headerText && headerText !== "Sale Invoice") {
      encoder.line(headerText.toUpperCase());
  }

  const lineLength = paperWidth === '80mm' ? 46 : 32;

  // Restaurant Specific Header Block
  encoder.divider(lineLength, '-');
  encoder.newline();
  const diningTypeFormatted = sale.dining_type ? sale.dining_type.replace("_", " ").toUpperCase() : "DINE IN";
  
  // Center dining type, large text
  encoder.size(2, 2).align('center').line(diningTypeFormatted);
  if (sale.table_number) {
    encoder.line(`[ TABLE ${sale.table_number} ]`);
  }
  encoder.size(1, 1).newline();
  
  // Meta box
  encoder.divider(lineLength, '-').align('left');

  const invStr = sale.invoice_number || 'DRAFT';
  encoder.line(`INVOICE:${' '.repeat(Math.max(1, lineLength - 8 - invStr.length))}${invStr}`);
  
  if (showDateTime) {
      const dateStr = formatDate(sale.created_at);
      encoder.line(`DATE:${' '.repeat(Math.max(1, lineLength - 5 - dateStr.length))}${dateStr}`);
  }

  if (showCustomer) {
      const customerStr = (sale.customer?.name || sale.customer_name || '').toUpperCase();
      if (customerStr) {
        encoder.line(`CUST:${' '.repeat(Math.max(1, lineLength - 5 - customerStr.length))}${customerStr.substring(0, lineLength - 5)}`);
      }
  }
  
  if (showUser && sale.sellers && sale.sellers.length > 0) {
      const sellerStr = sale.sellers.map(s => s.name).join(", ").substring(0, lineLength - 7).toUpperCase();
      encoder.line(`SERVER:${' '.repeat(Math.max(1, lineLength - 7 - sellerStr.length))}${sellerStr}`);
  }
  
  if (terminalName) {
      encoder.line(`TERM:${' '.repeat(Math.max(1, lineLength - 5 - terminalName.length))}${terminalName.substring(0, lineLength - 5).toUpperCase()}`);
  }

  encoder.divider(lineLength, '-');

  // Items Table Header
  encoder.line(lineLength === 46 ? '# DESCRIPTION         QTY    PRICE      AMOUNT' : '# DESCRIPTION  QTY  PRICE AMOUNT');
  encoder.divider(lineLength, '=');

  // Consolidate appended items
  const groupedItemsMap = (sale.items || sale.sale_items || []).reduce((acc, item) => {
    const key = `${item.product_id}_${item.product_variant_id || "none"}_${item.unit_price}`;
    if (!acc[key]) {
      acc[key] = { ...item };
    } else {
      acc[key].quantity = parseFloat(acc[key].quantity) + parseFloat(item.quantity);
      acc[key].discount_amount = parseFloat(acc[key].discount_amount || 0) + parseFloat(item.discount_amount || 0);
      acc[key].tax_amount = parseFloat(acc[key].tax_amount || 0) + parseFloat(item.tax_amount || 0);
      if (acc[key].manual_discount !== undefined && item.manual_discount !== undefined) {
        acc[key].manual_discount = parseFloat(acc[key].manual_discount) + parseFloat(item.manual_discount);
      }
    }
    return acc;
  }, {});
  
  const items = Object.values(groupedItemsMap);

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const maxNameLen = lineLength === 46 ? 46 : 32;
    const rawProdName = cleanUnicode((item.product_name || item.product_variant?.product?.name || item.product?.name || item.name || 'Item').toUpperCase());
    const fullItemName = `${i + 1} ${rawProdName}`;
    
    if (fullItemName.length <= maxNameLen) {
      encoder.line(fullItemName);
    } else {
      let currentLine = "";
      const words = fullItemName.split(" ");
      for (let w = 0; w < words.length; w++) {
        const word = words[w];
        if (currentLine.length + word.length + (currentLine ? 1 : 0) > maxNameLen) {
          if (currentLine) encoder.line(currentLine);
          currentLine = "  " + word; // Indent next line
        } else {
          currentLine += (currentLine ? " " : "") + word;
        }
      }
      if (currentLine) {
        encoder.line(currentLine);
      }
    }

    const variantName = cleanUnicode(resolveReceiptVariantLabel(item).toUpperCase());
    if (variantName && variantName !== rawProdName && variantName !== 'DEFAULT') {
      const fullVarName = `  [${variantName}]`;
      if (fullVarName.length <= maxNameLen) encoder.line(fullVarName);
      else encoder.line(fullVarName.substring(0, maxNameLen));
    }
    
    if (item.cooking_notes) {
      const notes = cleanUnicode(`  * ${item.cooking_notes.toUpperCase()}`);
      if (notes.length <= maxNameLen) {
        encoder.line(notes);
      } else {
        let rem = notes;
        while (rem.length > 0) {
          encoder.line(rem.substring(0, maxNameLen));
          rem = rem.substring(maxNameLen);
          if(rem.length > 0) rem = `    ${rem}`;
        }
      }
    }

    const priceStr = parseFloat(item.unit_price || item.price || 0).toLocaleString(undefined, { minimumFractionDigits: 2 });
    const lineTotal = parseFloat((item.unit_price || item.price || 0) * item.quantity).toLocaleString(undefined, { minimumFractionDigits: 2 });
    
    const numQty = Number(item.quantity);
    const rawUnit = item.unit || item.product?.unit?.short_name || item.product?.unit?.name || '';
    const itemUnit = rawUnit.toLowerCase();
    const isKgUnit = itemUnit === 'kg' || itemUnit === 'kilogram';
    let qtyStr;
    if (isKgUnit && !Number.isInteger(numQty) && numQty < 1 && numQty > 0) {
      qtyStr = `${parseFloat((numQty * 1000).toFixed(2))}g x ${priceStr}`;
    } else {
      qtyStr = `${numQty} x ${priceStr}`;
    }

    const spaces = lineLength - qtyStr.length - lineTotal.length - 3;
    encoder.line(`${' '.repeat(Math.max(0, spaces > 0 ? spaces : 16))}${qtyStr}   ${lineTotal}`);

    const discount = item.manual_discount !== undefined ? parseFloat(item.manual_discount) : parseFloat(item.discount_amount || 0);
    if (showDiscount && discount > 0) {
      encoder.line(`  * LINE DISCOUNT: -${discount.toLocaleString()}`);
    }
    
    const tax = parseFloat(item.tax_amount || 0);
    if (showTax && tax > 0) {
       encoder.line(`  * TAX:  ${tax.toLocaleString(undefined, { minimumFractionDigits: 2 })}`);
    }
    encoder.divider(lineLength, '-');
  }

  // Totals
  const subtotalStr = parseFloat(sale.total_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 });
  encoder.line(`SUB TOTAL:${' '.repeat(Math.max(1, lineLength - 10 - subtotalStr.length))}${subtotalStr}`);

  if (showDiscount && parseFloat(sale.discount_amount) > 0) {
    const discountStr = `-${parseFloat(sale.discount_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
    const label = `YOUR TOTAL DISCOUNT:`;
    if (label.length + discountStr.length > lineLength - 1) {
      encoder.line(label);
      encoder.line(`${' '.repeat(Math.max(1, lineLength - discountStr.length))}${discountStr}`);
    } else {
      encoder.line(`${label}${' '.repeat(Math.max(1, lineLength - label.length - discountStr.length))}${discountStr}`);
    }
  }

  if (showTax && parseFloat(sale.tax_amount) > 0) {
    const taxStr = parseFloat(sale.tax_amount).toLocaleString(undefined, { minimumFractionDigits: 2 });
    encoder.line(`TAX:${' '.repeat(Math.max(1, lineLength - 4 - taxStr.length))}${taxStr}`);
  }
  
  if (parseFloat(sale.adjustment || 0) !== 0) {
    const adjStr = parseFloat(sale.adjustment).toLocaleString(undefined, { minimumFractionDigits: 2 });
    encoder.line(`ADJUSTMENT:${' '.repeat(Math.max(1, lineLength - 11 - adjStr.length))}${adjStr}`);
  }

  encoder.divider(lineLength, '=');
  const storeState = useSettingsStore.getState();
  const currencyStr = storeState.general?.localization?.currency || business?.currency || settings.currency || 'LKR';
  const totalStr = `${currencyStr} ` + parseFloat(sale.payable_amount || sale.net_total || 0).toLocaleString();
  const bigLineLen = Math.floor(lineLength / 2);
  encoder.size(2, 2);
  encoder.line(`TOTAL:${' '.repeat(Math.max(1, bigLineLen - 6 - totalStr.length))}${totalStr}`);
  encoder.size(1, 1);
  encoder.divider(lineLength, '=');

  // Payments
  const parseAmt = (val) => parseFloat(String(val || 0).replace(/,/g, '')) || 0;

  if (sale.payments && sale.payments.length > 0) {
    let totalPaid = 0;
    sale.payments.forEach(pmt => {
      const amt = parseAmt(pmt.amount);
      totalPaid += amt;
      const methodStr = `${(pmt.payment_method || 'CASH').toUpperCase()}:`;
      const amtStr = amt.toLocaleString(undefined, { minimumFractionDigits: 2 });
      encoder.line(`${methodStr}${' '.repeat(Math.max(1, lineLength - methodStr.length - amtStr.length))}${amtStr}`);
    });

    const payableAmount = parseAmt(sale.payable_amount || sale.net_total);
    if (totalPaid > payableAmount) {
      const changeStr = (totalPaid - payableAmount).toLocaleString(undefined, { minimumFractionDigits: 2 });
      encoder.line(`CHANGE:${' '.repeat(Math.max(1, lineLength - 7 - changeStr.length))}${changeStr}`);
    }
  } else {
    let paidAmount = parseAmt(sale.paid_amount || sale.payable_amount || sale.net_total);
    const payableAmount = parseAmt(sale.payable_amount || sale.net_total);

    const methodStr = `${(sale.payment_method || 'CASH').toUpperCase()} PAID:`;
    const amtStr = paidAmount.toLocaleString(undefined, { minimumFractionDigits: 2 });
    encoder.line(`${methodStr}${' '.repeat(Math.max(1, lineLength - methodStr.length - amtStr.length))}${amtStr}`);

    if (paidAmount > payableAmount) {
      const changeStr = (paidAmount - payableAmount).toLocaleString(undefined, { minimumFractionDigits: 2 });
      encoder.line(`CHANGE:${' '.repeat(Math.max(1, lineLength - 7 - changeStr.length))}${changeStr}`);
    }
  }

  encoder.divider(lineLength, '=');

  // Footer & Barcode
  encoder.align('center');
  
  const printWrappedLine = (text, maxLength) => {
      if (!text) return;
      const lines = text.split(/\r?\n/);
      for (const line of lines) {
          const words = line.split(" ");
          let currentLine = "";
          for (const word of words) {
              if ((currentLine + (currentLine ? " " : "") + word).length <= maxLength) {
                  currentLine += (currentLine ? " " : "") + word;
              } else {
                  if (currentLine) encoder.line(currentLine);
                  currentLine = word;
              }
          }
          if (currentLine) encoder.line(currentLine);
      }
  };

  if (showRefundPolicy && refundPolicy) {
      encoder.line("");
      encoder.line("REFUND & RETURN POLICY");
      printWrappedLine(refundPolicy.toUpperCase(), lineLength);
  }

  encoder.line("");
  
  if (showFooter) {
      if (footerText) {
          printWrappedLine(footerText.toUpperCase(), lineLength);
      } else {
          encoder.line('THANK YOU FOR YOUR BUSINESS!');
          encoder.line('PLEASE VISIT AGAIN.');
      }
  }

  encoder.newline();
  encoder.line(`POWERED BY ${BRAND.name.toUpperCase()}`);
  encoder.line(`(c) ${new Date().getFullYear()} CODESK.LK`);

  encoder.newline();
  try {
    if (showBarcode && sale.invoice_number) {
      encoder.barcode(sale.invoice_number);
    }
  } catch (e) { }

  encoder.cut();
  return encoder.encode();
};


export const generateRawKitchenSlipBuffer = async (sale, settingsObj) => {
  const settings = settingsObj || useSettingsStore.getState();
  const { paperWidth } = settings;
  const lineLength = paperWidth === '80mm' ? 46 : 32;

  const encoder = new EscPosEncoder({ printerModel: settings.printerModel || 'xprinter' });
  encoder.initialize();
  encoder.bold(true);

  // KITCHEN SLIP HEADER
  encoder.align('center').size(2, 2);
  encoder.line('KITCHEN SLIP');
  encoder.size(1, 1).newline();
  encoder.divider(lineLength, '=');

  encoder.align('left');
  
  const invStr = (sale.invoice_number || '').slice(-4);
  encoder.line(`ORDER #:${' '.repeat(Math.max(1, lineLength - 8 - invStr.length))}${invStr}`);
  
  const dateStr = formatDate(sale.created_at);
  encoder.line(`TIME:${' '.repeat(Math.max(1, lineLength - 5 - dateStr.length))}${dateStr}`);
  
  const sellerStr = (sale.sellers && sale.sellers.length > 0) ? sale.sellers[0].name.toUpperCase() : "STAFF";
  encoder.line(`SERVER:${' '.repeat(Math.max(1, lineLength - 7 - sellerStr.length))}${sellerStr.substring(0, lineLength - 7)}`);

  const diningTypeFormatted = sale.dining_type ? sale.dining_type.replace("_", " ").toUpperCase() : "DINE IN";
  encoder.line(`TYPE:${' '.repeat(Math.max(1, lineLength - 5 - diningTypeFormatted.length))}${diningTypeFormatted}`);

  if (sale.table_number) {
    encoder.divider(lineLength, '-');
    encoder.size(2, 2).align('center').line(`[ TABLE: ${sale.table_number} ]`).align('left').size(1, 1);
  }

  encoder.divider(lineLength, '=');

  // Headers
  encoder.line(lineLength === 46 ? 'QTY         ITEM' : 'QTY      ITEM');
  encoder.divider(lineLength, '-');

  // Items list
  const items = sale.items || sale.sale_items || [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const qty = parseFloat(item.quantity || 0).toLocaleString();
    const rawProdName = cleanUnicode((item.product_name || item.product_variant?.product?.name || item.product?.name || item.name || 'Item').toUpperCase());
    const variantName = cleanUnicode(resolveReceiptVariantLabel(item).toUpperCase());
    
    let itemName = rawProdName;
    if (variantName && variantName !== rawProdName && variantName !== 'DEFAULT') {
      itemName += ` [${variantName}]`;
    }

    // Print qty on left, itemName immediately after
    // If itemName is long, wrap it
    const textStartIdx = lineLength === 46 ? 8 : 6;
    const maxNameLen = lineLength - textStartIdx;
    
    const qtyPadded = `${qty} x`.padEnd(textStartIdx, ' ');
    
    if (itemName.length <= maxNameLen) {
      encoder.line(`${qtyPadded}${itemName}`);
    } else {
      let firstLine = true;
      let currentLine = "";
      const words = itemName.split(" ");
      for (let w = 0; w < words.length; w++) {
        const word = words[w];
        if (currentLine.length + word.length + (currentLine ? 1 : 0) > maxNameLen) {
          if (currentLine) {
            encoder.line(firstLine ? `${qtyPadded}${currentLine}` : `${' '.repeat(textStartIdx)}${currentLine}`);
            firstLine = false;
          }
          currentLine = word; 
        } else {
          currentLine += (currentLine ? " " : "") + word;
        }
      }
      if (currentLine) {
        encoder.line(firstLine ? `${qtyPadded}${currentLine}` : `${' '.repeat(textStartIdx)}${currentLine}`);
      }
    }

    if (item.cooking_notes) {
      const notes = cleanUnicode(`  * ${item.cooking_notes.toUpperCase()}`);
      if (notes.length <= lineLength) {
        encoder.line(notes);
      } else {
        let rem = notes;
        while (rem.length > 0) {
          encoder.line(rem.substring(0, lineLength));
          rem = rem.substring(lineLength);
          if (rem.length > 0) rem = `    ${rem}`;
        }
      }
    }
    
    encoder.newline();
  }

  encoder.divider(lineLength, '=');
  encoder.align('center').line('--- END OF ORDER ---');

  encoder.newline();
  encoder.newline();
  encoder.cut();
  
  return encoder.encode();
};

/**
 * Generate raw ESC/POS commands for a professional Exchange Slip receipt
 * matching the POS Sales Receipt thermal layout (80mm / 58mm).
 */
export const generateRawExchangeSlipBuffer = async (exchangeData, settingsObj, business, branch) => {
  const settings = settingsObj || useSettingsStore.getState()?.receipt || {};
  const {
    paperWidth = '80mm',
    showLogo = true,
    showHeader = false,
    headerText = '',
    showFooter = true,
    footerText = '',
    showBarcode = true,
    showDateTime = true,
    showUser = true,
    showCustomer = true,
  } = settings;

  const slip = exchangeData?.exchange_slip || exchangeData?.slip || exchangeData || {};
  const saleReturn = exchangeData?.sale_return || exchangeData || {};
  const sale = exchangeData?.sale || saleReturn?.sale || {};
  const items = exchangeData?.items || saleReturn?.items || [];

  const businessName = cleanUnicode((business?.name || BRAND.name).toUpperCase()) || BRAND.name.toUpperCase();
  const businessAddress = cleanUnicode((business?.address || branch?.address || '').toUpperCase());
  const businessPhone = cleanUnicode(business?.phone || branch?.phone || '');
  const taxId = cleanUnicode(business?.tax_id || '');
  const businessLogo = business?.logo;

  const lineLength = paperWidth === '58mm' ? 32 : 46;
  const encoder = new EscPosEncoder({ printerModel: settings.printerModel || 'xprinter' });
  encoder.initialize();
  encoder.bold(true);

  const kvLine = (label, value) => {
    const cleanVal = cleanUnicode(String(value ?? '')).toUpperCase();
    if (!cleanVal) return;
    const maxValLen = Math.max(4, lineLength - label.length - 1);
    const valStr = cleanVal.substring(0, maxValLen);
    const spaces = Math.max(1, lineLength - label.length - valStr.length);
    encoder.line(`${label}${' '.repeat(spaces)}${valStr}`);
  };

  const printWrapped = (text, maxLen = lineLength) => {
    if (!text) return;
    for (const rawLine of String(text).split(/\r?\n/)) {
      let cur = '';
      for (const word of rawLine.split(' ')) {
        if (!word) continue;
        if ((cur + (cur ? ' ' : '') + word).length <= maxLen) {
          cur += (cur ? ' ' : '') + word;
        } else {
          if (cur) encoder.line(cur);
          cur = word.length > maxLen ? word.substring(0, maxLen) : word;
        }
      }
      if (cur) encoder.line(cur);
    }
  };

  // Store Header
  encoder.align('center');
  if (showLogo && businessLogo) {
    try {
      const logoDataUri = await fetchLogoAsDataUri(businessLogo);
      if (logoDataUri) {
        await encoder.image(logoDataUri, paperWidth === '58mm' ? 256 : 384);
        encoder.feed(1);
      }
    } catch (err) {
      console.error('[rawReceiptService] Exchange slip logo failed:', err);
    }
  }

  let formattedName = businessName;
  if (settings.printerModel === 'sam4s') {
    const maxDW = paperWidth === '58mm' ? 16 : 23;
    if (formattedName.length < maxDW) {
      formattedName = ' '.repeat(Math.floor((maxDW - formattedName.length) / 2)) + formattedName;
    }
  }
  encoder.size(2, 2).line(formattedName).size(1, 1);

  if (businessAddress) printWrapped(businessAddress);
  if (businessPhone) encoder.line(`TEL: ${businessPhone}`);
  if (taxId) encoder.line(`VAT/TIN: ${taxId}`);
  if (showHeader && headerText && headerText !== 'Sale Invoice') {
    printWrapped(cleanUnicode(headerText.toUpperCase()));
  }

  encoder.divider(lineLength, '=');
  encoder.size(2, 1).line('EXCHANGE SLIP').size(1, 1);
  encoder.divider(lineLength, '=').align('left');

  const slipNumber = slip.slip_number || 'N/A';
  kvLine('SLIP NO:', slipNumber);
  if (saleReturn.return_number) kvLine('RETURN NO:', saleReturn.return_number);
  if (sale.invoice_number) kvLine('ORIG INV:', sale.invoice_number);

  if (showDateTime) {
    kvLine('ISSUED:', formatDate(slip.issued_date || saleReturn.return_date || new Date()));
  }
  const expiryText = slip.expiry_date ? formatDate(slip.expiry_date).split(' ')[0] : 'NO EXPIRY';
  kvLine('VALID UNTIL:', expiryText);
  kvLine('STATUS:', String(slip.status || 'open').replace(/_/g, ' '));

  const branchName = branch?.name || saleReturn.branch?.name || '';
  if (branchName) kvLine('BRANCH:', branchName);

  if (showCustomer) {
    const cust =
      saleReturn.customer?.name ||
      sale.customer?.name ||
      saleReturn.distributor?.name ||
      sale.customer_name ||
      'WALK-IN';
    kvLine('CUSTOMER:', cust);
  }

  if (showUser) {
    const cashier = saleReturn.cashier?.name || exchangeData?.cashierName || '';
    if (cashier) kvLine('CASHIER:', cashier);
  }

  // Returned Items Table
  encoder.divider(lineLength, '=');
  encoder.line(lineLength === 46 ? '# DESCRIPTION         QTY    PRICE      AMOUNT' : '# DESCRIPTION  QTY  PRICE AMOUNT');
  encoder.divider(lineLength, '=');

  let computedTotal = 0;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const qty = parseFloat(item.return_qty ?? item.quantity ?? 0) || 0;
    const unitPrice = parseFloat(item.unit_price ?? item.price ?? 0) || 0;
    const lineAmount = parseFloat(item.total_amount ?? qty * unitPrice) || 0;
    computedTotal += lineAmount;

    const rawProdName = cleanUnicode((item.product_name || item.product?.name || item.name || 'Item').toUpperCase());
    const variantName = cleanUnicode(resolveReceiptVariantLabel(item).toUpperCase());
    let fullItemName = `${i + 1} ${rawProdName}`;
    if (variantName && variantName !== rawProdName && variantName !== 'DEFAULT') {
      fullItemName += ` - ${variantName}`;
    }

    if (fullItemName.length <= lineLength) {
      encoder.line(fullItemName);
    } else {
      let currentLine = '';
      for (const word of fullItemName.split(' ')) {
        if (currentLine.length + word.length + (currentLine ? 1 : 0) > lineLength) {
          if (currentLine) encoder.line(currentLine);
          currentLine = '  ' + word;
        } else {
          currentLine += (currentLine ? ' ' : '') + word;
        }
      }
      if (currentLine) encoder.line(currentLine);
    }

    const priceStr = unitPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const amtStr = lineAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const qtyStr = `${qty} x ${priceStr}`;
    const spaces = lineLength - qtyStr.length - amtStr.length - 3;
    encoder.line(`${' '.repeat(Math.max(0, spaces > 0 ? spaces : 12))}${qtyStr}   ${amtStr}`);

    if (item.tags_intact === true) {
      encoder.line('  [TAG INTACT CONFIRMED]');
    }
  }

  // Slip Value & Remaining Balance
  encoder.divider(lineLength, '=');
  const storeState = useSettingsStore.getState();
  const currencyStr = storeState.general?.localization?.currency || business?.currency || settings.currency || 'LKR';
  const origVal = parseFloat(slip.original_value ?? saleReturn.total_amount ?? computedTotal) || 0;
  const balVal = parseFloat(slip.balance ?? origVal) || 0;

  kvLine('SLIP VALUE:', `${currencyStr} ${origVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);

  const balDisplay = `${currencyStr} ${balVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const bigLineLen = Math.floor(lineLength / 2);
  encoder.size(2, 2);
  encoder.line(`BAL:${' '.repeat(Math.max(1, bigLineLen - 4 - balDisplay.length))}${balDisplay}`);
  encoder.size(1, 1);

  encoder.divider(lineLength, '=');
  kvLine('SETTLEMENT:', 'EXCHANGE SLIP (NO CASH)');
  kvLine('REDEEMABLE:', 'ANY BRANCH');
  encoder.divider(lineLength, '-');

  // Terms & Barcode
  encoder.align('center');
  encoder.line('EXCHANGE TERMS & CONDITIONS');
  printWrapped(
    'PRESENT THIS SLIP AT CHECKOUT TO REDEEM AGAINST YOUR NEXT PURCHASE. PART-USE IS ALLOWED; REMAINING BALANCE STAYS ON THE SLIP UNTIL EXPIRY.',
    lineLength
  );

  if (showFooter) {
    encoder.newline();
    if (footerText) {
      printWrapped(cleanUnicode(footerText.toUpperCase()), lineLength);
    } else {
      encoder.line('THANK YOU FOR SHOPPING WITH US!');
    }
  }

  encoder.newline();
  encoder.line(`POWERED BY ${BRAND.name.toUpperCase()}`);
  encoder.line(`(c) ${new Date().getFullYear()}  ${BRAND.domain.toUpperCase()}`);

  if (slip.slip_number) {
    encoder.newline();
    try {
      encoder.barcode(slip.slip_number);
      encoder.newline();
    } catch (e) {
      console.warn('[rawReceiptService] Exchange slip barcode failed:', e);
    }
  }

  encoder.cut();
  return encoder.encode();
};
