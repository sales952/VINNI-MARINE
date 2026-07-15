import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { successResponse, errorResponse } from '@/lib/api-response';
import bcrypt from 'bcryptjs';
import { logAudit } from '@/lib/audit';

import { getUserPermissions } from '@/lib/permissions';

const ROLES = ['admin', 'sales', 'purchase', 'director'];

export async function GET(req: NextRequest) {
  try {
    const user = requireAuth(req);
    const permissions = getUserPermissions(user.role);
    if (!permissions.canManageUsers && user.role !== 'director') {
      // Non-admin users can only see their own info
      const db = getDb();
      const currentUser = db.prepare('SELECT id, username, name, role FROM users WHERE id = ?').get(user.id);
      return successResponse({ users: [currentUser], permissions: getUserPermissions(user.role) });
    }

    const db = getDb();
    const users = db.prepare('SELECT id, username, name, role, createdAt FROM users ORDER BY id').all();
    return successResponse({ users, permissions: getUserPermissions(user.role) });
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}

export async function POST(req: NextRequest) {
  try {
    const authUser = requireAuth(req);
    const permissions = getUserPermissions(authUser.role);
    if (!permissions.canManageUsers) return errorResponse('Unauthorized to manage users', 403);

    const db = getDb();
    const { username, password, name, role } = await req.json();

    if (!username || !password || !name) return errorResponse('Username, password, and name are required');
    if (!ROLES.includes(role)) return errorResponse(`Invalid role. Must be one of: ${ROLES.join(', ')}`);

    const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existing) return errorResponse('Username already exists');

    const hashedPassword = bcrypt.hashSync(password, 10);
    const result = db.prepare('INSERT INTO users (username, password, name, role) VALUES (?, ?, ?, ?)')
      .run(username, hashedPassword, name, role);

    const newUser = db.prepare('SELECT id, username, name, role, createdAt FROM users WHERE id = ?')
      .get(result.lastInsertRowid);

    logAudit(authUser.id, authUser.username, 'create_user', 'user', result.lastInsertRowid as number, undefined, JSON.stringify(newUser));

    return successResponse(newUser, 201);
  } catch (error: any) {
    return errorResponse(error.message);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const authUser = requireAuth(req);
    const permissions = getUserPermissions(authUser.role);
    if (!permissions.canManageUsers) return errorResponse('Unauthorized to manage users', 403);

    const db = getDb();
    const { id, username, password, name, role } = await req.json();

    if (!id) return errorResponse('User ID is required');

    if (role && !ROLES.includes(role)) return errorResponse(`Invalid role. Must be one of: ${ROLES.join(', ')}`);

    if (password) {
      const hashedPassword = bcrypt.hashSync(password, 10);
      db.prepare('UPDATE users SET username=?, password=?, name=?, role=? WHERE id=?')
        .run(username, hashedPassword, name, role, id);
    } else {
      db.prepare('UPDATE users SET username=?, name=?, role=? WHERE id=?')
        .run(username, name, role, id);
    }

    const updated = db.prepare('SELECT id, username, name, role, createdAt FROM users WHERE id = ?').get(id);
    logAudit(authUser.id, authUser.username, 'update_user', 'user', id);

    return successResponse(updated);
  } catch (error: any) {
    return errorResponse(error.message);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const authUser = requireAuth(req);
    const permissions = getUserPermissions(authUser.role);
    if (!permissions.canManageUsers) return errorResponse('Unauthorized to manage users', 403);

    const db = getDb();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) return errorResponse('User ID is required');

    if (parseInt(id) === authUser.id) return errorResponse('Cannot delete yourself');

    db.prepare('DELETE FROM users WHERE id = ?').run(id);
    logAudit(authUser.id, authUser.username, 'delete_user', 'user', parseInt(id));

    return successResponse({ message: 'User deleted' });
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}
