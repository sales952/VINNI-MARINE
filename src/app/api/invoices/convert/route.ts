import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { successResponse, errorResponse } from '@/lib/api-response';
import { getNextNumber } from '@/lib/server-utils';

export async function POST(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const { quotationId } = await req.json();

    if (!quotationId) return errorResponse('Quotation ID is required');

    const quotation = db.prepare(`
      SELECT q.*, c.companyName as customerName
      FROM quotations q
      LEFT JOIN customers c ON q.customerId = c.id
      WHERE q.id = ?
    `).get(quotationId) as any;

    if (!quotation) return errorResponse('Quotation not found', 404);

    const items = db.prepare('SELECT * FROM quotation_items WHERE quotationId = ? ORDER BY id').all(quotationId) as any[];

    const settings = db.prepare('SELECT key, value FROM settings').all() as any[];
    const settingsMap: Record<string, string> = {};
    for (const s of settings) settingsMap[s.key] = s.value;

    const numberFormat = settingsMap.invoiceNumberFormat || 'INV-{YYYY}-{MM}-{NNNN}';
    const invoiceNumber = getNextNumber(numberFormat, 'invoices', 'invoiceNumber');

    const additionalChargesList = db.prepare('SELECT * FROM quotation_additional_charges WHERE quotationId = ? ORDER BY id').all(quotationId) as any[];
    const additionalChargesTotal = additionalChargesList.reduce((sum: number, c: any) => sum + c.amount + c.taxAmount, 0);

    const result = db.prepare(`
      INSERT INTO invoices (invoiceNumber, quotationId, customerId, vesselId, date, currency, remarks, subtotal, discountTotal, additionalChargesTotal, taxTotal, grandTotal, profitTotal, marginPercent, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      invoiceNumber,
      quotationId,
      quotation.customerId,
      quotation.vesselId,
      quotation.date,
      quotation.currency,
      quotation.remarks,
      quotation.subtotal,
      quotation.discountTotal,
      additionalChargesTotal,
      quotation.taxTotal,
      quotation.grandTotal,
      quotation.profitTotal || 0,
      quotation.marginPercent || 0,
      'draft'
    );

    const invoiceId = result.lastInsertRowid;

    const insertItem = db.prepare(`
      INSERT INTO invoice_items (invoiceId, productId, productCode, productName, description, unit, hsnCode, quantity, rate, discount, gstRate, amount, taxAmount, total, purchaseCost, profit, marginPercent)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of items) {
      insertItem.run(
        invoiceId, item.productId, item.productCode, item.productName,
        item.description, item.unit, item.hsnCode,
        item.quantity, item.rate, item.discount,
        item.gstRate, item.amount, item.taxAmount, item.total,
        item.purchaseCost || 0, item.profit || 0, item.marginPercent || 0
      );
    }

    // Copy additional charges to invoice
    if (additionalChargesList.length > 0) {
      const insertCharge = db.prepare(`
        INSERT INTO invoice_additional_charges (invoiceId, description, amount, currency, gstRate, taxAmount, remarks)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      for (const charge of additionalChargesList) {
        insertCharge.run(
          invoiceId, charge.description, charge.amount,
          charge.currency, charge.gstRate, charge.taxAmount, charge.remarks
        );
      }
    }

    // Update quotation status
    db.prepare("UPDATE quotations SET status = 'converted', updatedAt=datetime('now') WHERE id = ?").run(quotationId);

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
