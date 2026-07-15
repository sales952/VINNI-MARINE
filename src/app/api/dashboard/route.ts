import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();

    const productCount = (db.prepare('SELECT COUNT(*) as count FROM products').get() as any).count;
    const customerCount = (db.prepare('SELECT COUNT(*) as count FROM customers').get() as any).count;
    const vesselCount = (db.prepare('SELECT COUNT(*) as count FROM vessels').get() as any).count;
    const supplierCount = (db.prepare('SELECT COUNT(*) as count FROM suppliers').get() as any).count;
    const quotationCount = (db.prepare('SELECT COUNT(*) as count FROM quotations').get() as any).count;
    const invoiceCount = (db.prepare('SELECT COUNT(*) as count FROM invoices').get() as any).count;

    const recentQuotations = db.prepare(`
      SELECT q.*, c.companyName as customerName, v.vesselName 
      FROM quotations q
      LEFT JOIN customers c ON q.customerId = c.id
      LEFT JOIN vessels v ON q.vesselId = v.id
      ORDER BY q.id DESC LIMIT 5
    `).all();

    const recentInvoices = db.prepare(`
      SELECT i.*, c.companyName as customerName 
      FROM invoices i
      LEFT JOIN customers c ON i.customerId = c.id
      ORDER BY i.id DESC LIMIT 5
    `).all();

    const monthlyQuotations = db.prepare(`
      SELECT strftime('%Y-%m', date) as month, COUNT(*) as count, COALESCE(SUM(grandTotal), 0) as total
      FROM quotations
      WHERE date >= date('now', '-6 months')
      GROUP BY strftime('%Y-%m', date)
      ORDER BY month DESC
    `).all();

    const monthlyInvoices = db.prepare(`
      SELECT strftime('%Y-%m', date) as month, COUNT(*) as count, COALESCE(SUM(grandTotal), 0) as total
      FROM invoices
      WHERE status = 'final' AND date >= date('now', '-6 months')
      GROUP BY strftime('%Y-%m', date)
      ORDER BY month DESC
    `).all();

    const totalSales = (db.prepare(`
      SELECT COALESCE(SUM(grandTotal), 0) as total FROM invoices WHERE status = 'final'
    `).get() as any).total;

    // Low stock products (if quantity concept existed - using all products as available)
    const topProducts = db.prepare(`
      SELECT qi.productCode, qi.productName, COUNT(*) as usageCount, AVG(qi.rate) as avgRate
      FROM quotation_items qi
      GROUP BY qi.productCode
      ORDER BY usageCount DESC
      LIMIT 10
    `).all();

    return successResponse({
      counts: {
        products: productCount,
        customers: customerCount,
        vessels: vesselCount,
        suppliers: supplierCount,
        quotations: quotationCount,
        invoices: invoiceCount,
      },
      totalSales,
      recentQuotations,
      recentInvoices,
      monthlyQuotations,
      monthlyInvoices,
      topProducts,
    });
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}
