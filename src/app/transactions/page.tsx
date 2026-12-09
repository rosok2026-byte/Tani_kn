"use client";

import React, { useState, useRef, useEffect } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { formatIDR, formatDateTime, formatDate, PAYMENT_METHOD_LABELS } from "@/lib/utils";
import { fetchSales, voidSale as voidSaleRequest, type SaleRow } from "@/lib/api";
import type { Sale, SaleItem, SalePayment } from "@/types";
import {
  Search, Eye, Printer, XCircle, Download, Star,
  CheckCircle, TrendingDown, X, User,
  Calendar, Hash, Banknote, AlertTriangle, Info,
  ArrowLeft, Receipt,
} from "lucide-react";

function mapSaleRow(row: SaleRow): Sale {
  return {
    id: row.id,
    number: row.number,
    customerId: row.customer_id ?? undefined,
    customerName: row.customer_name,
    priceType: row.price_type as Sale["priceType"],
    status: row.status as Sale["status"],
    items: (row.sale_items ?? []).map((item): SaleItem => ({
      id: item.id,
      productId: item.product_id,
      productName: item.product_name ?? "Produk",
      productSku: item.sku ?? "",
      unitId: item.unit_id,
      unitName: item.unit_name ?? "",
      quantity: item.quantity,
      conversionFactor: item.conversion_factor,
      baseQuantity: item.base_quantity,
      cashUnitPrice: item.cash_unit_price,
      creditUnitPrice: item.credit_unit_price,
      markupPercent: item.markup_percent,
      unitPriceApplied: item.unit_price_applied,
      discount: item.discount,
      lineTotal: item.line_total,
      unitCostSnapshot: item.unit_cost_snapshot,
    })),
    payments: (row.sale_payments ?? []).map((payment): SalePayment => ({
      id: payment.id,
      method: payment.method as SalePayment["method"],
      amount: payment.amount,
      reference: payment.reference ?? undefined,
      change: payment.change_given,
    })),
    subtotal: row.subtotal,
    discountTotal: row.discount_total,
    taxTotal: row.tax_total,
    total: row.total,
    paidTotal: row.paid_total,
    cashierId: "",
    cashierName: row.cashier_name || "—",
    voidedAt: row.voided_at ?? undefined,
    voidReason: row.void_reason ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.created_at,
  };
}

// ─── Modal Detail Transaksi ───────────────────────────────────
function DetailModal({ sale, onClose, onVoid, onPrint }: {
  sale: Sale;
  onClose: () => void;
  onVoid: (sale: Sale) => void;
  onPrint: (sale: Sale) => void;
}) {
  const isVoided = sale.status === "voided";
  const isCredit = sale.priceType === "credit";

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-xl flex flex-col max-h-[90vh] animate-slide-up overflow-hidden">

        {/* Header */}
        <div className={`px-6 py-5 flex items-center justify-between flex-shrink-0 ${
          isVoided ? "bg-red-50 border-b border-red-100" :
          isCredit ? "bg-orange-50 border-b border-orange-100" :
          "bg-green-50 border-b border-green-100"
        }`}>
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              isVoided ? "bg-red-100" : isCredit ? "bg-orange-100" : "bg-green-100"
            }`}>
              <Receipt className={`w-5 h-5 ${isVoided ? "text-red-500" : isCredit ? "text-orange-500" : "text-green-600"}`} />
            </div>
            <div>
              <p className="font-bold text-gray-900 font-mono text-sm">{sale.number}</p>
              <p className="text-xs text-gray-500">{formatDateTime(sale.createdAt)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant={isVoided ? "danger" : isCredit ? "warning" : "success"}
              dot
            >
              {isVoided ? "Void" : isCredit ? "Bon" : "Selesai"}
            </Badge>
            <button onClick={onClose} className="p-2 hover:bg-white/60 rounded-xl transition-colors ml-1">
              <X className="w-5 h-5 text-gray-400" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto min-h-0 p-6 space-y-5">

          {/* Info transaksi */}
          <div className="grid grid-cols-2 gap-3">
            {[
              { icon: <User className="w-4 h-4" />, label: "Pelanggan", value: sale.customerName || "Pelanggan Umum" },
              { icon: <User className="w-4 h-4" />, label: "Kasir", value: sale.cashierName },
              { icon: <Calendar className="w-4 h-4" />, label: "Tanggal", value: formatDate(sale.createdAt) },
              { icon: <Hash className="w-4 h-4" />, label: "Jenis", value: isCredit ? "Bon Kredit" : "Tunai" },
            ].map((item, i) => (
              <div key={i} className="bg-gray-50 rounded-xl p-3">
                <div className="flex items-center gap-1.5 text-gray-400 text-xs mb-1">
                  {item.icon} {item.label}
                </div>
                <p className="text-sm font-semibold text-gray-800">{item.value}</p>
              </div>
            ))}
          </div>

          {/* Void info */}
          {isVoided && (
            <div className="bg-red-50 border border-red-100 rounded-2xl p-4">
              <div className="flex items-center gap-2 text-red-700 mb-1">
                <XCircle className="w-4 h-4" />
                <p className="text-sm font-semibold">Transaksi Dibatalkan (Void)</p>
              </div>
              <p className="text-xs text-red-600">
                Oleh: {sale.voidedBy} · {sale.voidedAt ? formatDateTime(sale.voidedAt) : "—"}
              </p>
              {sale.voidReason && (
                <p className="text-xs text-red-600 mt-1">Alasan: {sale.voidReason}</p>
              )}
            </div>
          )}

          {/* Item list */}
          <div>
            <p className="text-sm font-semibold text-gray-600 mb-2">
              Item ({sale.items.length})
            </p>
            <div className="border border-gray-100 rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-gray-400 uppercase">Produk</th>
                    <th className="text-right px-4 py-2.5 text-xs font-semibold text-gray-400 uppercase">Qty</th>
                    <th className="text-right px-4 py-2.5 text-xs font-semibold text-gray-400 uppercase">Harga</th>
                    <th className="text-right px-4 py-2.5 text-xs font-semibold text-gray-400 uppercase">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {sale.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-gray-800 text-xs">{item.productName}</p>
                        <p className="text-xs text-gray-400 font-mono">{item.productSku}</p>
                      </td>
                      <td className="px-4 py-3 text-right text-xs">
                        <span className="font-semibold">{item.quantity}</span>
                        <span className="text-gray-400"> {item.unitName}</span>
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-gray-600">
                        {formatIDR(item.unitPriceApplied)}
                        {item.markupPercent && (
                          <p className="text-orange-500">+{item.markupPercent}% markup</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-gray-900 text-xs">
                        {formatIDR(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totals */}
          <div className="bg-gray-50 rounded-2xl p-4 space-y-2.5 text-sm">
            <div className="flex justify-between text-gray-500">
              <span>Subtotal</span>
              <span className="font-medium text-gray-700">{formatIDR(sale.subtotal)}</span>
            </div>
            {sale.discountTotal > 0 && (
              <div className="flex justify-between text-red-500">
                <span>Diskon</span>
                <span>-{formatIDR(sale.discountTotal)}</span>
              </div>
            )}
            {sale.taxTotal > 0 && (
              <div className="flex justify-between text-gray-500">
                <span>Pajak</span>
                <span>{formatIDR(sale.taxTotal)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-base border-t border-gray-200 pt-2.5 mt-2">
              <span>Total</span>
              <span className={isCredit ? "text-orange-600" : "text-green-600"}>{formatIDR(sale.total)}</span>
            </div>
          </div>

          {/* Pembayaran */}
          {!isCredit && sale.payments.length > 0 && (
            <div>
              <p className="text-sm font-semibold text-gray-600 mb-2">Pembayaran</p>
              <div className="space-y-2">
                {sale.payments.map((pay) => (
                  <div key={pay.id} className="flex items-center justify-between p-3 bg-green-50 rounded-xl text-sm">
                    <div className="flex items-center gap-2">
                      <Banknote className="w-4 h-4 text-green-600" />
                      <span className="font-medium text-gray-700">{PAYMENT_METHOD_LABELS[pay.method]}</span>
                      {pay.reference && <span className="text-xs text-gray-400 font-mono">{pay.reference}</span>}
                    </div>
                    <span className="font-bold text-green-700">{formatIDR(pay.amount)}</span>
                  </div>
                ))}
                {sale.payments[0]?.change && sale.payments[0].change > 0 && (
                  <div className="flex justify-between text-sm text-gray-500 px-3">
                    <span>Kembalian</span>
                    <span className="font-semibold">{formatIDR(sale.payments[0].change ?? 0)}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Info bon */}
          {isCredit && (
            <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4 text-sm">
              <div className="flex items-center gap-2 text-orange-700 mb-2">
                <Star className="w-4 h-4" />
                <p className="font-semibold">Transaksi Bon Musiman</p>
              </div>
              <p className="text-xs text-orange-600">
                Pembayaran dilakukan dalam periode pembayaran musim. Lihat detail cicilan di halaman Bon / Kredit.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 pt-4 border-t border-gray-100 flex gap-3 flex-shrink-0">
          <Button variant="outline" className="flex-1" onClick={onClose}>
            <ArrowLeft className="w-4 h-4" /> Tutup
          </Button>
          <Button variant="outline" className="flex-1" onClick={() => onPrint(sale)}>
            <Printer className="w-4 h-4" /> Cetak Struk
          </Button>
          {!isVoided && (
            <Button
              variant="destructive"
              className="flex-1"
              onClick={() => { onClose(); onVoid(sale); }}
            >
              <XCircle className="w-4 h-4" /> Void
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Modal Cetak Struk ────────────────────────────────────────
function PrintModal({ sale, onClose }: { sale: Sale; onClose: () => void }) {
  const printRef = useRef<HTMLDivElement>(null);
  const isCopy = sale.status === "voided";

  function handlePrint() {
    const content = printRef.current;
    if (!content) return;
    const printWindow = window.open("", "_blank", "width=400,height=700");
    if (!printWindow) return;
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Struk ${sale.number}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Courier New', monospace; font-size: 12px; padding: 10px; width: 300px; }
          .center { text-align: center; }
          .bold { font-weight: bold; }
          .large { font-size: 16px; }
          .small { font-size: 10px; }
          .divider { border-top: 1px dashed #000; margin: 6px 0; }
          .row { display: flex; justify-content: space-between; margin: 2px 0; }
          .total-row { display: flex; justify-content: space-between; font-weight: bold; font-size: 14px; border-top: 2px solid #000; padding-top: 4px; margin-top: 4px; }
          .void-stamp { text-align: center; border: 3px solid red; color: red; font-size: 20px; font-weight: bold; padding: 4px; margin: 8px 0; transform: rotate(-10deg); }
        </style>
      </head>
      <body>
        ${content.innerHTML}
        <script>window.onload = () => { window.print(); window.close(); }</script>
      </body>
      </html>
    `);
    printWindow.document.close();
  }

  const storeName = "Toko Pertanian Pak Budi";
  const storeAddress = "Jl. Raya Cianjur No. 15";

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm flex flex-col max-h-[90vh] animate-slide-up overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
              <Printer className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h2 className="font-bold text-gray-900 text-sm">Cetak Struk</h2>
              <p className="text-xs text-gray-400">{sale.number}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-xl transition-colors">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        {/* Preview */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="bg-white border-2 border-dashed border-gray-200 rounded-2xl p-4">
            {/* Konten struk yang akan dicetak */}
            <div ref={printRef} className="font-mono text-xs text-gray-800 space-y-1">
              {/* Header toko */}
              <div className="center bold large text-center text-sm font-bold">{storeName}</div>
              <div className="text-center text-xs text-gray-500">{storeAddress}</div>
              <div className="border-t border-dashed border-gray-300 my-2" />

              {/* Void stamp */}
              {sale.status === "voided" && (
                <div className="text-center border-2 border-red-500 text-red-600 font-black text-lg py-1 mb-2 rotate-[-5deg] inline-block w-full">
                  *** SALINAN - VOID ***
                </div>
              )}

              {/* Info transaksi */}
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">No:</span>
                <span className="font-semibold font-mono">{sale.number}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">Tanggal:</span>
                <span>{formatDateTime(sale.createdAt)}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">Kasir:</span>
                <span>{sale.cashierName}</span>
              </div>
              {sale.customerName && sale.customerName !== "Pelanggan Umum" && (
                <div className="flex justify-between text-xs">
                  <span className="text-gray-500">Pelanggan:</span>
                  <span>{sale.customerName}</span>
                </div>
              )}

              <div className="border-t border-dashed border-gray-300 my-2" />

              {/* Items */}
              {sale.items.map((item, i) => (
                <div key={i} className="mb-1.5">
                  <div className="text-xs font-semibold text-gray-800 leading-tight truncate">
                    {item.productName}
                  </div>
                  <div className="flex justify-between text-xs text-gray-600">
                    <span>{item.quantity} {item.unitName} × {formatIDR(item.unitPriceApplied)}</span>
                    <span className="font-semibold">{formatIDR(item.lineTotal)}</span>
                  </div>
                  {item.markupPercent && (
                    <div className="text-xs text-orange-500">  Bon (+{item.markupPercent}%)</div>
                  )}
                </div>
              ))}

              <div className="border-t border-dashed border-gray-300 my-2" />

              {/* Total */}
              {sale.discountTotal > 0 && (
                <div className="flex justify-between text-xs">
                  <span>Diskon</span>
                  <span>-{formatIDR(sale.discountTotal)}</span>
                </div>
              )}
              <div className="flex justify-between font-black text-sm border-t border-gray-800 pt-1 mt-1">
                <span>TOTAL</span>
                <span>{formatIDR(sale.total)}</span>
              </div>

              {/* Pembayaran */}
              {sale.payments.length > 0 && (
                <>
                  <div className="border-t border-dashed border-gray-300 my-2" />
                  {sale.payments.map((pay, i) => (
                    <div key={i} className="flex justify-between text-xs">
                      <span>{PAYMENT_METHOD_LABELS[pay.method]}</span>
                      <span>{formatIDR(pay.amount)}</span>
                    </div>
                  ))}
                  {(sale.payments[0]?.change ?? 0) > 0 && (
                    <div className="flex justify-between text-xs font-semibold">
                      <span>Kembalian</span>
                      <span>{formatIDR(sale.payments[0].change ?? 0)}</span>
                    </div>
                  )}
                </>
              )}

              {/* Bon info */}
              {sale.priceType === "credit" && (
                <>
                  <div className="border-t border-dashed border-gray-300 my-2" />
                  <div className="text-xs text-center text-orange-600 font-semibold">
                    ★ TRANSAKSI BON MUSIMAN ★
                  </div>
                  <div className="text-xs text-center text-gray-500">
                    Pembayaran pada periode musim
                  </div>
                </>
              )}

              <div className="border-t border-dashed border-gray-300 my-2" />
              <div className="text-center text-xs text-gray-400">Terima kasih atas kepercayaan Anda!</div>
              <div className="text-center text-xs text-gray-300 mt-1">Tani_Kun v2.0</div>
            </div>
          </div>

          {/* Pilih ukuran kertas */}
          <div className="mt-4 flex items-center gap-3">
            <p className="text-xs text-gray-500 flex-shrink-0">Ukuran kertas:</p>
            <div className="flex gap-2">
              {["58mm", "80mm"].map(w => (
                <label key={w} className="flex items-center gap-1.5 cursor-pointer">
                  <input type="radio" name="paper" defaultChecked={w === "80mm"} className="accent-green-600" />
                  <span className="text-sm font-medium text-gray-600">{w}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 pt-4 border-t border-gray-100 flex gap-3 flex-shrink-0">
          <Button variant="outline" className="flex-1" onClick={onClose}>Tutup</Button>
          <Button className="flex-1" onClick={handlePrint}>
            <Printer className="w-4 h-4" /> Cetak Sekarang
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Modal Void Transaksi ─────────────────────────────────────
function VoidModal({ sale, onClose, onConfirm }: {
  sale: Sale;
  onClose: () => void;
  onConfirm: (saleId: string, reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [customReason, setCustomReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const VOID_REASONS = [
    "Salah input produk",
    "Salah nominal harga",
    "Pelanggan membatalkan",
    "Transaksi duplikat",
    "Produk tidak tersedia",
    "Lainnya",
  ];

  const finalReason = reason === "Lainnya" ? customReason : reason;

  async function handleConfirm() {
    if (!finalReason.trim()) { setError("Alasan void wajib diisi"); return; }
    setSaving(true);
    setError("");
    try {
      await onConfirm(sale.id, finalReason);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Transaksi gagal dibatalkan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md animate-slide-up overflow-hidden">

        {/* Header merah */}
        <div className="bg-red-50 border-b border-red-100 px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-red-100 rounded-xl flex items-center justify-center">
              <XCircle className="w-5 h-5 text-red-500" />
            </div>
            <div>
              <h2 className="font-bold text-gray-900">Void Transaksi</h2>
              <p className="text-xs text-gray-500 font-mono">{sale.number}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-red-100 rounded-xl transition-colors">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          {/* Warning */}
          <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-2xl">
            <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-red-800">Void tidak dapat dibatalkan</p>
              <p className="text-xs text-red-600 mt-0.5">
                Stok akan dikembalikan dan pembayaran dibalikkan. Transaksi tetap tercatat sebagai void dalam audit.
              </p>
            </div>
          </div>

          {/* Info transaksi */}
          <div className="bg-gray-50 rounded-2xl p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Pelanggan</span>
              <span className="font-semibold">{sale.customerName || "Pelanggan Umum"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Total</span>
              <span className="font-bold text-gray-900">{formatIDR(sale.total)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Item</span>
              <span className="font-semibold">{sale.items.length} produk</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Waktu</span>
              <span className="text-gray-600">{formatDateTime(sale.createdAt)}</span>
            </div>
          </div>

          {/* Alasan */}
          <div>
            <label className="text-sm font-semibold text-gray-700 block mb-2">
              Alasan Void <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-2 mb-3">
              {VOID_REASONS.map(r => (
                <button
                  key={r}
                  onClick={() => { setReason(r); setError(""); }}
                  className={`text-left px-3 py-2.5 rounded-xl border-2 text-xs font-medium transition-all ${
                    reason === r
                      ? "border-red-400 bg-red-50 text-red-700"
                      : "border-gray-100 text-gray-600 hover:border-gray-200"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            {reason === "Lainnya" && (
              <textarea
                value={customReason}
                onChange={e => { setCustomReason(e.target.value); setError(""); }}
                placeholder="Tulis alasan void..."
                rows={2}
                className={`w-full rounded-xl border px-3 py-2 text-sm focus:outline-none focus:ring-2 resize-none transition-colors ${
                  error ? "border-red-300 focus:ring-red-400" : "border-gray-200 focus:ring-red-400"
                }`}
                autoFocus
              />
            )}
            {error && (
              <p className="mt-1.5 text-xs text-red-500 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> {error}
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 flex gap-3">
          <Button variant="outline" className="flex-1" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button
            className="flex-1 bg-red-500 hover:bg-red-600"
            loading={saving}
            onClick={handleConfirm}
            disabled={!reason}
          >
            <XCircle className="w-4 h-4" /> Konfirmasi Void
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────
export default function TransactionsPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

  const [detailSale, setDetailSale] = useState<Sale | null>(null);
  const [printSale, setPrintSale] = useState<Sale | null>(null);
  const [voidSale, setVoidSale] = useState<Sale | null>(null);

  // State lokal untuk sales (agar void langsung update UI)
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    fetchSales({ page_size: 100 })
      .then((result) => {
        if (active) setSales(result.data.map(mapSaleRow));
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : "Gagal memuat transaksi.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const filtered = sales.filter(s => {
    const matchSearch =
      s.number.toLowerCase().includes(search.toLowerCase()) ||
      (s.customerName && s.customerName.toLowerCase().includes(search.toLowerCase()));
    const matchStatus = statusFilter === "all" || s.status === statusFilter;
    const matchType = typeFilter === "all" || s.priceType === typeFilter;
    return matchSearch && matchStatus && matchType;
  });

  const totals = {
    completed: sales.filter(s => s.status === "completed").length,
    voided: sales.filter(s => s.status === "voided").length,
    credit: sales.filter(s => s.priceType === "credit" && s.status === "completed").length,
    totalSales: sales.filter(s => s.status === "completed").reduce((s, t) => s + t.total, 0),
  };

  async function handleVoidConfirm(saleId: string, reason: string) {
    await voidSaleRequest(saleId, reason);
    setSales(prev => prev.map(s =>
      s.id === saleId
        ? {
            ...s,
            status: "voided" as const,
            voidedBy: "Pak Budi Santoso",
            voidedAt: new Date().toISOString(),
            voidReason: reason,
          }
        : s
    ));
    setVoidSale(null);
  }

  return (
    <AppLayout
      title="Riwayat Transaksi"
      subtitle={`${totals.completed} selesai · ${totals.voided} void · ${totals.credit} bon`}
      headerActions={
        <Button variant="outline" size="sm" onClick={() => {
          const headers = ["No. Transaksi","Tanggal","Pelanggan","Kasir","Item","Total","Pembayaran","Status"];
          const rows = sales.map(s => [
            s.number,
            new Date(s.createdAt).toLocaleDateString("id-ID"),
            s.customerName || "Pelanggan Umum",
            s.cashierName,
            String(s.items.length),
            String(s.total),
            s.priceType === "credit" ? "Bon" : (s.payments[0]?.method ?? "-"),
            s.status === "completed" ? "Selesai" : "Void",
          ]);
          const csv = "\uFEFF" + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
          const a = document.createElement("a");
          a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
          a.download = `transaksi_${new Date().toISOString().slice(0,10)}.csv`;
          a.click();
        }}>
          <Download className="w-4 h-4" /> Export
        </Button>
      }
    >
      <div className="space-y-5">

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Transaksi Selesai", value: totals.completed, icon: <CheckCircle className="w-5 h-5" />, color: "text-green-600", bg: "bg-green-50" },
            { label: "Total Penjualan", value: formatIDR(totals.totalSales), icon: <TrendingDown className="w-5 h-5" />, color: "text-blue-600", bg: "bg-blue-50" },
            { label: "Transaksi Bon", value: totals.credit, icon: <Star className="w-5 h-5" />, color: "text-orange-600", bg: "bg-orange-50" },
            { label: "Void", value: totals.voided, icon: <XCircle className="w-5 h-5" />, color: "text-red-600", bg: "bg-red-50" },
          ].map(s => (
            <div key={s.label} className={`${s.bg} rounded-2xl p-4 flex items-center gap-3`}>
              <div className={s.color}>{s.icon}</div>
              <div>
                <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
                <p className="text-xs text-gray-500">{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Cari nomor atau nama pelanggan..."
            prefix={<Search className="w-4 h-4" />}
            wrapperClassName="flex-1"
          />
          <div className="flex gap-2">
            {[
              { key: "all", label: "Semua" },
              { key: "completed", label: "Selesai" },
              { key: "voided", label: "Void" },
            ].map(f => (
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
          <select
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
            className="h-10 rounded-xl border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 bg-white"
          >
            <option value="all">Semua Jenis</option>
            <option value="cash">Tunai</option>
            <option value="credit">Bon</option>
          </select>
        </div>

        {/* Table */}
        <Card className="p-0 overflow-hidden">
          {loading ? (
            <p role="status" className="py-16 text-center text-sm text-gray-500">Memuat transaksi...</p>
          ) : loadError ? (
            <p role="alert" className="py-16 text-center text-sm text-red-600">Transaksi gagal dimuat: {loadError}</p>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <Receipt className="w-12 h-12 mx-auto mb-3 opacity-20" />
              <p className="font-medium">Tidak ada transaksi ditemukan</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">No. Transaksi</th>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Pelanggan</th>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Kasir</th>
                  <th className="text-right px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Item</th>
                  <th className="text-right px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Total</th>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Pembayaran</th>
                  <th className="text-center px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Status</th>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Waktu</th>
                  <th className="px-5 py-3.5 text-center text-xs font-semibold text-gray-500 uppercase">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map(sale => (
                  <tr
                    key={sale.id}
                    className={`hover:bg-gray-50 transition-colors ${
                      sale.status === "voided" ? "opacity-60" : ""
                    }`}
                  >
                    <td className="px-5 py-4">
                      <p className="font-mono font-semibold text-gray-900 text-xs">{sale.number}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-medium text-gray-800">{sale.customerName || "Pelanggan Umum"}</p>
                    </td>
                    <td className="px-5 py-4 text-sm text-gray-600">{sale.cashierName}</td>
                    <td className="px-5 py-4 text-right font-medium text-gray-700">{sale.items.length}</td>
                    <td className="px-5 py-4 text-right font-bold text-gray-900">{formatIDR(sale.total)}</td>
                    <td className="px-5 py-4">
                      {sale.priceType === "credit" ? (
                        <Badge variant="warning" size="sm" dot>
                          <Star className="w-3 h-3 mr-0.5" /> Bon
                        </Badge>
                      ) : sale.payments[0] ? (
                        <Badge variant="gray" size="sm">
                          {PAYMENT_METHOD_LABELS[sale.payments[0].method]}
                        </Badge>
                      ) : "—"}
                    </td>
                    <td className="px-5 py-4 text-center">
                      <Badge variant={sale.status === "completed" ? "success" : "danger"} dot>
                        {sale.status === "completed" ? "Selesai" : "Void"}
                      </Badge>
                    </td>
                    <td className="px-5 py-4 text-xs text-gray-400">
                      {formatDateTime(sale.createdAt)}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-center gap-1">
                        {/* Tombol Detail */}
                        <button
                          onClick={() => setDetailSale(sale)}
                          className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-blue-50 hover:text-blue-600 text-gray-400 transition-colors"
                          title="Lihat Detail"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {/* Tombol Print */}
                        <button
                          onClick={() => setPrintSale(sale)}
                          className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-green-50 hover:text-green-600 text-gray-400 transition-colors"
                          title="Cetak Struk"
                        >
                          <Printer className="w-4 h-4" />
                        </button>

                        {/* Tombol Void */}
                        {sale.status === "completed" && (
                          <button
                            onClick={() => setVoidSale(sale)}
                            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-red-50 hover:text-red-600 text-gray-400 transition-colors"
                            title="Void Transaksi"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* Footer */}
          <div className="p-4 border-t border-gray-100 flex items-center justify-between text-sm text-gray-500">
            <span>Menampilkan {filtered.length} dari {sales.length} transaksi</span>
            <span className="font-semibold text-green-600">
              {formatIDR(filtered.filter(s => s.status === "completed").reduce((s, t) => s + t.total, 0))}
            </span>
          </div>
        </Card>
      </div>

      {/* Modal Detail */}
      {detailSale && (
        <DetailModal
          sale={detailSale}
          onClose={() => setDetailSale(null)}
          onVoid={(s) => { setDetailSale(null); setVoidSale(s); }}
          onPrint={(s) => { setDetailSale(null); setPrintSale(s); }}
        />
      )}

      {/* Modal Print */}
      {printSale && (
        <PrintModal
          sale={printSale}
          onClose={() => setPrintSale(null)}
        />
      )}

      {/* Modal Void */}
      {voidSale && (
        <VoidModal
          sale={voidSale}
          onClose={() => setVoidSale(null)}
          onConfirm={handleVoidConfirm}
        />
      )}
    </AppLayout>
  );
}
