"use client";

import React, { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import {
  mockSalesTrends, mockDashboardKPI, mockTopProducts,
  mockCashFlow, mockSales, mockExpenses, mockProducts,
} from "@/data/mockData";
import { formatIDR } from "@/lib/utils";
import {
  Download, FileText, BarChart2, TrendingUp, Wallet, Star,
  ShoppingBag, Package, ArrowRight, Info, CheckCircle,
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";

type ReportType = "sales" | "inventory" | "profit" | "purchases" | "recap" | "credit";

function formatIDRShort(value: number): string {
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}jt`;
  if (value >= 1000) return `${(value / 1000).toFixed(0)}rb`;
  return value.toString();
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

// ─── Fungsi Export CSV ─────────────────────────────────────────
function exportCSV(filename: string, rows: string[][], headers: string[]) {
  const lines = [headers.join(","), ...rows.map(r => r.join(","))];
  const csv = "\uFEFF" + lines.join("\n"); // BOM untuk Excel
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename}_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function exportSalesCSV() {
  const headers = ["No. Transaksi", "Tanggal", "Pelanggan", "Kasir", "Jenis", "Total", "Status"];
  const rows = mockSales.map(s => [
    s.number,
    new Date(s.createdAt).toLocaleDateString("id-ID"),
    s.customerName || "Pelanggan Umum",
    s.cashierName,
    s.priceType === "credit" ? "Bon" : "Tunai",
    s.total.toString(),
    s.status === "completed" ? "Selesai" : "Void",
  ]);
  exportCSV("laporan_penjualan", rows, headers);
}

function exportInventoryCSV() {
  const headers = ["SKU", "Nama Produk", "Kategori", "Stok", "Satuan", "Harga Modal", "Nilai Stok", "Status"];
  const rows = mockProducts.map(p => [
    p.sku,
    p.name,
    p.categoryName,
    p.currentStock.toString(),
    p.baseUnitSymbol,
    p.avgCost.toString(),
    p.stockValue.toString(),
    p.isSubsidized ? "Subsidi" : p.isActive ? "Aktif" : "Nonaktif",
  ]);
  exportCSV("laporan_stok", rows, headers);
}

function exportExpensesCSV() {
  const headers = ["Tanggal", "Kategori", "Deskripsi", "Nominal", "Metode", "Status"];
  const rows = mockExpenses.map(e => [
    e.date,
    e.categoryName,
    e.description,
    e.amount.toString(),
    e.method,
    e.status === "active" ? "Aktif" : "Dibatalkan",
  ]);
  exportCSV("laporan_pengeluaran", rows, headers);
}

export default function ReportsPage() {
  const [activeReport, setActiveReport] = useState<ReportType>("recap");
  const [period, setPeriod] = useState("bulan-ini");
  const [exportDone, setExportDone] = useState("");

  function handleExport(type: "sales" | "inventory" | "expenses") {
    if (type === "sales") exportSalesCSV();
    else if (type === "inventory") exportInventoryCSV();
    else exportExpensesCSV();
    setExportDone(type);
    setTimeout(() => setExportDone(""), 2500);
  }

  const reports = [
    { key: "recap" as ReportType, label: "Rekap Penjualan & Pemasukan", icon: <BarChart2 className="w-5 h-5" />, color: "text-green-600", bg: "bg-green-50" },
    { key: "sales" as ReportType, label: "Laporan Penjualan", icon: <ShoppingBag className="w-5 h-5" />, color: "text-blue-600", bg: "bg-blue-50" },
    { key: "inventory" as ReportType, label: "Laporan Stok", icon: <Package className="w-5 h-5" />, color: "text-purple-600", bg: "bg-purple-50" },
    { key: "profit" as ReportType, label: "Laba Kotor", icon: <TrendingUp className="w-5 h-5" />, color: "text-emerald-600", bg: "bg-emerald-50" },
    { key: "purchases" as ReportType, label: "Pembelian & Pengeluaran", icon: <Wallet className="w-5 h-5" />, color: "text-orange-600", bg: "bg-orange-50" },
    { key: "credit" as ReportType, label: "Bon & Piutang", icon: <Star className="w-5 h-5" />, color: "text-amber-600", bg: "bg-amber-50" },
  ];

  const recapData = {
    penjualanBruto: 14000000,
    diskon: 0,
    returPenjualan: 0,
    penjualanNeto: 14000000,
    penjualanTunai: 10000000,
    bonBaru: 4000000,
    uangMasukLangsung: 10000000,
    pembayaranBon: 3000000,
    uangMasukTotal: 13000000,
    refundTunai: 0,
    pengeluaran: 2000000,
    pembelianDibayar: 6000000,
    arusKasNeto: 11000000,
    arusKasSetelahBeli: 5000000,
    hpp: 8500000,
    labaKotor: 5500000,
    saldoBon: 4620000,
    markupBon: 400000,
  };

  return (
    <AppLayout
      title="Laporan"
      subtitle="Laporan keuangan dan operasional toko"
      headerActions={
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExport("sales")}
          >
            {exportDone === "sales"
              ? <><CheckCircle className="w-4 h-4 text-green-500" /> Tersimpan!</>
              : <><Download className="w-4 h-4" /> Export CSV</>
            }
          </Button>
        </div>
      }
    >
      <div className="flex flex-col lg:flex-row gap-5">

        {/* Nav */}
        <div className="lg:w-64 flex-shrink-0 space-y-3">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-card p-3 space-y-1">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider px-3 pb-2">Jenis Laporan</p>
            {reports.map(r => (
              <button
                key={r.key}
                onClick={() => setActiveReport(r.key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all text-left ${
                  activeReport === r.key ? "bg-green-50 text-green-700" : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                <div className={`${activeReport === r.key ? r.bg : "bg-gray-100"} ${activeReport === r.key ? r.color : "text-gray-400"} p-1.5 rounded-lg`}>
                  {r.icon}
                </div>
                <span className="flex-1 leading-tight">{r.label}</span>
                {activeReport === r.key && <ArrowRight className="w-4 h-4" />}
              </button>
            ))}
          </div>

          {/* Filter periode */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-card p-4">
            <p className="text-sm font-semibold text-gray-700 mb-3">Periode</p>
            <div className="space-y-2">
              {[
                { key: "hari-ini", label: "Hari ini" },
                { key: "7-hari", label: "7 hari terakhir" },
                { key: "bulan-ini", label: "Bulan ini" },
                { key: "bulan-lalu", label: "Bulan lalu" },
                { key: "musim-aktif", label: "Musim aktif" },
              ].map(p => (
                <label key={p.key} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="period"
                    checked={period === p.key}
                    onChange={() => setPeriod(p.key)}
                    className="accent-green-600"
                  />
                  <span className="text-sm text-gray-600">{p.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Export buttons */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-card p-4 space-y-2">
            <p className="text-sm font-semibold text-gray-700 mb-3">Export Data</p>
            {[
              { key: "sales" as const, label: "Penjualan (CSV)" },
              { key: "inventory" as const, label: "Stok (CSV)" },
              { key: "expenses" as const, label: "Pengeluaran (CSV)" },
            ].map(e => (
              <button
                key={e.key}
                onClick={() => handleExport(e.key)}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm transition-all border ${
                  exportDone === e.key
                    ? "border-green-200 bg-green-50 text-green-700"
                    : "border-gray-100 text-gray-600 hover:bg-gray-50 hover:border-gray-200"
                }`}
              >
                {exportDone === e.key
                  ? <CheckCircle className="w-4 h-4" />
                  : <Download className="w-4 h-4" />
                }
                {e.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 space-y-5">

          {/* ── REKAP ── */}
          {activeReport === "recap" && (
            <>
              <div className="flex items-start gap-3 p-4 bg-blue-50 rounded-2xl border border-blue-100 text-sm text-blue-700">
                <Info className="w-5 h-5 flex-shrink-0 mt-0.5" />
                <p>
                  <strong>Basis perhitungan:</strong> Transaksi <em>completed</em> (void dikecualikan, retur dikurangkan pada tanggal retur).
                  Hari = hari kalender WIB. HPP = average cost snapshot. Bon baru ≠ uang masuk.
                </p>
              </div>

              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>Rekap Penjualan & Pemasukan — November 2026</CardTitle>
                    <div className="flex gap-2">
                      <Badge variant="success" dot>Contoh Ilustrasi (PRD A.3)</Badge>
                      <Button variant="outline" size="sm" onClick={() => handleExport("sales")}>
                        <Download className="w-4 h-4" /> CSV
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide py-2 mt-2">PENJUALAN</div>
                    {[
                      { label: "Penjualan Bruto", value: recapData.penjualanBruto, indent: 0 },
                      { label: "— Diskon", value: -recapData.diskon, indent: 1, color: "text-red-500" },
                      { label: "— Retur Penjualan", value: -recapData.returPenjualan, indent: 1, color: "text-red-500" },
                      { label: "Penjualan Neto", value: recapData.penjualanNeto, indent: 0, bold: true, separator: true },
                      { label: "  · Penjualan Tunai Langsung", value: recapData.penjualanTunai, indent: 2, small: true },
                      { label: "  · Bon Baru (bukan uang masuk)", value: recapData.bonBaru, indent: 2, small: true, color: "text-orange-600" },
                    ].map((row, i) => (
                      <div key={i} className={`flex items-center justify-between py-2 ${row.separator ? "border-t border-gray-100 mt-1" : ""} ${row.indent === 1 ? "pl-4" : row.indent === 2 ? "pl-6" : ""}`}>
                        <span className={`text-sm ${row.bold ? "font-bold text-gray-900" : "text-gray-600"} ${row.small ? "text-xs" : ""}`}>{row.label}</span>
                        <span className={`text-sm font-semibold ${row.color || (row.bold ? "text-gray-900" : "text-gray-700")} ${row.small ? "text-xs" : ""}`}>
                          {row.value < 0 ? `-${formatIDR(Math.abs(row.value))}` : formatIDR(row.value)}
                        </span>
                      </div>
                    ))}

                    <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide py-2 mt-4">UANG MASUK</div>
                    {[
                      { label: "Uang Masuk — Penjualan Langsung", value: recapData.uangMasukLangsung },
                      { label: "Uang Masuk — Pembayaran Bon", value: recapData.pembayaranBon, color: "text-blue-600" },
                      { label: "Uang Masuk Total", value: recapData.uangMasukTotal, bold: true, separator: true },
                      { label: "— Refund Tunai", value: -recapData.refundTunai, color: "text-red-500" },
                      { label: "— Pengeluaran", value: -recapData.pengeluaran, color: "text-red-500" },
                      { label: "Arus Kas Neto Operasional", value: recapData.arusKasNeto, bold: true, separator: true },
                      { label: "— Pembelian Stok Dibayar", value: -recapData.pembelianDibayar, color: "text-red-500" },
                      { label: "Arus Kas Neto Setelah Pembelian", value: recapData.arusKasSetelahBeli, bold: true, separator: true, highlight: true },
                    ].map((row, i) => (
                      <div key={i} className={`flex items-center justify-between py-2 ${row.separator ? "border-t border-gray-100 mt-1" : ""} ${(row as {highlight?: boolean}).highlight ? "bg-green-50 rounded-xl px-3 -mx-3" : ""}`}>
                        <span className={`text-sm ${row.bold ? "font-bold text-gray-900" : "text-gray-600"}`}>{row.label}</span>
                        <span className={`text-sm font-semibold ${row.color || (row.bold ? ((row as {highlight?: boolean}).highlight ? "text-green-600" : "text-gray-900") : "text-gray-700")}`}>
                          {row.value < 0 ? `-${formatIDR(Math.abs(row.value))}` : formatIDR(row.value)}
                        </span>
                      </div>
                    ))}

                    <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide py-2 mt-4">LABA</div>
                    {[
                      { label: "HPP (avg cost snapshot)", value: recapData.hpp },
                      { label: "Laba Kotor", value: recapData.labaKotor, bold: true, separator: true, color: "text-green-600" },
                      { label: "Saldo Bon (posisi akhir)", value: recapData.saldoBon, color: "text-orange-600" },
                      { label: "Markup Bon Total", value: recapData.markupBon, color: "text-orange-500" },
                    ].map((row, i) => (
                      <div key={i} className={`flex items-center justify-between py-2 ${row.separator ? "border-t border-gray-100 mt-1" : ""}`}>
                        <span className={`text-sm ${row.bold ? "font-bold text-gray-900" : "text-gray-600"}`}>{row.label}</span>
                        <span className={`text-sm font-semibold ${row.color || (row.bold ? "text-gray-900" : "text-gray-700")}`}>
                          {formatIDR(row.value)}
                        </span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Card className="p-0 overflow-hidden">
                  <div className="p-5 pb-0">
                    <CardTitle>Tren Penjualan 7 Hari</CardTitle>
                  </div>
                  <ResponsiveContainer width="100%" height={220}>
                    <AreaChart data={mockSalesTrends} margin={{ top: 15, right: 15, left: 5, bottom: 10 }}>
                      <defs>
                        <linearGradient id="sg1" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false} tickFormatter={formatIDRShort} />
                      <Tooltip content={<CT />} />
                      <Area type="monotone" dataKey="sales" name="Total Penjualan" stroke="#22c55e" strokeWidth={2} fill="url(#sg1)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </Card>

                <Card className="p-0 overflow-hidden">
                  <div className="p-5 pb-0">
                    <CardTitle>Pemasukan vs Pengeluaran</CardTitle>
                  </div>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={mockCashFlow} margin={{ top: 15, right: 15, left: 5, bottom: 10 }} barSize={14}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false} tickFormatter={formatIDRShort} />
                      <Tooltip content={<CT />} />
                      <Legend iconType="circle" wrapperStyle={{ fontSize: "11px" }} />
                      <Bar dataKey="income" name="Pemasukan" fill="#22c55e" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="expense" name="Pengeluaran" fill="#f87171" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </Card>
              </div>

              {/* Produk terlaris */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>Produk Terlaris</CardTitle>
                    <Button variant="outline" size="sm" onClick={() => handleExport("sales")}>
                      <Download className="w-4 h-4" /> Export
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {mockTopProducts.map((item, i) => (
                      <div key={i} className="flex items-center gap-4">
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-sm font-bold text-white flex-shrink-0 ${
                          i === 0 ? "bg-amber-500" : i === 1 ? "bg-gray-400" : i === 2 ? "bg-orange-400" : "bg-gray-200 text-gray-600"
                        }`}>
                          {i + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-800 truncate">{item.name}</p>
                          <div className="w-full h-2 bg-gray-100 rounded-full mt-1.5 overflow-hidden">
                            <div
                              className="h-full bg-green-400 rounded-full"
                              style={{ width: `${(item.revenue / mockTopProducts[0].revenue) * 100}%` }}
                            />
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="text-sm font-bold text-gray-800">{formatIDR(item.revenue)}</p>
                          <p className="text-xs text-gray-400">{item.sales} terjual</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </>
          )}

          {/* ── LAPORAN PENJUALAN ── */}
          {activeReport === "sales" && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Laporan Penjualan</CardTitle>
                  <Button size="sm" onClick={() => handleExport("sales")}>
                    {exportDone === "sales"
                      ? <><CheckCircle className="w-4 h-4" /> Tersimpan!</>
                      : <><Download className="w-4 h-4" /> Export CSV</>
                    }
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100">
                      {["No. Transaksi","Tanggal","Pelanggan","Kasir","Jenis","Total","Status"].map(h => (
                        <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {mockSales.map(s => (
                      <tr key={s.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 font-mono text-xs font-semibold">{s.number}</td>
                        <td className="px-4 py-3 text-xs text-gray-500">{new Date(s.createdAt).toLocaleDateString("id-ID")}</td>
                        <td className="px-4 py-3 text-sm">{s.customerName || "Umum"}</td>
                        <td className="px-4 py-3 text-sm text-gray-500">{s.cashierName}</td>
                        <td className="px-4 py-3">
                          <span className={`text-xs font-medium px-2 py-1 rounded-lg ${s.priceType === "credit" ? "bg-orange-100 text-orange-700" : "bg-green-100 text-green-700"}`}>
                            {s.priceType === "credit" ? "Bon" : "Tunai"}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-bold text-gray-900">{formatIDR(s.total)}</td>
                        <td className="px-4 py-3">
                          <span className={`text-xs font-medium px-2 py-1 rounded-lg ${s.status === "completed" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                            {s.status === "completed" ? "Selesai" : "Void"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-gray-50 border-t border-gray-100">
                      <td colSpan={5} className="px-4 py-3 text-sm font-semibold text-gray-600">Total</td>
                      <td className="px-4 py-3 font-black text-green-600 text-base">
                        {formatIDR(mockSales.filter(s => s.status === "completed").reduce((s, t) => s + t.total, 0))}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </CardContent>
            </Card>
          )}

          {/* ── LAPORAN STOK ── */}
          {activeReport === "inventory" && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Laporan Stok Produk</CardTitle>
                  <Button size="sm" onClick={() => handleExport("inventory")}>
                    {exportDone === "inventory"
                      ? <><CheckCircle className="w-4 h-4" /> Tersimpan!</>
                      : <><Download className="w-4 h-4" /> Export CSV</>
                    }
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100">
                      {["SKU","Nama Produk","Kategori","Stok","Harga Modal","Nilai Stok","Status"].map(h => (
                        <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {mockProducts.map(p => (
                      <tr key={p.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 font-mono text-xs">{p.sku}</td>
                        <td className="px-4 py-3 font-semibold text-sm">{p.name}</td>
                        <td className="px-4 py-3 text-sm text-gray-500">{p.categoryName}</td>
                        <td className="px-4 py-3 font-semibold">{p.currentStock} {p.baseUnitSymbol}</td>
                        <td className="px-4 py-3 text-gray-600">{formatIDR(p.avgCost)}</td>
                        <td className="px-4 py-3 font-bold">{formatIDR(p.stockValue)}</td>
                        <td className="px-4 py-3">
                          <span className={`text-xs font-medium px-2 py-1 rounded-lg ${
                            p.isSubsidized ? "bg-red-100 text-red-700" :
                            !p.isActive ? "bg-gray-100 text-gray-600" :
                            "bg-green-100 text-green-700"
                          }`}>
                            {p.isSubsidized ? "Subsidi" : !p.isActive ? "Nonaktif" : "Aktif"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-gray-50 border-t border-gray-100">
                      <td colSpan={5} className="px-4 py-3 text-sm font-semibold text-gray-600">Total Nilai Persediaan</td>
                      <td className="px-4 py-3 font-black text-green-600 text-base">
                        {formatIDR(mockProducts.filter(p => !p.isSubsidized).reduce((s, p) => s + p.stockValue, 0))}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </CardContent>
            </Card>
          )}

          {/* ── LAPORAN LAIN (placeholder) ── */}
          {["profit","purchases","credit"].includes(activeReport) && (
            <Card>
              <CardHeader>
                <CardTitle>{reports.find(r => r.key === activeReport)?.label}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-center py-16 text-gray-400">
                  <BarChart2 className="w-16 h-16 mx-auto mb-4 opacity-20" />
                  <p className="text-lg font-medium text-gray-500">
                    {reports.find(r => r.key === activeReport)?.label}
                  </p>
                  <p className="text-sm mt-2">Tersedia di Rilis 2 — butuh data bon & pembelian lebih lengkap</p>
                  <Badge variant="info" className="mt-3">R2 Feature</Badge>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
