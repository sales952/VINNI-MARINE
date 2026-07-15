'use client';

import { useState, useEffect } from 'react';
import { X, Search, Filter, ArrowUpDown, DollarSign, TrendingUp, Ship, Users, Clock, CheckCircle, FileText } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils';

interface PriceHistoryItem {
  itemId: number;
  productId: number;
  productCode: string;
  productName: string;
  description: string;
  unit: string;
  hsnCode: string;
  quantity: number;
  rate: number;
  discount: number;
  gstRate: number;
  amount: number;
  taxAmount: number;
  total: number;
  quotationId?: number;
  quotationNumber?: string;
  invoiceId?: number;
  invoiceNumber?: string;
  date: string;
  currency: string;
  documentType?: 'quotation' | 'invoice';
  documentId?: number;
  documentNumber?: string;
  quotationStatus?: string;
  invoiceStatus?: string;
  customerId: number | null;
  customerName: string;
  vesselId: number | null;
  vesselName: string;
}

interface PriceStats {
  lastPrice: number;
  lowestPrice: number;
  highestPrice: number;
  averagePrice: number;
  mostRecentPrice: number;
  timesQuoted: number;
  timesSupplied: number;
  lastSuppliedPrice: number;
}

interface VesselHistoryItem {
  quantity: number;
  rate: number;
  unit: string;
  description: string;
  quotationNumber: string;
  date: string;
  currency: string;
  remarks: string;
  discount: number;
  total: number;
}

interface OtherVesselItem {
  quantity: number;
  rate: number;
  unit: string;
  description: string;
  quotationNumber: string;
  date: string;
  currency: string;
  vesselName: string;
  discount: number;
  total: number;
}

interface LastSuppliedPrice {
  rate: number;
  quantity: number;
  total: number;
  invoiceNumber: string;
  date: string;
  currency: string;
  customerName: string;
}

interface VesselPriceStat {
  vesselId: number;
  vesselName: string;
  timesQuoted: number;
  avgRate: number;
  minRate: number;
  maxRate: number;
  lastRate: number;
}

interface CustomerPriceStat {
  customerId: number;
  companyName: string;
  timesQuoted: number;
  avgRate: number;
  minRate: number;
  maxRate: number;
}

interface PriceHistoryData {
  history: PriceHistoryItem[];
  invoiceHistory: PriceHistoryItem[];
  combinedHistory: PriceHistoryItem[];
  stats: PriceStats;
  sameVesselHistory: VesselHistoryItem[];
  otherVesselHistory: OtherVesselItem[];
  lastSuppliedPrice: LastSuppliedPrice | null;
  vesselStats: VesselPriceStat[];
  customerStats: CustomerPriceStat[];
  productMatches: any[];
  total: number;
  invoiceTotal: number;
}

interface PriceHistoryPopupProps {
  isOpen: boolean;
  onClose: () => void;
  productId: number | null;
  productName: string;
  vesselId?: number | null;
  customerId?: number | null;
  companyName?: string;
  currentCurrency?: string;
  onApplyPrice?: (data: {
    description?: string;
    rate: number;
    unit?: string;
    discount?: number;
    productCode?: string;
    hsnCode?: string;
    gstRate?: number;
  }) => void;
  onItemClick?: (item: PriceHistoryItem) => void;
}

export default function PriceHistoryPopup({
  isOpen,
  onClose,
  productId,
  productName,
  vesselId,
  customerId,
  companyName,
  currentCurrency,
  onApplyPrice,
  onItemClick,
}: PriceHistoryPopupProps) {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PriceHistoryData | null>(null);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'vessel' | 'other' | 'customer' | 'invoices' | 'stats'>('all');
  const [filterVesselId, setFilterVesselId] = useState<string>(vesselId?.toString() || '');
  const [filterCustomerId, setFilterCustomerId] = useState<string>(customerId?.toString() || '');
  const [filterCurrency, setFilterCurrency] = useState<string>(currentCurrency || '');
  const [filterFromDate, setFilterFromDate] = useState('');
  const [filterToDate, setFilterToDate] = useState('');
  const [applyingItem, setApplyingItem] = useState<number | null>(null);

  useEffect(() => {
    if (isOpen && (productId || productName)) {
      fetchPriceHistory();
    }
  }, [isOpen, productId, productName]);

  async function fetchPriceHistory() {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (productId) params.set('productId', productId.toString());
      if (productName) params.set('productName', productName);
      if (filterVesselId) params.set('vesselId', filterVesselId);
      if (filterCustomerId) params.set('customerId', filterCustomerId);
      if (activeTab === 'invoices') params.set('invoicesOnly', 'true');
      if (filterCurrency) params.set('currency', filterCurrency);
      if (filterFromDate) params.set('fromDate', filterFromDate);
      if (filterToDate) params.set('toDate', filterToDate);

      const res = await fetch(`/api/quotations/price-history?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setData(json.data);
      } else {
        setError(json.error || 'Failed to load price history');
      }
    } catch {
      setError('Network error');
    }
    finally { setLoading(false); }
  }

  function handleApplyPrice(item: PriceHistoryItem) {
    if (onApplyPrice) {
      setApplyingItem(item.itemId);
      onApplyPrice({
        description: item.description || item.productName,
        rate: item.rate,
        unit: item.unit,
        discount: item.discount,
        productCode: item.productCode,
        hsnCode: item.hsnCode,
        gstRate: item.gstRate,
      });
      // Auto-close after applying
      setTimeout(() => { onClose(); setApplyingItem(null); }, 300);
    }
  }

  function handleApplyVesselPrice(item: VesselHistoryItem) {
    if (onApplyPrice) {
      onApplyPrice({
        description: item.description,
        rate: item.rate,
        unit: item.unit,
        discount: item.discount,
      });
      onClose();
    }
  }

  function handleApplyOtherPrice(item: OtherVesselItem) {
    if (onApplyPrice) {
      onApplyPrice({
        description: item.description,
        rate: item.rate,
        unit: item.unit,
        discount: item.discount,
      });
      onClose();
    }
  }

  function handleRowClick(item: PriceHistoryItem) {
    handleApplyPrice(item);
  }

  function handleViewDetails(item: PriceHistoryItem) {
    const docType = item.documentType || 'quotation';
    const docId = item.documentId || item.quotationId || item.invoiceId;
    if (docId) {
      const path = docType === 'invoice' ? `/invoices/${docId}` : `/quotations/${docId}`;
      window.open(path, '_blank');
    }
  }

  if (!isOpen) return null;

  const displayCurrency = (item: any) => item.currency || currentCurrency || 'INR';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-card border border-border rounded-2xl w-full max-w-5xl max-h-[85vh] shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-blue-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">Price Intelligence</h2>
              <p className="text-xs text-muted-foreground">
                {productName || productId ? `Product: ${productName || `ID #${productId}`}` : ''}
                {companyName ? ` • ${companyName}` : ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={fetchPriceHistory} disabled={loading}
              className="px-3 py-1.5 text-xs rounded-lg bg-muted hover:bg-muted/80 transition-colors disabled:opacity-50">
              {loading ? 'Loading...' : 'Refresh'}
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {/* Left Sidebar - Filters & Tabs */}
          <div className="w-60 border-r border-border p-4 space-y-4 overflow-y-auto shrink-0">
            {/* Quick Filter Chips */}
            <div>
              <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-2 block">Quick Filters</label>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => {
                    const newVal = activeTab === 'vessel' && filterVesselId ? '' : (vesselId?.toString() || '');
                    setFilterVesselId(newVal);
                    setActiveTab('vessel');
                    fetchPriceHistory();
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-medium transition-colors ${
                    activeTab === 'vessel' && filterVesselId
                      ? 'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-300'
                      : 'bg-muted hover:bg-muted/80 text-muted-foreground'
                  }`}>
                  <Ship className="w-3 h-3 inline-block mr-1" />
                  Same Vessel
                </button>
                <button
                  onClick={() => {
                    if (!customerId) return;
                    setActiveTab('customer');
                    setFilterCustomerId(customerId.toString());
                    setFilterVesselId('');
                    fetchPriceHistory();
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-medium transition-colors ${
                    activeTab === 'customer'
                      ? 'bg-purple-100 text-purple-700 ring-1 ring-purple-300'
                      : 'bg-muted hover:bg-muted/80 text-muted-foreground'
                  }`}>
                  <Users className="w-3 h-3 inline-block mr-1" />
                  Same Customer
                </button>
                <button
                  onClick={() => {
                    setActiveTab('other');
                    setFilterVesselId(vesselId?.toString() || '');
                    setFilterCustomerId('');
                    fetchPriceHistory();
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-medium transition-colors ${
                    activeTab === 'other'
                      ? 'bg-amber-100 text-amber-700 ring-1 ring-amber-300'
                      : 'bg-muted hover:bg-muted/80 text-muted-foreground'
                  }`}>
                  <Users className="w-3 h-3 inline-block mr-1" />
                  Other Vessels
                </button>
                <button
                  onClick={() => {
                    setActiveTab('invoices');
                    fetchPriceHistory();
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-medium transition-colors ${
                    activeTab === 'invoices'
                      ? 'bg-rose-100 text-rose-700 ring-1 ring-rose-300'
                      : 'bg-muted hover:bg-muted/80 text-muted-foreground'
                  }`}>
                  <FileText className="w-3 h-3 inline-block mr-1" />
                  Invoices Only
                </button>
              </div>
            </div>

            <div className="border-t border-border pt-3">
              <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Custom Filters</label>
              <div className="mt-2 space-y-2">
                <div>
                  <label className="text-[10px] text-muted-foreground">Vessel ID</label>
                  <input type="text" value={filterVesselId}
                    onChange={(e) => setFilterVesselId(e.target.value)}
                    placeholder="Filter by vessel..."
                    className="w-full px-2 py-1 bg-background border border-input rounded text-[11px] focus:outline-none focus:ring-1 focus:ring-ring" />
                </div>
                <div>
                  <label className="text-[10px] text-muted-foreground">Customer ID</label>
                  <input type="text" value={filterCustomerId}
                    onChange={(e) => setFilterCustomerId(e.target.value)}
                    placeholder="Filter by customer..."
                    className="w-full px-2 py-1 bg-background border border-input rounded text-[11px] focus:outline-none focus:ring-1 focus:ring-ring" />
                </div>
                <div>
                  <label className="text-[10px] text-muted-foreground">Currency</label>
                  <select value={filterCurrency}
                    onChange={(e) => setFilterCurrency(e.target.value)}
                    className="w-full px-2 py-1 bg-background border border-input rounded text-[11px] focus:outline-none focus:ring-1 focus:ring-ring">
                    <option value="">All Currencies</option>
                    <option value="INR">INR</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                    <option value="SGD">SGD</option>
                    <option value="AED">AED</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-muted-foreground">From Date</label>
                  <input type="date" value={filterFromDate}
                    onChange={(e) => setFilterFromDate(e.target.value)}
                    className="w-full px-2 py-1 bg-background border border-input rounded text-[11px] focus:outline-none focus:ring-1 focus:ring-ring" />
                </div>
                <div>
                  <label className="text-[10px] text-muted-foreground">To Date</label>
                  <input type="date" value={filterToDate}
                    onChange={(e) => setFilterToDate(e.target.value)}
                    className="w-full px-2 py-1 bg-background border border-input rounded text-[11px] focus:outline-none focus:ring-1 focus:ring-ring" />
                </div>
                <button onClick={fetchPriceHistory}
                  className="w-full flex items-center justify-center gap-1 px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-xs hover:opacity-90 transition-opacity">
                  <Filter className="w-3 h-3" /> Apply Filters
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="space-y-1">
              <button onClick={() => setActiveTab('stats')}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeTab === 'stats' ? 'bg-blue-100 text-blue-700' : 'hover:bg-muted'
                }`}>
                <DollarSign className="w-3.5 h-3.5" /> Price Stats
              </button>
              <button onClick={() => setActiveTab('all')}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeTab === 'all' ? 'bg-blue-100 text-blue-700' : 'hover:bg-muted'
                }`}>
                <Clock className="w-3.5 h-3.5" /> All History
                {data && <span className="ml-auto text-[10px] text-muted-foreground">{data.combinedHistory?.length || data.total}</span>}
              </button>
              <button onClick={() => setActiveTab('customer')}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeTab === 'customer' ? 'bg-purple-100 text-purple-700' : 'hover:bg-muted'
                }`}>
                <Users className="w-3.5 h-3.5" /> Same Customer
                {data && data.history.filter((h: any) => h.customerId == customerId).length > 0 && (
                  <span className="ml-auto text-[10px] text-muted-foreground">{data.history.filter((h: any) => h.customerId == customerId).length}</span>
                )}
              </button>
              <button onClick={() => setActiveTab('vessel')}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeTab === 'vessel' ? 'bg-emerald-100 text-emerald-700' : 'hover:bg-muted'
                }`}>
                <Ship className="w-3.5 h-3.5" /> Same Vessel
                {data && data.sameVesselHistory.length > 0 && (
                  <span className="ml-auto text-[10px] text-muted-foreground">{data.sameVesselHistory.length}</span>
                )}
              </button>
              <button onClick={() => setActiveTab('other')}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeTab === 'other' ? 'bg-amber-100 text-amber-700' : 'hover:bg-muted'
                }`}>
                <Users className="w-3.5 h-3.5" /> Other Vessels
                {data && data.otherVesselHistory.length > 0 && (
                  <span className="ml-auto text-[10px] text-muted-foreground">{data.otherVesselHistory.length}</span>
                )}
              </button>
              <button onClick={() => setActiveTab('invoices')}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeTab === 'invoices' ? 'bg-rose-100 text-rose-700' : 'hover:bg-muted'
                }`}>
                <FileText className="w-3.5 h-3.5" /> Invoices Only
                {data && data.invoiceHistory?.length > 0 && (
                  <span className="ml-auto text-[10px] text-muted-foreground">{data.invoiceHistory.length}</span>
                )}
              </button>
            </div>
          </div>

          {/* Main Content */}
          <div className="flex-1 overflow-y-auto p-6">
            {loading ? (
              <div className="flex items-center justify-center h-40">
                <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
              </div>
            ) : error ? (
              <div className="flex items-center justify-center h-40 text-red-500 text-sm">{error}</div>
            ) : !data ? (
              <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">No data available</div>
            ) : (
              <>
                {/* PRICE STATS TAB */}
                {activeTab === 'stats' && (
                  <div className="space-y-6">
                    {/* Overall Stats */}
                    <div>
                      <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                        <DollarSign className="w-4 h-4 text-blue-500" />
                        Price Intelligence
                      </h3>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                        <div className="px-4 py-3 bg-gradient-to-br from-blue-50 to-blue-100/50 dark:from-blue-950/20 dark:to-blue-900/10 rounded-xl border border-blue-200/50">
                          <p className="text-[10px] font-medium text-blue-600 uppercase tracking-wider">Last Quoted Price</p>
                          <p className="text-lg font-bold mt-1">{formatCurrency(data.stats.lastPrice, currentCurrency)}</p>
                        </div>
                        <div className="px-4 py-3 bg-gradient-to-br from-green-50 to-green-100/50 dark:from-green-950/20 dark:to-green-900/10 rounded-xl border border-green-200/50">
                          <p className="text-[10px] font-medium text-green-600 uppercase tracking-wider">Lowest Price</p>
                          <p className="text-lg font-bold mt-1">{formatCurrency(data.stats.lowestPrice, currentCurrency)}</p>
                        </div>
                        <div className="px-4 py-3 bg-gradient-to-br from-red-50 to-red-100/50 dark:from-red-950/20 dark:to-red-900/10 rounded-xl border border-red-200/50">
                          <p className="text-[10px] font-medium text-red-600 uppercase tracking-wider">Highest Price</p>
                          <p className="text-lg font-bold mt-1">{formatCurrency(data.stats.highestPrice, currentCurrency)}</p>
                        </div>
                        <div className="px-4 py-3 bg-gradient-to-br from-purple-50 to-purple-100/50 dark:from-purple-950/20 dark:to-purple-900/10 rounded-xl border border-purple-200/50">
                          <p className="text-[10px] font-medium text-purple-600 uppercase tracking-wider">Average Price</p>
                          <p className="text-lg font-bold mt-1">{formatCurrency(data.stats.averagePrice, currentCurrency)}</p>
                        </div>
                        <div className="px-4 py-3 bg-gradient-to-br from-indigo-50 to-indigo-100/50 dark:from-indigo-950/20 dark:to-indigo-900/10 rounded-xl border border-indigo-200/50">
                          <p className="text-[10px] font-medium text-indigo-600 uppercase tracking-wider">Times Quoted</p>
                          <p className="text-lg font-bold mt-1">{data.stats.timesQuoted}</p>
                        </div>
                        <div className="px-4 py-3 bg-gradient-to-br from-teal-50 to-teal-100/50 dark:from-teal-950/20 dark:to-teal-900/10 rounded-xl border border-teal-200/50">
                          <p className="text-[10px] font-medium text-teal-600 uppercase tracking-wider">Times Supplied</p>
                          <p className="text-lg font-bold mt-1">{data.stats.timesSupplied}</p>
                        </div>
                        <div className="px-4 py-3 bg-gradient-to-br from-teal-50 to-teal-100/50 dark:from-teal-950/20 dark:to-teal-900/10 rounded-xl border border-teal-200/50">
                          <p className="text-[10px] font-medium text-teal-600 uppercase tracking-wider">Most Recent Price</p>
                          <p className="text-lg font-bold mt-1">{formatCurrency(data.stats.mostRecentPrice, currentCurrency)}</p>
                        </div>
                      </div>
                    </div>

                    {/* Last Supplied Price */}
                    {data.lastSuppliedPrice && (
                      <div>
                        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                          <CheckCircle className="w-4 h-4 text-emerald-500" />
                          Last Supplied Price
                        </h3>
                        <div className="px-4 py-3 bg-gradient-to-br from-emerald-50 to-emerald-100/50 dark:from-emerald-950/20 dark:to-emerald-900/10 rounded-xl border border-emerald-200/50">
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                            <div>
                              <p className="text-[10px] text-emerald-600">Rate</p>
                              <p className="text-lg font-bold">{formatCurrency(data.lastSuppliedPrice.rate, data.lastSuppliedPrice.currency)}</p>
                            </div>
                            <div>
                              <p className="text-[10px] text-emerald-600">Invoice</p>
                              <p className="font-medium text-sm">{data.lastSuppliedPrice.invoiceNumber}</p>
                            </div>
                            <div>
                              <p className="text-[10px] text-emerald-600">Date</p>
                              <p className="font-medium text-sm">{formatDate(data.lastSuppliedPrice.date)}</p>
                            </div>
                            <div>
                              <p className="text-[10px] text-emerald-600">Customer</p>
                              <p className="font-medium text-sm">{data.lastSuppliedPrice.customerName}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Per-Vessel Stats */}
                    {data.vesselStats.length > 0 && (
                      <div>
                        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                          <Ship className="w-4 h-4 text-blue-500" />
                          Per-Vessel Price Summary
                        </h3>
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="bg-muted/50 border-b border-border">
                                <th className="text-left py-2 px-3 font-medium text-muted-foreground">Vessel</th>
                                <th className="text-right py-2 px-3 font-medium text-muted-foreground">Times Quoted</th>
                                <th className="text-right py-2 px-3 font-medium text-muted-foreground">Last Rate</th>
                                <th className="text-right py-2 px-3 font-medium text-muted-foreground">Avg Rate</th>
                                <th className="text-right py-2 px-3 font-medium text-muted-foreground">Min</th>
                                <th className="text-right py-2 px-3 font-medium text-muted-foreground">Max</th>
                              </tr>
                            </thead>
                            <tbody>
                              {data.vesselStats.map((vs, idx) => (
                                <tr key={idx} className="border-b border-border/30 hover:bg-muted/30">
                                  <td className="py-2 px-3 font-medium">{vs.vesselName}</td>
                                  <td className="py-2 px-3 text-right">{vs.timesQuoted}</td>
                                  <td className="py-2 px-3 text-right font-medium">{formatCurrency(vs.lastRate, currentCurrency)}</td>
                                  <td className="py-2 px-3 text-right">{formatCurrency(vs.avgRate, currentCurrency)}</td>
                                  <td className="py-2 px-3 text-right text-green-600">{formatCurrency(vs.minRate, currentCurrency)}</td>
                                  <td className="py-2 px-3 text-right text-red-600">{formatCurrency(vs.maxRate, currentCurrency)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* Per-Customer Stats */}
                    {data.customerStats.length > 0 && (
                      <div>
                        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                          <Users className="w-4 h-4 text-purple-500" />
                          Per-Customer Price Summary
                        </h3>
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="bg-muted/50 border-b border-border">
                                <th className="text-left py-2 px-3 font-medium text-muted-foreground">Customer</th>
                                <th className="text-right py-2 px-3 font-medium text-muted-foreground">Times Quoted</th>
                                <th className="text-right py-2 px-3 font-medium text-muted-foreground">Avg Rate</th>
                                <th className="text-right py-2 px-3 font-medium text-muted-foreground">Min</th>
                                <th className="text-right py-2 px-3 font-medium text-muted-foreground">Max</th>
                              </tr>
                            </thead>
                            <tbody>
                              {data.customerStats.map((cs, idx) => (
                                <tr key={idx} className="border-b border-border/30 hover:bg-muted/30">
                                  <td className="py-2 px-3 font-medium">{cs.companyName}</td>
                                  <td className="py-2 px-3 text-right">{cs.timesQuoted}</td>
                                  <td className="py-2 px-3 text-right">{formatCurrency(cs.avgRate, currentCurrency)}</td>
                                  <td className="py-2 px-3 text-right text-green-600">{formatCurrency(cs.minRate, currentCurrency)}</td>
                                  <td className="py-2 px-3 text-right text-red-600">{formatCurrency(cs.maxRate, currentCurrency)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* ALL HISTORY TAB */}
                {activeTab === 'all' && (
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-semibold flex items-center gap-2">
                        <Clock className="w-4 h-4 text-blue-500" />
                        Complete Product History
                      </h3>
                      <span className="text-[10px] text-muted-foreground">{data.combinedHistory?.length || data.total} records</span>
                    </div>
                    {(!data.combinedHistory || data.combinedHistory.length === 0) ? (
                      <div className="text-center py-8 text-muted-foreground text-sm">No history found</div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="bg-muted/50 border-b border-border">
                              <th className="text-left py-2 px-2 font-medium text-muted-foreground">Type</th>
                              <th className="text-left py-2 px-2 font-medium text-muted-foreground">Doc #</th>
                              <th className="text-left py-2 px-2 font-medium text-muted-foreground">Date</th>
                              <th className="text-left py-2 px-2 font-medium text-muted-foreground">Customer</th>
                              <th className="text-left py-2 px-2 font-medium text-muted-foreground">Vessel</th>
                              <th className="text-right py-2 px-2 font-medium text-muted-foreground">Qty</th>
                              <th className="text-center py-2 px-2 font-medium text-muted-foreground">Unit</th>
                              <th className="text-right py-2 px-2 font-medium text-muted-foreground">Rate</th>
                              <th className="text-right py-2 px-2 font-medium text-muted-foreground">Disc%</th>
                              <th className="text-right py-2 px-2 font-medium text-muted-foreground">Currency</th>
                              <th className="text-center py-2 px-2 font-medium text-muted-foreground">Status</th>
                              <th className="text-center py-2 px-2 font-medium text-muted-foreground w-20">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {data.combinedHistory.map((item, idx) => {
                              const isInvoice = item.documentType === 'invoice';
                              const status = isInvoice ? 'Invoiced' : (item.quotationStatus || 'Quoted');
                              return (
                                <tr key={`${item.documentType || 'q'}-${item.itemId || idx}`}
                                  className={`border-b border-border/30 transition-colors cursor-pointer ${
                                    applyingItem === item.itemId ? 'bg-blue-50/50' : 'hover:bg-muted/30'
                                  }`}
                                  onClick={(e) => {
                                    // Don't apply if clicking the view details button
                                    const target = e.target as HTMLElement;
                                    if (target.closest('.view-details-btn') || target.closest('.action-btn')) return;
                                    handleApplyPrice(item);
                                  }}>
                                  <td className="py-2 px-2">
                                    {isInvoice ? (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-rose-100 text-rose-700 rounded text-[9px] font-medium">
                                        <FileText className="w-2.5 h-2.5" /> INV
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded text-[9px] font-medium">
                                        <FileText className="w-2.5 h-2.5" /> QTN
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2 px-2 font-mono text-[10px] font-medium">{item.documentNumber || item.quotationNumber || item.invoiceNumber || '-'}</td>
                                  <td className="py-2 px-2 whitespace-nowrap">{formatDate(item.date)}</td>
                                  <td className="py-2 px-2">{item.customerName || '-'}</td>
                                  <td className="py-2 px-2">{item.vesselName || '-'}</td>
                                  <td className="py-2 px-2 text-right">{item.quantity}</td>
                                  <td className="py-2 px-2 text-center">{item.unit}</td>
                                  <td className="py-2 px-2 text-right font-medium">{formatCurrency(item.rate, displayCurrency(item))}</td>
                                  <td className="py-2 px-2 text-right">{item.discount || 0}%</td>
                                  <td className="py-2 px-2 text-right">{displayCurrency(item)}</td>
                                  <td className="py-2 px-2 text-center">
                                    <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium ${
                                      isInvoice ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                                    }`}>
                                      {isInvoice ? 'Invoiced' : 'Quoted'}
                                    </span>
                                  </td>
                                  <td className="py-2 px-2 text-center">
                                    <div className="flex items-center justify-center gap-1">
                                      <button
                                        onClick={(e) => { e.stopPropagation(); handleViewDetails(item); }}
                                        className="view-details-btn px-1.5 py-1 rounded text-[9px] font-medium bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground transition-colors">
                                        View Details
                                      </button>
                                      {onApplyPrice && (
                                        <button
                                          onClick={(e) => { e.stopPropagation(); handleApplyPrice(item); }}
                                          disabled={applyingItem === item.itemId}
                                          className={`action-btn px-1.5 py-1 rounded text-[9px] font-medium transition-all ${
                                            applyingItem === item.itemId
                                              ? 'bg-emerald-100 text-emerald-700'
                                              : 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                                          }`}>
                                          {applyingItem === item.itemId ? 'Applied' : 'Apply'}
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* SAME VESSEL TAB */}
                {activeTab === 'vessel' && (
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-semibold flex items-center gap-2">
                        <Ship className="w-4 h-4 text-emerald-500" />
                        Same Vessel History
                      </h3>
                      {data.sameVesselHistory.length > 0 && (
                        <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-full text-[10px] font-medium">
                          {data.sameVesselHistory.length} records
                        </span>
                      )}
                    </div>
                    {data.sameVesselHistory.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground text-sm">
                        {vesselId ? 'No previous quotations found for this vessel' : 'No vessel selected'}
                      </div>
                    ) : (
                      <>
                        <div className="px-4 py-2 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg mb-3">
                          <p className="text-xs text-blue-700 dark:text-blue-300 font-medium">
                            This product was previously quoted for this vessel. Use the prices below for reference.
                          </p>
                        </div>
                        <div className="space-y-2">
                        {data.sameVesselHistory.map((item, idx) => (
                          <div key={idx}
                            className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-emerald-50/50 to-transparent dark:from-emerald-950/10 border border-emerald-200/50 rounded-xl hover:bg-emerald-50/80 transition-colors">
                            <div className="flex-1 grid grid-cols-2 md:grid-cols-5 gap-3">
                              <div>
                                <p className="text-[10px] text-muted-foreground">Quotation</p>
                                <p className="text-sm font-medium">{item.quotationNumber}</p>
                              </div>
                              <div>
                                <p className="text-[10px] text-muted-foreground">Date</p>
                                <p className="text-sm">{formatDate(item.date)}</p>
                              </div>
                              <div>
                                <p className="text-[10px] text-muted-foreground">Qty</p>
                                <p className="text-sm">{item.quantity} {item.unit}</p>
                              </div>
                              <div>
                                <p className="text-[10px] text-muted-foreground">Rate</p>
                                <p className="text-sm font-bold">{formatCurrency(item.rate, item.currency)}</p>
                              </div>
                              <div>
                                <p className="text-[10px] text-muted-foreground">Remarks</p>
                                <p className="text-sm truncate">{item.remarks || '-'}</p>
                              </div>
                            </div>
                            {onApplyPrice && (
                              <button onClick={() => handleApplyVesselPrice(item)}
                                className="ml-3 px-2.5 py-1.5 bg-emerald-100 text-emerald-700 rounded-lg text-xs font-medium hover:bg-emerald-200 transition-colors shrink-0">
                                Apply
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                      </>
                    )}
                  </div>
                )}

                {/* OTHER VESSEL TAB */}
                {activeTab === 'other' && (
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-semibold flex items-center gap-2">
                        <Users className="w-4 h-4 text-amber-500" />
                        Other Vessels History
                      </h3>
                      {data.otherVesselHistory.length > 0 && (
                        <span className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full text-[10px] font-medium">
                          {data.otherVesselHistory.length} records
                        </span>
                      )}
                    </div>
                    {data.otherVesselHistory.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground text-sm">No data from other vessels</div>
                    ) : (
                      <div className="space-y-2">
                        {data.otherVesselHistory.map((item, idx) => (
                          <div key={idx}
                            className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-amber-50/50 to-transparent dark:from-amber-950/10 border border-amber-200/50 rounded-xl hover:bg-amber-50/80 transition-colors">
                            <div className="flex-1 grid grid-cols-2 md:grid-cols-5 gap-3">
                              <div>
                                <p className="text-[10px] text-muted-foreground">Vessel</p>
                                <p className="text-sm font-medium">{item.vesselName || 'Unknown'}</p>
                              </div>
                              <div>
                                <p className="text-[10px] text-muted-foreground">Quotation</p>
                                <p className="text-sm">{item.quotationNumber}</p>
                              </div>
                              <div>
                                <p className="text-[10px] text-muted-foreground">Date</p>
                                <p className="text-sm">{formatDate(item.date)}</p>
                              </div>
                              <div>
                                <p className="text-[10px] text-muted-foreground">Rate</p>
                                <p className="text-sm font-bold">{formatCurrency(item.rate, item.currency)}</p>
                              </div>
                              <div>
                                <p className="text-[10px] text-muted-foreground">Qty</p>
                                <p className="text-sm">{item.quantity} {item.unit}</p>
                              </div>
                            </div>
                            {onApplyPrice && (
                              <button onClick={() => handleApplyOtherPrice(item)}
                                className="ml-3 px-2.5 py-1.5 bg-amber-100 text-amber-700 rounded-lg text-xs font-medium hover:bg-amber-200 transition-colors shrink-0">
                                Apply
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* SAME CUSTOMER TAB */}
                {activeTab === 'customer' && (
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-semibold flex items-center gap-2">
                        <Users className="w-4 h-4 text-purple-500" />
                        Same Customer History
                      </h3>
                      {(() => {
                        const customerItems = [
                          ...data.history.filter((h: any) => h.customerId == customerId).map((h: any) => ({ ...h, documentType: 'quotation' as const, documentId: h.quotationId, documentNumber: h.quotationNumber })),
                          ...(data.invoiceHistory || []).filter((h: any) => h.customerId == customerId).map((h: any) => ({ ...h, documentType: 'invoice' as const, documentId: h.invoiceId, documentNumber: h.invoiceNumber })),
                        ];
                        return customerItems.length > 0 && (
                          <span className="px-2 py-0.5 bg-purple-100 text-purple-700 rounded-full text-[10px] font-medium">{customerItems.length} records</span>
                        );
                      })()}
                    </div>
                    {(() => {
                      const customerItems = [
                        ...data.history.filter((h: any) => h.customerId == customerId).map((h: any) => ({ ...h, documentType: 'quotation' as const, documentId: h.quotationId, documentNumber: h.quotationNumber })),
                        ...(data.invoiceHistory || []).filter((h: any) => h.customerId == customerId).map((h: any) => ({ ...h, documentType: 'invoice' as const, documentId: h.invoiceId, documentNumber: h.invoiceNumber })),
                      ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
                      return customerItems.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground text-sm">No history found for this customer</div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="bg-muted/50 border-b border-border">
                                <th className="text-left py-2 px-2 font-medium text-muted-foreground">Type</th>
                                <th className="text-left py-2 px-2 font-medium text-muted-foreground">Doc #</th>
                                <th className="text-left py-2 px-2 font-medium text-muted-foreground">Vessel</th>
                                <th className="text-left py-2 px-2 font-medium text-muted-foreground">Date</th>
                                <th className="text-right py-2 px-2 font-medium text-muted-foreground">Qty</th>
                                <th className="text-right py-2 px-2 font-medium text-muted-foreground">Rate</th>
                                <th className="text-right py-2 px-2 font-medium text-muted-foreground">Currency</th>
                                <th className="text-center py-2 px-2 font-medium text-muted-foreground">Status</th>
                                <th className="text-center py-2 px-2 font-medium text-muted-foreground">Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {customerItems.map((item, idx) => (
                                <tr key={`cust-${item.documentType}-${item.itemId || idx}`}
                                  className="border-b border-border/30 hover:bg-muted/30 transition-colors cursor-pointer"
                                  onClick={(e) => {
                                    if ((e.target as HTMLElement).closest('.view-details-btn') || (e.target as HTMLElement).closest('.action-btn')) return;
                                    handleApplyPrice(item);
                                  }}>
                                  <td className="py-2 px-2">
                                    {item.documentType === 'invoice' ? (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-rose-100 text-rose-700 rounded text-[9px] font-medium">
                                        <FileText className="w-2.5 h-2.5" /> INV
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded text-[9px] font-medium">
                                        <FileText className="w-2.5 h-2.5" /> QTN
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2 px-2 font-mono text-[10px] font-medium">{item.documentNumber}</td>
                                  <td className="py-2 px-2">{item.vesselName || '-'}</td>
                                  <td className="py-2 px-2 whitespace-nowrap">{formatDate(item.date)}</td>
                                  <td className="py-2 px-2 text-right">{item.quantity}</td>
                                  <td className="py-2 px-2 text-right font-medium">{formatCurrency(item.rate, displayCurrency(item))}</td>
                                  <td className="py-2 px-2 text-right">{displayCurrency(item)}</td>
                                  <td className="py-2 px-2 text-center">
                                    <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium ${
                                      item.documentType === 'invoice' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                                    }`}>
                                      {item.documentType === 'invoice' ? 'Invoiced' : 'Quoted'}
                                    </span>
                                  </td>
                                  <td className="py-2 px-2 text-center">
                                    <div className="flex items-center justify-center gap-1">
                                      <button
                                        onClick={(e) => { e.stopPropagation(); handleViewDetails(item); }}
                                        className="view-details-btn px-1.5 py-1 rounded text-[9px] font-medium bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground transition-colors">
                                        View Details
                                      </button>
                                      {onApplyPrice && (
                                        <button
                                          onClick={(e) => { e.stopPropagation(); handleApplyPrice(item); }}
                                          disabled={applyingItem === item.itemId}
                                          className={`action-btn px-1.5 py-1 rounded text-[9px] font-medium transition-all ${
                                            applyingItem === item.itemId
                                              ? 'bg-emerald-100 text-emerald-700'
                                              : 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                                          }`}>
                                          {applyingItem === item.itemId ? 'Applied' : 'Apply'}
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* INVOICES ONLY TAB */}
                {activeTab === 'invoices' && (
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-semibold flex items-center gap-2">
                        <FileText className="w-4 h-4 text-rose-500" />
                        Invoiced History
                      </h3>
                      {data.invoiceHistory?.length > 0 && (
                        <span className="px-2 py-0.5 bg-rose-100 text-rose-700 rounded-full text-[10px] font-medium">
                          {data.invoiceHistory.length} records
                        </span>
                      )}
                    </div>
                    {!data.invoiceHistory || data.invoiceHistory.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground text-sm">No invoiced history found for this product</div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="bg-muted/50 border-b border-border">
                              <th className="text-left py-2 px-2 font-medium text-muted-foreground">Invoice #</th>
                              <th className="text-left py-2 px-2 font-medium text-muted-foreground">Date</th>
                              <th className="text-left py-2 px-2 font-medium text-muted-foreground">Customer</th>
                              <th className="text-left py-2 px-2 font-medium text-muted-foreground">Vessel</th>
                              <th className="text-right py-2 px-2 font-medium text-muted-foreground">Qty</th>
                              <th className="text-center py-2 px-2 font-medium text-muted-foreground">Unit</th>
                              <th className="text-right py-2 px-2 font-medium text-muted-foreground">Rate</th>
                              <th className="text-right py-2 px-2 font-medium text-muted-foreground">Currency</th>
                              <th className="text-center py-2 px-2 font-medium text-muted-foreground">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {data.invoiceHistory.map((item, idx) => (
                              <tr key={`inv-${item.itemId || idx}`}
                                className="border-b border-border/30 hover:bg-muted/30 transition-colors cursor-pointer"
                                onClick={(e) => {
                                  if ((e.target as HTMLElement).closest('.view-details-btn') || (e.target as HTMLElement).closest('.action-btn')) return;
                                  handleApplyPrice(item);
                                }}>
                                <td className="py-2 px-2 font-mono text-[10px] font-medium">{item.invoiceNumber || item.documentNumber || '-'}</td>
                                <td className="py-2 px-2 whitespace-nowrap">{formatDate(item.date)}</td>
                                <td className="py-2 px-2">{item.customerName || '-'}</td>
                                <td className="py-2 px-2">{item.vesselName || '-'}</td>
                                <td className="py-2 px-2 text-right">{item.quantity}</td>
                                <td className="py-2 px-2 text-center">{item.unit}</td>
                                <td className="py-2 px-2 text-right font-medium">{formatCurrency(item.rate, displayCurrency(item))}</td>
                                <td className="py-2 px-2 text-right">{displayCurrency(item)}</td>
                                <td className="py-2 px-2 text-center">
                                    <div className="flex items-center justify-center gap-1">
                                      <button
                                        onClick={(e) => { e.stopPropagation(); handleViewDetails(item); }}
                                        className="view-details-btn px-1.5 py-1 rounded text-[9px] font-medium bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground transition-colors">
                                        View Details
                                      </button>
                                      {onApplyPrice && (
                                        <button
                                          onClick={(e) => { e.stopPropagation(); handleApplyPrice(item); }}
                                          disabled={applyingItem === item.itemId}
                                          className={`action-btn px-1.5 py-1 rounded text-[9px] font-medium transition-all ${
                                            applyingItem === item.itemId
                                              ? 'bg-emerald-100 text-emerald-700'
                                              : 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                                          }`}>
                                          {applyingItem === item.itemId ? 'Applied' : 'Apply'}
                                        </button>
                                      )}
                                    </div>
                                  </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
