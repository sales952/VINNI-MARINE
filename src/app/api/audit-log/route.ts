import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    const user = requireAuth(req);
    const db = getDb();
    const { searchParams } = new URL(req.url);
    const limit = parseInt(searchParams.get('limit') || '100');
    const entityType = searchParams.get('entityType') || '';
    const action = searchParams.get('action') || '';

    let query = 'SELECT * FROM audit_log WHERE 1=1';
    const params: any[] = [];

    if (entityType) { query += ' AND entityType = ?'; params.push(entityType); }
    if (action) { query += ' AND action = ?'; params.push(action); }

    query += ' ORDER BY id DESC LIMIT ?';
    params.push(limit);

    const logs = db.prepare(query).all(...params);
    return successResponse(logs);
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}
