"use client";

import React, { useState, useEffect, useRef } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { formatIDR } from "@/lib/utils";
import type { Customer, CustomerType } from "@/types";
import { createCustomer, fetchCustomers, type CustomerRow } from "@/lib/api";
import {
  Plus, Search, User, Phone, MapPin, Star, Shield, ShieldOff,
  Eye, Edit, MoreHorizontal, TrendingUp, Wallet, Users,
  CheckCircle, X, Sparkles,
} from "lucide-react";

// ─── Edit Customer Form ───────────────────────────────────────
function EditCustomerForm({ customer, onSave, onCancel }: {
  customer: Customer;
  onSave: (updated: Customer) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(customer.name);
  const [phone, setPhone] = useState(customer.phone || "");
  const [address, setAddress] = useState(customer.address || "");
  const [notes, setNotes] = useState(customer.notes || "");
  const [isRegular, setIsRegular] = useState(customer.isRegular);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSave() {
    if (!name.trim()) return;
    setSaving(true);
    try {
      const { updateCustomer } = await import("@/lib/api");
      await updateCustomer(customer.id, { name: name.trim(), phone, address, notes, is_regular: isRegular });
      onSave({ ...customer, name: name.trim(), phone: phone || undefined, address: address || undefined, notes: notes || undefined, isRegular });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Pelanggan gagal diperbarui.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-6 space-y-4">
      <div>
        <label className="text-sm font-semibold text-gray-700 block mb-1.5">Nama <span className="text-red-500">*</span></label>
        <input value={name} onChange={e => setName(e.target.value)} className="w-full h-10 rounded-xl border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500" />
      </div>
      <div>
        <label className="text-sm font-semibold text-gray-700 block mb-1.5">Telepon</label>
        <input value={phone} onChange={e => setPhone(e.target.value)} className="w-full h-10 rounded-xl border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500" />
      </div>
      <div>
        <label className="text-sm font-semibold text-gray-700 block mb-1.5">Alamat</label>
        <textarea value={address} onChange={e => setAddress(e.target.value)} rows={2} className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 resize-none" />
      </div>
      <div>
        <label className="text-sm font-semibold text-gray-700 block mb-1.5">Catatan</label>
        <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 resize-none" />
      </div>
      <label className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${isRegular ? "border-green-400 bg-green-50" : "border-gray-100"}`}>
        <input type="checkbox" checked={isRegular} onChange={e => setIsRegular(e.target.checked)} className="accent-green-600" />
        <div>
          <p className="text-sm font-semibold text-gray-800">Pelanggan Tetap</p>
          <p className="text-xs text-gray-500">Memenuhi syarat untuk bon musiman</p>
        </div>
      </label>
      <div className="flex gap-3 pt-2">
        <Button variant="outline" className="flex-1" onClick={onCancel}>Batal</Button>
        <Button className="flex-1" loading={saving} onClick={handleSave}>
          <CheckCircle className="w-4 h-4" /> Simpan
        </Button>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

// ─── Add Customer Modal ────────────────────────────────────────────────────────

interface AddCustomerFormData {
  name: string;
  phone: string;
  address: string;
  type: CustomerType;
  notes: string;
  isRegular: boolean;
}

interface AddCustomerFormErrors {
  name?: string;
  phone?: string;
}

interface AddCustomerModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (customer: Customer) => void;
}

function AddCustomerModal({ open, onClose, onSuccess }: AddCustomerModalProps) {
  const [step, setStep] = useState<"form" | "success">("form");
  const [saved, setSaved] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  const emptyForm: AddCustomerFormData = {
    name: "",
    phone: "",
    address: "",
    type: "eceran",
    notes: "",
    isRegular: false,
  };
  const [form, setForm] = useState<AddCustomerFormData>(emptyForm);
  const [errors, setErrors] = useState<AddCustomerFormErrors>({});

  // Reset when modal opens
  useEffect(() => {
    if (open) {
      setForm(emptyForm);
      setErrors({});
      setStep("form");
      setSaved(null);
      // Focus name field after animation settles
      setTimeout(() => nameRef.current?.focus(), 120);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  function validate(): boolean {
    const next: AddCustomerFormErrors = {};
    if (!form.name.trim()) {
      next.name = "Nama pelanggan wajib diisi.";
    }
    if (form.phone.trim() && !/^[0-9+\-\s()]{6,20}$/.test(form.phone.trim())) {
      next.phone = "Nomor telepon hanya boleh berisi angka (6–20 karakter).";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleChange<K extends keyof AddCustomerFormData>(
    key: K,
    value: AddCustomerFormData[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
    // Clear individual error on change
    if (key === "name" || key === "phone") {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  }

  async function handleSubmit() {
    if (!validate()) return;
    setLoading(true);
    try {
      const { id } = await createCustomer({
        name: form.name.trim(), phone: form.phone.trim() || undefined,
        address: form.address.trim() || undefined, type: form.type, notes: form.notes.trim() || undefined,
        is_regular: form.isRegular,
      });
      const newCustomer: Customer = {
        id,
        name: form.name.trim(),
        phone: form.phone.trim() || undefined,
        address: form.address.trim() || undefined,
        type: form.type,
        notes: form.notes.trim() || undefined,
        isRegular: form.isRegular,
        isActive: true,
        isBlocked: false,
        totalPurchases: 0,
        validTxCount: 0,
        creditBalance: 0,
        creditLimit: 0,
        createdAt: new Date().toISOString(),
      };
      setSaved(newCustomer);
      setStep("success");
      onSuccess(newCustomer);
    } catch (e) {
      setErrors((prev) => ({ ...prev, name: e instanceof Error ? e.message : "Pelanggan gagal disimpan." }));
    } finally {
      setLoading(false);
    }
  }

  if (!open) return null;

  const customerTypeOptions: { value: CustomerType; label: string; desc: string; icon: string }[] = [
    { value: "eceran", label: "Eceran", desc: "Pembeli satuan / umum", icon: "🛒" },
    { value: "pertanian", label: "Pertanian", desc: "Petani / kelompok tani", icon: "🌾" },
    { value: "reseller", label: "Reseller", desc: "Agen / pengecer lain", icon: "🏪" },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Panel */}
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl animate-slide-up overflow-hidden">

        {step === "form" && (
          <>
            {/* Header */}
            <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-gray-100">
              <div>
                <h2 id="modal-title" className="text-lg font-bold text-gray-900">
                  Tambah Pelanggan
                </h2>
                <p className="text-sm text-gray-500 mt-0.5">
                  Isi data pelanggan baru di bawah ini.
                </p>
              </div>
              <button
                onClick={onClose}
                className="w-8 h-8 flex items-center justify-center rounded-xl text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
                aria-label="Tutup modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="px-6 py-5 space-y-5 max-h-[65vh] overflow-y-auto">

              {/* Nama */}
              <Input
                ref={nameRef}
                label="Nama Pelanggan *"
                placeholder="Contoh: Pak Budi Santoso"
                value={form.name}
                onChange={(e) => handleChange("name", e.target.value)}
                error={errors.name}
              />

              {/* Nomor Telepon */}
              <Input
                label="Nomor Telepon"
                placeholder="08xxxxxxxxxx (opsional)"
                type="tel"
                inputMode="numeric"
                value={form.phone}
                onChange={(e) => handleChange("phone", e.target.value)}
                error={errors.phone}
                prefix={<Phone className="w-4 h-4" />}
              />

              {/* Alamat */}
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-gray-700">
                  Alamat
                </label>
                <textarea
                  rows={2}
                  placeholder="Contoh: Desa Sukamaju, Kec. Cianjur (opsional)"
                  value={form.address}
                  onChange={(e) => handleChange("address", e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-colors duration-150 resize-none"
                />
              </div>

              {/* Jenis Pelanggan */}
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-gray-700">Jenis Pelanggan</span>
                <div className="grid grid-cols-3 gap-2">
                  {customerTypeOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleChange("type", opt.value)}
                      className={`flex flex-col items-center gap-1 p-3 rounded-2xl border-2 text-center transition-all duration-150 ${
                        form.type === opt.value
                          ? "border-green-500 bg-green-50 shadow-sm"
                          : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50"
                      }`}
                    >
                      <span className="text-xl">{opt.icon}</span>
                      <span
                        className={`text-sm font-semibold leading-tight ${
                          form.type === opt.value ? "text-green-700" : "text-gray-700"
                        }`}
                      >
                        {opt.label}
                      </span>
                      <span
                        className={`text-xs leading-tight ${
                          form.type === opt.value ? "text-green-600" : "text-gray-400"
                        }`}
                      >
                        {opt.desc}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Catatan */}
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-gray-700">Catatan</label>
                <textarea
                  rows={2}
                  placeholder="Catatan tambahan tentang pelanggan ini (opsional)"
                  value={form.notes}
                  onChange={(e) => handleChange("notes", e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-colors duration-150 resize-none"
                />
              </div>

              {/* Pelanggan Tetap */}
              <label
                className={`flex items-start gap-3 p-4 rounded-2xl border-2 cursor-pointer transition-all duration-150 ${
                  form.isRegular
                    ? "border-green-500 bg-green-50"
                    : "border-gray-200 bg-white hover:border-gray-300"
                }`}
              >
                <div className="relative mt-0.5 flex-shrink-0">
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={form.isRegular}
                    onChange={(e) => handleChange("isRegular", e.target.checked)}
                  />
                  <div
                    className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all duration-150 ${
                      form.isRegular
                        ? "bg-green-600 border-green-600"
                        : "bg-white border-gray-300"
                    }`}
                  >
                    {form.isRegular && (
                      <svg
                        className="w-3 h-3 text-white"
                        viewBox="0 0 12 12"
                        fill="none"
                      >
                        <path
                          d="M2 6l3 3 5-5"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <Star
                      className={`w-4 h-4 ${
                        form.isRegular ? "text-green-600" : "text-gray-400"
                      }`}
                    />
                    <span
                      className={`text-sm font-semibold ${
                        form.isRegular ? "text-green-700" : "text-gray-700"
                      }`}
                    >
                      Pelanggan Tetap
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">
                    Pelanggan tetap mendapat akses bon musiman (kredit), tracking
                    transaksi valid per musim, dan plafon bon sebesar Rp 3.000.000.
                  </p>
                </div>
              </label>
            </div>

            {/* Footer */}
            <div className="flex gap-3 px-6 py-4 border-t border-gray-100 bg-gray-50/60">
              <Button
                variant="outline"
                className="flex-1"
                onClick={onClose}
                disabled={loading}
              >
                Batal
              </Button>
              <Button
                className="flex-1 bg-green-600 hover:bg-green-700 active:bg-green-800"
                onClick={handleSubmit}
                loading={loading}
              >
                <Plus className="w-4 h-4" />
                Simpan Pelanggan
              </Button>
            </div>
          </>
        )}

        {step === "success" && saved && (
          <div className="flex flex-col items-center text-center px-6 py-10 gap-5">
            {/* Icon */}
            <div className="relative">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle className="w-10 h-10 text-green-600" />
              </div>
              <div className="absolute -top-1 -right-1 w-7 h-7 bg-yellow-100 rounded-full flex items-center justify-center shadow-sm">
                <Sparkles className="w-4 h-4 text-yellow-500" />
              </div>
            </div>

            <div>
              <h3 className="text-xl font-bold text-gray-900">Pelanggan Ditambahkan!</h3>
              <p className="text-sm text-gray-500 mt-1">
                <span className="font-semibold text-gray-800">{saved.name}</span> berhasil
                disimpan dan sudah muncul di daftar.
              </p>
            </div>

            {/* Summary card */}
            <div className="w-full bg-gray-50 rounded-2xl p-4 space-y-2 text-sm text-left">
              <div className="flex justify-between">
                <span className="text-gray-500">Jenis</span>
                <Badge variant="gray" size="sm">{saved.type}</Badge>
              </div>
              {saved.phone && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Telepon</span>
                  <span className="font-medium text-gray-800">{saved.phone}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-gray-500">Status</span>
                {saved.isRegular
                  ? <Badge variant="default" size="sm" dot>Pelanggan Tetap</Badge>
                  : <Badge variant="gray" size="sm">Umum</Badge>
                }
              </div>
              {saved.isRegular && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Plafon Bon</span>
                  <span className="font-medium text-gray-800">{formatIDR(saved.creditLimit)}</span>
                </div>
              )}
            </div>

            <div className="flex gap-3 w-full">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setStep("form");
                  setForm(emptyForm);
                  setErrors({});
                  setTimeout(() => nameRef.current?.focus(), 80);
                }}
              >
                Tambah Lagi
              </Button>
              <Button
                className="flex-1 bg-green-600 hover:bg-green-700 active:bg-green-800"
                onClick={onClose}
              >
                Selesai
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Customers Page ────────────────────────────────────────────────────────────

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [newIds, setNewIds] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "regular" | "blocked" | "credit">("all");
  const [showModal, setShowModal] = useState(false);
  const [detailCustomer, setDetailCustomer] = useState<Customer | null>(null);
  const [editCustomer, setEditCustomer] = useState<Customer | null>(null);
  const [unblokCustomer, setUnblokCustomer] = useState<Customer | null>(null);
  const [unblokReason, setUnblokReason] = useState("");
  const [unblokError, setUnblokError] = useState("");

  useEffect(() => {
    let active = true;
    fetchCustomers().then(({ data }) => {
      if (!active) return;
      setCustomers(data.map((c: CustomerRow): Customer => ({
        id: c.id, name: c.name, phone: c.phone ?? undefined, address: c.address ?? undefined,
        type: c.type as CustomerType, notes: c.notes ?? undefined, isRegular: c.is_regular, isActive: c.is_active,
        isBlocked: c.is_blocked, blockReason: c.block_reason ?? undefined,
        totalPurchases: 0, validTxCount: c.valid_tx_count, creditBalance: c.credit_balance,
        creditLimit: c.credit_limit, createdAt: c.created_at,
      })));
      setLoadError("");
    }).catch((e) => {
      if (active) setLoadError(e instanceof Error ? e.message : "Data pelanggan gagal dimuat.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const filtered = customers.filter((c) => {
    const matchSearch =
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      (c.phone && c.phone.includes(search));
    const matchFilter =
      filter === "all" ||
      (filter === "regular" && c.isRegular) ||
      (filter === "blocked" && c.isBlocked) ||
      (filter === "credit" && c.creditBalance > 0);
    return matchSearch && matchFilter;
  });

  const stats = {
    total: customers.length,
    regular: customers.filter((c) => c.isRegular).length,
    blocked: customers.filter((c) => c.isBlocked).length,
    withCredit: customers.filter((c) => c.creditBalance > 0).length,
    totalCredit: customers.reduce((s, c) => s + c.creditBalance, 0),
  };

  function handleAddCustomer(customer: Customer) {
    setCustomers((prev) => [customer, ...prev]);
    setNewIds((prev) => new Set(prev).add(customer.id));
  }

  function handleCloseModal() {
    setShowModal(false);
  }

  return (
    <>
      <AppLayout
        title="Pelanggan"
        subtitle={`${stats.total} pelanggan · ${stats.withCredit} punya bon aktif`}
        headerActions={
          <Button size="sm" onClick={() => setShowModal(true)}>
            <Plus className="w-4 h-4" /> Tambah Pelanggan
          </Button>
        }
      >
        <div className="space-y-5">
          {loading && <p className="text-sm text-gray-500">Memuat data pelanggan…</p>}
          {loadError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{loadError}</p>}
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-card p-4 flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                <Users className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
                <p className="text-sm text-gray-500">Total</p>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-gray-100 shadow-card p-4 flex items-center gap-4">
              <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
                <Star className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{stats.regular}</p>
                <p className="text-sm text-gray-500">Pelanggan Tetap</p>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-gray-100 shadow-card p-4 flex items-center gap-4">
              <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center">
                <ShieldOff className="w-6 h-6 text-red-500" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{stats.blocked}</p>
                <p className="text-sm text-gray-500">Diblokir</p>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-gray-100 shadow-card p-4 flex items-center gap-4">
              <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center">
                <Wallet className="w-6 h-6 text-orange-500" />
              </div>
              <div>
                <p className="text-xl font-bold text-gray-900">{formatIDR(stats.totalCredit)}</p>
                <p className="text-sm text-gray-500">Total Bon Terutang</p>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau nomor telepon..."
              prefix={<Search className="w-4 h-4" />}
              wrapperClassName="flex-1"
            />
            <div className="flex gap-2">
              {(["all", "regular", "blocked", "credit"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                    filter === f
                      ? "bg-green-600 text-white shadow-sm"
                      : "bg-white border border-gray-200 text-gray-500 hover:border-gray-300"
                  }`}
                >
                  {f === "all" ? "Semua" :
                   f === "regular" ? "Tetap" :
                   f === "blocked" ? "Diblokir" : "Punya Bon"}
                </button>
              ))}
            </div>
          </div>

          {/* Customer Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((cust) => (
              <Card key={cust.id} hover className="relative overflow-hidden">
                {/* Top bar */}
                <div className={`absolute top-0 inset-x-0 h-1 ${
                  cust.isBlocked ? "bg-red-500" :
                  cust.isRegular ? "bg-green-500" : "bg-gray-200"
                }`} />

                {/* "Baru" label for newly added customers */}
                {newIds.has(cust.id) && (
                  <div className="absolute top-3 right-3 z-10">
                    <Badge variant="success" size="sm" dot>Baru</Badge>
                  </div>
                )}

                <div className="pt-1">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-lg ${
                        cust.isBlocked ? "bg-red-100 text-red-600" :
                        cust.isRegular ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"
                      }`}>
                        {cust.name.charAt(0)}
                      </div>
                      <div>
                        <p className="font-bold text-gray-900 leading-tight">{cust.name}</p>
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          {cust.isRegular && <Badge variant="default" size="sm" dot>Tetap</Badge>}
                          {cust.isBlocked && <Badge variant="danger" size="sm" dot>Blokir</Badge>}
                          <Badge variant="gray" size="sm">{cust.type}</Badge>
                        </div>
                      </div>
                    </div>
                    {/* Only show menu button if NOT "Baru" (avoids overlap) */}
                    {!newIds.has(cust.id) && (
                      <Button variant="ghost" size="icon-sm">
                        <MoreHorizontal className="w-4 h-4" />
                      </Button>
                    )}
                  </div>

                  {/* Info */}
                  <div className="space-y-2 mb-4">
                    {cust.phone && (
                      <div className="flex items-center gap-2 text-sm text-gray-500">
                        <Phone className="w-4 h-4 flex-shrink-0 text-gray-300" />
                        {cust.phone}
                      </div>
                    )}
                    {cust.address && (
                      <div className="flex items-center gap-2 text-sm text-gray-500">
                        <MapPin className="w-4 h-4 flex-shrink-0 text-gray-300" />
                        <span className="line-clamp-1">{cust.address}</span>
                      </div>
                    )}
                  </div>

                  {/* Transaksi valid */}
                  {cust.isRegular && (
                    <div className="mb-4">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="text-gray-500">Transaksi valid musim ini</span>
                        <span className={`font-semibold ${cust.validTxCount >= 20 ? "text-green-600" : "text-amber-600"}`}>
                          {cust.validTxCount}/20
                        </span>
                      </div>
                      <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            cust.validTxCount >= 20 ? "bg-green-500" :
                            cust.validTxCount >= 15 ? "bg-amber-500" : "bg-orange-500"
                          }`}
                          style={{ width: `${Math.min(100, (cust.validTxCount / 20) * 100)}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Credit info */}
                  {cust.creditBalance > 0 && (
                    <div className="bg-orange-50 rounded-xl p-3 mb-4 border border-orange-100">
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-gray-500">Bon Terutang</span>
                        <span className="font-bold text-orange-600">{formatIDR(cust.creditBalance)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-500">Sisa Plafon</span>
                        <span className="font-semibold text-gray-700">
                          {formatIDR(cust.creditLimit - cust.creditBalance)}
                        </span>
                      </div>
                      {/* Plafon progress */}
                      <div className="mt-2 w-full h-1.5 bg-orange-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-orange-400 rounded-full"
                          style={{ width: `${(cust.creditBalance / cust.creditLimit) * 100}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Total purchases */}
                  <div className="flex items-center justify-between text-sm border-t border-gray-50 pt-3">
                    <div className="flex items-center gap-1.5 text-gray-500">
                      <TrendingUp className="w-4 h-4" />
                      Total Pembelian
                    </div>
                    <span className="font-semibold text-gray-800">{formatIDR(cust.totalPurchases)}</span>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2 mt-3">
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => setDetailCustomer(cust)}>
                      <Eye className="w-4 h-4" />
                      Detail
                    </Button>
                    {cust.isBlocked ? (
                      <Button variant="success" size="sm" className="flex-1" onClick={() => { setUnblokCustomer(cust); setUnblokReason(""); setUnblokError(""); }}>
                        <Shield className="w-4 h-4" />
                        Unblokir
                      </Button>
                    ) : (
                      <Button variant="outline" size="sm" className="flex-1" onClick={() => setEditCustomer(cust)}>
                        <Edit className="w-4 h-4" />
                        Edit
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {filtered.length === 0 && (
            <div className="text-center py-16 text-gray-400">
              <User className="w-12 h-12 mx-auto mb-4 opacity-20" />
              <p className="font-medium">Pelanggan tidak ditemukan</p>
            </div>
          )}
        </div>
      </AppLayout>

      <AddCustomerModal
        open={showModal}
        onClose={handleCloseModal}
        onSuccess={handleAddCustomer}
      />

      {/* Modal Detail Pelanggan */}
      {detailCustomer && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md animate-slide-up overflow-hidden">
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-xl ${detailCustomer.isBlocked ? "bg-red-100 text-red-600" : "bg-green-100 text-green-700"}`}>
                  {detailCustomer.name.charAt(0)}
                </div>
                <div>
                  <h2 className="font-bold text-gray-900">{detailCustomer.name}</h2>
                  <div className="flex gap-1.5 mt-0.5">
                    {detailCustomer.isRegular && <Badge variant="default" size="sm">Tetap</Badge>}
                    {detailCustomer.isBlocked && <Badge variant="danger" size="sm">Diblokir</Badge>}
                    <Badge variant="gray" size="sm">{detailCustomer.type}</Badge>
                  </div>
                </div>
              </div>
              <button onClick={() => setDetailCustomer(null)} className="p-2 hover:bg-gray-100 rounded-xl"><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "Telepon", value: detailCustomer.phone || "—" },
                  { label: "Jenis", value: detailCustomer.type },
                  { label: "Total Pembelian", value: formatIDR(detailCustomer.totalPurchases) },
                  { label: "Tx Valid Musim Ini", value: `${detailCustomer.validTxCount}/20` },
                ].map((r,i) => (
                  <div key={i} className="bg-gray-50 rounded-xl p-3">
                    <p className="text-xs text-gray-400 mb-1">{r.label}</p>
                    <p className="text-sm font-semibold text-gray-800">{r.value}</p>
                  </div>
                ))}
              </div>
              {detailCustomer.address && (
                <div className="bg-gray-50 rounded-xl p-3">
                  <p className="text-xs text-gray-400 mb-1">Alamat</p>
                  <p className="text-sm text-gray-700">{detailCustomer.address}</p>
                </div>
              )}
              {detailCustomer.creditBalance > 0 && (
                <div className="bg-orange-50 border border-orange-100 rounded-xl p-4 space-y-2">
                  <p className="text-sm font-semibold text-orange-800">Bon Aktif</p>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Saldo Terutang</span>
                    <span className="font-bold text-orange-600">{formatIDR(detailCustomer.creditBalance)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Sisa Plafon</span>
                    <span className="font-semibold">{formatIDR(detailCustomer.creditLimit - detailCustomer.creditBalance)}</span>
                  </div>
                  <div className="w-full h-2 bg-orange-100 rounded-full overflow-hidden mt-1">
                    <div className="h-full bg-orange-400 rounded-full" style={{ width: `${(detailCustomer.creditBalance / detailCustomer.creditLimit) * 100}%` }} />
                  </div>
                </div>
              )}
              {detailCustomer.isBlocked && detailCustomer.blockReason && (
                <div className="bg-red-50 border border-red-100 rounded-xl p-3 text-sm text-red-700">
                  <p className="font-semibold mb-0.5">Alasan Blokir</p>
                  <p>{detailCustomer.blockReason}</p>
                </div>
              )}
            </div>
            <div className="px-6 pb-6 flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setDetailCustomer(null)}>Tutup</Button>
              <Button className="flex-1" onClick={() => { setDetailCustomer(null); setEditCustomer(detailCustomer); }}>
                <Edit className="w-4 h-4" /> Edit
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Edit Pelanggan */}
      {editCustomer && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md animate-slide-up overflow-hidden">
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
              <h2 className="font-bold text-gray-900">Edit Pelanggan</h2>
              <button onClick={() => setEditCustomer(null)} className="p-2 hover:bg-gray-100 rounded-xl"><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <EditCustomerForm
              customer={editCustomer}
              onSave={(updated) => {
                setCustomers(prev => prev.map(c => c.id === updated.id ? updated : c));
                setEditCustomer(null);
              }}
              onCancel={() => setEditCustomer(null)}
            />
          </div>
        </div>
      )}

      {/* Modal Unblokir */}
      {unblokCustomer && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md animate-slide-up overflow-hidden">
            <div className="flex items-center justify-between px-6 py-5 bg-green-50 border-b border-green-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
                  <Shield className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <h2 className="font-bold text-gray-900">Unblokir Pelanggan</h2>
                  <p className="text-xs text-gray-500">{unblokCustomer.name}</p>
                </div>
              </div>
              <button onClick={() => setUnblokCustomer(null)} className="p-2 hover:bg-green-100 rounded-xl"><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 text-sm text-amber-700">
                <p className="font-semibold mb-1">Alasan Blokir Sebelumnya</p>
                <p>{unblokCustomer.blockReason || "—"}</p>
              </div>
              <div>
                <label className="text-sm font-semibold text-gray-700 block mb-2">Alasan Unblokir <span className="text-red-500">*</span></label>
                <textarea
                  value={unblokReason}
                  onChange={e => { setUnblokReason(e.target.value); setUnblokError(""); }}
                  rows={3}
                  placeholder="Jelaskan alasan membuka blokir pelanggan ini..."
                  className={`w-full rounded-xl border px-3 py-2.5 text-sm focus:outline-none focus:ring-2 resize-none transition-colors ${unblokError ? "border-red-300 focus:ring-red-400" : "border-gray-200 focus:ring-green-500"}`}
                />
                {unblokError && <p className="mt-1 text-xs text-red-500">{unblokError}</p>}
              </div>
            </div>
            <div className="px-6 pb-6 flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setUnblokCustomer(null)}>Batal</Button>
              <Button className="flex-1 bg-green-600 hover:bg-green-700" onClick={() => {
                if (!unblokReason.trim()) { setUnblokError("Alasan unblokir wajib diisi"); return; }
                setCustomers(prev => prev.map(c => c.id === unblokCustomer.id ? { ...c, isBlocked: false, blockReason: undefined } : c));
                setUnblokCustomer(null);
              }}>
                <Shield className="w-4 h-4" /> Konfirmasi Unblokir
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
