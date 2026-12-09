"use client";

import React, { useState, useRef, useEffect } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { formatIDR, formatDate } from "@/lib/utils";
import { createPurchase, fetchProducts, fetchPurchases, fetchSuppliers, postPurchase, type Product as ApiProduct, type PurchaseRow, type SupplierRow } from "@/lib/api";
import type { Product, Purchase, PurchaseItem, Supplier } from "@/types";
import {
  Plus, Search, Eye, CheckCircle, Download, FileText,
  Store, ChevronRight, X, Trash2, AlertCircle, Info,
  ArrowLeft, ArrowRight, Truck, Package, ReceiptText,
  ShoppingBag, AlertTriangle, Printer, RotateCcw,
} from "lucide-react";

function mapProduct(row: ApiProduct): Product {
  return {
    id: row.id, sku: row.sku, barcode: row.barcode ?? undefined, name: row.name,
    categoryId: row.category_id, categoryName: row.category_name ?? "",
    type: row.type as Product["type"], isSubsidized: row.is_subsidized, isActive: row.is_active,
    baseUnitId: row.base_unit_id, baseUnitName: row.base_unit_name ?? "",
    baseUnitSymbol: row.base_unit_symbol ?? "",
    units: (row.product_units ?? []).map((unit) => ({
      unitId: unit.unit_id, unitName: unit.unit_name ?? "", unitSymbol: unit.unit_symbol ?? "",
      factorToBase: unit.factor_to_base, isBase: unit.is_base, sellable: unit.sellable,
      purchasable: unit.purchasable, cashPrice: unit.cash_price,
    })),
    avgCost: row.avg_cost, initialCost: row.avg_cost, minStock: row.min_stock,
    currentStock: row.current_stock, stockValue: row.stock_value, trackBatch: row.track_batch ?? false,
    createdAt: "", updatedAt: "",
  };
}

function mapSupplier(row: SupplierRow): Supplier {
  return {
    id: row.id, name: row.name, phone: row.phone ?? undefined,
    address: row.address ?? undefined, notes: row.notes ?? undefined,
    isActive: row.is_active, totalPurchases: 0, createdAt: row.created_at,
  };
}

function mapPurchase(row: PurchaseRow): Purchase {
  return {
    id: row.id, number: row.number, supplierId: row.supplier_id,
    supplierName: row.supplier_name ?? "", status: row.status as Purchase["status"],
    items: (row.purchase_items ?? []).map((item): PurchaseItem => ({
      id: item.id, productId: item.product_id, productName: item.product_name ?? "Produk",
      quantity: item.quantity, unitId: item.unit_id, unitName: item.unit_name ?? "",
      unitPrice: item.unit_price, discount: item.discount, lineTotal: item.line_total,
    })),
    subtotal: row.subtotal, discount: 0, additionalCost: row.additional_cost,
    total: row.total, invoiceNumber: row.invoice_number ?? undefined,
    invoiceDate: row.invoice_date ?? undefined, notes: row.notes ?? undefined,
    createdBy: row.created_by ?? "", postedAt: row.posted_at ?? undefined, createdAt: row.created_at,
  };
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface DraftItem {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  baseUnitSymbol: string;
  unitId: string;
  unitName: string;
  unitSymbol: string;
  factorToBase: number;
  quantity: string;
  unitPrice: string;
  discount: string;
  isSubsidized: boolean;
}

interface DraftPurchase {
  supplierId: string;
  invoiceNumber: string;
  invoiceDate: string;
  notes: string;
  items: DraftItem[];
  additionalCost: string;
}

type ModalStep = "supplier" | "items" | "summary" | "success";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function newItem(): DraftItem {
  return {
    id: `item-${Date.now()}-${Math.random()}`,
    productId: "",
    productName: "",
    productSku: "",
    baseUnitSymbol: "",
    unitId: "",
    unitName: "",
    unitSymbol: "",
    factorToBase: 1,
    quantity: "",
    unitPrice: "",
    discount: "0",
    isSubsidized: false,
  };
}

function calcItemTotal(item: DraftItem): number {
  const qty = parseFloat(item.quantity) || 0;
  const price = parseFloat(item.unitPrice) || 0;
  const disc = parseFloat(item.discount) || 0;
  return Math.max(0, (price - disc) * qty);
}

// ─── Step 1: Supplier ─────────────────────────────────────────────────────────

function StepSupplier({
  draft,
  setDraft,
  suppliers,
  onNext,
  onClose,
}: {
  draft: DraftPurchase;
  setDraft: React.Dispatch<React.SetStateAction<DraftPurchase>>;
  suppliers: Supplier[];
  onNext: () => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filtered = suppliers.filter(
    (s) =>
      s.isActive &&
      (search === "" || s.name.toLowerCase().includes(search.toLowerCase()))
  );

  function validate() {
    const e: Record<string, string> = {};
    if (!draft.supplierId) e.supplier = "Pilih supplier terlebih dahulu.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  const selected = suppliers.find((s) => s.id === draft.supplierId);

  return (
    <div className="flex flex-col h-full">
      <div className="p-6 flex-1 overflow-y-auto space-y-5">
        {/* Supplier picker */}
        <div>
          <label className="text-sm font-semibold text-gray-700 block mb-2">
            Pilih Supplier <span className="text-red-500">*</span>
          </label>
          <div className="relative mb-3">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama supplier..."
              className="w-full h-10 pl-9 pr-4 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>
          <div className="space-y-2 max-h-52 overflow-y-auto">
            {filtered.map((sup) => (
              <button
                key={sup.id}
                onClick={() => {
                  setDraft((d) => ({ ...d, supplierId: sup.id }));
                  setErrors({});
                }}
                className={`w-full flex items-center gap-3 p-3 rounded-xl border-2 text-left transition-all ${
                  draft.supplierId === sup.id
                    ? "border-green-500 bg-green-50"
                    : "border-gray-100 hover:border-gray-200 hover:bg-gray-50"
                }`}
              >
                <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center font-bold text-blue-700 flex-shrink-0">
                  {sup.name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-900 text-sm truncate">{sup.name}</p>
                  <p className="text-xs text-gray-400">
                    {sup.phone || "—"}{sup.address ? ` · ${sup.address}` : ""}
                  </p>
                </div>
                {draft.supplierId === sup.id && (
                  <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
                )}
              </button>
            ))}
          </div>
          {errors.supplier && (
            <p className="mt-2 text-xs text-red-500 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" /> {errors.supplier}
            </p>
          )}
        </div>

        {/* Invoice fields */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-semibold text-gray-700 block mb-1.5">
              No. Faktur Supplier <span className="text-gray-400 font-normal">(opsional)</span>
            </label>
            <input
              value={draft.invoiceNumber}
              onChange={(e) => setDraft((d) => ({ ...d, invoiceNumber: e.target.value }))}
              placeholder="INV/SUP/2026/0001"
              className="w-full h-10 rounded-xl border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>
          <div>
            <label className="text-sm font-semibold text-gray-700 block mb-1.5">
              Tanggal Faktur <span className="text-gray-400 font-normal">(opsional)</span>
            </label>
            <input
              type="date"
              value={draft.invoiceDate}
              onChange={(e) => setDraft((d) => ({ ...d, invoiceDate: e.target.value }))}
              className="w-full h-10 rounded-xl border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>
        </div>

        <div>
          <label className="text-sm font-semibold text-gray-700 block mb-1.5">
            Catatan <span className="text-gray-400 font-normal">(opsional)</span>
          </label>
          <textarea
            value={draft.notes}
            onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
            placeholder="Keterangan tambahan..."
            rows={2}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 resize-none"
          />
        </div>
      </div>

      <div className="p-6 border-t border-gray-100 flex gap-3">
        <Button variant="outline" className="flex-1" onClick={onClose}>
          Batal
        </Button>
        <Button
          className="flex-1"
          onClick={() => { if (validate()) onNext(); }}
        >
          Pilih Item <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}

// ─── Step 2: Items ────────────────────────────────────────────────────────────

function StepItems({
  draft,
  setDraft,
  products,
  onBack,
  onNext,
}: {
  draft: DraftPurchase;
  setDraft: React.Dispatch<React.SetStateAction<DraftPurchase>>;
  products: Product[];
  onBack: () => void;
  onNext: () => void;
}) {
  const [productSearch, setProductSearch] = useState("");
  const [showProductPicker, setShowProductPicker] = useState<string | null>(null); // item id
  const [errors, setErrors] = useState<Record<string, string>>({});

  const purchasableProducts = products.filter(
    (p) => !p.isSubsidized && p.isActive
  );

  const filteredProducts = purchasableProducts.filter(
    (p) =>
      productSearch === "" ||
      p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.sku.toLowerCase().includes(productSearch.toLowerCase())
  );

  function addItem() {
    setDraft((d) => ({ ...d, items: [...d.items, newItem()] }));
  }

  function removeItem(id: string) {
    setDraft((d) => ({ ...d, items: d.items.filter((i) => i.id !== id) }));
  }

  function updateItem(id: string, patch: Partial<DraftItem>) {
    setDraft((d) => ({
      ...d,
      items: d.items.map((i) => (i.id === id ? { ...i, ...patch } : i)),
    }));
  }

  function pickProduct(itemId: string, productId: string) {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    // Default to first purchasable unit
    const unit =
      product.units.find((u) => u.purchasable && !u.isBase) ||
      product.units.find((u) => u.isBase)!;
    updateItem(itemId, {
      productId: product.id,
      productName: product.name,
      productSku: product.sku,
      baseUnitSymbol: product.baseUnitSymbol,
      unitId: unit.unitId,
      unitName: unit.unitName,
      unitSymbol: unit.unitSymbol,
      factorToBase: unit.factorToBase,
      unitPrice: String(Math.round(unit.cashPrice * 0.85)), // suggest ~85% of sell price
      isSubsidized: product.isSubsidized,
    });
    setShowProductPicker(null);
    setProductSearch("");
  }

  function validate() {
    const e: Record<string, string> = {};
    if (draft.items.length === 0) {
      e.items = "Tambahkan minimal satu item.";
    }
    draft.items.forEach((item, i) => {
      if (!item.productId) e[`product_${i}`] = "Pilih produk.";
      if (!item.quantity || parseFloat(item.quantity) <= 0)
        e[`qty_${i}`] = "Jumlah harus > 0.";
      if (!item.unitPrice || parseFloat(item.unitPrice) <= 0)
        e[`price_${i}`] = "Harga beli harus > 0.";
    });
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  const subtotal = draft.items.reduce((s, i) => s + calcItemTotal(i), 0);
  const additionalCost = parseFloat(draft.additionalCost) || 0;
  const grandTotal = subtotal + additionalCost;

  return (
    <div className="flex flex-col h-full">
      <div className="p-6 flex-1 overflow-y-auto space-y-4">
        {errors.items && (
          <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600">
            <AlertCircle className="w-4 h-4 flex-shrink-0" /> {errors.items}
          </div>
        )}

        {/* Item rows */}
        <div className="space-y-3">
          {draft.items.map((item, index) => (
            <div
              key={item.id}
              className="bg-gray-50 rounded-2xl p-4 border border-gray-100 space-y-3"
            >
              {/* Row header */}
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">
                  Item #{index + 1}
                </span>
                <button
                  onClick={() => removeItem(item.id)}
                  className="p-1 hover:bg-red-100 rounded-lg transition-colors"
                >
                  <Trash2 className="w-4 h-4 text-red-400" />
                </button>
              </div>

              {/* Product picker */}
              <div className="relative">
                <button
                  onClick={() =>
                    setShowProductPicker(
                      showProductPicker === item.id ? null : item.id
                    )
                  }
                  className={`w-full flex items-center gap-3 h-11 px-3 rounded-xl border-2 text-left transition-all ${
                    item.productId
                      ? "border-green-300 bg-white"
                      : errors[`product_${index}`]
                      ? "border-red-300 bg-white"
                      : "border-dashed border-gray-300 bg-white hover:border-green-400"
                  }`}
                >
                  <Package className={`w-4 h-4 flex-shrink-0 ${item.productId ? "text-green-600" : "text-gray-300"}`} />
                  {item.productId ? (
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-800 truncate">{item.productName}</p>
                      <p className="text-xs text-gray-400 font-mono">{item.productSku}</p>
                    </div>
                  ) : (
                    <span className="text-sm text-gray-400">Klik untuk pilih produk…</span>
                  )}
                  {item.productId && (
                    <span className="text-xs text-gray-400 flex-shrink-0">{item.unitSymbol}</span>
                  )}
                </button>

                {/* Product dropdown */}
                {showProductPicker === item.id && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-xl border border-gray-200 shadow-xl z-30 overflow-hidden">
                    <div className="p-3 border-b border-gray-100">
                      <div className="relative">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                          autoFocus
                          value={productSearch}
                          onChange={(e) => setProductSearch(e.target.value)}
                          placeholder="Cari produk..."
                          className="w-full h-9 pl-9 pr-3 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                        />
                      </div>
                    </div>
                    <div className="max-h-52 overflow-y-auto">
                      {filteredProducts.length === 0 ? (
                        <div className="p-4 text-center text-sm text-gray-400">
                          Produk tidak ditemukan
                        </div>
                      ) : (
                        filteredProducts.map((p) => (
                          <button
                            key={p.id}
                            onClick={() => pickProduct(item.id, p.id)}
                            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-green-50 transition-colors text-left"
                          >
                            <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                              <Package className="w-4 h-4 text-green-600" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-gray-800 truncate">{p.name}</p>
                              <p className="text-xs text-gray-400">{p.sku} · {p.baseUnitSymbol}</p>
                            </div>
                            <span className="text-xs text-gray-400 flex-shrink-0">
                              Stok: {p.currentStock}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {errors[`product_${index}`] && (
                  <p className="mt-1 text-xs text-red-500 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {errors[`product_${index}`]}
                  </p>
                )}
              </div>

              {/* Qty, Unit, Price row */}
              <div className="grid grid-cols-3 gap-3">
                {/* Quantity */}
                <div>
                  <label className="text-xs font-medium text-gray-500 block mb-1">
                    Jumlah
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.0001"
                    value={item.quantity}
                    onChange={(e) => updateItem(item.id, { quantity: e.target.value })}
                    placeholder="0"
                    className={`w-full h-10 rounded-xl border px-3 text-sm font-semibold text-right focus:outline-none focus:ring-2 transition-colors ${
                      errors[`qty_${index}`]
                        ? "border-red-300 focus:ring-red-400"
                        : "border-gray-200 focus:ring-green-500"
                    }`}
                  />
                  {errors[`qty_${index}`] && (
                    <p className="mt-1 text-xs text-red-500">{errors[`qty_${index}`]}</p>
                  )}
                </div>

                {/* Unit selector */}
                <div>
                  <label className="text-xs font-medium text-gray-500 block mb-1">
                    Satuan
                  </label>
                  {item.productId ? (
                    <select
                      value={item.unitId}
                      onChange={(e) => {
                        const product = products.find((p) => p.id === item.productId);
                        const unit = product?.units.find((u) => u.unitId === e.target.value);
                        if (unit) {
                          updateItem(item.id, {
                            unitId: unit.unitId,
                            unitName: unit.unitName,
                            unitSymbol: unit.unitSymbol,
                            factorToBase: unit.factorToBase,
                          });
                        }
                      }}
                      className="w-full h-10 rounded-xl border border-gray-200 px-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 bg-white"
                    >
                      {products
                        .find((p) => p.id === item.productId)
                        ?.units.filter((u) => u.purchasable)
                        .map((u) => (
                          <option key={u.unitId} value={u.unitId}>
                            {u.unitName}
                          </option>
                        ))}
                    </select>
                  ) : (
                    <div className="w-full h-10 rounded-xl border border-gray-100 bg-gray-50 flex items-center px-3 text-sm text-gray-300">
                      —
                    </div>
                  )}
                </div>

                {/* Unit price */}
                <div>
                  <label className="text-xs font-medium text-gray-500 block mb-1">
                    Harga Beli / {item.unitSymbol || "satuan"}
                  </label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400">Rp</span>
                    <input
                      type="number"
                      min="0"
                      value={item.unitPrice}
                      onChange={(e) => updateItem(item.id, { unitPrice: e.target.value })}
                      placeholder="0"
                      className={`w-full h-10 rounded-xl border pl-7 pr-2 text-sm font-semibold text-right focus:outline-none focus:ring-2 transition-colors ${
                        errors[`price_${index}`]
                          ? "border-red-300 focus:ring-red-400"
                          : "border-gray-200 focus:ring-green-500"
                      }`}
                    />
                  </div>
                  {errors[`price_${index}`] && (
                    <p className="mt-1 text-xs text-red-500">{errors[`price_${index}`]}</p>
                  )}
                </div>
              </div>

              {/* Discount + subtotal row */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm text-gray-500">
                  <span className="text-xs">Diskon/unit:</span>
                  <div className="relative w-28">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400">Rp</span>
                    <input
                      type="number"
                      min="0"
                      value={item.discount}
                      onChange={(e) => updateItem(item.id, { discount: e.target.value })}
                      className="w-full h-8 rounded-lg border border-gray-200 pl-7 pr-2 text-xs text-right focus:outline-none focus:ring-2 focus:ring-green-500"
                    />
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs text-gray-400">Subtotal</span>
                  <p className="font-bold text-gray-900 text-base">
                    {formatIDR(calcItemTotal(item))}
                  </p>
                  {item.quantity && item.factorToBase > 1 && (
                    <p className="text-xs text-gray-400">
                      = {(parseFloat(item.quantity) * item.factorToBase).toFixed(2)} {item.baseUnitSymbol}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Add item button */}
        <button
          onClick={addItem}
          className="w-full border-2 border-dashed border-green-200 hover:border-green-400 hover:bg-green-50/50 rounded-2xl py-4 flex items-center justify-center gap-2 text-sm font-semibold text-green-600 hover:text-green-700 transition-all"
        >
          <Plus className="w-4 h-4" /> Tambah Item
        </button>

        {/* Additional cost */}
        <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-2xl">
          <div className="flex-1">
            <label className="text-sm font-semibold text-gray-700 block mb-1">
              Biaya Tambahan <span className="text-gray-400 font-normal">(ongkir, dll.)</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">Rp</span>
              <input
                type="number"
                min="0"
                value={draft.additionalCost}
                onChange={(e) => setDraft((d) => ({ ...d, additionalCost: e.target.value }))}
                placeholder="0"
                className="w-full h-10 rounded-xl border border-gray-200 pl-8 pr-3 text-sm text-right focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
          </div>
          <div className="text-right flex-shrink-0">
            <p className="text-xs text-gray-400 mb-0.5">Grand Total</p>
            <p className="text-xl font-bold text-green-600">{formatIDR(grandTotal)}</p>
            <p className="text-xs text-gray-400">{draft.items.length} item</p>
          </div>
        </div>

        {/* Subsidi warning */}
        <div className="flex items-start gap-2 p-3 bg-blue-50 border border-blue-100 rounded-xl text-xs text-blue-700">
          <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
          Produk bersubsidi tidak dapat dibeli. Hanya produk aktif non-subsidi yang tampil di daftar pilihan.
        </div>
      </div>

      <div className="p-6 border-t border-gray-100 flex gap-3">
        <Button variant="outline" className="flex-1" onClick={onBack}>
          <ArrowLeft className="w-4 h-4" /> Kembali
        </Button>
        <Button
          className="flex-1"
          onClick={() => { if (validate()) onNext(); }}
          disabled={draft.items.length === 0}
        >
          Lihat Ringkasan <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}

// ─── Step 3: Summary ──────────────────────────────────────────────────────────

function StepSummary({
  draft,
  suppliers,
  products,
  onBack,
  onConfirm,
  saving,
}: {
  draft: DraftPurchase;
  suppliers: Supplier[];
  products: Product[];
  onBack: () => void;
  onConfirm: (postNow: boolean) => void;
  saving: boolean;
}) {
  const supplier = suppliers.find((s) => s.id === draft.supplierId);
  const subtotal = draft.items.reduce((s, i) => s + calcItemTotal(i), 0);
  const additionalCost = parseFloat(draft.additionalCost) || 0;
  const grandTotal = subtotal + additionalCost;

  return (
    <div className="flex flex-col h-full">
      <div className="p-6 flex-1 overflow-y-auto space-y-4">
        {/* Supplier info */}
        <div className="flex items-center gap-4 p-4 bg-blue-50 rounded-2xl border border-blue-100">
          <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center font-bold text-blue-700 text-lg flex-shrink-0">
            {supplier?.name.charAt(0)}
          </div>
          <div>
            <p className="font-bold text-gray-900">{supplier?.name}</p>
            {draft.invoiceNumber && (
              <p className="text-xs text-gray-500 mt-0.5">
                Faktur: <span className="font-mono font-semibold">{draft.invoiceNumber}</span>
                {draft.invoiceDate && ` · ${formatDate(draft.invoiceDate)}`}
              </p>
            )}
            {draft.notes && (
              <p className="text-xs text-gray-400 mt-0.5 italic">{draft.notes}</p>
            )}
          </div>
        </div>

        {/* Items table */}
        <div className="border border-gray-100 rounded-2xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Produk</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500">Qty</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500">Harga</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {draft.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-gray-800 text-xs">{item.productName}</p>
                    <p className="text-xs text-gray-400 font-mono">{item.productSku}</p>
                  </td>
                  <td className="px-4 py-3 text-right text-xs">
                    <span className="font-semibold">{item.quantity}</span>
                    <span className="text-gray-400"> {item.unitSymbol}</span>
                    {item.factorToBase > 1 && (
                      <p className="text-gray-300">
                        = {(parseFloat(item.quantity) * item.factorToBase).toFixed(2)} {item.baseUnitSymbol}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right text-xs text-gray-600">
                    {formatIDR(parseFloat(item.unitPrice) || 0)}
                    {parseFloat(item.discount) > 0 && (
                      <p className="text-red-400">−{formatIDR(parseFloat(item.discount))}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-gray-900 text-xs">
                    {formatIDR(calcItemTotal(item))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="space-y-2 p-4 bg-gray-50 rounded-2xl">
          <div className="flex justify-between text-sm text-gray-600">
            <span>Subtotal</span>
            <span className="font-semibold">{formatIDR(subtotal)}</span>
          </div>
          {additionalCost > 0 && (
            <div className="flex justify-between text-sm text-gray-600">
              <span>Biaya Tambahan</span>
              <span className="font-semibold">+{formatIDR(additionalCost)}</span>
            </div>
          )}
          <div className="flex justify-between text-base font-bold text-gray-900 border-t border-gray-200 pt-2 mt-2">
            <span>Grand Total</span>
            <span className="text-green-600 text-lg">{formatIDR(grandTotal)}</span>
          </div>
        </div>

        {/* Stok impact preview */}
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
            Dampak Stok (jika diposting sekarang)
          </p>
          <div className="space-y-2">
            {draft.items.map((item) => {
              const product = products.find((p) => p.id === item.productId);
              const qty = parseFloat(item.quantity) || 0;
              const baseQty = qty * item.factorToBase;
              const newStock = (product?.currentStock || 0) + baseQty;
              return (
                <div key={item.id} className="flex items-center justify-between p-3 bg-green-50 rounded-xl border border-green-100">
                  <p className="text-xs font-semibold text-gray-700 truncate max-w-[180px]">
                    {item.productName}
                  </p>
                  <div className="flex items-center gap-2 text-xs flex-shrink-0">
                    <span className="text-gray-400">{product?.currentStock} {item.baseUnitSymbol}</span>
                    <ArrowRight className="w-3 h-3 text-gray-300" />
                    <span className="font-bold text-green-700">
                      {newStock.toFixed(2)} {item.baseUnitSymbol}
                    </span>
                    <span className="text-green-500 font-semibold">+{baseQty.toFixed(2)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-100 rounded-xl text-xs text-amber-700">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          Posting penerimaan akan menambah stok dan menghitung ulang biaya rata-rata produk.
          Tindakan ini tidak dapat dibatalkan kecuali dengan void.
        </div>
      </div>

      <div className="p-6 border-t border-gray-100 space-y-2">
        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" onClick={onBack} disabled={saving}>
            <ArrowLeft className="w-4 h-4" /> Kembali
          </Button>
          <Button
            variant="secondary"
            className="flex-1"
            onClick={() => onConfirm(false)}
            loading={saving}
          >
            <FileText className="w-4 h-4" /> Simpan Draft
          </Button>
        </div>
        <Button
          className="w-full"
          onClick={() => onConfirm(true)}
          loading={saving}
        >
          <Truck className="w-4 h-4" /> Posting & Tambah Stok Sekarang
        </Button>
      </div>
    </div>
  );
}

// ─── Step 4: Success ──────────────────────────────────────────────────────────

function StepSuccess({
  purchaseNumber,
  posted,
  itemCount,
  grandTotal,
  onClose,
  onNew,
}: {
  purchaseNumber: string;
  posted: boolean;
  itemCount: number;
  grandTotal: number;
  onClose: () => void;
  onNew: () => void;
}) {
  return (
    <div className="p-8 text-center flex flex-col items-center justify-center h-full">
      <div className={`w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-5 ${
        posted ? "bg-green-100" : "bg-blue-100"
      }`}>
        {posted
          ? <Truck className="w-12 h-12 text-green-500" />
          : <FileText className="w-12 h-12 text-blue-500" />}
      </div>
      <h3 className="text-2xl font-bold text-gray-900 mb-2">
        {posted ? "Stok Berhasil Ditambah!" : "Draft Tersimpan!"}
      </h3>
      <p className="text-gray-500 text-sm mb-6">
        {posted
          ? "Penerimaan barang diposting. Stok dan biaya rata-rata telah diperbarui."
          : "Pembelian disimpan sebagai draft. Posting saat barang tiba."}
      </p>

      <div className="bg-gray-50 rounded-2xl p-5 w-full text-left space-y-3 mb-6">
        <div className="flex justify-between text-sm">
          <span className="text-gray-400">No. Pembelian</span>
          <span className="font-mono font-bold text-gray-900">{purchaseNumber}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-gray-400">Jumlah Item</span>
          <span className="font-semibold text-gray-800">{itemCount} item</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-gray-400">Total</span>
          <span className="font-bold text-green-600">{formatIDR(grandTotal)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-gray-400">Status</span>
          <Badge variant={posted ? "success" : "info"} dot>
            {posted ? "Diterima" : "Draft"}
          </Badge>
        </div>
      </div>

      <div className="flex gap-3 w-full">
        <Button variant="outline" className="flex-1" onClick={onClose}>
          <Printer className="w-4 h-4" /> Cetak PO
        </Button>
        <Button className="flex-1" onClick={onNew}>
          <RotateCcw className="w-4 h-4" /> Pembelian Baru
        </Button>
      </div>
    </div>
  );
}

// ─── PostModal ────────────────────────────────────────────────────────────────

type PostModalPhase = "confirm" | "success" | "error";

function PostModal({
  purchase,
  products,
  onClose,
  onPosted,
}: {
  purchase: Purchase;
  products: Product[];
  onClose: () => void;
  onPosted: (purchaseId: string) => void;
}) {
  const [phase, setPhase] = useState<PostModalPhase>("confirm");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  async function handlePost() {
    setLoading(true);
    setErrorMsg("");
    try {
      await postPurchase(purchase.id);
      onPosted(purchase.id);
      setPhase("success");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan. Coba lagi.";
      setErrorMsg(msg);
      setPhase("error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh] animate-slide-up overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              phase === "success" ? "bg-green-100" : phase === "error" ? "bg-red-100" : "bg-amber-100"
            }`}>
              {phase === "success"
                ? <CheckCircle className="w-5 h-5 text-green-600" />
                : phase === "error"
                ? <AlertCircle className="w-5 h-5 text-red-600" />
                : <Truck className="w-5 h-5 text-amber-600" />}
            </div>
            <div>
              <h2 className="font-bold text-gray-900 text-base">
                {phase === "success"
                  ? "Penerimaan Diposting"
                  : phase === "error"
                  ? "Posting Gagal"
                  : "Posting Penerimaan Barang"}
              </h2>
              <p className="text-xs text-gray-400 font-mono">{purchase.number}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-xl transition-colors"
          >
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto min-h-0">
          {/* ── Confirm phase ── */}
          {phase === "confirm" && (
            <div className="p-6 space-y-5">
              {/* Supplier summary */}
              <div className="flex items-center gap-4 p-4 bg-blue-50 rounded-2xl border border-blue-100">
                <div className="w-11 h-11 bg-blue-100 rounded-xl flex items-center justify-center font-bold text-blue-700 text-lg flex-shrink-0">
                  {purchase.supplierName.charAt(0)}
                </div>
                <div>
                  <p className="font-bold text-gray-900">{purchase.supplierName}</p>
                  {purchase.invoiceNumber && (
                    <p className="text-xs text-gray-500 mt-0.5">
                      Faktur: <span className="font-mono font-semibold">{purchase.invoiceNumber}</span>
                      {purchase.invoiceDate && ` · ${formatDate(purchase.invoiceDate)}`}
                    </p>
                  )}
                </div>
              </div>

              {/* Items table */}
              <div className="border border-gray-100 rounded-2xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100">
                      <th className="text-left px-4 py-2.5 text-xs font-semibold text-gray-500">Produk</th>
                      <th className="text-right px-4 py-2.5 text-xs font-semibold text-gray-500">Qty</th>
                      <th className="text-right px-4 py-2.5 text-xs font-semibold text-gray-500">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {purchase.items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-gray-800 text-xs">{item.productName}</p>
                          <p className="text-xs text-gray-400">{item.unitName}</p>
                        </td>
                        <td className="px-4 py-3 text-right text-xs font-semibold">
                          {item.quantity} <span className="font-normal text-gray-400">{item.unitName}</span>
                        </td>
                        <td className="px-4 py-3 text-right text-xs font-bold text-gray-900">
                          {formatIDR(item.lineTotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals */}
              <div className="space-y-2 p-4 bg-gray-50 rounded-2xl">
                <div className="flex justify-between text-sm text-gray-600">
                  <span>Subtotal</span>
                  <span className="font-semibold">{formatIDR(purchase.subtotal)}</span>
                </div>
                {purchase.additionalCost > 0 && (
                  <div className="flex justify-between text-sm text-gray-600">
                    <span>Biaya Tambahan</span>
                    <span className="font-semibold">+{formatIDR(purchase.additionalCost)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold text-gray-900 border-t border-gray-200 pt-2">
                  <span>Grand Total</span>
                  <span className="text-green-600 text-lg">{formatIDR(purchase.total)}</span>
                </div>
              </div>

              {/* Stock impact preview */}
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                  Dampak Stok Setelah Posting
                </p>
                <div className="space-y-2">
                  {purchase.items.map((item) => {
                    const product = products.find((p) => p.id === item.productId);
                    // Determine how many base units this item adds
                    const unit = product?.units.find((u) => u.unitId === item.unitId);
                    const factor = unit?.factorToBase ?? 1;
                    const baseQtyAdded = item.quantity * factor;
                    const currentStock = product?.currentStock ?? 0;
                    const newStock = currentStock + baseQtyAdded;
                    const baseSymbol = product?.baseUnitSymbol ?? "";
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between p-3 bg-green-50 rounded-xl border border-green-100"
                      >
                        <p className="text-xs font-semibold text-gray-700 truncate max-w-[180px]">
                          {item.productName}
                        </p>
                        <div className="flex items-center gap-2 text-xs flex-shrink-0">
                          <span className="text-gray-400">{currentStock} {baseSymbol}</span>
                          <ArrowRight className="w-3 h-3 text-gray-300" />
                          <span className="font-bold text-green-700">{newStock.toFixed(2)} {baseSymbol}</span>
                          <span className="text-green-500 font-semibold">+{baseQtyAdded.toFixed(2)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Warning */}
              <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-100 rounded-xl text-xs text-amber-700">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                Posting akan menambah stok dan menghitung ulang biaya rata-rata produk.
                Tindakan ini tidak dapat dibatalkan kecuali dengan void.
              </div>
            </div>
          )}

          {/* ── Success phase ── */}
          {phase === "success" && (
            <div className="p-8 text-center flex flex-col items-center">
              <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-5">
                <Truck className="w-12 h-12 text-green-500" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-2">Stok Berhasil Ditambah!</h3>
              <p className="text-gray-500 text-sm mb-6">
                Penerimaan barang diposting. Stok dan biaya rata-rata telah diperbarui.
              </p>
              <div className="bg-gray-50 rounded-2xl p-5 w-full text-left space-y-3 mb-6">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">No. Pembelian</span>
                  <span className="font-mono font-bold text-gray-900">{purchase.number}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Supplier</span>
                  <span className="font-semibold text-gray-800">{purchase.supplierName}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Jumlah Item</span>
                  <span className="font-semibold text-gray-800">{purchase.items.length} item</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Total</span>
                  <span className="font-bold text-green-600">{formatIDR(purchase.total)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Status</span>
                  <Badge variant="success" dot>Diterima</Badge>
                </div>
              </div>
            </div>
          )}

          {/* ── Error phase ── */}
          {phase === "error" && (
            <div className="p-8 text-center flex flex-col items-center">
              <div className="w-24 h-24 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-5">
                <AlertCircle className="w-12 h-12 text-red-500" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-2">Posting Gagal</h3>
              <p className="text-gray-500 text-sm mb-4">
                Penerimaan barang tidak dapat diposting. Silakan coba lagi.
              </p>
              <div className="w-full p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 text-left mb-6">
                <p className="font-semibold mb-1 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" /> Detail Error
                </p>
                <p className="font-mono text-xs break-all">{errorMsg}</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-gray-100 flex-shrink-0">
          {phase === "confirm" && (
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={onClose} disabled={loading}>
                Batal
              </Button>
              <Button className="flex-1" onClick={handlePost} loading={loading}>
                <Truck className="w-4 h-4" /> Posting Sekarang
              </Button>
            </div>
          )}
          {phase === "success" && (
            <Button className="w-full" onClick={onClose}>
              Selesai
            </Button>
          )}
          {phase === "error" && (
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={onClose}>
                Tutup
              </Button>
              <Button
                className="flex-1"
                onClick={() => { setPhase("confirm"); setErrorMsg(""); }}
              >
                Coba Lagi
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Modal Shell ──────────────────────────────────────────────────────────────

function PurchaseModal({
  onClose,
  onSaved,
  products,
  suppliers,
}: {
  onClose: () => void;
  onSaved: (purchase: Purchase, posted: boolean) => void;
  products: Product[];
  suppliers: Supplier[];
}) {
  const [step, setStep] = useState<ModalStep>("supplier");
  const [saving, setSaving] = useState(false);
  const [savedPurchase, setSavedPurchase] = useState<Purchase | null>(null);
  const [wasPosted, setWasPosted] = useState(false);
  const [saveError, setSaveError] = useState("");

  const [draft, setDraft] = useState<DraftPurchase>({
    supplierId: "",
    invoiceNumber: "",
    invoiceDate: new Date().toISOString().slice(0, 10),
    notes: "",
    items: [newItem()],
    additionalCost: "0",
  });

  const STEP_LABELS: Record<ModalStep, string> = {
    supplier: "1. Supplier",
    items: "2. Item Barang",
    summary: "3. Ringkasan",
    success: "Selesai",
  };

  async function handleConfirm(postNow: boolean) {
    setSaving(true);
    setSaveError("");
    try {
      const subtotal = draft.items.reduce((s, i) => s + calcItemTotal(i), 0);
      const additionalCost = parseFloat(draft.additionalCost) || 0;
      const result = await createPurchase({
        supplier_id: draft.supplierId,
        invoice_number: draft.invoiceNumber || undefined,
        invoice_date: draft.invoiceDate || undefined,
        notes: draft.notes || undefined,
        additional_cost: additionalCost,
        items: draft.items.map((item) => ({
          product_id: item.productId,
          unit_id: item.unitId,
          quantity: parseFloat(item.quantity),
          unit_price: parseFloat(item.unitPrice),
          discount: parseFloat(item.discount) || 0,
        })),
      });
      if (postNow) await postPurchase(result.id);
      const now = new Date().toISOString();
      const purchase: Purchase = {
        id: result.id,
        number: result.number,
        supplierId: draft.supplierId,
        supplierName: suppliers.find((supplier) => supplier.id === draft.supplierId)?.name ?? "",
        status: postNow ? "posted" : "draft",
        items: draft.items.map((item, index) => ({
          id: `${result.id}-${index}`,
          productId: item.productId,
          productName: item.productName,
          quantity: parseFloat(item.quantity),
          unitId: item.unitId,
          unitName: item.unitName,
          unitPrice: parseFloat(item.unitPrice),
          discount: parseFloat(item.discount) || 0,
          lineTotal: calcItemTotal(item),
        })),
        subtotal,
        discount: 0,
        additionalCost,
        total: result.total,
        invoiceNumber: draft.invoiceNumber || undefined,
        invoiceDate: draft.invoiceDate || undefined,
        notes: draft.notes || undefined,
        createdBy: "",
        postedAt: postNow ? now : undefined,
        createdAt: now,
      };
      setSavedPurchase(purchase);
      setWasPosted(postNow);
      onSaved(purchase, postNow);
      setStep("success");
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Pembelian gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  function resetAndClose() {
    setStep("supplier");
    setDraft({
      supplierId: "",
      invoiceNumber: "",
      invoiceDate: new Date().toISOString().slice(0, 10),
      notes: "",
      items: [newItem()],
      additionalCost: "0",
    });
    setSavedPurchase(null);
    onClose();
  }

  const grandTotal =
    draft.items.reduce((s, i) => s + calcItemTotal(i), 0) +
    (parseFloat(draft.additionalCost) || 0);

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[90vh] animate-slide-up overflow-hidden">

        {/* Modal header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
              <ShoppingBag className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h2 className="font-bold text-gray-900 text-base">Pembelian Baru</h2>
              <p className="text-xs text-gray-400">{STEP_LABELS[step]}</p>
            </div>
          </div>
          <button
            onClick={resetAndClose}
            className="p-2 hover:bg-gray-100 rounded-xl transition-colors"
          >
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        {/* Step indicator */}
        {step !== "success" && (
          <div className="px-6 py-3 border-b border-gray-100 flex-shrink-0">
            <div className="flex items-center gap-2">
              {(["supplier", "items", "summary"] as ModalStep[]).map((s, i) => (
                <React.Fragment key={s}>
                  <div className={`flex items-center gap-1.5 text-xs font-semibold ${
                    step === s
                      ? "text-green-600"
                      : ["supplier", "items", "summary"].indexOf(step) > i
                      ? "text-gray-400"
                      : "text-gray-300"
                  }`}>
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      step === s
                        ? "bg-green-600 text-white"
                        : ["supplier", "items", "summary"].indexOf(step) > i
                        ? "bg-gray-200 text-gray-500"
                        : "bg-gray-100 text-gray-300"
                    }`}>
                      {["supplier", "items", "summary"].indexOf(step) > i
                        ? <CheckCircle className="w-3.5 h-3.5" />
                        : i + 1}
                    </div>
                    <span className="hidden sm:inline">
                      {s === "supplier" ? "Supplier" : s === "items" ? "Item" : "Ringkasan"}
                    </span>
                  </div>
                  {i < 2 && <div className="flex-1 h-px bg-gray-100" />}
                </React.Fragment>
              ))}
            </div>
          </div>
        )}

        {/* Step content */}
        <div className="flex-1 overflow-y-auto min-h-0">
          {saveError && <p role="alert" className="m-4 text-sm text-red-600">{saveError}</p>}
          {step === "supplier" && (
            <StepSupplier
              draft={draft}
              setDraft={setDraft}
              suppliers={suppliers}
              onNext={() => setStep("items")}
              onClose={resetAndClose}
            />
          )}
          {step === "items" && (
            <StepItems
              draft={draft}
              setDraft={setDraft}
              products={products}
              onBack={() => setStep("supplier")}
              onNext={() => setStep("summary")}
            />
          )}
          {step === "summary" && (
            <StepSummary
              draft={draft}
              suppliers={suppliers}
              products={products}
              onBack={() => setStep("items")}
              onConfirm={handleConfirm}
              saving={saving}
            />
          )}
          {step === "success" && savedPurchase && (
            <StepSuccess
              purchaseNumber={savedPurchase.number}
              posted={wasPosted}
              itemCount={savedPurchase.items.length}
              grandTotal={savedPurchase.total}
              onClose={resetAndClose}
              onNew={() => {
                setStep("supplier");
                setDraft({
                  supplierId: "",
                  invoiceNumber: "",
                  invoiceDate: new Date().toISOString().slice(0, 10),
                  notes: "",
                  items: [newItem()],
                  additionalCost: "0",
                });
                setSavedPurchase(null);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function PurchasesPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showModal, setShowModal] = useState(false);

  const [allPurchases, setAllPurchases] = useState<Purchase[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchPurchases({ page: 1 }),
      fetchProducts({ is_active: true, page_size: 1000 }),
      fetchSuppliers(),
    ])
      .then(([purchaseResult, productResult, supplierRows]) => {
        if (!active) return;
        setAllPurchases(purchaseResult.data.map(mapPurchase));
        setProducts(productResult.data.map(mapProduct));
        setSuppliers(supplierRows.map(mapSupplier));
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : "Gagal memuat pembelian.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  // PostModal state
  const [postTarget, setPostTarget] = useState<Purchase | null>(null);

  function handleSaved(purchase: Purchase, posted: boolean) {
    setAllPurchases((prev) => [purchase, ...prev]);
  }

  function handlePosted(purchaseId: string) {
    setAllPurchases((prev) =>
      prev.map((p) =>
        p.id === purchaseId
          ? { ...p, status: "posted" as const, postedAt: new Date().toISOString() }
          : p
      )
    );
  }

  const filtered = allPurchases.filter((p) => {
    const matchSearch =
      p.number.toLowerCase().includes(search.toLowerCase()) ||
      p.supplierName.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || p.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const totalPosted = allPurchases
    .filter((p) => p.status === "posted")
    .reduce((s, p) => s + p.total, 0);

  return (
    <AppLayout
      title="Pembelian"
      subtitle={`${allPurchases.length} transaksi · Total diterima ${formatIDR(totalPosted)}`}
      headerActions={
        <div className="flex gap-2">
          <Button variant="outline" size="sm">
            <Download className="w-4 h-4" /> Export
          </Button>
          <Button size="sm" onClick={() => setShowModal(true)}>
            <Plus className="w-4 h-4" /> Buat Pembelian
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {loading && <p role="status" className="text-sm text-gray-500">Memuat pembelian...</p>}
        {loadError && <p role="alert" className="text-sm text-red-600">Pembelian gagal dimuat: {loadError}</p>}
        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-blue-50 rounded-2xl p-4 flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
              <FileText className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{allPurchases.length}</p>
              <p className="text-sm text-gray-500">Total Pembelian</p>
            </div>
          </div>
          <div className="bg-green-50 rounded-2xl p-4 flex items-center gap-4">
            <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
              <CheckCircle className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <p className="text-xl font-bold text-gray-900">{formatIDR(totalPosted)}</p>
              <p className="text-sm text-gray-500">Telah Diterima</p>
            </div>
          </div>
          <div className="bg-purple-50 rounded-2xl p-4 flex items-center gap-4">
            <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
              <Store className="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{suppliers.length}</p>
              <p className="text-sm text-gray-500">Supplier Aktif</p>
            </div>
          </div>
        </div>

        {/* Suppliers Quick View */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900">Supplier</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {suppliers.map((sup) => (
              <div
                key={sup.id}
                className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl hover:bg-gray-100 cursor-pointer transition-colors"
              >
                <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center font-bold text-blue-700 text-sm flex-shrink-0">
                  {sup.name.charAt(0)}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-800 truncate">{sup.name}</p>
              <p className="text-xs text-gray-400">{sup.phone || sup.address || "Supplier aktif"}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor atau supplier..."
            prefix={<Search className="w-4 h-4" />}
            wrapperClassName="flex-1"
          />
          <div className="flex gap-2">
            {[
              { key: "all", label: "Semua" },
              { key: "draft", label: "Draft" },
              { key: "posted", label: "Diterima" },
              { key: "voided", label: "Void" },
            ].map((s) => (
              <button
                key={s.key}
                onClick={() => setStatusFilter(s.key)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                  statusFilter === s.key
                    ? "bg-green-600 text-white"
                    : "bg-white border border-gray-200 text-gray-500 hover:border-gray-300"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <Card className="p-0 overflow-hidden">
          {filtered.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <ShoppingBag className="w-12 h-12 mx-auto mb-3 opacity-20" />
              <p className="font-medium">Belum ada pembelian</p>
              <Button size="sm" className="mt-4" onClick={() => setShowModal(true)}>
                <Plus className="w-4 h-4" /> Buat Pembelian Pertama
              </Button>
            </div>
          ) : (
            <>
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">No. Pembelian</th>
                    <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Supplier</th>
                    <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">No. Faktur</th>
                    <th className="text-right px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Item</th>
                    <th className="text-right px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Total</th>
                    <th className="text-center px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Status</th>
                    <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Dibuat</th>
                    <th className="px-5 py-3.5"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filtered.map((purchase) => (
                      <tr
                        key={purchase.id}
                        className="hover:bg-gray-50 transition-colors group"
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <p className="font-mono font-semibold text-gray-900 text-xs">{purchase.number}</p>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center font-bold text-blue-700 text-xs flex-shrink-0">
                              {purchase.supplierName.charAt(0)}
                            </div>
                            <p className="font-medium text-gray-800 text-xs">{purchase.supplierName}</p>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-sm text-gray-600">
                          {purchase.invoiceNumber || "—"}
                          {purchase.invoiceDate && (
                            <p className="text-xs text-gray-400">{formatDate(purchase.invoiceDate)}</p>
                          )}
                        </td>
                        <td className="px-5 py-4 text-right font-medium text-gray-700">
                          {purchase.items.length}
                        </td>
                        <td className="px-5 py-4 text-right font-bold text-gray-900">
                          {formatIDR(purchase.total)}
                        </td>
                        <td className="px-5 py-4 text-center">
                          <Badge
                            variant={
                              purchase.status === "posted" ? "success" :
                              purchase.status === "voided" ? "danger" : "info"
                            }
                            dot
                          >
                            {purchase.status === "posted" ? "Diterima" :
                             purchase.status === "draft" ? "Draft" : "Void"}
                          </Badge>
                        </td>
                        <td className="px-5 py-4 text-xs text-gray-400">
                          <p>{purchase.createdBy}</p>
                          <p className="text-gray-300">{formatDate(purchase.createdAt)}</p>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button variant="ghost" size="icon-sm">
                              <Eye className="w-4 h-4" />
                            </Button>
                            {purchase.status === "draft" && (
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="text-green-600 hover:bg-green-50"
                                title="Posting penerimaan"
                                onClick={() => setPostTarget(purchase)}
                              >
                                <Truck className="w-4 h-4" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                  ))}
                </tbody>
              </table>
              <div className="p-4 border-t border-gray-100 text-sm text-gray-400">
                Menampilkan {filtered.length} dari {allPurchases.length} transaksi
              </div>
            </>
          )}
        </Card>
      </div>

      {/* Modal */}
      {showModal && (
        <PurchaseModal
          onClose={() => setShowModal(false)}
          onSaved={handleSaved}
          products={products}
          suppliers={suppliers}
        />
      )}

      {/* Post Modal */}
      {postTarget && (
        <PostModal
          purchase={postTarget}
          products={products}
          onClose={() => setPostTarget(null)}
          onPosted={(id) => {
            handlePosted(id);
          }}
        />
      )}
    </AppLayout>
  );
}
