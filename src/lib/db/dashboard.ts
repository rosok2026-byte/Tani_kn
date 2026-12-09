import { createClient } from "@/lib/supabase/client";

export async function getDashboardKPI(dateFrom?: string, dateTo?: string) {
  const sb = createClient();

  const today = new Date();
  const from = dateFrom ?? new Date(today.getFullYear(), today.getMonth(), 1).toISOString();
  const to   = dateTo   ?? today.toISOString();

  // 1. Penjualan
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: salesData } = await (sb as any)
    .from("sales")
    .select("total, price_type, paid_total")
    .eq("status", "completed")
    .gte("created_at", from)
    .lte("created_at", to);

  const salesRows = (salesData ?? []) as Array<{ total: number; price_type: string }>;
  const salesNet  = salesRows.reduce((s, r) => s + Number(r.total), 0);
  const cashSales = salesRows.filter((r) => r.price_type === "cash").reduce((s, r) => s + Number(r.total), 0);
  const creditNew = salesRows.filter((r) => r.price_type === "credit").reduce((s, r) => s + Number(r.total), 0);
  const txCount   = salesRows.length;

  // 2. Pembayaran bon
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: paymentsData } = await (sb as any)
    .from("credit_payments")
    .select("amount")
    .gte("payment_date", from.slice(0, 10))
    .lte("payment_date", to.slice(0, 10));

  const creditPayments = ((paymentsData ?? []) as Array<{ amount: number }>)
    .reduce((s, r) => s + Number(r.amount), 0);
  const cashIn = cashSales + creditPayments;

  // 3. Pengeluaran
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: expData } = await (sb as any)
    .from("expenses")
    .select("amount")
    .eq("status", "active")
    .gte("expense_date", from.slice(0, 10))
    .lte("expense_date", to.slice(0, 10));

  const expenses = ((expData ?? []) as Array<{ amount: number }>)
    .reduce((s, r) => s + Number(r.amount), 0);

  // 4. HPP
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: itemsData } = await (sb as any)
    .from("sale_items")
    .select("base_quantity, unit_cost_snapshot, sales!inner(status, created_at)")
    .eq("sales.status", "completed")
    .gte("sales.created_at", from)
    .lte("sales.created_at", to);

  const hpp = ((itemsData ?? []) as Array<{ base_quantity: number; unit_cost_snapshot: number }>)
    .reduce((s, r) => s + Number(r.base_quantity) * Number(r.unit_cost_snapshot), 0);
  const grossProfit = salesNet - hpp;

  // 5. Stok rendah
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: stockData } = await (sb as any)
    .from("inventory_balances")
    .select("on_hand, products!inner(min_stock, is_subsidized)")
    .eq("products.is_subsidized", false);

  const lowStockCount = ((stockData ?? []) as Array<{
    on_hand: number; products: { min_stock: number };
  }>).filter((r) => Number(r.on_hand) <= Number(r.products.min_stock)).length;

  // 6. Saldo bon
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: creditData } = await (sb as any)
    .from("credit_sales")
    .select("balance")
    .in("status", ["open", "partial", "overdue"]);

  const creditBalance = ((creditData ?? []) as Array<{ balance: number }>)
    .reduce((s, r) => s + Number(r.balance), 0);

  return {
    salesNet, cashIn, newCredit: creditNew, creditPayments,
    creditBalance, expenses, grossProfit,
    transactions: txCount, lowStockCount,
  };
}

export async function getSalesTrend(days = 7) {
  const sb = createClient();
  const from = new Date();
  from.setDate(from.getDate() - days);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (sb as any)
    .from("sales")
    .select("total, price_type, created_at")
    .eq("status", "completed")
    .gte("created_at", from.toISOString())
    .order("created_at");

  if (error) throw error;

  const map = new Map<string, { sales: number; cash: number; credit: number }>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toLocaleDateString("id-ID", {
      day: "numeric", month: "short", timeZone: "Asia/Jakarta",
    });
    map.set(key, { sales: 0, cash: 0, credit: 0 });
  }

  for (const row of (data ?? []) as Array<{ total: number; price_type: string; created_at: string }>) {
    const key = new Date(row.created_at).toLocaleDateString("id-ID", {
      day: "numeric", month: "short", timeZone: "Asia/Jakarta",
    });
    const existing = map.get(key);
    if (existing) {
      const total = Number(row.total);
      existing.sales += total;
      if (row.price_type === "cash") existing.cash += total;
      else existing.credit += total;
    }
  }

  return Array.from(map.entries()).map(([date, v]) => ({ date, ...v }));
}
