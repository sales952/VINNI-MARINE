import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const { searchParams } = new URL(req.url);
    const productId = searchParams.get('productId');
    const productName = searchParams.get('productName');
    const productCode = searchParams.get('productCode');
    const vesselId = searchParams.get('vesselId');
    const customerId = searchParams.get('customerId');
    const fromDate = searchParams.get('fromDate');
    const toDate = searchParams.get('toDate');
    const currency = searchParams.get('currency');
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = parseInt(searchParams.get('offset') || '0');

    if (!productId && !productName && !productCode) {
      return errorResponse('Product ID, name, or code is required');
    }

    // Build query conditions
    const conditions: string[] = [];
    const params: any[] = [];

    if (productId) {
      conditions.push('(qi.productId = ?)');
      params.push(productId);
    } else {
      // Search by name or code across quotation_items
      if (productName) {
        conditions.push('(qi.productName LIKE ? OR qi.description LIKE ?)');
        params.push(`%${productName}%`, `%${productName}%`);
      }
      if (productCode) {
        conditions.push('(qi.productCode LIKE ?)');
        params.push(`%${productCode}%`);
      }
    }

    if (vesselId) {
      conditions.push('q.vesselId = ?');
      params.push(vesselId);
    }
    if (customerId) {
      conditions.push('q.customerId = ?');
      params.push(customerId);
    }
    if (fromDate) {
      conditions.push('q.date >= ?');
      params.push(fromDate);
    }
    if (toDate) {
      conditions.push('q.date <= ?');
      params.push(toDate);
    }
    if (currency) {
      conditions.push('q.currency = ?');
      params.push(currency);
    }

    const whereClause = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';

    // Get full quotation history
    const history = db.prepare(`
      SELECT 
        qi.id as itemId,
        qi.productId,
        qi.productCode,
        qi.productName,
        qi.description,
        qi.unit,
        qi.quantity,
        qi.rate,
        qi.discount,
        qi.gstRate,
        qi.amount,
        qi.taxAmount,
        qi.total,
        q.id as quotationId,
        q.quotationNumber,
        q.date,
        q.currency,
        q.status as quotationStatus,
        c.id as customerId,
        c.companyName as customerName,
        v.id as vesselId,
        v.vesselName
      FROM quotation_items qi
      JOIN quotations q ON qi.quotationId = q.id
      LEFT JOIN customers c ON q.customerId = c.id
      LEFT JOIN vessels v ON q.vesselId = v.id
      ${whereClause}
      ORDER BY q.date DESC, q.id DESC
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset) as any[];

    // Get total count
    const countResult = db.prepare(`
      SELECT COUNT(*) as total
      FROM quotation_items qi
      JOIN quotations q ON qi.quotationId = q.id
      ${whereClause}
    `).get(...params) as any;

    // Get same vessel history (if vesselId provided)
    let sameVesselHistory: any[] = [];
    if (vesselId || history.length > 0) {
      const vesselIdVal = vesselId || history[0]?.vesselId;
      if (vesselIdVal) {
        sameVesselHistory = db.prepare(`
          SELECT 
            qi.quantity, qi.rate, qi.unit, qi.description,
            q.quotationNumber, q.date, q.currency, q.remarks,
            qi.discount, qi.total
          FROM quotation_items qi
          JOIN quotations q ON qi.quotationId = q.id
          WHERE qi.productId = ? AND q.vesselId = ?
          ORDER BY q.date DESC
          LIMIT 20
        `).all(productId || history[0]?.productId, vesselIdVal) as any[];
      }
    }

    // Get other vessel history
    let otherVesselHistory: any[] = [];
    if (vesselId) {
      otherVesselHistory = db.prepare(`
        SELECT 
          qi.quantity, qi.rate, qi.unit, qi.description,
          q.quotationNumber, q.date, q.currency,
          v.vesselName,
          qi.discount, qi.total
        FROM quotation_items qi
        JOIN quotations q ON qi.quotationId = q.id
        LEFT JOIN vessels v ON q.vesselId = v.id
        WHERE qi.productId = ? AND (q.vesselId IS NULL OR q.vesselId != ?)
        ORDER BY q.date DESC
        LIMIT 20
      `).all(productId, vesselId) as any[];
    } else if (history.length > 0 && history[0].vesselId) {
      otherVesselHistory = db.prepare(`
        SELECT 
          qi.quantity, qi.rate, qi.unit, qi.description,
          q.quotationNumber, q.date, q.currency,
          v.vesselName,
          qi.discount, qi.total
        FROM quotation_items qi
        JOIN quotations q ON qi.quotationId = q.id
        LEFT JOIN vessels v ON q.vesselId = v.id
        WHERE qi.productId = ? AND (q.vesselId IS NULL OR q.vesselId != ?)
        ORDER BY q.date DESC
        LIMIT 20
      `).all(productId, history[0].vesselId) as any[];
    }

    // Get last supplied price from invoices
    // Get invoice history
    let invoiceHistory: any[] = [];
    if (productId || (productName && productCode)) {
      const invConditions: string[] = [];
      const invParams: any[] = [];

      if (productId) {
        invConditions.push('ii.productId = ?');
        invParams.push(productId);
      } else {
        if (productName) {
          invConditions.push('(ii.productName LIKE ? OR ii.description LIKE ?)');
          invParams.push(`%${productName}%`, `%${productName}%`);
        }
        if (productCode) {
          invConditions.push('(ii.productCode LIKE ?)');
          invParams.push(`%${productCode}%`);
        }
      }

      invConditions.push('i.status = ?');
      invParams.push('final');

      if (customerId) {
        invConditions.push('i.customerId = ?');
        invParams.push(customerId);
      }
      if (vesselId) {
        invConditions.push('i.vesselId = ?');
        invParams.push(vesselId);
      }
      if (fromDate) {
        invConditions.push('i.date >= ?');
        invParams.push(fromDate);
      }
      if (toDate) {
        invConditions.push('i.date <= ?');
        invParams.push(toDate);
      }
      if (currency) {
        invConditions.push('i.currency = ?');
        invParams.push(currency);
      }

      const invWhere = invConditions.length > 0 ? 'WHERE ' + invConditions.join(' AND ') : '';

      invoiceHistory = db.prepare(`
        SELECT 
          ii.id as itemId,
          ii.productId,
          ii.productCode,
          ii.productName,
          ii.description,
          ii.unit,
          ii.hsnCode,
          ii.quantity,
          ii.rate,
          ii.discount,
          ii.gstRate,
          ii.amount,
          ii.taxAmount,
          ii.total,
          i.id as invoiceId,
          i.invoiceNumber,
          i.date,
          i.currency,
          i.status as invoiceStatus,
          c.id as customerId,
          c.companyName as customerName,
          v.id as vesselId,
          v.vesselName
        FROM invoice_items ii
        JOIN invoices i ON ii.invoiceId = i.id
        LEFT JOIN customers c ON i.customerId = c.id
        LEFT JOIN vessels v ON i.vesselId = v.id
        ${invWhere}
        ORDER BY i.date DESC, i.id DESC
        LIMIT ? OFFSET ?
      `).all(...invParams, limit, offset) as any[];
    }

    // Get times supplied (from invoices)
    const queryProductId = productId || (history.length > 0 ? history[0]?.productId : null) || (invoiceHistory.length > 0 ? invoiceHistory[0]?.productId : null);
    const timesSupplied = queryProductId ? (db.prepare(`
      SELECT COUNT(*) as count
      FROM invoice_items ii
      JOIN invoices i ON ii.invoiceId = i.id
      WHERE ii.productId = ? AND i.status = 'final'
    `).get(queryProductId) as any)?.count || 0 : 0;

    // Get last supplied price from invoices
    let lastSuppliedPrice: any = null;
    if (queryProductId) {
      lastSuppliedPrice = db.prepare(`
        SELECT 
          ii.rate, ii.quantity, ii.total,
          i.invoiceNumber, i.date, i.currency,
          c.companyName as customerName
        FROM invoice_items ii
        JOIN invoices i ON ii.invoiceId = i.id
        LEFT JOIN customers c ON i.customerId = c.id
        WHERE ii.productId = ? AND i.status = 'final'
        ORDER BY i.date DESC, i.id DESC
        LIMIT 1
      `).get(queryProductId) as any;
    }

    // Build combined history (quotation + invoice items sorted by date desc)
    const combinedHistory = [
      ...history.map((h: any) => ({ ...h, documentType: 'quotation' as const, documentId: h.quotationId, documentNumber: h.quotationNumber })),
      ...invoiceHistory.map((h: any) => ({ ...h, documentType: 'invoice' as const, documentId: h.invoiceId, documentNumber: h.invoiceNumber })),
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const invoicesOnly = searchParams.get('invoicesOnly') === 'true';

    // Calculate comprehensive price statistics (after all data is ready)
    const allPrices = [
      ...history.filter((h: any) => h.rate > 0),
      ...invoiceHistory.filter((h: any) => h.rate > 0),
    ];
    const prices = allPrices
      .filter((h: any) => h.rate > 0)
      .map((h: any) => h.rate);

    const stats = {
      lastPrice: prices.length > 0 ? prices[0] : 0,
      lowestPrice: prices.length > 0 ? Math.min(...prices) : 0,
      highestPrice: prices.length > 0 ? Math.max(...prices) : 0,
      averagePrice: prices.length > 0 
        ? prices.reduce((a: number, b: number) => a + b, 0) / prices.length 
        : 0,
      mostRecentPrice: prices.length > 0 ? prices[0] : 0,
      timesQuoted: countResult?.total || 0,
      timesSupplied: timesSupplied,
      lastSuppliedPrice: lastSuppliedPrice?.rate || 0,
    };

    // Get per-vessel price stats
    const vesselStats = db.prepare(`
      SELECT 
        v.id as vesselId,
        v.vesselName,
        COUNT(*) as timesQuoted,
        AVG(qi.rate) as avgRate,
        MIN(qi.rate) as minRate,
        MAX(qi.rate) as maxRate,
        (SELECT qi2.rate FROM quotation_items qi2 
         JOIN quotations q2 ON qi2.quotationId = q2.id 
         WHERE qi2.productId = qi.productId AND q2.vesselId = v.id 
         ORDER BY q2.date DESC LIMIT 1) as lastRate
      FROM quotation_items qi
      JOIN quotations q ON qi.quotationId = q.id
      JOIN vessels v ON q.vesselId = v.id
      WHERE qi.productId = ?
      GROUP BY v.id
      ORDER BY COUNT(*) DESC
      LIMIT 10
    `).all(productId || history[0]?.productId) as any[];

    // Get per-customer price stats
    const customerStats = db.prepare(`
      SELECT 
        c.id as customerId,
        c.companyName,
        COUNT(*) as timesQuoted,
        AVG(qi.rate) as avgRate,
        MIN(qi.rate) as minRate,
        MAX(qi.rate) as maxRate
      FROM quotation_items qi
      JOIN quotations q ON qi.quotationId = q.id
      JOIN customers c ON q.customerId = c.id
      WHERE qi.productId = ?
      GROUP BY c.id
      ORDER BY COUNT(*) DESC
      LIMIT 10
    `).all(productId || history[0]?.productId) as any[];

    // Search for product by name/code in quotations (for autocomplete)
    let productMatches: any[] = [];
    if (productName || productCode) {
      productMatches = db.prepare(`
        SELECT DISTINCT 
          qi.productId,
          qi.productCode,
          qi.productName,
          qi.description,
          qi.unit,
          qi.gstRate,
          qi.hsnCode,
          COUNT(*) as timesUsed,
          MAX(qi.rate) as maxRate,
          (SELECT qi2.rate FROM quotation_items qi2 
           JOIN quotations q2 ON qi2.quotationId = q2.id 
           WHERE qi2.productId = qi.productId 
           ORDER BY q2.date DESC LIMIT 1) as lastRate
        FROM quotation_items qi
        JOIN quotations q ON qi.quotationId = q.id
        WHERE qi.productName LIKE ? OR qi.productCode LIKE ? OR qi.description LIKE ?
        GROUP BY qi.productId, qi.productCode, qi.productName
        ORDER BY COUNT(*) DESC
        LIMIT 20
      `).all(
        `%${productName || productCode || ''}%`,
        `%${productName || productCode || ''}%`,
        `%${productName || productCode || ''}%`
      ) as any[];
    }

    return successResponse({
      history,
      invoiceHistory,
      combinedHistory,
      stats,
      sameVesselHistory,
      otherVesselHistory,
      lastSuppliedPrice,
      vesselStats,
      customerStats,
      productMatches,
      total: countResult?.total || 0,
      invoiceTotal: invoiceHistory.length,
    });
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}
