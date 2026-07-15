import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const { searchParams } = new URL(req.url);
    const fromCurrency = searchParams.get('from');
    const toCurrency = searchParams.get('to');

    if (fromCurrency && toCurrency) {
      const rate = db.prepare(
        'SELECT * FROM exchange_rates WHERE fromCurrency = ? AND toCurrency = ?'
      ).get(fromCurrency, toCurrency);
      if (!rate) return successResponse({ rate: 1, fromCurrency, toCurrency });
      return successResponse(rate);
    }

    const rates = db.prepare('SELECT * FROM exchange_rates ORDER BY fromCurrency').all();
    return successResponse(rates);
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}

export async function POST(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const body = await req.json();
    const { fromCurrency, toCurrency, rate } = body;

    if (!fromCurrency || !toCurrency || rate === undefined) {
      return errorResponse('fromCurrency, toCurrency, and rate are required');
    }

    db.prepare(`
      INSERT INTO exchange_rates (fromCurrency, toCurrency, rate, updatedAt)
      VALUES (?, ?, ?, datetime('now'))
      ON CONFLICT(fromCurrency, toCurrency) DO UPDATE SET
        rate = excluded.rate,
        updatedAt = datetime('now')
    `).run(fromCurrency.toUpperCase(), toCurrency.toUpperCase(), rate);

    const updated = db.prepare(
      'SELECT * FROM exchange_rates WHERE fromCurrency = ? AND toCurrency = ?'
    ).get(fromCurrency.toUpperCase(), toCurrency.toUpperCase());

    return successResponse(updated || { fromCurrency: fromCurrency.toUpperCase(), toCurrency: toCurrency.toUpperCase(), rate });
  } catch (error: any) {
    return errorResponse(error.message);
  }
}

export async function PUT(req: NextRequest) {
  return POST(req);
}

export async function DELETE(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const { searchParams } = new URL(req.url);
    const fromCurrency = searchParams.get('from');
    const toCurrency = searchParams.get('to');
    if (!fromCurrency || !toCurrency) return errorResponse('fromCurrency and toCurrency are required');

    db.prepare('DELETE FROM exchange_rates WHERE fromCurrency = ? AND toCurrency = ?')
      .run(fromCurrency.toUpperCase(), toCurrency.toUpperCase());
    return successResponse({ message: 'Rate deleted' });
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}
