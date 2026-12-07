import { createClient } from "@/lib/supabase/client";

export interface SaleRow {
  id: string; number: string; idempotency_key: string;
  customer_id: string | null; season_id: string | null;
  price_type: string; status: string;
  subtotal: number; discount_total: number; tax_total: number;
  total: number; paid_total: number;
  cashier_id: string | null; voided_by: string | null;
  voided_at: string | null; void_reason: string | null;
  created_at: string; updated_at: string;
  customers?: { id: string; name: string; phone: string | null } | null;
  profiles?: { full_name: string } | null;
  sale_items?: SaleItemRow[];
  sale_payments?: SalePaymentRow[];
}

export interface SaleItemRow {
  id: string; sale_id: string; product_id: string; unit_id: string;
  quantity: number; conversion_factor: number; base_quantity: number;
  cash_unit_price: number; credit_unit_price: number | null;
  markup_percent: number | null; unit_price_applied: number;
  discount: number; line_total: number; unit_cost_snapshot: number;
  products?: { name: string; sku: string };
  units?: { name: string; symbol: string };
}

export interface SalePaymentRow {
  id: string; sale_id: string; method: string;
  amount: number; reference: string | null; change_given: number; created_at: string;
}

export async function getSales(opts?: {
  search?: string;
  status?: string;
  priceType?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}) {
  const sb = createClient();
  const { search, status, priceType, from, to, page = 1, pageSize = 50 } = opts ?? {};

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query = (sb as any)
    .from("sales")
    .select(`
      *,
      customers ( id, name, phone ),
      profiles:cashier_id ( full_name ),
      sale_items (
        id, product_id, unit_id, quantity, base_quantity,
        unit_price_applied, discount, line_total, unit_cost_snapshot,
        products ( name, sku ),
        units ( name, symbol )
      ),
      sale_payments ( id, method, amount, reference, change_given )
    `, { count: "exact" })
    .order("created_at", { ascending: false });

  if (search) query = query.or(`number.ilike.%${search}%`);
  if (status && status !== "all") query = query.eq("status", status);
  if (priceType && priceType !== "all") query = query.eq("price_type", priceType);
  if (from) query = query.gte("created_at", from);
  if (to) query = query.lte("created_at", to);

  const start = (page - 1) * pageSize;
  query = query.range(start, start + pageSize - 1);

  const { data, error, count } = await query;
  if (error) throw error;
  return { data: (data ?? []) as SaleRow[], count: count as number };
}

export async function getSaleById(id: string) {
  const sb = createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (sb as any)
    .from("sales")
    .select(`*, customers(*), profiles:cashier_id(full_name),
      sale_items(*, products(name,sku), units(name,symbol)),
      sale_payments(*)`)
    .eq("id", id)
    .single();
  if (error) throw error;
  return data as SaleRow;
}

export async function finalizeSale(params: {
  idempotencyKey: string;
  customerId: string | null;
  priceType: "cash" | "credit";
  items: Array<{
    product_id: string; unit_id: string;
    quantity: number; unit_price: number; discount?: number;
  }>;
  payments: Array<{ method: string; amount: number; reference?: string }>;
  discountTotal?: number;
  taxTotal?: number;
  seasonId?: string | null;
}) {
  const sb = createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (sb as any).rpc("finalize_sale", {
    p_idempotency_key: params.idempotencyKey,
    p_customer_id:     params.customerId,
    p_price_type:      params.priceType,
    p_items:           params.items,
    p_payments:        params.payments,
    p_discount_total:  params.discountTotal ?? 0,
    p_tax_total:       params.taxTotal ?? 0,
    p_season_id:       params.seasonId ?? null,
  });
  if (error) throw error;
  return data as { success: boolean; sale_id: string; number: string; total: number };
}

export async function voidSale(saleId: string, reason: string) {
  const sb = createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (sb as any).rpc("void_sale", {
    p_sale_id: saleId,
    p_reason:  reason,
  });
  if (error) throw error;
  return data as { success: boolean };
}

export async function getSalesSummaryToday() {
  const sb = createClient();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (sb as any)
    .from("sales")
    .select("total, price_type, status")
    .eq("status", "completed")
    .gte("created_at", today.toISOString());

  if (error) throw error;
  const rows = (data ?? []) as Array<{ total: number; price_type: string }>;

  return {
    totalSales:  rows.reduce((s, r) => s + r.total, 0),
    transactions: rows.length,
    cashSales:   rows.filter((r) => r.price_type === "cash").reduce((s, r) => s + r.total, 0),
    creditSales: rows.filter((r) => r.price_type === "credit").reduce((s, r) => s + r.total, 0),
  };
}
