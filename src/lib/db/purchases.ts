import { createClient } from "@/lib/supabase/client";

export interface PurchaseRow {
  id: string; number: string; supplier_id: string; status: string;
  subtotal: number; discount: number; additional_cost: number; total: number;
  invoice_number: string | null; invoice_date: string | null; notes: string | null;
  created_by: string | null; posted_by: string | null; posted_at: string | null;
  created_at: string; updated_at: string;
  suppliers?: { id: string; name: string; phone: string | null };
  profiles?: { full_name: string };
  purchase_items?: PurchaseItemRow[];
}

export interface PurchaseItemRow {
  id: string; purchase_id: string; product_id: string; unit_id: string;
  quantity: number; unit_price: number; discount: number; line_total: number;
  products?: { name: string; sku: string };
  units?: { name: string; symbol: string };
}

export interface SupplierRow {
  id: string; name: string; phone: string | null; address: string | null;
  notes: string | null; is_active: boolean; created_at: string;
}

export async function getPurchases(opts?: {
  search?: string;
  status?: string;
  supplierId?: string;
  page?: number;
  pageSize?: number;
}) {
  const sb = createClient();
  const { search, status, supplierId, page = 1, pageSize = 50 } = opts ?? {};

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query = (sb as any)
    .from("purchases")
    .select(`
      *,
      suppliers ( id, name, phone ),
      profiles:created_by ( full_name ),
      purchase_items (
        id, product_id, unit_id, quantity, unit_price, discount, line_total,
        products ( name, sku ), units ( name, symbol )
      )
    `, { count: "exact" })
    .order("created_at", { ascending: false });

  if (search) query = query.ilike("number", `%${search}%`);
  if (status && status !== "all") query = query.eq("status", status);
  if (supplierId) query = query.eq("supplier_id", supplierId);

  const start = (page - 1) * pageSize;
  query = query.range(start, start + pageSize - 1);

  const { data, error, count } = await query;
  if (error) throw error;
  return { data: (data ?? []) as PurchaseRow[], count: count as number };
}

export async function createPurchaseDraft(params: {
  supplierId: string;
  invoiceNumber?: string;
  invoiceDate?: string;
  notes?: string;
  items: Array<{
    productId: string; unitId: string;
    quantity: number; unitPrice: number; discount?: number;
  }>;
  additionalCost?: number;
}) {
  const sb = createClient();

  const subtotal = params.items.reduce(
    (s, i) => s + (i.unitPrice - (i.discount ?? 0)) * i.quantity,
    0
  );
  const total = subtotal + (params.additionalCost ?? 0);

  // Generate nomor dari fungsi DB
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: numData } = await (sb as any).rpc("next_purchase_number");
  const number = (numData as string) ?? `PBL-${Date.now()}`;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: purchase, error: purchaseErr } = await (sb as any)
    .from("purchases")
    .insert({
      number,
      supplier_id:     params.supplierId,
      status:          "draft",
      subtotal,
      discount:        0,
      additional_cost: params.additionalCost ?? 0,
      total,
      invoice_number:  params.invoiceNumber ?? null,
      invoice_date:    params.invoiceDate ?? null,
      notes:           params.notes ?? null,
    })
    .select()
    .single();

  if (purchaseErr) throw purchaseErr;
  const pur = purchase as PurchaseRow;

  const itemRows = params.items.map((i) => ({
    purchase_id: pur.id,
    product_id:  i.productId,
    unit_id:     i.unitId,
    quantity:    i.quantity,
    unit_price:  i.unitPrice,
    discount:    i.discount ?? 0,
    line_total:  (i.unitPrice - (i.discount ?? 0)) * i.quantity,
  }));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error: itemsErr } = await (sb as any)
    .from("purchase_items")
    .insert(itemRows);
  if (itemsErr) throw itemsErr;

  return pur;
}

export async function postPurchaseReceipt(purchaseId: string) {
  const sb = createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (sb as any).rpc("post_purchase_receipt", {
    p_purchase_id: purchaseId,
  });
  if (error) throw error;
  return data as { success: boolean; items_updated: number };
}

export async function getSuppliers() {
  const sb = createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (sb as any)
    .from("suppliers")
    .select("*")
    .eq("is_active", true)
    .order("name");
  if (error) throw error;
  return (data ?? []) as SupplierRow[];
}

export async function createSupplier(supplier: {
  name: string; phone?: string; address?: string; notes?: string;
}) {
  const sb = createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (sb as any)
    .from("suppliers")
    .insert(supplier)
    .select()
    .single();
  if (error) throw error;
  return data as SupplierRow;
}
