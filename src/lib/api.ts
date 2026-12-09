// AgroPOS — API Client
// Terhubung ke local API server (localhost:4000) atau Supabase
// Semua komponen frontend memanggil fungsi dari file ini

import { createClient } from '@/lib/supabase/client';
import { getDashboardKPI, getSalesTrend } from '@/lib/db/dashboard';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// Gunakan Supabase kalau tersedia, fallback ke local API
export const USE_SUPABASE =
  !!SUPABASE_URL && !!SUPABASE_KEY && !SUPABASE_URL.includes('xxxx');

export interface AuthSessionLike {
  access_token: string;
  refresh_token?: string | null;
  user: {
    id: string;
    email?: string | null;
    user_metadata?: Record<string, unknown>;
  };
}

export function syncSupabaseSession(session: AuthSessionLike) {
  const user = {
    id: session.user.id,
    email: session.user.email ?? '',
    role: (session.user.user_metadata?.role as string) ?? 'kasir',
    name:
      (session.user.user_metadata?.full_name as string) ??
      session.user.email ??
      '',
    isActive: true,
  };
  localStorage.setItem('agropos_token', session.access_token);
  localStorage.setItem('agropos_refresh_token', session.refresh_token ?? '');
  localStorage.setItem('agropos_user', JSON.stringify(user));
  return user;
}

// ─── Auth token (browser) ────────────────────────────────────
export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('agropos_token');
}

export function setToken(token: string) {
  localStorage.setItem('agropos_token', token);
}

export function clearToken() {
  localStorage.removeItem('agropos_token');
  localStorage.removeItem('agropos_refresh_token');
  localStorage.removeItem('agropos_user');
}

export function getUser() {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('agropos_user');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// ─── Base fetch dengan auth ───────────────────────────────────
async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }

  return data as T;
}

// ─── AUTH ─────────────────────────────────────────────────────
export async function login(email: string, password: string) {
  const data = await apiFetch<{ token: string; user: Record<string, unknown> }>(
    '/api/auth/login',
    { method: 'POST', body: JSON.stringify({ email, password }) }
  );
  setToken(data.token);
  localStorage.setItem('agropos_user', JSON.stringify(data.user));
  return data;
}

export async function logout() {
  clearToken();
  if (USE_SUPABASE && typeof window !== 'undefined') {
    const sb = createClient();
    await sb.auth.signOut().catch(() => {});
  }
}

// ─── Fetch tanpa auth (data publik) ──────────────────────────
async function publicFetch<T>(path: string): Promise<T> {
  if (USE_SUPABASE && path.startsWith('/api/')) {
    const table = path.replace('/api/', '').split('?')[0];
    const sb = createClient();
    const { data, error } = await sb.from(table).select('*').order('name');
    if (error) throw new Error(error.message);
    return (data ?? []) as T;
  }
  const res = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data as T;
}

// ─── Supabase Row Mappers ────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapProductRow(row: any): Product {
  const inv = Array.isArray(row.inventory_balances)
    ? row.inventory_balances[0]
    : row.inventory_balances;
  const currentStock = Number(inv?.on_hand ?? 0);
  const avgCost = Number(row.avg_cost ?? 0);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const units = (row.product_units ?? []).map((pu: any) => ({
    id: pu.id,
    product_id: pu.product_id,
    unit_id: pu.unit_id,
    factor_to_base: Number(pu.factor_to_base),
    is_base: Boolean(pu.is_base),
    sellable: Boolean(pu.sellable),
    purchasable: Boolean(pu.purchasable),
    cash_price: Number(pu.cash_price ?? 0),
    unit_name: pu.unit?.name,
    unit_symbol: pu.unit?.symbol,
    allow_decimal: pu.unit?.allow_decimal,
    decimal_places: pu.unit?.decimal_places,
  }));

  return {
    id: row.id,
    sku: row.sku,
    barcode: row.barcode ?? null,
    name: row.name,
    category_id: row.category_id,
    type: row.type,
    is_subsidized: Boolean(row.is_subsidized),
    is_active: Boolean(row.is_active),
    base_unit_id: row.base_unit_id,
    avg_cost: avgCost,
    min_stock: Number(row.min_stock ?? 0),
    current_stock: currentStock,
    stock_value: currentStock * avgCost,
    category_name: row.categories?.name,
    category_color: row.categories?.color ?? undefined,
    category_icon: row.categories?.icon ?? undefined,
    base_unit_name: row.base_unit?.name,
    base_unit_symbol: row.base_unit?.symbol,
    product_units: units,
    description: row.description ?? undefined,
    rack_location: row.rack_location ?? undefined,
    image_url: row.image_url ?? undefined,
    track_batch: row.track_batch,
    registration_number: row.registration_number ?? undefined,
    active_ingredient: row.active_ingredient ?? undefined,
  };
}

// ─── PRODUCTS ────────────────────────────────────────────────
const PRODUCT_SELECT = `
  *,
  categories ( id, name, color, icon ),
  base_unit:units!base_unit_id ( id, name, symbol ),
  product_units (
    id, product_id, unit_id, factor_to_base, is_base,
    sellable, purchasable, cash_price,
    unit:units ( id, name, symbol, allow_decimal, decimal_places )
  ),
  inventory_balances ( on_hand )
`;

export async function fetchProducts(params?: {
  search?: string;
  category_id?: string;
  type?: string;
  is_active?: boolean;
  page?: number;
  page_size?: number;
}) {
  if (USE_SUPABASE) {
    const sb = createClient();
    const page = params?.page ?? 1;
    const pageSize = params?.page_size ?? 50;
    let query = sb
      .from('products')
      .select(PRODUCT_SELECT, { count: 'exact' })
      .order('name');

    if (params?.search) {
      query = query.or(`name.ilike.%${params.search}%,sku.ilike.%${params.search}%`);
    }
    if (params?.category_id) query = query.eq('category_id', params.category_id);
    if (params?.type) query = query.eq('type', params.type);
    if (params?.is_active !== undefined) query = query.eq('is_active', params.is_active);

    const from = (page - 1) * pageSize;
    query = query.range(from, from + pageSize - 1);

    const { data, error, count } = await query;
    if (error) throw new Error(error.message);
    return {
      data: (data ?? []).map(mapProductRow),
      count: count ?? 0,
    };
  }

  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.category_id) qs.set('category_id', params.category_id);
  if (params?.type) qs.set('type', params.type);
  if (params?.is_active !== undefined) qs.set('is_active', String(params.is_active));
  if (params?.page) qs.set('page', String(params.page));
  if (params?.page_size) qs.set('page_size', String(params.page_size));

  return apiFetch<{ data: Product[]; count: number }>(`/api/products?${qs}`);
}

export async function fetchProductById(id: string) {
  if (USE_SUPABASE) {
    const sb = createClient();
    const { data, error } = await sb
      .from('products')
      .select(PRODUCT_SELECT)
      .eq('id', id)
      .single();
    if (error) throw new Error(error.message);
    return mapProductRow(data);
  }
  return apiFetch<Product>(`/api/products/${id}`);
}

export async function createProduct(product: Partial<Product> & { units?: ProductUnit[] }) {
  if (USE_SUPABASE) {
    const sb = createClient();
    const { units, ...fields } = product;
    const insertPayload = {
      sku: fields.sku,
      barcode: fields.barcode || null,
      name: fields.name,
      category_id: fields.category_id,
      type: fields.type ?? 'lainnya',
      base_unit_id: fields.base_unit_id,
      is_subsidized: fields.is_subsidized ?? false,
      is_active: fields.is_active ?? true,
      avg_cost: fields.avg_cost ?? 0,
      min_stock: fields.min_stock ?? 0,
      description: fields.description || null,
      rack_location: fields.rack_location || null,
      registration_number: fields.registration_number || null,
      active_ingredient: fields.active_ingredient || null,
    };

    const { data, error } = await sb
      .from('products')
      .insert(insertPayload)
      .select('id')
      .single();
    if (error) throw new Error(error.message);

    await sb.from('inventory_balances').insert({ product_id: data.id, on_hand: 0 });

    if (units?.length) {
      const unitRows = units.map((u) => ({
        product_id: data.id,
        unit_id: u.unit_id,
        factor_to_base: u.factor_to_base,
        is_base: u.is_base,
        sellable: u.sellable ?? true,
        purchasable: u.purchasable ?? true,
        cash_price: u.cash_price ?? 0,
      }));
      const { error: unitsErr } = await sb.from('product_units').insert(unitRows);
      if (unitsErr) throw new Error(unitsErr.message);
    }

    return { id: data.id as string };
  }

  return apiFetch<{ id: string }>('/api/products', {
    method: 'POST',
    body: JSON.stringify(product),
  });
}

export async function updateProduct(id: string, patch: Partial<Product>) {
  if (USE_SUPABASE) {
    const sb = createClient();
    const { error } = await sb.from('products').update(patch).eq('id', id);
    if (error) throw new Error(error.message);
    return { message: 'Produk diperbarui' };
  }

  return apiFetch<{ message: string }>(`/api/products/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export async function fetchCategories() {
  return publicFetch<Category[]>('/api/categories');
}

export async function fetchUnits() {
  return publicFetch<Unit[]>('/api/units');
}

// ─── INVENTORY ───────────────────────────────────────────────
export async function fetchInventory(params?: { search?: string; status?: string }) {
  if (USE_SUPABASE) {
    const sb = createClient();
    const { data, error } = await sb
      .from('inventory_balances')
      .select(`
        id, product_id, on_hand,
        products (
          id, sku, name, type, is_subsidized, is_active, avg_cost, min_stock,
          categories ( name ),
          units:base_unit_id ( name, symbol )
        )
      `);
    if (error) throw new Error(error.message);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let rows: InventoryRow[] = (data ?? [])
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .filter((r: any) => r.products && !r.products.is_subsidized)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((r: any) => {
        const p = r.products;
        const onHand = Number(r.on_hand ?? 0);
        const avgCost = Number(p.avg_cost ?? 0);
        return {
          id: r.id,
          product_id: r.product_id,
          on_hand: onHand,
          name: p.name,
          sku: p.sku,
          type: p.type,
          avg_cost: avgCost,
          min_stock: Number(p.min_stock ?? 0),
          is_active: Boolean(p.is_active),
          category_name: p.categories?.name ?? '',
          base_unit_name: p.units?.name ?? '',
          base_unit_symbol: p.units?.symbol ?? '',
          stock_value: onHand * avgCost,
        };
      });

    if (params?.search) {
      const q = params.search.toLowerCase();
      rows = rows.filter(
        (r) => r.name.toLowerCase().includes(q) || r.sku.toLowerCase().includes(q)
      );
    }
    if (params?.status === 'empty') {
      rows = rows.filter((r) => r.on_hand <= 0);
    } else if (params?.status === 'low') {
      rows = rows.filter((r) => r.on_hand > 0 && r.on_hand <= r.min_stock);
    }

    rows.sort((a, b) => a.name.localeCompare(b.name));
    return rows;
  }

  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.status) qs.set('status', params.status);
  return apiFetch<InventoryRow[]>(`/api/inventory?${qs}`);
}

export async function fetchMovements(params?: { product_id?: string; limit?: number }) {
  if (USE_SUPABASE) {
    const sb = createClient();
    let query = sb
      .from('inventory_movements')
      .select('*, products ( name, sku, units:base_unit_id ( symbol ) )')
      .order('created_at', { ascending: false })
      .limit(params?.limit ?? 100);
    if (params?.product_id) query = query.eq('product_id', params.product_id);

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (data ?? []).map((m: any) => ({
      id: m.id,
      product_id: m.product_id,
      movement_type: m.movement_type,
      base_qty_delta: Number(m.base_qty_delta ?? 0),
      unit_cost: Number(m.unit_cost ?? 0),
      ref_type: m.ref_type ?? null,
      ref_id: m.ref_id ?? null,
      reason: m.reason ?? null,
      created_by: m.created_by ?? null,
      created_at: m.created_at,
      product_name: m.products?.name ?? '',
      product_sku: m.products?.sku ?? '',
      unit_symbol: m.products?.units?.symbol,
    })) as MovementRow[];
  }

  const qs = new URLSearchParams();
  if (params?.product_id) qs.set('product_id', params.product_id);
  if (params?.limit) qs.set('limit', String(params.limit));
  return apiFetch<MovementRow[]>(`/api/inventory/movements?${qs}`);
}

export async function adjustStock(
  productId: string,
  delta: number,
  reason: string,
  movementType: 'adjustment_in' | 'adjustment_out' | 'opening_balance' = delta < 0 ? 'adjustment_out' : 'adjustment_in'
) {
  if (USE_SUPABASE) {
    const sb = createClient();
    const { data, error } = await sb.rpc('post_stock_adjustment', {
      p_product_id: productId,
      p_delta: delta,
      p_reason: reason,
      p_mov_type: movementType,
    });
    if (error) throw new Error(error.message);
    return data as AdjustResult;
  }

  return apiFetch<AdjustResult>('/api/inventory/adjust', {
    method: 'POST',
    body: JSON.stringify({ product_id: productId, delta, reason, movement_type: movementType }),
  });
}

// ─── SALES ───────────────────────────────────────────────────
export async function fetchSales(params?: {
  search?: string;
  status?: string;
  price_type?: string;
  page?: number;
  page_size?: number;
}) {
  if (USE_SUPABASE) {
    const sb = createClient();
    const page = params?.page ?? 1;
    const pageSize = params?.page_size ?? 50;
    let query = sb
      .from('sales')
      .select(`
        *,
        customers ( name ),
        profiles!sales_cashier_id_fkey ( full_name ),
        sale_items (
          id, sale_id, product_id, unit_id, quantity, conversion_factor, base_quantity,
          cash_unit_price, credit_unit_price, markup_percent,
          unit_price_applied, discount, line_total, unit_cost_snapshot,
          products ( name, sku ),
          units ( name, symbol )
        ),
        sale_payments ( id, sale_id, method, amount, reference, change_given, created_at )
      `, { count: 'exact' })
      .order('created_at', { ascending: false });

    if (params?.search) query = query.ilike('number', `%${params.search}%`);
    if (params?.status && params.status !== 'all') query = query.eq('status', params.status);
    if (params?.price_type && params.price_type !== 'all') {
      query = query.eq('price_type', params.price_type);
    }

    const from = (page - 1) * pageSize;
    query = query.range(from, from + pageSize - 1);

    const { data, error, count } = await query;
    if (error) throw new Error(error.message);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rows: SaleRow[] = (data ?? []).map((s: any) => ({
      id: s.id,
      number: s.number,
      customer_id: s.customer_id ?? null,
      customer_name: s.customers?.name,
      cashier_name: s.profiles?.full_name ?? '',
      price_type: s.price_type,
      status: s.status,
      subtotal: Number(s.subtotal ?? 0),
      discount_total: Number(s.discount_total ?? 0),
      tax_total: Number(s.tax_total ?? 0),
      total: Number(s.total ?? 0),
      paid_total: Number(s.paid_total ?? 0),
      voided_at: s.voided_at ?? null,
      void_reason: s.void_reason ?? null,
      created_at: s.created_at,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      sale_items: (s.sale_items ?? []).map((it: any) => ({
        id: it.id,
        sale_id: it.sale_id,
        product_id: it.product_id,
        unit_id: it.unit_id,
        quantity: Number(it.quantity ?? 0),
        conversion_factor: Number(it.conversion_factor ?? 1),
        base_quantity: Number(it.base_quantity ?? 0),
        cash_unit_price: Number(it.cash_unit_price ?? 0),
        credit_unit_price: it.credit_unit_price == null ? undefined : Number(it.credit_unit_price),
        markup_percent: it.markup_percent == null ? undefined : Number(it.markup_percent),
        unit_price_applied: Number(it.unit_price_applied ?? 0),
        discount: Number(it.discount ?? 0),
        line_total: Number(it.line_total ?? 0),
        unit_cost_snapshot: Number(it.unit_cost_snapshot ?? 0),
        product_name: it.products?.name,
        sku: it.products?.sku,
        unit_name: it.units?.name,
        unit_symbol: it.units?.symbol,
      })),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      sale_payments: (s.sale_payments ?? []).map((p: any) => ({
        id: p.id,
        sale_id: p.sale_id,
        method: p.method,
        amount: Number(p.amount ?? 0),
        reference: p.reference ?? null,
        change_given: Number(p.change_given ?? 0),
        created_at: p.created_at,
      })),
    }));

    return { data: rows, count: count ?? 0 };
  }

  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.status) qs.set('status', params.status);
  if (params?.price_type) qs.set('price_type', params.price_type);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.page_size) qs.set('page_size', String(params.page_size));
  return apiFetch<{ data: SaleRow[]; count: number }>(`/api/sales?${qs}`);
}

export async function finalizeSale(params: {
  idempotency_key: string;
  customer_id: string | null;
  price_type: 'cash' | 'credit';
  items: Array<{ product_id: string; unit_id: string; quantity: number; unit_price: number; discount?: number }>;
  payments: Array<{ method: string; amount: number; change_given?: number; reference?: string }>;
  discount_total?: number;
  tax_total?: number;
  season_id?: string | null;
}) {
  if (USE_SUPABASE) {
    const sb = createClient();
    const { data, error } = await sb.rpc('finalize_sale', {
      p_idempotency_key: params.idempotency_key,
      p_customer_id: params.customer_id,
      p_price_type: params.price_type,
      p_items: params.items,
      p_payments: params.payments,
      p_discount_total: params.discount_total ?? 0,
      p_tax_total: params.tax_total ?? 0,
      p_season_id: params.season_id ?? null,
    });
    if (error) throw new Error(error.message);
    return data as { success: boolean; sale_id: string; number: string; total: number };
  }

  return apiFetch<{ success: boolean; sale_id: string; number: string; total: number }>(
    '/api/sales/finalize',
    { method: 'POST', body: JSON.stringify(params) }
  );
}

export async function voidSale(saleId: string, reason: string) {
  if (USE_SUPABASE) {
    const sb = createClient();
    const { data, error } = await sb.rpc('void_sale', {
      p_sale_id: saleId,
      p_reason: reason,
    });
    if (error) throw new Error(error.message);
    return data as { success: boolean };
  }

  return apiFetch<{ success: boolean }>(`/api/sales/${saleId}/void`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

// ─── PURCHASES ───────────────────────────────────────────────
export async function fetchPurchases(params?: { search?: string; status?: string; page?: number }) {
  if (USE_SUPABASE) {
    const sb = createClient();
    const page = params?.page ?? 1;
    const pageSize = 50;
    let query = sb
      .from('purchases')
      .select(`
        *,
        suppliers ( name ),
        purchase_items (
          id, product_id, unit_id, quantity, unit_price, discount, line_total,
          products ( name, sku ),
          units ( name, symbol )
        )
      `, { count: 'exact' })
      .order('created_at', { ascending: false });

    if (params?.search) query = query.ilike('number', `%${params.search}%`);
    if (params?.status && params.status !== 'all') query = query.eq('status', params.status);

    const from = (page - 1) * pageSize;
    query = query.range(from, from + pageSize - 1);

    const { data, error, count } = await query;
    if (error) throw new Error(error.message);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rows: PurchaseRow[] = (data ?? []).map((p: any) => ({
      id: p.id,
      number: p.number,
      supplier_id: p.supplier_id,
      supplier_name: p.suppliers?.name,
      status: p.status,
      subtotal: Number(p.subtotal ?? 0),
      total: Number(p.total ?? 0),
      additional_cost: Number(p.additional_cost ?? 0),
      invoice_number: p.invoice_number ?? null,
      invoice_date: p.invoice_date ?? null,
      notes: p.notes ?? null,
      created_by: p.created_by ?? undefined,
      posted_at: p.posted_at ?? null,
      created_at: p.created_at,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      purchase_items: (p.purchase_items ?? []).map((it: any) => ({
        id: it.id,
        product_id: it.product_id,
        unit_id: it.unit_id,
        quantity: Number(it.quantity ?? 0),
        unit_price: Number(it.unit_price ?? 0),
        discount: Number(it.discount ?? 0),
        line_total: Number(it.line_total ?? 0),
        product_name: it.products?.name,
        sku: it.products?.sku,
        unit_name: it.units?.name,
        unit_symbol: it.units?.symbol,
      })),
    }));

    return { data: rows, count: count ?? 0 };
  }

  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.status) qs.set('status', params.status);
  if (params?.page) qs.set('page', String(params.page));
  return apiFetch<{ data: PurchaseRow[]; count: number }>(`/api/purchases?${qs}`);
}

export async function createPurchase(params: {
  supplier_id: string;
  invoice_number?: string;
  invoice_date?: string;
  notes?: string;
  items: Array<{ product_id: string; unit_id: string; quantity: number; unit_price: number; discount?: number }>;
  additional_cost?: number;
}) {
  if (USE_SUPABASE) {
    const sb = createClient();
    const subtotal = params.items.reduce(
      (s, i) => s + (i.unit_price - (i.discount ?? 0)) * i.quantity,
      0
    );
    const total = subtotal + (params.additional_cost ?? 0);
    const { data: numData } = await sb.rpc('next_purchase_number');
    const number = (numData as string) ?? `PBL-${Date.now()}`;

    const { data: purchase, error: purchaseErr } = await sb
      .from('purchases')
      .insert({
        number,
        supplier_id: params.supplier_id,
        status: 'draft',
        subtotal,
        discount: 0,
        additional_cost: params.additional_cost ?? 0,
        total,
        invoice_number: params.invoice_number ?? null,
        invoice_date: params.invoice_date ?? null,
        notes: params.notes ?? null,
      })
      .select('id, number, total')
      .single();
    if (purchaseErr) throw new Error(purchaseErr.message);

    const itemRows = params.items.map((i) => ({
      purchase_id: purchase.id,
      product_id: i.product_id,
      unit_id: i.unit_id,
      quantity: i.quantity,
      unit_price: i.unit_price,
      discount: i.discount ?? 0,
      line_total: (i.unit_price - (i.discount ?? 0)) * i.quantity,
    }));
    const { error: itemsErr } = await sb.from('purchase_items').insert(itemRows);
    if (itemsErr) throw new Error(itemsErr.message);

    return {
      id: purchase.id as string,
      number: purchase.number as string,
      total: Number(purchase.total),
    };
  }

  return apiFetch<{ id: string; number: string; total: number }>('/api/purchases', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function postPurchase(purchaseId: string) {
  if (USE_SUPABASE) {
    const sb = createClient();
    const { data, error } = await sb.rpc('post_purchase_receipt', {
      p_purchase_id: purchaseId,
    });
    if (error) throw new Error(error.message);
    return data as { success: boolean; items_updated: number };
  }

  return apiFetch<{ success: boolean; items_updated: number }>(
    `/api/purchases/${purchaseId}/post`,
    { method: 'POST' }
  );
}

export async function fetchSuppliers() {
  if (USE_SUPABASE) {
    const sb = createClient();
    const { data, error } = await sb
      .from('suppliers')
      .select('*')
      .eq('is_active', true)
      .order('name');
    if (error) throw new Error(error.message);
    return (data ?? []) as SupplierRow[];
  }
  return apiFetch<SupplierRow[]>('/api/suppliers');
}

// ─── CUSTOMERS ───────────────────────────────────────────────
export async function fetchCustomers(params?: { search?: string; is_regular?: boolean; page?: number }) {
  if (USE_SUPABASE) {
    const sb = createClient();
    const page = params?.page ?? 1;
    const pageSize = 50;
    let query = sb
      .from('customers')
      .select(`
        *,
        customer_credit_blocks ( reason, unblocked_at ),
        customer_season_stats ( valid_purchase_count, eligible_for_credit, credit_limit, harvest_seasons ( status ) ),
        credit_sales ( balance, status )
      `, { count: 'exact' })
      .eq('is_active', true)
      .order('name');

    if (params?.search) {
      query = query.or(`name.ilike.%${params.search}%,phone.ilike.%${params.search}%`);
    }
    if (params?.is_regular !== undefined) {
      query = query.eq('is_regular', params.is_regular);
    }

    const from = (page - 1) * pageSize;
    query = query.range(from, from + pageSize - 1);

    const { data, error, count } = await query;
    if (error) throw new Error(error.message);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rows: CustomerRow[] = (data ?? []).map((c: any) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const activeBlock = (c.customer_credit_blocks ?? []).find((b: any) => !b.unblocked_at);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const activeStat = (c.customer_season_stats ?? []).find((s: any) => s.harvest_seasons?.status === 'active');
      return {
        id: c.id,
        name: c.name,
        phone: c.phone ?? null,
        address: c.address ?? null,
        type: c.type,
        is_regular: Boolean(c.is_regular),
        is_active: Boolean(c.is_active),
        credit_balance: (c.credit_sales ?? [])
          .filter((sale: { status: string }) => sale.status !== 'paid' && sale.status !== 'voided')
          .reduce((sum: number, sale: { balance: number }) => sum + Number(sale.balance ?? 0), 0),
        is_blocked: Boolean(activeBlock),
        block_reason: activeBlock?.reason ?? null,
        valid_tx_count: Number(activeStat?.valid_purchase_count ?? 0),
        eligible_for_credit: Boolean(activeStat?.eligible_for_credit),
        credit_limit: Number(activeStat?.credit_limit ?? 0),
        created_at: c.created_at,
      };
    });

    return { data: rows, count: count ?? 0 };
  }

  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.is_regular !== undefined) qs.set('is_regular', String(params.is_regular));
  if (params?.page) qs.set('page', String(params.page));
  return apiFetch<{ data: CustomerRow[]; count: number }>(`/api/customers?${qs}`);
}

export async function createCustomer(customer: {
  name: string; phone?: string; address?: string; type: string; notes?: string; is_regular?: boolean;
}) {
  if (USE_SUPABASE) {
    const sb = createClient();
    const { data, error } = await sb
      .from('customers')
      .insert(customer)
      .select('id')
      .single();
    if (error) throw new Error(error.message);
    return { id: data.id as string };
  }

  return apiFetch<{ id: string }>('/api/customers', {
    method: 'POST',
    body: JSON.stringify(customer),
  });
}

export async function updateCustomer(id: string, updates: {
  name: string; phone?: string; address?: string; notes?: string; is_regular: boolean;
}) {
  if (USE_SUPABASE) {
    const sb = createClient();
    const { error } = await sb.from('customers').update(updates).eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }
  await apiFetch(`/api/customers/${id}`, { method: 'PATCH', body: JSON.stringify(updates) });
}

// ─── EXPENSES ────────────────────────────────────────────────
export async function fetchExpenses(params?: { search?: string; category_id?: string; page?: number }) {
  if (USE_SUPABASE) {
    const sb = createClient();
    const page = params?.page ?? 1;
    const pageSize = 50;
    let query = sb
      .from('expenses')
      .select('*, expense_categories ( name, color, icon )', { count: 'exact' })
      .eq('status', 'active')
      .order('expense_date', { ascending: false });

    if (params?.search) query = query.ilike('description', `%${params.search}%`);
    if (params?.category_id) query = query.eq('category_id', params.category_id);

    const from = (page - 1) * pageSize;
    query = query.range(from, from + pageSize - 1);

    const { data, error, count } = await query;
    if (error) throw new Error(error.message);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rows: ExpenseRow[] = (data ?? []).map((e: any) => ({
      id: e.id,
      category_id: e.category_id,
      amount: Number(e.amount ?? 0),
      method: e.method,
      description: e.description,
      expense_date: e.expense_date,
      status: e.status,
      category_name: e.expense_categories?.name,
      category_color: e.expense_categories?.color ?? undefined,
      category_icon: e.expense_categories?.icon ?? undefined,
      created_at: e.created_at,
    }));

    return { data: rows, count: count ?? 0 };
  }

  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.category_id) qs.set('category_id', params.category_id);
  if (params?.page) qs.set('page', String(params.page));
  return apiFetch<{ data: ExpenseRow[]; count: number }>(`/api/expenses?${qs}`);
}

export async function fetchExpenseCategories() {
  if (USE_SUPABASE) {
    const sb = createClient();
    const { data, error } = await sb.from('expense_categories').select('*').order('name');
    if (error) throw new Error(error.message);
    return (data ?? []) as ExpenseCategoryRow[];
  }
  return apiFetch<ExpenseCategoryRow[]>('/api/expense-categories');
}

export async function createExpense(expense: {
  category_id: string; amount: number; method: string;
  description: string; expense_date: string;
}) {
  if (USE_SUPABASE) {
    const sb = createClient();
    const { data, error } = await sb
      .from('expenses')
      .insert(expense)
      .select('id')
      .single();
    if (error) throw new Error(error.message);
    return { id: data.id as string };
  }

  return apiFetch<{ id: string }>('/api/expenses', {
    method: 'POST',
    body: JSON.stringify(expense),
  });
}

export async function voidExpense(id: string, reason: string) {
  if (USE_SUPABASE) {
    const sb = createClient();
    const { error } = await sb
      .from('expenses')
      .update({ status: 'voided', voided_at: new Date().toISOString(), void_reason: reason })
      .eq('id', id)
      .eq('status', 'active');
    if (error) throw new Error(error.message);
    return { success: true };
  }
  return apiFetch<{ success: boolean }>(`/api/expenses/${id}/void`, {
    method: 'POST', body: JSON.stringify({ reason }),
  });
}

// ─── DASHBOARD ───────────────────────────────────────────────
export async function fetchDashboardKPI() {
  if (USE_SUPABASE) {
    return getDashboardKPI();
  }
  return apiFetch<DashboardKPI>('/api/dashboard/kpi');
}

export async function fetchSalesTrend(days = 7) {
  if (USE_SUPABASE) {
    return getSalesTrend(days);
  }
  return apiFetch<SalesTrendRow[]>(`/api/dashboard/trend?days=${days}`);
}

// ─── SEASONS ─────────────────────────────────────────────────
export async function fetchSeasons() {
  if (USE_SUPABASE) {
    const sb = createClient();
    const { data, error } = await sb
      .from('harvest_seasons')
      .select('*')
      .order('year', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as SeasonRow[];
  }
  return apiFetch<SeasonRow[]>('/api/seasons');
}

export async function fetchActiveSeason() {
  if (USE_SUPABASE) {
    const sb = createClient();
    const { data, error } = await sb
      .from('harvest_seasons')
      .select('*')
      .eq('status', 'active')
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data as SeasonRow | null;
  }
  const seasons = await fetchSeasons();
  return seasons.find((season) => season.status === 'active') ?? null;
}

export async function fetchApprovedCreditMarkup() {
  if (USE_SUPABASE) {
    const sb = createClient();
    const { data, error } = await sb
      .from('credit_markup_rates')
      .select('percent')
      .eq('status', 'approved')
      .lte('effective_from', new Date().toISOString().slice(0, 10))
      .order('effective_from', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return Number(data?.percent ?? 0);
  }
  return 0;
}

// ─── Types ───────────────────────────────────────────────────
export interface Product {
  id: string; sku: string; barcode: string | null; name: string;
  category_id: string; type: string; is_subsidized: boolean; is_active: boolean;
  base_unit_id: string; avg_cost: number; min_stock: number;
  current_stock: number; stock_value: number;
  category_name?: string; category_color?: string; category_icon?: string;
  base_unit_name?: string; base_unit_symbol?: string;
  product_units?: ProductUnit[];
  description?: string; rack_location?: string;
  image_url?: string; track_batch?: boolean;
  registration_number?: string; active_ingredient?: string;
}

export interface ProductUnit {
  id?: string; product_id?: string; unit_id: string;
  factor_to_base: number; is_base: boolean;
  sellable: boolean; purchasable: boolean; cash_price: number;
  unit_name?: string; unit_symbol?: string;
  allow_decimal?: boolean; decimal_places?: number;
}

export interface Category {
  id: string; name: string; color: string | null; icon: string | null;
  product_count?: number;
}

export interface Unit {
  id: string; name: string; symbol: string;
  allow_decimal: boolean; decimal_places: number;
}

export interface InventoryRow {
  id: string; product_id: string; on_hand: number;
  name: string; sku: string; type: string; avg_cost: number; min_stock: number;
  is_active: boolean; category_name: string;
  base_unit_name: string; base_unit_symbol: string; stock_value: number;
}

export interface MovementRow {
  id: string; product_id: string; movement_type: string;
  base_qty_delta: number; unit_cost: number;
  ref_type: string | null; ref_id: string | null;
  reason: string | null; created_by: string | null; created_at: string;
  product_name: string; product_sku: string; unit_symbol?: string;
}

export interface AdjustResult {
  success: boolean; old_stock: number; new_stock: number; delta: number;
}

export interface SaleRow {
  id: string; number: string; customer_id: string | null;
  customer_name?: string; cashier_name?: string;
  price_type: string; status: string;
  subtotal: number; discount_total: number; tax_total: number;
  total: number; paid_total: number;
  voided_at: string | null; void_reason: string | null;
  created_at: string;
  sale_items?: SaleItemRow[];
  sale_payments?: SalePaymentRow[];
}

export interface SaleItemRow {
  id: string; sale_id: string; product_id: string; unit_id: string;
  quantity: number; conversion_factor: number; base_quantity: number;
  cash_unit_price: number; credit_unit_price?: number; markup_percent?: number;
  unit_price_applied: number; discount: number; line_total: number;
  unit_cost_snapshot: number;
  product_name?: string; sku?: string;
  unit_name?: string; unit_symbol?: string;
}

export interface SalePaymentRow {
  id: string; sale_id: string; method: string;
  amount: number; reference: string | null; change_given: number; created_at: string;
}

export interface PurchaseRow {
  id: string; number: string; supplier_id: string; supplier_name?: string;
  status: string; subtotal: number; total: number; additional_cost: number;
  invoice_number: string | null; invoice_date: string | null; notes: string | null;
  created_by?: string; created_by_name?: string;
  posted_at: string | null; created_at: string;
  purchase_items?: PurchaseItemRow[];
}

export interface PurchaseItemRow {
  id: string; product_id: string; unit_id: string;
  quantity: number; unit_price: number; discount: number; line_total: number;
  product_name?: string; sku?: string; unit_name?: string; unit_symbol?: string;
}

export interface SupplierRow {
  id: string; name: string; phone: string | null; address: string | null;
  notes: string | null; is_active: boolean; created_at: string;
}

export interface CustomerRow {
  id: string; name: string; phone: string | null; address: string | null;
  notes?: string | null; type: string; is_regular: boolean; is_active: boolean;
  credit_balance: number; is_blocked: boolean; block_reason: string | null;
  valid_tx_count: number; eligible_for_credit: boolean; credit_limit: number; created_at: string;
}

export interface ExpenseRow {
  id: string; category_id: string; amount: number; method: string;
  description: string; expense_date: string; status: string;
  category_name?: string; category_color?: string; category_icon?: string;
  created_by?: string | null; void_reason?: string | null; voided_at?: string | null;
  created_at: string;
}

export interface ExpenseCategoryRow {
  id: string; name: string; color: string | null; icon: string | null;
}

export interface DashboardKPI {
  salesNet: number; cashIn: number; newCredit: number; creditPayments: number;
  creditBalance: number; expenses: number; grossProfit: number;
  transactions: number; lowStockCount: number;
}

export interface SalesTrendRow {
  date: string; sales: number; cash: number; credit: number;
}

export interface SeasonRow {
  id: string; name: string; year: number; status: string;
  start_date: string; end_date: string;
  payment_start_date: string; payment_end_date: string;
  grace_days: number;
}
