import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { successResponse, errorResponse } from '@/lib/api-response';
import { getNextNumber } from '@/lib/server-utils';

export async function GET(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const search = searchParams.get('search') || '';
    const status = searchParams.get('status') || '';
    const fromDate = searchParams.get('fromDate') || '';
    const toDate = searchParams.get('toDate') || '';
    const customerId = searchParams.get('customerId') || '';

    if (id) {
      const invoice = db.prepare(`
        SELECT i.*, c.companyName as customerName, v.vesselName 
        FROM invoices i
        LEFT JOIN customers c ON i.customerId = c.id
        LEFT JOIN vessels v ON i.vesselId = v.id
        WHERE i.id = ?
      `).get(id) as any;

      if (!invoice) return errorResponse('Invoice not found', 404);

      const items = db.prepare('SELECT * FROM invoice_items WHERE invoiceId = ? ORDER BY id').all(id);
      invoice.items = items;
      return successResponse(invoice);
    }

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
    if (status) {
      query += ' AND i.status = ?';
      params.push(status);
    }
    if (fromDate) {
      query += ' AND i.date >= ?';
      params.push(fromDate);
    }
    if (toDate) {
      query += ' AND i.date <= ?';
      params.push(toDate);
    }
    if (customerId) {
      query += ' AND i.customerId = ?';
      params.push(customerId);
    }

    query += ' ORDER BY i.id DESC LIMIT 100';
    const invoices = db.prepare(query).all(...params);
    return successResponse(invoices);
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}

export async function POST(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const body = await req.json();

    const settings = db.prepare('SELECT key, value FROM settings').all() as any[];
    const settingsMap: Record<string, string> = {};
    for (const s of settings) settingsMap[s.key] = s.value;

    const numberFormat = settingsMap.invoiceNumberFormat || 'INV-{YYYY}-{MM}-{NNNN}';
    const invoiceNumber = getNextNumber(numberFormat, 'invoices', 'invoiceNumber');

    const result = db.prepare(`
      INSERT INTO invoices (invoiceNumber, quotationId, customerId, vesselId, date, currency, remarks, subtotal, discountTotal, additionalChargesTotal, taxTotal, grandTotal, profitTotal, marginPercent, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      invoiceNumber,
      body.quotationId || null,
      body.customerId || null,
      body.vesselId || null,
      body.date || new Date().toISOString().split('T')[0],
      body.currency || settingsMap.currency || 'INR',
      body.remarks || '',
      body.subtotal || 0,
      body.discountTotal || 0,
      body.additionalChargesTotal || 0,
      body.taxTotal || 0,
      body.grandTotal || 0,
      body.profitTotal || 0,
      body.marginPercent || 0,
      body.status || 'draft'
    );

    const invoiceId = result.lastInsertRowid;

    if (body.items && Array.isArray(body.items)) {
      const insertItem = db.prepare(`
        INSERT INTO invoice_items (invoiceId, productId, productCode, productName, description, unit, hsnCode, quantity, rate, discount, gstRate, amount, taxAmount, total)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const item of body.items) {
        insertItem.run(
          invoiceId,
          item.productId || null,
          item.productCode || '',
          item.productName || '',
          item.description || '',
          item.unit || 'Nos',
          item.hsnCode || '',
          item.quantity || 1,
          item.rate || 0,
          item.discount || 0,
          item.gstRate || 18,
          item.amount || 0,
          item.taxAmount || 0,
          item.total || 0
        );
      }
    }

    const invoice = db.prepare(`
      SELECT i.*, c.companyName as customerName, v.vesselName 
      FROM invoices i
      LEFT JOIN customers c ON i.customerId = c.id
      LEFT JOIN vessels v ON i.vesselId = v.id
      WHERE i.id = ?
    `).get(invoiceId) as any;

    invoice.items = db.prepare('SELECT * FROM invoice_items WHERE invoiceId = ? ORDER BY id').all(invoiceId);
    return successResponse(invoice, 201);
  } catch (error: any) {
    return errorResponse(error.message);
  }
}

export async function PUT(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const body = await req.json();
    const { id, customerId, vesselId, date, currency, remarks, subtotal, discountTotal, additionalChargesTotal, taxTotal, grandTotal, profitTotal, marginPercent, status, items } = body;

    if (!id) return errorResponse('Invoice ID is required');

    db.prepare(`
      UPDATE invoices SET customerId=?, vesselId=?, date=?, currency=?, remarks=?, subtotal=?, discountTotal=?, additionalChargesTotal=?, taxTotal=?, grandTotal=?, profitTotal=?, marginPercent=?, status=?, updatedAt=datetime('now')
      WHERE id=?
    `).run(
      customerId || null, vesselId || null, date, currency, remarks,
      subtotal || 0, discountTotal || 0, additionalChargesTotal || 0,
      taxTotal || 0, grandTotal || 0, profitTotal || 0, marginPercent || 0,
      status || 'draft', id
    );

    if (items && Array.isArray(items)) {
      db.prepare('DELETE FROM invoice_items WHERE invoiceId = ?').run(id);
      const insertItem = db.prepare(`
        INSERT INTO invoice_items (invoiceId, productId, productCode, productName, description, unit, hsnCode, quantity, rate, discount, gstRate, amount, taxAmount, total)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const item of items) {
        insertItem.run(
          id, item.productId || null, item.productCode || '', item.productName || '',
          item.description || '', item.unit || 'Nos', item.hsnCode || '',
          item.quantity || 1, item.rate || 0, item.discount || 0,
          item.gstRate || 18, item.amount || 0, item.taxAmount || 0, item.total || 0
        );
      }
    }

    const invoice = db.prepare(`
      SELECT i.*, c.companyName as customerName, v.vesselName 
      FROM invoices i
      LEFT JOIN customers c ON i.customerId = c.id
      LEFT JOIN vessels v ON i.vesselId = v.id
      WHERE i.id = ?
    `).get(id) as any;

    invoice.items = db.prepare('SELECT * FROM invoice_items WHERE invoiceId = ? ORDER BY id').all(id);
    return successResponse(invoice);
  } catch (error: any) {
    return errorResponse(error.message);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) return errorResponse('Invoice ID is required');

    db.prepare('DELETE FROM invoices WHERE id = ?').run(id);
    return successResponse({ message: 'Invoice deleted' });
  } catch (error: any) {
    return errorResponse(error.message);
  }
}
