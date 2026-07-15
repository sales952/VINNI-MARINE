import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const settings = db.prepare('SELECT * FROM settings').all() as any[];
    const result: Record<string, string> = {};
    for (const s of settings) {
      result[s.key] = s.value;
    }
    return successResponse(result);
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}

export async function PUT(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const body = await req.json();
    
    const upsert = db.prepare(
      'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)'
    );
    
    const transaction = db.transaction(() => {
      for (const [key, value] of Object.entries(body)) {
        upsert.run(key, String(value));
      }
    });
    transaction();

    const settings = db.prepare('SELECT * FROM settings').all() as any[];
    const result: Record<string, string> = {};
    for (const s of settings) {
      result[s.key] = s.value;
    }
    return successResponse(result);
  } catch (error: any) {
    return errorResponse(error.message);
  }
}
