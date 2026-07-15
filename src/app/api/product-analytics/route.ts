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

    if (!productId) return errorResponse('Product ID is required');

    // Times quoted and average selling price
    const quoteStats = db.prepare(`
      SELECT 
        COUNT(*) as timesQuoted,
        AVG(qi.rate) as avgRate,
        MIN(qi.rate) as lowestRate,
        MAX(qi.rate) as highestRate,
        (SELECT qi2.rate FROM quotation_items qi2 
         JOIN quotations q2 ON qi2.quotationId = q2.id 
         WHERE qi2.productId = ? ORDER BY q2.id DESC LIMIT 1) as mostRecentRate
      FROM quotation_items qi
      JOIN quotations q ON qi.quotationId = q.id
      WHERE qi.productId = ?
    `).get(productId, productId) as any;

    // Times sold (from invoices)
    const soldStats = db.prepare(`
      SELECT COUNT(*) as timesSold
      FROM invoice_items ii
      JOIN invoices i ON ii.invoiceId = i.id
      WHERE ii.productId = ? AND i.status = 'final'
    `).get(productId) as any;

    // Most frequent customer
    const topCustomer = db.prepare(`
      SELECT c.companyName, COUNT(*) as count
      FROM quotation_items qi
      JOIN quotations q ON qi.quotationId = q.id
      JOIN customers c ON q.customerId = c.id
      WHERE qi.productId = ?
      GROUP BY c.id
      ORDER BY count DESC LIMIT 1
    `).get(productId) as any;

    // Most frequent vessel
    const topVessel = db.prepare(`
      SELECT v.vesselName, COUNT(*) as count
      FROM quotation_items qi
      JOIN quotations q ON qi.quotationId = q.id
      JOIN vessels v ON q.vesselId = v.id
      WHERE qi.productId = ?
      GROUP BY v.id
      ORDER BY count DESC LIMIT 1
    `).get(productId) as any;

    return successResponse({
      timesQuoted: quoteStats?.timesQuoted || 0,
      timesSold: soldStats?.timesSold || 0,
      averageSellingPrice: quoteStats?.avgRate || 0,
      lowestPrice: quoteStats?.lowestRate || 0,
      highestPrice: quoteStats?.highestRate || 0,
      mostRecentPrice: quoteStats?.mostRecentRate || 0,
      mostFrequentCustomer: topCustomer?.companyName || 'N/A',
      mostFrequentVessel: topVessel?.vesselName || 'N/A',
    });
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}
