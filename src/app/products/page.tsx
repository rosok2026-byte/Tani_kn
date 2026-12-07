"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import {
  fetchProducts, fetchCategories, fetchUnits, createProduct,
  type Product, type Category, type Unit,
} from "@/lib/api";
import { formatIDR, getStockStatus, PRODUCT_TYPE_LABELS } from "@/lib/utils";
import {
  Plus, Search, Download, Upload, Package, Eye, Edit,
  MoreHorizontal, Grid, List, X, ChevronDown, ChevronUp,
  CheckCircle, AlertCircle, Trash2, Info, Sprout,
  Archive, ClipboardList, MapPin, Tag, Hash, Barcode,
} from "lucide-react";
import Link from "next/link";

// ─── Types ────────────────────────────────────────────────────
interface UnitRow {
  id: string;
  unitId: string;
  isBase: boolean;
  factorToBase: string;
  cashPrice: string;
  sellable: boolean;
  purchasable: boolean;
}

interface ProductForm {
  sku: string;
  barcode: string;
  name: string;
  category_id: string;
  type: string;
  description: string;
  rack_location: string;
  base_unit_id: string;
  avg_cost: string;
  min_stock: string;
  is_subsidized: boolean;
  is_active: boolean;
  registration_number: string;
  active_ingredient: string;
  unitRows: UnitRow[];
}

const EMPTY_FORM: ProductForm = {
  sku: "",
  barcode: "",
  name: "",
  category_id: "",
  type: "lainnya",
  description: "",
  rack_location: "",
  base_unit_id: "",
  avg_cost: "",
  min_stock: "0",
  is_subsidized: false,
  is_active: true,
  registration_number: "",
  active_ingredient: "",
  unitRows: [
    { id: "base", unitId: "", isBase: true, factorToBase: "1", cashPrice: "", sellable: true, purchasable: true },
  ],
};

const TYPE_COLORS: Record<string, string> = {
  pupuk: "bg-green-100 text-green-700",
  benih: "bg-blue-100 text-blue-700",
  pestisida: "bg-orange-100 text-orange-700",
  alat: "bg-purple-100 text-purple-700",
  pakan: "bg-pink-100 text-pink-700",
  lainnya: "bg-gray-100 text-gray-700",
};

// ─── Toast ────────────────────────────────────────────────────
function Toast({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDismiss, 4000);
    return () => clearTimeout(t);
  }, [onDismiss]);
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] bg-gray-900 text-white text-sm px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 animate-slide-up max-w-sm">
      <Info className="w-4 h-4 text-green-400 flex-shrink-0" />
      <span>{message}</span>
      <button onClick={onDismiss} className="ml-auto p-1 hover:bg-white/10 rounded-lg">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

// ─── Detail Product Modal ─────────────────────────────────────
function DetailProductModal({
  product,
  onClose,
}: {
  product: Product;
  onClose: () => void;
}) {
  const stockStatus = getStockStatus(Number(product.current_stock), product.min_stock);
  const stockValue = product.stock_value ?? (Number(product.current_stock) * product.avg_cost);

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-sm">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:max-w-lg flex flex-col max-h-[90vh] animate-slide-up overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              product.is_subsidized ? "bg-red-100" : "bg-green-100"
            }`}>
              <Package className={`w-5 h-5 ${product.is_subsidized ? "text-red-500" : "text-green-600"}`} />
            </div>
            <div>
              <h2 className="font-bold text-gray-900 text-base">Detail Produk</h2>
              <p className="text-xs text-gray-400 font-mono">{product.sku}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-xl transition-colors">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto min-h-0 p-6 space-y-5">
          {/* Name & badges */}
          <div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">{product.name}</h3>
            <div className="flex flex-wrap gap-2">
              {product.is_subsidized && <Badge variant="subsidized">Subsidi</Badge>}
              {!product.is_active && <Badge variant="gray">Nonaktif</Badge>}
              <span className={`text-xs font-medium px-2 py-1 rounded-lg ${TYPE_COLORS[product.type] ?? "bg-gray-100 text-gray-700"}`}>
                {PRODUCT_TYPE_LABELS[product.type] ?? product.type}
              </span>
            </div>
          </div>

          {/* Info grid */}
          <div className="grid grid-cols-2 gap-3">
            {[
              { icon: <Hash className="w-3.5 h-3.5" />, label: "SKU", value: product.sku },
              { icon: <Barcode className="w-3.5 h-3.5" />, label: "Barcode", value: product.barcode || "—" },
              { icon: <Tag className="w-3.5 h-3.5" />, label: "Kategori", value: product.category_name || "—" },
              { icon: <MapPin className="w-3.5 h-3.5" />, label: "Lokasi Rak", value: product.rack_location || "—" },
            ].map(item => (
              <div key={item.label} className="bg-gray-50 rounded-xl p-3">
                <div className="flex items-center gap-1.5 text-gray-400 mb-1">
                  {item.icon}
                  <span className="text-xs">{item.label}</span>
                </div>
                <p className="text-sm font-semibold text-gray-800 font-mono">{item.value}</p>
              </div>
            ))}
          </div>

          {/* Stock info */}
          {!product.is_subsidized && (
            <div className="grid grid-cols-3 gap-3">
              <div className={`rounded-xl p-3 text-center ${
                stockStatus === "empty" ? "bg-red-50 border border-red-100" :
                stockStatus === "low" ? "bg-amber-50 border border-amber-100" :
                "bg-green-50 border border-green-100"
              }`}>
                <p className={`text-2xl font-bold ${
                  stockStatus === "empty" ? "text-red-600" :
                  stockStatus === "low" ? "text-amber-600" : "text-green-700"
                }`}>
                  {Number(product.current_stock).toLocaleString("id-ID")}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">Stok saat ini</p>
                <p className="text-xs text-gray-400">{product.base_unit_symbol}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-gray-700">{product.min_stock}</p>
                <p className="text-xs text-gray-500 mt-0.5">Stok minimum</p>
                <p className="text-xs text-gray-400">{product.base_unit_symbol}</p>
              </div>
              <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 text-center">
                <p className="text-sm font-bold text-blue-700">{formatIDR(stockValue)}</p>
                <p className="text-xs text-gray-500 mt-0.5">Nilai stok</p>
                <p className="text-xs text-gray-400">Modal × Stok</p>
              </div>
            </div>
          )}

          {/* Harga modal */}
          {!product.is_subsidized && (
            <div className="bg-gray-50 rounded-xl p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-400">Harga Modal</p>
                <p className="text-xl font-bold text-gray-900 mt-0.5">{formatIDR(product.avg_cost)}</p>
                <p className="text-xs text-gray-400">per {product.base_unit_symbol}</p>
              </div>
            </div>
          )}

          {/* Unit prices */}
          {product.product_units && product.product_units.length > 0 && !product.is_subsidized && (
            <div>
              <p className="text-sm font-semibold text-gray-600 mb-2">Satuan &amp; Harga Jual</p>
              <div className="space-y-2">
                {product.product_units.map((u, i) => (
                  <div key={i} className={`flex items-center justify-between p-3 rounded-xl text-sm ${
                    u.is_base ? "bg-green-50 border border-green-100" : "bg-gray-50"
                  }`}>
                    <div className="flex items-center gap-2">
                      {u.is_base && <span className="text-xs bg-green-100 text-green-700 px-1.5 py-0.5 rounded font-medium">Dasar</span>}
                      <span className="font-medium text-gray-700">{u.unit_name} ({u.unit_symbol})</span>
                      {!u.is_base && (
                        <span className="text-xs text-gray-400">= {u.factor_to_base} {product.base_unit_symbol}</span>
                      )}
                    </div>
                    <span className="font-bold text-green-600">{formatIDR(u.cash_price)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Description */}
          {product.description && (
            <div>
              <p className="text-xs text-gray-400 mb-1">Deskripsi</p>
              <p className="text-sm text-gray-700 leading-relaxed">{product.description}</p>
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

// ─── Edit Product Modal ───────────────────────────────────────
function EditProductModal({
  product,
  onClose,
  onSaved,
}: {
  product: Product;
  onClose: () => void;
  onSaved: (updated: Product) => void;
}) {
  const [form, setForm] = useState({
    name: product.name,
    description: product.description ?? "",
    min_stock: String(product.min_stock),
    rack_location: product.rack_location ?? "",
    is_active: product.is_active,
  });
  const [saving, setSaving] = useState(false);

  function handleSave() {
    setSaving(true);
    // Optimistic local update — no actual API call in this mock
    setTimeout(() => {
      onSaved({
        ...product,
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        min_stock: parseFloat(form.min_stock) || 0,
        rack_location: form.rack_location.trim() || undefined,
        is_active: form.is_active,
      });
      setSaving(false);
      onClose();
    }, 500);
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-sm">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:max-w-md flex flex-col max-h-[90vh] animate-slide-up overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
              <Edit className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h2 className="font-bold text-gray-900 text-base">Edit Produk</h2>
              <p className="text-xs text-gray-400 font-mono truncate max-w-[220px]">{product.sku} · {product.name}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-xl transition-colors">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto min-h-0 p-6 space-y-4">
          <div>
            <label className="text-sm font-semibold text-gray-700 block mb-1.5">Nama Produk</label>
            <input
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              className="w-full h-10 rounded-xl border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>

          <div>
            <label className="text-sm font-semibold text-gray-700 block mb-1.5">Deskripsi</label>
            <textarea
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              rows={3}
              placeholder="Deskripsi produk..."
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-semibold text-gray-700 block mb-1.5">
                Stok Minimum ({product.base_unit_symbol})
              </label>
              <input
                type="number"
                min="0"
                value={form.min_stock}
                onChange={e => setForm(f => ({ ...f, min_stock: e.target.value }))}
                className="w-full h-10 rounded-xl border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
            <div>
              <label className="text-sm font-semibold text-gray-700 block mb-1.5">Lokasi Rak</label>
              <input
                value={form.rack_location}
                onChange={e => setForm(f => ({ ...f, rack_location: e.target.value }))}
                placeholder="cth. A-01"
                className="w-full h-10 rounded-xl border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
          </div>

          <div
            className={`flex items-center gap-3 p-4 rounded-2xl border-2 cursor-pointer transition-all ${
              form.is_active ? "border-green-400 bg-green-50" : "border-gray-200 bg-gray-50"
            }`}
            onClick={() => setForm(f => ({ ...f, is_active: !f.is_active }))}
          >
            <div className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 border-2 transition-all ${
              form.is_active ? "bg-green-500 border-green-500" : "border-gray-300"
            }`}>
              {form.is_active && <CheckCircle className="w-3.5 h-3.5 text-white" />}
            </div>
            <div>
              <p className={`text-sm font-semibold ${form.is_active ? "text-green-700" : "text-gray-500"}`}>
                Produk Aktif
              </p>
              <p className="text-xs text-gray-400 mt-0.5">Nonaktifkan untuk menyembunyikan dari kasir</p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3 bg-amber-50 border border-amber-100 rounded-xl text-xs text-amber-700">
            <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
            SKU, barcode, satuan, dan harga tidak dapat diubah dari sini. Hubungi administrator untuk perubahan tersebut.
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 pt-4 border-t border-gray-100 flex gap-3 flex-shrink-0">
          <Button variant="outline" className="flex-1" onClick={onClose} disabled={saving}>Batal</Button>
          <Button className="flex-1" onClick={handleSave} loading={saving}>
            <CheckCircle className="w-4 h-4" /> Simpan
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── More Menu Dropdown ───────────────────────────────────────
function MoreMenu({
  product,
  onArchive,
}: {
  product: Product;
  onArchive: (p: Product) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <Button
        variant="ghost"
        size="icon-sm"
        title="Lainnya"
        onClick={() => setOpen(o => !o)}
      >
        <MoreHorizontal className="w-4 h-4" />
      </Button>
      {open && (
        <div className="absolute right-0 top-full mt-1 w-44 bg-white rounded-xl shadow-xl border border-gray-100 z-30 overflow-hidden animate-slide-up">
          <button
            className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
            onClick={() => {
              setOpen(false);
              onArchive(product);
            }}
          >
            <Archive className="w-4 h-4 text-gray-400" />
            Arsipkan
          </button>
          <Link href="/inventory" onClick={() => setOpen(false)}>
            <span className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer">
              <ClipboardList className="w-4 h-4 text-gray-400" />
              Lihat Kartu Stok
            </span>
          </Link>
        </div>
      )}
    </div>
  );
}

// ─── Add Product Modal ─────────────────────────────────────────
function AddProductModal({
  categories,
  units,
  onClose,
  onSaved,
}: {
  categories: Category[];
  units: Unit[];
  onClose: () => void;
  onSaved: (product: Product) => void;
}) {
  const [form, setForm] = useState<ProductForm>(EMPTY_FORM);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [savedName, setSavedName] = useState("");

  function set(field: keyof ProductForm, value: unknown) {
    setForm(f => ({ ...f, [field]: value }));
    setErrors(e => { const n = { ...e }; delete n[field as string]; return n; });
  }

  function setBaseUnit(unitId: string) {
    set("base_unit_id", unitId);
    setForm(f => ({
      ...f,
      base_unit_id: unitId,
      unitRows: f.unitRows.map(r =>
        r.isBase ? { ...r, unitId } : r
      ),
    }));
  }

  function addUnitRow() {
    setForm(f => ({
      ...f,
      unitRows: [
        ...f.unitRows,
        { id: `u-${Date.now()}`, unitId: "", isBase: false, factorToBase: "", cashPrice: "", sellable: true, purchasable: true },
      ],
    }));
  }

  function removeUnitRow(id: string) {
    setForm(f => ({ ...f, unitRows: f.unitRows.filter(r => r.id !== id) }));
  }

  function updateUnitRow(id: string, patch: Partial<UnitRow>) {
    setForm(f => ({
      ...f,
      unitRows: f.unitRows.map(r => r.id === id ? { ...r, ...patch } : r),
    }));
  }

  function validateStep1() {
    const e: Record<string, string> = {};
    if (!form.sku.trim()) e.sku = "SKU wajib diisi";
    if (!form.name.trim()) e.name = "Nama produk wajib diisi";
    if (!form.category_id) e.category_id = "Pilih kategori";
    if (!form.base_unit_id) e.base_unit_id = "Pilih satuan dasar";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function validateStep2() {
    const e: Record<string, string> = {};
    form.unitRows.forEach((r, i) => {
      if (!r.unitId) e[`unit_${i}`] = "Pilih satuan";
      if (!r.isBase && (!r.factorToBase || parseFloat(r.factorToBase) <= 0))
        e[`factor_${i}`] = "Faktor harus > 0";
      if (!r.cashPrice || parseFloat(r.cashPrice) < 0)
        e[`price_${i}`] = "Harga harus ≥ 0";
    });
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSave() {
    setSaving(true);
    try {
      const payload = {
        sku: form.sku.trim(),
        barcode: form.barcode.trim() || undefined,
        name: form.name.trim(),
        category_id: form.category_id,
        type: form.type,
        base_unit_id: form.base_unit_id,
        is_subsidized: form.is_subsidized,
        is_active: form.is_active,
        avg_cost: parseFloat(form.avg_cost) || 0,
        min_stock: parseFloat(form.min_stock) || 0,
        description: form.description.trim() || undefined,
        rack_location: form.rack_location.trim() || undefined,
        registration_number: form.registration_number.trim() || undefined,
        active_ingredient: form.active_ingredient.trim() || undefined,
        units: form.unitRows
          .filter(r => r.unitId)
          .map(r => ({
            unit_id: r.unitId,
            factor_to_base: parseFloat(r.factorToBase) || 1,
            is_base: r.isBase,
            sellable: r.sellable,
            purchasable: r.purchasable,
            cash_price: parseFloat(r.cashPrice) || 0,
          })),
      };

      const res = await createProduct(payload);
      setSavedName(form.name);
      setSaved(true);
      onSaved({ id: res.id, ...payload } as unknown as Product);
    } catch (err: unknown) {
      setErrors({ submit: err instanceof Error ? err.message : "Gagal menyimpan produk" });
    } finally {
      setSaving(false);
    }
  }

  const baseUnitName = units.find(u => u.id === form.base_unit_id)?.symbol ?? "unit";
  const selectedUnit = units.find(u => u.id === form.base_unit_id);

  if (saved) {
    return (
      <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8 text-center animate-slide-up">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-5">
            <CheckCircle className="w-10 h-10 text-green-500" />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">Produk Berhasil Ditambahkan!</h3>
          <p className="text-gray-500 text-sm mb-6">
            <span className="font-semibold text-gray-700">{savedName}</span> sudah masuk katalog.
            Stok awal = 0, tambah via <strong>Stok &amp; Gudang → Penyesuaian</strong>.
          </p>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={onClose}>Tutup</Button>
            <Button className="flex-1" onClick={() => { setSaved(false); setForm(EMPTY_FORM); setStep(1); }}>
              <Plus className="w-4 h-4" /> Tambah Lagi
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[92vh] animate-slide-up overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
              <Package className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <h2 className="font-bold text-gray-900 text-base">Tambah Produk Baru</h2>
              <p className="text-xs text-gray-400">
                {step === 1 ? "1. Info Dasar" : step === 2 ? "2. Satuan & Harga" : "3. Konfirmasi"}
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
            {([1, 2, 3] as const).map((s, i) => (
              <React.Fragment key={s}>
                <div className={`flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                  step === s ? "text-green-600" : step > s ? "text-gray-400" : "text-gray-300"
                }`}>
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                    step === s ? "bg-green-600 text-white" :
                    step > s ? "bg-green-100 text-green-600" : "bg-gray-100 text-gray-300"
                  }`}>
                    {step > s ? <CheckCircle className="w-3.5 h-3.5" /> : s}
                  </div>
                  <span className="hidden sm:inline">
                    {s === 1 ? "Info Dasar" : s === 2 ? "Satuan & Harga" : "Konfirmasi"}
                  </span>
                </div>
                {i < 2 && <div className="flex-1 h-px bg-gray-100" />}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto min-h-0">

          {step === 1 && (
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-semibold text-gray-700 block mb-1.5">
                    SKU <span className="text-red-500">*</span>
                  </label>
                  <input
                    value={form.sku}
                    onChange={e => set("sku", e.target.value.toUpperCase())}
                    placeholder="NPK-001"
                    className={`w-full h-10 rounded-xl border px-3 text-sm font-mono focus:outline-none focus:ring-2 transition-colors ${
                      errors.sku ? "border-red-300 focus:ring-red-400" : "border-gray-200 focus:ring-green-500"
                    }`}
                  />
                  {errors.sku && <p className="mt-1 text-xs text-red-500">{errors.sku}</p>}
                </div>
                <div>
                  <label className="text-sm font-semibold text-gray-700 block mb-1.5">
                    Barcode <span className="text-gray-400 font-normal">(opsional)</span>
                  </label>
                  <input
                    value={form.barcode}
                    onChange={e => set("barcode", e.target.value)}
                    placeholder="8990123001234"
                    className="w-full h-10 rounded-xl border border-gray-200 px-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-green-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-sm font-semibold text-gray-700 block mb-1.5">
                  Nama Produk <span className="text-red-500">*</span>
                </label>
                <input
                  value={form.name}
                  onChange={e => set("name", e.target.value)}
                  placeholder="cth. Pupuk NPK Phonska 50kg"
                  className={`w-full h-10 rounded-xl border px-3 text-sm focus:outline-none focus:ring-2 transition-colors ${
                    errors.name ? "border-red-300 focus:ring-red-400" : "border-gray-200 focus:ring-green-500"
                  }`}
                />
                {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name}</p>}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-semibold text-gray-700 block mb-1.5">
                    Kategori <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={form.category_id}
                    onChange={e => set("category_id", e.target.value)}
                    className={`w-full h-10 rounded-xl border px-3 text-sm bg-white focus:outline-none focus:ring-2 transition-colors ${
                      errors.category_id ? "border-red-300 focus:ring-red-400" : "border-gray-200 focus:ring-green-500"
                    }`}
                  >
                    <option value="">— Pilih Kategori —</option>
                    {categories.map(c => (
                      <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
                    ))}
                  </select>
                  {errors.category_id && <p className="mt-1 text-xs text-red-500">{errors.category_id}</p>}
                </div>
                <div>
                  <label className="text-sm font-semibold text-gray-700 block mb-1.5">Jenis</label>
                  <select
                    value={form.type}
                    onChange={e => set("type", e.target.value)}
                    className="w-full h-10 rounded-xl border border-gray-200 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
                  >
                    {Object.entries(PRODUCT_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-semibold text-gray-700 block mb-1.5">
                    Satuan Dasar <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={form.base_unit_id}
                    onChange={e => setBaseUnit(e.target.value)}
                    className={`w-full h-10 rounded-xl border px-3 text-sm bg-white focus:outline-none focus:ring-2 transition-colors ${
                      errors.base_unit_id ? "border-red-300 focus:ring-red-400" : "border-gray-200 focus:ring-green-500"
                    }`}
                  >
                    <option value="">— Pilih Satuan —</option>
                    {units.map(u => (
                      <option key={u.id} value={u.id}>{u.name} ({u.symbol})</option>
                    ))}
                  </select>
                  {errors.base_unit_id && <p className="mt-1 text-xs text-red-500">{errors.base_unit_id}</p>}
                  <p className="mt-1 text-xs text-gray-400">Stok disimpan dalam satuan ini</p>
                </div>
                <div>
                  <label className="text-sm font-semibold text-gray-700 block mb-1.5">
                    Harga Modal / {baseUnitName}
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">Rp</span>
                    <input
                      type="number"
                      min="0"
                      value={form.avg_cost}
                      onChange={e => set("avg_cost", e.target.value)}
                      placeholder="0"
                      className="w-full h-10 rounded-xl border border-gray-200 pl-8 pr-3 text-sm text-right focus:outline-none focus:ring-2 focus:ring-green-500"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-semibold text-gray-700 block mb-1.5">
                    Stok Minimum ({baseUnitName})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.min_stock}
                    onChange={e => set("min_stock", e.target.value)}
                    className="w-full h-10 rounded-xl border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                  />
                  <p className="mt-1 text-xs text-gray-400">Peringatan stok rendah saat di bawah nilai ini</p>
                </div>
                <div>
                  <label className="text-sm font-semibold text-gray-700 block mb-1.5">
                    Lokasi Rak <span className="text-gray-400 font-normal">(opsional)</span>
                  </label>
                  <input
                    value={form.rack_location}
                    onChange={e => set("rack_location", e.target.value)}
                    placeholder="cth. A-01, Gudang Kiri"
                    className="w-full h-10 rounded-xl border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                  />
                </div>
              </div>

              {form.type === "pestisida" && (
                <div className="grid grid-cols-2 gap-4 p-4 bg-orange-50 rounded-2xl border border-orange-100">
                  <div>
                    <label className="text-sm font-semibold text-orange-700 block mb-1.5">No. Registrasi</label>
                    <input
                      value={form.registration_number}
                      onChange={e => set("registration_number", e.target.value)}
                      placeholder="RI-001/2026"
                      className="w-full h-10 rounded-xl border border-orange-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-semibold text-orange-700 block mb-1.5">Bahan Aktif</label>
                    <input
                      value={form.active_ingredient}
                      onChange={e => set("active_ingredient", e.target.value)}
                      placeholder="cth. Glifosat 480 g/L"
                      className="w-full h-10 rounded-xl border border-orange-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="text-sm font-semibold text-gray-700 block mb-1.5">
                  Deskripsi <span className="text-gray-400 font-normal">(opsional)</span>
                </label>
                <textarea
                  value={form.description}
                  onChange={e => set("description", e.target.value)}
                  rows={2}
                  placeholder="Deskripsi singkat produk..."
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 resize-none"
                />
              </div>

              <div className={`flex items-start gap-3 p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                form.is_subsidized
                  ? "border-red-400 bg-red-50"
                  : "border-gray-100 bg-gray-50 hover:border-gray-200"
              }`}
                onClick={() => set("is_subsidized", !form.is_subsidized)}
              >
                <div className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 mt-0.5 border-2 transition-all ${
                  form.is_subsidized ? "bg-red-500 border-red-500" : "border-gray-300"
                }`}>
                  {form.is_subsidized && <CheckCircle className="w-3.5 h-3.5 text-white" />}
                </div>
                <div>
                  <p className={`text-sm font-semibold ${form.is_subsidized ? "text-red-700" : "text-gray-700"}`}>
                    Produk Bersubsidi
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Centang jika ini pupuk/produk bersubsidi pemerintah.
                    Produk bersubsidi <strong>tidak dapat dijual, dibeli, atau disesuaikan</strong> stoknya.
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="p-6 space-y-4">
              <div className="flex items-start gap-3 p-3 bg-blue-50 border border-blue-100 rounded-xl text-xs text-blue-700">
                <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>
                  Satuan dasar sudah ditambahkan otomatis. Tambahkan satuan lain seperti <strong>Sak</strong> atau <strong>Bungkus</strong>
                  dengan faktor konversi ke satuan dasar ({selectedUnit?.name ?? "—"}).
                </span>
              </div>

              <div className="space-y-3">
                {form.unitRows.map((row, i) => {
                  const unitName = units.find(u => u.id === row.unitId)?.name ?? "";
                  return (
                    <div key={row.id} className={`rounded-2xl p-4 border space-y-3 ${
                      row.isBase ? "bg-green-50 border-green-200" : "bg-gray-50 border-gray-100"
                    }`}>
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-bold uppercase tracking-wide ${
                          row.isBase ? "text-green-600" : "text-gray-400"
                        }`}>
                          {row.isBase ? "⭐ Satuan Dasar" : `Satuan Tambahan #${i}`}
                        </span>
                        {!row.isBase && (
                          <button
                            onClick={() => removeUnitRow(row.id)}
                            className="p-1 hover:bg-red-100 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-red-400" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <label className="text-xs font-medium text-gray-500 block mb-1">Satuan</label>
                          {row.isBase ? (
                            <div className="h-10 rounded-xl bg-green-100 border border-green-200 px-3 flex items-center text-sm font-semibold text-green-700">
                              {selectedUnit?.name ?? "—"} ({selectedUnit?.symbol ?? "—"})
                            </div>
                          ) : (
                            <select
                              value={row.unitId}
                              onChange={e => updateUnitRow(row.id, { unitId: e.target.value })}
                              className={`w-full h-10 rounded-xl border px-2 text-sm bg-white focus:outline-none focus:ring-2 transition-colors ${
                                errors[`unit_${i}`] ? "border-red-300 focus:ring-red-400" : "border-gray-200 focus:ring-green-500"
                              }`}
                            >
                              <option value="">— Pilih —</option>
                              {units
                                .filter(u => u.id !== form.base_unit_id)
                                .map(u => <option key={u.id} value={u.id}>{u.name} ({u.symbol})</option>)}
                            </select>
                          )}
                          {errors[`unit_${i}`] && <p className="mt-1 text-xs text-red-500">{errors[`unit_${i}`]}</p>}
                        </div>

                        <div>
                          <label className="text-xs font-medium text-gray-500 block mb-1">
                            {row.isBase ? "Faktor" : `1 ${unitName || "satuan"} = ? ${selectedUnit?.symbol ?? "unit"}`}
                          </label>
                          {row.isBase ? (
                            <div className="h-10 rounded-xl bg-green-100 border border-green-200 px-3 flex items-center text-sm font-semibold text-green-700">
                              1 (satuan dasar)
                            </div>
                          ) : (
                            <input
                              type="number"
                              min="0.0001"
                              step="0.0001"
                              value={row.factorToBase}
                              onChange={e => updateUnitRow(row.id, { factorToBase: e.target.value })}
                              placeholder="cth. 50"
                              className={`w-full h-10 rounded-xl border px-3 text-sm text-right focus:outline-none focus:ring-2 transition-colors ${
                                errors[`factor_${i}`] ? "border-red-300 focus:ring-red-400" : "border-gray-200 focus:ring-green-500"
                              }`}
                            />
                          )}
                          {errors[`factor_${i}`] && <p className="mt-1 text-xs text-red-500">{errors[`factor_${i}`]}</p>}
                        </div>

                        <div>
                          <label className="text-xs font-medium text-gray-500 block mb-1">
                            Harga Jual / {row.isBase ? (selectedUnit?.symbol ?? "unit") : (unitName || "satuan")}
                          </label>
                          <div className="relative">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400">Rp</span>
                            <input
                              type="number"
                              min="0"
                              value={row.cashPrice}
                              onChange={e => updateUnitRow(row.id, { cashPrice: e.target.value })}
                              placeholder="0"
                              className={`w-full h-10 rounded-xl border pl-7 pr-2 text-sm text-right focus:outline-none focus:ring-2 transition-colors ${
                                errors[`price_${i}`] ? "border-red-300 focus:ring-red-400" : "border-gray-200 focus:ring-green-500"
                              }`}
                            />
                          </div>
                          {errors[`price_${i}`] && <p className="mt-1 text-xs text-red-500">{errors[`price_${i}`]}</p>}
                        </div>
                      </div>

                      <div className="flex gap-4">
                        <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={row.sellable}
                            onChange={e => updateUnitRow(row.id, { sellable: e.target.checked })}
                            className="accent-green-600"
                          />
                          Bisa dijual
                        </label>
                        <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={row.purchasable}
                            onChange={e => updateUnitRow(row.id, { purchasable: e.target.checked })}
                            className="accent-green-600"
                          />
                          Bisa dibeli
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                onClick={addUnitRow}
                className="w-full border-2 border-dashed border-green-200 hover:border-green-400 hover:bg-green-50/50 rounded-2xl py-3 flex items-center justify-center gap-2 text-sm font-semibold text-green-600 hover:text-green-700 transition-all"
              >
                <Plus className="w-4 h-4" /> Tambah Satuan Lain (cth. Sak, Bungkus)
              </button>
            </div>
          )}

          {step === 3 && (
            <div className="p-6 space-y-4">
              <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-2xl p-5 border border-green-100">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center shadow-sm">
                    <Sprout className="w-6 h-6 text-green-600" />
                  </div>
                  <div>
                    <p className="font-bold text-gray-900">{form.name}</p>
                    <p className="text-xs text-gray-500 font-mono">{form.sku}</p>
                  </div>
                  {form.is_subsidized && (
                    <Badge variant="subsidized" className="ml-auto">Subsidi</Badge>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {[
                    { label: "Kategori", value: categories.find(c => c.id === form.category_id)?.name ?? "—" },
                    { label: "Jenis", value: PRODUCT_TYPE_LABELS[form.type] ?? form.type },
                    { label: "Satuan Dasar", value: units.find(u => u.id === form.base_unit_id)?.name ?? "—" },
                    { label: "Harga Modal", value: form.avg_cost ? `Rp ${parseInt(form.avg_cost).toLocaleString("id-ID")}` : "Rp 0" },
                    { label: "Stok Minimum", value: `${form.min_stock} ${selectedUnit?.symbol ?? "unit"}` },
                    { label: "Lokasi Rak", value: form.rack_location || "—" },
                  ].map(item => (
                    <div key={item.label} className="flex justify-between py-1.5 border-b border-green-100 last:border-0">
                      <span className="text-gray-500">{item.label}</span>
                      <span className="font-semibold text-gray-800">{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-sm font-semibold text-gray-600 mb-2">
                  Satuan &amp; Harga ({form.unitRows.filter(r => r.unitId).length})
                </p>
                <div className="space-y-2">
                  {form.unitRows.filter(r => r.unitId).map((row) => {
                    const u = units.find(u => u.id === row.unitId);
                    return (
                      <div key={row.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl text-sm">
                        <div className="flex items-center gap-2">
                          {row.isBase && <span className="text-xs bg-green-100 text-green-700 px-1.5 py-0.5 rounded font-medium">Dasar</span>}
                          <span className="font-medium">{u?.name} ({u?.symbol})</span>
                          {!row.isBase && (
                            <span className="text-xs text-gray-400">= {row.factorToBase} {selectedUnit?.symbol}</span>
                          )}
                        </div>
                        <span className="font-bold text-green-600">
                          {row.cashPrice ? `Rp ${parseInt(row.cashPrice).toLocaleString("id-ID")}` : "Rp 0"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {errors.submit && (
                <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
                  <AlertCircle className="w-5 h-5 flex-shrink-0" />
                  {errors.submit}
                </div>
              )}

              <div className="flex items-start gap-3 p-3 bg-blue-50 border border-blue-100 rounded-xl text-xs text-blue-700">
                <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
                Stok awal = 0 setelah produk disimpan. Tambahkan stok via <strong>Stok &amp; Gudang → Penyesuaian Stok</strong> atau buat
                pembelian dari supplier.
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 pt-4 border-t border-gray-100 flex gap-3 flex-shrink-0">
          {step === 1 && (
            <>
              <Button variant="outline" className="flex-1" onClick={onClose}>Batal</Button>
              <Button className="flex-1" onClick={() => { if (validateStep1()) setStep(2); }}>
                Atur Satuan &amp; Harga →
              </Button>
            </>
          )}
          {step === 2 && (
            <>
              <Button variant="outline" className="flex-1" onClick={() => setStep(1)}>← Kembali</Button>
              <Button className="flex-1" onClick={() => { if (validateStep2()) setStep(3); }}>
                Lihat Ringkasan →
              </Button>
            </>
          )}
          {step === 3 && (
            <>
              <Button variant="outline" className="flex-1" onClick={() => setStep(2)} disabled={saving}>← Kembali</Button>
              <Button className="flex-1" onClick={handleSave} loading={saving}>
                <CheckCircle className="w-4 h-4" /> Simpan Produk
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Export CSV helper ────────────────────────────────────────
function exportProductsCSV(products: Product[]) {
  const headers = ["SKU", "Nama", "Kategori", "Jenis", "Stok", "Satuan", "Harga Modal", "Harga Jual", "Nilai Stok", "Status"];
  const rows = products.map(p => {
    const mainUnit = p.product_units?.find(u => u.sellable && !u.is_base) || p.product_units?.find(u => u.is_base);
    return [
      p.sku,
      p.name,
      p.category_name ?? "",
      p.type,
      p.is_subsidized ? "" : String(p.current_stock),
      p.base_unit_symbol ?? "",
      p.is_subsidized ? "" : String(p.avg_cost),
      p.is_subsidized ? "" : String(mainUnit?.cash_price ?? 0),
      p.is_subsidized ? "" : String(p.stock_value),
      p.is_subsidized ? "Subsidi" : p.is_active ? "Aktif" : "Nonaktif",
    ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(",");
  });
  const csv = [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `produk-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Main Page ─────────────────────────────────────────────────
export default function ProductsPage() {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("list");
  const [showModal, setShowModal] = useState(false);

  // New modal states
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [editProduct, setEditProduct] = useState<Product | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const PAGE_SIZE = 20;

  const loadMasterData = useCallback(async () => {
    try {
      const [cats, unitList] = await Promise.all([
        fetchCategories(),
        fetchUnits(),
      ]);
      setCategories(cats);
      setUnits(unitList);
    } catch (err) {
      console.error("Failed to load master data:", err);
    }
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchProducts({
        search: search || undefined,
        category_id: categoryFilter !== "all" ? categoryFilter : undefined,
        type: typeFilter !== "all" ? typeFilter : undefined,
        page,
        page_size: PAGE_SIZE,
      });
      setProducts(res.data);
      setTotal(res.count);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, typeFilter, page]);

  useEffect(() => {
    loadMasterData();
  }, [loadMasterData]);

  useEffect(() => {
    const t = setTimeout(loadProducts, 300);
    return () => clearTimeout(t);
  }, [loadProducts]);

  function handleOpenModal() {
    if (categories.length === 0 || units.length === 0) {
      loadMasterData().then(() => setShowModal(true));
    } else {
      setShowModal(true);
    }
  }

  function handleSaved(product: Product) {
    setProducts(prev => [product, ...prev]);
    setTotal(t => t + 1);
  }

  function handleEditSaved(updated: Product) {
    setProducts(prev => prev.map(p => p.id === updated.id ? updated : p));
    setToast(`Produk "${updated.name}" berhasil diperbarui.`);
    setEditProduct(null);
  }

  function handleArchive(product: Product) {
    setProducts(prev => prev.map(p =>
      p.id === product.id ? { ...p, is_active: false } : p
    ));
    setToast(`"${product.name}" telah diarsipkan (dinonaktifkan).`);
  }

  function handleImportClick() {
    fileInputRef.current?.click();
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      setToast(`File dipilih: ${file.name} — fitur import akan tersedia di versi berikutnya`);
    }
    // Reset input so same file can be picked again
    e.target.value = "";
  }

  const stats = {
    total,
    active: products.filter(p => p.is_active && !p.is_subsidized).length,
    lowStock: products.filter(p => !p.is_subsidized && getStockStatus(Number(p.current_stock), p.min_stock) === "low").length,
    outStock: products.filter(p => !p.is_subsidized && getStockStatus(Number(p.current_stock), p.min_stock) === "empty").length,
    subsidized: products.filter(p => p.is_subsidized).length,
  };

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <AppLayout
      title="Produk"
      subtitle={`${total} produk · ${stats.lowStock + stats.outStock} perlu restok`}
      headerActions={
        <div className="flex gap-2">
          {/* Hidden file input for CSV import */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={handleFileChange}
          />
          <Button variant="outline" size="sm" onClick={handleImportClick}>
            <Upload className="w-4 h-4" /> Import
          </Button>
          <Button variant="outline" size="sm" onClick={() => exportProductsCSV(products)}>
            <Download className="w-4 h-4" /> Export
          </Button>
          <Button size="sm" onClick={handleOpenModal}>
            <Plus className="w-4 h-4" /> Tambah Produk
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Stats */}
        <div className="grid grid-cols-5 gap-3">
          {[
            { label: "Total Produk", value: total, color: "text-gray-700", bg: "bg-gray-50" },
            { label: "Aktif", value: stats.active, color: "text-green-600", bg: "bg-green-50" },
            { label: "Stok Rendah", value: stats.lowStock, color: "text-amber-600", bg: "bg-amber-50" },
            { label: "Stok Habis", value: stats.outStock, color: "text-red-600", bg: "bg-red-50" },
            { label: "Subsidi", value: stats.subsidized, color: "text-purple-600", bg: "bg-purple-50" },
          ].map(s => (
            <div key={s.label} className={`${s.bg} rounded-xl p-3 text-center`}>
              <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
              <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Filters */}
        <Card className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <Input
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
              placeholder="Cari nama, SKU, atau barcode..."
              prefix={<Search className="w-4 h-4" />}
              wrapperClassName="flex-1"
            />
            <select
              value={categoryFilter}
              onChange={e => { setCategoryFilter(e.target.value); setPage(1); }}
              className="h-10 rounded-xl border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 bg-white"
            >
              <option value="all">Semua Kategori</option>
              {categories.map(c => (
                <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
              ))}
            </select>
            <select
              value={typeFilter}
              onChange={e => { setTypeFilter(e.target.value); setPage(1); }}
              className="h-10 rounded-xl border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 bg-white"
            >
              <option value="all">Semua Jenis</option>
              {Object.entries(PRODUCT_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            <div className="flex border border-gray-200 rounded-xl overflow-hidden">
              <button
                onClick={() => setViewMode("list")}
                className={`p-2.5 ${viewMode === "list" ? "bg-green-600 text-white" : "text-gray-500 hover:bg-gray-50"}`}
              >
                <List className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode("grid")}
                className={`p-2.5 ${viewMode === "grid" ? "bg-green-600 text-white" : "text-gray-500 hover:bg-gray-50"}`}
              >
                <Grid className="w-4 h-4" />
              </button>
            </div>
          </div>
        </Card>

        {/* Loading skeleton */}
        {loading && (
          <Card className="p-5">
            <div className="space-y-4">
              {[1,2,3,4,5].map(i => (
                <div key={i} className="flex items-center gap-4 animate-pulse">
                  <div className="w-10 h-10 bg-gray-200 rounded-xl flex-shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-gray-200 rounded w-1/3" />
                    <div className="h-3 bg-gray-100 rounded w-1/4" />
                  </div>
                  <div className="h-6 w-20 bg-gray-100 rounded" />
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Products List */}
        {!loading && viewMode === "list" && (
          <Card className="p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Produk</th>
                    <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Jenis</th>
                    <th className="text-right px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Harga Jual</th>
                    <th className="text-right px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Stok</th>
                    <th className="text-right px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Nilai Stok</th>
                    <th className="text-center px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Status</th>
                    <th className="px-5 py-3.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {products.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-5 py-16 text-center text-gray-400">
                        <Package className="w-12 h-12 mx-auto mb-3 opacity-20" />
                        <p className="font-medium">Tidak ada produk ditemukan</p>
                        <Button size="sm" className="mt-4" onClick={handleOpenModal}>
                          <Plus className="w-4 h-4" /> Tambah Produk Pertama
                        </Button>
                      </td>
                    </tr>
                  )}
                  {products.map(product => {
                    const stockStatus = getStockStatus(Number(product.current_stock), product.min_stock);
                    const mainUnit = product.product_units?.find(u => u.sellable && !u.is_base)
                      || product.product_units?.find(u => u.is_base);
                    return (
                      <tr key={product.id} className={`hover:bg-gray-50 transition-colors group ${
                        stockStatus === "empty" && !product.is_subsidized ? "bg-red-50/30" :
                        stockStatus === "low" && !product.is_subsidized ? "bg-amber-50/20" : ""
                      }`}>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                              product.is_subsidized ? "bg-red-100" : "bg-gradient-to-br from-green-100 to-emerald-100"
                            }`}>
                              <Package className={`w-5 h-5 ${product.is_subsidized ? "text-red-500" : "text-green-600"}`} />
                            </div>
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-semibold text-gray-900">{product.name}</p>
                                {product.is_subsidized && <Badge variant="subsidized" size="sm">Subsidi</Badge>}
                              </div>
                              <p className="text-xs text-gray-400 font-mono mt-0.5">SKU: {product.sku}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <span className={`text-xs font-medium px-2 py-1 rounded-lg ${TYPE_COLORS[product.type] ?? "bg-gray-100 text-gray-700"}`}>
                            {PRODUCT_TYPE_LABELS[product.type] ?? product.type}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          {product.is_subsidized ? (
                            <span className="text-gray-400 text-xs">Tidak dijual</span>
                          ) : mainUnit ? (
                            <div>
                              <p className="font-semibold text-gray-900">{formatIDR(mainUnit.cash_price)}</p>
                              <p className="text-xs text-gray-400">/{mainUnit.unit_symbol}</p>
                            </div>
                          ) : "—"}
                        </td>
                        <td className="px-5 py-4 text-right">
                          {product.is_subsidized ? (
                            <span className="text-xs text-gray-400">—</span>
                          ) : (
                            <div>
                              <p className={`font-semibold ${
                                stockStatus === "empty" ? "text-red-600" :
                                stockStatus === "low" ? "text-amber-600" : "text-gray-900"
                              }`}>
                                {Number(product.current_stock).toLocaleString("id-ID")}
                              </p>
                              <p className="text-xs text-gray-400">{product.base_unit_symbol}</p>
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-4 text-right">
                          {product.is_subsidized ? "—" : (
                            <p className="font-semibold text-gray-700">{formatIDR(product.stock_value)}</p>
                          )}
                        </td>
                        <td className="px-5 py-4 text-center">
                          {product.is_subsidized ? (
                            <Badge variant="subsidized" dot>Subsidi</Badge>
                          ) : !product.is_active ? (
                            <Badge variant="gray" dot>Nonaktif</Badge>
                          ) : stockStatus === "empty" ? (
                            <Badge variant="danger" dot>Habis</Badge>
                          ) : stockStatus === "low" ? (
                            <Badge variant="warning" dot>Rendah</Badge>
                          ) : (
                            <Badge variant="success" dot>Aktif</Badge>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              title="Detail"
                              onClick={() => setDetailProduct(product)}
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              title="Edit"
                              onClick={() => setEditProduct(product)}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <MoreMenu product={product} onArchive={handleArchive} />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="p-4 border-t border-gray-100 flex items-center justify-between text-sm text-gray-500">
                <span>
                  {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} dari {total} produk
                </span>
                <div className="flex gap-1">
                  <button
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-40"
                  >‹</button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const p = Math.max(1, Math.min(totalPages - 4, page - 2)) + i;
                    return (
                      <button
                        key={p}
                        onClick={() => setPage(p)}
                        className={`px-3 py-1.5 rounded-lg ${p === page ? "bg-green-600 text-white" : "border border-gray-200 hover:bg-gray-50"}`}
                      >{p}</button>
                    );
                  })}
                  <button
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-40"
                  >›</button>
                </div>
              </div>
            )}
          </Card>
        )}

        {/* Products Grid */}
        {!loading && viewMode === "grid" && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {products.map(product => {
              const stockStatus = getStockStatus(Number(product.current_stock), product.min_stock);
              const mainUnit = product.product_units?.find(u => u.sellable && !u.is_base)
                || product.product_units?.find(u => u.is_base);
              return (
                <Card key={product.id} hover className="p-4 relative overflow-hidden">
                  {product.is_subsidized && <div className="absolute inset-0 bg-red-500/5 pointer-events-none" />}
                  <div className={`absolute top-0 inset-x-0 h-1 bg-gradient-to-r ${
                    product.is_subsidized ? "from-red-400 to-rose-500" : "from-green-400 to-emerald-500"
                  }`} />
                  <div className="pt-1">
                    <div className="w-12 h-12 bg-gradient-to-br from-green-50 to-emerald-100 rounded-xl flex items-center justify-center mb-3">
                      <Package className="w-6 h-6 text-green-600" />
                    </div>
                    <p className="font-semibold text-gray-900 text-sm leading-tight line-clamp-2 mb-1">{product.name}</p>
                    <p className="text-xs text-gray-400 font-mono mb-3">{product.sku}</p>
                    {mainUnit && !product.is_subsidized && (
                      <p className="text-lg font-bold text-green-600 mb-2">{formatIDR(mainUnit.cash_price)}</p>
                    )}
                    <div className="flex items-center justify-between">
                      <Badge
                        variant={product.is_subsidized ? "subsidized" : !product.is_active ? "gray" :
                          stockStatus === "empty" ? "danger" : stockStatus === "low" ? "warning" : "success"}
                        dot size="sm"
                      >
                        {product.is_subsidized ? "Subsidi" : !product.is_active ? "Nonaktif" :
                          stockStatus === "empty" ? "Habis" : stockStatus === "low" ? "Rendah" : "Aktif"}
                      </Badge>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setDetailProduct(product)}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setEditProduct(product)}
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}

            {/* Add card */}
            <div
              onClick={handleOpenModal}
              className="border-2 border-dashed border-gray-200 hover:border-green-300 hover:bg-green-50/30 rounded-2xl p-4 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all group min-h-[160px]"
            >
              <div className="w-12 h-12 bg-gray-100 group-hover:bg-green-100 rounded-xl flex items-center justify-center transition-colors">
                <Plus className="w-6 h-6 text-gray-400 group-hover:text-green-600" />
              </div>
              <p className="text-sm font-semibold text-gray-400 group-hover:text-green-600">Tambah Produk</p>
            </div>
          </div>
        )}
      </div>

      {/* Add Product Modal */}
      {showModal && (
        <AddProductModal
          categories={categories}
          units={units}
          onClose={() => setShowModal(false)}
          onSaved={handleSaved}
        />
      )}

      {/* Detail Modal */}
      {detailProduct && (
        <DetailProductModal
          product={detailProduct}
          onClose={() => setDetailProduct(null)}
        />
      )}

      {/* Edit Modal */}
      {editProduct && (
        <EditProductModal
          product={editProduct}
          onClose={() => setEditProduct(null)}
          onSaved={handleEditSaved}
        />
      )}

      {/* Toast */}
      {toast && <Toast message={toast} onDismiss={() => setToast(null)} />}
    </AppLayout>
  );
}
