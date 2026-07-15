import { getDb } from './db';

export function logAudit(
  userId: number,
  username: string,
  action: string,
  entityType: string,
  entityId?: number,
  oldValue?: string,
  newValue?: string,
  ipAddress?: string
) {
  try {
    const db = getDb();
    db.prepare(`
      INSERT INTO audit_log (userId, username, action, entityType, entityId, oldValue, newValue, ipAddress)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(userId, username, action, entityType, entityId || null, oldValue || null, newValue || null, ipAddress || '');
  } catch {}
}
