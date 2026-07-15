'use client';

import { useState, useEffect } from 'react';
import { Save, Settings } from 'lucide-react';
import { toast } from 'sonner';

export default function SettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';

  useEffect(() => { fetchSettings(); }, []);

  async function fetchSettings() {
    try {
      const res = await fetch('/api/settings', { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      if (json.success) setSettings(json.data);
    } catch { toast.error('Failed to load settings'); }
    finally { setLoading(false); }
  }

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(settings),
      });
      const json = await res.json();
      if (json.success) {
        toast.success('Settings saved');
        setSettings(json.data);
      } else { toast.error(json.error); }
    } catch { toast.error('Failed to save settings'); }
    finally { setSaving(false); }
  }

  function updateSetting(key: string, value: string) {
    setSettings({ ...settings, [key]: value });
  }

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" /></div>;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground mt-1">Configure your company details</p>
        </div>
        <button onClick={handleSave} disabled={saving}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50">
          <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>

      {/* Company Information */}
      <div className="bg-card border border-border rounded-xl p-6 space-y-4">
        <h2 className="font-semibold flex items-center gap-2">
          <Settings className="w-4 h-4 text-blue-500" />
          Company Information
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-sm font-medium mb-1">Company Name</label>
            <input type="text" value={settings.companyName || ''}
              onChange={(e) => updateSetting('companyName', e.target.value)}
              className="w-full px-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium mb-1">Address</label>
            <textarea value={settings.address || ''} onChange={(e) => updateSetting('address', e.target.value)}
              rows={3} className="w-full px-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">GST Number</label>
            <input type="text" value={settings.gstNumber || ''}
              onChange={(e) => updateSetting('gstNumber', e.target.value)}
              className="w-full px-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Email</label>
            <input type="email" value={settings.email || ''}
              onChange={(e) => updateSetting('email', e.target.value)}
              className="w-full px-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Phone</label>
            <input type="text" value={settings.phone || ''}
              onChange={(e) => updateSetting('phone', e.target.value)}
              className="w-full px-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
        </div>
      </div>

      {/* Default Settings */}
      <div className="bg-card border border-border rounded-xl p-6 space-y-4">
        <h2 className="font-semibold flex items-center gap-2">
          <Settings className="w-4 h-4 text-emerald-500" />
          Default Configuration
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Default Currency</label>
            <select value={settings.currency || 'INR'}
              onChange={(e) => updateSetting('currency', e.target.value)}
              className="w-full px-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring">
              {['INR', 'USD', 'EUR', 'GBP', 'SGD', 'AED', 'JPY'].map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Default GST %</label>
            <select value={settings.defaultGst || '18'}
              onChange={(e) => updateSetting('defaultGst', e.target.value)}
              className="w-full px-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring">
              {['0', '5', '12', '18', '28'].map(r => (
                <option key={r} value={r}>{r}%</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium mb-1">Default Terms & Conditions</label>
            <textarea value={settings.defaultTerms || ''}
              onChange={(e) => updateSetting('defaultTerms', e.target.value)}
              rows={3} className="w-full px-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none" />
          </div>
        </div>
      </div>

      {/* Number Format Configuration */}
      <div className="bg-card border border-border rounded-xl p-6 space-y-4">
        <h2 className="font-semibold flex items-center gap-2">
          <Settings className="w-4 h-4 text-purple-500" />
          Number Formats
        </h2>
        <p className="text-sm text-muted-foreground">Use placeholders: {`{YYYY}`} for year, {`{MM}`} for month, {`{DD}`} for day, {`{NNNN}`} for sequential number</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Quotation Number Format</label>
            <input type="text" value={settings.quotationNumberFormat || 'QTN-{YYYY}-{MM}-{NNNN}'}
              onChange={(e) => updateSetting('quotationNumberFormat', e.target.value)}
              className="w-full px-3 py-2 bg-background border border-input rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Invoice Number Format</label>
            <input type="text" value={settings.invoiceNumberFormat || 'INV-{YYYY}-{MM}-{NNNN}'}
              onChange={(e) => updateSetting('invoiceNumberFormat', e.target.value)}
              className="w-full px-3 py-2 bg-background border border-input rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
        </div>
      </div>

      {/* User Management */}
      <div className="bg-card border border-border rounded-xl p-6 space-y-4">
        <h2 className="font-semibold flex items-center gap-2">
          <Settings className="w-4 h-4 text-amber-500" />
          User Management
        </h2>
        <p className="text-sm text-muted-foreground">Login credentials for your team members.</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50 border-b border-border">
                <th className="text-left py-2 px-3 font-medium text-muted-foreground">Username</th>
                <th className="text-left py-2 px-3 font-medium text-muted-foreground">Name</th>
                <th className="text-left py-2 px-3 font-medium text-muted-foreground">Role</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border/50">
                <td className="py-2 px-3 font-mono text-xs">admin</td>
                <td className="py-2 px-3">Administrator</td>
                <td className="py-2 px-3"><span className="px-2 py-0.5 bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300 rounded-full text-xs font-medium">admin</span></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground">To add more users, contact your system administrator. Default password: admin123</p>
      </div>
    </div>
  );
}
