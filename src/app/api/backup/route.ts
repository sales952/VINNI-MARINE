import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { successResponse, errorResponse } from '@/lib/api-response';
import path from 'path';
import fs from 'fs';

const DB_PATH = path.join(process.cwd(), 'data', 'marine-supply.db');
const BACKUP_DIR = path.join(process.cwd(), 'data', 'backups');

function ensureBackupDir() {
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }
}

export async function GET(req: NextRequest) {
  try {
    requireAuth(req);
    const { searchParams } = new URL(req.url);
    const action = searchParams.get('action') || 'list';

    if (action === 'list') {
      ensureBackupDir();
      const files = fs.readdirSync(BACKUP_DIR)
        .filter(f => f.endsWith('.db'))
        .map(f => {
          const stat = fs.statSync(path.join(BACKUP_DIR, f));
          return {
            name: f,
            size: stat.size,
            createdAt: stat.birthtime.toISOString(),
            modifiedAt: stat.mtime.toISOString(),
          };
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      return successResponse(files);
    }

    if (action === 'create') {
      ensureBackupDir();
      
      if (!fs.existsSync(DB_PATH)) {
        return errorResponse('Database file not found. Create some data first.');
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const backupName = `marine-supply-backup-${timestamp}.db`;
      const backupPath = path.join(BACKUP_DIR, backupName);

      fs.copyFileSync(DB_PATH, backupPath);

      return successResponse({
        message: 'Backup created successfully',
        fileName: backupName,
      });
    }

    if (action === 'restore') {
      const fileName = searchParams.get('file');
      if (!fileName) return errorResponse('Backup file name is required');

      const backupPath = path.join(BACKUP_DIR, fileName);

      // Prevent path traversal
      if (!backupPath.startsWith(BACKUP_DIR)) {
        return errorResponse('Invalid file name');
      }

      if (!fs.existsSync(backupPath)) {
        return errorResponse('Backup file not found', 404);
      }

      ensureBackupDir();
      fs.copyFileSync(backupPath, DB_PATH);

      return successResponse({ message: 'Database restored successfully. Please restart the application.' });
    }

    return errorResponse('Invalid action');
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}

export async function POST(req: NextRequest) {
  try {
    requireAuth(req);
    const { action } = await req.json();

    if (action === 'create') {
      ensureBackupDir();
      
      if (!fs.existsSync(DB_PATH)) {
        return errorResponse('Database file not found');
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const backupName = `marine-supply-backup-${timestamp}.db`;
      const backupPath = path.join(BACKUP_DIR, backupName);

      fs.copyFileSync(DB_PATH, backupPath);

      return successResponse({
        message: 'Backup created successfully',
        fileName: backupName,
      });
    }

    return errorResponse('Invalid action');
  } catch (error: any) {
    return errorResponse(error.message);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    requireAuth(req);
    const { searchParams } = new URL(req.url);
    const fileName = searchParams.get('file');
    if (!fileName) return errorResponse('Backup file name is required');

    const backupPath = path.join(BACKUP_DIR, fileName);

    // Prevent path traversal
    if (!backupPath.startsWith(BACKUP_DIR) || fileName.includes('..')) {
      return errorResponse('Invalid file name');
    }

    if (!fs.existsSync(backupPath)) {
      return errorResponse('Backup file not found', 404);
    }

    fs.unlinkSync(backupPath);
    return successResponse({ message: 'Backup deleted' });
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}
