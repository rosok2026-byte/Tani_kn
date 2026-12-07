// ============================================================
// AgroPOS — Supabase Database Types
// Auto-generate dengan: npx supabase gen types typescript
// File ini dibuat manual agar cocok dengan schema migration 001
// ============================================================

export type Json = string | number | boolean | null | { [key: string]: Json } | Json[];

export type UserRole = "owner" | "admin" | "kasir" | "gudang";
export type ProductType = "pupuk" | "benih" | "pestisida" | "alat" | "pakan" | "lainnya";
export type MovementType =
  | "opening_balance" | "purchase_receipt" | "sale" | "sale_return"
  | "purchase_return" | "adjustment_in" | "adjustment_out"
  | "stock_count_adjustment" | "void_reversal" | "transfer_in" | "transfer_out";
export type SaleStatus = "draft" | "completed" | "voided";
export type PriceType = "cash" | "credit";
export type PaymentMethod = "tunai" | "transfer" | "qris" | "kartu" | "campuran";
export type PurchaseStatus = "draft" | "posted" | "voided";
export type ExpenseStatus = "active" | "voided";
export type CustomerType = "eceran" | "pertanian" | "reseller";
export type SeasonStatus = "draft" | "active" | "closed";
export type CreditStatus = "open" | "partial" | "paid" | "overdue" | "voided";
export type CreditEntryType = "charge" | "payment" | "return" | "void_reversal" | "payment_reversal" | "adjustment";
export type MarkupStatus = "draft" | "approved";
export type BlockSource = "auto" | "manual";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string; full_name: string; role: UserRole;
          is_active: boolean; avatar_url: string | null;
          created_at: string; updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["profiles"]["Row"], "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
      };
      categories: {
        Row: { id: string; name: string; color: string | null; icon: string | null; created_at: string };
        Insert: Omit<Database["public"]["Tables"]["categories"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["categories"]["Insert"]>;
      };
      units: {
        Row: { id: string; name: string; symbol: string; allow_decimal: boolean; decimal_places: number; created_at: string };
        Insert: Omit<Database["public"]["Tables"]["units"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["units"]["Insert"]>;
      };
      products: {
        Row: {
          id: string; sku: string; barcode: string | null; name: string;
          category_id: string; brand_id: string | null; type: ProductType;
          description: string | null; image_url: string | null; rack_location: string | null;
          registration_number: string | null; active_ingredient: string | null;
          is_subsidized: boolean; is_active: boolean; base_unit_id: string;
          avg_cost: number; min_stock: number; track_batch: boolean;
          created_at: string; updated_at: string; created_by: string | null;
        };
        Insert: Omit<Database["public"]["Tables"]["products"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["products"]["Insert"]>;
      };
      product_units: {
        Row: {
          id: string; product_id: string; unit_id: string;
          factor_to_base: number; is_base: boolean;
          sellable: boolean; purchasable: boolean; cash_price: number;
          created_at: string; updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["product_units"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["product_units"]["Insert"]>;
      };
      inventory_balances: {
        Row: { id: string; product_id: string; on_hand: number; updated_at: string };
        Insert: Omit<Database["public"]["Tables"]["inventory_balances"]["Row"], "id" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["inventory_balances"]["Insert"]>;
      };
      inventory_movements: {
        Row: {
          id: string; product_id: string; movement_type: MovementType;
          base_qty_delta: number; unit_cost: number; batch_id: string | null;
          ref_type: string | null; ref_id: string | null;
          reason: string | null; reverses_movement_id: string | null;
          created_by: string | null; created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["inventory_movements"]["Row"], "id" | "created_at">;
        Update: never; // append-only
      };
      customers: {
        Row: {
          id: string; name: string; phone: string | null; address: string | null;
          type: CustomerType; notes: string | null; is_regular: boolean;
          is_active: boolean; created_at: string; updated_at: string; created_by: string | null;
        };
        Insert: Omit<Database["public"]["Tables"]["customers"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["customers"]["Insert"]>;
      };
      suppliers: {
        Row: {
          id: string; name: string; phone: string | null; address: string | null;
          notes: string | null; is_active: boolean;
          created_at: string; updated_at: string; created_by: string | null;
        };
        Insert: Omit<Database["public"]["Tables"]["suppliers"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["suppliers"]["Insert"]>;
      };
      sales: {
        Row: {
          id: string; number: string; idempotency_key: string;
          customer_id: string | null; season_id: string | null;
          price_type: PriceType; status: SaleStatus;
          subtotal: number; discount_total: number; tax_total: number;
          total: number; paid_total: number;
          cashier_id: string | null; shift_id: string | null;
          voided_by: string | null; voided_at: string | null; void_reason: string | null;
          created_at: string; updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["sales"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["sales"]["Insert"]>;
      };
      sale_items: {
        Row: {
          id: string; sale_id: string; product_id: string; unit_id: string;
          quantity: number; conversion_factor: number; base_quantity: number;
          cash_unit_price: number; credit_unit_price: number | null;
          markup_percent: number | null; unit_price_applied: number;
          discount: number; line_total: number; unit_cost_snapshot: number;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["sale_items"]["Row"], "id" | "created_at">;
        Update: never;
      };
      sale_payments: {
        Row: {
          id: string; sale_id: string; method: PaymentMethod;
          amount: number; reference: string | null; change_given: number; created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["sale_payments"]["Row"], "id" | "created_at">;
        Update: never;
      };
      purchases: {
        Row: {
          id: string; number: string; supplier_id: string;
          status: PurchaseStatus; subtotal: number; discount: number;
          additional_cost: number; total: number;
          invoice_number: string | null; invoice_date: string | null; notes: string | null;
          created_by: string | null; posted_by: string | null; posted_at: string | null;
          voided_by: string | null; voided_at: string | null; void_reason: string | null;
          created_at: string; updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["purchases"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["purchases"]["Insert"]>;
      };
      purchase_items: {
        Row: {
          id: string; purchase_id: string; product_id: string; unit_id: string;
          quantity: number; unit_price: number; discount: number; line_total: number; created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["purchase_items"]["Row"], "id" | "created_at">;
        Update: never;
      };
      expense_categories: {
        Row: { id: string; name: string; color: string | null; icon: string | null; created_at: string };
        Insert: Omit<Database["public"]["Tables"]["expense_categories"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["expense_categories"]["Insert"]>;
      };
      expenses: {
        Row: {
          id: string; category_id: string; amount: number; method: PaymentMethod;
          description: string; expense_date: string; status: ExpenseStatus;
          receipt_url: string | null; created_by: string | null;
          voided_by: string | null; voided_at: string | null; void_reason: string | null;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["expenses"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["expenses"]["Insert"]>;
      };
      harvest_seasons: {
        Row: {
          id: string; name: string; year: number;
          start_date: string; end_date: string;
          payment_start_date: string; payment_end_date: string;
          grace_days: number; status: SeasonStatus;
          created_by: string | null; created_at: string; updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["harvest_seasons"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["harvest_seasons"]["Insert"]>;
      };
      credit_sales: {
        Row: {
          id: string; sale_id: string; customer_id: string; season_id: string;
          cash_price_total: number; markup_percent: number; markup_amount: number;
          credit_price_total: number; paid_amount: number; balance: number;
          due_date: string; status: CreditStatus;
          created_at: string; updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["credit_sales"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["credit_sales"]["Insert"]>;
      };
      credit_payments: {
        Row: {
          id: string; customer_id: string; amount: number; payment_date: string;
          method: PaymentMethod; reference: string | null; notes: string | null;
          proof_url: string | null; received_by: string | null;
          voided_by: string | null; voided_at: string | null; void_reason: string | null;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["credit_payments"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["credit_payments"]["Insert"]>;
      };
      credit_ledger_entries: {
        Row: {
          id: string; customer_id: string; season_id: string;
          credit_sale_id: string | null; entry_type: CreditEntryType;
          amount: number; entry_date: string; ref_type: string | null;
          ref_id: string | null; created_by: string | null; created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["credit_ledger_entries"]["Row"], "id" | "created_at">;
        Update: never; // append-only
      };
      audit_logs: {
        Row: {
          id: string; user_id: string | null; user_name: string | null;
          action: string; entity_type: string; entity_id: string | null;
          old_values: Json | null; new_values: Json | null;
          reason: string | null; ip_address: string | null;
          user_agent: string | null; created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["audit_logs"]["Row"], "id" | "created_at">;
        Update: never; // append-only
      };
    };
    Functions: {
      post_purchase_receipt: {
        Args: { p_purchase_id: string };
        Returns: Json;
      };
      post_stock_adjustment: {
        Args: { p_product_id: string; p_delta: number; p_reason: string; p_mov_type?: string };
        Returns: Json;
      };
      finalize_sale: {
        Args: {
          p_idempotency_key: string; p_customer_id: string | null;
          p_price_type: string; p_items: Json; p_payments: Json;
          p_discount_total?: number; p_tax_total?: number; p_season_id?: string | null;
        };
        Returns: Json;
      };
      void_sale: {
        Args: { p_sale_id: string; p_reason: string };
        Returns: Json;
      };
      get_my_role: { Args: Record<never, never>; Returns: string };
    };
  };
}
