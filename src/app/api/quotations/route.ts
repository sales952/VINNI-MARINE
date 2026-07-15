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
      const quotation = db.prepare(`
        SELECT q.*, c.companyName as customerName, v.vesselName 
        FROM quotations q
        LEFT JOIN customers c ON q.customerId = c.id
        LEFT JOIN vessels v ON q.vesselId = v.id
        WHERE q.id = ?
      `).get(id) as any;

      if (!quotation) return errorResponse('Quotation not found', 404);

      const items = db.prepare('SELECT * FROM quotation_items WHERE quotationId = ? ORDER BY id').all(id);
      quotation.items = items;
      
      // Get additional charges
      quotation.additionalCharges = db.prepare('SELECT * FROM quotation_additional_charges WHERE quotationId = ? ORDER BY id').all(id);
      
      // Get revision history
      const origId = quotation.originalQuotationId || quotation.id;
      quotation.revisions = db.prepare('SELECT * FROM quotation_revisions WHERE originalQuotationId = ? ORDER BY revisionNumber DESC').all(origId);

      return successResponse(quotation);
    }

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
    if (status) {
      query += ' AND q.status = ?';
      params.push(status);
    }
    if (fromDate) {
      query += ' AND q.date >= ?';
      params.push(fromDate);
    }
    if (toDate) {
      query += ' AND q.date <= ?';
      params.push(toDate);
    }
    if (customerId) {
      query += ' AND q.customerId = ?';
      params.push(customerId);
    }

    query += ' ORDER BY q.id DESC LIMIT 100';
    const quotations = db.prepare(query).all(...params);
    return successResponse(quotations);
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

    const numberFormat = settingsMap.quotationNumberFormat || 'QTN-{YYYY}-{MM}-{NNNN}';
    const quotationNumber = getNextNumber(numberFormat, 'quotations', 'quotationNumber');

    const result = db.prepare(`
      INSERT INTO quotations (quotationNumber, customerId, vesselId, date, currency, exchangeRate, baseCurrency, remarks, termsAndConditions, subtotal, discountTotal, overallDiscountType, overallDiscountValue, additionalChargesTotal, taxTotal, grandTotal, profitTotal, marginPercent, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      quotationNumber,
      body.customerId || null,
      body.vesselId || null,
      body.date || new Date().toISOString().split('T')[0],
      body.currency || settingsMap.currency || 'INR',
      body.exchangeRate || 1,
      body.baseCurrency || 'INR',
      body.remarks || '',
      body.termsAndConditions || '',
      body.subtotal || 0,
      body.discountTotal || 0,
      body.overallDiscountType || '',
      body.overallDiscountValue || 0,
      body.additionalChargesTotal || 0,
      body.taxTotal || 0,
      body.grandTotal || 0,
      body.profitTotal || 0,
      body.marginPercent || 0,
      body.status || 'draft'
    );

    const quotationId = result.lastInsertRowid;

    if (body.items && Array.isArray(body.items)) {
      const insertItem = db.prepare(`
        INSERT INTO quotation_items (quotationId, productId, productCode, productName, description, descriptionAr, descriptionZh, descriptionZhTw, descriptionRu, unit, hsnCode, quantity, rate, rateInBaseCurrency, discount, discountType, gstRate, amount, taxAmount, total, purchaseCost, profit, marginPercent)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const item of body.items) {
        insertItem.run(
          quotationId,
          item.productId || null,
          item.productCode || '',
          item.productName || '',
          item.description || '',
          item.descriptionAr || '',
          item.descriptionZh || '',
          item.descriptionZhTw || '',
          item.descriptionRu || '',
          item.unit || 'Nos',
          item.hsnCode || '',
          item.quantity || 1,
          item.rate || 0,
          item.rateInBaseCurrency || 0,
          item.discount || 0,
          item.discountType || 'percent',
          item.gstRate || 18,
          item.amount || 0,
          item.taxAmount || 0,
          item.total || 0,
          item.purchaseCost || 0,
          item.profit || 0,
          item.marginPercent || 0
        );
      }
    }

    // Insert additional charges
    if (body.additionalCharges && Array.isArray(body.additionalCharges)) {
      const insertCharge = db.prepare(`
        INSERT INTO quotation_additional_charges (quotationId, description, amount, currency, gstRate, taxAmount, remarks)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);

      for (const charge of body.additionalCharges) {
        insertCharge.run(
          quotationId,
          charge.description || '',
          charge.amount || 0,
          charge.currency || 'INR',
          charge.gstRate || 18,
          charge.taxAmount || 0,
          charge.remarks || ''
        );
      }
    }

    const quotation = db.prepare(`
      SELECT q.*, c.companyName as customerName, v.vesselName 
      FROM quotations q
      LEFT JOIN customers c ON q.customerId = c.id
      LEFT JOIN vessels v ON q.vesselId = v.id
      WHERE q.id = ?
    `).get(quotationId) as any;

    quotation.items = db.prepare('SELECT * FROM quotation_items WHERE quotationId = ? ORDER BY id').all(quotationId);
    quotation.additionalCharges = db.prepare('SELECT * FROM quotation_additional_charges WHERE quotationId = ? ORDER BY id').all(quotationId);
    return successResponse(quotation, 201);
  } catch (error: any) {
    return errorResponse(error.message);
  }
}

export async function PUT(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const body = await req.json();
    const { id, customerId, vesselId, date, currency, exchangeRate, baseCurrency, remarks, termsAndConditions, subtotal, discountTotal, overallDiscountType, overallDiscountValue, additionalChargesTotal, taxTotal, grandTotal, profitTotal, marginPercent, status, items, additionalCharges, createRevision, revisionComment } = body;

    if (!id) return errorResponse('Quotation ID is required');

    // If creating a revision, save current data first
    if (createRevision) {
      const currentQuotation = db.prepare('SELECT * FROM quotations WHERE id = ?').get(id) as any;
      if (currentQuotation) {
        const currentItems = db.prepare('SELECT * FROM quotation_items WHERE quotationId = ? ORDER BY id').all(id);
        const currentCharges = db.prepare('SELECT * FROM quotation_additional_charges WHERE quotationId = ? ORDER BY id').all(id);
        
        const maxRev = db.prepare('SELECT COALESCE(MAX(revisionNumber), 0) as maxRev FROM quotation_revisions WHERE originalQuotationId = ?').get(currentQuotation.originalQuotationId || id) as any;
        const revNum = (maxRev?.maxRev || currentQuotation.revisionNumber || 0) + 1;

        // Update current quotation with new revision number
        db.prepare(`
          UPDATE quotations SET revisionNumber=?, updatedAt=datetime('now') WHERE id=?
        `).run(revNum, id);

        db.prepare(`
          INSERT INTO quotation_revisions (originalQuotationId, revisionNumber, data, createdBy)
          VALUES (?, ?, ?, ?)
        `).run(
          currentQuotation.originalQuotationId || id,
          revNum,
          JSON.stringify({
            quotation: currentQuotation,
            items: currentItems,
            additionalCharges: currentCharges,
            comment: revisionComment || '',
          }),
          'user'
        );
      }
    }

    db.prepare(`
      UPDATE quotations SET customerId=?, vesselId=?, date=?, currency=?, exchangeRate=?, baseCurrency=?, remarks=?, termsAndConditions=?, subtotal=?, discountTotal=?, overallDiscountType=?, overallDiscountValue=?, additionalChargesTotal=?, taxTotal=?, grandTotal=?, profitTotal=?, marginPercent=?, status=?, updatedAt=datetime('now')
      WHERE id=?
    `).run(
      customerId || null, vesselId || null, date, currency,
      exchangeRate || 1, baseCurrency || 'INR', remarks,
      termsAndConditions || '',
      subtotal || 0, discountTotal || 0,
      overallDiscountType || '', overallDiscountValue || 0,
      additionalChargesTotal || 0, taxTotal || 0, grandTotal || 0,
      profitTotal || 0, marginPercent || 0,
      status || 'draft', id
    );

    if (items && Array.isArray(items)) {
      db.prepare('DELETE FROM quotation_items WHERE quotationId = ?').run(id);
      const insertItem = db.prepare(`
        INSERT INTO quotation_items (quotationId, productId, productCode, productName, description, descriptionAr, descriptionZh, descriptionZhTw, descriptionRu, unit, hsnCode, quantity, rate, rateInBaseCurrency, discount, discountType, gstRate, amount, taxAmount, total, purchaseCost, profit, marginPercent)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const item of items) {
        insertItem.run(
          id, item.productId || null, item.productCode || '', item.productName || '',
          item.description || '', item.descriptionAr || '', item.descriptionZh || '',
          item.descriptionZhTw || '', item.descriptionRu || '',
          item.unit || 'Nos', item.hsnCode || '',
          item.quantity || 1, item.rate || 0, item.rateInBaseCurrency || 0,
          item.discount || 0, item.discountType || 'percent',
          item.gstRate || 18, item.amount || 0, item.taxAmount || 0, item.total || 0,
          item.purchaseCost || 0, item.profit || 0, item.marginPercent || 0
        );
      }
    }

    if (additionalCharges && Array.isArray(additionalCharges)) {
      db.prepare('DELETE FROM quotation_additional_charges WHERE quotationId = ?').run(id);
      const insertCharge = db.prepare(`
        INSERT INTO quotation_additional_charges (quotationId, description, amount, currency, gstRate, taxAmount, remarks)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);

      for (const charge of additionalCharges) {
        insertCharge.run(
          id, charge.description || '', charge.amount || 0,
          charge.currency || 'INR', charge.gstRate || 18,
          charge.taxAmount || 0, charge.remarks || ''
        );
      }
    }

    const quotation = db.prepare(`
      SELECT q.*, c.companyName as customerName, v.vesselName 
      FROM quotations q
      LEFT JOIN customers c ON q.customerId = c.id
      LEFT JOIN vessels v ON q.vesselId = v.id
      WHERE q.id = ?
    `).get(id) as any;

    quotation.items = db.prepare('SELECT * FROM quotation_items WHERE quotationId = ? ORDER BY id').all(id);
    quotation.additionalCharges = db.prepare('SELECT * FROM quotation_additional_charges WHERE quotationId = ? ORDER BY id').all(id);
    return successResponse(quotation);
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
    const permanent = searchParams.get('permanent') === 'true';
    if (!id) return errorResponse('Quotation ID is required');

    if (permanent) {
      // For permanent delete, we need admin verification from the body
      // The actual permanent delete with verification is done through the /api/permanent-delete endpoint
      return errorResponse('Use /api/permanent-delete for permanent deletion');
    }

    db.prepare('DELETE FROM quotations WHERE id = ?').run(id);
    return successResponse({ message: 'Quotation deleted' });
  } catch (error: any) {
    return errorResponse(error.message);
  }
}
