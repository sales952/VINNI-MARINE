'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, FileText, Search, Eye, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { formatCurrency, formatDate } from '@/lib/utils';
import PermanentDeleteModal from '@/components/PermanentDeleteModal';

export default function QuotationsPage() {
  const [quotations, setQuotations] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const router = useRouter();
  const user = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('user') || '{}') : {};
  const isAdmin = user.role === 'admin';
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';

  const fetchQuotations = useCallback(async () => {
    try {
      const params = search ? `?search=${encodeURIComponent(search)}` : '';
      const res = await fetch(`/api/quotations${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) setQuotations(json.data);
    } catch { toast.error('Failed to load quotations'); }
    finally { setLoading(false); }
  }, [search, token]);

  useEffect(() => { fetchQuotations(); }, [fetchQuotations]);

  async function handleDelete(id: number) {
    if (!confirm('Delete this quotation?')) return;
    try {
      const res = await fetch(`/api/quotations?id=${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      if (json.success) { toast.success('Quotation deleted'); fetchQuotations(); }
    } catch { toast.error('Failed to delete'); }
  }

  const statusColors: Record<string, string> = {
    draft: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
    sent: 'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300',
    converted: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300',
    cancelled: 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold tracking-tight text-[#0f1b2d] dark:text-gray-100">Quotations</h1>
          <p className="text-muted-foreground mt-1 text-sm">Manage quotations</p>
        </div>
        <button onClick={() => router.push('/quotations/new')}
          className="flex items-center gap-2 px-4 py-2 bg-[#0f1b2d] text-white rounded-xl hover:bg-[#1a2744] transition-colors shadow-sm">
          <Plus className="w-4 h-4" /> New Quotation
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Search quotations..." className="w-full pl-10 pr-4 py-2.5 bg-card border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#c8a84e]/50" />
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50 border-b border-border">
                <th className="text-left py-3 px-4 font-medium text-muted-foreground">#</th>
                <th className="text-left py-3 px-4 font-medium text-muted-foreground">Customer</th>
                <th className="text-left py-3 px-4 font-medium text-muted-foreground">Vessel</th>
                <th className="text-left py-3 px-4 font-medium text-muted-foreground">Date</th>
                <th className="text-left py-3 px-4 font-medium text-muted-foreground">Status</th>
                <th className="text-right py-3 px-4 font-medium text-muted-foreground">Amount</th>
                <th className="text-right py-3 px-4 font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={7} className="text-center py-12 text-muted-foreground">Loading...</td></tr>}
              {!loading && quotations.length === 0 && (
                <tr><td colSpan={7} className="text-center py-12 text-muted-foreground">
                  <FileText className="w-12 h-12 mx-auto mb-3 opacity-30" /> No quotations found
                </td></tr>
              )}
              {quotations.map((q) => (
                <tr key={q.id} className="border-b border-border/50 hover:bg-muted/30 cursor-pointer"
                  onClick={() => router.push(`/quotations/${q.id}`)}>
                  <td className="py-3 px-4 font-mono text-xs font-medium">{q.quotationNumber}</td>
                  <td className="py-3 px-4">{q.customerName || '-'}</td>
                  <td className="py-3 px-4">{q.vesselName || '-'}</td>
                  <td className="py-3 px-4">{formatDate(q.date)}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[q.status] || statusColors.draft}`}>
                      {q.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-medium">{formatCurrency(q.grandTotal)}</td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                      <button onClick={() => router.push(`/quotations/${q.id}`)}
                        className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground">
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      {isAdmin ? (
                        <button onClick={() => setDeleteTarget(q)}
                          className="p-1.5 rounded-lg hover:bg-red-50 text-muted-foreground hover:text-red-600" title="Permanently delete">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button onClick={() => handleDelete(q.id)}
                          className="p-1.5 rounded-lg hover:bg-red-50 text-muted-foreground hover:text-red-600">
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {/* Permanent Delete Modal */}
      {deleteTarget && (
        <PermanentDeleteModal
          isOpen={true}
          onClose={() => setDeleteTarget(null)}
          onDeleted={() => { fetchQuotations(); setDeleteTarget(null); }}
          entityType="quotation"
          entityId={deleteTarget.id}
          entityName={deleteTarget.quotationNumber}
        />
      )}
    </div>
  );
}
