"use client";

import React, { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { mockCreditSales, mockSeasons, mockCustomers } from "@/data/mockData";
import { formatIDR, formatDate } from "@/lib/utils";
import {
  Star, Calendar, Users, Wallet, TrendingUp, Plus, Search,
  Eye, CreditCard, AlertTriangle, CheckCircle, Clock, XCircle,
  Sprout, ChevronRight, X, Banknote, Smartphone, ArrowRight,
  Info, RotateCcw, Printer, ShieldOff, Shield, FileText,
  ChevronDown, AlertCircle,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────
type CreditStatus = "open" | "partial" | "paid" | "overdue" | "voided";

const STATUS_LABEL: Record<CreditStatus, string> = {
  open: "Belum Bayar", partial: "Sebagian", paid: "Lunas",
  overdue: "Jatuh Tempo", voided: "Dibatalkan",
};
const STATUS_BADGE: Record<CreditStatus, "warning"|"info"|"success"|"danger"|"gray"> = {
  open: "warning", partial: "info", paid: "success", overdue: "danger", voided: "gray",
};
const STATUS_ICON: Record<CreditStatus, React.ReactNode> = {
  open: <Clock className="w-4 h-4 text-amber-500" />,
  partial: <TrendingUp className="w-4 h-4 text-blue-500" />,
  paid: <CheckCircle className="w-4 h-4 text-green-500" />,
  overdue: <AlertTriangle className="w-4 h-4 text-red-500" />,
  voided: <XCircle className="w-4 h-4 text-gray-400" />,
};

// ─── Modal Terima Cicilan ─────────────────────────────────────
interface CicilanForm {
  customerId: string;
  creditSaleId: string;       // kosong = alokasi otomatis FIFO
  amount: string;
  method: "tunai" | "transfer" | "qris";
  paymentDate: string;
  reference: string;
  notes: string;
}

function TerimaciCilanModal({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<"form" | "confirm" | "success">("form");
  const [form, setForm] = useState<CicilanForm>({
    customerId: "",
    creditSaleId: "",
    amount: "",
    method: "tunai",
    paymentDate: new Date().toISOString().slice(0, 10),
    reference: "",
    notes: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  // Pelanggan yang punya bon terutang
  const eligibleCustomers = mockCustomers.filter((c) =>
    mockCreditSales.some(
      (cs) => cs.customerId === c.id && ["open", "partial", "overdue"].includes(cs.status)
    )
  );

  const selectedCustomer = mockCustomers.find((c) => c.id === form.customerId);
  const customerBons = mockCreditSales.filter(
    (cs) => cs.customerId === form.customerId && ["open", "partial", "overdue"].includes(cs.status)
  );
  const totalTerutang = customerBons.reduce((s, cs) => s + cs.balance, 0);
  const amountNum = parseFloat(form.amount.replace(/\D/g, "")) || 0;

  // Simulasi alokasi FIFO
  function simulateAllocation() {
    if (form.creditSaleId) {
      const bon = customerBons.find((cs) => cs.id === form.creditSaleId);
      return bon ? [{ bon, allocated: Math.min(amountNum, bon.balance) }] : [];
    }
    const result: Array<{ bon: typeof customerBons[0]; allocated: number }> = [];
    let remaining = amountNum;
    const sorted = [...customerBons].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    for (const bon of sorted) {
      if (remaining <= 0) break;
      const allocated = Math.min(remaining, bon.balance);
      result.push({ bon, allocated });
      remaining -= allocated;
    }
    return result;
  }

  function validate() {
    const e: Record<string, string> = {};
    if (!form.customerId) e.customerId = "Pilih pelanggan";
    if (!form.amount || amountNum <= 0) e.amount = "Nominal harus > 0";
    if (amountNum > totalTerutang) e.amount = `Melebihi saldo. Maks: ${formatIDR(totalTerutang)}`;
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSave() {
    setSaving(true);
    await new Promise((r) => setTimeout(r, 800));
    setSaving(false);
    setStep("success");
  }

  const allocation = simulateAllocation();

  if (step === "success") {
    return (
      <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8 text-center animate-slide-up">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-5">
            <CheckCircle className="w-10 h-10 text-green-500" />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">Cicilan Berhasil Dicatat!</h3>
          <p className="text-gray-500 text-sm mb-6">
            Pembayaran <span className="font-bold text-green-600">{formatIDR(amountNum)}</span> dari{" "}
            <span className="font-semibold">{selectedCustomer?.name}</span> sudah dicatat.
          </p>
          <div className="bg-gray-50 rounded-2xl p-4 text-left space-y-2 mb-6 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-400">Tanggal Bayar</span>
              <span className="font-medium">{formatDate(form.paymentDate)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Metode</span>
              <span className="font-medium capitalize">{form.method}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Alokasi ke</span>
              <span className="font-medium">{allocation.length} bon</span>
            </div>
            <div className="flex justify-between border-t border-gray-100 pt-2 mt-2">
              <span className="text-gray-500">Sisa terutang</span>
              <span className="font-bold text-orange-500">
                {formatIDR(Math.max(0, totalTerutang - amountNum))}
              </span>
            </div>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={onClose}>
              <Printer className="w-4 h-4" /> Cetak Bukti
            </Button>
            <Button className="flex-1" onClick={() => {
              setStep("form");
              setForm(f => ({ ...f, amount: "", reference: "", notes: "", creditSaleId: "" }));
            }}>
              <RotateCcw className="w-4 h-4" /> Cicilan Lagi
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh] animate-slide-up overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-orange-100 rounded-xl flex items-center justify-center">
              <CreditCard className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <h2 className="font-bold text-gray-900 text-base">Terima Cicilan / Pembayaran Bon</h2>
              <p className="text-xs text-gray-400">
                {step === "form" ? "Isi detail pembayaran" : "Konfirmasi sebelum simpan"}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-xl transition-colors">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto min-h-0">
          {step === "form" && (
            <div className="p-6 space-y-5">
              {/* Pilih pelanggan */}
              <div>
                <label className="text-sm font-semibold text-gray-700 block mb-2">
                  Pelanggan <span className="text-red-500">*</span>
                </label>
                <select
                  value={form.customerId}
                  onChange={(e) => setForm(f => ({ ...f, customerId: e.target.value, creditSaleId: "" }))}
                  className={`w-full h-11 rounded-xl border px-3 text-sm bg-white focus:outline-none focus:ring-2 transition-colors ${
                    errors.customerId ? "border-red-300 focus:ring-red-400" : "border-gray-200 focus:ring-orange-400"
                  }`}
                >
                  <option value="">— Pilih Pelanggan —</option>
                  {eligibleCustomers.map((c) => {
                    const terutang = mockCreditSales
                      .filter((cs) => cs.customerId === c.id && ["open","partial","overdue"].includes(cs.status))
                      .reduce((s, cs) => s + cs.balance, 0);
                    return (
                      <option key={c.id} value={c.id}>
                        {c.name} — terutang {formatIDR(terutang)}
                      </option>
                    );
                  })}
                </select>
                {errors.customerId && <p className="mt-1 text-xs text-red-500">{errors.customerId}</p>}
              </div>

              {/* Info bon terutang */}
              {selectedCustomer && customerBons.length > 0 && (
                <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-semibold text-orange-800">Bon Terutang</p>
                    <p className="text-sm font-bold text-orange-600">{formatIDR(totalTerutang)}</p>
                  </div>
                  {customerBons.map((cs) => (
                    <div key={cs.id} className="flex items-center justify-between text-xs py-1.5 border-t border-orange-100 first:border-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-gray-500">{cs.saleNumber}</span>
                        <Badge variant={STATUS_BADGE[cs.status as CreditStatus]} size="sm">
                          {STATUS_LABEL[cs.status as CreditStatus]}
                        </Badge>
                      </div>
                      <span className="font-semibold text-gray-800">{formatIDR(cs.balance)}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Pilih bon tertentu (opsional) */}
              {selectedCustomer && customerBons.length > 1 && (
                <div>
                  <label className="text-sm font-semibold text-gray-700 block mb-2">
                    Alokasi ke Bon <span className="text-gray-400 font-normal">(opsional — default: FIFO otomatis)</span>
                  </label>
                  <select
                    value={form.creditSaleId}
                    onChange={(e) => setForm(f => ({ ...f, creditSaleId: e.target.value }))}
                    className="w-full h-10 rounded-xl border border-gray-200 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-400"
                  >
                    <option value="">Otomatis (FIFO — bon tertua dulu)</option>
                    {customerBons.map((cs) => (
                      <option key={cs.id} value={cs.id}>
                        {cs.saleNumber} — saldo {formatIDR(cs.balance)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Nominal */}
              <div>
                <label className="text-sm font-semibold text-gray-700 block mb-2">
                  Nominal Pembayaran <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-medium text-sm">Rp</span>
                  <input
                    type="number"
                    min="0"
                    value={form.amount}
                    onChange={(e) => { setForm(f => ({ ...f, amount: e.target.value })); setErrors(er => ({...er, amount: ""})); }}
                    placeholder="0"
                    className={`w-full h-12 rounded-xl border pl-10 pr-4 text-lg font-bold text-right focus:outline-none focus:ring-2 transition-colors ${
                      errors.amount ? "border-red-300 focus:ring-red-400" : "border-gray-200 focus:ring-orange-400"
                    }`}
                  />
                </div>
                {errors.amount && <p className="mt-1 text-xs text-red-500 flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5" />{errors.amount}</p>}
                {/* Quick amounts */}
                {totalTerutang > 0 && (
                  <div className="flex gap-2 mt-2">
                    {[
                      { label: "Lunas", val: totalTerutang },
                      { label: "½", val: Math.floor(totalTerutang / 2) },
                      { label: "¼", val: Math.floor(totalTerutang / 4) },
                    ].map(({ label, val }) => (
                      <button
                        key={label}
                        onClick={() => setForm(f => ({ ...f, amount: String(val) }))}
                        className="flex-1 py-1.5 text-xs font-semibold bg-orange-50 hover:bg-orange-100 text-orange-700 rounded-lg transition-colors"
                      >
                        {label} ({formatIDR(val)})
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Metode + Tanggal */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-semibold text-gray-700 block mb-2">Metode Pembayaran</label>
                  <div className="flex border border-gray-200 rounded-xl overflow-hidden">
                    {(["tunai", "transfer", "qris"] as const).map((m) => (
                      <button
                        key={m}
                        onClick={() => setForm(f => ({ ...f, method: m }))}
                        className={`flex-1 flex flex-col items-center gap-1 py-2.5 text-xs font-medium transition-all ${
                          form.method === m ? "bg-orange-500 text-white" : "text-gray-500 hover:bg-gray-50"
                        }`}
                      >
                        {m === "tunai" ? <Banknote className="w-4 h-4" /> :
                         m === "qris" ? <Smartphone className="w-4 h-4" /> :
                         <CreditCard className="w-4 h-4" />}
                        {m === "tunai" ? "Tunai" : m === "qris" ? "QRIS" : "Transfer"}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="text-sm font-semibold text-gray-700 block mb-2">Tanggal Bayar</label>
                  <input
                    type="date"
                    value={form.paymentDate}
                    onChange={(e) => setForm(f => ({ ...f, paymentDate: e.target.value }))}
                    className="w-full h-10 rounded-xl border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  />
                </div>
              </div>

              {/* Referensi */}
              {(form.method === "transfer" || form.method === "qris") && (
                <div>
                  <label className="text-sm font-semibold text-gray-700 block mb-2">
                    No. Referensi <span className="text-gray-400 font-normal">(opsional)</span>
                  </label>
                  <input
                    value={form.reference}
                    onChange={(e) => setForm(f => ({ ...f, reference: e.target.value }))}
                    placeholder="cth. TXN2026120001"
                    className="w-full h-10 rounded-xl border border-gray-200 px-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-orange-400"
                  />
                </div>
              )}

              {/* Catatan */}
              <div>
                <label className="text-sm font-semibold text-gray-700 block mb-2">
                  Catatan <span className="text-gray-400 font-normal">(opsional)</span>
                </label>
                <textarea
                  value={form.notes}
                  onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))}
                  rows={2}
                  placeholder="Keterangan tambahan..."
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none"
                />
              </div>

              <div className="flex items-start gap-2 p-3 bg-blue-50 border border-blue-100 rounded-xl text-xs text-blue-700">
                <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
                Pembayaran tidak dapat dihapus. Koreksi dilakukan lewat pembatalan beralasan yang membuat entri pembalik.
              </div>
            </div>
          )}

          {step === "confirm" && (
            <div className="p-6 space-y-4">
              {/* Ringkasan pembayaran */}
              <div className="bg-orange-50 border border-orange-100 rounded-2xl p-5">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center">
                    <span className="text-xl font-bold text-orange-700">{selectedCustomer?.name.charAt(0)}</span>
                  </div>
                  <div>
                    <p className="font-bold text-gray-900">{selectedCustomer?.name}</p>
                    <p className="text-xs text-gray-500">Pembayaran Bon Musiman</p>
                  </div>
                </div>
                <div className="space-y-2.5 text-sm">
                  {[
                    { label: "Nominal Bayar", value: formatIDR(amountNum), bold: true, color: "text-green-600" },
                    { label: "Metode", value: form.method.charAt(0).toUpperCase() + form.method.slice(1) },
                    { label: "Tanggal Bayar", value: formatDate(form.paymentDate) },
                    { label: "Total Terutang Sebelum", value: formatIDR(totalTerutang) },
                    { label: "Sisa Setelah Bayar", value: formatIDR(Math.max(0, totalTerutang - amountNum)), bold: true, color: amountNum >= totalTerutang ? "text-green-600" : "text-orange-500" },
                  ].map((row, i) => (
                    <div key={i} className={`flex justify-between py-2 ${i > 2 ? "border-t border-orange-100" : ""}`}>
                      <span className="text-gray-500">{row.label}</span>
                      <span className={`font-${row.bold ? "bold" : "semibold"} ${row.color ?? "text-gray-800"}`}>{row.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Alokasi */}
              <div>
                <p className="text-sm font-semibold text-gray-600 mb-2">
                  Alokasi ke Bon ({allocation.length})
                </p>
                <div className="space-y-2">
                  {allocation.map(({ bon, allocated }, i) => (
                    <div key={i} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl text-sm">
                      <div>
                        <p className="font-mono font-semibold text-gray-800 text-xs">{bon.saleNumber}</p>
                        <p className="text-xs text-gray-400">{bon.seasonName}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-green-600">−{formatIDR(allocated)}</p>
                        <p className="text-xs text-gray-400">
                          sisa: {formatIDR(bon.balance - allocated)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-100 rounded-xl text-xs text-amber-700">
                <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
                Pastikan nominal dan tanggal sudah benar. Pembayaran akan dicatat permanen dan masuk ke laporan uang masuk.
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
                className="flex-1 bg-orange-500 hover:bg-orange-600"
                onClick={() => { if (validate()) setStep("confirm"); }}
                disabled={!form.customerId}
              >
                Lanjut → Konfirmasi
              </Button>
            </>
          )}
          {step === "confirm" && (
            <>
              <Button variant="outline" className="flex-1" onClick={() => setStep("form")} disabled={saving}>← Kembali</Button>
              <Button
                className="flex-1 bg-orange-500 hover:bg-orange-600"
                loading={saving}
                onClick={handleSave}
              >
                <CheckCircle className="w-4 h-4" /> Simpan Pembayaran
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────
type TabKey = "overview" | "bon-musiman" | "bon-biasa" | "cicilan" | "seasons";

export default function BonPage() {
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [search, setSearch] = useState("");
  const [showCicilanModal, setShowCicilanModal] = useState(false);
  const [selectedCustomerDetail, setSelectedCustomerDetail] = useState<string | null>(null);

  // Bon musiman = punya season_id (terikat musim panen)
  // Bon biasa = tidak punya season, atau pelanggan non-tetap (simulasi)
  const bonMusiman = mockCreditSales.filter((cs) => cs.seasonId);
  const bonBiasa = mockCreditSales.filter((cs) => !cs.seasonId);

  const activeSeason = mockSeasons.find((s) => s.status === "active");
  const totalBalance = mockCreditSales.filter(cs => cs.status !== "voided").reduce((s, c) => s + c.balance, 0);
  const totalMarkup = mockCreditSales.reduce((s, c) => s + c.markupAmount, 0);
  const regularCustomers = mockCustomers.filter((c) => c.isRegular).length;
  const blockedCount = mockCustomers.filter((c) => c.isBlocked).length;

  // Riwayat cicilan dummy
  const dummyPayments = [
    { id: "p1", customerName: "Pak Surya Wijaya", amount: 500000, method: "tunai", date: "2026-11-28", bonNo: "TRX-20261010-0045", remaining: 1600000 },
    { id: "p2", customerName: "CV Tani Makmur", amount: 1000000, method: "transfer", date: "2026-11-15", bonNo: "TRX-20261130-0003", remaining: 1520000 },
  ];

  const filteredMusiman = bonMusiman.filter(cs =>
    !search || cs.customerName.toLowerCase().includes(search.toLowerCase()) ||
    cs.saleNumber.toLowerCase().includes(search.toLowerCase())
  );
  const filteredBiasa = bonBiasa.filter(cs =>
    !search || cs.customerName.toLowerCase().includes(search.toLowerCase())
  );

  const TABS = [
    { key: "overview" as TabKey, label: "Ringkasan" },
    { key: "bon-musiman" as TabKey, label: `Bon Musiman (${bonMusiman.length})` },
    { key: "bon-biasa" as TabKey, label: `Bon Biasa (${bonBiasa.length})` },
    { key: "cicilan" as TabKey, label: `Cicilan (${dummyPayments.length})` },
    { key: "seasons" as TabKey, label: "Kalender Musim" },
  ];

  function BonTable({ rows, type }: { rows: typeof mockCreditSales; type: "musiman" | "biasa" }) {
    return (
      <Card className="p-0 overflow-hidden">
        {rows.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <Star className="w-12 h-12 mx-auto mb-3 opacity-20" />
            <p className="font-medium">Belum ada bon {type === "musiman" ? "musiman" : "biasa"}</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">No. Transaksi</th>
                <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Pelanggan</th>
                {type === "musiman" && <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Musim</th>}
                <th className="text-right px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Harga Tunai</th>
                <th className="text-right px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Harga Bon</th>
                <th className="text-right px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Markup</th>
                <th className="text-right px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Saldo</th>
                <th className="text-center px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Status</th>
                <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Jatuh Tempo</th>
                <th className="px-5 py-3.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {rows.map((cs) => {
                const st = cs.status as CreditStatus;
                return (
                  <tr key={cs.id} className={`hover:bg-gray-50 transition-colors group ${
                    st === "overdue" ? "bg-red-50/30" : ""
                  }`}>
                    <td className="px-5 py-4">
                      <p className="font-mono text-xs font-semibold text-gray-900">{cs.saleNumber}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{formatDate(cs.createdAt)}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-gray-800">{cs.customerName}</p>
                    </td>
                    {type === "musiman" && (
                      <td className="px-5 py-4">
                        <span className="text-xs bg-orange-50 text-orange-700 border border-orange-100 px-2 py-1 rounded-lg font-medium">
                          {cs.seasonName}
                        </span>
                      </td>
                    )}
                    <td className="px-5 py-4 text-right text-sm text-gray-500">{formatIDR(cs.cashPriceTotal)}</td>
                    <td className="px-5 py-4 text-right">
                      <p className="font-semibold text-orange-600">{formatIDR(cs.creditPriceTotal)}</p>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <p className="text-sm font-medium text-green-600">+{cs.markupPercent}%</p>
                      <p className="text-xs text-gray-400">{formatIDR(cs.markupAmount)}</p>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <p className={`font-bold text-base ${cs.balance > 0 ? "text-gray-900" : "text-green-600"}`}>
                        {formatIDR(cs.balance)}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        {STATUS_ICON[st]}
                        <Badge variant={STATUS_BADGE[st]} size="sm">{STATUS_LABEL[st]}</Badge>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-sm text-gray-500">{formatDate(cs.dueDate)}</td>
                    <td className="px-5 py-4">
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button variant="ghost" size="icon-sm"><Eye className="w-4 h-4" /></Button>
                        {["open","partial","overdue"].includes(cs.status) && (
                          <Button
                            size="xs"
                            className="bg-orange-500 hover:bg-orange-600 text-white"
                            onClick={() => setShowCicilanModal(true)}
                          >
                            Cicil
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
    );
  }

  return (
    <AppLayout
      title="Bon / Kredit Musiman"
      subtitle={activeSeason ? `Musim aktif: ${activeSeason.name}` : "Tidak ada musim aktif"}
      headerActions={
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setActiveTab("seasons")}>
            <Calendar className="w-4 h-4" /> Musim
          </Button>
          <Button
            size="sm"
            className="bg-orange-500 hover:bg-orange-600"
            onClick={() => setShowCicilanModal(true)}
          >
            <Plus className="w-4 h-4" /> Terima Cicilan
          </Button>
        </div>
      }
    >
      <div className="space-y-5">

        {/* Banner musim aktif */}
        <div className="bg-gradient-to-r from-orange-500 to-amber-500 rounded-2xl p-5 text-white">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center">
                <Star className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-lg font-bold">Sistem Bon Musiman</h3>
                <p className="text-orange-100 text-sm">Kredit pelanggan tetap — plafon Rp3jt, markup transparan</p>
              </div>
            </div>
            {activeSeason ? (
              <div className="flex flex-col items-end">
                <span className="text-xs bg-white/20 px-2.5 py-1 rounded-full font-semibold mb-1">Musim Aktif</span>
                <p className="text-sm font-bold">{activeSeason.name}</p>
                <p className="text-xs text-orange-100">s.d. {formatDate(activeSeason.endDate)}</p>
              </div>
            ) : (
              <Badge variant="danger">Tidak Ada Musim Aktif</Badge>
            )}
          </div>
        </div>

        {/* KPI */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Total Bon Terutang", value: formatIDR(totalBalance), icon: <Wallet className="w-5 h-5 text-orange-600" />, bg: "bg-orange-100" },
            { label: "Total Markup Bon", value: formatIDR(totalMarkup), icon: <TrendingUp className="w-5 h-5 text-green-600" />, bg: "bg-green-100" },
            { label: "Pelanggan Tetap", value: regularCustomers, icon: <Users className="w-5 h-5 text-blue-600" />, bg: "bg-blue-100" },
            { label: "Pelanggan Diblokir", value: blockedCount, icon: <AlertTriangle className="w-5 h-5 text-red-500" />, bg: "bg-red-100" },
          ].map((kpi, i) => (
            <div key={i} className="bg-white rounded-2xl border border-gray-100 shadow-card p-5">
              <div className={`w-10 h-10 ${kpi.bg} rounded-xl flex items-center justify-center mb-3`}>
                {kpi.icon}
              </div>
              <p className="text-xs text-gray-500 font-medium">{kpi.label}</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{kpi.value}</p>
            </div>
          ))}
        </div>

        {/* Perbedaan Bon Musiman vs Bon Biasa */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Bon Musiman */}
          <div className="bg-gradient-to-br from-orange-50 to-amber-50 border-2 border-orange-200 rounded-2xl p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-orange-500 rounded-xl flex items-center justify-center">
                <Sprout className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="font-bold text-orange-800">Bon Musiman</h3>
                <p className="text-xs text-orange-600">Terikat kalender musim panen</p>
              </div>
              <Badge variant="warning" className="ml-auto">{bonMusiman.length} aktif</Badge>
            </div>
            <div className="space-y-2 text-xs text-orange-700">
              {[
                "Hanya untuk pelanggan tetap (is_regular)",
                "Butuh ≥ 20 transaksi valid musim berjalan",
                "Plafon Rp3.000.000 per pelanggan per musim",
                "Markup harga (default 5%) atas harga tunai",
                "Jatuh tempo = akhir periode pembayaran musim",
                "Blokir otomatis jika tidak ada cicilan setelah batas",
              ].map((txt, i) => (
                <div key={i} className="flex items-start gap-2">
                  <CheckCircle className="w-3.5 h-3.5 text-orange-500 flex-shrink-0 mt-0.5" />
                  <span>{txt}</span>
                </div>
              ))}
            </div>
            <button
              onClick={() => setActiveTab("bon-musiman")}
              className="mt-4 w-full flex items-center justify-center gap-2 py-2 text-sm font-semibold text-orange-700 bg-orange-100 hover:bg-orange-200 rounded-xl transition-colors"
            >
              Lihat Daftar Bon Musiman <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Bon Biasa */}
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-2xl p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center">
                <FileText className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="font-bold text-blue-800">Bon Biasa</h3>
                <p className="text-xs text-blue-600">Kredit fleksibel, tidak terikat musim</p>
              </div>
              <Badge variant="info" className="ml-auto">{bonBiasa.length} aktif</Badge>
            </div>
            <div className="space-y-2 text-xs text-blue-700">
              {[
                "Semua pelanggan terdaftar bisa menggunakan",
                "Tidak terikat kalender musim panen",
                "Tanpa syarat jumlah transaksi",
                "Harga sama dengan harga tunai (tanpa markup)",
                "Jatuh tempo ditentukan manual saat transaksi",
                "Tidak ada mekanisme blokir otomatis",
              ].map((txt, i) => (
                <div key={i} className="flex items-start gap-2">
                  <CheckCircle className="w-3.5 h-3.5 text-blue-500 flex-shrink-0 mt-0.5" />
                  <span>{txt}</span>
                </div>
              ))}
            </div>
            <button
              onClick={() => setActiveTab("bon-biasa")}
              className="mt-4 w-full flex items-center justify-center gap-2 py-2 text-sm font-semibold text-blue-700 bg-blue-100 hover:bg-blue-200 rounded-xl transition-colors"
            >
              Lihat Daftar Bon Biasa <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit flex-wrap">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                activeTab === tab.key ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab: Ringkasan */}
        {activeTab === "overview" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Syarat bon musiman */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Sprout className="w-5 h-5 text-orange-500" />
                  <CardTitle>Syarat Kelayakan Bon Musiman</CardTitle>
                </div>
                <p className="text-xs text-gray-400">Semua syarat harus terpenuhi sebelum POS mengizinkan bon</p>
              </CardHeader>
              <CardContent>
                <div className="space-y-2.5">
                  {[
                    { label: "Pelanggan tetap (is_regular = true)", ok: true },
                    { label: "≥ 20 transaksi valid musim berjalan", ok: true },
                    { label: "Tidak diblokir", ok: true },
                    { label: "Ada musim aktif pada tanggal transaksi", ok: !!activeSeason },
                    { label: "Saldo setelah bon ≤ plafon (Rp3.000.000)", ok: true },
                    { label: "Markup bon sudah disetujui Owner", ok: false },
                  ].map((item, i) => (
                    <div key={i} className={`flex items-center gap-3 p-3 rounded-xl ${item.ok ? "bg-green-50" : "bg-red-50"}`}>
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${item.ok ? "bg-green-100" : "bg-red-100"}`}>
                        {item.ok
                          ? <CheckCircle className="w-4 h-4 text-green-600" />
                          : <AlertCircle className="w-4 h-4 text-red-500" />
                        }
                      </div>
                      <p className={`text-sm ${item.ok ? "text-gray-700" : "text-red-700 font-medium"}`}>{item.label}</p>
                      {!item.ok && <span className="ml-auto text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full">Belum</span>}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Status bon per pelanggan */}
            <Card>
              <CardHeader>
                <CardTitle>Status Bon Per Pelanggan</CardTitle>
                <p className="text-xs text-gray-400">Pelanggan tetap musim ini</p>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {mockCustomers.filter((c) => c.isRegular).map((cust) => {
                    const bon = mockCreditSales.find(cs => cs.customerId === cust.id && cs.status !== "voided");
                    return (
                      <div
                        key={cust.id}
                        className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl hover:bg-gray-100 cursor-pointer transition-colors"
                        onClick={() => setSelectedCustomerDetail(selectedCustomerDetail === cust.id ? null : cust.id)}
                      >
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm flex-shrink-0 ${
                          cust.isBlocked ? "bg-red-100 text-red-600" : "bg-green-100 text-green-700"
                        }`}>
                          {cust.name.charAt(0)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-gray-900 truncate">{cust.name}</p>
                            {cust.isBlocked && <ShieldOff className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className={`text-xs font-medium ${cust.validTxCount >= 20 ? "text-green-600" : "text-amber-600"}`}>
                              {cust.validTxCount}/20 tx
                            </span>
                            <span className="text-gray-300">·</span>
                            <span className="text-xs text-gray-500">
                              Sisa plafon: {formatIDR(cust.creditLimit - cust.creditBalance)}
                            </span>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          {cust.isBlocked ? (
                            <Badge variant="danger" size="sm" dot>Blokir</Badge>
                          ) : cust.creditBalance > 0 ? (
                            <div>
                              <p className="text-xs font-bold text-orange-500">{formatIDR(cust.creditBalance)}</p>
                              <p className="text-xs text-gray-400">terutang</p>
                            </div>
                          ) : (
                            <Badge variant="success" size="sm" dot>Lunas</Badge>
                          )}
                        </div>
                        <ChevronDown className={`w-4 h-4 text-gray-300 transition-transform ${selectedCustomerDetail === cust.id ? "rotate-180" : ""}`} />
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Tab: Bon Musiman */}
        {activeTab === "bon-musiman" && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari pelanggan atau nomor transaksi..."
                  prefix={<Search className="w-4 h-4" />}
                />
              </div>
              <Button size="sm" className="bg-orange-500 hover:bg-orange-600" onClick={() => setShowCicilanModal(true)}>
                <CreditCard className="w-4 h-4" /> Terima Cicilan
              </Button>
            </div>

            {/* Info box bon musiman */}
            <div className="flex items-start gap-3 p-4 bg-orange-50 border border-orange-100 rounded-2xl text-sm text-orange-700">
              <Sprout className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold mb-1">Bon Musiman — Terikat Kalender Musim Panen</p>
                <p className="text-xs text-orange-600">
                  Bon ini dibuat dalam periode transaksi musim aktif dan harganya sudah termasuk markup {" "}
                  dari harga tunai. Pembayaran/cicilan dilakukan dalam periode pembayaran musim.
                </p>
              </div>
            </div>
            <BonTable rows={filteredMusiman} type="musiman" />
          </div>
        )}

        {/* Tab: Bon Biasa */}
        {activeTab === "bon-biasa" && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari pelanggan atau nomor transaksi..."
                  prefix={<Search className="w-4 h-4" />}
                />
              </div>
              <Button size="sm" onClick={() => setShowCicilanModal(true)}>
                <CreditCard className="w-4 h-4" /> Terima Pembayaran
              </Button>
            </div>

            {/* Info box bon biasa */}
            <div className="flex items-start gap-3 p-4 bg-blue-50 border border-blue-100 rounded-2xl text-sm text-blue-700">
              <FileText className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold mb-1">Bon Biasa — Kredit Fleksibel</p>
                <p className="text-xs text-blue-600">
                  Bon biasa tidak terikat musim dan tidak ada markup harga. Semua pelanggan terdaftar
                  dapat menggunakannya tanpa syarat jumlah transaksi.
                </p>
              </div>
            </div>

            {bonBiasa.length === 0 ? (
              <Card>
                <div className="text-center py-16 text-gray-400">
                  <FileText className="w-12 h-12 mx-auto mb-3 opacity-20" />
                  <p className="font-medium">Belum ada bon biasa</p>
                  <p className="text-sm mt-1 text-gray-400">
                    Bon biasa dibuat saat kasir memilih "Bon" tanpa musim aktif di POS
                  </p>
                </div>
              </Card>
            ) : (
              <BonTable rows={filteredBiasa} type="biasa" />
            )}
          </div>
        )}

        {/* Tab: Cicilan */}
        {activeTab === "cicilan" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-gray-800">Riwayat Cicilan & Pembayaran</h3>
              <Button size="sm" className="bg-orange-500 hover:bg-orange-600" onClick={() => setShowCicilanModal(true)}>
                <Plus className="w-4 h-4" /> Terima Cicilan
              </Button>
            </div>

            {/* Summary */}
            <div className="grid grid-cols-3 gap-4">
              {[
                { label: "Total Cicilan Diterima", value: formatIDR(dummyPayments.reduce((s, p) => s + p.amount, 0)), color: "text-green-600", bg: "bg-green-50" },
                { label: "Jumlah Transaksi", value: dummyPayments.length, color: "text-blue-600", bg: "bg-blue-50" },
                { label: "Sisa Terutang", value: formatIDR(totalBalance), color: "text-orange-600", bg: "bg-orange-50" },
              ].map((s, i) => (
                <div key={i} className={`${s.bg} rounded-2xl p-4 text-center`}>
                  <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
                </div>
              ))}
            </div>

            <Card className="p-0 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Tanggal</th>
                    <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Pelanggan</th>
                    <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Bon</th>
                    <th className="text-right px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Nominal</th>
                    <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Metode</th>
                    <th className="text-right px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase">Sisa Setelah</th>
                    <th className="px-5 py-3.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {dummyPayments.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50 transition-colors group">
                      <td className="px-5 py-4 text-sm text-gray-700">{formatDate(p.date)}</td>
                      <td className="px-5 py-4 font-semibold text-gray-900">{p.customerName}</td>
                      <td className="px-5 py-4">
                        <span className="font-mono text-xs text-gray-500">{p.bonNo}</span>
                      </td>
                      <td className="px-5 py-4 text-right font-bold text-green-600">
                        +{formatIDR(p.amount)}
                      </td>
                      <td className="px-5 py-4">
                        <Badge variant="gray" size="sm">{p.method}</Badge>
                      </td>
                      <td className="px-5 py-4 text-right text-orange-500 font-semibold">
                        {formatIDR(p.remaining)}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button variant="ghost" size="icon-sm"><Printer className="w-4 h-4" /></Button>
                          <Button variant="ghost" size="icon-sm"><Eye className="w-4 h-4" /></Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>
        )}

        {/* Tab: Kalender Musim */}
        {activeTab === "seasons" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {mockSeasons.map((season) => (
              <Card key={season.id} className={`relative overflow-hidden ${
                season.status === "active" ? "border-orange-200" : ""
              }`}>
                <div className={`absolute top-0 inset-x-0 h-1.5 ${
                  season.status === "active"
                    ? "bg-gradient-to-r from-orange-400 to-amber-500"
                    : "bg-gray-200"
                }`} />
                <div className="pt-2">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1.5">
                        <Sprout className="w-5 h-5 text-orange-500" />
                        <h3 className="font-bold text-gray-900">{season.name}</h3>
                      </div>
                      <Badge
                        variant={season.status === "active" ? "warning" : season.status === "draft" ? "info" : "gray"}
                        dot
                      >
                        {season.status === "active" ? "Aktif" : season.status === "draft" ? "Draft" : "Ditutup"}
                      </Badge>
                    </div>
                    <span className="text-3xl font-black text-gray-100">{season.year}</span>
                  </div>

                  <div className="space-y-2 text-sm">
                    {[
                      { label: "Periode Transaksi", value: `${formatDate(season.startDate)} — ${formatDate(season.endDate)}`, bg: "bg-orange-50 text-orange-800" },
                      { label: "Periode Pembayaran", value: `${formatDate(season.paymentStartDate)} — ${formatDate(season.paymentEndDate)}`, bg: "bg-blue-50 text-blue-800" },
                      { label: "Masa Tenggang Blokir", value: `${season.graceDays} hari setelah periode bayar`, bg: "bg-amber-50 text-amber-800" },
                    ].map((row, i) => (
                      <div key={i} className={`flex items-center justify-between p-3 rounded-xl ${row.bg}`}>
                        <span className="text-gray-500 text-xs">{row.label}</span>
                        <span className="font-semibold text-xs">{row.value}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-2 mt-4">
                    <Button variant="outline" size="sm" className="flex-1">
                      <Eye className="w-4 h-4" /> Detail
                    </Button>
                    {season.status === "active" && (
                      <Button size="sm" className="flex-1 bg-orange-500 hover:bg-orange-600">
                        <TrendingUp className="w-4 h-4" /> Rekap Musim
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            ))}

            {/* Tambah musim baru */}
            <div
              className="border-2 border-dashed border-gray-200 hover:border-orange-300 hover:bg-orange-50/30 rounded-2xl p-6 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all group"
            >
              <div className="w-14 h-14 bg-gray-100 group-hover:bg-orange-100 rounded-2xl flex items-center justify-center transition-colors">
                <Plus className="w-7 h-7 text-gray-400 group-hover:text-orange-600" />
              </div>
              <div className="text-center">
                <p className="font-semibold text-gray-500 group-hover:text-orange-700">Tambah Musim Baru</p>
                <p className="text-xs text-gray-400 mt-0.5">Buat kalender musim berikutnya</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal Terima Cicilan */}
      {showCicilanModal && (
        <TerimaciCilanModal onClose={() => setShowCicilanModal(false)} />
      )}
    </AppLayout>
  );
}
