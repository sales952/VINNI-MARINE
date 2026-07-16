import { NextRequest, NextResponse } from 'next/server';
import { signToken } from '@/lib/auth';
import { getDb } from '@/lib/db';
import bcrypt from 'bcryptjs';

/**
 * Ensure the default Administrator account (admin / admin123) always exists.
 * This runs on every login attempt so the admin account is always available
 * even if the database is empty (fresh deploy, deleted users, or Vercel cold start).
 */
function ensureAdminUser(db: any) {
  const existingUser = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');
  if (!existingUser) {
    console.log('[Auth] Default admin user not found — creating Administrator account');
    const hashedPassword = bcrypt.hashSync('admin123', 10);
    db.prepare('INSERT INTO users (username, password, name, role) VALUES (?, ?, ?, ?)').run(
      'admin', hashedPassword, 'Administrator', 'admin'
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { username, password } = await req.json();
    const db = getDb();

    // Guarantee the default admin account exists before any login attempt
    ensureAdminUser(db);
    
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as any;
    if (!user) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    const valid = bcrypt.compareSync(password, user.password);
    if (!valid) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    const token = signToken({
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
    });

    return NextResponse.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('[Auth] Login error:', error);
    return NextResponse.json({ error: 'Login failed' }, { status: 500 });
  }
}
