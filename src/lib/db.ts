import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import bcrypt from 'bcryptjs';

// On Vercel (serverless), only /tmp is writable. Use it so the database
// can be created during cold starts. Locally, use the project's data directory.
const dbDir = process.env.VERCEL
  ? path.join('/tmp', 'data')
  : path.join(process.cwd(), 'data');
const dbPath = path.join(dbDir, 'marine-supply.db');

let db: Database.Database;

export function getDb(): Database.Database {
  if (!db) {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    db = new Database(dbPath);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initDb(db);
  }
  return db;
}

function initDb(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT DEFAULT 'user',
      createdAt TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      unit TEXT DEFAULT 'Nos',
      hsnCode TEXT DEFAULT '',
      gstRate REAL DEFAULT 18,
      preferredBrand TEXT DEFAULT '',
      remarks TEXT DEFAULT '',
      purchaseCost REAL DEFAULT 0,
      createdAt TEXT DEFAULT (datetime('now')),
      updatedAt TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      companyName TEXT NOT NULL,
      contactPerson TEXT DEFAULT '',
      email TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      gstNumber TEXT DEFAULT '',
      address TEXT DEFAULT '',
      createdAt TEXT DEFAULT (datetime('now')),
      updatedAt TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS vessels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vesselName TEXT NOT NULL,
      imoNumber TEXT DEFAULT '',
      shippingCompany TEXT DEFAULT '',
      createdAt TEXT DEFAULT (datetime('now')),
      updatedAt TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      companyName TEXT NOT NULL,
      contactPerson TEXT DEFAULT '',
      email TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      gstNumber TEXT DEFAULT '',
      address TEXT DEFAULT '',
      createdAt TEXT DEFAULT (datetime('now')),
      updatedAt TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS quotations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quotationNumber TEXT UNIQUE NOT NULL,
      originalQuotationId INTEGER,
      revisionNumber INTEGER DEFAULT 1,
      customerId INTEGER,
      vesselId INTEGER,
      date TEXT DEFAULT (datetime('now')),
      currency TEXT DEFAULT 'INR',
      exchangeRate REAL DEFAULT 1,
      baseCurrency TEXT DEFAULT 'INR',
      remarks TEXT DEFAULT '',
      termsAndConditions TEXT DEFAULT '',
      subtotal REAL DEFAULT 0,
      discountTotal REAL DEFAULT 0,
      overallDiscountType TEXT DEFAULT '',
      overallDiscountValue REAL DEFAULT 0,
      additionalChargesTotal REAL DEFAULT 0,
      taxTotal REAL DEFAULT 0,
      grandTotal REAL DEFAULT 0,
      profitTotal REAL DEFAULT 0,
      marginPercent REAL DEFAULT 0,
      status TEXT DEFAULT 'draft',
      createdAt TEXT DEFAULT (datetime('now')),
      updatedAt TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (customerId) REFERENCES customers(id),
      FOREIGN KEY (vesselId) REFERENCES vessels(id)
    );

    CREATE TABLE IF NOT EXISTS quotation_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quotationId INTEGER NOT NULL,
      productId INTEGER,
      productCode TEXT DEFAULT '',
      productName TEXT DEFAULT '',
      description TEXT DEFAULT '',
      descriptionAr TEXT DEFAULT '',
      descriptionZh TEXT DEFAULT '',
      descriptionZhTw TEXT DEFAULT '',
      descriptionRu TEXT DEFAULT '',
      unit TEXT DEFAULT 'Nos',
      hsnCode TEXT DEFAULT '',
      quantity REAL DEFAULT 1,
      rate REAL DEFAULT 0,
      rateInBaseCurrency REAL DEFAULT 0,
      discount REAL DEFAULT 0,
      discountType TEXT DEFAULT 'percent',
      gstRate REAL DEFAULT 18,
      amount REAL DEFAULT 0,
      taxAmount REAL DEFAULT 0,
      total REAL DEFAULT 0,
      purchaseCost REAL DEFAULT 0,
      profit REAL DEFAULT 0,
      marginPercent REAL DEFAULT 0,
      FOREIGN KEY (quotationId) REFERENCES quotations(id) ON DELETE CASCADE,
      FOREIGN KEY (productId) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS quotation_additional_charges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quotationId INTEGER NOT NULL,
      description TEXT DEFAULT '',
      amount REAL DEFAULT 0,
      currency TEXT DEFAULT 'INR',
      gstRate REAL DEFAULT 18,
      taxAmount REAL DEFAULT 0,
      remarks TEXT DEFAULT '',
      FOREIGN KEY (quotationId) REFERENCES quotations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS quotation_revisions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      originalQuotationId INTEGER NOT NULL,
      revisionNumber INTEGER NOT NULL,
      data TEXT NOT NULL,
      createdBy TEXT DEFAULT '',
      createdAt TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (originalQuotationId) REFERENCES quotations(id)
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoiceNumber TEXT UNIQUE NOT NULL,
      quotationId INTEGER,
      customerId INTEGER,
      vesselId INTEGER,
      date TEXT DEFAULT (datetime('now')),
      currency TEXT DEFAULT 'INR',
      remarks TEXT DEFAULT '',
      subtotal REAL DEFAULT 0,
      discountTotal REAL DEFAULT 0,
      taxTotal REAL DEFAULT 0,
      grandTotal REAL DEFAULT 0,
      profitTotal REAL DEFAULT 0,
      marginPercent REAL DEFAULT 0,
      status TEXT DEFAULT 'draft',
      createdAt TEXT DEFAULT (datetime('now')),
      updatedAt TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (quotationId) REFERENCES quotations(id),
      FOREIGN KEY (customerId) REFERENCES customers(id),
      FOREIGN KEY (vesselId) REFERENCES vessels(id)
    );

    CREATE TABLE IF NOT EXISTS invoice_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoiceId INTEGER NOT NULL,
      productId INTEGER,
      productCode TEXT DEFAULT '',
      productName TEXT DEFAULT '',
      description TEXT DEFAULT '',
      unit TEXT DEFAULT 'Nos',
      hsnCode TEXT DEFAULT '',
      quantity REAL DEFAULT 1,
      rate REAL DEFAULT 0,
      discount REAL DEFAULT 0,
      gstRate REAL DEFAULT 18,
      amount REAL DEFAULT 0,
      taxAmount REAL DEFAULT 0,
      total REAL DEFAULT 0,
      purchaseCost REAL DEFAULT 0,
      profit REAL DEFAULT 0,
      marginPercent REAL DEFAULT 0,
      FOREIGN KEY (invoiceId) REFERENCES invoices(id) ON DELETE CASCADE,
      FOREIGN KEY (productId) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS invoice_additional_charges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoiceId INTEGER NOT NULL,
      description TEXT DEFAULT '',
      amount REAL DEFAULT 0,
      currency TEXT DEFAULT 'INR',
      gstRate REAL DEFAULT 18,
      taxAmount REAL DEFAULT 0,
      remarks TEXT DEFAULT '',
      FOREIGN KEY (invoiceId) REFERENCES invoices(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS exchange_rates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fromCurrency TEXT NOT NULL,
      toCurrency TEXT NOT NULL,
      rate REAL NOT NULL DEFAULT 1,
      updatedAt TEXT DEFAULT (datetime('now')),
      UNIQUE(fromCurrency, toCurrency)
    );

    CREATE TABLE IF NOT EXISTS rfq_imports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fileName TEXT DEFAULT '',
      fileType TEXT DEFAULT '',
      quotationId INTEGER,
      itemsCount INTEGER DEFAULT 0,
      matchedCount INTEGER DEFAULT 0,
      newProductCount INTEGER DEFAULT 0,
      createdAt TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (quotationId) REFERENCES quotations(id)
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS translation_cache (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sourceText TEXT NOT NULL,
      sourceLang TEXT DEFAULT 'en',
      targetLang TEXT NOT NULL,
      translatedText TEXT NOT NULL,
      createdAt TEXT DEFAULT (datetime('now')),
      UNIQUE(sourceText, sourceLang, targetLang)
    );

    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId INTEGER,
      username TEXT DEFAULT '',
      action TEXT NOT NULL,
      entityType TEXT DEFAULT '',
      entityId INTEGER,
      oldValue TEXT,
      newValue TEXT,
      ipAddress TEXT DEFAULT '',
      createdAt TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quotationId INTEGER,
      invoiceId INTEGER,
      recipientEmail TEXT NOT NULL,
      subject TEXT DEFAULT '',
      body TEXT DEFAULT '',
      attachmentPath TEXT DEFAULT '',
      sentAt TEXT DEFAULT (datetime('now')),
      status TEXT DEFAULT 'sent',
      FOREIGN KEY (quotationId) REFERENCES quotations(id),
      FOREIGN KEY (invoiceId) REFERENCES invoices(id)
    );

    -- Database indexes for search performance
    CREATE INDEX IF NOT EXISTS idx_quotation_items_productId ON quotation_items(productId);
    CREATE INDEX IF NOT EXISTS idx_quotation_items_productName ON quotation_items(productName);
    CREATE INDEX IF NOT EXISTS idx_quotation_items_productCode ON quotation_items(productCode);
    CREATE INDEX IF NOT EXISTS idx_quotation_items_quotationId ON quotation_items(quotationId);
    CREATE INDEX IF NOT EXISTS idx_quotations_date ON quotations(date);
    CREATE INDEX IF NOT EXISTS idx_quotations_vesselId ON quotations(vesselId);
    CREATE INDEX IF NOT EXISTS idx_quotations_customerId ON quotations(customerId);
    CREATE INDEX IF NOT EXISTS idx_quotations_currency ON quotations(currency);
    CREATE INDEX IF NOT EXISTS idx_quotations_status ON quotations(status);
    CREATE INDEX IF NOT EXISTS idx_invoice_items_productId ON invoice_items(productId);
    CREATE INDEX IF NOT EXISTS idx_invoices_date ON invoices(date);
    CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
    CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);
    CREATE INDEX IF NOT EXISTS idx_products_code ON products(code);
    CREATE INDEX IF NOT EXISTS idx_customers_companyName ON customers(companyName);
    CREATE INDEX IF NOT EXISTS idx_vessels_vesselName ON vessels(vesselName);

    -- Future-ready tables for upcoming modules
    CREATE TABLE IF NOT EXISTS purchase_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      poNumber TEXT UNIQUE NOT NULL,
      supplierId INTEGER,
      quotationId INTEGER,
      date TEXT DEFAULT (datetime('now')),
      currency TEXT DEFAULT 'INR',
      subtotal REAL DEFAULT 0,
      taxTotal REAL DEFAULT 0,
      grandTotal REAL DEFAULT 0,
      status TEXT DEFAULT 'draft',
      remarks TEXT DEFAULT '',
      createdAt TEXT DEFAULT (datetime('now')),
      updatedAt TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (supplierId) REFERENCES suppliers(id),
      FOREIGN KEY (quotationId) REFERENCES quotations(id)
    );

    CREATE TABLE IF NOT EXISTS purchase_order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      poId INTEGER NOT NULL,
      productId INTEGER,
      productCode TEXT DEFAULT '',
      productName TEXT DEFAULT '',
      description TEXT DEFAULT '',
      unit TEXT DEFAULT 'Nos',
      quantity REAL DEFAULT 1,
      rate REAL DEFAULT 0,
      gstRate REAL DEFAULT 18,
      amount REAL DEFAULT 0,
      taxAmount REAL DEFAULT 0,
      total REAL DEFAULT 0,
      deliveredQuantity REAL DEFAULT 0,
      FOREIGN KEY (poId) REFERENCES purchase_orders(id) ON DELETE CASCADE,
      FOREIGN KEY (productId) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS delivery_challans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      dcNumber TEXT UNIQUE NOT NULL,
      invoiceId INTEGER,
      customerId INTEGER,
      vesselId INTEGER,
      date TEXT DEFAULT (datetime('now')),
      remarks TEXT DEFAULT '',
      status TEXT DEFAULT 'draft',
      createdAt TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (invoiceId) REFERENCES invoices(id),
      FOREIGN KEY (customerId) REFERENCES customers(id),
      FOREIGN KEY (vesselId) REFERENCES vessels(id)
    );

    CREATE TABLE IF NOT EXISTS delivery_challan_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      dcId INTEGER NOT NULL,
      productId INTEGER,
      productCode TEXT DEFAULT '',
      productName TEXT DEFAULT '',
      description TEXT DEFAULT '',
      unit TEXT DEFAULT 'Nos',
      quantity REAL DEFAULT 1,
      FOREIGN KEY (dcId) REFERENCES delivery_challans(id) ON DELETE CASCADE,
      FOREIGN KEY (productId) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS inventory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      productId INTEGER UNIQUE,
      currentStock REAL DEFAULT 0,
      minStock REAL DEFAULT 0,
      maxStock REAL DEFAULT 0,
      location TEXT DEFAULT '',
      updatedAt TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (productId) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS customer_outstanding (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customerId INTEGER,
      invoiceId INTEGER,
      totalAmount REAL DEFAULT 0,
      paidAmount REAL DEFAULT 0,
      dueAmount REAL DEFAULT 0,
      dueDate TEXT,
      status TEXT DEFAULT 'pending',
      createdAt TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (customerId) REFERENCES customers(id),
      FOREIGN KEY (invoiceId) REFERENCES invoices(id)
    );
  `);

  // Add columns for existing tables if they don't exist
  const tableInfo = db.prepare("PRAGMA table_info('products')").all() as any[];
  if (!tableInfo.find((c: any) => c.name === 'purchaseCost')) {
    db.exec("ALTER TABLE products ADD COLUMN purchaseCost REAL DEFAULT 0");
  }

  // Add columns to quotations if missing
  const qTableInfo = db.prepare("PRAGMA table_info('quotations')").all() as any[];
  if (!qTableInfo.find((c: any) => c.name === 'exchangeRate')) {
    db.exec("ALTER TABLE quotations ADD COLUMN exchangeRate REAL DEFAULT 1");
    db.exec("ALTER TABLE quotations ADD COLUMN baseCurrency TEXT DEFAULT 'INR'");
    db.exec("ALTER TABLE quotations ADD COLUMN overallDiscountType TEXT DEFAULT ''");
    db.exec("ALTER TABLE quotations ADD COLUMN overallDiscountValue REAL DEFAULT 0");
    db.exec("ALTER TABLE quotations ADD COLUMN additionalChargesTotal REAL DEFAULT 0");
    db.exec("ALTER TABLE quotations ADD COLUMN originalQuotationId INTEGER");
    db.exec("ALTER TABLE quotations ADD COLUMN revisionNumber INTEGER DEFAULT 1");
    db.exec("ALTER TABLE quotations ADD COLUMN profitTotal REAL DEFAULT 0");
    db.exec("ALTER TABLE quotations ADD COLUMN marginPercent REAL DEFAULT 0");
    db.exec("ALTER TABLE quotations ADD COLUMN termsAndConditions TEXT DEFAULT ''");
  }

  // Add columns to quotation_items if missing
  const qiTableInfo = db.prepare("PRAGMA table_info('quotation_items')").all() as any[];
  if (!qiTableInfo.find((c: any) => c.name === 'purchaseCost')) {
    db.exec("ALTER TABLE quotation_items ADD COLUMN purchaseCost REAL DEFAULT 0");
    db.exec("ALTER TABLE quotation_items ADD COLUMN profit REAL DEFAULT 0");
    db.exec("ALTER TABLE quotation_items ADD COLUMN marginPercent REAL DEFAULT 0");
    db.exec("ALTER TABLE quotation_items ADD COLUMN descriptionAr TEXT DEFAULT ''");
    db.exec("ALTER TABLE quotation_items ADD COLUMN descriptionZh TEXT DEFAULT ''");
    db.exec("ALTER TABLE quotation_items ADD COLUMN descriptionZhTw TEXT DEFAULT ''");
    db.exec("ALTER TABLE quotation_items ADD COLUMN descriptionRu TEXT DEFAULT ''");
    db.exec("ALTER TABLE quotation_items ADD COLUMN discountType TEXT DEFAULT 'percent'");
    db.exec("ALTER TABLE quotation_items ADD COLUMN rateInBaseCurrency REAL DEFAULT 0");
  }

  // Add columns to invoices if missing
  const invTableInfo = db.prepare("PRAGMA table_info('invoices')").all() as any[];
  if (!invTableInfo.find((c: any) => c.name === 'profitTotal')) {
    db.exec("ALTER TABLE invoices ADD COLUMN profitTotal REAL DEFAULT 0");
    db.exec("ALTER TABLE invoices ADD COLUMN marginPercent REAL DEFAULT 0");
    db.exec("ALTER TABLE invoices ADD COLUMN additionalChargesTotal REAL DEFAULT 0");
  }

  // Add columns to invoice_items if missing
  const iiTableInfo = db.prepare("PRAGMA table_info('invoice_items')").all() as any[];
  if (!iiTableInfo.find((c: any) => c.name === 'purchaseCost')) {
    db.exec("ALTER TABLE invoice_items ADD COLUMN purchaseCost REAL DEFAULT 0");
    db.exec("ALTER TABLE invoice_items ADD COLUMN profit REAL DEFAULT 0");
    db.exec("ALTER TABLE invoice_items ADD COLUMN marginPercent REAL DEFAULT 0");
  }

  // Seed default admin user
  const existingUser = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');
  if (!existingUser) {
    const hashedPassword = bcrypt.hashSync('admin123', 10);
    db.prepare('INSERT INTO users (username, password, name, role) VALUES (?, ?, ?, ?)').run(
      'admin', hashedPassword, 'Administrator', 'admin'
    );
  }

  // Seed default settings
  const defaultSettings: Record<string, string> = {
    companyName: 'Marine Supply Co.',
    address: '123 Port Street, Mumbai - 400001',
    gstNumber: '27AAAAA0000A1Z5',
    email: 'info@marinesupply.com',
    phone: '+91-22-12345678',
    currency: 'INR',
    defaultGst: '18',
    defaultTerms: 'Payment Due: 30 days from invoice date',
    quotationNumberFormat: 'QTN-{YYYY}-{MM}-{NNNN}',
    invoiceNumberFormat: 'INV-{YYYY}-{MM}-{NNNN}',
  };

  const upsertSetting = db.prepare(
    'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)'
  );
  for (const [key, value] of Object.entries(defaultSettings)) {
    upsertSetting.run(key, value);
  }

  // Seed default exchange rates
  const existingRate = db.prepare('SELECT id FROM exchange_rates WHERE fromCurrency = ? AND toCurrency = ?').get('USD', 'INR');
  if (!existingRate) {
    const rates = [
      ['USD', 'INR', 87.25],
      ['EUR', 'INR', 92.50],
      ['GBP', 'INR', 108.00],
      ['AED', 'INR', 23.75],
      ['SGD', 'INR', 62.50],
      ['JPY', 'INR', 0.58],
    ];
    const insertRate = db.prepare('INSERT INTO exchange_rates (fromCurrency, toCurrency, rate) VALUES (?, ?, ?)');
    for (const [from, to, rate] of rates) {
      insertRate.run(from, to, rate);
    }
  }
}
