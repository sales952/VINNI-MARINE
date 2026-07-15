import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { successResponse, errorResponse } from '@/lib/api-response';

function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
}

function tokenize(name: string): string[] {
  return normalizeName(name).split(/\s+/).filter(t => t.length > 0);
}

function similarity(a: string, b: string): number {
  const tokensA = tokenize(a);
  const tokensB = tokenize(b);
  if (tokensA.length === 0 || tokensB.length === 0) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersection = 0;
  setA.forEach(token => {
    if (setB.has(token)) intersection++;
  });
  const unionTokens: string[] = [];
  const allTokens = new Set([...tokensA, ...tokensB]);
  allTokens.forEach(t => unionTokens.push(t));
  return intersection / unionTokens.length;
}

export async function POST(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const { productName, itemCode } = await req.json();

    if (!productName && !itemCode) {
      return errorResponse('Product name or item code is required');
    }

    const searchTerm = productName || itemCode || '';
    const likeTerm = `%${searchTerm}%`;
    const results: any[] = [];
    const seenProductIds = new Set<number>();

    // ── STEP 1: Search Product Master ──
    const allProducts = db.prepare(`
      SELECT * FROM products 
      WHERE name LIKE ? OR code LIKE ? OR description LIKE ?
      ORDER BY name LIMIT 20
    `).all(likeTerm, likeTerm, likeTerm) as any[];

    // Exact match from master
    if (itemCode) {
      allProducts.filter(p => p.code.toLowerCase() === itemCode.toLowerCase())
        .forEach(p => {
          if (!seenProductIds.has(p.id)) {
            seenProductIds.add(p.id);
            results.push({ ...p, matchType: 'exact', score: 100, source: 'product_master' });
          }
        });
    }

    if (productName) {
      const normalizedInput = normalizeName(productName);

      // Direct substring match from master
      allProducts.filter(p =>
        !seenProductIds.has(p.id) &&
        (normalizeName(p.name).includes(normalizedInput) ||
         normalizedInput.includes(normalizeName(p.name)))
      ).forEach(p => {
        seenProductIds.add(p.id);
        results.push({ ...p, matchType: 'substring', score: 90, source: 'product_master' });
      });

      // Token-based similarity matching from master
      const inputTokens = tokenize(productName);
      allProducts
        .filter(p => !seenProductIds.has(p.id))
        .map(p => ({ ...p, matchType: 'fuzzy' as const, source: 'product_master' as const, score: Math.round(similarity(productName, p.name) * 100) }))
        .filter(p => p.score >= 40)
        .sort((a, b) => b.score - a.score)
        .slice(0, 5)
        .forEach(p => {
          if (!seenProductIds.has(p.id)) {
            seenProductIds.add(p.id);
            results.push(p);
          }
        });
    }

    // ── STEP 2: Search Quotation History for products NOT in master ──
    const quotationHistoryProducts = db.prepare(`
      SELECT DISTINCT
        qi.productId,
        qi.productCode as code,
        qi.productName as name,
        qi.description,
        qi.unit,
        qi.hsnCode,
        qi.gstRate,
        0 as purchaseCost,
        '' as preferredBrand,
        '' as remarks,
        COUNT(*) as timesQuoted,
        MAX(qi.rate) as maxRate,
        (SELECT qi2.rate FROM quotation_items qi2 
         JOIN quotations q2 ON qi2.quotationId = q2.id 
         WHERE qi2.productId = qi.productId 
         ORDER BY q2.date DESC LIMIT 1) as lastRate,
        MIN(q.date) as firstQuotedDate,
        MAX(q.date) as lastQuotedDate
      FROM quotation_items qi
      JOIN quotations q ON qi.quotationId = q.id
      WHERE (qi.productName LIKE ? OR qi.productCode LIKE ? OR qi.description LIKE ?)
        AND (qi.productId IS NULL OR qi.productId NOT IN (SELECT id FROM products))
      GROUP BY qi.productId, qi.productCode, qi.productName
      ORDER BY COUNT(*) DESC, MAX(q.date) DESC
      LIMIT 10
    `).all(likeTerm, likeTerm, likeTerm) as any[];

    // Also search for products with productId=NULL (manually entered items)
    const manualEntryProducts = db.prepare(`
      SELECT DISTINCT
        NULL as productId,
        qi.productCode as code,
        qi.productName as name,
        qi.description,
        qi.unit,
        qi.hsnCode,
        qi.gstRate,
        0 as purchaseCost,
        '' as preferredBrand,
        '' as remarks,
        COUNT(*) as timesQuoted,
        MAX(qi.rate) as maxRate,
        (SELECT qi2.rate FROM quotation_items qi2 
         JOIN quotations q2 ON qi2.quotationId = q2.id 
         WHERE qi2.productName = qi.productName AND qi2.productCode = qi.productCode
         ORDER BY q2.date DESC LIMIT 1) as lastRate,
        MIN(q.date) as firstQuotedDate,
        MAX(q.date) as lastQuotedDate
      FROM quotation_items qi
      JOIN quotations q ON qi.quotationId = q.id
      WHERE (qi.productName LIKE ? OR qi.productCode LIKE ? OR qi.description LIKE ?)
        AND qi.productId IS NULL
      GROUP BY qi.productCode, qi.productName
      ORDER BY COUNT(*) DESC, MAX(q.date) DESC
      LIMIT 10
    `).all(likeTerm, likeTerm, likeTerm) as any[];

    // Merge quotation history results
    [...quotationHistoryProducts, ...manualEntryProducts].forEach((item: any) => {
      // Skip if already seen from product master
      if (item.productId && seenProductIds.has(item.productId)) return;
      if (item.productId) seenProductIds.add(item.productId);

      results.push({
        id: item.productId || 0,
        code: item.code || '',
        name: item.name || item.description || '',
        description: item.description || '',
        unit: item.unit || 'Nos',
        hsnCode: item.hsnCode || '',
        gstRate: item.gstRate || 18,
        purchaseCost: 0,
        preferredBrand: '',
        remarks: '',
        matchType: 'history',
        score: 75,
        source: 'quotation_history',
        timesQuoted: item.timesQuoted,
        lastRate: item.lastRate,
        lastQuotedDate: item.lastQuotedDate,
      });
    });

    // ── STEP 3: Word-level partial matching from master (fallback) ──
    if (productName && results.length < 5) {
      const inputTokens = tokenize(productName);
      const partialMatches = allProducts
        .filter(p => !seenProductIds.has(p.id))
        .filter(p => {
          const pTokens = tokenize(p.name);
          return inputTokens.some(it => pTokens.some(pt => pt.includes(it) || it.includes(pt)));
        })
        .map(p => ({ ...p, matchType: 'partial', score: 30, source: 'product_master' }))
        .slice(0, 5);
      partialMatches.forEach(p => {
        if (!seenProductIds.has(p.id)) {
          seenProductIds.add(p.id);
          results.push(p);
        }
      });
    }

    return successResponse(results.slice(0, 15));
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}
