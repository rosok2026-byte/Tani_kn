"use client";

import React from "react";
import { cn, formatIDR, percentChange } from "@/lib/utils";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string | number;
  isCurrency?: boolean;
  previousValue?: number;
  icon?: React.ReactNode;
  iconBg?: string;
  description?: string;
  trend?: "up" | "down" | "neutral";
  trendValue?: number;
  trendLabel?: string;
  variant?: "default" | "success" | "warning" | "danger" | "info" | "purple";
  className?: string;
  onClick?: () => void;
  loading?: boolean;
}

const variantConfig = {
  default: {
    iconBg: "bg-green-100",
    iconColor: "text-green-600",
    accent: "border-green-200",
    gradient: "from-green-50 to-transparent",
  },
  success: {
    iconBg: "bg-emerald-100",
    iconColor: "text-emerald-600",
    accent: "border-emerald-200",
    gradient: "from-emerald-50 to-transparent",
  },
  warning: {
    iconBg: "bg-amber-100",
    iconColor: "text-amber-600",
    accent: "border-amber-200",
    gradient: "from-amber-50 to-transparent",
  },
  danger: {
    iconBg: "bg-red-100",
    iconColor: "text-red-600",
    accent: "border-red-200",
    gradient: "from-red-50 to-transparent",
  },
  info: {
    iconBg: "bg-blue-100",
    iconColor: "text-blue-600",
    accent: "border-blue-200",
    gradient: "from-blue-50 to-transparent",
  },
  purple: {
    iconBg: "bg-purple-100",
    iconColor: "text-purple-600",
    accent: "border-purple-200",
    gradient: "from-purple-50 to-transparent",
  },
};

export function StatCard({
  title,
  value,
  isCurrency = false,
  previousValue,
  icon,
  description,
  trend,
  trendValue,
  trendLabel,
  variant = "default",
  className,
  onClick,
  loading = false,
}: StatCardProps) {
  const config = variantConfig[variant];
  const displayValue = isCurrency && typeof value === "number"
    ? formatIDR(value)
    : typeof value === "number"
    ? value.toLocaleString("id-ID")
    : value;

  const computedTrend = trend ?? (
    previousValue !== undefined && typeof value === "number"
      ? value > previousValue ? "up" : value < previousValue ? "down" : "neutral"
      : undefined
  );

  const computedTrendValue = trendValue ?? (
    previousValue !== undefined && typeof value === "number"
      ? Math.abs(percentChange(value, previousValue))
      : undefined
  );

  if (loading) {
    return (
      <div className={cn("bg-white rounded-2xl border border-gray-100 shadow-card p-5", className)}>
        <div className="animate-pulse space-y-3">
          <div className="flex items-center justify-between">
            <div className="h-9 w-9 bg-gray-200 rounded-xl" />
            <div className="h-4 w-20 bg-gray-200 rounded" />
          </div>
          <div className="h-4 w-24 bg-gray-200 rounded" />
          <div className="h-7 w-32 bg-gray-200 rounded" />
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "bg-white rounded-2xl border border-gray-100 shadow-card overflow-hidden relative",
        "transition-all duration-300",
        onClick && "cursor-pointer hover:shadow-card-hover hover:-translate-y-0.5",
        className
      )}
      onClick={onClick}
    >
      {/* Top gradient accent */}
      <div className={cn("absolute inset-x-0 top-0 h-1 bg-gradient-to-r", 
        variant === "default" && "from-green-400 to-emerald-500",
        variant === "success" && "from-emerald-400 to-teal-500",
        variant === "warning" && "from-amber-400 to-orange-500",
        variant === "danger" && "from-red-400 to-rose-500",
        variant === "info" && "from-blue-400 to-cyan-500",
        variant === "purple" && "from-purple-400 to-violet-500",
      )} />

      <div className="p-5 pt-6">
        <div className="flex items-start justify-between mb-3">
          {icon && (
            <div className={cn("p-2.5 rounded-xl", config.iconBg)}>
              <div className={cn("w-5 h-5", config.iconColor)}>{icon}</div>
            </div>
          )}
          {computedTrend && computedTrendValue !== undefined && (
            <div
              className={cn(
                "flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg",
                computedTrend === "up" && "bg-green-50 text-green-600",
                computedTrend === "down" && "bg-red-50 text-red-600",
                computedTrend === "neutral" && "bg-gray-50 text-gray-500"
              )}
            >
              {computedTrend === "up" && <TrendingUp className="w-3 h-3" />}
              {computedTrend === "down" && <TrendingDown className="w-3 h-3" />}
              {computedTrend === "neutral" && <Minus className="w-3 h-3" />}
              {computedTrendValue.toFixed(1)}%
            </div>
          )}
        </div>

        <p className="text-sm text-gray-500 font-medium mb-1">{title}</p>
        <p className="text-2xl font-bold text-gray-900 leading-tight">{displayValue}</p>

        {(description || trendLabel) && (
          <p className="text-xs text-gray-400 mt-2">
            {trendLabel || description}
          </p>
        )}
      </div>
    </div>
  );
}
