'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Package, Users, Ship, Truck, FileText, Receipt, IndianRupee, 
  TrendingUp, Activity, Clock, CheckCircle, Upload
} from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils';

export default function DashboardPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';

  useEffect(() => {
    fetchDashboard();
  }, []);

  async function fetchDashboard() {
    try {
      const res = await fetch('/api/dashboard/enhanced', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) setData(json.data);
    } catch { console.error('Failed to load dashboard'); }
    finally { setLoading(false); }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-[#c8a84e]/30 border-t-[#c8a84e] rounded-full animate-spin" />
      </div>
    );
  }

  const d = data || {};

  const mainCards = [
    { label: 'Products', value: d.counts?.products || 0, icon: Package, color: 'from-[#0f1b2d] to-[#1a2744]', bg: 'bg-[#f0e8c6]/30 dark:bg-navy-800/50', href: '/products' },
    { label: 'Customers', value: d.counts?.customers || 0, icon: Users, color: 'from-emerald-600 to-emerald-700', bg: 'bg-emerald-50 dark:bg-emerald-950/30', href: '/customers' },
    { label: 'Vessels', value: d.counts?.vessels || 0, icon: Ship, color: 'from-[#1a7a8a] to-[#146270]', bg: 'bg-cyan-50 dark:bg-cyan-950/30', href: '/vessels' },
    { label: 'Suppliers', value: d.counts?.suppliers || 0, icon: Truck, color: 'from-purple-600 to-purple-700', bg: 'bg-purple-50 dark:bg-purple-950/30', href: '/suppliers' },
    { label: 'Quotations', value: d.counts?.quotations || 0, icon: FileText, color: 'from-[#c8a84e] to-[#b8943f]', bg: 'bg-amber-50 dark:bg-amber-950/30', href: '/quotations' },
    { label: 'Invoices', value: d.counts?.invoices || 0, icon: Receipt, color: 'from-rose-600 to-rose-700', bg: 'bg-rose-50 dark:bg-rose-950/30', href: '/invoices' },
  ];

  const todayCards = [
    { label: "Today's Quotes", value: d.todayQuotations || 0, total: formatCurrency(d.todayQuotationsTotal || 0), icon: FileText, color: 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-950/30' },
    { label: "Today's Invoices", value: d.todayInvoices || 0, total: formatCurrency(d.todayInvoicesTotal || 0), icon: Receipt, color: 'text-rose-600', bg: 'bg-rose-50 dark:bg-rose-950/30' },
    { label: 'Pending', value: d.pendingQuotations || 0, icon: Clock, color: 'text-orange-600', bg: 'bg-orange-50 dark:bg-orange-950/30' },
    { label: 'Confirmed', value: d.confirmedOrders || 0, icon: CheckCircle, color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-950/30' },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground mt-1 text-sm">Real-time overview of your marine supply business</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-emerald-700 text-white rounded-xl shadow-sm">
            <IndianRupee className="w-4 h-4" />
            <span className="font-bold">{formatCurrency(d.monthlySalesTotal || 0)}</span>
            <span className="text-xs text-white/70">This Month</span>
          </div>
          <button onClick={() => router.push('/quotations/new')}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-xl hover:opacity-90 transition-opacity">
            <Upload className="w-4 h-4" /> New Quotation
          </button>
        </div>
      </div>

      {/* Today's Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {todayCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className={`${card.bg} rounded-xl p-4 border border-border/60`}>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-muted-foreground">{card.label}</p>
                <Icon className={`w-4 h-4 ${card.color}`} />
              </div>
              <p className="text-2xl font-bold font-heading">{card.value}</p>
              {card.total && <p className="text-xs text-muted-foreground mt-0.5">{card.total}</p>}
            </div>
          );
        })}
      </div>

      {/* Main Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {mainCards.map((card) => {
          const Icon = card.icon;
          return (
            <button key={card.label} onClick={() => router.push(card.href)}
              className={`${card.bg} rounded-xl p-4 border border-border/60 hover:shadow-md transition-all duration-200 text-left`}>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${card.color} flex items-center justify-center shadow-sm`}>
                  <Icon className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{card.label}</p>
                  <p className="text-xl font-bold font-heading">{card.value}</p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Monthly Sales & Success Rate */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Sales */}
        <div className="bg-card border border-border rounded-xl p-5 lg:col-span-2">
          <h2 className="font-heading font-semibold mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-500" />
            Monthly Sales Trend
          </h2>
          <div className="space-y-3">
            {(d.salesTrend || []).length === 0 && <p className="text-sm text-muted-foreground">No sales data yet</p>}
            {(d.salesTrend || []).map((m: any) => {
              const maxTotal = Math.max(...(d.salesTrend || []).map((s: any) => s.totalSales), 1);
              const widthPercent = (m.totalSales / maxTotal) * 100;
              return (
                <div key={m.month} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{m.month}</span>
                    <span className="text-xs text-muted-foreground">{m.invoiceCount} invoices</span>
                    <span className="font-semibold">{formatCurrency(m.totalSales)}</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                    <div className="bg-gradient-to-r from-emerald-500 to-emerald-400 h-full rounded-full transition-all duration-500"
                      style={{ width: `${widthPercent}%` }} />
                  </div>
                  {m.totalProfit > 0 && (
                    <p className="text-[10px] text-emerald-600">Profit: {formatCurrency(m.totalProfit)}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Success Rate & Monthly Stats */}
        <div className="space-y-6">
          <div className="bg-card border border-border rounded-xl p-5 text-center">
            <h2 className="font-heading font-semibold mb-3">Quotation Success Rate</h2>
            <div className="relative w-24 h-24 mx-auto mb-3">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 36 36">
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--muted)" strokeWidth="3" />
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="#c8a84e" strokeWidth="3"
                  strokeDasharray={`${d.successRate || 0} ${100 - (d.successRate || 0)}`}
                  strokeLinecap="round" />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-2xl font-bold font-heading">{d.successRate || 0}%</span>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              {d.confirmedOrders || 0} converted out of {d.counts?.quotations || 0} total
            </p>
          </div>

          <div className="bg-card border border-border rounded-xl p-5">
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Monthly Sales</span>
                <span className="font-bold">{formatCurrency(d.monthlySalesTotal || 0)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Monthly Profit</span>
                <span className="font-bold text-emerald-600">{formatCurrency(d.monthlyProfit || 0)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Profit Margin</span>
                <span className="font-bold text-blue-600">
                  {d.monthlySalesTotal > 0 ? ((d.monthlyProfit / d.monthlySalesTotal) * 100).toFixed(1) : 0}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activity & Top Customers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Activity */}
        <div className="bg-card border border-border rounded-xl p-5">
          <h2 className="font-heading font-semibold mb-4 flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-500" />
            Recent Activity
          </h2>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {(d.recentActivity || []).length === 0 && <p className="text-sm text-muted-foreground">No activity yet</p>}
            {(d.recentActivity || []).map((log: any, idx: number) => (
              <div key={idx} className="flex items-start gap-3 py-2 border-b border-border/30 last:border-0">
                <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                  <Activity className="w-3.5 h-3.5 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs">
                    <span className="font-medium">{log.username}</span>
                    <span className="text-muted-foreground"> {log.action}</span>
                    {log.entityType && <span className="text-muted-foreground"> on {log.entityType}</span>}
                  </p>
                  <p className="text-[10px] text-muted-foreground">{formatDate(log.createdAt)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Top Customers */}
        <div className="bg-card border border-border rounded-xl p-5">
          <h2 className="font-heading font-semibold mb-4 flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-500" />
            Top Customers
          </h2>
          <div className="space-y-3">
            {(d.topCustomers || []).length === 0 && <p className="text-sm text-muted-foreground">No customers yet</p>}
            {(d.topCustomers || []).map((c: any, idx: number) => (
              <div key={c.id} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-xs font-medium">
                    {idx + 1}
                  </span>
                  <div>
                    <p className="text-sm font-medium">{c.companyName}</p>
                    <p className="text-xs text-muted-foreground">{c.quotationCount} quotations</p>
                  </div>
                </div>
                <span className="text-sm font-semibold">{formatCurrency(c.totalValue)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent RFQ Imports & Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent RFQs */}
        <div className="bg-card border border-border rounded-xl p-5">
          <h2 className="font-heading font-semibold mb-4 flex items-center gap-2">
            <Upload className="w-4 h-4 text-amber-500" />
            Recent RFQ Imports
          </h2>
          <div className="space-y-3">
            {(d.recentRfqs || []).length === 0 && <p className="text-sm text-muted-foreground">No RFQ imports yet</p>}
            {(d.recentRfqs || []).map((r: any) => (
              <div key={r.id} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                <div>
                  <p className="text-sm font-medium">{r.fileName}</p>
                  <p className="text-xs text-muted-foreground">
                    {r.itemsCount} items • {r.matchedCount} matched • {r.newProductCount} new
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs">
                    <span className="font-mono">{r.quotationNumber || 'N/A'}</span>
                  </p>
                  <p className="text-[10px] text-muted-foreground">{formatDate(r.createdAt)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Top Products */}
        <div className="bg-card border border-border rounded-xl p-5">
          <h2 className="font-heading font-semibold mb-4 flex items-center gap-2">
            <Package className="w-4 h-4 text-blue-500" />
            Top Products
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-2 font-medium text-muted-foreground font-heading">Product</th>
                  <th className="text-right py-2 font-medium text-muted-foreground font-heading">Quoted</th>
                  <th className="text-right py-2 font-medium text-muted-foreground font-heading">Qty</th>
                  <th className="text-right py-2 font-medium text-muted-foreground font-heading">Avg Rate</th>
                </tr>
              </thead>
              <tbody>
                {(d.topProducts || []).length === 0 && (
                  <tr><td colSpan={4} className="text-center py-4 text-muted-foreground">No products quoted yet</td></tr>
                )}
                {(d.topProducts || []).map((p: any, idx: number) => (
                  <tr key={idx} className="border-b border-border/50">
                    <td className="py-2">
                      <p className="font-medium text-xs">{p.productName}</p>
                      <p className="text-[10px] text-muted-foreground font-mono">{p.productCode}</p>
                    </td>
                    <td className="py-2 text-right">{p.timesQuoted}x</td>
                    <td className="py-2 text-right">{p.totalQuantity}</td>
                    <td className="py-2 text-right font-medium">{formatCurrency(p.avgRate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Brand Footer */}
      <div className="text-center py-4">
        <p className="text-xs text-muted-foreground">
          <span className="text-[#c8a84e]">★</span> V-Marine Services — RISING Group{' '}
          <span className="text-[#c8a84e]">★</span>
        </p>
      </div>
    </div>
  );
}
