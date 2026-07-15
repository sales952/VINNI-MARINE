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
      const supplier = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(id);
      if (!supplier) return errorResponse('Supplier not found', 404);
      return successResponse(supplier);
    }

    let suppliers;
    if (search) {
      suppliers = db.prepare(`
        SELECT * FROM suppliers 
        WHERE companyName LIKE ? OR contactPerson LIKE ? OR phone LIKE ? OR gstNumber LIKE ?
        ORDER BY companyName LIMIT 50
      `).all(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    } else {
      suppliers = db.prepare('SELECT * FROM suppliers ORDER BY companyName LIMIT 100').all();
    }
    return successResponse(suppliers);
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}

export async function POST(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const body = await req.json();
    const { companyName, contactPerson, email, phone, gstNumber, address } = body;

    if (!companyName) return errorResponse('Company name is required');

    const result = db.prepare(`
      INSERT INTO suppliers (companyName, contactPerson, email, phone, gstNumber, address)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(companyName, contactPerson || '', email || '', phone || '', gstNumber || '', address || '');

    const supplier = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(result.lastInsertRowid);
    return successResponse(supplier, 201);
  } catch (error: any) {
    return errorResponse(error.message);
  }
}

export async function PUT(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const body = await req.json();
    const { id, companyName, contactPerson, email, phone, gstNumber, address } = body;

    if (!id) return errorResponse('Supplier ID is required');

    db.prepare(`
      UPDATE suppliers SET companyName=?, contactPerson=?, email=?, phone=?, gstNumber=?, address=?, updatedAt=datetime('now')
      WHERE id=?
    `).run(companyName, contactPerson, email, phone, gstNumber, address, id);

    const supplier = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(id);
    return successResponse(supplier);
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
    if (!id) return errorResponse('Supplier ID is required');

    db.prepare('DELETE FROM suppliers WHERE id = ?').run(id);
    return successResponse({ message: 'Supplier deleted' });
  } catch (error: any) {
    return errorResponse(error.message);
  }
}
