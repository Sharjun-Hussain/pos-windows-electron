import Dexie from 'dexie';

export const db = new Dexie('POSDatabase');

// Version 3: Added batches and improved pendingSales metadata
db.version(3).stores({
  products: 'id, name, code, category',
  variants: 'id, productId, barcode, fullName',
  batches: 'id, variantId, productId, batch_number',
  customers: 'id, name, phone',
  distributors: 'id, name, phone',
  employees: 'id, name',
  branches: 'id, name',
  pendingSales: '++id, createdAt, status, invoice_no' // status: 'pending', 'syncing', 'error'
});

// Version 4: Offline cache of active promotions / offers / coupons.
// The POS prices the cart locally with the same engine the server uses, so the
// cached promotions must carry their scopes, rules and rewards.
db.version(4).stores({
  products: 'id, name, code, category',
  variants: 'id, productId, barcode, fullName',
  batches: 'id, variantId, productId, batch_number',
  customers: 'id, name, phone',
  distributors: 'id, name, phone',
  employees: 'id, name',
  branches: 'id, name',
  pendingSales: '++id, createdAt, status, invoice_no',
  promotions: 'id, status, type, code, branch_id'
});

// Version 5: Multi-terminal offline sync metadata (client_sale_id, terminal_id)
// and normalized status ('pending' | 'syncing' | 'error').
db.version(5).stores({
  products: 'id, name, code, category',
  variants: 'id, productId, barcode, fullName',
  batches: 'id, variantId, productId, batch_number',
  customers: 'id, name, phone',
  distributors: 'id, name, phone',
  employees: 'id, name',
  branches: 'id, name',
  pendingSales: '++id, client_sale_id, terminal_id, createdAt, status, invoice_no',
  promotions: 'id, status, type, code, branch_id'
}).upgrade(async (tx) => {
  await tx.table('pendingSales').toCollection().modify((sale) => {
    if (sale.status === 'failed') {
      sale.status = 'error';
    }
    if (!sale.client_sale_id) {
      sale.client_sale_id = generateClientSaleId();
    }
    if (sale.saleData && !sale.saleData.client_sale_id) {
      sale.saleData.client_sale_id = sale.client_sale_id;
    }
  });
});

/** Generate a globally unique ID for idempotent POS sale sync. */
export function generateClientSaleId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `pos-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Return the persistent terminal identifier for this browser/PC.
 * Auto-creates a short code if none is configured so multi-terminal offline
 * receipts never collide visually.
 */
export function getOrCreateTerminalId() {
  if (typeof window === 'undefined') return 'MAIN';
  const existing = localStorage.getItem('pos_terminal_id');
  if (existing?.trim()) return existing.trim();

  const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
  const generated = `T-${suffix}`;
  localStorage.setItem('pos_terminal_id', generated);
  return generated;
}

/** Build a short terminal tag safe for offline receipt numbers. */
export function buildOfflineInvoiceNo(terminalId = getOrCreateTerminalId()) {
  const cleanTerminal = String(terminalId || 'POS')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 8) || 'POS';
  const rand = Math.random().toString(36).substring(2, 5).toUpperCase();
  return `OFF-${cleanTerminal}-${Date.now()}-${rand}`;
}

// Helper to update all variants for a product list
export async function syncMasterData({ products, customers, distributors, employees, batches, branches, promotions }) {
  await db.transaction('rw', [db.products, db.variants, db.customers, db.distributors, db.employees, db.batches, db.branches, db.promotions], async () => {
    if (products) {
      await db.products.clear();
      await db.variants.clear();
      await db.products.bulkPut(products.map(p => ({
        id: p.id,
        name: p.name,
        code: p.code,
        image: p.image || null,
        category: p.category || null,
        categoryId: p.categoryId || null,
        subCategoryId: p.subCategoryId || null,
        brandId: p.brandId || null,
        unit: p.unit || 'pc',
        minRetail: p.minRetail ?? 0,
        minWholesale: p.minWholesale ?? 0,
        modifierGroups: Array.isArray(p.modifierGroups) ? p.modifierGroups : [],
        // Needed offline so the POS still asks for the IMEI before selling
        track_serials: Boolean(p.track_serials),
        trackSerial: Boolean(p.track_serials)
      })));
      
      const allVariants = products.flatMap(p => p.variants || []);
      await db.variants.bulkPut(allVariants);
    }
    
    if (customers) {
      await db.customers.clear();
      await db.customers.bulkPut(customers);
    }

    if (distributors) {
      await db.distributors.clear();
      await db.distributors.bulkPut(distributors);
    }
    
    if (employees) {
      await db.employees.clear();
      await db.employees.bulkPut(employees);
    }

    if (batches) {
      await db.batches.clear();
      await db.batches.bulkPut(batches);
    }

    if (branches) {
      await db.branches.clear();
      await db.branches.bulkPut(branches);
    }

    if (promotions) {
      await db.promotions.clear();
      await db.promotions.bulkPut(promotions);
    }
  });
}

/**
 * Save a sale to the pending queue for background sync.
 */
export async function queueSale(saleRecord) {
  const clientSaleId = saleRecord.client_sale_id || saleRecord.saleData?.client_sale_id || generateClientSaleId();
  const terminalId = saleRecord.terminal_id || getOrCreateTerminalId();
  const createdAt = saleRecord.createdAt || new Date();
  const saleData = saleRecord.saleData
    ? {
        ...saleRecord.saleData,
        client_sale_id: clientSaleId,
        is_offline_sync: true,
        sale_date: saleRecord.saleData.sale_date || createdAt.toISOString(),
      }
    : undefined;

  return await db.pendingSales.add({
    ...saleRecord,
    ...(saleData ? { saleData } : {}),
    client_sale_id: clientSaleId,
    terminal_id: terminalId,
    createdAt,
    status: 'pending',
    retryCount: saleRecord.retryCount || 0,
  });
}

/**
 * Count only active queued sales ('pending' or 'syncing') so permanently
 * errored rows do not block normal online checkout.
 */
export async function getActiveQueueCount() {
  return await db.pendingSales.where('status').anyOf(['pending', 'syncing']).count();
}

/**
 * Get the next sale to sync (FIFO)
 */
export async function getNextPendingSale() {
  return await db.pendingSales.where('status').equals('pending').first();
}

/**
 * Update the status of a pending sale
 */
export async function updatePendingSaleStatus(id, status, error = null) {
  return await db.pendingSales.update(id, { status, error, updatedAt: new Date() });
}

/**
 * Remove a sale from the queue after successful cloud sync
 */
export async function removeSyncedSale(id) {
  return await db.pendingSales.delete(id);
}
