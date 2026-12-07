// AgroPOS — API Client
// Terhubung ke local API server (localhost:4000) atau Supabase
// Semua komponen frontend memanggil fungsi dari file ini

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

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
  localStorage.removeItem('agropos_user');
}

export function getUser() {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('agropos_user');
  return raw ? JSON.parse(raw) : null;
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
}

// ─── Fetch tanpa auth (data publik) ──────────────────────────
async function publicFetch<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data as T;
}

// ─── PRODUCTS ────────────────────────────────────────────────
export async function fetchProducts(params?: {
  search?: string;
  category_id?: string;
  type?: string;
  is_active?: boolean;
  page?: number;
  page_size?: number;
}) {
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
  return apiFetch<Product>(`/api/products/${id}`);
}

export async function createProduct(product: Partial<Product> & { units?: ProductUnit[] }) {
  return apiFetch<{ id: string }>('/api/products', {
    method: 'POST',
    body: JSON.stringify(product),
  });
}

export async function updateProduct(id: string, patch: Partial<Product>) {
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
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.status) qs.set('status', params.status);
  return apiFetch<InventoryRow[]>(`/api/inventory?${qs}`);
}

export async function fetchMovements(params?: { product_id?: string; limit?: number }) {
  const qs = new URLSearchParams();
  if (params?.product_id) qs.set('product_id', params.product_id);
  if (params?.limit) qs.set('limit', String(params.limit));
  return apiFetch<MovementRow[]>(`/api/inventory/movements?${qs}`);
}

export async function adjustStock(productId: string, delta: number, reason: string) {
  return apiFetch<AdjustResult>('/api/inventory/adjust', {
    method: 'POST',
    body: JSON.stringify({ product_id: productId, delta, reason }),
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
  return apiFetch<{ success: boolean; sale_id: string; number: string; total: number }>(
    '/api/sales/finalize',
    { method: 'POST', body: JSON.stringify(params) }
  );
}

export async function voidSale(saleId: string, reason: string) {
  return apiFetch<{ success: boolean }>(`/api/sales/${saleId}/void`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

// ─── PURCHASES ───────────────────────────────────────────────
export async function fetchPurchases(params?: { search?: string; status?: string; page?: number }) {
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
  return apiFetch<{ id: string; number: string; total: number }>('/api/purchases', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function postPurchase(purchaseId: string) {
  return apiFetch<{ success: boolean; items_updated: number }>(
    `/api/purchases/${purchaseId}/post`,
    { method: 'POST' }
  );
}

export async function fetchSuppliers() {
  return apiFetch<SupplierRow[]>('/api/suppliers');
}

// ─── CUSTOMERS ───────────────────────────────────────────────
export async function fetchCustomers(params?: { search?: string; is_regular?: boolean; page?: number }) {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.is_regular !== undefined) qs.set('is_regular', String(params.is_regular));
  if (params?.page) qs.set('page', String(params.page));
  return apiFetch<{ data: CustomerRow[]; count: number }>(`/api/customers?${qs}`);
}

export async function createCustomer(customer: {
  name: string; phone?: string; address?: string; type: string; notes?: string;
}) {
  return apiFetch<{ id: string }>('/api/customers', {
    method: 'POST',
    body: JSON.stringify(customer),
  });
}

// ─── EXPENSES ────────────────────────────────────────────────
export async function fetchExpenses(params?: { search?: string; category_id?: string; page?: number }) {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.category_id) qs.set('category_id', params.category_id);
  if (params?.page) qs.set('page', String(params.page));
  return apiFetch<{ data: ExpenseRow[]; count: number }>(`/api/expenses?${qs}`);
}

export async function fetchExpenseCategories() {
  return apiFetch<ExpenseCategoryRow[]>('/api/expense-categories');
}

export async function createExpense(expense: {
  category_id: string; amount: number; method: string;
  description: string; expense_date: string;
}) {
  return apiFetch<{ id: string }>('/api/expenses', {
    method: 'POST',
    body: JSON.stringify(expense),
  });
}

// ─── DASHBOARD ───────────────────────────────────────────────
export async function fetchDashboardKPI() {
  return apiFetch<DashboardKPI>('/api/dashboard/kpi');
}

export async function fetchSalesTrend(days = 7) {
  return apiFetch<SalesTrendRow[]>(`/api/dashboard/trend?days=${days}`);
}

// ─── SEASONS ─────────────────────────────────────────────────
export async function fetchSeasons() {
  return apiFetch<SeasonRow[]>('/api/seasons');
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
  quantity: number; base_quantity: number;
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
  type: string; is_regular: boolean; is_active: boolean;
  credit_balance: number; is_blocked: boolean; block_reason: string | null;
  valid_tx_count: number; created_at: string;
}

export interface ExpenseRow {
  id: string; category_id: string; amount: number; method: string;
  description: string; expense_date: string; status: string;
  category_name?: string; category_color?: string; category_icon?: string;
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
