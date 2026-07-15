import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function POST(req: NextRequest) {
  try {
    const user = requireAuth(req);
    const db = getDb();
    const body = await req.json();
    const { draftId, data } = body;

    if (!data) return errorResponse('Draft data is required');

    const dataStr = JSON.stringify(data);

    if (draftId) {
      // Update existing draft
      const existing = db.prepare('SELECT id FROM settings WHERE key = ?').get(`draft_${user.id}_${draftId}`);
      if (existing) {
        db.prepare('UPDATE settings SET value = ? WHERE key = ?')
          .run(dataStr, `draft_${user.id}_${draftId}`);
      } else {
        db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)')
          .run(`draft_${user.id}_${draftId}`, dataStr);
      }
      return successResponse({ draftId });
    } else {
      // Create new draft
      const keys = db.prepare("SELECT key FROM settings WHERE key LIKE ?")
        .all(`draft_${user.id}_%`) as any[];
      const nextNum = keys.length + 1;
      const newDraftId = `draft_${nextNum}`;
      db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)')
        .run(`draft_${user.id}_${newDraftId}`, dataStr);
      return successResponse({ draftId: newDraftId });
    }
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}

export async function GET(req: NextRequest) {
  try {
    const user = requireAuth(req);
    const db = getDb();
    const { searchParams } = new URL(req.url);
    const draftId = searchParams.get('draftId');

    if (draftId) {
      const draft = db.prepare('SELECT * FROM settings WHERE key = ?')
        .get(`draft_${user.id}_${draftId}`) as any;
      if (!draft) return errorResponse('Draft not found', 404);
      return successResponse({ draftId, data: JSON.parse(draft.value) });
    }

    // List all drafts for user
    const drafts = db.prepare("SELECT key, value FROM settings WHERE key LIKE ? ORDER BY rowid DESC")
      .all(`draft_${user.id}_%`) as any[];
    const result = drafts.map((d: any) => ({
      draftId: d.key.replace(`draft_${user.id}_`, ''),
      data: JSON.parse(d.value),
    }));
    return successResponse(result);
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = requireAuth(req);
    const db = getDb();
    const { searchParams } = new URL(req.url);
    const draftId = searchParams.get('draftId');
    if (!draftId) return errorResponse('Draft ID is required');

    db.prepare('DELETE FROM settings WHERE key = ?').run(`draft_${user.id}_${draftId}`);
    return successResponse({ message: 'Draft deleted' });
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}
