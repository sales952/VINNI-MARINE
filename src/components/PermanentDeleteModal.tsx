'use client';

import { useState } from 'react';
import { X, AlertTriangle, Shield, Trash2, Lock } from 'lucide-react';
import { toast } from 'sonner';

interface PermanentDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDeleted: () => void;
  entityType: 'customer' | 'vessel' | 'product' | 'supplier' | 'quotation' | 'invoice' | 'rfq';
  entityId: number;
  entityName: string;
  relatedCount?: number;
}

const ENTITY_LABELS: Record<string, string> = {
  customer: 'Customer',
  vessel: 'Vessel',
  product: 'Product',
  supplier: 'Supplier',
  quotation: 'Quotation',
  invoice: 'Invoice',
  rfq: 'RFQ Import',
};

export default function PermanentDeleteModal({
  isOpen,
  onClose,
  onDeleted,
  entityType,
  entityId,
  entityName,
  relatedCount = 0,
}: PermanentDeleteModalProps) {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';

  if (!isOpen) return null;

  async function handleInitialDelete() {
    setShowConfirmation(true);
  }

  async function handleConfirmDelete() {
    if (!password) {
      toast.error('Administrator password is required');
      return;
    }
    if (confirmation !== 'DELETE') {
      toast.error('Please type DELETE to confirm');
      return;
    }

    setDeleting(true);
    try {
      const res = await fetch('/api/permanent-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          entityType,
          entityId,
          password,
          confirmation,
        }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success(json.data.message);
        onDeleted();
        onClose();
      } else {
        toast.error(json.error);
      }
    } catch {
      toast.error('Failed to permanently delete record');
    } finally {
      setDeleting(false);
    }
  }

  function handleClose() {
    setPassword('');
    setConfirmation('');
    setShowConfirmation(false);
    setDeleting(false);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-red-200 dark:border-red-900 rounded-2xl w-full max-w-md shadow-2xl shadow-red-900/20">
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/30 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-red-500" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-red-600 dark:text-red-400">
                Permanently Delete
              </h2>
              <p className="text-xs text-muted-foreground">{ENTITY_LABELS[entityType] || entityType}</p>
            </div>
          </div>
          <button onClick={handleClose} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {!showConfirmation ? (
          /* Initial warning step */
          <div className="p-6 space-y-4">
            <div className="px-4 py-3 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 rounded-xl">
              <div className="flex items-start gap-3">
                <Shield className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-red-700 dark:text-red-400">
                    This action cannot be undone!
                  </p>
                  <p className="text-xs text-red-600/70 dark:text-red-400/70 mt-1">
                    You are about to permanently delete this {ENTITY_LABELS[entityType].toLowerCase()}. 
                    This will remove all associated data from the system.
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-muted/50 rounded-xl px-4 py-3 border border-border">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Record</span>
                <span className="text-sm font-bold text-red-600 dark:text-red-400">{entityName}</span>
              </div>
              {relatedCount > 0 && (
                <div className="flex items-center justify-between mt-2 pt-2 border-t border-border/50">
                  <span className="text-sm text-muted-foreground">Related records affected</span>
                  <span className="text-sm font-semibold text-amber-600">{relatedCount}</span>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={handleClose}
                className="px-4 py-2 rounded-xl border border-border text-sm hover:bg-muted transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleInitialDelete}
                className="flex items-center gap-2 px-5 py-2 bg-red-600 text-white rounded-xl text-sm hover:bg-red-700 transition-colors shadow-sm"
              >
                <Trash2 className="w-4 h-4" />
                Continue with Deletion
              </button>
            </div>
          </div>
        ) : (
          /* Password & confirmation step */
          <div className="p-6 space-y-4">
            <div className="px-4 py-3 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 rounded-xl">
              <p className="text-sm font-medium text-red-700 dark:text-red-400">
                Final Confirmation Required
              </p>
              <p className="text-xs text-red-600/70 dark:text-red-400/70 mt-1">
                To permanently delete <strong className="text-red-600">{entityName}</strong>, 
                enter your administrator password and type DELETE below.
              </p>
            </div>

            {/* Admin Password */}
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                Administrator Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your admin password..."
                className="w-full px-3 py-2.5 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:border-red-400 transition-all"
                autoFocus
              />
            </div>

            {/* Confirmation */}
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-red-500" />
                Type <span className="font-mono font-bold text-red-600">DELETE</span> to confirm
              </label>
              <input
                type="text"
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                placeholder="Type DELETE..."
                className="w-full px-3 py-2.5 bg-background border border-input rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:border-red-400 transition-all"
              />
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-2 border-t border-border">
              <button
                onClick={handleClose}
                className="px-4 py-2 rounded-xl border border-border text-sm hover:bg-muted transition-colors"
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                disabled={deleting || confirmation !== 'DELETE' || !password}
                className="flex items-center gap-2 px-5 py-2 bg-red-600 text-white rounded-xl text-sm hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"
              >
                {deleting ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                {deleting ? 'Deleting...' : 'Permanently Delete'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
