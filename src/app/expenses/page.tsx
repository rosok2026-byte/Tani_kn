"use client";

import React, { useState, useEffect } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { formatIDR, formatDate, PAYMENT_METHOD_LABELS } from "@/lib/utils";
import type { Expense, ExpenseCategory } from "@/types";
import { createExpense, fetchExpenseCategories, fetchExpenses, voidExpense, type ExpenseRow, type ExpenseCategoryRow } from "@/lib/api";
import {
  Plus, Search, Wallet, TrendingDown, Eye, XCircle, Download,
  X, CheckCircle, Banknote, Smartphone, CreditCard, AlertCircle,
  Info, RotateCcw, Upload,
} from "lucide-react";

// ─── Modal Tambah Pengeluaran ──────────────────────────────────
interface ExpenseForm {
  category_id: string;
  amount: string;
  method: "tunai" | "transfer" | "qris" | "kartu";
  description: string;
  expense_date: string;
  receipt_url: string;
}

const EMPTY_FORM: ExpenseForm = {
  category_id: "",
  amount: "",
  method: "tunai",
  description: "",
  expense_date: new Date().toISOString().slice(0, 10),
  receipt_url: "",
};

function mapExpenseRow(row: ExpenseRow): Expense {
  return {
    id: row.id,
    categoryId: row.category_id,
    categoryName: row.category_name ?? "",
    amount: row.amount,
    method: row.method as Expense["method"],
    description: row.description,
    date: row.expense_date,
    status: row.status as Expense["status"],
    createdBy: row.created_by ?? "",
    createdAt: row.created_at,
  };
}

function mapExpenseCategory(row: ExpenseCategoryRow): ExpenseCategory {
  return { id: row.id, name: row.name, color: row.color ?? "#64748b", icon: row.icon ?? "" };
}

function AddExpenseModal({
  onClose,
  onSaved,
  categories,
}: {
  onClose: () => void;
  onSaved: (expense: Partial<Expense>) => Promise<void>;
  categories: ExpenseCategory[];
}) {
  const [form, setForm] = useState<ExpenseForm>(EMPTY_FORM);
  const [step, setStep] = useState<"form" | "confirm" | "success">("form");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  function set<K extends keyof ExpenseForm>(field: K, value: ExpenseForm[K]) {
    setForm(f => ({ ...f, [field]: value }));
    setErrors(e => { const n = { ...e }; delete n[field]; return n; });
  }

  const amountNum = parseFloat(form.amount) || 0;
  const selectedCat = categories.find(c => c.id === form.category_id);

  function validate() {
    const e: Record<string, string> = {};
    if (!form.category_id) e.category_id = "Pilih kategori pengeluaran";
    if (!form.amount || amountNum <= 0) e.amount = "Nominal harus lebih dari 0";
    if (!form.description.trim()) e.description = "Deskripsi wajib diisi";
    if (!form.expense_date) e.expense_date = "Tanggal wajib diisi";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSave() {
    if (!validate()) return;
    setSaving(true);
    setSaveError("");
    try {
      const { id } = await createExpense({
        category_id: form.category_id,
        amount: amountNum,
        method: form.method,
        description: form.description.trim(),
        expense_date: form.expense_date,
      });
      await onSaved({
        id,
        categoryId: form.category_id,
        categoryName: selectedCat?.name ?? "",
        amount: amountNum,
        method: form.method as Expense["method"],
        description: form.description.trim(),
        date: form.expense_date,
        status: "active",
      });
      setStep("success");
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Pengeluaran gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  // Quick amount presets
  const QUICK_AMOUNTS = [50000, 100000, 250000, 500000, 1000000, 2000000];

  if (step === "success") {
    return (
      <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8 text-center animate-slide-up">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-5">
            <CheckCircle className="w-10 h-10 text-green-500" />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">Pengeluaran Berhasil Dicatat!</h3>
          <p className="text-gray-500 text-sm mb-6">
            <span className="font-semibold text-gray-700">{form.description}</span> sudah masuk ke laporan pengeluaran.
          </p>
          <div className="bg-gray-50 rounded-2xl p-4 text-left space-y-2.5 text-sm mb-6">
            <div className="flex justify-between">
              <span className="text-gray-400">Kategori</span>
              <span className="font-medium">{selectedCat?.icon} {selectedCat?.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Nominal</span>
              <span className="font-bold text-red-600">{formatIDR(amountNum)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Metode</span>
              <span className="font-medium capitalize">{PAYMENT_METHOD_LABELS[form.method]}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Tanggal</span>
              <span className="font-medium">{formatDate(form.expense_date)}</span>
            </div>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={onClose}>Tutup</Button>
            <Button className="flex-1" onClick={() => {
              setForm(EMPTY_FORM);
              setStep("form");
            }}>
              <RotateCcw className="w-4 h-4" /> Tambah Lagi
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg flex flex-col max-h-[92vh] animate-slide-up overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-red-100 rounded-xl flex items-center justify-center">
              <TrendingDown className="w-5 h-5 text-red-500" />
            </div>
            <div>
              <h2 className="font-bold text-gray-900 text-base">Tambah Pengeluaran</h2>
              <p className="text-xs text-gray-400">
                {step === "form" ? "Isi detail pengeluaran" : "Konfirmasi sebelum simpan"}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-xl transition-colors">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        {/* Step indicator */}
        <div className="px-6 py-3 border-b border-gray-50 flex-shrink-0">
          <div className="flex items-center gap-2">
            {(["form", "confirm"] as const).map((s, i) => (
              <React.Fragment key={s}>
                <div className={`flex items-center gap-1.5 text-xs font-semibold ${
                  step === s ? "text-red-600" : step === "confirm" && s === "form" ? "text-gray-400" : "text-gray-300"
                }`}>
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                    step === s ? "bg-red-500 text-white" :
                    step === "confirm" && s === "form" ? "bg-green-100 text-green-600" :
                    "bg-gray-100 text-gray-300"
                  }`}>
                    {step === "confirm" && s === "form"
                      ? <CheckCircle className="w-3.5 h-3.5" />
                      : i + 1}
                  </div>
                  <span className="hidden sm:inline">
                    {s === "form" ? "Detail" : "Konfirmasi"}
                  </span>
                </div>
                {i < 1 && <div className="flex-1 h-px bg-gray-100" />}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto min-h-0">

          {/* ── FORM ── */}
          {step === "form" && (
            <div className="p-6 space-y-5">

              {/* Kategori */}
              <div>
                <label className="text-sm font-semibold text-gray-700 block mb-2">
                  Kategori <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {categories.map(cat => (
                    <button
                      key={cat.id}
                      onClick={() => set("category_id", cat.id)}
                      className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all ${
                        form.category_id === cat.id
                          ? "border-red-400 bg-red-50"
                          : "border-gray-100 hover:border-gray-200 hover:bg-gray-50"
                      }`}
                    >
                      <span className="text-2xl">{cat.icon}</span>
                      <span className={`text-xs font-medium leading-tight text-center ${
                        form.category_id === cat.id ? "text-red-700" : "text-gray-500"
                      }`}>
                        {cat.name}
                      </span>
                    </button>
                  ))}
                </div>
                {errors.category_id && (
                  <p className="mt-2 text-xs text-red-500 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> {errors.category_id}
                  </p>
                )}
              </div>

              {/* Nominal */}
              <div>
                <label className="text-sm font-semibold text-gray-700 block mb-2">
                  Nominal <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-medium">Rp</span>
                  <input
                    type="number"
                    min="0"
                    value={form.amount}
                    onChange={e => set("amount", e.target.value)}
                    placeholder="0"
                    className={`w-full h-12 rounded-xl border pl-10 pr-4 text-xl font-bold text-right focus:outline-none focus:ring-2 transition-colors ${
                      errors.amount ? "border-red-300 focus:ring-red-400" : "border-gray-200 focus:ring-red-400"
                    }`}
                  />
                </div>
                {errors.amount && (
                  <p className="mt-1 text-xs text-red-500 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> {errors.amount}
                  </p>
                )}
                {/* Quick presets */}
                <div className="flex flex-wrap gap-2 mt-2">
                  {QUICK_AMOUNTS.map(v => (
                    <button
                      key={v}
                      onClick={() => set("amount", String(v))}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                        parseFloat(form.amount) === v
                          ? "bg-red-500 text-white"
                          : "bg-gray-100 hover:bg-gray-200 text-gray-600"
                      }`}
                    >
                      {v >= 1000000 ? `${v/1000000}jt` : `${v/1000}rb`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Deskripsi */}
              <div>
                <label className="text-sm font-semibold text-gray-700 block mb-2">
                  Deskripsi <span className="text-red-500">*</span>
                </label>
                <input
                  value={form.description}
                  onChange={e => set("description", e.target.value)}
                  placeholder="cth. Tagihan PLN Desember 2026"
                  className={`w-full h-10 rounded-xl border px-3 text-sm focus:outline-none focus:ring-2 transition-colors ${
                    errors.description ? "border-red-300 focus:ring-red-400" : "border-gray-200 focus:ring-red-400"
                  }`}
                />
                {errors.description && (
                  <p className="mt-1 text-xs text-red-500 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> {errors.description}
                  </p>
                )}
              </div>

              {/* Metode + Tanggal */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-semibold text-gray-700 block mb-2">Metode Pembayaran</label>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      { key: "tunai", label: "Tunai", icon: <Banknote className="w-4 h-4" /> },
                      { key: "transfer", label: "Transfer", icon: <CreditCard className="w-4 h-4" /> },
                      { key: "qris", label: "QRIS", icon: <Smartphone className="w-4 h-4" /> },
                      { key: "kartu", label: "Kartu", icon: <CreditCard className="w-4 h-4" /> },
                    ] as const).map(m => (
                      <button
                        key={m.key}
                        onClick={() => set("method", m.key)}
                        className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border-2 text-xs font-semibold transition-all ${
                          form.method === m.key
                            ? "border-red-400 bg-red-50 text-red-700"
                            : "border-gray-100 text-gray-500 hover:border-gray-200"
                        }`}
                      >
                        {m.icon} {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-sm font-semibold text-gray-700 block mb-2">
                    Tanggal <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={form.expense_date}
                    onChange={e => set("expense_date", e.target.value)}
                    className={`w-full h-10 rounded-xl border px-3 text-sm focus:outline-none focus:ring-2 transition-colors ${
                      errors.expense_date ? "border-red-300 focus:ring-red-400" : "border-gray-200 focus:ring-red-400"
                    }`}
                  />
                  {errors.expense_date && (
                    <p className="mt-1 text-xs text-red-500">{errors.expense_date}</p>
                  )}
                </div>
              </div>

              {/* Bukti (opsional) */}
              <div>
                <label className="text-sm font-semibold text-gray-700 block mb-2">
                  Bukti / Struk <span className="text-gray-400 font-normal">(opsional)</span>
                </label>
                <div className="border-2 border-dashed border-gray-200 hover:border-red-300 rounded-xl p-4 text-center cursor-pointer transition-colors hover:bg-red-50/30 group">
                  <Upload className="w-6 h-6 text-gray-300 group-hover:text-red-400 mx-auto mb-2 transition-colors" />
                  <p className="text-xs text-gray-400 group-hover:text-red-500">Klik atau drag foto struk di sini</p>
                  <p className="text-xs text-gray-300 mt-0.5">JPG, PNG, PDF — maks 5MB</p>
                </div>
              </div>

              <div className="flex items-start gap-2 p-3 bg-blue-50 border border-blue-100 rounded-xl text-xs text-blue-700">
                <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
                Pengeluaran yang sudah dicatat tidak dapat dihapus. Koreksi dilakukan lewat void yang membuat entri pembalik.
              </div>
            </div>
          )}

          {/* ── KONFIRMASI ── */}
          {step === "confirm" && (
            <div className="p-6 space-y-4">
              {/* Ringkasan */}
              <div className="bg-red-50 border border-red-100 rounded-2xl p-5">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-14 h-14 bg-white rounded-xl flex items-center justify-center text-3xl shadow-sm">
                    {selectedCat?.icon}
                  </div>
                  <div>
                    <p className="font-bold text-gray-900 text-lg">{formatIDR(amountNum)}</p>
                    <p className="text-sm text-gray-500">{selectedCat?.name}</p>
                  </div>
                </div>

                <div className="space-y-2.5 text-sm">
                  {[
                    { label: "Deskripsi", value: form.description },
                    { label: "Metode", value: PAYMENT_METHOD_LABELS[form.method] },
                    { label: "Tanggal", value: formatDate(form.expense_date) },
                    { label: "Dicatat oleh", value: "Pak Budi Santoso" },
                  ].map((row, i) => (
                    <div key={i} className={`flex justify-between py-2 ${i > 0 ? "border-t border-red-100" : ""}`}>
                      <span className="text-gray-500">{row.label}</span>
                      <span className="font-semibold text-gray-800">{row.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-100 rounded-xl text-xs text-amber-700">
                <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
                Pastikan nominal dan kategori sudah benar. Pengeluaran akan masuk laporan arus kas bulan{" "}
                {new Date(form.expense_date).toLocaleDateString("id-ID", { month: "long", year: "numeric" })}.
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 pt-4 border-t border-gray-100 flex gap-3 flex-shrink-0">
          {step === "form" && (
            <>
              <Button variant="outline" className="flex-1" onClick={onClose}>Batal</Button>
              <Button
                className="flex-1 bg-red-500 hover:bg-red-600"
                onClick={() => { if (validate()) setStep("confirm"); }}
              >
                Lanjut → Konfirmasi
              </Button>
            </>
          )}
          {step === "confirm" && (
            <>
              {saveError && <p role="alert" className="text-sm text-red-600">{saveError}</p>}
              <Button variant="outline" className="flex-1" onClick={() => setStep("form")} disabled={saving}>
                ← Kembali
              </Button>
              <Button
                className="flex-1 bg-red-500 hover:bg-red-600"
                loading={saving}
                onClick={handleSave}
              >
                <CheckCircle className="w-4 h-4" /> Simpan Pengeluaran
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────
export default function ExpensesPage() {
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  async function reloadExpenses() {
    const [expenseResult, categoryRows] = await Promise.all([
      fetchExpenses({ page: 1 }), fetchExpenseCategories(),
    ]);
    setExpenses(expenseResult.data.map(mapExpenseRow));
    setCategories(categoryRows.map(mapExpenseCategory));
  }

  useEffect(() => {
    let active = true;
    Promise.all([fetchExpenses({ page: 1 }), fetchExpenseCategories()])
      .then(([expenseResult, categoryRows]) => {
        if (!active) return;
        setExpenses(expenseResult.data.map(mapExpenseRow));
        setCategories(categoryRows.map(mapExpenseCategory));
      })
      .catch((error: unknown) => {
        if (active) setPageError(error instanceof Error ? error.message : "Gagal memuat pengeluaran.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const totalExpenses = expenses
    .filter(e => e.status === "active")
    .reduce((s, e) => s + e.amount, 0);

  const byCategory = categories.map(cat => ({
    name: cat.name,
    icon: cat.icon,
    total: expenses.filter(e => e.categoryId === cat.id && e.status === "active").reduce((s, e) => s + e.amount, 0),
    color: cat.color,
  })).filter(c => c.total > 0).sort((a, b) => b.total - a.total);

  const filtered = expenses.filter(e => {
    const matchSearch =
      e.description.toLowerCase().includes(search.toLowerCase()) ||
      e.categoryName.toLowerCase().includes(search.toLowerCase());
    const matchCat = catFilter === "all" || e.categoryId === catFilter;
    return matchSearch && matchCat;
  });

  async function handleSaved() {
    await reloadExpenses();
  }

  async function handleVoid(id: string) {
    try {
      await voidExpense(id, "Dibatalkan dari halaman Pengeluaran");
      setExpenses(prev => prev.map(e => e.id === id ? { ...e, status: "voided" } : e));
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Pengeluaran gagal dibatalkan.");
    }
  }

  return (
    <AppLayout
      title="Pengeluaran"
      subtitle={`Total bulan ini: ${formatIDR(totalExpenses)}`}
      headerActions={
        <div className="flex gap-2">
          <Button variant="outline" size="sm">
            <Download className="w-4 h-4" /> Export
          </Button>
          <Button size="sm" onClick={() => setShowForm(true)}>
            <Plus className="w-4 h-4" /> Tambah Pengeluaran
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {loading && <p role="status" className="text-sm text-gray-500">Memuat pengeluaran...</p>}
        {pageError && <p role="alert" className="text-sm text-red-600">{pageError}</p>}

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Total card */}
          <div className="bg-gradient-to-br from-red-500 to-rose-600 rounded-2xl p-6 text-white">
            <TrendingDown className="w-8 h-8 opacity-70 mb-3" />
            <p className="text-3xl font-bold">{formatIDR(totalExpenses)}</p>
            <p className="text-red-100 mt-1">Total Pengeluaran Bulan Ini</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="bg-white/10 rounded-xl p-3">
                <p className="text-sm font-bold">{expenses.filter(e => e.status === "active").length}</p>
                <p className="text-xs text-red-100">Transaksi</p>
              </div>
              <div className="bg-white/10 rounded-xl p-3">
                <p className="text-sm font-bold">{byCategory.length}</p>
                <p className="text-xs text-red-100">Kategori</p>
              </div>
            </div>
          </div>

          {/* Per kategori */}
          <Card>
            <CardHeader><CardTitle>Per Kategori</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-3">
                {byCategory.length === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-4">Belum ada data</p>
                ) : byCategory.map(cat => (
                  <div key={cat.name} className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center text-lg bg-gray-50 flex-shrink-0">
                      {cat.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium text-gray-700">{cat.name}</span>
                        <span className="text-sm font-bold text-gray-900 ml-2 flex-shrink-0">{formatIDR(cat.total)}</span>
                      </div>
                      <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${(cat.total / totalExpenses) * 100}%`, backgroundColor: cat.color }}
                        />
                      </div>
                    </div>
                    <span className="text-xs text-gray-400 w-9 text-right flex-shrink-0">
                      {((cat.total / totalExpenses) * 100).toFixed(0)}%
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Cari deskripsi atau kategori..."
            prefix={<Search className="w-4 h-4" />}
            wrapperClassName="flex-1"
          />
          <select
            value={catFilter}
            onChange={e => setCatFilter(e.target.value)}
            className="h-10 rounded-xl border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 bg-white"
          >
            <option value="all">Semua Kategori</option>
            {categories.map(c => (
              <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
            ))}
          </select>
        </div>

        {/* Tabel */}
        <Card className="p-0 overflow-hidden">
          {filtered.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <Wallet className="w-12 h-12 mx-auto mb-3 opacity-20" />
              <p className="font-medium">Belum ada pengeluaran</p>
              <Button size="sm" className="mt-4" onClick={() => setShowForm(true)}>
                <Plus className="w-4 h-4" /> Tambah Pengeluaran
              </Button>
            </div>
          ) : (
            <>
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Tanggal</th>
                    <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Kategori</th>
                    <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Deskripsi</th>
                    <th className="text-right px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Nominal</th>
                    <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Metode</th>
                    <th className="text-center px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Status</th>
                    <th className="px-5 py-3.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filtered.map(expense => {
                    const cat = categories.find(c => c.id === expense.categoryId);
                    return (
                      <tr
                        key={expense.id}
                        className={`hover:bg-gray-50 transition-colors group ${
                          expense.status === "voided" ? "opacity-50" : ""
                        }`}
                      >
                        <td className="px-5 py-4">
                          <p className="text-sm font-medium text-gray-700">{formatDate(expense.date)}</p>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <span className="text-base">{cat?.icon ?? expense.categoryId}</span>
                            <span className="text-sm text-gray-700">{expense.categoryName}</span>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <p className="text-sm text-gray-800">{expense.description}</p>
                          <p className="text-xs text-gray-400">{expense.createdBy}</p>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <p className={`font-bold ${expense.status === "voided" ? "text-gray-400 line-through" : "text-red-600"}`}>
                            {formatIDR(expense.amount)}
                          </p>
                        </td>
                        <td className="px-5 py-4">
                          <Badge variant="gray" size="sm">
                            {PAYMENT_METHOD_LABELS[expense.method]}
                          </Badge>
                        </td>
                        <td className="px-5 py-4 text-center">
                          <Badge
                            variant={expense.status === "active" ? "success" : "danger"}
                            dot
                          >
                            {expense.status === "active" ? "Aktif" : "Dibatalkan"}
                          </Badge>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button variant="ghost" size="icon-sm">
                              <Eye className="w-4 h-4" />
                            </Button>
                            {expense.status === "active" && (
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="text-red-400 hover:text-red-600 hover:bg-red-50"
                                title="Batalkan pengeluaran"
                                onClick={() => {
                                  if (window.confirm(`Batalkan pengeluaran "${expense.description}"?`)) {
                                    handleVoid(expense.id);
                                  }
                                }}
                              >
                                <XCircle className="w-4 h-4" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="p-4 border-t border-gray-100 flex items-center justify-between text-sm text-gray-500">
                <span>
                  {filtered.filter(e => e.status === "active").length} aktif ·{" "}
                  {filtered.filter(e => e.status === "voided").length} dibatalkan
                </span>
                <span className="font-semibold text-red-600">
                  Total aktif: {formatIDR(filtered.filter(e => e.status === "active").reduce((s, e) => s + e.amount, 0))}
                </span>
              </div>
            </>
          )}
        </Card>
      </div>

      {/* Modal */}
      {showForm && (
        <AddExpenseModal
          onClose={() => setShowForm(false)}
          onSaved={handleSaved}
          categories={categories}
        />
      )}
    </AppLayout>
  );
}
