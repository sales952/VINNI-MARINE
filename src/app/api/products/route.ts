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
      const product = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
      if (!product) return errorResponse('Product not found', 404);
      return successResponse(product);
    }

    let products;
    if (search) {
      products = db.prepare(`
        SELECT * FROM products 
        WHERE code LIKE ? OR name LIKE ? OR description LIKE ? OR preferredBrand LIKE ?
        ORDER BY name LIMIT 50
      `).all(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    } else {
      products = db.prepare('SELECT * FROM products ORDER BY name LIMIT 100').all();
    }
    return successResponse(products);
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}

export async function POST(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const body = await req.json();
    const { code, name, description, unit, hsnCode, gstRate, preferredBrand, remarks } = body;

    if (!code || !name) return errorResponse('Code and Name are required');

    const existing = db.prepare('SELECT id FROM products WHERE code = ?').get(code);
    if (existing) return errorResponse('Product with this code already exists');

    const result = db.prepare(`
      INSERT INTO products (code, name, description, unit, hsnCode, gstRate, preferredBrand, remarks)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(code, name, description || '', unit || 'Nos', hsnCode || '', gstRate || 18, preferredBrand || '', remarks || '');

    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid);
    return successResponse(product, 201);
  } catch (error: any) {
    return errorResponse(error.message);
  }
}

export async function PUT(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const body = await req.json();
    const { id, code, name, description, unit, hsnCode, gstRate, preferredBrand, remarks } = body;

    if (!id) return errorResponse('Product ID is required');

    const existing = db.prepare('SELECT id FROM products WHERE code = ? AND id != ?').get(code, id);
    if (existing) return errorResponse('Another product with this code already exists');

    db.prepare(`
      UPDATE products SET code=?, name=?, description=?, unit=?, hsnCode=?, gstRate=?, preferredBrand=?, remarks=?, updatedAt=datetime('now')
      WHERE id=?
    `).run(code, name, description, unit, hsnCode, gstRate, preferredBrand, remarks, id);

    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    return successResponse(product);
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
    if (!id) return errorResponse('Product ID is required');

    db.prepare('DELETE FROM products WHERE id = ?').run(id);
    return successResponse({ message: 'Product deleted' });
  } catch (error: any) {
    return errorResponse(error.message);
  }
}
