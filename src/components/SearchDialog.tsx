'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X, FileText, Receipt, Users, Ship, Package, Truck, Loader2 } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils';

interface SearchResult {
  results: {
    quotations?: any[];
    invoices?: any[];
    customers?: any[];
    vessels?: any[];
    products?: any[];
    quotationItems?: any[];
    invoiceItems?: any[];
  };
  total: number;
}

export default function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
  const debounceRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    if (open && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults(null);
    }
  }, [open]);

  const doSearch = useCallback(async (q: string) => {
    if (!q || q.length < 1) { setResults(null); return; }
    setLoading(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}&limit=8`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) setResults(json.data);
    } catch {} finally { setLoading(false); }
  }, [token]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (query.length >= 1) {
      debounceRef.current = setTimeout(() => doSearch(query), 200);
    } else {
      setResults(null);
    }
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query, doSearch]);

  function navigateTo(path: string) {
    router.push(path);
    onClose();
  }

  function getIcon(type: string) {
    switch (type) {
      case 'quotation': return <FileText className="w-4 h-4 text-amber-500" />;
      case 'invoice': return <Receipt className="w-4 h-4 text-rose-500" />;
      case 'customer': return <Users className="w-4 h-4 text-emerald-500" />;
      case 'vessel': return <Ship className="w-4 h-4 text-cyan-500" />;
      case 'product': return <Package className="w-4 h-4 text-blue-500" />;
      default: return <Search className="w-4 h-4 text-muted-foreground" />;
    }
  }

  const hasResults = results && results.total > 0;
  const allResults: any = results?.results || {};

  if (!open) return null;

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      
      {/* Dialog */}
      <div className="fixed top-[15%] left-1/2 -translate-x-1/2 z-50 w-full max-w-2xl mx-4">
        <div className="bg-card border border-border rounded-2xl shadow-2xl overflow-hidden">
          {/* Search Input */}
          <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
            <Search className="w-5 h-5 text-muted-foreground flex-shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search quotations, invoices, customers, vessels, products, item codes..."
              className="flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground/60"
              onKeyDown={(e) => {
                if (e.key === 'Escape') onClose();
              }}
            />
            {loading && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
            {query && (
              <button onClick={() => setQuery('')} className="p-1 rounded hover:bg-muted text-muted-foreground">
                <X className="w-4 h-4" />
              </button>
            )}
            <button onClick={onClose} className="text-xs text-muted-foreground border border-border rounded-lg px-2 py-1 hover:bg-muted">
              ESC
            </button>
          </div>

          {/* Results */}
          <div className="max-h-[60vh] overflow-y-auto p-2">
            {!hasResults && query.length >= 1 && !loading && (
              <div className="text-center py-12 text-muted-foreground">
                <Search className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p className="text-sm">No results found for "{query}"</p>
              </div>
            )}

            {!query && (
              <div className="text-center py-12 text-muted-foreground">
                <Search className="w-12 h-12 mx-auto mb-3 opacity-40" />
                <p className="text-sm">Type to search across all entities</p>
                <p className="text-xs mt-1">Search by name, code, number, description, or date</p>
              </div>
            )}

            {/* Quotations */}
            {allResults.quotations?.length > 0 && (
              <div className="mb-2">
                <p className="text-xs font-medium text-muted-foreground px-3 py-1.5 uppercase tracking-wider">Quotations</p>
                {allResults.quotations.map((q: any) => (
                  <button key={`q-${q.id}`} onClick={() => navigateTo(`/quotations/${q.id}`)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-muted/50 transition-colors text-left">
                    {getIcon('quotation')}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{q.quotationNumber}</p>
                      <p className="text-xs text-muted-foreground truncate">{q.customerName || 'N/A'} • {formatDate(q.date)}</p>
                    </div>
                    <span className="text-xs font-medium">{formatCurrency(q.grandTotal)}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                      q.status === 'draft' ? 'bg-gray-100 text-gray-600' :
                      q.status === 'sent' ? 'bg-blue-100 text-blue-700' :
                      q.status === 'converted' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-600'
                    }`}>{q.status}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Invoices */}
            {allResults.invoices?.length > 0 && (
              <div className="mb-2">
                <p className="text-xs font-medium text-muted-foreground px-3 py-1.5 uppercase tracking-wider">Invoices</p>
                {allResults.invoices.map((inv: any) => (
                  <button key={`inv-${inv.id}`} onClick={() => navigateTo(`/invoices/${inv.id}`)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-muted/50 transition-colors text-left">
                    {getIcon('invoice')}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{inv.invoiceNumber}</p>
                      <p className="text-xs text-muted-foreground truncate">{inv.customerName || 'N/A'} • {formatDate(inv.date)}</p>
                    </div>
                    <span className="text-xs font-medium">{formatCurrency(inv.grandTotal)}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Products */}
            {allResults.products?.length > 0 && (
              <div className="mb-2">
                <p className="text-xs font-medium text-muted-foreground px-3 py-1.5 uppercase tracking-wider">Products</p>
                {allResults.products.map((p: any) => (
                  <button key={`p-${p.id}`} onClick={() => navigateTo(`/products`)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-muted/50 transition-colors text-left">
                    {getIcon('product')}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{p.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{p.code} • {p.unit} • GST: {p.gstRate}%</p>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Customers */}
            {allResults.customers?.length > 0 && (
              <div className="mb-2">
                <p className="text-xs font-medium text-muted-foreground px-3 py-1.5 uppercase tracking-wider">Customers</p>
                {allResults.customers.map((c: any) => (
                  <button key={`c-${c.id}`} onClick={() => navigateTo(`/customers`)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-muted/50 transition-colors text-left">
                    {getIcon('customer')}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{c.companyName}</p>
                      <p className="text-xs text-muted-foreground truncate">{c.contactPerson || 'N/A'} • {c.email || 'N/A'}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Vessels */}
            {allResults.vessels?.length > 0 && (
              <div className="mb-2">
                <p className="text-xs font-medium text-muted-foreground px-3 py-1.5 uppercase tracking-wider">Vessels</p>
                {allResults.vessels.map((v: any) => (
                  <button key={`v-${v.id}`} onClick={() => navigateTo(`/vessels`)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-muted/50 transition-colors text-left">
                    {getIcon('vessel')}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{v.vesselName}</p>
                      <p className="text-xs text-muted-foreground truncate">{v.imoNumber || 'N/A'} • {v.shippingCompany || 'N/A'}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Item Codes - Quotation Items */}
            {allResults.quotationItems?.length > 0 && (
              <div className="mb-2">
                <p className="text-xs font-medium text-muted-foreground px-3 py-1.5 uppercase tracking-wider">Quotation Items</p>
                {allResults.quotationItems.map((qi: any, idx: number) => (
                  <button key={`qi-${idx}`} onClick={() => navigateTo(`/quotations/${qi.id}`)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-muted/50 transition-colors text-left">
                    <Package className="w-4 h-4 text-muted-foreground" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{qi.productName}</p>
                      <p className="text-xs text-muted-foreground truncate">{qi.productCode} • qty: {qi.quantity} • rate: {formatCurrency(qi.rate)}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Quick links when no results */}
            {!query && !results && (
              <div className="grid grid-cols-3 gap-2 p-3">
                {[
                  { label: 'New Quotation', href: '/quotations/new', icon: FileText },
                  { label: 'Products', href: '/products', icon: Package },
                  { label: 'Customers', href: '/customers', icon: Users },
                  { label: 'Quotations', href: '/quotations', icon: FileText },
                  { label: 'Invoices', href: '/invoices', icon: Receipt },
                  { label: 'Reports', href: '/reports', icon: Search },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button key={item.href} onClick={() => navigateTo(item.href)}
                      className="flex flex-col items-center gap-1.5 px-3 py-3 rounded-xl hover:bg-muted/50 transition-colors">
                      <Icon className="w-5 h-5 text-muted-foreground" />
                      <span className="text-xs font-medium text-muted-foreground">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          {query && results && (
            <div className="px-5 py-2.5 border-t border-border text-xs text-muted-foreground">
              {results.total} result{results.total !== 1 ? 's' : ''} found
            </div>
          )}
        </div>
      </div>
    </>
  );
}
