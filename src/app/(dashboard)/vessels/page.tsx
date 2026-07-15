'use client';

import { useState, useEffect, useCallback } from 'react';
import { Search, Plus, Pencil, Trash2, X, Ship } from 'lucide-react';
import { toast } from 'sonner';
import PermanentDeleteModal from '@/components/PermanentDeleteModal';

interface Vessel {
  id: number;
  vesselName: string;
  imoNumber: string;
  shippingCompany: string;
}

export default function VesselsPage() {
  const [vessels, setVessels] = useState<Vessel[]>([]);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Vessel | null>(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ vesselName: '', imoNumber: '', shippingCompany: '' });
  const [deleteTarget, setDeleteTarget] = useState<Vessel | null>(null);

  const user = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('user') || '{}') : {};
  const isAdmin = user.role === 'admin';
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';

  const fetchVessels = useCallback(async () => {
    try {
      const params = search ? `?search=${encodeURIComponent(search)}` : '';
      const res = await fetch(`/api/vessels${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) setVessels(json.data);
    } catch { toast.error('Failed to load vessels'); }
    finally { setLoading(false); }
  }, [search, token]);

  useEffect(() => { fetchVessels(); }, [fetchVessels]);

  function resetForm() { setForm({ vesselName: '', imoNumber: '', shippingCompany: '' }); setEditing(null); }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.vesselName) { toast.error('Vessel name is required'); return; }
    try {
      const method = editing ? 'PUT' : 'POST';
      const res = await fetch('/api/vessels', {
        method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(editing ? { ...form, id: editing.id } : form),
      });
      const json = await res.json();
      if (!json.success) { toast.error(json.error); return; }
      toast.success(editing ? 'Vessel updated' : 'Vessel created');
      setShowModal(false); resetForm(); fetchVessels();
    } catch { toast.error('Failed to save vessel'); }
  }

  async function handleDelete(id: number) {
    if (!confirm('Are you sure?')) return;
    try {
      const res = await fetch(`/api/vessels?id=${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      if (json.success) { toast.success('Vessel deleted'); fetchVessels(); }
    } catch { toast.error('Failed to delete vessel'); }
  }

  function openEdit(v: Vessel) {
    setForm({ vesselName: v.vesselName, imoNumber: v.imoNumber, shippingCompany: v.shippingCompany });
    setEditing(v); setShowModal(true);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold tracking-tight">Vessels</h1>
          <p className="text-muted-foreground mt-1">Manage vessel directory</p>
        </div>
        <button onClick={() => { resetForm(); setShowModal(true); }}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-xl hover:opacity-90">
          <Plus className="w-4 h-4" /> Add Vessel
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Search vessels..." className="w-full pl-10 pr-4 py-2.5 bg-card border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50 border-b border-border">
                <th className="text-left py-3 px-4 font-medium text-muted-foreground">Vessel Name</th>
                <th className="text-left py-3 px-4 font-medium text-muted-foreground">IMO Number</th>
                <th className="text-left py-3 px-4 font-medium text-muted-foreground">Shipping Company</th>
                <th className="text-right py-3 px-4 font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={4} className="text-center py-12 text-muted-foreground">Loading...</td></tr>}
              {!loading && vessels.length === 0 && (
                <tr><td colSpan={4} className="text-center py-12 text-muted-foreground">
                  <Ship className="w-12 h-12 mx-auto mb-3 opacity-30" /> No vessels found
                </td></tr>
              )}
              {vessels.map((v) => (
                <tr key={v.id} className="border-b border-border/50 hover:bg-muted/30">
                  <td className="py-3 px-4 font-medium">{v.vesselName}</td>
                  <td className="py-3 px-4 font-mono text-xs">{v.imoNumber || '-'}</td>
                  <td className="py-3 px-4">{v.shippingCompany || '-'}</td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => openEdit(v)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {isAdmin ? (
                        <button onClick={() => setDeleteTarget(v)} className="p-1.5 rounded-lg hover:bg-red-50 text-muted-foreground hover:text-red-600 transition-colors" title="Permanently delete">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button onClick={() => handleDelete(v.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-muted-foreground hover:text-red-600">
                          <Trash2 className="w-3.5 h-3.5" />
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

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-card border border-border rounded-2xl w-full max-w-lg shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-border">
              <h2 className="text-lg font-semibold">{editing ? 'Edit Vessel' : 'Add Vessel'}</h2>
              <button onClick={() => { setShowModal(false); resetForm(); }} className="p-1 rounded-lg hover:bg-muted">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Vessel Name *</label>
                <input type="text" value={form.vesselName} onChange={(e) => setForm({ ...form, vesselName: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring" required />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">IMO Number</label>
                <input type="text" value={form.imoNumber} onChange={(e) => setForm({ ...form, imoNumber: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Shipping Company</label>
                <input type="text" value={form.shippingCompany} onChange={(e) => setForm({ ...form, shippingCompany: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-border">
                <button type="button" onClick={() => { setShowModal(false); resetForm(); }}
                  className="px-4 py-2 rounded-xl border border-border text-sm hover:bg-muted">Cancel</button>
                <button type="submit" className="px-6 py-2 bg-primary text-primary-foreground rounded-xl text-sm hover:opacity-90">
                  {editing ? 'Update' : 'Create'} Vessel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Permanent Delete Modal */}
      {deleteTarget && (
        <PermanentDeleteModal
          isOpen={true}
          onClose={() => setDeleteTarget(null)}
          onDeleted={() => { fetchVessels(); setDeleteTarget(null); }}
          entityType="vessel"
          entityId={deleteTarget.id}
          entityName={deleteTarget.vesselName}
        />
      )}
    </div>
  );
}
