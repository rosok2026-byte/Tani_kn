"use client";

import React, { useState, useRef, useEffect } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { formatIDR, getStockStatus } from "@/lib/utils";
import {
  fetchActiveSeason,
  fetchApprovedCreditMarkup,
  fetchCustomers,
  fetchProducts,
  finalizeSale,
  USE_SUPABASE,
  type Product as ApiProduct,
  type CustomerRow,
} from "@/lib/api";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  Banknote,
  Smartphone,
  CreditCard,
  User,
  X,
  CheckCircle,
  AlertCircle,
  Star,
  Printer,
  ChevronDown,
  Barcode,
  Info,
} from "lucide-react";

interface CartItem {
  productId: string;
  productName: string;
  productSku: string;
  unit: POSUnit;
  quantity: number;
  unitPrice: number;
  discount: number;
  lineTotal: number;
  isSubsidized: boolean;
  currentStock: number;
}

interface POSUnit {
  unitId: string;
  unitName: string;
  unitSymbol: string;
  factorToBase: number;
  isBase: boolean;
  sellable: boolean;
  cashPrice: number;
}

interface POSProduct {
  id: string;
  sku: string;
  barcode: string | null;
  name: string;
  isSubsidized: boolean;
  isActive: boolean;
  currentStock: number;
  minStock: number;
  baseUnitSymbol: string;
  units: POSUnit[];
}

interface POSCustomer {
  id: string;
  name: string;
  phone: string | null;
  isRegular: boolean;
  isActive: boolean;
  isBlocked: boolean;
  blockReason: string | null;
  validTxCount: number;
  eligibleForCredit: boolean;
  creditBalance: number;
  creditLimit: number;
}

function mapProduct(product: ApiProduct): POSProduct {
  return {
    id: product.id,
    sku: product.sku,
    barcode: product.barcode,
    name: product.name,
    isSubsidized: product.is_subsidized,
    isActive: product.is_active,
    currentStock: product.current_stock,
    minStock: product.min_stock,
    baseUnitSymbol: product.base_unit_symbol ?? "",
    units: (product.product_units ?? []).map((unit) => ({
      unitId: unit.unit_id,
      unitName: unit.unit_name ?? "",
      unitSymbol: unit.unit_symbol ?? "",
      factorToBase: unit.factor_to_base,
      isBase: unit.is_base,
      sellable: unit.sellable,
      cashPrice: unit.cash_price,
    })),
  };
}

function mapCustomer(customer: CustomerRow): POSCustomer {
  return {
    id: customer.id,
    name: customer.name,
    phone: customer.phone,
    isRegular: customer.is_regular,
    isActive: customer.is_active,
    isBlocked: customer.is_blocked,
    blockReason: customer.block_reason,
    validTxCount: customer.valid_tx_count,
    eligibleForCredit: customer.eligible_for_credit,
    creditBalance: customer.credit_balance,
    creditLimit: customer.credit_limit,
  };
}

type PaymentType = "tunai" | "transfer" | "qris";
type PriceType = "cash" | "credit";

export default function POSPage() {
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<string | null>(null);
  const [priceType, setPriceType] = useState<PriceType>("cash");
  const [paymentMethod, setPaymentMethod] = useState<PaymentType>("tunai");
  const [cashInput, setCashInput] = useState("");
  const [showPayment, setShowPayment] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showCustomerSelect, setShowCustomerSelect] = useState(false);
  const [notification, setNotification] = useState<{ type: "error" | "warning" | "info"; msg: string } | null>(null);
  const [lastTxNumber, setLastTxNumber] = useState("");
  const [products, setProducts] = useState<POSProduct[]>([]);
  const [customers, setCustomers] = useState<POSCustomer[]>([]);
  const [markupPercent, setMarkupPercent] = useState(0);
  const [activeSeasonId, setActiveSeasonId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const savingRef = useRef(false);

  useEffect(() => {
    if (!showPayment && !showSuccess) {
      searchRef.current?.focus();
    }
  }, [showPayment, showSuccess]);

  const filteredProducts = products.filter(
    (p) =>
      p.isActive &&
      (search === "" ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.sku.toLowerCase().includes(search.toLowerCase()) ||
        (p.barcode && p.barcode.includes(search)))
  );

  function showNotif(type: "error" | "warning" | "info", msg: string) {
    setNotification({ type, msg });
    setTimeout(() => setNotification(null), 3500);
  }

  useEffect(() => {
    let active = true;
    async function loadPOSData() {
      try {
        const [productResult, customerResult, season] = await Promise.all([
          fetchProducts({ is_active: true, page_size: 1000 }),
          fetchCustomers({ page: 1 }),
          fetchActiveSeason(),
        ]);
        if (!active) return;
        setProducts(productResult.data.map(mapProduct));
        setCustomers(customerResult.data.map(mapCustomer));
        setActiveSeasonId(season?.id ?? null);
        if (USE_SUPABASE) {
          const markup = await fetchApprovedCreditMarkup().catch(() => 0);
          if (active) setMarkupPercent(markup);
        }
      } catch (error: unknown) {
        if (!active) return;
        setLoadError(error instanceof Error ? error.message : "Gagal memuat data kasir.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadPOSData();
    return () => { active = false; };
  }, []);

  function addToCart(product: POSProduct, unit?: POSUnit) {
    if (product.isSubsidized) {
      showNotif("error", `${product.name} adalah produk bersubsidi dan tidak dapat dijual.`);
      return;
    }
    if (!product.isActive) {
      showNotif("warning", `${product.name} sedang nonaktif.`);
      return;
    }

    const selectedUnit = unit || product.units.find((u) => u.sellable && !u.isBase) || product.units.find((u) => u.isBase && u.sellable);
    if (!selectedUnit) {
      showNotif("error", `${product.name} belum memiliki satuan jual.`);
      return;
    }
    const price = priceType === "credit"
      ? Math.round(selectedUnit.cashPrice * (1 + markupPercent / 100))
      : selectedUnit.cashPrice;

    const existing = cart.findIndex(
      (c) => c.productId === product.id && c.unit.unitId === selectedUnit.unitId
    );

    if (existing >= 0) {
      const newQty = cart[existing].quantity + 1;
      const neededBase = newQty * selectedUnit.factorToBase;
      if (neededBase > product.currentStock) {
        showNotif("warning", `Stok tidak cukup. Tersedia: ${product.currentStock} ${product.baseUnitSymbol}`);
        return;
      }
      setCart((prev) =>
        prev.map((c, i) =>
          i === existing
            ? { ...c, quantity: newQty, lineTotal: (price - c.discount) * newQty }
            : c
        )
      );
    } else {
      setCart((prev) => [
        ...prev,
        {
          productId: product.id,
          productName: product.name,
          productSku: product.sku,
          unit: selectedUnit,
          quantity: 1,
          unitPrice: price,
          discount: 0,
          lineTotal: price,
          isSubsidized: product.isSubsidized,
          currentStock: product.currentStock,
        },
      ]);
    }
    setSearch("");
    searchRef.current?.focus();
  }

  function updateQty(index: number, delta: number) {
    setCart((prev) => {
      const item = prev[index];
      const newQty = item.quantity + delta;
      if (newQty <= 0) return prev.filter((_, i) => i !== index);
      const neededBase = newQty * item.unit.factorToBase;
      const product = products.find((p) => p.id === item.productId);
      if (delta > 0 && product && neededBase > product.currentStock) {
        showNotif("warning", `Stok tidak cukup. Tersedia: ${product.currentStock} ${product.baseUnitSymbol}`);
        return prev;
      }
      return prev.map((c, i) =>
        i === index
          ? { ...c, quantity: newQty, lineTotal: (c.unitPrice - c.discount) * newQty }
          : c
      );
    });
  }

  function removeItem(index: number) {
    setCart((prev) => prev.filter((_, i) => i !== index));
  }

  function clearCart() {
    setCart([]);
    setSelectedCustomer(null);
    setPriceType("cash");
    setCashInput("");
    setShowPayment(false);
    setSearch("");
  }

  const subtotal = cart.reduce((s, i) => s + i.lineTotal, 0);
  const cashInputNum = parseFloat(cashInput.replace(/\D/g, "")) || 0;
  const change = cashInputNum - subtotal;
  const selectedCust = customers.find((c) => c.id === selectedCustomer);

  async function handlePayment() {
    if (cart.length === 0 || savingRef.current) return;

    if (priceType === "credit") {
      if (!selectedCustomer) {
        showNotif("error", "Pilih pelanggan untuk transaksi bon.");
        return;
      }
      if (!selectedCust?.isRegular) {
        showNotif("error", "Pelanggan belum ditetapkan sebagai pelanggan tetap.");
        return;
      }
      if (selectedCust.isBlocked) {
        showNotif("error", "Pelanggan diblokir: " + selectedCust.blockReason);
        return;
      }
      if (selectedCust.validTxCount < 20) {
        showNotif("error", `Transaksi valid musim ini baru ${selectedCust.validTxCount} dari 20.`);
        return;
      }
      if (!selectedCust.eligibleForCredit || !activeSeasonId || markupPercent <= 0) {
        showNotif("error", "Pelanggan belum memenuhi syarat bon atau pengaturan bon belum tersedia.");
        return;
      }
      if (selectedCust.creditBalance + subtotal > selectedCust.creditLimit) {
        const remaining = selectedCust.creditLimit - selectedCust.creditBalance;
        showNotif("error", `Melebihi plafon. Sisa ${formatIDR(remaining)}, transaksi ${formatIDR(subtotal)}, kurang ${formatIDR(subtotal - remaining)}.`);
        return;
      }
    }

    if (paymentMethod === "tunai" && cashInputNum < subtotal) {
      showNotif("warning", "Nominal pembayaran kurang dari total.");
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const result = await finalizeSale({
        idempotency_key: crypto.randomUUID(),
        customer_id: selectedCustomer,
        price_type: priceType,
        season_id: priceType === "credit" ? activeSeasonId : null,
        items: cart.map((item) => ({
          product_id: item.productId,
          unit_id: item.unit.unitId,
          quantity: item.quantity,
          unit_price: item.unit.cashPrice,
          discount: item.discount,
        })),
        payments: priceType === "cash" ? [{
          method: paymentMethod,
          amount: paymentMethod === "tunai" ? subtotal : subtotal,
          change_given: paymentMethod === "tunai" ? Math.max(0, change) : 0,
        }] : [],
      });
      setLastTxNumber(result.number);
      setShowSuccess(true);
    } catch (error) {
      showNotif("error", error instanceof Error ? error.message : "Transaksi gagal disimpan.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const cashSuggestions = [
    Math.ceil(subtotal / 10000) * 10000,
    Math.ceil(subtotal / 50000) * 50000,
    Math.ceil(subtotal / 100000) * 100000,
  ].filter((v, i, arr) => arr.indexOf(v) === i && v >= subtotal).slice(0, 3);

  function printReceipt() {
    const selectedCust = customers.find((c) => c.id === selectedCustomer);
    const storeName = "Toko Pertanian Pak Budi";
    const storeAddr = "Jl. Raya Cianjur No. 15";
    const lines = [
      `<center><b>${storeName}</b></center>`,
      `<center>${storeAddr}</center>`,
      `<hr/>`,
      `<b>No:</b> ${lastTxNumber}`,
      `<b>Tgl:</b> ${new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}`,
      `<b>Kasir:</b> Ahmad Kasir`,
      selectedCust ? `<b>Pelanggan:</b> ${selectedCust.name}` : "",
      `<hr/>`,
      ...cart.map(item =>
        `${item.productName}<br/>&nbsp;&nbsp;${item.quantity} ${item.unit.unitSymbol} × ${formatIDR(item.unitPrice)} = <b>${formatIDR(item.lineTotal)}</b>`
      ),
      `<hr/>`,
      priceType === "credit"
        ? `<b>BON MUSIMAN (+${markupPercent}%)</b>`
        : `<b>TOTAL: ${formatIDR(subtotal)}</b>`,
      paymentMethod === "tunai" && cashInputNum > 0
        ? `Bayar: ${formatIDR(cashInputNum)}<br/>Kembalian: ${formatIDR(Math.max(0, change))}`
        : `Metode: ${paymentMethod.toUpperCase()}`,
      `<hr/>`,
      `<center>Terima kasih atas kepercayaan Anda!</center>`,
    ].filter(Boolean).join("<br/>");

    const w = window.open("", "_blank", "width=320,height=600");
    if (!w) return;
    w.document.write(`
      <!DOCTYPE html><html><head>
      <style>body{font-family:'Courier New',monospace;font-size:12px;padding:10px;width:280px}hr{border:none;border-top:1px dashed #000;margin:6px 0}center{text-align:center}</style>
      </head><body>${lines}<script>window.onload=()=>{window.print();window.close()}<\/script></body></html>
    `);
    w.document.close();
  }

  return (
    <AppLayout title="Kasir / POS" subtitle="Transaksi penjualan">
      <div className="flex flex-col lg:flex-row gap-4 h-[calc(100vh-10rem)]">
        {/* Left: Product Search */}
        <div className="flex-1 flex flex-col gap-4 min-w-0">
          {/* Search */}
          <div className="relative">
            <Input
              ref={searchRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama/SKU/barcode produk... (Enter atau scan)"
              prefix={<Search className="w-4 h-4" />}
              suffix={<Barcode className="w-4 h-4" />}
              className="h-12 text-base pl-10"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter" && filteredProducts.length > 0) {
                  addToCart(filteredProducts[0]);
                }
              }}
            />
          </div>

          {loading && (
            <p role="status" className="text-sm text-gray-500">Memuat produk dan pelanggan...</p>
          )}
          {loadError && (
            <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <span>Data kasir gagal dimuat: {loadError}</span>
              <Button variant="outline" size="sm" onClick={() => window.location.reload()}>Coba lagi</Button>
            </div>
          )}

          {/* Notification */}
          {notification && (
            <div className={`flex items-start gap-3 p-4 rounded-xl text-sm font-medium animate-slide-up ${
              notification.type === "error" ? "bg-red-50 text-red-700 border border-red-200" :
              notification.type === "warning" ? "bg-amber-50 text-amber-700 border border-amber-200" :
              "bg-blue-50 text-blue-700 border border-blue-200"
            }`}>
              {notification.type === "error" ? <AlertCircle className="w-5 h-5 flex-shrink-0" /> :
               notification.type === "warning" ? <AlertCircle className="w-5 h-5 flex-shrink-0" /> :
               <Info className="w-5 h-5 flex-shrink-0" />}
              {notification.msg}
              <button className="ml-auto" onClick={() => setNotification(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Product Grid */}
          <div className="flex-1 overflow-y-auto">
            {search && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-3">
                {filteredProducts.map((product) => {
                  const stockStatus = getStockStatus(product.currentStock, product.minStock);
                  const sellableUnit = product.units.find((u) => u.sellable && !u.isBase) || product.units.find((u) => u.isBase);
                  return (
                    <div
                      key={product.id}
                      onClick={() => addToCart(product)}
                      className={`pos-item relative ${product.isSubsidized ? "opacity-50 cursor-not-allowed" : ""}`}
                    >
                      {/* Category color strip */}
                      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-green-400 to-emerald-500 rounded-t-xl" />
                      <div className="pt-1">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex-1">
                            <p className="text-sm font-semibold text-gray-800 leading-tight line-clamp-2">{product.name}</p>
                            <p className="text-xs text-gray-400 mt-0.5">{product.sku}</p>
                          </div>
                          {product.isSubsidized && (
                            <Badge variant="subsidized" size="sm">Subsidi</Badge>
                          )}
                        </div>
                        {sellableUnit && (
                          <p className="text-base font-bold text-green-600">
                            {formatIDR(priceType === "credit"
                              ? Math.round(sellableUnit.cashPrice * (1 + markupPercent / 100))
                              : sellableUnit.cashPrice
                            )}
                            <span className="text-xs font-normal text-gray-400 ml-1">/{sellableUnit.unitSymbol}</span>
                          </p>
                        )}
                        <div className="flex items-center justify-between mt-2">
                          <Badge
                            variant={stockStatus === "empty" ? "danger" : stockStatus === "low" ? "warning" : "success"}
                            size="sm"
                            dot
                          >
                            {stockStatus === "empty" ? "Habis" :
                             stockStatus === "low" ? `Rendah ${product.currentStock}` :
                             `${product.currentStock} ${product.baseUnitSymbol}`}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {!search && (
              <div className="text-center py-16 text-gray-400">
                <Search className="w-16 h-16 mx-auto mb-4 opacity-20" />
                <p className="text-lg font-medium">Cari atau scan produk</p>
                <p className="text-sm mt-1">Ketik nama, SKU, atau scan barcode di atas</p>
              </div>
            )}

            {search && filteredProducts.length === 0 && (
              <div className="text-center py-16 text-gray-400">
                <AlertCircle className="w-12 h-12 mx-auto mb-4 opacity-20" />
                <p className="font-medium">Produk tidak ditemukan</p>
                <p className="text-sm mt-1">Coba nama atau SKU yang berbeda</p>
              </div>
            )}
          </div>
        </div>

        {/* Right: Cart */}
        <div className="w-full lg:w-96 flex flex-col bg-white rounded-2xl border border-gray-100 shadow-card overflow-hidden">
          {/* Cart Header */}
          <div className="p-4 border-b border-gray-100 bg-gray-50">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-green-600" />
                <span className="font-bold text-gray-900">Keranjang</span>
                {cart.length > 0 && (
                  <Badge variant="default">{cart.length} item</Badge>
                )}
              </div>
              {cart.length > 0 && (
                <Button variant="ghost" size="sm" onClick={clearCart} className="text-red-500">
                  <Trash2 className="w-4 h-4" />
                </Button>
              )}
            </div>

            {/* Customer + Price Type */}
            <div className="flex gap-2">
              <button
                onClick={() => setShowCustomerSelect(true)}
                className="flex-1 flex items-center gap-2 px-3 py-2 rounded-xl border border-gray-200 bg-white text-sm hover:border-green-300 transition-colors text-left"
              >
                <User className="w-4 h-4 text-gray-400" />
                <span className={`flex-1 truncate ${selectedCust ? "text-gray-800 font-medium" : "text-gray-400"}`}>
                  {selectedCust?.name || "Pelanggan Umum"}
                </span>
                <ChevronDown className="w-3 h-3 text-gray-400" />
              </button>
              <div className="flex border border-gray-200 rounded-xl overflow-hidden">
                <button
                  onClick={() => {
                    setPriceType("cash");
                    setCart((current) => current.map((item) => ({
                      ...item,
                      unitPrice: item.unit.cashPrice,
                      lineTotal: (item.unit.cashPrice - item.discount) * item.quantity,
                    })));
                  }}
                  className={`px-3 py-2 text-xs font-medium transition-colors ${
                    priceType === "cash" ? "bg-green-600 text-white" : "text-gray-500 hover:bg-gray-50"
                  }`}
                >
                  Tunai
                </button>
                <button
                  onClick={() => {
                    if (!selectedCustomer) {
                      showNotif("warning", "Pilih pelanggan terlebih dahulu untuk transaksi bon.");
                      setShowCustomerSelect(true);
                      return;
                    }
                    setPriceType("credit");
                    setCart((current) => current.map((item) => {
                      const unitPrice = Math.round(item.unit.cashPrice * (1 + markupPercent / 100));
                      return { ...item, unitPrice, lineTotal: (unitPrice - item.discount) * item.quantity };
                    }));
                  }}
                  className={`px-3 py-2 text-xs font-medium flex items-center gap-1 transition-colors ${
                    priceType === "credit" ? "bg-orange-500 text-white" : "text-gray-500 hover:bg-gray-50"
                  }`}
                >
                  <Star className="w-3 h-3" />
                  Bon
                </button>
              </div>
            </div>

            {/* Credit info banner */}
            {priceType === "credit" && selectedCust && (
              <div className="mt-2 p-2.5 bg-orange-50 rounded-xl border border-orange-100 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-gray-500">Markup bon</span>
                  <span className="font-semibold text-orange-600">{markupPercent}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Sisa plafon</span>
                  <span className="font-semibold text-gray-700">
                    {formatIDR(selectedCust.creditLimit - selectedCust.creditBalance)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Tx valid</span>
                  <span className={`font-semibold ${selectedCust.validTxCount >= 20 ? "text-green-600" : "text-red-500"}`}>
                    {selectedCust.validTxCount}/20
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Cart Items */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {cart.length === 0 ? (
              <div className="text-center py-12 text-gray-300">
                <ShoppingCart className="w-12 h-12 mx-auto mb-3" />
                <p className="text-sm">Keranjang kosong</p>
              </div>
            ) : (
              cart.map((item, index) => (
                <div key={index} className="bg-gray-50 rounded-xl p-3">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1 min-w-0 mr-2">
                      <p className="text-sm font-semibold text-gray-800 leading-tight">{item.productName}</p>
                      <p className="text-xs text-gray-400">{item.unit.unitName} · {formatIDR(item.unitPrice)}/{item.unit.unitSymbol}</p>
                    </div>
                    <button onClick={() => removeItem(index)} className="p-1 hover:bg-red-100 rounded-lg transition-colors">
                      <Trash2 className="w-3.5 h-3.5 text-red-400" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 bg-white rounded-lg border border-gray-200 p-0.5">
                      <button
                        onClick={() => updateQty(index, -1)}
                        className="w-7 h-7 flex items-center justify-center hover:bg-gray-100 rounded-md transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-10 text-center text-sm font-semibold">{item.quantity}</span>
                      <button
                        onClick={() => updateQty(index, 1)}
                        className="w-7 h-7 flex items-center justify-center hover:bg-gray-100 rounded-md transition-colors text-green-600"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-sm font-bold text-gray-900">{formatIDR(item.lineTotal)}</p>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Cart Footer */}
          {cart.length > 0 && (
            <div className="border-t border-gray-100 p-4 space-y-3">
              {/* Totals */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-sm text-gray-500">
                  <span>Subtotal ({cart.reduce((s, i) => s + i.quantity, 0)} item)</span>
                  <span>{formatIDR(subtotal)}</span>
                </div>
                {priceType === "credit" && (
                  <div className="flex justify-between text-sm text-orange-600">
                    <span>Markup bon ({markupPercent}%)</span>
                    <span>+{formatIDR(subtotal * (markupPercent / (100 + markupPercent)))}</span>
                  </div>
                )}
              </div>
              <div className="flex justify-between font-bold text-lg border-t border-gray-100 pt-2">
                <span>Total</span>
                <span className="text-green-600">{formatIDR(subtotal)}</span>
              </div>

              {/* Payment Method */}
              {priceType === "cash" && (
                <div>
                  <div className="flex gap-2 mb-3">
                    {(["tunai", "transfer", "qris"] as PaymentType[]).map((m) => (
                      <button
                        key={m}
                        onClick={() => setPaymentMethod(m)}
                        className={`flex-1 flex flex-col items-center gap-1 p-2 rounded-xl border text-xs font-medium transition-all ${
                          paymentMethod === m
                            ? "border-green-500 bg-green-50 text-green-700"
                            : "border-gray-200 hover:border-gray-300 text-gray-500"
                        }`}
                      >
                        {m === "tunai" ? <Banknote className="w-4 h-4" /> :
                         m === "qris" ? <Smartphone className="w-4 h-4" /> :
                         <CreditCard className="w-4 h-4" />}
                        {m === "tunai" ? "Tunai" : m === "qris" ? "QRIS" : "Transfer"}
                      </button>
                    ))}
                  </div>

                  {paymentMethod === "tunai" && (
                    <div>
                      <Input
                        value={cashInput}
                        onChange={(e) => setCashInput(e.target.value.replace(/\D/g, ""))}
                        placeholder="Nominal bayar"
                        prefix={<span className="text-gray-400 text-sm font-medium">Rp</span>}
                        className="mb-2 text-right"
                      />
                      <div className="flex gap-2 mb-2">
                        {cashSuggestions.map((s) => (
                          <button
                            key={s}
                            onClick={() => setCashInput(s.toString())}
                            className="flex-1 py-1.5 text-xs font-medium bg-green-50 text-green-700 rounded-lg hover:bg-green-100 transition-colors"
                          >
                            {(s / 1000).toFixed(0)}rb
                          </button>
                        ))}
                      </div>
                      {cashInputNum >= subtotal && cashInputNum > 0 && (
                        <div className="flex justify-between items-center p-2 bg-green-50 rounded-xl text-sm">
                          <span className="text-gray-600">Kembalian</span>
                          <span className="font-bold text-green-600">{formatIDR(change)}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Pay button */}
              <Button
                className="w-full h-12 text-base font-bold"
                variant={priceType === "credit" ? "warning" : "default"}
                onClick={handlePayment}
                disabled={cart.length === 0 || saving || loading || !!loadError}
              >
                {saving ? "Menyimpan transaksi..." : priceType === "credit" ? (
                  <><Star className="w-5 h-5" />Simpan Bon</>
                ) : (
                  <><CheckCircle className="w-5 h-5" />Bayar {formatIDR(subtotal)}</>
                )}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Customer Select Modal */}
      {showCustomerSelect && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-slide-up">
            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-900">Pilih Pelanggan</h3>
              <button onClick={() => setShowCustomerSelect(false)}>
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <div className="p-5">
              <Input placeholder="Cari pelanggan..." prefix={<Search className="w-4 h-4" />} className="mb-4" />
              <div className="space-y-2 max-h-72 overflow-y-auto">
                <button
                  onClick={() => { setSelectedCustomer(null); setShowCustomerSelect(false); setPriceType("cash"); }}
                  className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 transition-colors text-left"
                >
                  <div className="w-9 h-9 bg-gray-100 rounded-xl flex items-center justify-center">
                    <User className="w-5 h-5 text-gray-400" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-700">Pelanggan Umum</p>
                    <p className="text-xs text-gray-400">Tanpa akun</p>
                  </div>
                </button>
                {customers.filter((c) => c.isActive).map((cust) => (
                  <button
                    key={cust.id}
                    onClick={() => { setSelectedCustomer(cust.id); setShowCustomerSelect(false); }}
                    className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 transition-colors text-left"
                  >
                    <div className="w-9 h-9 bg-green-100 rounded-xl flex items-center justify-center">
                      <span className="text-green-700 font-bold text-sm">{cust.name.charAt(0)}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-gray-800">{cust.name}</p>
                        {cust.isRegular && <Badge variant="default" size="sm">Tetap</Badge>}
                        {cust.isBlocked && <Badge variant="danger" size="sm">Blokir</Badge>}
                      </div>
                      <p className="text-xs text-gray-400">{cust.phone || "—"} · {cust.validTxCount}/20 tx valid</p>
                    </div>
                    {cust.creditBalance > 0 && (
                      <div className="text-right">
                        <p className="text-xs text-orange-500 font-medium">{formatIDR(cust.creditBalance)}</p>
                        <p className="text-xs text-gray-400">bon terutang</p>
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Success Modal */}
      {showSuccess && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-8 text-center max-w-sm w-full animate-slide-up">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-5">
              <CheckCircle className="w-10 h-10 text-green-500" />
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-2">Berhasil!</h3>
            <p className="text-gray-500 mb-6">
              {priceType === "credit" ? "Bon" : "Transaksi"} berhasil disimpan
            </p>
            <div className="bg-gray-50 rounded-xl p-4 mb-6 text-left space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">No. Transaksi</span>
                <span className="font-mono font-bold">{lastTxNumber}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Total</span>
                <span className="font-bold text-green-600">{formatIDR(subtotal)}</span>
              </div>
              {priceType === "cash" && paymentMethod === "tunai" && cashInputNum > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Kembalian</span>
                  <span className="font-bold">{formatIDR(Math.max(0, change))}</span>
                </div>
              )}
            </div>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={printReceipt}>
                <Printer className="w-4 h-4" />
                Cetak Struk
              </Button>
              <Button className="flex-1" onClick={() => { setShowSuccess(false); clearCart(); }}>
                Transaksi Baru
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
