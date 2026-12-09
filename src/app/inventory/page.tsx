"use client";

import React, { useState, useEffect } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { formatIDR, formatDateTime, getStockStatus } from "@/lib/utils";
import type { Product, InventoryMovement } from "@/types";
import { adjustStock, fetchInventory, fetchMovements, type InventoryRow, type MovementRow } from "@/lib/api";
import {
  Search, Package, AlertTriangle, ArrowUp, ArrowDown, Plus,
  Download, Boxes, Eye, ChevronRight, X, CheckCircle,
  Info, AlertCircle, ArrowUpCircle, ArrowDownCircle, RotateCcw,
  ClipboardList,
} from "lucide-react";

function mapInventoryRow(row: InventoryRow): Product {
  return {
    id: row.product_id, sku: row.sku, name: row.name,
    categoryId: "", categoryName: row.category_name,
    type: row.type as Product["type"], isSubsidized: false, isActive: row.is_active,
    baseUnitId: "", baseUnitName: row.base_unit_name, baseUnitSymbol: row.base_unit_symbol,
    units: [], avgCost: row.avg_cost, initialCost: row.avg_cost,
    minStock: row.min_stock, currentStock: row.on_hand, stockValue: row.stock_value,
    trackBatch: false, createdAt: "", updatedAt: "",
  };
}

function mapMovementRows(rows: MovementRow[], products: Product[]): InventoryMovement[] {
  const stockByProduct = new Map(products.map((product) => [product.id, product.currentStock]));
  const newerDeltaByProduct = new Map<string, number>();
  return rows.map((row) => {
    const newerDelta = newerDeltaByProduct.get(row.product_id) ?? 0;
    const runningBalance = (stockByProduct.get(row.product_id) ?? 0) - newerDelta;
    newerDeltaByProduct.set(row.product_id, newerDelta + row.base_qty_delta);
    return {
      id: row.id, productId: row.product_id, productName: row.product_name,
      productSku: row.product_sku,
      movementType: row.movement_type as InventoryMovement["movementType"],
      baseQtyDelta: row.base_qty_delta, unitCost: row.unit_cost,
      refType: row.ref_type ?? "", refId: row.ref_id ?? undefined,
      reason: row.reason ?? undefined, createdBy: row.created_by ?? "",
      createdAt: row.created_at, runningBalance,
    };
  });
}

// ─── Export CSV helper ─────────────────────────────────────────────────────────

function exportInventoryCSV(products: Product[]) {
  const headers = ["Nama", "SKU", "Stok", "Satuan", "Harga Modal", "Nilai Stok", "Status"];
  const rows = products
    .filter(p => !p.isSubsidized)
    .map(p => {
      const stock = getStockStatus(p.currentStock, p.minStock);
      return [
        p.name,
        p.sku,
        String(p.currentStock),
        p.baseUnitSymbol,
        String(p.avgCost),
        String(p.stockValue),
        stock === "empty" ? "Habis" : stock === "low" ? "Rendah" : "Normal",
      ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(",");
    });
  const csv = [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `stok-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Product Picker Modal ──────────────────────────────────────────────────────

function ProductPickerModal({
  products,
  onSelect,
  onClose,
}: {
  products: Product[];
  onSelect: (p: Product) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const filtered = products
    .filter(p => !p.isSubsidized)
    .filter(p =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase())
    );

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md flex flex-col max-h-[80vh] animate-slide-up overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
              <Package className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <h2 className="font-bold text-gray-900 text-base">Pilih Produk</h2>
              <p className="text-xs text-gray-400">Pilih produk yang akan disesuaikan stoknya</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-xl transition-colors">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        {/* Search */}
        <div className="px-4 py-3 border-b border-gray-50 flex-shrink-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              autoFocus
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Cari nama atau SKU..."
              className="w-full h-10 pl-9 pr-4 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto min-h-0 divide-y divide-gray-50">
          {filtered.length === 0 && (
            <div className="text-center py-10 text-gray-400">
              <Package className="w-10 h-10 mx-auto mb-2 opacity-20" />
              <p className="text-sm">Tidak ada produk ditemukan</p>
            </div>
          )}
          {filtered.map(p => {
            const stock = getStockStatus(p.currentStock, p.minStock);
            return (
              <button
                key={p.id}
                onClick={() => onSelect(p)}
                className="w-full flex items-center gap-3 px-5 py-3.5 hover:bg-gray-50 transition-colors text-left"
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
                  stock === "empty" ? "bg-red-100" :
                  stock === "low" ? "bg-amber-100" : "bg-green-100"
                }`}>
                  <Package className={`w-4 h-4 ${
                    stock === "empty" ? "text-red-500" :
                    stock === "low" ? "text-amber-500" : "text-green-600"
                  }`} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{p.name}</p>
                  <p className="text-xs text-gray-400 font-mono">{p.sku}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className={`text-sm font-bold ${
                    stock === "empty" ? "text-red-600" :
                    stock === "low" ? "text-amber-600" : "text-gray-700"
                  }`}>
                    {p.currentStock.toLocaleString("id-ID")}
                  </p>
                  <p className="text-xs text-gray-400">{p.baseUnitSymbol}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-6 pb-5 pt-3 border-t border-gray-100 flex-shrink-0">
          <Button variant="outline" className="w-full" onClick={onClose}>Batal</Button>
        </div>
      </div>
    </div>
  );
}

// ─── Adjustment Modal ──────────────────────────────────────────────────────────

type AdjType = "adjustment_in" | "adjustment_out" | "opening_balance";

interface AdjustmentForm {
  productId: string;
  type: AdjType;
  quantity: string;
  reason: string;
  note: string;
}

const ADJ_REASONS: Record<AdjType, string[]> = {
  adjustment_in: [
    "Temuan stok opname (lebih)",
    "Barang titipan masuk",
    "Koreksi input sebelumnya",
    "Lainnya",
  ],
  adjustment_out: [
    "Temuan stok opname (kurang)",
    "Barang rusak / kadaluarsa",
    "Barang hilang",
    "Pemakaian internal",
    "Lainnya",
  ],
  opening_balance: [
    "Saldo awal toko",
    "Migrasi data dari sistem lama",
    "Lainnya",
  ],
};

function AdjustmentModal({
  product,
  onClose,
  onSubmit,
}: {
  product: Product | null;
  onClose: () => void;
  onSubmit: (form: AdjustmentForm) => void;
}) {
  const [form, setForm] = useState<AdjustmentForm>({
    productId: product?.id ?? "",
    type: "adjustment_in",
    quantity: "",
    reason: "",
    note: "",
  });
  const [step, setStep] = useState<"form" | "confirm" | "success">("form");
  const [errors, setErrors] = useState<Partial<Record<keyof AdjustmentForm, string>>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  if (!product) return null;

  const qtyNum = parseFloat(form.quantity) || 0;
  const newStock =
    form.type === "adjustment_in" || form.type === "opening_balance"
      ? product.currentStock + qtyNum
      : product.currentStock - qtyNum;

  function validate() {
    const e: typeof errors = {};
    if (!form.quantity || qtyNum <= 0) e.quantity = "Jumlah harus lebih dari 0.";
    if (!form.reason) e.reason = "Alasan wajib dipilih.";
    if (product && form.type === "adjustment_out" && qtyNum > product.currentStock)
      e.quantity = `Stok tidak cukup. Stok saat ini: ${product.currentStock} ${product.baseUnitSymbol}.`;
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function handleNext() {
    if (validate()) setStep("confirm");
  }

  async function handleConfirm() {
    setSaving(true);
    setSaveError("");
    try {
      await onSubmit(form);
      setStep("success");
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Penyesuaian stok gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  const typeConfig = {
    adjustment_in: {
      label: "Tambah Stok",
      color: "text-green-600",
      bg: "bg-green-50",
      border: "border-green-200",
      icon: <ArrowUpCircle className="w-5 h-5 text-green-600" />,
      deltaSign: "+",
      deltaColor: "text-green-600",
    },
    adjustment_out: {
      label: "Kurangi Stok",
      color: "text-red-600",
      bg: "bg-red-50",
      border: "border-red-200",
      icon: <ArrowDownCircle className="w-5 h-5 text-red-500" />,
      deltaSign: "−",
      deltaColor: "text-red-600",
    },
    opening_balance: {
      label: "Saldo Awal",
      color: "text-blue-600",
      bg: "bg-blue-50",
      border: "border-blue-200",
      icon: <ClipboardList className="w-5 h-5 text-blue-600" />,
      deltaSign: "+",
      deltaColor: "text-blue-600",
    },
  };

  const cfg = typeConfig[form.type];

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden animate-slide-up">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
              <Package className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <h2 className="font-bold text-gray-900 text-base">Penyesuaian Stok</h2>
              <p className="text-xs text-gray-400 mt-0.5 truncate max-w-[260px]">{product.name}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-xl transition-colors"
          >
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        {/* Step: Form */}
        {step === "form" && (
          <div className="p-6 space-y-5">
            {/* Current stock info */}
            <div className="flex gap-3">
              <div className="flex-1 bg-gray-50 rounded-2xl p-4 text-center">
                <p className="text-xs text-gray-400 mb-1">Stok Saat Ini</p>
                <p className={`text-2xl font-bold ${
                  getStockStatus(product.currentStock, product.minStock) === "empty" ? "text-red-600" :
                  getStockStatus(product.currentStock, product.minStock) === "low" ? "text-amber-600" :
                  "text-gray-900"
                }`}>
                  {product.currentStock.toLocaleString("id-ID")}
                </p>
                <p className="text-sm text-gray-500">{product.baseUnitSymbol}</p>
              </div>
              <div className="flex items-center text-gray-300">
                <ChevronRight className="w-6 h-6" />
              </div>
              <div className={`flex-1 rounded-2xl p-4 text-center border ${cfg.border} ${cfg.bg}`}>
                <p className="text-xs text-gray-400 mb-1">Stok Setelah</p>
                <p className={`text-2xl font-bold ${
                  newStock < 0 ? "text-red-600" :
                  newStock === 0 ? "text-red-500" :
                  newStock <= product.minStock ? "text-amber-600" :
                  cfg.color
                }`}>
                  {qtyNum > 0 ? newStock.toLocaleString("id-ID") : "—"}
                </p>
                <p className="text-sm text-gray-500">{product.baseUnitSymbol}</p>
              </div>
            </div>

            {/* Type selector */}
            <div>
              <label className="text-sm font-semibold text-gray-700 block mb-2">Jenis Penyesuaian</label>
              <div className="grid grid-cols-3 gap-2">
                {(["adjustment_in", "adjustment_out", "opening_balance"] as AdjType[]).map((t) => {
                  const tc = typeConfig[t];
                  return (
                    <button
                      key={t}
                      onClick={() => setForm((f) => ({ ...f, type: t, reason: "" }))}
                      className={`flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all text-xs font-semibold ${
                        form.type === t
                          ? `${tc.border} ${tc.bg} ${tc.color}`
                          : "border-gray-100 text-gray-500 hover:border-gray-200 hover:bg-gray-50"
                      }`}
                    >
                      {tc.icon}
                      {tc.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity */}
            <div>
              <label className="text-sm font-semibold text-gray-700 block mb-2">
                Jumlah ({product.baseUnitSymbol})
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="0.0001"
                  value={form.quantity}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, quantity: e.target.value }));
                    setErrors((er) => ({ ...er, quantity: undefined }));
                  }}
                  placeholder="0"
                  className={`w-full h-12 rounded-xl border px-4 pr-16 text-lg font-bold text-right focus:outline-none focus:ring-2 transition-colors ${
                    errors.quantity
                      ? "border-red-300 focus:ring-red-400"
                      : "border-gray-200 focus:ring-green-500"
                  }`}
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-gray-400 font-medium">
                  {product.baseUnitSymbol}
                </span>
              </div>
              {errors.quantity && (
                <p className="mt-1.5 text-xs text-red-500 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {errors.quantity}
                </p>
              )}
              {/* Quick amount buttons */}
              <div className="flex gap-2 mt-2">
                {[1, 5, 10, 25, 50, 100].map((v) => (
                  <button
                    key={v}
                    onClick={() => setForm((f) => ({ ...f, quantity: String(v) }))}
                    className="flex-1 py-1.5 text-xs font-medium bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors text-gray-600"
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            {/* Reason */}
            <div>
              <label className="text-sm font-semibold text-gray-700 block mb-2">
                Alasan <span className="text-red-500">*</span>
              </label>
              <select
                value={form.reason}
                onChange={(e) => {
                  setForm((f) => ({ ...f, reason: e.target.value }));
                  setErrors((er) => ({ ...er, reason: undefined }));
                }}
                className={`w-full h-10 rounded-xl border px-3 text-sm focus:outline-none focus:ring-2 bg-white transition-colors ${
                  errors.reason
                    ? "border-red-300 focus:ring-red-400"
                    : "border-gray-200 focus:ring-green-500"
                }`}
              >
                <option value="">— Pilih alasan —</option>
                {ADJ_REASONS[form.type].map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              {errors.reason && (
                <p className="mt-1.5 text-xs text-red-500 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {errors.reason}
                </p>
              )}
            </div>

            {/* Note */}
            <div>
              <label className="text-sm font-semibold text-gray-700 block mb-2">
                Catatan tambahan <span className="text-gray-400 font-normal">(opsional)</span>
              </label>
              <textarea
                value={form.note}
                onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
                placeholder="Keterangan lebih lanjut..."
                rows={2}
                className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 resize-none"
              />
            </div>

            {/* Warning for large adjustment */}
            {qtyNum > 50 && (
              <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-700">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                Penyesuaian &gt; 50 unit memerlukan persetujuan Admin sebelum diposting ke stok.
              </div>
            )}

            {/* Subsidized warning */}
            {product.isSubsidized && (
              <div className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                Produk bersubsidi tidak dapat disesuaikan stoknya.
              </div>
            )}
          </div>
        )}

        {/* Step: Confirm */}
        {step === "confirm" && (
          <div className="p-6 space-y-4">
            {saveError && <p role="alert" className="text-sm text-red-600">{saveError}</p>}
            <div className={`rounded-2xl p-5 border ${cfg.border} ${cfg.bg}`}>
              <div className="flex items-center gap-3 mb-4">
                {cfg.icon}
                <span className={`font-bold text-base ${cfg.color}`}>{cfg.label}</span>
              </div>
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Produk</span>
                  <span className="font-semibold text-gray-800 text-right max-w-[220px]">{product.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">SKU</span>
                  <span className="font-mono text-gray-700">{product.sku}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Stok sebelum</span>
                  <span className="font-semibold text-gray-700">
                    {product.currentStock} {product.baseUnitSymbol}
                  </span>
                </div>
                <div className="flex justify-between border-t border-gray-200 pt-2.5 mt-2">
                  <span className="text-gray-500">Perubahan</span>
                  <span className={`font-bold ${cfg.deltaColor}`}>
                    {cfg.deltaSign} {qtyNum} {product.baseUnitSymbol}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Stok sesudah</span>
                  <span className={`font-bold text-lg ${
                    newStock <= 0 ? "text-red-600" :
                    newStock <= product.minStock ? "text-amber-600" :
                    "text-gray-900"
                  }`}>
                    {newStock} {product.baseUnitSymbol}
                  </span>
                </div>
                <div className="flex justify-between border-t border-gray-200 pt-2.5 mt-2">
                  <span className="text-gray-500">Alasan</span>
                  <span className="font-medium text-gray-700">{form.reason}</span>
                </div>
                {form.note && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Catatan</span>
                    <span className="text-gray-600 text-right max-w-[200px]">{form.note}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 bg-blue-50 border border-blue-100 rounded-xl text-xs text-blue-700">
              <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
              Penyesuaian ini akan dicatat sebagai mutasi stok dan tidak dapat dihapus. Pastikan data sudah benar.
            </div>
          </div>
        )}

        {/* Step: Success */}
        {step === "success" && (
          <div className="p-8 text-center">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-5">
              <CheckCircle className="w-10 h-10 text-green-500" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Penyesuaian Berhasil!</h3>
            <p className="text-gray-500 text-sm mb-1">
              Stok <span className="font-semibold text-gray-700">{product.name}</span> telah diperbarui.
            </p>
            <p className="text-2xl font-bold text-green-600 mt-3">
              {newStock} {product.baseUnitSymbol}
            </p>
            <p className="text-xs text-gray-400 mt-1">Stok baru</p>
            <div className="mt-6 p-4 bg-gray-50 rounded-xl text-left space-y-1.5 text-xs text-gray-600">
              <div className="flex justify-between">
                <span className="text-gray-400">Jenis Mutasi</span>
                <span className={`font-medium ${cfg.color}`}>{cfg.label}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Alasan</span>
                <span className="font-medium">{form.reason}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Dicatat oleh</span>
                <span className="font-medium">Pak Budi Santoso</span>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-6 pb-6 flex gap-3">
          {step === "form" && (
            <>
              <Button variant="outline" className="flex-1" onClick={onClose}>
                Batal
              </Button>
              <Button
                className="flex-1"
                onClick={handleNext}
                disabled={product.isSubsidized}
              >
                Lanjut →
              </Button>
            </>
          )}
          {step === "confirm" && (
            <>
              <Button variant="outline" className="flex-1" onClick={() => setStep("form")}>
                ← Kembali
              </Button>
              <Button className="flex-1" onClick={handleConfirm} disabled={saving}>
                <CheckCircle className="w-4 h-4" /> {saving ? "Menyimpan..." : "Simpan Penyesuaian"}
              </Button>
            </>
          )}
          {step === "success" && (
            <>
              <Button variant="outline" className="flex-1" onClick={onClose}>
                Tutup
              </Button>
              <Button
                className="flex-1"
                onClick={() => {
                  setStep("form");
                  setForm({ productId: product.id, type: "adjustment_in", quantity: "", reason: "", note: "" });
                }}
              >
                <RotateCcw className="w-4 h-4" /> Sesuaikan Lagi
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export default function InventoryPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "low" | "empty">("all");
  const [activeTab, setActiveTab] = useState<"stock" | "movements">("stock");
  const [adjustProduct, setAdjustProduct] = useState<Product | null>(null);
  const [showProductPicker, setShowProductPicker] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");

  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  async function reloadInventory() {
    const [inventoryRows, movementRows] = await Promise.all([
      fetchInventory(), fetchMovements({ limit: 100 }),
    ]);
    const mappedProducts = inventoryRows.map(mapInventoryRow);
    setProducts(mappedProducts);
    setMovements(mapMovementRows(movementRows, mappedProducts));
  }

  useEffect(() => {
    let active = true;
    Promise.all([fetchInventory(), fetchMovements({ limit: 100 })])
      .then(([inventoryRows, movementRows]) => {
        if (!active) return;
        const mappedProducts = inventoryRows.map(mapInventoryRow);
        setProducts(mappedProducts);
        setMovements(mapMovementRows(movementRows, mappedProducts));
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : "Gagal memuat stok.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function handleAdjustSubmit(form: AdjustmentForm) {
    const delta =
      form.type === "adjustment_out"
        ? -Math.abs(parseFloat(form.quantity))
        : Math.abs(parseFloat(form.quantity));
    const reason = form.note ? `${form.reason}: ${form.note}` : form.reason;
    await adjustStock(form.productId, delta, reason, form.type);
    await reloadInventory();
  }

  const filtered = products
    .filter((p) => !p.isSubsidized)
    .filter((p) => {
      const matchSearch =
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.sku.toLowerCase().includes(search.toLowerCase());
      const stock = getStockStatus(p.currentStock, p.minStock);
      const matchStatus = statusFilter === "all" || stock === statusFilter;
      return matchSearch && matchStatus;
    });

  const totalValue = products
    .filter((p) => !p.isSubsidized)
    .reduce((s, p) => s + p.stockValue, 0);
  const lowCount = products.filter(
    (p) => !p.isSubsidized && getStockStatus(p.currentStock, p.minStock) === "low"
  ).length;
  const emptyCount = products.filter(
    (p) => !p.isSubsidized && getStockStatus(p.currentStock, p.minStock) === "empty"
  ).length;

  const movementTypeLabels: Record<string, { label: string; color: string; sign: string }> = {
    opening_balance: { label: "Saldo Awal", color: "text-blue-600", sign: "+" },
    purchase_receipt: { label: "Penerimaan Beli", color: "text-green-600", sign: "+" },
    sale: { label: "Penjualan", color: "text-red-600", sign: "−" },
    sale_return: { label: "Retur Jual", color: "text-green-600", sign: "+" },
    adjustment_in: { label: "Penyesuaian +", color: "text-teal-600", sign: "+" },
    adjustment_out: { label: "Penyesuaian −", color: "text-orange-600", sign: "−" },
    void_reversal: { label: "Void Reversal", color: "text-purple-600", sign: "+" },
  };

  return (
    <AppLayout
      title="Stok & Gudang"
      subtitle={`Nilai persediaan ${formatIDR(totalValue)} · ${lowCount + emptyCount} butuh perhatian`}
      headerActions={
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => exportInventoryCSV(products)}>
            <Download className="w-4 h-4" /> Export
          </Button>
          <Button
            size="sm"
            onClick={() => setShowProductPicker(true)}
          >
            <Plus className="w-4 h-4" /> Penyesuaian Stok
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {loading && <p role="status" className="text-sm text-gray-500">Memuat stok...</p>}
        {loadError && <p role="alert" className="text-sm text-red-600">Stok gagal dimuat: {loadError}</p>}
        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl p-5 text-white shadow-glow">
            <Boxes className="w-7 h-7 opacity-80 mb-3" />
            <p className="text-2xl font-bold">{formatIDR(totalValue)}</p>
            <p className="text-green-100 text-sm mt-0.5">Nilai Persediaan</p>
          </div>
          <div className="bg-white rounded-2xl border border-gray-100 shadow-card p-5">
            <Package className="w-7 h-7 text-blue-500 mb-3" />
            <p className="text-2xl font-bold text-gray-900">
              {products.filter((p) => !p.isSubsidized && p.isActive).length}
            </p>
            <p className="text-sm text-gray-500 mt-0.5">Produk Aktif</p>
          </div>
          <div className="bg-amber-50 rounded-2xl border border-amber-100 shadow-card p-5">
            <AlertTriangle className="w-7 h-7 text-amber-500 mb-3" />
            <p className="text-2xl font-bold text-amber-700">{lowCount}</p>
            <p className="text-sm text-amber-600 mt-0.5">Stok Rendah</p>
          </div>
          <div className="bg-red-50 rounded-2xl border border-red-100 shadow-card p-5">
            <AlertTriangle className="w-7 h-7 text-red-500 mb-3" />
            <p className="text-2xl font-bold text-red-700">{emptyCount}</p>
            <p className="text-sm text-red-600 mt-0.5">Stok Habis</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 bg-gray-100 p-1 rounded-xl w-fit">
          <button
            onClick={() => setActiveTab("stock")}
            className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === "stock" ? "bg-white text-gray-900 shadow-sm" : "text-gray-500"
            }`}
          >
            Stok Produk
          </button>
          <button
            onClick={() => setActiveTab("movements")}
            className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === "movements" ? "bg-white text-gray-900 shadow-sm" : "text-gray-500"
            }`}
          >
            Riwayat Mutasi
          </button>
        </div>

        {activeTab === "stock" && (
          <>
            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-3">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari produk..."
                prefix={<Search className="w-4 h-4" />}
                wrapperClassName="flex-1"
              />
              <div className="flex gap-2">
                {([
                  { key: "all", label: "Semua" },
                  { key: "low", label: "Stok Rendah" },
                  { key: "empty", label: "Habis" },
                ] as const).map((f) => (
                  <button
                    key={f.key}
                    onClick={() => setStatusFilter(f.key)}
                    className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                      statusFilter === f.key
                        ? "bg-green-600 text-white"
                        : "bg-white border border-gray-200 text-gray-500 hover:border-gray-300"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Help hint */}
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <Info className="w-3.5 h-3.5" />
              Klik tombol <span className="font-semibold text-gray-600">Sesuaikan</span> di setiap baris untuk menambah atau mengurangi stok produk.
            </div>

            {/* Stock table */}
            <Card className="p-0 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Produk</th>
                    <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Kategori</th>
                    <th className="text-right px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Stok Saat Ini</th>
                    <th className="text-right px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Stok Min.</th>
                    <th className="text-right px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Harga Modal</th>
                    <th className="text-right px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Nilai Stok</th>
                    <th className="text-center px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Status</th>
                    <th className="text-center px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filtered.map((p) => {
                    const stock = getStockStatus(p.currentStock, p.minStock);
                    return (
                      <tr
                        key={p.id}
                        className={`transition-colors group ${
                          stock === "empty" ? "bg-red-50/40 hover:bg-red-50/60" :
                          stock === "low" ? "bg-amber-50/40 hover:bg-amber-50/60" :
                          "hover:bg-gray-50"
                        }`}
                      >
                        <td className="px-5 py-4">
                          <p className="font-semibold text-gray-900">{p.name}</p>
                          <p className="text-xs text-gray-400 font-mono">{p.sku}</p>
                        </td>
                        <td className="px-5 py-4">
                          <span className="text-sm text-gray-600">{p.categoryName}</span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <p className={`text-lg font-bold ${
                            stock === "empty" ? "text-red-600" :
                            stock === "low" ? "text-amber-600" : "text-gray-900"
                          }`}>
                            {p.currentStock.toLocaleString("id-ID")}
                          </p>
                          <p className="text-xs text-gray-400">{p.baseUnitSymbol}</p>
                        </td>
                        <td className="px-5 py-4 text-right text-sm text-gray-500">
                          {p.minStock} {p.baseUnitSymbol}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <p className="text-sm font-medium text-gray-700">{formatIDR(p.avgCost)}</p>
                          <p className="text-xs text-gray-400">/{p.baseUnitSymbol}</p>
                        </td>
                        <td className="px-5 py-4 text-right font-semibold text-gray-800">
                          {formatIDR(p.stockValue)}
                        </td>
                        <td className="px-5 py-4 text-center">
                          <Badge
                            variant={
                              stock === "empty" ? "danger" :
                              stock === "low" ? "warning" : "success"
                            }
                            dot
                          >
                            {stock === "empty" ? "Habis" : stock === "low" ? "Rendah" : "Normal"}
                          </Badge>
                        </td>
                        <td className="px-5 py-4 text-center">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setAdjustProduct(p)}
                            className="text-green-700 border-green-200 hover:bg-green-50 hover:border-green-300"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Sesuaikan
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="p-4 border-t border-gray-100 flex items-center justify-between text-sm text-gray-500">
                <span>
                  Menampilkan {filtered.length} dari{" "}
                  {products.filter((p) => !p.isSubsidized).length} produk aktif
                </span>
              </div>
            </Card>
          </>
        )}

        {activeTab === "movements" && (
          <Card className="p-0 overflow-hidden">
            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-gray-900">Riwayat Mutasi Stok</h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  {movements.length} entri · append-only, tidak dapat diedit/dihapus
                </p>
              </div>
              <Badge variant="info">{movements.length} mutasi</Badge>
            </div>
            <div className="divide-y divide-gray-50">
              {movements.map((m) => {
                const typeInfo = movementTypeLabels[m.movementType] ?? {
                  label: m.movementType,
                  color: "text-gray-600",
                  sign: "?",
                };
                return (
                  <div
                    key={m.id}
                    className="flex items-center gap-4 px-5 py-4 hover:bg-gray-50 transition-colors"
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                        m.baseQtyDelta > 0 ? "bg-green-100" : "bg-red-100"
                      }`}
                    >
                      {m.baseQtyDelta > 0 ? (
                        <ArrowUp className="w-5 h-5 text-green-600" />
                      ) : (
                        <ArrowDown className="w-5 h-5 text-red-500" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-gray-900 truncate">
                          {m.productName}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        <span className={`text-xs font-medium ${typeInfo.color}`}>
                          {typeInfo.label}
                        </span>
                        {m.refId && (
                          <span className="text-xs text-gray-400">Ref: {m.refId}</span>
                        )}
                        {m.reason && (
                          <span className="text-xs text-gray-400 truncate max-w-[200px]">
                            · {m.reason}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p
                        className={`font-bold text-sm ${
                          m.baseQtyDelta > 0 ? "text-green-600" : "text-red-500"
                        }`}
                      >
                        {typeInfo.sign}
                        {Math.abs(m.baseQtyDelta).toLocaleString("id-ID")} unit
                      </p>
                      <p className="text-xs text-gray-400">
                        Saldo: {m.runningBalance.toLocaleString("id-ID")}
                      </p>
                    </div>
                    <div className="text-right hidden sm:block flex-shrink-0 min-w-[100px]">
                      <p className="text-xs text-gray-500">{m.createdBy || "—"}</p>
                      <p className="text-xs text-gray-300">{formatDateTime(m.createdAt)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}
      </div>

      {/* Adjustment Modal */}
      {adjustProduct && (
        <AdjustmentModal
          product={adjustProduct}
          onClose={() => setAdjustProduct(null)}
          onSubmit={(form) => {
            handleAdjustSubmit(form);
          }}
        />
      )}

      {/* Product Picker Modal (from header button) */}
      {showProductPicker && (
        <ProductPickerModal
          products={products}
          onSelect={(p) => {
            setShowProductPicker(false);
            setAdjustProduct(p);
          }}
          onClose={() => setShowProductPicker(false)}
        />
      )}
    </AppLayout>
  );
}
