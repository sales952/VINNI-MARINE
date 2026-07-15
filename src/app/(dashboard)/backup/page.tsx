'use client';

import { useState, useEffect } from 'react';
import { Database, Download, Upload, Trash2, RefreshCw, HardDrive } from 'lucide-react';
import { toast } from 'sonner';
import { formatDate } from '@/lib/utils';

interface BackupFile {
  name: string;
  size: number;
  createdAt: string;
  modifiedAt: string;
}

export default function BackupPage() {
  const [backups, setBackups] = useState<BackupFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';

  useEffect(() => { fetchBackups(); }, []);

  async function fetchBackups() {
    try {
      const res = await fetch('/api/backup?action=list', { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      if (json.success) setBackups(json.data);
    } catch { toast.error('Failed to load backups'); }
    finally { setLoading(false); }
  }

  async function handleCreateBackup() {
    setCreating(true);
    try {
      const res = await fetch('/api/backup', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'create' }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success(`Backup created: ${json.data.fileName}`);
        fetchBackups();
      } else { toast.error(json.error); }
    } catch { toast.error('Failed to create backup'); }
    finally { setCreating(false); }
  }

  async function handleRestore(fileName: string) {
    if (!confirm(`Restore database from "${fileName}"? This will overwrite all current data.`)) return;
    try {
      const res = await fetch(`/api/backup?action=restore&file=${encodeURIComponent(fileName)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        toast.success('Database restored successfully');
      } else { toast.error(json.error); }
    } catch { toast.error('Failed to restore backup'); }
  }

  async function handleDeleteBackup(fileName: string) {
    if (!confirm(`Delete backup "${fileName}"?`)) return;
    try {
      const res = await fetch(`/api/backup?file=${encodeURIComponent(fileName)}`, {
        method: 'DELETE', headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        toast.success('Backup deleted');
        fetchBackups();
      } else { toast.error(json.error); }
    } catch { toast.error('Failed to delete backup'); }
  }

  function formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold tracking-tight">Backup & Restore</h1>
          <p className="text-muted-foreground mt-1">Protect your data with automatic backups</p>
        </div>
        <button onClick={handleCreateBackup} disabled={creating}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50">
          {creating ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <HardDrive className="w-4 h-4" />
          )}
          {creating ? 'Creating...' : 'Create Backup'}
        </button>
      </div>

      {/* Info Card */}
      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/30 flex items-center justify-center flex-shrink-0">
            <Database className="w-6 h-6 text-blue-500" />
          </div>
          <div>
            <h3 className="font-semibold mb-1">Automatic Data Protection</h3>
            <p className="text-sm text-muted-foreground">
              Your database is stored locally as an SQLite file. Create manual backups regularly to protect your data.
              Backups are stored in the <code className="px-1.5 py-0.5 bg-muted rounded text-xs">data/backups</code> directory.
              To restore, simply select a backup file and click Restore.
            </p>
          </div>
        </div>
      </div>

      {/* Backups List */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border">
          <h2 className="font-semibold">Backup History</h2>
        </div>
        
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
          </div>
        ) : backups.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <Database className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>No backups yet. Create your first backup to protect your data.</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {backups.map((b) => (
              <div key={b.name} className="flex items-center justify-between px-5 py-4 hover:bg-muted/30 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center">
                    <Database className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">{b.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatSize(b.size)} • Created {formatDate(b.createdAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => handleRestore(b.name)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 rounded-lg text-xs font-medium hover:bg-amber-100 dark:hover:bg-amber-950/50 transition-colors">
                    <Upload className="w-3.5 h-3.5" /> Restore
                  </button>
                  <button onClick={() => handleDeleteBackup(b.name)}
                    className="p-1.5 rounded-lg hover:bg-red-50 text-muted-foreground hover:text-red-600 transition-colors">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tips */}
      <div className="bg-card border border-border rounded-xl p-6">
        <h3 className="font-semibold mb-3">Best Practices</h3>
        <ul className="space-y-2 text-sm text-muted-foreground">
          <li className="flex items-start gap-2">
            <span className="text-blue-500 mt-0.5">•</span>
            Create a backup before making major changes to your data
          </li>
          <li className="flex items-start gap-2">
            <span className="text-blue-500 mt-0.5">•</span>
            Store a copy of important backups on an external drive or cloud storage
          </li>
          <li className="flex items-start gap-2">
            <span className="text-blue-500 mt-0.5">•</span>
            Create weekly backups as a routine to prevent data loss
          </li>
        </ul>
      </div>
    </div>
  );
}
