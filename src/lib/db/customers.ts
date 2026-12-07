import { createClient } from "@/lib/supabase/client";

export interface CustomerRow {
  id: string; name: string; phone: string | null; address: string | null;
  type: string; notes: string | null; is_regular: boolean; is_active: boolean;
  created_at: string; updated_at: string; created_by: string | null;
  customer_credit_blocks?: Array<{
    id: string; source: string; reason: string;
    blocked_at: string; unblocked_at: string | null;
  }>;
  customer_season_stats?: Array<{
    season_id: string; valid_purchase_count: number;
    eligible_for_credit: boolean; credit_limit: number; verified_at: string | null;
    harvest_seasons?: { name: string; status: string };
  }>;
}

export async function getCustomers(opts?: {
  search?: string;
  isRegular?: boolean;
  page?: number;
  pageSize?: number;
}) {
  const sb = createClient();
  const { search, isRegular, page = 1, pageSize = 50 } = opts ?? {};

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query = (sb as any)
    .from("customers")
    .select(`
      *,
      customer_credit_blocks ( id, source, reason, blocked_at, unblocked_at ),
      customer_season_stats (
        season_id, valid_purchase_count, eligible_for_credit, credit_limit, verified_at,
        harvest_seasons ( name, status )
      )
    `, { count: "exact" })
    .eq("is_active", true)
    .order("name");

  if (search) query = query.or(`name.ilike.%${search}%,phone.ilike.%${search}%`);
  if (isRegular !== undefined) query = query.eq("is_regular", isRegular);

  const start = (page - 1) * pageSize;
  query = query.range(start, start + pageSize - 1);

  const { data, error, count } = await query;
  if (error) throw error;
  return { data: (data ?? []) as CustomerRow[], count: count as number };
}

export async function getCustomerById(id: string) {
  const sb = createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (sb as any)
    .from("customers")
    .select(`*, customer_credit_blocks(*), customer_season_stats(*, harvest_seasons(name,status))`)
    .eq("id", id)
    .single();
  if (error) throw error;
  return data as CustomerRow;
}

export async function createCustomer(customer: {
  name: string; phone?: string; address?: string; type: string; notes?: string;
}) {
  const sb = createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (sb as any)
    .from("customers")
    .insert(customer)
    .select()
    .single();
  if (error) throw error;
  return data as CustomerRow;
}

export async function updateCustomer(id: string, patch: Record<string, unknown>) {
  const sb = createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (sb as any)
    .from("customers")
    .update(patch)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as CustomerRow;
}
