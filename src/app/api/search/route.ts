import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const { searchParams } = new URL(req.url);
    const q = searchParams.get('q') || '';
    const type = searchParams.get('type') || 'all';
    const limit = parseInt(searchParams.get('limit') || '20');

    if (!q || q.length < 1) return successResponse({ results: [], total: 0 });

    const searchTerm = `%${q}%`;
    const results: any = {};

    if (type === 'all' || type === 'quotations') {
      results.quotations = db.prepare(`
        SELECT q.id, q.quotationNumber, q.date, q.grandTotal, q.status,
               c.companyName as customerName, v.vesselName,
               'quotation' as entityType
        FROM quotations q
        LEFT JOIN customers c ON q.customerId = c.id
        LEFT JOIN vessels v ON q.vesselId = v.id
        WHERE q.quotationNumber LIKE ? OR c.companyName LIKE ? OR v.vesselName LIKE ?
           OR q.remarks LIKE ?
        ORDER BY q.id DESC LIMIT ?
      `).all(searchTerm, searchTerm, searchTerm, searchTerm, limit);
    }

    if (type === 'all' || type === 'invoices') {
      results.invoices = db.prepare(`
        SELECT i.id, i.invoiceNumber, i.date, i.grandTotal, i.status,
               c.companyName as customerName, v.vesselName,
               'invoice' as entityType
        FROM invoices i
        LEFT JOIN customers c ON i.customerId = c.id
        LEFT JOIN vessels v ON i.vesselId = v.id
        WHERE i.invoiceNumber LIKE ? OR c.companyName LIKE ? OR v.vesselName LIKE ?
           OR i.remarks LIKE ?
        ORDER BY i.id DESC LIMIT ?
      `).all(searchTerm, searchTerm, searchTerm, searchTerm, limit);
    }

    if (type === 'all' || type === 'customers') {
      results.customers = db.prepare(`
        SELECT c.*, 'customer' as entityType
        FROM customers c
        WHERE c.companyName LIKE ? OR c.contactPerson LIKE ? OR c.email LIKE ?
           OR c.phone LIKE ? OR c.gstNumber LIKE ?
        ORDER BY c.companyName LIMIT ?
      `).all(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, limit);
    }

    if (type === 'all' || type === 'vessels') {
      results.vessels = db.prepare(`
        SELECT v.*, 'vessel' as entityType
        FROM vessels v
        WHERE v.vesselName LIKE ? OR v.imoNumber LIKE ? OR v.shippingCompany LIKE ?
        ORDER BY v.vesselName LIMIT ?
      `).all(searchTerm, searchTerm, searchTerm, limit);
    }

    if (type === 'all' || type === 'products') {
      results.products = db.prepare(`
        SELECT p.*, 'product' as entityType
        FROM products p
        WHERE p.code LIKE ? OR p.name LIKE ? OR p.description LIKE ?
           OR p.hsnCode LIKE ? OR p.preferredBrand LIKE ?
        ORDER BY p.name LIMIT ?
      `).all(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, limit);
    }

    if (type === 'all' || type === 'items') {
      results.quotationItems = db.prepare(`
        SELECT qi.id, qi.productName, qi.description, qi.productCode, qi.quantity, qi.rate,
               qi.unit, q.quotationNumber, q.date,
               'quotationItem' as entityType
        FROM quotation_items qi
        JOIN quotations q ON qi.quotationId = q.id
        WHERE qi.productName LIKE ? OR qi.description LIKE ? OR qi.productCode LIKE ?
        ORDER BY q.id DESC LIMIT ?
      `).all(searchTerm, searchTerm, searchTerm, limit);

      results.invoiceItems = db.prepare(`
        SELECT ii.id, ii.productName, ii.description, ii.productCode, ii.quantity, ii.rate,
               ii.unit, i.invoiceNumber, i.date,
               'invoiceItem' as entityType
        FROM invoice_items ii
        JOIN invoices i ON ii.invoiceId = i.id
        WHERE ii.productName LIKE ? OR ii.description LIKE ? OR ii.productCode LIKE ?
        ORDER BY i.id DESC LIMIT ?
      `).all(searchTerm, searchTerm, searchTerm, limit);
    }

    // Count total
    let total = 0;
    for (const key of Object.keys(results)) {
      total += Array.isArray(results[key]) ? results[key].length : 0;
    }

    return successResponse({ results, total });
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}
