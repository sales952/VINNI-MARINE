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
      const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(id);
      if (!customer) return errorResponse('Customer not found', 404);
      return successResponse(customer);
    }

    let customers;
    if (search) {
      customers = db.prepare(`
        SELECT * FROM customers 
        WHERE companyName LIKE ? OR contactPerson LIKE ? OR email LIKE ? OR phone LIKE ? OR gstNumber LIKE ?
        ORDER BY companyName LIMIT 50
      `).all(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    } else {
      customers = db.prepare('SELECT * FROM customers ORDER BY companyName LIMIT 100').all();
    }
    return successResponse(customers);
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
      INSERT INTO customers (companyName, contactPerson, email, phone, gstNumber, address)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(companyName, contactPerson || '', email || '', phone || '', gstNumber || '', address || '');

    const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(result.lastInsertRowid);
    return successResponse(customer, 201);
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

    if (!id) return errorResponse('Customer ID is required');

    db.prepare(`
      UPDATE customers SET companyName=?, contactPerson=?, email=?, phone=?, gstNumber=?, address=?, updatedAt=datetime('now')
      WHERE id=?
    `).run(companyName, contactPerson, email, phone, gstNumber, address, id);

    const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(id);
    return successResponse(customer);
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
    if (!id) return errorResponse('Customer ID is required');

    db.prepare('DELETE FROM customers WHERE id = ?').run(id);
    return successResponse({ message: 'Customer deleted' });
  } catch (error: any) {
    return errorResponse(error.message);
  }
}
