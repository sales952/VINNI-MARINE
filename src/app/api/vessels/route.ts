import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search') || '';
    const id = searchParams.get('id');

    if (id) {
      const vessel = db.prepare('SELECT * FROM vessels WHERE id = ?').get(id);
      if (!vessel) return errorResponse('Vessel not found', 404);
      return successResponse(vessel);
    }

    let vessels;
    if (search) {
      vessels = db.prepare(`
        SELECT * FROM vessels 
        WHERE vesselName LIKE ? OR imoNumber LIKE ? OR shippingCompany LIKE ?
        ORDER BY vesselName LIMIT 50
      `).all(`%${search}%`, `%${search}%`, `%${search}%`);
    } else {
      vessels = db.prepare('SELECT * FROM vessels ORDER BY vesselName LIMIT 100').all();
    }
    return successResponse(vessels);
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}

export async function POST(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const body = await req.json();
    const { vesselName, imoNumber, shippingCompany } = body;

    if (!vesselName) return errorResponse('Vessel name is required');

    const result = db.prepare(`
      INSERT INTO vessels (vesselName, imoNumber, shippingCompany)
      VALUES (?, ?, ?)
    `).run(vesselName, imoNumber || '', shippingCompany || '');

    const vessel = db.prepare('SELECT * FROM vessels WHERE id = ?').get(result.lastInsertRowid);
    return successResponse(vessel, 201);
  } catch (error: any) {
    return errorResponse(error.message);
  }
}

export async function PUT(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const body = await req.json();
    const { id, vesselName, imoNumber, shippingCompany } = body;

    if (!id) return errorResponse('Vessel ID is required');

    db.prepare(`
      UPDATE vessels SET vesselName=?, imoNumber=?, shippingCompany=?, updatedAt=datetime('now')
      WHERE id=?
    `).run(vesselName, imoNumber, shippingCompany, id);

    const vessel = db.prepare('SELECT * FROM vessels WHERE id = ?').get(id);
    return successResponse(vessel);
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
    if (!id) return errorResponse('Vessel ID is required');

    db.prepare('DELETE FROM vessels WHERE id = ?').run(id);
    return successResponse({ message: 'Vessel deleted' });
  } catch (error: any) {
    return errorResponse(error.message);
  }
}
