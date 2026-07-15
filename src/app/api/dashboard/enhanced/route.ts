import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();

    const today = new Date().toISOString().split('T')[0];
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];

    // Today's Quotations
    const todayQuotations = (db.prepare(`
      SELECT COUNT(*) as count, COALESCE(SUM(grandTotal), 0) as total
      FROM quotations WHERE date = ?
    `).get(today) as any);

    // Today's Invoices
    const todayInvoices = (db.prepare(`
      SELECT COUNT(*) as count, COALESCE(SUM(grandTotal), 0) as total
      FROM invoices WHERE date = ? AND status = 'final'
    `).get(today) as any);

    // Pending Quotations (draft + sent)
    const pendingQuotations = (db.prepare(`
      SELECT COUNT(*) as count
      FROM quotations WHERE status IN ('draft', 'sent')
    `).get() as any);

    // Confirmed Orders (converted quotations)
    const confirmedOrders = (db.prepare(`
      SELECT COUNT(*) as count
      FROM quotations WHERE status = 'converted'
    `).get() as any);

    // Monthly Sales (current month)
    const monthlySales = db.prepare(`
      SELECT COALESCE(SUM(grandTotal), 0) as total, COUNT(*) as count
      FROM invoices WHERE date >= ? AND status = 'final'
    `).get(monthStart) as any;

    // Monthly Profit
    const monthlyProfit = db.prepare(`
      SELECT COALESCE(SUM(profitTotal), 0) as total
      FROM invoices WHERE date >= ? AND status = 'final'
    `).get(monthStart) as any;

    // Top Customers
    const topCustomers = db.prepare(`
      SELECT c.id, c.companyName, COUNT(*) as quotationCount, COALESCE(SUM(q.grandTotal), 0) as totalValue
      FROM quotations q
      JOIN customers c ON q.customerId = c.id
      GROUP BY c.id
      ORDER BY totalValue DESC LIMIT 5
    `).all();

    // Top Products (by quotation count)
    const topProducts = db.prepare(`
      SELECT qi.productCode, qi.productName, COUNT(*) as timesQuoted,
             AVG(qi.rate) as avgRate, COALESCE(SUM(qi.quantity), 0) as totalQuantity
      FROM quotation_items qi
      GROUP BY qi.productCode
      ORDER BY timesQuoted DESC LIMIT 10
    `).all();

    // Recent RFQ Imports
    const recentRfqs = db.prepare(`
      SELECT r.*, q.quotationNumber
      FROM rfq_imports r
      LEFT JOIN quotations q ON r.quotationId = q.id
      ORDER BY r.id DESC LIMIT 5
    `).all();

    // Quotation Success Rate
    const totalQuotations = (db.prepare('SELECT COUNT(*) as count FROM quotations').get() as any).count;
    const convertedQuotations = (db.prepare("SELECT COUNT(*) as count FROM quotations WHERE status = 'converted'").get() as any).count;
    const successRate = totalQuotations > 0 ? Math.round((convertedQuotations / totalQuotations) * 100) : 0;

    // Recent Activity (last 10 audit log entries)
    const recentActivity = db.prepare(`
      SELECT * FROM audit_log ORDER BY id DESC LIMIT 10
    `).all();

    // Monthly sales trend (last 6 months)
    const salesTrend = db.prepare(`
      SELECT strftime('%Y-%m', date) as month,
             COUNT(*) as invoiceCount,
             COALESCE(SUM(grandTotal), 0) as totalSales,
             COALESCE(SUM(profitTotal), 0) as totalProfit
      FROM invoices
      WHERE status = 'final' AND date >= date('now', '-6 months')
      GROUP BY strftime('%Y-%m', date)
      ORDER BY month ASC
    `).all();

    // Base counts
    const productCount = (db.prepare('SELECT COUNT(*) as count FROM products').get() as any).count;
    const customerCount = (db.prepare('SELECT COUNT(*) as count FROM customers').get() as any).count;
    const vesselCount = (db.prepare('SELECT COUNT(*) as count FROM vessels').get() as any).count;
    const supplierCount = (db.prepare('SELECT COUNT(*) as count FROM suppliers').get() as any).count;
    const quotationCount = (db.prepare('SELECT COUNT(*) as count FROM quotations').get() as any).count;
    const invoiceCount = (db.prepare('SELECT COUNT(*) as count FROM invoices').get() as any).count;

    return successResponse({
      counts: { products: productCount, customers: customerCount, vessels: vesselCount, suppliers: supplierCount, quotations: quotationCount, invoices: invoiceCount },
      todayQuotations: todayQuotations?.count || 0,
      todayQuotationsTotal: todayQuotations?.total || 0,
      todayInvoices: todayInvoices?.count || 0,
      todayInvoicesTotal: todayInvoices?.total || 0,
      pendingQuotations: pendingQuotations?.count || 0,
      confirmedOrders: confirmedOrders?.count || 0,
      monthlySalesTotal: monthlySales?.total || 0,
      monthlySalesCount: monthlySales?.count || 0,
      monthlyProfit: monthlyProfit?.total || 0,
      topCustomers,
      topProducts,
      recentRfqs,
      successRate,
      recentActivity,
      salesTrend,
      totalSales: monthlySales?.total || 0,
      recentQuotations: db.prepare(`
        SELECT q.*, c.companyName as customerName, v.vesselName
        FROM quotations q
        LEFT JOIN customers c ON q.customerId = c.id
        LEFT JOIN vessels v ON q.vesselId = v.id
        ORDER BY q.id DESC LIMIT 5
      `).all(),
      recentInvoices: db.prepare(`
        SELECT i.*, c.companyName as customerName
        FROM invoices i
        LEFT JOIN customers c ON i.customerId = c.id
        ORDER BY i.id DESC LIMIT 5
      `).all(),
    });
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}
