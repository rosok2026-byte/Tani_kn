// AgroPOS Local API Server
// Menggantikan Supabase dengan REST API lokal berbasis PGlite

import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { getDb } from './db.mjs';

const app = express();
const PORT = 4000;
const JWT_SECRET = 'agropos-dev-secret-2026';

app.use(cors({
  origin: (origin, callback) => {
    // Izinkan semua localhost (port berapa pun) untuk development
    if (!origin || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      callback(null, true);
    } else {
      callback(null, false);
    }
  },
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));

// ─── Auth middleware ──────────────────────────────────────────
function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Token invalid or expired' });
  }
}

// ─── Helper: build WHERE clause from query params ────────────
function buildWhere(params, allowed) {
  const clauses = [];
  const values = [];
  let idx = 1;
  for (const [key, val] of Object.entries(params)) {
    if (!allowed.includes(key) || val === undefined) continue;
    clauses.push(`"${key}" = $${idx++}`);
    values.push(val);
  }
  return { where: clauses.length ? 'WHERE ' + clauses.join(' AND ') : '', values };
}

// ─── HEALTH ──────────────────────────────────────────────────
app.get('/health', (_, res) => res.json({ status: 'ok', db: 'pglite', version: '1.0' }));

// ─── AUTH: Login ─────────────────────────────────────────────
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ error: 'Email dan password wajib diisi' });

  const db = await getDb();
  const result = await db.query(
    'SELECT * FROM users WHERE email = $1 AND is_active = true', [email]
  );

  const user = result.rows[0];
  if (!user) return res.status(401).json({ error: 'Email atau password salah' });

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) return res.status(401).json({ error: 'Email atau password salah' });

  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.full_name },
    JWT_SECRET,
    { expiresIn: '8h' }
  );

  res.json({
    token,
    user: { id: user.id, email: user.email, role: user.role, full_name: user.full_name }
  });
});

// ─── AUTH: Me ────────────────────────────────────────────────
app.get('/api/auth/me', authMiddleware, (req, res) => res.json(req.user));

// ─── PRODUCTS ────────────────────────────────────────────────
app.get('/api/products', authMiddleware, async (req, res) => {
  const db = await getDb();
  const { search, category_id, type, is_active, page = 1, page_size = 50 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(page_size);

  let where = 'WHERE 1=1';
  const vals = [];
  let idx = 1;

  if (search) {
    where += ` AND (p.name ILIKE $${idx} OR p.sku ILIKE $${idx})`;
    vals.push(`%${search}%`); idx++;
  }
  if (category_id) { where += ` AND p.category_id = $${idx++}`; vals.push(category_id); }
  if (type) { where += ` AND p.type = $${idx++}`; vals.push(type); }
  if (is_active !== undefined) { where += ` AND p.is_active = $${idx++}`; vals.push(is_active === 'true'); }

  const { rows } = await db.query(`
    SELECT
      p.*,
      c.name AS category_name, c.color AS category_color, c.icon AS category_icon,
      u.name AS base_unit_name, u.symbol AS base_unit_symbol,
      COALESCE(ib.on_hand, 0) AS current_stock,
      p.avg_cost * COALESCE(ib.on_hand, 0) AS stock_value
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN units u ON u.id = p.base_unit_id
    LEFT JOIN inventory_balances ib ON ib.product_id = p.id
    ${where}
    ORDER BY p.name
    LIMIT $${idx++} OFFSET $${idx++}
  `, [...vals, parseInt(page_size), offset]);

  // Attach product_units
  for (const row of rows) {
    const { rows: units } = await db.query(`
      SELECT pu.*, u.name AS unit_name, u.symbol AS unit_symbol,
             u.allow_decimal, u.decimal_places
      FROM product_units pu
      JOIN units u ON u.id = pu.unit_id
      WHERE pu.product_id = $1
    `, [row.id]);
    row.product_units = units;
  }

  const { rows: countRows } = await db.query(
    `SELECT COUNT(*) as n FROM products p ${where}`,
    vals.slice(0, vals.length)
  );

  res.json({ data: rows, count: parseInt(countRows[0].n) });
});

app.get('/api/products/:id', authMiddleware, async (req, res) => {
  const db = await getDb();
  const { rows } = await db.query(`
    SELECT p.*, c.name AS category_name, u.name AS base_unit_name, u.symbol AS base_unit_symbol,
           COALESCE(ib.on_hand, 0) AS current_stock
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN units u ON u.id = p.base_unit_id
    LEFT JOIN inventory_balances ib ON ib.product_id = p.id
    WHERE p.id = $1
  `, [req.params.id]);

  if (!rows[0]) return res.status(404).json({ error: 'Produk tidak ditemukan' });
  const product = rows[0];

  const { rows: units } = await db.query(`
    SELECT pu.*, u.name AS unit_name, u.symbol AS unit_symbol
    FROM product_units pu JOIN units u ON u.id = pu.unit_id
    WHERE pu.product_id = $1
  `, [product.id]);
  product.product_units = units;

  res.json(product);
});

app.post('/api/products', authMiddleware, async (req, res) => {
  if (!['owner', 'admin'].includes(req.user.role))
    return res.status(403).json({ error: 'Tidak diizinkan' });

  const db = await getDb();
  const {
    sku, name, category_id, type, base_unit_id,
    is_subsidized = false, avg_cost = 0, min_stock = 0,
    barcode, description, rack_location, units: productUnits
  } = req.body;

  const id = randomUUID();
  await db.query(`
    INSERT INTO products (id, sku, name, category_id, type, base_unit_id,
      is_subsidized, avg_cost, min_stock, barcode, description, rack_location)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
  `, [id, sku, name, category_id, type, base_unit_id,
      is_subsidized, avg_cost, min_stock, barcode || null, description || null, rack_location || null]);

  // Stok awal = 0
  await db.query(`INSERT INTO inventory_balances (product_id, on_hand) VALUES ($1, 0)`, [id]);

  // Tambah satuan
  if (productUnits?.length) {
    for (const u of productUnits) {
      await db.query(`
        INSERT INTO product_units (product_id, unit_id, factor_to_base, is_base, sellable, purchasable, cash_price)
        VALUES ($1,$2,$3,$4,$5,$6,$7)
      `, [id, u.unit_id, u.factor_to_base, u.is_base, u.sellable ?? true, u.purchasable ?? true, u.cash_price ?? 0]);
    }
  }

  await logAudit(db, req.user, 'create', 'product', id, null, { name, sku });
  res.status(201).json({ id, message: 'Produk berhasil dibuat' });
});

app.patch('/api/products/:id', authMiddleware, async (req, res) => {
  if (!['owner', 'admin'].includes(req.user.role))
    return res.status(403).json({ error: 'Tidak diizinkan' });

  const db = await getDb();
  const allowed = ['name','description','category_id','min_stock','is_active','rack_location','image_url'];
  const patch = Object.fromEntries(Object.entries(req.body).filter(([k]) => allowed.includes(k)));

  if (!Object.keys(patch).length) return res.status(400).json({ error: 'Tidak ada field yang valid' });

  const setClauses = Object.keys(patch).map((k, i) => `"${k}" = $${i + 2}`).join(', ');
  await db.query(
    `UPDATE products SET ${setClauses}, updated_at = now() WHERE id = $1`,
    [req.params.id, ...Object.values(patch)]
  );

  await logAudit(db, req.user, 'update', 'product', req.params.id, null, patch);
  res.json({ message: 'Produk diperbarui' });
});

// ─── CATEGORIES & UNITS (tidak butuh auth — data publik toko) ────────────────
app.get('/api/categories', async (req, res) => {
  const db = await getDb();
  const { rows } = await db.query(`
    SELECT c.*, COUNT(p.id)::int AS product_count
    FROM categories c
    LEFT JOIN products p ON p.category_id = c.id
    GROUP BY c.id ORDER BY c.name
  `);
  res.json(rows);
});

app.get('/api/units', async (req, res) => {
  const db = await getDb();
  const { rows } = await db.query('SELECT * FROM units ORDER BY name');
  res.json(rows);
});

// ─── INVENTORY ───────────────────────────────────────────────
app.get('/api/inventory', authMiddleware, async (req, res) => {
  const db = await getDb();
  const { search, status } = req.query;

  let where = `WHERE p.is_subsidized = false`;
  const vals = [];
  let idx = 1;

  if (search) {
    where += ` AND (p.name ILIKE $${idx} OR p.sku ILIKE $${idx})`;
    vals.push(`%${search}%`); idx++;
  }
  if (status === 'empty') where += ` AND ib.on_hand <= 0`;
  else if (status === 'low') where += ` AND ib.on_hand > 0 AND ib.on_hand <= p.min_stock`;

  const { rows } = await db.query(`
    SELECT ib.*, p.name, p.sku, p.type, p.avg_cost, p.min_stock, p.is_active,
           c.name AS category_name, u.name AS base_unit_name, u.symbol AS base_unit_symbol,
           ib.on_hand * p.avg_cost AS stock_value
    FROM inventory_balances ib
    JOIN products p ON p.id = ib.product_id
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN units u ON u.id = p.base_unit_id
    ${where}
    ORDER BY p.name
  `, vals);

  res.json(rows);
});

app.get('/api/inventory/movements', authMiddleware, async (req, res) => {
  const db = await getDb();
  const { product_id, limit = 100 } = req.query;

  let where = '';
  const vals = [];
  if (product_id) { where = 'WHERE m.product_id = $1'; vals.push(product_id); }

  const { rows } = await db.query(`
    SELECT m.*, p.name AS product_name, p.sku AS product_sku,
           u.symbol AS unit_symbol
    FROM inventory_movements m
    JOIN products p ON p.id = m.product_id
    LEFT JOIN units u ON u.id = p.base_unit_id
    ${where}
    ORDER BY m.created_at DESC
    LIMIT $${vals.length + 1}
  `, [...vals, parseInt(limit)]);

  res.json(rows);
});

app.post('/api/inventory/adjust', authMiddleware, async (req, res) => {
  if (!['owner', 'admin', 'gudang'].includes(req.user.role))
    return res.status(403).json({ error: 'Tidak diizinkan' });

  const { product_id, delta, reason, movement_type } = req.body;
  if (!product_id || delta === undefined || !reason)
    return res.status(400).json({ error: 'product_id, delta, dan reason wajib diisi' });

  const db = await getDb();

  // Cek produk subsidi
  const { rows: [product] } = await db.query(
    'SELECT is_subsidized, avg_cost FROM products WHERE id = $1', [product_id]
  );
  if (!product) return res.status(404).json({ error: 'Produk tidak ditemukan' });
  if (product.is_subsidized)
    return res.status(400).json({ error: 'SUBSIDIZED_PRODUCT: Produk bersubsidi tidak dapat disesuaikan' });

  // Lock dan update stok
  const { rows: [balance] } = await db.query(
    'SELECT on_hand FROM inventory_balances WHERE product_id = $1', [product_id]
  );
  const currentStock = balance?.on_hand ?? 0;
  const newStock = parseFloat(currentStock) + parseFloat(delta);

  if (newStock < 0)
    return res.status(400).json({
      error: `INSUFFICIENT_STOCK: Stok tidak cukup. Tersedia: ${currentStock}, dikurangi: ${Math.abs(delta)}`
    });

  await db.query(
    'UPDATE inventory_balances SET on_hand = $1, updated_at = now() WHERE product_id = $2',
    [newStock, product_id]
  );

  const movType = movement_type || (parseFloat(delta) > 0 ? 'adjustment_in' : 'adjustment_out');
  if (!['adjustment_in', 'adjustment_out', 'opening_balance'].includes(movType))
    return res.status(400).json({ error: 'Jenis mutasi tidak valid' });
  if ((parseFloat(delta) > 0 && movType === 'adjustment_out') || (parseFloat(delta) < 0 && movType !== 'adjustment_out'))
    return res.status(400).json({ error: 'Jenis mutasi tidak sesuai dengan perubahan stok' });
  await db.query(`
    INSERT INTO inventory_movements
      (product_id, movement_type, base_qty_delta, unit_cost, ref_type, reason, created_by)
    VALUES ($1,$2,$3,$4,'adjustment',$5,$6)
  `, [product_id, movType, delta, product.avg_cost, reason, req.user.id]);

  await logAudit(db, req.user, 'adjustment', 'inventory', product_id, { on_hand: currentStock }, { on_hand: newStock, reason });

  res.json({ success: true, old_stock: currentStock, new_stock: newStock, delta });
});

// ─── SALES ───────────────────────────────────────────────────
app.get('/api/sales', authMiddleware, async (req, res) => {
  const db = await getDb();
  const { search, status, price_type, page = 1, page_size = 50 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(page_size);

  let where = 'WHERE 1=1';
  const vals = [];
  let idx = 1;

  if (search) { where += ` AND s.number ILIKE $${idx++}`; vals.push(`%${search}%`); }
  if (status && status !== 'all') { where += ` AND s.status = $${idx++}`; vals.push(status); }
  if (price_type && price_type !== 'all') { where += ` AND s.price_type = $${idx++}`; vals.push(price_type); }

  // Role filter: kasir hanya lihat milik sendiri
  if (req.user.role === 'kasir') {
    where += ` AND s.cashier_id = $${idx++}`;
    vals.push(req.user.id);
  }

  const { rows } = await db.query(`
    SELECT s.*, c.name AS customer_name, u.full_name AS cashier_name
    FROM sales s
    LEFT JOIN customers c ON c.id = s.customer_id
    LEFT JOIN users u ON u.id = s.cashier_id
    ${where}
    ORDER BY s.created_at DESC
    LIMIT $${idx++} OFFSET $${idx++}
  `, [...vals, parseInt(page_size), offset]);

  for (const sale of rows) {
    const { rows: items } = await db.query(`
      SELECT si.*, p.name AS product_name, p.sku, un.name AS unit_name, un.symbol AS unit_symbol
      FROM sale_items si
      JOIN products p ON p.id = si.product_id
      JOIN units un ON un.id = si.unit_id
      WHERE si.sale_id = $1
    `, [sale.id]);
    const { rows: payments } = await db.query(
      'SELECT * FROM sale_payments WHERE sale_id = $1', [sale.id]
    );
    sale.sale_items = items;
    sale.sale_payments = payments;
  }

  const { rows: [cnt] } = await db.query(`SELECT COUNT(*) as n FROM sales s ${where}`, vals);
  res.json({ data: rows, count: parseInt(cnt.n) });
});

app.post('/api/sales/finalize', authMiddleware, async (req, res) => {
  const {
    idempotency_key, customer_id, price_type,
    items, payments, discount_total = 0, tax_total = 0, season_id
  } = req.body;

  if (!idempotency_key || !items?.length)
    return res.status(400).json({ error: 'idempotency_key dan items wajib diisi' });

  const db = await getDb();

  // Idempotency check
  const { rows: existing } = await db.query(
    'SELECT id, number, total FROM sales WHERE idempotency_key = $1', [idempotency_key]
  );
  if (existing[0])
    return res.json({ success: true, sale_id: existing[0].id, number: existing[0].number, total: existing[0].total, idempotent: true });

  // Validasi & hitung
  let subtotal = 0;
  const processedItems = [];

  for (const item of items) {
    const { rows: [product] } = await db.query(
      'SELECT * FROM products WHERE id = $1', [item.product_id]
    );
    if (!product) return res.status(400).json({ error: `Produk ${item.product_id} tidak ditemukan` });
    if (product.is_subsidized) return res.status(400).json({ error: `SUBSIDIZED_PRODUCT: ${product.name}` });
    if (!product.is_active) return res.status(400).json({ error: `PRODUCT_INACTIVE: ${product.name}` });

    const { rows: [pu] } = await db.query(
      'SELECT * FROM product_units WHERE product_id = $1 AND unit_id = $2',
      [item.product_id, item.unit_id]
    );
    if (!pu) return res.status(400).json({ error: `Satuan tidak valid untuk ${product.name}` });

    const baseQty = parseFloat(item.quantity) * parseFloat(pu.factor_to_base);

    const { rows: [bal] } = await db.query(
      'SELECT on_hand FROM inventory_balances WHERE product_id = $1', [item.product_id]
    );
    if ((bal?.on_hand ?? 0) < baseQty)
      return res.status(400).json({
        error: `INSUFFICIENT_STOCK: Stok ${product.name} tidak cukup. Tersedia: ${bal?.on_hand ?? 0} ${product.base_unit_symbol}`
      });

    const cashPrice = parseFloat(item.unit_price);
    let appliedPrice = cashPrice;
    let markupPct = null;
    let creditPrice = null;

    if (price_type === 'credit') {
      const { rows: [markup] } = await db.query(
        `SELECT percent FROM credit_markup_rates WHERE status = 'approved' ORDER BY effective_from DESC LIMIT 1`
      );
      if (!markup) return res.status(400).json({ error: 'MARKUP_NOT_APPROVED: Markup bon belum disetujui Owner' });
      markupPct = parseFloat(markup.percent);
      creditPrice = Math.round(cashPrice * (1 + markupPct / 100));
      appliedPrice = creditPrice;
    }

    const lineTotal = (appliedPrice - (parseFloat(item.discount) || 0)) * parseFloat(item.quantity);
    subtotal += lineTotal;

    processedItems.push({
      product_id: item.product_id,
      unit_id: item.unit_id,
      quantity: parseFloat(item.quantity),
      conversion_factor: parseFloat(pu.factor_to_base),
      base_quantity: baseQty,
      cash_unit_price: cashPrice,
      credit_unit_price: creditPrice,
      markup_percent: markupPct,
      unit_price_applied: appliedPrice,
      discount: parseFloat(item.discount) || 0,
      line_total: lineTotal,
      unit_cost_snapshot: parseFloat(product.avg_cost),
    });
  }

  const total = subtotal - parseFloat(discount_total) + parseFloat(tax_total);

  // Generate nomor transaksi
  const dateStr = new Date().toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' })
    .split('/').reverse().join('');
  const { rows: [lastSale] } = await db.query(
    `SELECT number FROM sales WHERE number LIKE $1 ORDER BY created_at DESC LIMIT 1`,
    [`TRX-${dateStr}-%`]
  );
  const lastNum = lastSale ? parseInt(lastSale.number.split('-').pop()) : 0;
  const saleNumber = `TRX-${dateStr}-${String(lastNum + 1).padStart(4, '0')}`;

  const saleId = randomUUID();

  // Insert sale
  await db.query(`
    INSERT INTO sales (id, number, idempotency_key, customer_id, season_id,
      price_type, status, subtotal, discount_total, tax_total, total, paid_total, cashier_id)
    VALUES ($1,$2,$3,$4,$5,$6,'completed',$7,$8,$9,$10,$11,$12)
  `, [saleId, saleNumber, idempotency_key, customer_id || null, season_id || null,
      price_type, subtotal, discount_total, tax_total, total,
      price_type === 'cash' ? (payments?.reduce((s, p) => s + p.amount, 0) || 0) : 0,
      req.user.id]);

  // Insert items & kurangi stok
  for (const item of processedItems) {
    await db.query(`
      INSERT INTO sale_items
        (sale_id, product_id, unit_id, quantity, conversion_factor, base_quantity,
         cash_unit_price, credit_unit_price, markup_percent, unit_price_applied,
         discount, line_total, unit_cost_snapshot)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
    `, [saleId, item.product_id, item.unit_id, item.quantity, item.conversion_factor,
        item.base_quantity, item.cash_unit_price, item.credit_unit_price,
        item.markup_percent, item.unit_price_applied, item.discount, item.line_total,
        item.unit_cost_snapshot]);

    await db.query(
      'UPDATE inventory_balances SET on_hand = on_hand - $1, updated_at = now() WHERE product_id = $2',
      [item.base_quantity, item.product_id]
    );

    await db.query(`
      INSERT INTO inventory_movements (product_id, movement_type, base_qty_delta, unit_cost, ref_type, ref_id, created_by)
      VALUES ($1,'sale',$2,$3,'sale',$4,$5)
    `, [item.product_id, -item.base_quantity, item.unit_cost_snapshot, saleId, req.user.id]);
  }

  // Insert payments
  if (price_type === 'cash' && payments?.length) {
    for (const pay of payments) {
      await db.query(`
        INSERT INTO sale_payments (sale_id, method, amount, reference, change_given)
        VALUES ($1,$2,$3,$4,$5)
      `, [saleId, pay.method, pay.amount, pay.reference || null, pay.change_given || 0]);
    }
  }

  await logAudit(db, req.user, 'create', 'sale', saleId, null, { number: saleNumber, total, price_type });

  res.json({ success: true, sale_id: saleId, number: saleNumber, total });
});

app.post('/api/sales/:id/void', authMiddleware, async (req, res) => {
  const { reason } = req.body;
  if (!reason) return res.status(400).json({ error: 'Alasan void wajib diisi' });

  const db = await getDb();
  const { rows: [sale] } = await db.query('SELECT * FROM sales WHERE id = $1', [req.params.id]);
  if (!sale) return res.status(404).json({ error: 'Transaksi tidak ditemukan' });
  if (sale.status !== 'completed')
    return res.status(400).json({ error: `CANNOT_VOID: Status ${sale.status}` });

  // Kembalikan stok
  const { rows: items } = await db.query('SELECT * FROM sale_items WHERE sale_id = $1', [sale.id]);
  for (const item of items) {
    await db.query(
      'UPDATE inventory_balances SET on_hand = on_hand + $1, updated_at = now() WHERE product_id = $2',
      [item.base_quantity, item.product_id]
    );
    await db.query(`
      INSERT INTO inventory_movements (product_id, movement_type, base_qty_delta, unit_cost, ref_type, ref_id, reason, created_by)
      VALUES ($1,'void_reversal',$2,$3,'sale',$4,$5,$6)
    `, [item.product_id, item.base_quantity, item.unit_cost_snapshot, sale.id, reason, req.user.id]);
  }

  await db.query(`
    UPDATE sales SET status='voided', voided_by=$1, voided_at=now(), void_reason=$2, updated_at=now()
    WHERE id=$3
  `, [req.user.id, reason, sale.id]);

  await logAudit(db, req.user, 'void', 'sale', sale.id, { status: 'completed' }, { status: 'voided' }, reason);
  res.json({ success: true });
});

// ─── PURCHASES ───────────────────────────────────────────────
app.get('/api/purchases', authMiddleware, async (req, res) => {
  const db = await getDb();
  const { search, status, page = 1, page_size = 50 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(page_size);

  let where = 'WHERE 1=1';
  const vals = [];
  let idx = 1;
  if (search) { where += ` AND pur.number ILIKE $${idx++}`; vals.push(`%${search}%`); }
  if (status && status !== 'all') { where += ` AND pur.status = $${idx++}`; vals.push(status); }

  const { rows } = await db.query(`
    SELECT pur.*, s.name AS supplier_name, u.full_name AS created_by_name
    FROM purchases pur
    LEFT JOIN suppliers s ON s.id = pur.supplier_id
    LEFT JOIN users u ON u.id = pur.created_by
    ${where}
    ORDER BY pur.created_at DESC
    LIMIT $${idx++} OFFSET $${idx++}
  `, [...vals, parseInt(page_size), offset]);

  for (const pur of rows) {
    const { rows: items } = await db.query(`
      SELECT pi.*, p.name AS product_name, p.sku, un.name AS unit_name, un.symbol AS unit_symbol
      FROM purchase_items pi
      JOIN products p ON p.id = pi.product_id
      JOIN units un ON un.id = pi.unit_id
      WHERE pi.purchase_id = $1
    `, [pur.id]);
    pur.purchase_items = items;
  }

  const { rows: [cnt] } = await db.query(`SELECT COUNT(*) as n FROM purchases pur ${where}`, vals);
  res.json({ data: rows, count: parseInt(cnt.n) });
});

app.post('/api/purchases', authMiddleware, async (req, res) => {
  if (!['owner', 'admin', 'gudang'].includes(req.user.role))
    return res.status(403).json({ error: 'Tidak diizinkan' });

  const { supplier_id, invoice_number, invoice_date, notes, items, additional_cost = 0 } = req.body;
  if (!supplier_id || !items?.length)
    return res.status(400).json({ error: 'supplier_id dan items wajib diisi' });

  const db = await getDb();

  // Cek subsidi
  for (const item of items) {
    const { rows: [p] } = await db.query('SELECT is_subsidized, name FROM products WHERE id = $1', [item.product_id]);
    if (p?.is_subsidized) return res.status(400).json({ error: `SUBSIDIZED_PRODUCT: ${p.name}` });
  }

  const subtotal = items.reduce((s, i) => s + (i.unit_price - (i.discount || 0)) * i.quantity, 0);
  const total = subtotal + parseFloat(additional_cost);

  const dateStr = new Date().toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' })
    .split('/').reverse().join('');
  const { rows: [last] } = await db.query(
    `SELECT number FROM purchases WHERE number LIKE $1 ORDER BY created_at DESC LIMIT 1`,
    [`PBL-${dateStr}-%`]
  );
  const lastNum = last ? parseInt(last.number.split('-').pop()) : 0;
  const number = `PBL-${dateStr}-${String(lastNum + 1).padStart(4, '0')}`;

  const id = randomUUID();
  await db.query(`
    INSERT INTO purchases (id, number, supplier_id, status, subtotal, discount, additional_cost, total,
      invoice_number, invoice_date, notes, created_by)
    VALUES ($1,$2,$3,'draft',$4,0,$5,$6,$7,$8,$9,$10)
  `, [id, number, supplier_id, subtotal, additional_cost, total,
      invoice_number || null, invoice_date || null, notes || null, req.user.id]);

  for (const item of items) {
    await db.query(`
      INSERT INTO purchase_items (purchase_id, product_id, unit_id, quantity, unit_price, discount, line_total)
      VALUES ($1,$2,$3,$4,$5,$6,$7)
    `, [id, item.product_id, item.unit_id, item.quantity, item.unit_price,
        item.discount || 0, (item.unit_price - (item.discount || 0)) * item.quantity]);
  }

  await logAudit(db, req.user, 'create', 'purchase', id, null, { number, total });
  res.status(201).json({ id, number, total });
});

app.post('/api/purchases/:id/post', authMiddleware, async (req, res) => {
  if (!['owner', 'admin', 'gudang'].includes(req.user.role))
    return res.status(403).json({ error: 'Tidak diizinkan' });

  const db = await getDb();
  const { rows: [pur] } = await db.query('SELECT * FROM purchases WHERE id = $1', [req.params.id]);
  if (!pur) return res.status(404).json({ error: 'Pembelian tidak ditemukan' });
  if (pur.status !== 'draft') return res.status(400).json({ error: 'Hanya draft yang bisa diposting' });

  const { rows: items } = await db.query(`
    SELECT pi.*, pu.factor_to_base
    FROM purchase_items pi
    LEFT JOIN product_units pu ON pu.product_id = pi.product_id AND pu.unit_id = pi.unit_id
    WHERE pi.purchase_id = $1
  `, [pur.id]);

  for (const item of items) {
    const factor = parseFloat(item.factor_to_base) || 1;
    const baseQty = parseFloat(item.quantity) * factor;
    const unitCostBase = parseFloat(item.unit_price) / factor;

    // Average cost calculation
    const { rows: [bal] } = await db.query(
      'SELECT on_hand FROM inventory_balances WHERE product_id = $1', [item.product_id]
    );
    const { rows: [prod] } = await db.query('SELECT avg_cost FROM products WHERE id = $1', [item.product_id]);
    const oldStock = parseFloat(bal?.on_hand ?? 0);
    const newStock = oldStock + baseQty;
    const newAvgCost = newStock > 0
      ? (oldStock * parseFloat(prod.avg_cost) + baseQty * unitCostBase) / newStock
      : unitCostBase;

    await db.query('UPDATE inventory_balances SET on_hand = $1, updated_at = now() WHERE product_id = $2', [newStock, item.product_id]);
    await db.query('UPDATE products SET avg_cost = $1, updated_at = now() WHERE id = $2', [newAvgCost, item.product_id]);
    await db.query(`
      INSERT INTO inventory_movements (product_id, movement_type, base_qty_delta, unit_cost, ref_type, ref_id, created_by)
      VALUES ($1,'purchase_receipt',$2,$3,'purchase',$4,$5)
    `, [item.product_id, baseQty, unitCostBase, pur.id, req.user.id]);
  }

  await db.query(
    `UPDATE purchases SET status='posted', posted_by=$1, posted_at=now(), updated_at=now() WHERE id=$2`,
    [req.user.id, pur.id]
  );

  await logAudit(db, req.user, 'post', 'purchase', pur.id, { status: 'draft' }, { status: 'posted' });
  res.json({ success: true, items_updated: items.length });
});

// ─── CUSTOMERS ───────────────────────────────────────────────
app.get('/api/customers', authMiddleware, async (req, res) => {
  const db = await getDb();
  const { search, is_regular, page = 1, page_size = 50 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(page_size);

  let where = 'WHERE c.is_active = true';
  const vals = [];
  let idx = 1;
  if (search) { where += ` AND (c.name ILIKE $${idx} OR c.phone ILIKE $${idx})`; vals.push(`%${search}%`); idx++; }
  if (is_regular !== undefined) { where += ` AND c.is_regular = $${idx++}`; vals.push(is_regular === 'true'); }

  const { rows } = await db.query(`
    SELECT c.*,
      COALESCE((
        SELECT SUM(cs.balance) FROM credit_sales cs
        WHERE cs.customer_id = c.id AND cs.status IN ('open','partial','overdue')
      ), 0) AS credit_balance,
      (SELECT COUNT(*) FROM customer_credit_blocks b WHERE b.customer_id = c.id AND b.unblocked_at IS NULL) > 0 AS is_blocked,
      (SELECT reason FROM customer_credit_blocks b WHERE b.customer_id = c.id AND b.unblocked_at IS NULL LIMIT 1) AS block_reason,
      COALESCE((
        SELECT css.valid_purchase_count FROM customer_season_stats css
        JOIN harvest_seasons hs ON hs.id = css.season_id
        WHERE css.customer_id = c.id AND hs.status = 'active'
        LIMIT 1
      ), 0) AS valid_tx_count
    FROM customers c
    ${where}
    ORDER BY c.name
    LIMIT $${idx++} OFFSET $${idx++}
  `, [...vals, parseInt(page_size), offset]);

  const { rows: [cnt] } = await db.query(`SELECT COUNT(*) as n FROM customers c ${where}`, vals);
  res.json({ data: rows, count: parseInt(cnt.n) });
});

app.post('/api/customers', authMiddleware, async (req, res) => {
  const { name, phone, address, type, notes, is_regular } = req.body;
  if (!name) return res.status(400).json({ error: 'Nama pelanggan wajib diisi' });

  const db = await getDb();
  const id = randomUUID();
  await db.query(
    'INSERT INTO customers (id, name, phone, address, type, notes, is_regular) VALUES ($1,$2,$3,$4,$5,$6,$7)',
    [id, name, phone || null, address || null, type || 'eceran', notes || null, Boolean(is_regular)]
  );
  res.status(201).json({ id, message: 'Pelanggan berhasil ditambahkan' });
});

app.patch('/api/customers/:id', authMiddleware, async (req, res) => {
  const { name, phone, address, notes, is_regular } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Nama pelanggan wajib diisi' });
  const db = await getDb();
  const result = await db.query(
    'UPDATE customers SET name=$1, phone=$2, address=$3, notes=$4, is_regular=$5, updated_at=now() WHERE id=$6 AND is_active=true',
    [name.trim(), phone || null, address || null, notes || null, Boolean(is_regular), req.params.id]
  );
  if (!result.rowCount) return res.status(404).json({ error: 'Pelanggan tidak ditemukan' });
  res.json({ success: true });
});

// ─── EXPENSES ────────────────────────────────────────────────
app.get('/api/expenses', authMiddleware, async (req, res) => {
  const db = await getDb();
  const { search, category_id, page = 1, page_size = 50 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(page_size);

  let where = `WHERE e.status = 'active'`;
  const vals = [];
  let idx = 1;
  if (search) { where += ` AND e.description ILIKE $${idx++}`; vals.push(`%${search}%`); }
  if (category_id) { where += ` AND e.category_id = $${idx++}`; vals.push(category_id); }

  const { rows } = await db.query(`
    SELECT e.*, ec.name AS category_name, ec.color AS category_color, ec.icon AS category_icon
    FROM expenses e
    LEFT JOIN expense_categories ec ON ec.id = e.category_id
    ${where}
    ORDER BY e.expense_date DESC
    LIMIT $${idx++} OFFSET $${idx++}
  `, [...vals, parseInt(page_size), offset]);

  const { rows: [cnt] } = await db.query(`SELECT COUNT(*) as n FROM expenses e ${where}`, vals);
  res.json({ data: rows, count: parseInt(cnt.n) });
});

app.get('/api/expense-categories', authMiddleware, async (req, res) => {
  const db = await getDb();
  const { rows } = await db.query('SELECT * FROM expense_categories ORDER BY name');
  res.json(rows);
});

app.post('/api/expenses', authMiddleware, async (req, res) => {
  const { category_id, amount, method, description, expense_date } = req.body;
  if (!category_id || !amount || !method || !description || !expense_date)
    return res.status(400).json({ error: 'Semua field wajib diisi' });

  const db = await getDb();
  const id = randomUUID();
  await db.query(`
    INSERT INTO expenses (id, category_id, amount, method, description, expense_date, created_by)
    VALUES ($1,$2,$3,$4,$5,$6,$7)
  `, [id, category_id, amount, method, description, expense_date, req.user.id]);

  await logAudit(db, req.user, 'create', 'expense', id, null, { amount, description });
  res.status(201).json({ id, message: 'Pengeluaran berhasil dicatat' });
});

app.post('/api/expenses/:id/void', authMiddleware, async (req, res) => {
  const { reason } = req.body;
  if (!reason?.trim()) return res.status(400).json({ error: 'Alasan pembatalan wajib diisi' });
  const db = await getDb();
  const result = await db.query(
    `UPDATE expenses SET status = 'voided', voided_by = $1, voided_at = now(), void_reason = $2
     WHERE id = $3 AND status = 'active' RETURNING id`,
    [req.user.id, reason.trim(), req.params.id]
  );
  if (!result.rows[0]) return res.status(404).json({ error: 'Pengeluaran aktif tidak ditemukan' });
  await logAudit(db, req.user, 'void', 'expense', req.params.id, { status: 'active' }, { status: 'voided' }, reason.trim());
  res.json({ success: true });
});

// ─── SUPPLIERS ───────────────────────────────────────────────
app.get('/api/suppliers', authMiddleware, async (req, res) => {
  const db = await getDb();
  const { rows } = await db.query(`SELECT * FROM suppliers WHERE is_active = true ORDER BY name`);
  res.json(rows);
});

// ─── SEASONS ─────────────────────────────────────────────────
app.get('/api/seasons', authMiddleware, async (req, res) => {
  const db = await getDb();
  const { rows } = await db.query(`SELECT * FROM harvest_seasons ORDER BY year DESC`);
  res.json(rows);
});

// ─── DASHBOARD KPI ───────────────────────────────────────────
app.get('/api/dashboard/kpi', authMiddleware, async (req, res) => {
  const db = await getDb();
  const today = new Date();
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1).toISOString();
  const todayEnd = today.toISOString();

  const [salesRes, expRes, stockRes, creditRes] = await Promise.all([
    db.query(`SELECT total, price_type FROM sales WHERE status='completed' AND created_at >= $1 AND created_at <= $2`, [monthStart, todayEnd]),
    db.query(`SELECT amount FROM expenses WHERE status='active' AND expense_date >= $1`, [monthStart.slice(0, 10)]),
    db.query(`SELECT ib.on_hand, p.min_stock FROM inventory_balances ib JOIN products p ON p.id = ib.product_id WHERE p.is_subsidized = false`),
    db.query(`SELECT balance FROM credit_sales WHERE status IN ('open','partial','overdue')`),
  ]);

  const salesRows = salesRes.rows;
  const salesNet = salesRows.reduce((s, r) => s + parseFloat(r.total), 0);
  const cashSales = salesRows.filter(r => r.price_type === 'cash').reduce((s, r) => s + parseFloat(r.total), 0);
  const creditNew = salesRows.filter(r => r.price_type === 'credit').reduce((s, r) => s + parseFloat(r.total), 0);
  const expenses = expRes.rows.reduce((s, r) => s + parseFloat(r.amount), 0);
  const lowStockCount = stockRes.rows.filter(r => parseFloat(r.on_hand) <= parseFloat(r.min_stock)).length;
  const creditBalance = creditRes.rows.reduce((s, r) => s + parseFloat(r.balance), 0);

  res.json({
    salesNet, cashIn: cashSales, newCredit: creditNew,
    creditPayments: 0, creditBalance, expenses,
    grossProfit: salesNet * 0.25, // simplified
    transactions: salesRows.length, lowStockCount,
  });
});

app.get('/api/dashboard/trend', authMiddleware, async (req, res) => {
  const db = await getDb();
  const days = parseInt(req.query.days || '7');
  const from = new Date();
  from.setDate(from.getDate() - days);

  const { rows } = await db.query(`
    SELECT total, price_type, created_at
    FROM sales WHERE status='completed' AND created_at >= $1
    ORDER BY created_at
  `, [from.toISOString()]);

  const map = new Map();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = `${d.getDate()} ${['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agt','Sep','Okt','Nov','Des'][d.getMonth()]}`;
    map.set(key, { date: key, sales: 0, cash: 0, credit: 0 });
  }

  for (const row of rows) {
    const d = new Date(row.created_at);
    const key = `${d.getDate()} ${['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agt','Sep','Okt','Nov','Des'][d.getMonth()]}`;
    const entry = map.get(key);
    if (entry) {
      entry.sales += parseFloat(row.total);
      if (row.price_type === 'cash') entry.cash += parseFloat(row.total);
      else entry.credit += parseFloat(row.total);
    }
  }

  res.json(Array.from(map.values()));
});

// ─── AUDIT LOG ───────────────────────────────────────────────
app.get('/api/audit-logs', authMiddleware, async (req, res) => {
  if (!['owner', 'admin'].includes(req.user.role))
    return res.status(403).json({ error: 'Tidak diizinkan' });

  const db = await getDb();
  const { rows } = await db.query(
    `SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100`
  );
  res.json(rows);
});

// ─── Helper: audit log ───────────────────────────────────────
async function logAudit(db, user, action, entityType, entityId, oldVals, newVals, reason = null) {
  await db.query(`
    INSERT INTO audit_logs (user_id, user_name, action, entity_type, entity_id, old_values, new_values, reason)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
  `, [user.id, user.name, action, entityType, entityId,
      oldVals ? JSON.stringify(oldVals) : null,
      newVals ? JSON.stringify(newVals) : null,
      reason]);
}

// ─── Error handler ───────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('API Error:', err.message);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

// ─── Start ───────────────────────────────────────────────────
getDb().then(() => {
  app.listen(PORT, () => {
    console.log(`\n🚀 AgroPOS API Server running on http://localhost:${PORT}`);
    console.log(`📦 Database: PGlite (local PostgreSQL)`);
    console.log(`🔑 Login: owner@agropos.id / admin123\n`);
  });
});
