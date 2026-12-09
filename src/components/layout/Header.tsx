"use client";

import React, { useState } from "react";
import { Search, Bell, Settings, ChevronDown, User, LogOut, Menu } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { currentUser } from "@/data/mockData";
import { ROLE_LABELS } from "@/lib/utils";
import { logout } from "@/lib/api";

interface HeaderProps {
  title: string;
  subtitle?: string;
  onMenuClick?: () => void;
  actions?: React.ReactNode;
  user?: Record<string, unknown> | null;
}

export function Header({ title, subtitle, onMenuClick, actions, user }: HeaderProps) {
  const [showNotif, setShowNotif] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  const displayName =
    (user?.name as string) ||
    (user?.full_name as string) ||
    currentUser.name;
  const displayEmail = (user?.email as string) || currentUser.email;
  const displayRole = ((user?.role as string) || currentUser.role) as keyof typeof ROLE_LABELS;

  async function handleLogout() {
    await logout();
    window.location.assign("/login");
  }

  const now = new Date().toLocaleString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });

  const notifications = [
    { id: 1, type: "warning", text: "Stok Pakan Ayam hampir habis (15 kg)", time: "5 menit lalu" },
    { id: 2, type: "warning", text: "Stok Benih Jagung Hibrida = 0", time: "1 jam lalu" },
    { id: 3, type: "info", text: "3 pelanggan menunggak bon belum bayar", time: "2 jam lalu" },
    { id: 4, type: "success", text: "Pembelian PBL-20261115-0001 berhasil dipost", time: "kemarin" },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-gray-100 h-16 flex items-center px-6 gap-4">
      {/* Mobile menu button */}
      <button
        onClick={onMenuClick}
        className="lg:hidden p-2 rounded-xl text-gray-500 hover:bg-gray-100"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Title */}
      <div className="flex-1">
        <h1 className="text-lg font-bold text-gray-900 leading-tight">{title}</h1>
        {subtitle && <p className="text-xs text-gray-500">{subtitle}</p>}
      </div>

      {/* Date (hidden on small screens) */}
      <div className="hidden xl:block text-right">
        <p className="text-xs text-gray-400">{now}</p>
      </div>

      {/* Actions */}
      {actions && <div className="flex items-center gap-2">{actions}</div>}

      {/* Notifications */}
      <div className="relative">
        <button
          onClick={() => { setShowNotif(!showNotif); setShowProfile(false); }}
          className="relative p-2 rounded-xl text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-colors"
        >
          <Bell className="w-5 h-5" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full" />
        </button>

        {showNotif && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setShowNotif(false)} />
            <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-2xl shadow-xl border border-gray-100 z-50 overflow-hidden">
              <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                <h3 className="font-semibold text-gray-900">Notifikasi</h3>
                <span className="text-xs text-green-600 cursor-pointer hover:underline">Tandai semua dibaca</span>
              </div>
              <div className="divide-y divide-gray-50 max-h-80 overflow-y-auto">
                {notifications.map((notif) => (
                  <div key={notif.id} className="p-4 hover:bg-gray-50 cursor-pointer transition-colors">
                    <div className="flex gap-3">
                      <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                        notif.type === "warning" ? "bg-amber-400" :
                        notif.type === "danger" ? "bg-red-500" :
                        notif.type === "success" ? "bg-green-500" : "bg-blue-500"
                      }`} />
                      <div>
                        <p className="text-sm text-gray-700">{notif.text}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{notif.time}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-3 border-t border-gray-100">
                <button className="w-full text-center text-sm text-green-600 hover:text-green-700 font-medium">
                  Lihat semua notifikasi
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Profile */}
      <div className="relative">
        <button
          onClick={() => { setShowProfile(!showProfile); setShowNotif(false); }}
          className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl hover:bg-gray-100 transition-colors"
        >
          <div className="w-8 h-8 bg-gradient-to-br from-green-400 to-emerald-500 rounded-xl flex items-center justify-center">
            <span className="text-white font-bold text-sm">{displayName.charAt(0)}</span>
          </div>
          <div className="hidden sm:block text-left">
            <p className="text-sm font-semibold text-gray-900 leading-tight">{displayName.split(" ")[0]}</p>
            <p className="text-xs text-gray-500">{ROLE_LABELS[displayRole] || displayRole}</p>
          </div>
          <ChevronDown className="w-4 h-4 text-gray-400 hidden sm:block" />
        </button>

        {showProfile && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setShowProfile(false)} />
            <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-2xl shadow-xl border border-gray-100 z-50 overflow-hidden">
              <div className="p-4 border-b border-gray-100">
                <p className="font-semibold text-gray-900 text-sm">{displayName}</p>
                <p className="text-xs text-gray-500">{displayEmail}</p>
                <span className="inline-flex items-center mt-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">
                  {ROLE_LABELS[displayRole] || displayRole}
                </span>
              </div>
              <div className="p-2">
                <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                  <User className="w-4 h-4 text-gray-400" />
                  Profil Saya
                </button>
                <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                  <Settings className="w-4 h-4 text-gray-400" />
                  Pengaturan
                </button>
              </div>
              <div className="p-2 border-t border-gray-100">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-red-600 hover:bg-red-50 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  Keluar
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </header>
  );
}
