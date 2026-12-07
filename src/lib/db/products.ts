import { createClient } from "@/lib/supabase/client";

export async function getProducts(opts?: {
  search?: string;
  categoryId?: string;
  type?: string;
  isActive?: boolean;
  page?: number;
  pageSize?: number;
}) {
  const sb = createClient();
  const { search, categoryId, type, isActive, page = 1, pageSize = 50 } = opts ?? {};

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query = (sb as any)
    .from("products")
    .select(`
      *,
      categories ( id, name, color, icon ),
      base_unit:units!base_unit_id ( id, name, symbol ),
      product_units (
        id, unit_id, factor_to_base, is_base,
        sellable, purchasable, cash_price,
        unit:units ( id, name, symbol, allow_decimal, decimal_places )
      ),
      inventory_balances ( on_hand )
    `)
    .order("name");

  if (search) query = query.or(`name.ilike.%${search}%,sku.ilike.%${search}%`);
  if (categoryId) query = query.eq("category_id", categoryId);
  if (type) query = query.eq("type", type);
  if (isActive !== undefined) query = query.eq("is_active", isActive);

  const from = (page - 1) * pageSize;
  query = query.range(from, from + pageSize - 1);

  const { data, error, count } = await query;
  if (error) throw error;
  return { data: (data ?? []) as ProductRow[], count: count as number };
}

export async function getProductById(id: string) {
  const sb = createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (sb as any)
    .from("products")
    .select(`
      *,
      categories ( id, name ),
      base_unit:units!base_unit_id ( id, name, symbol ),
      product_units (
        id, unit_id, factor_to_base, is_base, sellable, purchasable, cash_price,
        unit:units ( id, name, symbol, allow_decimal, decimal_places )
      ),
      inventory_balances ( on_hand )
    `)
    .eq("id", id)
    .single();
  if (error) throw error;
  return data as ProductRow;
}

export async function createProduct(product: {
  sku: string;
  name: string;
  category_id: string;
  type: string;
  base_unit_id: string;
  is_subsidized?: boolean;
  avg_cost?: number;
  min_stock?: number;
  barcode?: string;
  description?: string;
}) {
  const sb = createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (sb as any)
    .from("products")
    .insert(product)
    .select()
    .single();
  if (error) throw error;
  return data as ProductRow;
}

export async function updateProduct(id: string, patch: Record<string, unknown>) {
  const sb = createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (sb as any)
    .from("products")
    .update(patch)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as ProductRow;
}

export async function getCategories() {
  const sb = createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (sb as any)
    .from("categories")
    .select("*")
    .order("name");
  if (error) throw error;
  return (data ?? []) as CategoryRow[];
}

export async function getUnits() {
  const sb = createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (sb as any)
    .from("units")
    .select("*")
    .order("name");
  if (error) throw error;
  return (data ?? []) as UnitRow[];
}

// ─── Row types ────────────────────────────────────────────────
export interface UnitRow {
  id: string; name: string; symbol: string;
  allow_decimal: boolean; decimal_places: number; created_at: string;
}

export interface CategoryRow {
  id: string; name: string; color: string | null; icon: string | null; created_at: string;
}

export interface ProductUnitRow {
  id: string; product_id: string; unit_id: string;
  factor_to_base: number; is_base: boolean;
  sellable: boolean; purchasable: boolean; cash_price: number;
  unit?: UnitRow;
}

export interface ProductRow {
  id: string; sku: string; barcode: string | null; name: string;
  category_id: string; brand_id: string | null; type: string;
  description: string | null; image_url: string | null; rack_location: string | null;
  registration_number: string | null; active_ingredient: string | null;
  is_subsidized: boolean; is_active: boolean; base_unit_id: string;
  avg_cost: number; min_stock: number; track_batch: boolean;
  created_at: string; updated_at: string; created_by: string | null;
  categories?: CategoryRow;
  base_unit?: UnitRow;
  product_units?: ProductUnitRow[];
  inventory_balances?: Array<{ on_hand: number }>;
}
