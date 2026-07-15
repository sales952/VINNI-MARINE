import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type') || 'quotations';
    const search = searchParams.get('search') || '';
    const fromDate = searchParams.get('fromDate') || '';
    const toDate = searchParams.get('toDate') || '';
    const limit = parseInt(searchParams.get('limit') || '500');

    let data: any[] = [];

    switch (type) {
      case 'quotations': {
        let query = `
          SELECT q.*, c.companyName as customerName, v.vesselName 
          FROM quotations q
          LEFT JOIN customers c ON q.customerId = c.id
          LEFT JOIN vessels v ON q.vesselId = v.id
          WHERE 1=1
        `;
        const params: any[] = [];
        if (search) {
          query += ' AND (q.quotationNumber LIKE ? OR c.companyName LIKE ? OR v.vesselName LIKE ?)';
          params.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }
        if (fromDate) { query += ' AND q.date >= ?'; params.push(fromDate); }
        if (toDate) { query += ' AND q.date <= ?'; params.push(toDate); }
        query += ' ORDER BY q.id DESC LIMIT ?';
        params.push(limit);
        data = db.prepare(query).all(...params) as any[];
        break;
      }

      case 'invoices': {
        let query = `
          SELECT i.*, c.companyName as customerName, v.vesselName 
          FROM invoices i
          LEFT JOIN customers c ON i.customerId = c.id
          LEFT JOIN vessels v ON i.vesselId = v.id
          WHERE 1=1
        `;
        const params: any[] = [];
        if (search) {
          query += ' AND (i.invoiceNumber LIKE ? OR c.companyName LIKE ? OR v.vesselName LIKE ?)';
          params.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }
        if (fromDate) { query += ' AND i.date >= ?'; params.push(fromDate); }
        if (toDate) { query += ' AND i.date <= ?'; params.push(toDate); }
        query += ' ORDER BY i.id DESC LIMIT ?';
        params.push(limit);
        data = db.prepare(query).all(...params) as any[];
        break;
      }

      case 'customers': {
        let query = 'SELECT * FROM customers WHERE 1=1';
        const params: any[] = [];
        if (search) {
          query += ' AND (companyName LIKE ? OR contactPerson LIKE ? OR email LIKE ? OR phone LIKE ?)';
          params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
        }
        query += ' ORDER BY companyName LIMIT ?';
        params.push(limit);
        data = db.prepare(query).all(...params) as any[];
        break;
      }

      case 'products': {
        let query = 'SELECT * FROM products WHERE 1=1';
        const params: any[] = [];
        if (search) {
          query += ' AND (code LIKE ? OR name LIKE ? OR description LIKE ? OR hsnCode LIKE ?)';
          params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
        }
        query += ' ORDER BY name LIMIT ?';
        params.push(limit);
        data = db.prepare(query).all(...params) as any[];
        break;
      }

      case 'sales': {
        // Sales summary from invoices
        let query = `
          SELECT 
            i.invoiceNumber,
            i.date,
            c.companyName as customerName,
            v.vesselName,
            i.subtotal,
            i.discountTotal,
            i.taxTotal,
            i.grandTotal,
            i.status
          FROM invoices i
          LEFT JOIN customers c ON i.customerId = c.id
          LEFT JOIN vessels v ON i.vesselId = v.id
          WHERE i.status = 'final'
        `;
        const params: any[] = [];
        if (fromDate) { query += ' AND i.date >= ?'; params.push(fromDate); }
        if (toDate) { query += ' AND i.date <= ?'; params.push(toDate); }
        query += ' ORDER BY i.id DESC LIMIT ?';
        params.push(limit);
        data = db.prepare(query).all(...params) as any[];

        // Add totals
        const totals = db.prepare(`
          SELECT 
            COALESCE(SUM(subtotal), 0) as totalSubtotal,
            COALESCE(SUM(discountTotal), 0) as totalDiscount,
            COALESCE(SUM(taxTotal), 0) as totalTax,
            COALESCE(SUM(grandTotal), 0) as totalGrand
          FROM invoices WHERE status = 'final'
          ${fromDate ? 'AND date >= ?' : ''} ${toDate ? 'AND date <= ?' : ''}
        `).get(...params) as any;

        return successResponse({ data, totals });
      }

      default:
        return errorResponse('Invalid report type');
    }

    return successResponse(data);
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}
