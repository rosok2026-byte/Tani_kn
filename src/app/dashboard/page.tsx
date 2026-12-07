"use client";

import React, { useState, useEffect } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { StatCard } from "@/components/ui/StatCard";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  fetchDashboardKPI, fetchSalesTrend, fetchInventory, fetchSales,
  type DashboardKPI, type SalesTrendRow, type InventoryRow, type SaleRow,
} from "@/lib/api";
import { formatIDR, formatRelativeTime, getStockStatus } from "@/lib/utils";
import {
  TrendingUp, ShoppingCart, Wallet, Star, AlertTriangle,
  ArrowRight, RefreshCw, Download, Plus, X, Package,
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell,
} from "recharts";
import Link from "next/link";

function fmtShort(v: number): string {
  if (v >= 1000000) return `${(v / 1000000).toFixed(1)}jt`;
  if (v >= 1000) return `${(v / 1000).toFixed(0)}rb`;
  return v.toString();
}

// ─── Export dashboard CSV ─────────────────────────────────────
function exportDashboardCSV(kpi: DashboardKPI) {
  const rows = [
    ["Metrik", "Nilai"],
    ["Penjualan Neto", String(kpi.salesNet)],
    ["Uang Masuk (Cash In)", String(kpi.cashIn)],
    ["Bon Baru", String(kpi.newCredit)],
    ["Cicilan Bon", String(kpi.creditPayments)],
    ["Laba Kotor", String(kpi.grossProfit)],
    ["Pengeluaran", String(kpi.expenses)],
    ["Jumlah Transaksi", String(kpi.transactions)],
    ["Stok Rendah / Habis", String(kpi.lowStockCount)],
  ].map(r => r.map(v => `"${v.replace(/"/g, '""')}"`).join(","));
  const csv = rows.join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `dashboard-kpi-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Sale Detail Modal ────────────────────────────────────────
function SaleDetailModal({
  sale,
  onClose,
}: {
  sale: SaleRow;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-sm">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:max-w-md flex flex-col max-h-[85vh] animate-slide-up overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              sale.status === "voided" ? "bg-red-100" :
              sale.price_type === "credit" ? "bg-orange-100" : "bg-green-100"
            }`}>
              <ShoppingCart className={`w-5 h-5 ${
                sale.status === "voided" ? "text-red-500" :
                sale.price_type === "credit" ? "text-orange-500" : "text-green-600"
              }`} />
            </div>
            <div>
              <h2 className="font-bold text-gray-900 text-base">{sale.number}</h2>
              <p className="text-xs text-gray-400">{sale.customer_name || "Pelanggan Umum"}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-xl transition-colors">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto min-h-0 p-6 space-y-4">
          {/* Summary */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-gray-50 rounded-xl p-3 text-center">
              <p className="text-xs text-gray-400 mb-1">Total</p>
              <p className="text-xl font-bold text-gray-900">{formatIDR(sale.total)}</p>
            </div>
            <div className={`rounded-xl p-3 text-center ${
              sale.status === "voided" ? "bg-red-50" :
              sale.price_type === "credit" ? "bg-orange-50" : "bg-green-50"
            }`}>
              <p className="text-xs text-gray-400 mb-1">Status</p>
              <p className={`text-sm font-bold ${
                sale.status === "voided" ? "text-red-600" :
                sale.price_type === "credit" ? "text-orange-600" : "text-green-600"
              }`}>
                {sale.status === "voided" ? "Void" :
                 sale.price_type === "credit" ? "Bon" : "Tunai"}
              </p>
            </div>
          </div>

          {/* Item list */}
          {sale.sale_items && sale.sale_items.length > 0 ? (
            <div>
              <p className="text-sm font-semibold text-gray-600 mb-2">
                Item ({sale.sale_items.length})
              </p>
              <div className="space-y-2">
                {sale.sale_items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <div className="w-7 h-7 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <Package className="w-3.5 h-3.5 text-green-600" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-800 truncate">
                          {item.product_name ?? "Produk"}
                        </p>
                        <p className="text-xs text-gray-400">
                          {item.quantity} {item.unit_symbol} × {formatIDR(item.unit_price_applied)}
                        </p>
                      </div>
                    </div>
                    <p className="text-sm font-semibold text-gray-800 flex-shrink-0 ml-3">
                      {formatIDR(item.line_total)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center py-6 text-gray-400">
              <p className="text-sm">{sale.sale_items?.length ?? 0} item dalam transaksi ini</p>
            </div>
          )}

          {/* Totals */}
          <div className="bg-gray-50 rounded-xl p-4 space-y-2 text-sm">
            {sale.discount_total > 0 && (
              <div className="flex justify-between text-gray-500">
                <span>Diskon</span>
                <span className="text-red-500">-{formatIDR(sale.discount_total)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-gray-900 text-base pt-1 border-t border-gray-200">
              <span>Total</span>
              <span>{formatIDR(sale.total)}</span>
            </div>
            {sale.paid_total > 0 && (
              <div className="flex justify-between text-gray-500">
                <span>Dibayar</span>
                <span>{formatIDR(sale.paid_total)}</span>
              </div>
            )}
          </div>

          {/* Void info */}
          {sale.status === "voided" && sale.void_reason && (
            <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-100 rounded-xl text-xs text-red-700">
              <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              Alasan void: {sale.void_reason}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 pt-4 border-t border-gray-100 flex-shrink-0">
          <Button variant="outline" className="w-full" onClick={onClose}>Tutup</Button>
        </div>
      </div>
    </div>
  );
}

const CT = ({ active, payload, label }: {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string }>;
  label?: string;
}) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-gray-900 text-white rounded-xl p-3 shadow-xl border border-gray-700 text-xs">
      <p className="font-semibold mb-2 text-gray-300">{label}</p>
      {payload.map((e, i) => (
        <div key={i} className="flex items-center gap-2 mb-1">
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: e.color }} />
          <span className="text-gray-400">{e.name}:</span>
          <span className="font-medium">{formatIDR(e.value)}</span>
        </div>
      ))}
    </div>
  );
};

export default function DashboardPage() {
  const [period, setPeriod] = useState<"7d" | "30d" | "90d">("7d");
  const [kpi, setKpi] = useState<DashboardKPI | null>(null);
  const [trend, setTrend] = useState<SalesTrendRow[]>([]);
  const [lowStock, setLowStock] = useState<InventoryRow[]>([]);
  const [recentSales, setRecentSales] = useState<SaleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSale, setSelectedSale] = useState<SaleRow | null>(null);

  async function loadData() {
    setLoading(true);
    try {
      const [kpiData, trendData, invData, salesData] = await Promise.all([
        fetchDashboardKPI(),
        fetchSalesTrend(7),
        fetchInventory(),
        fetchSales({ page_size: 5 }),
      ]);
      setKpi(kpiData);
      setTrend(trendData);
      setLowStock(invData.filter(r => getStockStatus(Number(r.on_hand), r.min_stock) !== "ok").slice(0, 5));
      setRecentSales(salesData.data);
    } catch (err) {
      console.error("Dashboard load error:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadData(); }, []);

  const cfData = trend.map(t => ({
    date: t.date, income: t.cash,
    expense: (kpi?.expenses ?? 0) / Math.max(trend.length, 1),
  }));

  return (
    <>
    <AppLayout
      title="Dashboard"
      subtitle="Ringkasan operasional toko hari ini"
      headerActions={
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => kpi && exportDashboardCSV(kpi)} disabled={!kpi}>
            <Download className="w-4 h-4" /> Export
          </Button>
          <Button variant="outline" size="sm" onClick={loadData}>
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      }
    >
      <div className="space-y-6 animate-fade-in">
        {/* Period */}
        <div className="flex items-center gap-2 bg-white rounded-xl p-1 w-fit shadow-sm border border-gray-100">
          {(["7d", "30d", "90d"] as const).map((p) => (
            <button key={p} onClick={() => setPeriod(p)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${period === p ? "bg-green-600 text-white shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
              {p === "7d" ? "7 Hari" : p === "30d" ? "30 Hari" : "90 Hari"}
            </button>
          ))}
        </div>

        {/* KPI row 1 */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard title="Penjualan Neto" value={kpi?.salesNet ?? 0} isCurrency icon={<TrendingUp />} variant="default" loading={loading} />
          <StatCard title="Uang Masuk" value={kpi?.cashIn ?? 0} isCurrency icon={<Wallet />} variant="info" loading={loading} />
          <StatCard title="Bon Baru" value={kpi?.newCredit ?? 0} isCurrency icon={<Star />} variant="warning" loading={loading} description="Bukan uang masuk" />
          <StatCard title="Transaksi" value={kpi?.transactions ?? 0} icon={<ShoppingCart />} variant="purple" loading={loading} />
        </div>

        {/* KPI row 2 */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard title="Laba Kotor" value={kpi?.grossProfit ?? 0} isCurrency icon={<TrendingUp />} variant="success" loading={loading} />
          <StatCard title="Pengeluaran" value={kpi?.expenses ?? 0} isCurrency icon={<Wallet />} variant="danger" loading={loading} />
          <StatCard title="Cicilan Bon" value={kpi?.creditPayments ?? 0} isCurrency icon={<Star />} variant="info" loading={loading} />
          <StatCard title="Stok Rendah" value={kpi?.lowStockCount ?? 0} icon={<AlertTriangle />} variant="warning" loading={loading} description="butuh restok" />
        </div>

        {/* Charts row 1 */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <Card className="xl:col-span-2 p-0 overflow-hidden">
            <div className="p-5 pb-0">
              <CardTitle>Tren Penjualan</CardTitle>
              <p className="text-xs text-gray-400 mt-0.5">Tunai vs Bon — 7 hari terakhir</p>
            </div>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={trend} margin={{ top: 10, right: 20, left: 10, bottom: 10 }}>
                <defs>
                  <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} /><stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="crd" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f97316" stopOpacity={0.3} /><stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} tickFormatter={fmtShort} />
                <Tooltip content={<CT />} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: "12px", paddingTop: "10px" }} />
                <Area type="monotone" dataKey="cash" name="Penjualan Tunai" stroke="#22c55e" strokeWidth={2} fill="url(#cg)" />
                <Area type="monotone" dataKey="credit" name="Bon Baru" stroke="#f97316" strokeWidth={2} fill="url(#crd)" />
              </AreaChart>
            </ResponsiveContainer>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Metode Pembayaran</CardTitle>
              <p className="text-xs text-gray-400">Bulan ini</p>
            </CardHeader>
            <CardContent>
              <div className="flex justify-center mb-3">
                <PieChart width={160} height={160}>
                  <Pie data={[{ name:"Tunai",value:65 },{ name:"QRIS",value:25 },{ name:"Transfer",value:10 }]}
                    cx="50%" cy="50%" innerRadius={45} outerRadius={72} paddingAngle={3} dataKey="value">
                    {["#22c55e","#0ea5e9","#f97316"].map((c,i) => <Cell key={i} fill={c} stroke="transparent" />)}
                  </Pie>
                </PieChart>
              </div>
              <div className="space-y-2.5">
                {[{label:"Tunai",pct:65,color:"bg-green-500"},{label:"QRIS",pct:25,color:"bg-blue-500"},{label:"Transfer",pct:10,color:"bg-orange-500"}].map(item => (
                  <div key={item.label} className="flex items-center gap-2 text-sm">
                    <div className={`w-2.5 h-2.5 rounded-sm ${item.color}`} />
                    <span className="text-gray-600 flex-1">{item.label}</span>
                    <span className="font-semibold text-gray-800">{item.pct}%</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Cash flow */}
        <Card className="p-0 overflow-hidden">
          <div className="p-5 pb-0">
            <CardTitle>Arus Kas Operasional</CardTitle>
            <p className="text-xs text-gray-400 mt-0.5">Pemasukan vs Pengeluaran — 7 hari</p>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={cfData} margin={{ top:15,right:20,left:10,bottom:10 }} barSize={18}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize:11,fill:"#9ca3af" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize:11,fill:"#9ca3af" }} axisLine={false} tickLine={false} tickFormatter={fmtShort} />
              <Tooltip content={<CT />} />
              <Legend iconType="circle" wrapperStyle={{ fontSize:"12px",paddingTop:"10px" }} />
              <Bar dataKey="income" name="Pemasukan" fill="#22c55e" radius={[4,4,0,0]} />
              <Bar dataKey="expense" name="Pengeluaran" fill="#f87171" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Bottom row */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <Card className="xl:col-span-2">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Transaksi Terbaru</CardTitle>
                <Link href="/transactions">
                  <Button variant="ghost" size="sm">Lihat semua <ArrowRight className="w-4 h-4" /></Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-3">{[1,2,3].map(i => (
                  <div key={i} className="flex gap-4 animate-pulse">
                    <div className="w-10 h-10 bg-gray-200 rounded-xl" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 bg-gray-200 rounded w-1/2" />
                      <div className="h-3 bg-gray-100 rounded w-1/3" />
                    </div>
                  </div>
                ))}</div>
              ) : recentSales.length === 0 ? (
                <div className="text-center py-8 text-gray-400">
                  <ShoppingCart className="w-10 h-10 mx-auto mb-2 opacity-20" />
                  <p className="text-sm">Belum ada transaksi hari ini</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-50">
                  {recentSales.map((sale) => (
                    <div key={sale.id} className="flex items-center gap-4 py-3 hover:bg-gray-50 rounded-xl px-2 -mx-2 transition-colors cursor-pointer" onClick={() => setSelectedSale(sale)}>
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                        sale.status === "voided" ? "bg-red-100" : sale.price_type === "credit" ? "bg-orange-100" : "bg-green-100"}`}>
                        <ShoppingCart className={`w-5 h-5 ${sale.status === "voided" ? "text-red-500" : sale.price_type === "credit" ? "text-orange-500" : "text-green-500"}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-800">{sale.number}</p>
                        <p className="text-xs text-gray-500">{sale.customer_name || "Pelanggan Umum"} · {sale.sale_items?.length ?? 0} item</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-gray-900">{formatIDR(sale.total)}</p>
                        <p className="text-xs text-gray-400">{formatRelativeTime(sale.created_at)}</p>
                      </div>
                      <Badge variant={sale.status === "voided" ? "danger" : sale.price_type === "credit" ? "warning" : "success"} dot>
                        {sale.status === "voided" ? "Void" : sale.price_type === "credit" ? "Bon" : "Tunai"}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>⚠️ Stok Rendah/Habis</CardTitle>
                <Link href="/inventory"><Button variant="ghost" size="sm"><ArrowRight className="w-4 h-4" /></Button></Link>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-2">{[1,2].map(i => <div key={i} className="h-10 bg-gray-100 rounded animate-pulse" />)}</div>
              ) : lowStock.length === 0 ? (
                <div className="text-center py-6 text-gray-400"><p className="text-sm">Semua stok normal 👍</p></div>
              ) : (
                <div className="space-y-2">
                  {lowStock.map((p) => {
                    const s = getStockStatus(Number(p.on_hand), p.min_stock);
                    return (
                      <div key={p.id} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                        <div>
                          <p className="text-sm font-medium text-gray-800 truncate max-w-[140px]">{p.name}</p>
                          <p className="text-xs text-gray-400">Min: {p.min_stock} {p.base_unit_symbol}</p>
                        </div>
                        <Badge variant={s === "empty" ? "danger" : "warning"} dot>
                          {s === "empty" ? "Habis" : `${Number(p.on_hand).toLocaleString("id-ID")} ${p.base_unit_symbol}`}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              )}
              <Link href="/purchases">
                <Button variant="outline" size="sm" className="w-full mt-3">
                  <Plus className="w-4 h-4" /> Buat PO
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>

      {/* Sale Detail Modal */}
      {selectedSale && (
        <SaleDetailModal
          sale={selectedSale}
          onClose={() => setSelectedSale(null)}
        />
      )}
    </>
  );
}
