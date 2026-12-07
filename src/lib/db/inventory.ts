import { createClient } from "@/lib/supabase/client";

export interface InventoryRow {
  id: string; product_id: string; on_hand: number; updated_at: string;
  products?: {
    id: string; name: string; sku: string; type: string;
    is_subsidized: boolean; is_active: boolean;
    avg_cost: number; min_stock: number;
    categories?: { name: string };
    units?: { name: string; symbol: string };
  };
}

export interface MovementRow {
  id: string; product_id: string; movement_type: string;
  base_qty_delta: number; unit_cost: number;
  ref_type: string | null; ref_id: string | null;
  reason: string | null; created_at: string;
  products?: { id: string; name: string; sku: string; units?: { symbol: string } };
  profiles?: { full_name: string };
}

export async function getInventoryWithProducts(opts?: {
  search?: string;
  status?: "low" | "empty" | "all";
}) {
  const sb = createClient();
  const { search, status } = opts ?? {};

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (sb as any)
    .from("inventory_balances")
    .select(`
      *,
      products (
        id, sku, name, type, is_subsidized, is_active, avg_cost, min_stock,
        categories ( name ),
        units:base_unit_id ( name, symbol )
      )
    `)
    .order("products(name)");

  if (error) throw error;

  let rows = ((data ?? []) as InventoryRow[]).filter(
    (r) => r.products && !r.products.is_subsidized
  );

  if (search) {
    const q = search.toLowerCase();
    rows = rows.filter(
      (r) =>
        r.products!.name.toLowerCase().includes(q) ||
        r.products!.sku.toLowerCase().includes(q)
    );
  }

  if (status === "empty") {
    rows = rows.filter((r) => r.on_hand <= 0);
  } else if (status === "low") {
    rows = rows.filter(
      (r) => r.on_hand > 0 && r.on_hand <= r.products!.min_stock
    );
  }

  return rows;
}

export async function getInventoryMovements(opts?: {
  productId?: string;
  limit?: number;
}) {
  const sb = createClient();
  const { productId, limit = 100 } = opts ?? {};

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query = (sb as any)
    .from("inventory_movements")
    .select(`
      *,
      products ( id, name, sku, units:base_unit_id ( symbol ) ),
      profiles:created_by ( full_name )
    `)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (productId) query = query.eq("product_id", productId);

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as MovementRow[];
}

export async function postStockAdjustment(
  productId: string,
  delta: number,
  reason: string
) {
  const sb = createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (sb as any).rpc("post_stock_adjustment", {
    p_product_id: productId,
    p_delta: delta,
    p_reason: reason,
  });
  if (error) throw error;
  return data as { success: boolean; old_stock: number; new_stock: number; delta: number };
}
