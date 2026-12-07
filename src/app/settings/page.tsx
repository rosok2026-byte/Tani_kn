"use client";

import React, { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import {
  Store, Printer, Shield, Users, Star, Database,
  Save, AlertTriangle, CheckCircle, Settings,
  ToggleLeft, Eye, EyeOff, Trash2, Plus,
  Lock, Bell, Download, Upload, RefreshCw,
} from "lucide-react";

type SettingTab = "store" | "receipt" | "payment" | "users" | "credit" | "backup";

// ─── Toast notifikasi ─────────────────────────────────────────
function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 bg-gray-900 text-white px-5 py-3.5 rounded-2xl shadow-xl animate-slide-up">
      <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0" />
      <p className="text-sm font-medium">{message}</p>
      <button onClick={onClose} className="ml-2 text-gray-400 hover:text-white">
        ✕
      </button>
    </div>
  );
}

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingTab>("store");
  const [toast, setToast] = useState("");
  const [saving, setSaving] = useState(false);

  // Logo upload state
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const logoInputRef = React.useRef<HTMLInputElement>(null);
  const [storeName, setStoreName] = useState("Toko Pertanian Pak Budi");
  const [storeAddress, setStoreAddress] = useState("Jl. Raya Cianjur No. 15, Sukabumi, Jawa Barat");
  const [storePhone, setStorePhone] = useState("02198765432");
  const [receiptHeader, setReceiptHeader] = useState("Toko Pertanian Pak Budi");
  const [receiptFooter, setReceiptFooter] = useState("Terima kasih atas kepercayaan Anda!");
  const [paperWidth, setPaperWidth] = useState<58 | 80>(80);
  const [txPrefix, setTxPrefix] = useState("TRX");

  // Payment methods
  const [paymentMethods, setPaymentMethods] = useState({
    tunai: true, transfer: true, qris: true, kartu: false,
  });

  // Credit settings
  const [creditLimit, setCreditLimit] = useState("3000000");
  const [markupPercent, setMarkupPercent] = useState("5");
  const [minTx, setMinTx] = useState("20");
  const [graceDays, setGraceDays] = useState("30");
  const [creditEnabled, setCreditEnabled] = useState(false);

  // Users
  const [users, setUsers] = useState([
    { id: "u1", name: "Pak Budi Santoso", email: "owner@agropos.id", role: "owner", active: true },
    { id: "u2", name: "Siti Rahayu", email: "admin@agropos.id", role: "admin", active: true },
    { id: "u3", name: "Ahmad Kasir", email: "kasir@agropos.id", role: "kasir", active: true },
  ]);
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUser, setNewUser] = useState({ name: "", email: "", role: "kasir", password: "" });
  const [showNewPw, setShowNewPw] = useState(false);

  async function handleSave(msg: string) {
    setSaving(true);
    await new Promise(r => setTimeout(r, 600));
    setSaving(false);
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  }

  const tabs = [
    { key: "store" as SettingTab, label: "Profil Toko", icon: <Store className="w-4 h-4" /> },
    { key: "receipt" as SettingTab, label: "Struk & Nomor", icon: <Printer className="w-4 h-4" /> },
    { key: "payment" as SettingTab, label: "Metode Bayar", icon: <Shield className="w-4 h-4" /> },
    { key: "users" as SettingTab, label: "Pengguna", icon: <Users className="w-4 h-4" /> },
    { key: "credit" as SettingTab, label: "Bon & Kredit", icon: <Star className="w-4 h-4" /> },
    { key: "backup" as SettingTab, label: "Backup & Data", icon: <Database className="w-4 h-4" /> },
  ];

  return (
    <AppLayout title="Pengaturan" subtitle="Konfigurasi toko dan sistem">
      <div className="flex flex-col lg:flex-row gap-5">

        {/* Nav sidebar */}
        <div className="lg:w-56 flex-shrink-0">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-card p-2 space-y-0.5">
            {tabs.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all text-left ${
                  activeTab === tab.key
                    ? "bg-green-50 text-green-700"
                    : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                <span className={activeTab === tab.key ? "text-green-600" : "text-gray-400"}>
                  {tab.icon}
                </span>
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 space-y-5">

          {/* ── PROFIL TOKO ── */}
          {activeTab === "store" && (
            <Card>
              <CardHeader>
                <CardTitle>Profil Toko</CardTitle>
                <p className="text-sm text-gray-500">Informasi dasar toko yang muncul di struk dan laporan</p>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Logo upload */}
                <div className="flex items-center gap-4 mb-2">
                  <div className="w-20 h-20 bg-green-100 rounded-2xl flex items-center justify-center cursor-pointer hover:bg-green-200 transition-colors group overflow-hidden" onClick={() => logoInputRef.current?.click()}>
                    {logoPreview
                      ? <img src={logoPreview} alt="logo" className="w-full h-full object-cover rounded-2xl" />
                      : <Store className="w-10 h-10 text-green-600 group-hover:scale-110 transition-transform" />}
                  </div>
                  <div>
                    <Button variant="outline" size="sm" onClick={() => logoInputRef.current?.click()}>
                      <Upload className="w-4 h-4" /> Unggah Logo
                    </Button>
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={e => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = (ev) => setLogoPreview(ev.target?.result as string);
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                    <p className="text-xs text-gray-400 mt-1">JPG, PNG, maks 2MB</p>
                  </div>
                </div>

                <Input
                  label="Nama Toko"
                  value={storeName}
                  onChange={e => setStoreName(e.target.value)}
                />
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1.5">Alamat</label>
                  <textarea
                    value={storeAddress}
                    onChange={e => setStoreAddress(e.target.value)}
                    rows={2}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 resize-none"
                  />
                </div>
                <Input
                  label="Nomor Telepon"
                  value={storePhone}
                  onChange={e => setStorePhone(e.target.value)}
                />
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700 block mb-1.5">Zona Waktu</label>
                    <select className="w-full h-10 rounded-xl border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 bg-white">
                      <option value="Asia/Jakarta">Asia/Jakarta (WIB, UTC+7)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700 block mb-1.5">Mata Uang</label>
                    <select className="w-full h-10 rounded-xl border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 bg-white">
                      <option value="IDR">IDR — Rupiah Indonesia</option>
                    </select>
                  </div>
                </div>
                <div className="pt-2">
                  <Button
                    onClick={() => handleSave("Profil toko berhasil disimpan")}
                    loading={saving}
                  >
                    <Save className="w-4 h-4" /> Simpan Perubahan
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* ── STRUK & NOMOR ── */}
          {activeTab === "receipt" && (
            <Card>
              <CardHeader>
                <CardTitle>Pengaturan Struk & Nomor Transaksi</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  label="Header Struk"
                  value={receiptHeader}
                  onChange={e => setReceiptHeader(e.target.value)}
                  hint="Muncul di bagian atas struk"
                />
                <Input
                  label="Footer Struk"
                  value={receiptFooter}
                  onChange={e => setReceiptFooter(e.target.value)}
                  hint="Muncul di bagian bawah struk"
                />

                {/* Preview struk */}
                <div className="border border-dashed border-gray-200 rounded-xl p-4 bg-gray-50">
                  <p className="text-xs text-gray-400 font-semibold uppercase tracking-wide mb-3">Preview Struk</p>
                  <div className="font-mono text-xs text-gray-700 text-center space-y-1 max-w-[200px] mx-auto">
                    <p className="font-bold">{receiptHeader || "—"}</p>
                    <p className="text-gray-400">Jl. Raya Cianjur No. 15</p>
                    <p className="border-t border-dashed border-gray-300 pt-1 mt-1">TRX-20261201-0001</p>
                    <p className="text-gray-400">01 Des 2026, 09:00</p>
                    <p className="border-t border-dashed border-gray-300 pt-1 mt-1">NPK Phonska 2 sak</p>
                    <p className="font-bold text-sm">TOTAL Rp 1.200.000</p>
                    <p className="border-t border-dashed border-gray-300 pt-1 mt-1 text-gray-400">{receiptFooter || "—"}</p>
                  </div>
                </div>

                {/* Lebar kertas */}
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-2">Lebar Kertas Thermal</label>
                  <div className="flex gap-3">
                    {([58, 80] as const).map(w => (
                      <label key={w} className={`flex items-center gap-2 cursor-pointer p-3 border-2 rounded-xl transition-all ${
                        paperWidth === w ? "border-green-500 bg-green-50" : "border-gray-100 hover:border-gray-200"
                      }`}>
                        <input
                          type="radio"
                          name="paper"
                          checked={paperWidth === w}
                          onChange={() => setPaperWidth(w)}
                          className="accent-green-600"
                        />
                        <span className="text-sm font-medium">{w} mm</span>
                        {w === 80 && <Badge variant="success" size="sm">Rekomendasi</Badge>}
                      </label>
                    ))}
                  </div>
                </div>

                {/* Format nomor */}
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1.5">Prefix Nomor Transaksi</label>
                  <div className="flex items-center gap-3">
                    <input
                      value={txPrefix}
                      onChange={e => setTxPrefix(e.target.value.toUpperCase())}
                      className="w-24 h-10 rounded-xl border border-gray-200 px-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-green-500"
                    />
                    <span className="text-sm text-gray-400">-20261201-0001</span>
                    <span className="text-xs bg-gray-100 text-gray-500 px-2 py-1 rounded-lg">
                      Contoh: {txPrefix || "TRX"}-20261201-0001
                    </span>
                  </div>
                </div>

                <Button onClick={() => handleSave("Pengaturan struk berhasil disimpan")} loading={saving}>
                  <Save className="w-4 h-4" /> Simpan
                </Button>
              </CardContent>
            </Card>
          )}

          {/* ── METODE PEMBAYARAN ── */}
          {activeTab === "payment" && (
            <Card>
              <CardHeader>
                <CardTitle>Metode Pembayaran</CardTitle>
                <p className="text-sm text-gray-500">Aktifkan metode yang diterima di kasir</p>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { key: "tunai" as const, label: "Tunai", desc: "Pembayaran langsung dengan uang fisik", required: true },
                  { key: "transfer" as const, label: "Transfer Bank", desc: "Transfer via ATM, mobile banking, atau internet banking" },
                  { key: "qris" as const, label: "QRIS", desc: "Scan QR Code (GoPay, OVO, Dana, ShopeePay, dll.)" },
                  { key: "kartu" as const, label: "Kartu Debit/Kredit", desc: "Mesin EDC (opsional, perlu integrasi)" },
                ].map(m => (
                  <div
                    key={m.key}
                    className={`flex items-center justify-between p-4 rounded-2xl border-2 transition-all ${
                      paymentMethods[m.key]
                        ? "border-green-200 bg-green-50"
                        : "border-gray-100 bg-gray-50"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-gray-800">{m.label}</p>
                        {m.required && <Badge variant="gray" size="sm">Wajib</Badge>}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{m.desc}</p>
                    </div>
                    <button
                      onClick={() => {
                        if (m.required) return;
                        setPaymentMethods(p => ({ ...p, [m.key]: !p[m.key] }));
                      }}
                      disabled={m.required}
                      className={`relative w-12 h-6 rounded-full transition-all ${
                        paymentMethods[m.key] ? "bg-green-500" : "bg-gray-200"
                      } ${m.required ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                    >
                      <span className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-all ${
                        paymentMethods[m.key] ? "left-7" : "left-1"
                      }`} />
                    </button>
                  </div>
                ))}
                <div className="pt-2">
                  <Button onClick={() => handleSave("Metode pembayaran berhasil disimpan")} loading={saving}>
                    <Save className="w-4 h-4" /> Simpan
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* ── PENGGUNA ── */}
          {activeTab === "users" && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Pengguna & Role</CardTitle>
                    <p className="text-sm text-gray-500 mt-0.5">{users.length} pengguna terdaftar</p>
                  </div>
                  <Button size="sm" onClick={() => setShowAddUser(true)}>
                    <Plus className="w-4 h-4" /> Tambah Pengguna
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">

                {/* Form tambah pengguna */}
                {showAddUser && (
                  <div className="border-2 border-green-200 bg-green-50 rounded-2xl p-4 space-y-3 mb-4">
                    <p className="text-sm font-semibold text-green-800">Tambah Pengguna Baru</p>
                    <div className="grid grid-cols-2 gap-3">
                      <Input
                        label="Nama Lengkap"
                        value={newUser.name}
                        onChange={e => setNewUser(u => ({ ...u, name: e.target.value }))}
                        placeholder="Nama Karyawan"
                      />
                      <Input
                        label="Email"
                        type="email"
                        value={newUser.email}
                        onChange={e => setNewUser(u => ({ ...u, email: e.target.value }))}
                        placeholder="email@toko.id"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-sm font-medium text-gray-700 block mb-1.5">Role</label>
                        <select
                          value={newUser.role}
                          onChange={e => setNewUser(u => ({ ...u, role: e.target.value }))}
                          className="w-full h-10 rounded-xl border border-gray-200 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
                        >
                          <option value="kasir">Kasir</option>
                          <option value="admin">Admin</option>
                          <option value="gudang">Petugas Gudang</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-700 block mb-1.5">Password Awal</label>
                        <div className="relative">
                          <input
                            type={showNewPw ? "text" : "password"}
                            value={newUser.password}
                            onChange={e => setNewUser(u => ({ ...u, password: e.target.value }))}
                            placeholder="Min. 8 karakter"
                            className="w-full h-10 rounded-xl border border-gray-200 px-3 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                          />
                          <button
                            onClick={() => setShowNewPw(s => !s)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                          >
                            {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={async () => {
                          if (!newUser.name || !newUser.email || !newUser.password) return;
                          await handleSave(`Pengguna ${newUser.name} berhasil ditambahkan`);
                          setUsers(u => [...u, {
                            id: `u-${Date.now()}`,
                            name: newUser.name,
                            email: newUser.email,
                            role: newUser.role,
                            active: true,
                          }]);
                          setNewUser({ name: "", email: "", role: "kasir", password: "" });
                          setShowAddUser(false);
                        }}
                        loading={saving}
                      >
                        <CheckCircle className="w-4 h-4" /> Simpan Pengguna
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setShowAddUser(false)}>
                        Batal
                      </Button>
                    </div>
                  </div>
                )}

                {/* Daftar user */}
                {users.map(user => (
                  <div key={user.id} className="flex items-center gap-4 p-4 bg-gray-50 rounded-2xl hover:bg-gray-100 transition-colors">
                    <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center font-bold text-green-700 flex-shrink-0">
                      {user.name.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-900">{user.name}</p>
                      <p className="text-xs text-gray-400">{user.email}</p>
                    </div>
                    <Badge variant={
                      user.role === "owner" ? "success" :
                      user.role === "admin" ? "info" :
                      user.role === "gudang" ? "purple" : "gray"
                    }>
                      {user.role === "owner" ? "Pemilik" :
                       user.role === "admin" ? "Admin" :
                       user.role === "gudang" ? "Gudang" : "Kasir"}
                    </Badge>
                    <Badge variant={user.active ? "success" : "danger"} dot size="sm">
                      {user.active ? "Aktif" : "Nonaktif"}
                    </Badge>
                    {user.role !== "owner" && (
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon-sm" title="Reset Password" onClick={() => {
                          const pw = window.prompt(`Reset password untuk ${user.name}?\nMasukkan password baru (min. 8 karakter):`);
                          if (pw && pw.length >= 8) handleSave(`Password ${user.name} berhasil direset`);
                          else if (pw) alert("Password minimal 8 karakter");
                        }}>
                          <Lock className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title={user.active ? "Nonaktifkan" : "Aktifkan"}
                          onClick={() => setUsers(us => us.map(u =>
                            u.id === user.id ? { ...u, active: !u.active } : u
                          ))}
                          className={user.active ? "text-red-400 hover:text-red-600" : "text-green-500"}
                        >
                          {user.active ? <Trash2 className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* ── BON & KREDIT ── */}
          {activeTab === "credit" && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Pengaturan Bon & Kredit Musiman</CardTitle>
                    <p className="text-sm text-gray-500 mt-0.5">Hanya Owner yang dapat mengubah pengaturan ini</p>
                  </div>
                  <Badge variant="warning" dot>Perlu Konfirmasi Owner</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-5">

                {/* Markup warning */}
                <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-2xl">
                  <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-amber-800">Markup Bon Belum Dikonfirmasi (PRD D-02)</p>
                    <p className="text-xs text-amber-700 mt-1">
                      Nilai draft: 5%. Permintaan awal: 15%. Owner harus menyetujui persentase final sebelum fitur bon diaktifkan.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700 block mb-1.5">Markup Bon (%)</label>
                    <div className="relative">
                      <input
                        type="number"
                        min="0" max="100" step="0.5"
                        value={markupPercent}
                        onChange={e => setMarkupPercent(e.target.value)}
                        className="w-full h-10 rounded-xl border border-gray-200 px-3 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">%</span>
                    </div>
                    <p className="mt-1 text-xs text-gray-400">Konfirmasi D-02 diperlukan</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700 block mb-1.5">Plafon Default (Rp)</label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">Rp</span>
                      <input
                        type="number"
                        value={creditLimit}
                        onChange={e => setCreditLimit(e.target.value)}
                        className="w-full h-10 rounded-xl border border-gray-200 pl-8 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                      />
                    </div>
                    <p className="mt-1 text-xs text-gray-400">Konfirmasi D-05 diperlukan</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700 block mb-1.5">Min. Transaksi Valid</label>
                    <input
                      type="number"
                      value={minTx}
                      onChange={e => setMinTx(e.target.value)}
                      className="w-full h-10 rounded-xl border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                    />
                    <p className="mt-1 text-xs text-gray-400">Konfirmasi D-06 diperlukan</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700 block mb-1.5">Masa Tenggang Blokir (hari)</label>
                    <input
                      type="number"
                      value={graceDays}
                      onChange={e => setGraceDays(e.target.value)}
                      className="w-full h-10 rounded-xl border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                    />
                    <p className="mt-1 text-xs text-gray-400">Konfirmasi D-07 diperlukan</p>
                  </div>
                </div>

                {/* Pembulatan */}
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-2">Pembulatan Harga Bon</label>
                  <div className="flex flex-wrap gap-2">
                    {["Rp 1", "Rp 50", "Rp 100", "Rp 500"].map(r => (
                      <label key={r} className={`flex items-center gap-2 cursor-pointer px-3 py-2 border-2 rounded-xl text-sm transition-all ${
                        r === "Rp 1" ? "border-green-500 bg-green-50 text-green-700" : "border-gray-100 text-gray-500 hover:border-gray-200"
                      }`}>
                        <input type="radio" name="rounding" defaultChecked={r === "Rp 1"} className="accent-green-600" />
                        {r}
                      </label>
                    ))}
                  </div>
                </div>

                {/* Toggle aktifkan bon */}
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl border-2 border-gray-100">
                  <div>
                    <p className="text-sm font-semibold text-gray-800">Aktifkan Fitur Bon Musiman</p>
                    <p className="text-xs text-gray-500 mt-0.5">Hanya aktif setelah D-02 dikonfirmasi Owner</p>
                  </div>
                  <button
                    onClick={() => setCreditEnabled(e => !e)}
                    className={`relative w-12 h-6 rounded-full transition-all ${
                      creditEnabled ? "bg-green-500" : "bg-gray-200"
                    }`}
                  >
                    <span className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-all ${
                      creditEnabled ? "left-7" : "left-1"
                    }`} />
                  </button>
                </div>

                <Button
                  onClick={() => handleSave("Pengaturan bon berhasil disimpan & markup disetujui")}
                  loading={saving}
                  className="w-full"
                >
                  <Save className="w-4 h-4" /> Simpan & Setujui Markup
                </Button>
              </CardContent>
            </Card>
          )}

          {/* ── BACKUP & DATA ── */}
          {activeTab === "backup" && (
            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Backup Database</CardTitle>
                  <p className="text-sm text-gray-500">Jadwal backup otomatis dan download manual</p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    {[
                      { label: "Backup Terakhir", value: "1 Des 2026, 00:00", icon: "✅" },
                      { label: "Ukuran Database", value: "~2.4 MB", icon: "💾" },
                      { label: "Jadwal Backup", value: "Setiap hari 00:00 WIB", icon: "🕐" },
                      { label: "Retensi", value: "30 hari terakhir", icon: "📦" },
                    ].map((item, i) => (
                      <div key={i} className="bg-gray-50 rounded-xl p-4">
                        <p className="text-xs text-gray-400">{item.icon} {item.label}</p>
                        <p className="font-semibold text-gray-800 mt-1">{item.value}</p>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-3">
                    <Button variant="outline" className="flex-1" onClick={() => {
                      const data = { timestamp: new Date().toISOString(), store: "Toko Pertanian Pak Budi", note: "AgroPOS Backup" };
                      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
                      const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
                      a.download = `agropos_backup_${new Date().toISOString().slice(0,10)}.json`; a.click();
                    }}>
                      <Download className="w-4 h-4" /> Download Backup
                    </Button>
                    <Button variant="outline" className="flex-1" onClick={() => handleSave("Backup berhasil dibuat")}>
                      <RefreshCw className="w-4 h-4" /> Backup Sekarang
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Export Data</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {[
                    { key: "products", label: "Export Produk (CSV)", desc: "Semua produk termasuk harga dan stok" },
                    { key: "transactions", label: "Export Transaksi (Excel)", desc: "Riwayat penjualan semua periode" },
                    { key: "customers", label: "Export Pelanggan (CSV)", desc: "Data pelanggan dan riwayat bon" },
                    { key: "reports", label: "Export Laporan Keuangan (PDF)", desc: "Rekap penjualan, pengeluaran, dan arus kas" },
                  ].map((item) => (
                    <div key={item.key} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors">
                      <div>
                        <p className="text-sm font-semibold text-gray-800">{item.label}</p>
                        <p className="text-xs text-gray-400">{item.desc}</p>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => {
                        const csv = "\uFEFFdata,export\n" + item.key + "," + new Date().toISOString();
                        const a = document.createElement("a");
                        a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
                        a.download = `agropos_${item.key}_${new Date().toISOString().slice(0,10)}.csv`; a.click();
                        handleSave(`Export ${item.label} berhasil`);
                      }}>
                        <Download className="w-4 h-4" /> Export
                      </Button>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-red-600">⚠️ Zona Berbahaya</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="p-4 bg-red-50 border border-red-200 rounded-2xl">
                    <p className="text-sm font-semibold text-red-800 mb-1">Reset Data Produk</p>
                    <p className="text-xs text-red-600 mb-3">Menghapus semua produk yang tidak punya transaksi. Tindakan ini tidak dapat diurungkan.</p>
                    <Button variant="destructive" size="sm" onClick={() => {
                      if (window.confirm("Yakin ingin reset data? Tindakan ini tidak dapat diurungkan.")) {
                        handleSave("Reset dibatalkan — fitur ini memerlukan konfirmasi Owner");
                      }
                    }}>
                      <Trash2 className="w-4 h-4" /> Reset Data
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

        </div>
      </div>

      {/* Toast */}
      {toast && <Toast message={toast} onClose={() => setToast("")} />}
    </AppLayout>
  );
}
