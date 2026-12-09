"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Users,
  Truck,
  Receipt,
  BarChart3,
  Settings,
  Sprout,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Wallet,
  ClipboardList,
  Star,
  FileText,
  Bell,
  HelpCircle,
  Boxes,
} from "lucide-react";
import { currentUser, mockDashboardKPI } from "@/data/mockData";
import { ROLE_LABELS } from "@/lib/utils";
import { logout } from "@/lib/api";

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  badge?: string | number;
  badgeVariant?: "success" | "warning" | "danger" | "info";
  roles?: string[];
  children?: NavItem[];
}

const navItems: NavItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: <LayoutDashboard className="w-5 h-5" />,
  },
  {
    label: "Kasir / POS",
    href: "/pos",
    icon: <ShoppingCart className="w-5 h-5" />,
  },
  {
    label: "Produk",
    href: "/products",
    icon: <Package className="w-5 h-5" />,
  },
  {
    label: "Stok & Gudang",
    href: "/inventory",
    icon: <Boxes className="w-5 h-5" />,
    badge: "2",
    badgeVariant: "warning",
  },
  {
    label: "Pembelian",
    href: "/purchases",
    icon: <Truck className="w-5 h-5" />,
  },
  {
    label: "Pelanggan",
    href: "/customers",
    icon: <Users className="w-5 h-5" />,
  },
  {
    label: "Bon / Kredit",
    href: "/bon",
    icon: <Star className="w-5 h-5" />,
    badge: "3",
    badgeVariant: "info",
  },
  {
    label: "Pengeluaran",
    href: "/expenses",
    icon: <Wallet className="w-5 h-5" />,
  },
  {
    label: "Transaksi",
    href: "/transactions",
    icon: <Receipt className="w-5 h-5" />,
  },
  {
    label: "Laporan",
    href: "/reports",
    icon: <BarChart3 className="w-5 h-5" />,
    roles: ["owner", "admin"],
  },
  {
    label: "Pengaturan",
    href: "/settings",
    icon: <Settings className="w-5 h-5" />,
    roles: ["owner", "admin"],
  },
];

interface SidebarProps {
  collapsed?: boolean;
  onToggle?: () => void;
  user?: Record<string, unknown> | null;
}

export function Sidebar({ collapsed = false, onToggle, user }: SidebarProps) {
  const pathname = usePathname();

  const displayName =
    (user?.name as string) ||
    (user?.full_name as string) ||
    currentUser.name;
  const displayRole = ((user?.role as string) || currentUser.role) as keyof typeof ROLE_LABELS;

  async function handleLogout() {
    await logout();
    window.location.assign("/login");
  }

  const filteredItems = navItems.filter(
    (item) => !item.roles || item.roles.includes(displayRole)
  );

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-50 flex flex-col bg-gray-950 transition-all duration-300 ease-in-out",
        collapsed ? "w-16" : "w-64"
      )}
    >
      {/* Logo area */}
      <div className={cn(
        "flex items-center border-b border-gray-800 h-16 flex-shrink-0",
        collapsed ? "justify-center px-3" : "px-5"
      )}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-gradient-to-br from-green-400 to-emerald-600 rounded-xl flex items-center justify-center shadow-glow flex-shrink-0">
            <Sprout className="w-5 h-5 text-white" />
          </div>
          {!collapsed && (
            <div className="animate-fade-in">
              <p className="font-bold text-white text-base leading-tight">Tani_Kun</p>
              <p className="text-xs text-gray-400 leading-tight">Toko Pertanian</p>
            </div>
          )}
        </div>
        <button
          onClick={onToggle}
          className="ml-auto p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-0.5">
        {!collapsed && (
          <p className="px-3 pb-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">
            Menu Utama
          </p>
        )}
        {filteredItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group relative",
                isActive
                  ? "bg-green-500/20 text-green-400"
                  : "text-gray-400 hover:bg-gray-800 hover:text-gray-200"
              )}
              title={collapsed ? item.label : undefined}
            >
              <span className={cn(
                "flex-shrink-0 transition-colors",
                isActive ? "text-green-400" : "text-gray-400 group-hover:text-gray-200"
              )}>
                {item.icon}
              </span>
              {!collapsed && (
                <>
                  <span className="flex-1">{item.label}</span>
                  {item.badge && (
                    <span className={cn(
                      "text-xs font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center",
                      item.badgeVariant === "warning" && "bg-amber-500 text-white",
                      item.badgeVariant === "danger" && "bg-red-500 text-white",
                      item.badgeVariant === "info" && "bg-blue-500 text-white",
                      item.badgeVariant === "success" && "bg-green-500 text-white",
                      !item.badgeVariant && "bg-green-500 text-white",
                    )}>
                      {item.badge}
                    </span>
                  )}
                </>
              )}
              {/* Active indicator */}
              {isActive && (
                <span className="absolute inset-y-0 right-0 w-1 bg-green-400 rounded-l-full" />
              )}
              {/* Tooltip for collapsed */}
              {collapsed && (
                <div className="absolute left-14 bg-gray-900 text-white text-xs font-medium px-2.5 py-1.5 rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50 shadow-lg border border-gray-700">
                  {item.label}
                  {item.badge && (
                    <span className="ml-1.5 bg-green-500 text-white text-xs px-1 rounded">
                      {item.badge}
                    </span>
                  )}
                </div>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Low stock alert */}
      {!collapsed && mockDashboardKPI.lowStockCount > 0 && (
        <div className="mx-2 mb-2">
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">
            <div className="flex items-center gap-2 text-amber-400">
              <Bell className="w-4 h-4 flex-shrink-0" />
              <div>
                <p className="text-xs font-semibold">{mockDashboardKPI.lowStockCount} produk stok rendah</p>
                <p className="text-xs text-amber-400/70">Perlu restok segera</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* User profile */}
      <div className={cn(
        "border-t border-gray-800 p-3 flex-shrink-0",
        collapsed ? "flex justify-center" : ""
      )}>
        {collapsed ? (
          <div className="w-9 h-9 bg-gradient-to-br from-green-400 to-emerald-500 rounded-xl flex items-center justify-center cursor-pointer hover:scale-105 transition-transform">
            <span className="text-white font-bold text-sm">
              {displayName.charAt(0)}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-gradient-to-br from-green-400 to-emerald-500 rounded-xl flex items-center justify-center flex-shrink-0">
              <span className="text-white font-bold text-sm">
                {displayName.charAt(0)}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white truncate">{displayName}</p>
              <p className="text-xs text-gray-400">{ROLE_LABELS[displayRole] || displayRole}</p>
            </div>
            <button
              onClick={handleLogout}
              title="Keluar"
              className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
