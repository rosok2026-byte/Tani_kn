import { createClient } from "@/lib/supabase/client";

export interface ExpenseRow {
  id: string; category_id: string; amount: number; method: string;
  description: string; expense_date: string; status: string;
  receipt_url: string | null; created_by: string | null;
  voided_at: string | null; void_reason: string | null; created_at: string;
  expense_categories?: { id: string; name: string; color: string | null; icon: string | null };
  profiles?: { full_name: string };
}

export interface ExpenseCategoryRow {
  id: string; name: string; color: string | null; icon: string | null; created_at: string;
}

export async function getExpenses(opts?: {
  search?: string;
  categoryId?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}) {
  const sb = createClient();
  const { search, categoryId, from, to, page = 1, pageSize = 50 } = opts ?? {};

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query = (sb as any)
    .from("expenses")
    .select(`
      *,
      expense_categories ( id, name, color, icon ),
      profiles:created_by ( full_name )
    `, { count: "exact" })
    .eq("status", "active")
    .order("expense_date", { ascending: false });

  if (search) query = query.ilike("description", `%${search}%`);
  if (categoryId) query = query.eq("category_id", categoryId);
  if (from) query = query.gte("expense_date", from);
  if (to) query = query.lte("expense_date", to);

  const start = (page - 1) * pageSize;
  query = query.range(start, start + pageSize - 1);

  const { data, error, count } = await query;
  if (error) throw error;
  return { data: (data ?? []) as ExpenseRow[], count: count as number };
}

export async function createExpense(expense: {
  category_id: string; amount: number; method: string;
  description: string; expense_date: string; receipt_url?: string;
}) {
  const sb = createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (sb as any)
    .from("expenses")
    .insert(expense)
    .select()
    .single();
  if (error) throw error;
  return data as ExpenseRow;
}

export async function voidExpense(id: string, reason: string) {
  const sb = createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (sb as any)
    .from("expenses")
    .update({ status: "voided", void_reason: reason, voided_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as ExpenseRow;
}

export async function getExpenseCategories() {
  const sb = createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (sb as any)
    .from("expense_categories")
    .select("*")
    .order("name");
  if (error) throw error;
  return (data ?? []) as ExpenseCategoryRow[];
}
