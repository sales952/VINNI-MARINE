import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { successResponse, errorResponse } from '@/lib/api-response';
import { getNextNumber } from '@/lib/server-utils';

export async function POST(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const customerId = formData.get('customerId') as string | null;
    const vesselId = formData.get('vesselId') as string | null;

    if (!file) return errorResponse('File is required');

    const fileName = file.name;
    const fileType = fileName.endsWith('.pdf') ? 'pdf' : 'excel';
    const buffer = Buffer.from(await file.arrayBuffer());

    let extractedItems: any[] = [];

    if (fileType === 'excel') {
      extractedItems = parseExcel(buffer);
    } else if (fileType === 'pdf') {
      extractedItems = await parsePdf(buffer);
    } else {
      return errorResponse('Unsupported file format. Please upload Excel (.xlsx, .xls) or PDF files.');
    }

    if (extractedItems.length === 0) {
      return errorResponse('No items could be extracted from the file. Please check the file format.');
    }

    // Clean up extracted items - remove empty rows, headers, etc.
    extractedItems = extractedItems.filter(item =>
      item.productName && item.productName.trim().length > 0 &&
      !isHeaderOrFooter(item.productName) &&
      item.quantity > 0
    );

    if (extractedItems.length === 0) {
      return errorResponse('No valid items found after filtering.');
    }

    // Try to match products
    const matchResults = matchProducts(db, extractedItems);

    // Create quotation draft
    const settings = db.prepare('SELECT key, value FROM settings').all() as any[];
    const settingsMap: Record<string, string> = {};
    for (const s of settings) settingsMap[s.key] = s.value;

    const numberFormat = settingsMap.quotationNumberFormat || 'QTN-{YYYY}-{MM}-{NNNN}';
    const quotationNumber = getNextNumber(numberFormat, 'quotations', 'quotationNumber');

    const subtotal = matchResults.items.reduce((sum: number, item: any) => sum + (item.quantity * item.rate), 0);
    const discountTotal = 0;
    const taxTotal = matchResults.items.reduce((sum: number, item: any) => {
      const amount = item.quantity * item.rate;
      const discAmt = (amount * (item.discount || 0)) / 100;
      const taxable = amount - discAmt;
      return sum + (taxable * (item.gstRate || 18)) / 100;
    }, 0);
    const grandTotal = subtotal - discountTotal + taxTotal;

    const result = db.prepare(`
      INSERT INTO quotations (quotationNumber, customerId, vesselId, date, currency, remarks, subtotal, discountTotal, taxTotal, grandTotal, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      quotationNumber,
      customerId ? parseInt(customerId) : null,
      vesselId ? parseInt(vesselId) : null,
      new Date().toISOString().split('T')[0],
      settingsMap.currency || 'INR',
      `Auto-created from RFQ import: ${fileName}`,
      subtotal, discountTotal, taxTotal, grandTotal, 'draft'
    );

    const quotationId = result.lastInsertRowid;

    // Insert items
    const insertItem = db.prepare(`
      INSERT INTO quotation_items (quotationId, productId, productCode, productName, description, unit, hsnCode, quantity, rate, discount, gstRate, amount, taxAmount, total)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of matchResults.items) {
      const amount = item.quantity * item.rate;
      const discAmt = (amount * (item.discount || 0)) / 100;
      const taxable = amount - discAmt;
      const taxAmt = (taxable * (item.gstRate || 18)) / 100;
      const total = taxable + taxAmt;

      insertItem.run(
        quotationId,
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
        taxable, taxAmt, total
      );
    }

    // Record the import
    db.prepare(`
      INSERT INTO rfq_imports (fileName, fileType, quotationId, itemsCount, matchedCount, newProductCount)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(fileName, fileType, quotationId, extractedItems.length, matchResults.matchedCount, matchResults.newProductCount);

    const quotation = db.prepare(`
      SELECT q.*, c.companyName as customerName, v.vesselName 
      FROM quotations q
      LEFT JOIN customers c ON q.customerId = c.id
      LEFT JOIN vessels v ON q.vesselId = v.id
      WHERE q.id = ?
    `).get(quotationId) as any;

    quotation.items = db.prepare('SELECT * FROM quotation_items WHERE quotationId = ? ORDER BY id').all(quotationId);

    return successResponse({
      quotation,
      matches: matchResults.matches,
      newProducts: matchResults.newProducts,
      totalExtracted: extractedItems.length,
      matchedCount: matchResults.matchedCount,
      newProductCount: matchResults.newProductCount,
    }, 201);
  } catch (error: any) {
    return errorResponse(error.message);
  }
}

function isHeaderOrFooter(text: string): boolean {
  const skipPatterns = [
    /^(s\.?no|sl\.?\s*no|#|item|product|description|qty|quantity|unit|rate|amount|total|page|footer|header|sign|signature|company|address|phone|email|gst|date|invoice|quotation|ref|terms|condition|note|remark)$/i,
    /^\d+\s*(of|\/)\s*\d+$/i,
    /^(page|pg)\.?\s*\d+$/i,
    /^.*@.*\..*$/,
    /^\+?\d[\d\s\-()]{7,}$/,
    /^(total|subtotal|grand total|discount|tax|gst|cgst|sgst|igst|amount|balance|due)/i,
    /^(www\.|http)/i,
    /^(thank|please|for|any|if|we|our|your|kindly|regards|best)/i,
  ];
  return skipPatterns.some(pattern => pattern.test(text.trim()));
}

function parseExcel(buffer: Buffer): any[] {
  try {
    const XLSX = require('xlsx');
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const items: any[] = [];

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' }) as any[][];

      if (jsonData.length === 0) continue;

      // Detect header row by looking for known column names
      let headerRowIndex = -1;
      const headerKeywords = ['product', 'item', 'description', 'name', 'code', 'qty', 'quantity', 'unit'];

      for (let i = 0; i < Math.min(jsonData.length, 10); i++) {
        const row = (jsonData[i] || []).map(c => String(c).toLowerCase().trim());
        if (headerKeywords.some(kw => row.some(cell => cell.includes(kw)))) {
          headerRowIndex = i;
          break;
        }
      }

      if (headerRowIndex === -1) headerRowIndex = 0;

      const headers = (jsonData[headerRowIndex] || []).map(h => String(h).toLowerCase().trim());
      const colMap = detectColumns(headers);

      for (let i = headerRowIndex + 1; i < jsonData.length; i++) {
        const row = jsonData[i] || [];
        const productName = String(row[colMap.nameIndex] || '').trim();
        const description = colMap.descIndex >= 0 ? String(row[colMap.descIndex] || '').trim() : productName;
        const quantity = parseFloat(String(row[colMap.qtyIndex] || '0').replace(/[^0-9.]/g, '')) || 0;
        const unit = colMap.unitIndex >= 0 ? String(row[colMap.unitIndex] || 'Nos').trim() : 'Nos';
        const itemCode = colMap.codeIndex >= 0 ? String(row[colMap.codeIndex] || '').trim() : '';

        if (productName && !isHeaderOrFooter(productName) && quantity >= 0) {
          items.push({ productName, description, quantity, unit, itemCode });
        }
      }
    }

    return items;
  } catch {
    return [];
  }
}

async function parsePdf(buffer: Buffer): Promise<any[]> {
  try {
    const pdfParse = require('pdf-parse');
    const data = await pdfParse(buffer);
    const text = data.text;
    const items: any[] = [];
    const lines = text.split('\n').map((l: string) => l.trim()).filter((l: string) => l.length > 0);

    // Try table detection - look for rows with numbers that could be quantities
    let inTable = false;
    for (const line of lines) {
      if (isHeaderOrFooter(line)) {
        inTable = false;
        continue;
      }

      // Try to parse as tabular data
      const parts: string[] = line.split(/\s{2,}|\t/).map((p: string) => p.trim()).filter((p: string) => p.length > 0);

      if (parts.length >= 3) {
        // Look for patterns like: Name | Qty | Unit
        const numParts: string[] = parts.filter((p: string) => /^[\d.,]+$/.test(p.replace(/[^0-9.]/g, '')));
        if (numParts.length >= 1) {
          inTable = true;
          const qtyIndex: number = parts.findIndex((p: string) => /^[\d.,]+$/.test(p.replace(/[^0-9.]/g, '')));
          const qty: number = parseFloat(parts[qtyIndex].replace(/[^0-9.]/g, '')) || 0;
          const name: string = parts.slice(0, qtyIndex).join(' ').trim();
          const unit: string = qtyIndex + 1 < parts.length ? parts[qtyIndex + 1].replace(/[^a-zA-Z/]/g, '') : 'Nos';

          if (name && qty > 0 && !isHeaderOrFooter(name)) {
            items.push({ productName: name, description: name, quantity: qty, unit, itemCode: '' });
          }
        }
      } else if (inTable && parts.length >= 2) {
        // Might be continuation
        const qty: number = parseFloat(parts[parts.length - 1].replace(/[^0-9.]/g, '')) || 0;
        if (qty > 0) {
          const name: string = parts.slice(0, -1).join(' ').trim();
          if (name && !isHeaderOrFooter(name)) {
            if (items.length > 0) {
              items[items.length - 1].description += ' ' + name;
            }
          }
        }
      }
    }

    return items;
  } catch {
    return [];
  }
}

function detectColumns(headers: string[]): {
  nameIndex: number;
  descIndex: number;
  qtyIndex: number;
  unitIndex: number;
  codeIndex: number;
} {
  let nameIndex = 0;
  let descIndex = -1;
  let qtyIndex = headers.length > 1 ? 1 : 0;
  let unitIndex = -1;
  let codeIndex = -1;

  for (let i = 0; i < headers.length; i++) {
    const h = headers[i];
    if (/(product|item|name|material|description)/i.test(h) && !/(code|no|#)/i.test(h)) {
      nameIndex = i;
    }
    if (/(description|desc|details)/i.test(h)) descIndex = i;
    if (/(qty|quantity|qnty|no\.?\s*of)/i.test(h)) qtyIndex = i;
    if (/(unit|uom|measure)/i.test(h)) unitIndex = i;
    if (/(code|item\s*code|part\s*no|part\s*number|sku)/i.test(h)) codeIndex = i;
  }

  return { nameIndex, descIndex, qtyIndex, unitIndex, codeIndex };
}

function matchProducts(db: any, items: any[]): {
  items: any[];
  matches: any[];
  newProducts: any[];
  matchedCount: number;
  newProductCount: number;
} {
  const allProducts = db.prepare('SELECT * FROM products ORDER BY name').all() as any[];
  const results: any[] = [];
  const matches: any[] = [];
  const newProducts: any[] = [];
  let matchedCount = 0;
  let newProductCount = 0;

  function normalize(name: string): string {
    return name.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
  }

  function tokenize(name: string): string[] {
    return normalize(name).split(/\s+/).filter((t: string) => t.length > 0);
  }

  function calcSimilarity(a: string, b: string): number {
    const tokensA = tokenize(a);
    const tokensB = tokenize(b);
    if (tokensA.length === 0 || tokensB.length === 0) return 0;
    const setA = new Set(tokensA);
    const setB = new Set(tokensB);
    let intersection = 0;
    setA.forEach(t => { if (setB.has(t)) intersection++; });
    const allTokens = new Set([...tokensA, ...tokensB]);
    return intersection / allTokens.size;
  }

  for (const item of items) {
    let bestMatch: any = null;
    let bestScore = 0;

    for (const product of allProducts) {
      // Check item code first
      if (item.itemCode && product.code.toLowerCase() === item.itemCode.toLowerCase()) {
        bestMatch = product;
        bestScore = 100;
        break;
      }

      const score = calcSimilarity(item.productName, product.name);
      if (score > bestScore && score >= 40) {
        bestScore = score;
        bestMatch = product;
      }
    }

    if (bestMatch) {
      results.push({
        productId: bestMatch.id,
        productCode: bestMatch.code,
        productName: bestMatch.name,
        description: bestMatch.description || item.description,
        unit: bestMatch.unit || item.unit || 'Nos',
        hsnCode: bestMatch.hsnCode || '',
        quantity: item.quantity,
        rate: 0,
        discount: 0,
        gstRate: bestMatch.gstRate || 18,
        purchaseCost: bestMatch.purchaseCost || 0,
      });
      matches.push({ imported: item, matched: bestMatch, score: bestScore });
      matchedCount++;
    } else {
      results.push({
        productId: null,
        productCode: item.itemCode || '',
        productName: item.productName,
        description: item.description || item.productName,
        unit: item.unit || 'Nos',
        hsnCode: '',
        quantity: item.quantity,
        rate: 0,
        discount: 0,
        gstRate: 18,
        purchaseCost: 0,
      });
      newProducts.push(item);
      newProductCount++;
    }
  }

  return { items: results, matches, newProducts, matchedCount, newProductCount };
}
