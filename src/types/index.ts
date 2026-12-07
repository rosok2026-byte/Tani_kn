// Core types for AgroPOS

export type UserRole = "owner" | "admin" | "kasir" | "gudang";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  isActive: boolean;
  createdAt: string;
}

export interface StoreSettings {
  name: string;
  address: string;
  phone: string;
  logo?: string;
  receiptHeader: string;
  receiptFooter: string;
  paperWidth: 58 | 80;
  timezone: string;
  currency: string;
}

export interface Category {
  id: string;
  name: string;
  color?: string;
  icon?: string;
  productCount: number;
}

export interface Brand {
  id: string;
  name: string;
  productCount: number;
}

export interface Unit {
  id: string;
  name: string;
  symbol: string;
  allowDecimal: boolean;
  decimalPlaces: number;
}

export type ProductType = "pupuk" | "benih" | "pestisida" | "alat" | "pakan" | "lainnya";

export interface ProductUnit {
  unitId: string;
  unitName: string;
  unitSymbol: string;
  factorToBase: number;
  isBase: boolean;
  sellable: boolean;
  purchasable: boolean;
  cashPrice: number;
}

export interface Product {
  id: string;
  sku: string;
  barcode?: string;
  name: string;
  categoryId: string;
  categoryName: string;
  brandId?: string;
  brandName?: string;
  type: ProductType;
  description?: string;
  imageUrl?: string;
  rackLocation?: string;
  registrationNumber?: string;
  activeIngredient?: string;
  isSubsidized: boolean;
  isActive: boolean;
  baseUnitId: string;
  baseUnitName: string;
  baseUnitSymbol: string;
  units: ProductUnit[];
  avgCost: number;
  initialCost: number;
  minStock: number;
  currentStock: number;
  stockValue: number;
  trackBatch: boolean;
  createdAt: string;
  updatedAt: string;
}

export type MovementType =
  | "opening_balance"
  | "purchase_receipt"
  | "sale"
  | "sale_return"
  | "purchase_return"
  | "adjustment_in"
  | "adjustment_out"
  | "stock_count_adjustment"
  | "void_reversal";

export interface InventoryMovement {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  movementType: MovementType;
  baseQtyDelta: number;
  unitCost: number;
  refType: string;
  refId?: string;
  reason?: string;
  createdBy: string;
  createdAt: string;
  runningBalance: number;
}

export type CustomerType = "eceran" | "pertanian" | "reseller";

export interface Customer {
  id: string;
  name: string;
  phone?: string;
  address?: string;
  type: CustomerType;
  notes?: string;
  isRegular: boolean;
  isActive: boolean;
  isBlocked: boolean;
  blockReason?: string;
  totalPurchases: number;
  validTxCount: number;
  creditBalance: number;
  creditLimit: number;
  createdAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  phone?: string;
  address?: string;
  notes?: string;
  isActive: boolean;
  totalPurchases: number;
  createdAt: string;
}

export type SaleStatus = "draft" | "completed" | "voided";
export type PriceType = "cash" | "credit";
export type PaymentMethod = "tunai" | "transfer" | "qris" | "kartu" | "campuran";

export interface SaleItem {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  unitId: string;
  unitName: string;
  quantity: number;
  conversionFactor: number;
  baseQuantity: number;
  cashUnitPrice: number;
  creditUnitPrice?: number;
  markupPercent?: number;
  unitPriceApplied: number;
  discount: number;
  lineTotal: number;
  unitCostSnapshot: number;
}

export interface SalePayment {
  id: string;
  method: PaymentMethod;
  amount: number;
  reference?: string;
  change?: number;
}

export interface Sale {
  id: string;
  number: string;
  customerId?: string;
  customerName?: string;
  seasonId?: string;
  priceType: PriceType;
  status: SaleStatus;
  items: SaleItem[];
  payments: SalePayment[];
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  total: number;
  paidTotal: number;
  cashierId: string;
  cashierName: string;
  voidedBy?: string;
  voidedAt?: string;
  voidReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseItem {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  unitId: string;
  unitName: string;
  unitPrice: number;
  discount: number;
  lineTotal: number;
}

export type PurchaseStatus = "draft" | "posted" | "voided";

export interface Purchase {
  id: string;
  number: string;
  supplierId: string;
  supplierName: string;
  status: PurchaseStatus;
  items: PurchaseItem[];
  subtotal: number;
  discount: number;
  additionalCost: number;
  total: number;
  invoiceNumber?: string;
  invoiceDate?: string;
  notes?: string;
  createdBy: string;
  postedBy?: string;
  postedAt?: string;
  createdAt: string;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  color: string;
  icon: string;
}

export type ExpenseStatus = "active" | "voided";

export interface Expense {
  id: string;
  categoryId: string;
  categoryName: string;
  amount: number;
  method: PaymentMethod;
  description: string;
  date: string;
  status: ExpenseStatus;
  receiptUrl?: string;
  createdBy: string;
  createdAt: string;
}

export type SeasonStatus = "draft" | "active" | "closed";

export interface HarvestSeason {
  id: string;
  name: string;
  year: number;
  startDate: string;
  endDate: string;
  paymentStartDate: string;
  paymentEndDate: string;
  graceDays: number;
  status: SeasonStatus;
}

export type CreditStatus = "open" | "partial" | "paid" | "overdue" | "voided";

export interface CreditSale {
  id: string;
  saleId: string;
  saleNumber: string;
  customerId: string;
  customerName: string;
  seasonId: string;
  seasonName: string;
  cashPriceTotal: number;
  markupPercent: number;
  markupAmount: number;
  creditPriceTotal: number;
  paidAmount: number;
  balance: number;
  dueDate: string;
  status: CreditStatus;
  createdAt: string;
}

export interface CreditPayment {
  id: string;
  customerId: string;
  amount: number;
  paymentDate: string;
  method: PaymentMethod;
  reference?: string;
  notes?: string;
  receivedBy: string;
  allocations: Array<{
    creditSaleId: string;
    saleNumber: string;
    amount: number;
  }>;
  createdAt: string;
}

// Dashboard KPI
export interface DashboardKPI {
  date: string;
  salesNet: number;
  cashIn: number;
  newCredit: number;
  creditPayments: number;
  creditBalance: number;
  expenses: number;
  grossProfit: number;
  transactions: number;
  lowStockCount: number;
}

export interface SalesTrend {
  date: string;
  sales: number;
  credit: number;
  cash: number;
}
