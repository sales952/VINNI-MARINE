'use client';

import { useState, useEffect } from 'react';
import { Search, BarChart3, FileText, Receipt, Users, Package, Download, Star } from 'lucide-react';
import { toast } from 'sonner';
import { formatCurrency, formatDate } from '@/lib/utils';

const REPORT_TYPES = [
  { value: 'quotations', label: 'Quotations', icon: FileText },
  { value: 'invoices', label: 'Invoices', icon: Receipt },
  { value: 'customers', label: 'Customers', icon: Users },
  { value: 'products', label: 'Products', icon: Package },
  { value: 'sales', label: 'Sales', icon: BarChart3 },
];

export default function ReportsPage() {
  const [type, setType] = useState('quotations');
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [data, setData] = useState<any[]>([]);
  const [totals, setTotals] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';

  useEffect(() => { fetchReport(); }, [type, fromDate, toDate]);

  async function fetchReport() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('type', type);
      if (search) params.set('search', search);
      if (fromDate) params.set('fromDate', fromDate);
      if (toDate) params.set('toDate', toDate);

      const res = await fetch(`/api/reports?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        if (type === 'sales') {
          setData(json.data.data || []);
          setTotals(json.data.totals || null);
        } else {
          setData(json.data || []);
          setTotals(null);
        }
      }
    } catch { toast.error('Failed to load report'); }
    finally { setLoading(false); }
  }

  function handleSearch() {
    fetchReport();
  }

  function handleExportCSV() {
    if (data.length === 0) { toast.error('No data to export'); return; }
    try {
      const headers = Object.keys(data[0]);
      const csv = [
        headers.join(','),
        ...data.map(row => headers.map(h => {
          const val = row[h];
          if (typeof val === 'number') return val.toFixed(2);
          if (typeof val === 'string' && val.includes(',')) return `"${val}"`;
          return val ?? '';
        }).join(','))
      ].join('\n');

      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${type}-report-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Report exported');
    } catch { toast.error('Failed to export'); }
  }

  const statusColors: Record<string, string> = {
    draft: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
    sent: 'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300',
    converted: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300',
    final: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300',
    cancelled: 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold tracking-tight text-[#0f1b2d] dark:text-gray-100">Reports</h1>
          <p className="text-muted-foreground mt-1 text-sm">Search, filter, and export reports</p>
        </div>
        <button onClick={handleExportCSV}
          className="flex items-center gap-2 px-4 py-2 bg-[#0f1b2d] text-white rounded-xl hover:bg-[#1a2744] transition-colors shadow-sm">
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      {/* Report Type Tabs */}
      <div className="flex flex-wrap gap-2">
        {REPORT_TYPES.map((rt) => {
          const Icon = rt.icon;
          return (
            <button key={rt.value}
              onClick={() => setType(rt.value)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                type === rt.value
                  ? 'bg-[#0f1b2d] text-white shadow-sm'
                  : 'bg-card border border-border text-muted-foreground hover:bg-muted'
              }`}>
              <Icon className="w-4 h-4" />
              {rt.label}
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="bg-card border border-border rounded-xl p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              className="w-full pl-10 pr-4 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#c8a84e]/50" />
          </div>
          <div>
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)}
              className="w-full px-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#c8a84e]/50" />
          </div>
          <div>
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)}
              className="w-full px-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#c8a84e]/50" />
          </div>
          <div>
            <button onClick={handleSearch}
              className="w-full px-4 py-2 bg-[#0f1b2d] text-white rounded-xl text-sm hover:bg-[#1a2744] transition-colors">
              Apply Filters
            </button>
          </div>
        </div>
      </div>

      {/* Sales Totals */}
      {totals && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Subtotal', value: totals.totalSubtotal, color: 'text-[#0f1b2d]' },
            { label: 'Total Discount', value: totals.totalDiscount, color: 'text-emerald-600' },
            { label: 'Total Tax', value: totals.totalTax, color: 'text-[#0f1b2d]' },
            { label: 'Grand Total', value: totals.totalGrand, color: 'text-[#c8a84e]' },
          ].map((t) => (
            <div key={t.label} className="bg-card border border-border rounded-xl p-4">
              <p className="text-xs text-muted-foreground">{t.label}</p>
              <p className={`text-lg font-bold font-heading ${t.color}`}>{formatCurrency(t.value)}</p>
            </div>
          ))}
        </div>
      )}

      {/* Data Table */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50 border-b border-border">
                {(type === 'quotations' || type === 'invoices') && <>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">#</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">Customer</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">Vessel</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">Date</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">Status</th>
                  <th className="text-right py-3 px-4 font-medium text-muted-foreground">Amount</th>
                </>}
                {type === 'customers' && <>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">Company</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">Contact</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">Email</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">Phone</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">GST</th>
                </>}
                {type === 'products' && <>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">Code</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">Name</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">Unit</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">HSN</th>
                  <th className="text-right py-3 px-4 font-medium text-muted-foreground">GST%</th>
                </>}
                {type === 'sales' && <>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">Invoice #</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">Customer</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">Date</th>
                  <th className="text-right py-3 px-4 font-medium text-muted-foreground">Subtotal</th>
                  <th className="text-right py-3 px-4 font-medium text-muted-foreground">Tax</th>
                  <th className="text-right py-3 px-4 font-medium text-muted-foreground">Total</th>
                </>}
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={6} className="text-center py-12 text-muted-foreground">Loading...</td></tr>}
              {!loading && data.length === 0 && (
                <tr><td colSpan={6} className="text-center py-12 text-muted-foreground">
                  <BarChart3 className="w-12 h-12 mx-auto mb-3 opacity-30" /> No data found
                </td></tr>
              )}

              {type === 'quotations' && data.map((r: any) => (
                <tr key={r.id} className="border-b border-border/50 hover:bg-muted/30">
                  <td className="py-3 px-4 font-mono text-xs">{r.quotationNumber}</td>
                  <td className="py-3 px-4">{r.customerName || '-'}</td>
                  <td className="py-3 px-4">{r.vesselName || '-'}</td>
                  <td className="py-3 px-4">{formatDate(r.date)}</td>
                  <td className="py-3 px-4"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[r.status] || ''}`}>{r.status}</span></td>
                  <td className="py-3 px-4 text-right font-medium">{formatCurrency(r.grandTotal)}</td>
                </tr>
              ))}

              {type === 'invoices' && data.map((r: any) => (
                <tr key={r.id} className="border-b border-border/50 hover:bg-muted/30">
                  <td className="py-3 px-4 font-mono text-xs">{r.invoiceNumber}</td>
                  <td className="py-3 px-4">{r.customerName || '-'}</td>
                  <td className="py-3 px-4">{r.vesselName || '-'}</td>
                  <td className="py-3 px-4">{formatDate(r.date)}</td>
                  <td className="py-3 px-4"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[r.status] || ''}`}>{r.status}</span></td>
                  <td className="py-3 px-4 text-right font-medium">{formatCurrency(r.grandTotal)}</td>
                </tr>
              ))}

              {type === 'customers' && data.map((r: any) => (
                <tr key={r.id} className="border-b border-border/50 hover:bg-muted/30">
                  <td className="py-3 px-4 font-medium">{r.companyName}</td>
                  <td className="py-3 px-4">{r.contactPerson || '-'}</td>
                  <td className="py-3 px-4">{r.email || '-'}</td>
                  <td className="py-3 px-4">{r.phone || '-'}</td>
                  <td className="py-3 px-4 font-mono text-xs">{r.gstNumber || '-'}</td>
                </tr>
              ))}

              {type === 'products' && data.map((r: any) => (
                <tr key={r.id} className="border-b border-border/50 hover:bg-muted/30">
                  <td className="py-3 px-4 font-mono text-xs">{r.code}</td>
                  <td className="py-3 px-4 font-medium">{r.name}</td>
                  <td className="py-3 px-4">{r.unit}</td>
                  <td className="py-3 px-4 font-mono text-xs">{r.hsnCode}</td>
                  <td className="py-3 px-4 text-right">{r.gstRate}%</td>
                </tr>
              ))}

              {type === 'sales' && data.map((r: any) => (
                <tr key={r.invoiceNumber} className="border-b border-border/50 hover:bg-muted/30">
                  <td className="py-3 px-4 font-mono text-xs">{r.invoiceNumber}</td>
                  <td className="py-3 px-4">{r.customerName || '-'}</td>
                  <td className="py-3 px-4">{formatDate(r.date)}</td>
                  <td className="py-3 px-4 text-right">{formatCurrency(r.subtotal)}</td>
                  <td className="py-3 px-4 text-right">{formatCurrency(r.taxTotal)}</td>
                  <td className="py-3 px-4 text-right font-medium">{formatCurrency(r.grandTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Brand Footer */}
      <div className="text-center py-2">
        <p className="text-[10px] text-muted-foreground">
          <span className="text-[#c8a84e]">★</span> V-Marine Services — RISING Group{' '}
          <span className="text-[#c8a84e]">★</span>
        </p>
      </div>
    </div>
  );
}
