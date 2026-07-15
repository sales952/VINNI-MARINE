'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { 
  ArrowLeft, Printer, FileDown, FileSpreadsheet, Copy, FileText, 
  Trash2, X, History, Globe, Search, Plus, BadgePercent, TrendingUp, Settings
} from 'lucide-react';
import { toast } from 'sonner';
import { formatCurrency, formatDate } from '@/lib/utils';
import PermanentDeleteModal from '@/components/PermanentDeleteModal';
import PriceHistoryPopup from '@/components/PriceHistoryPopup';

interface Customer { id: number; companyName: string; }
interface Vessel { id: number; vesselName: string; }
interface Product { id: number; code: string; name: string; description: string; unit: string; hsnCode: string; gstRate: number; purchaseCost: number; }

interface LineItem {
  id: string;
  productId: number | null;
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
  purchaseCost: number;
  profit: number;
  marginPercent: number;
}

interface AdditionalCharge {
  id: string;
  description: string;
  amount: number;
  currency: string;
  gstRate: number;
  taxAmount: number;
  remarks: string;
}

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'SGD', 'AED', 'JPY'];
const GST_RATES = [0, 5, 12, 18, 28];
const DEFAULT_CHARGES = [
  { description: 'Delivery Charges', amount: 0, currency: 'INR', gstRate: 18, taxAmount: 0, remarks: '' },
  { description: 'Transportation Charges', amount: 0, currency: 'INR', gstRate: 18, taxAmount: 0, remarks: '' },
  { description: 'Launch Charges', amount: 0, currency: 'INR', gstRate: 18, taxAmount: 0, remarks: '' },
  { description: 'Other', amount: 0, currency: 'INR', gstRate: 18, taxAmount: 0, remarks: '' },
];

export default function QuotationDetailPage() {
  const params = useParams();
  const router = useRouter();
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
  const user = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('user') || '{}') : {};
  const isAdmin = user.role === 'admin';

  const [quotation, setQuotation] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Header fields
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [vessels, setVessels] = useState<Vessel[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [vesselSearch, setVesselSearch] = useState('');
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [showVesselDropdown, setShowVesselDropdown] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [selectedVessel, setSelectedVessel] = useState<Vessel | null>(null);
  const [date, setDate] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [exchangeRate, setExchangeRate] = useState(1);
  const [remarks, setRemarks] = useState('');
  const [termsAndConditions, setTermsAndConditions] = useState('');
  const [showRevisions, setShowRevisions] = useState(false);
  const [revisionData, setRevisionData] = useState<any>(null);
  const [translating, setTranslating] = useState(false);
  const [targetLang, setTargetLang] = useState('ar');
  const [showDiscountPanel, setShowDiscountPanel] = useState(false);
  const [status, setStatus] = useState('');
  const [overallDiscountType, setOverallDiscountType] = useState<'percent' | 'fixed' | ''>('');
  const [overallDiscountValue, setOverallDiscountValue] = useState(0);
  const [showProfitPanel, setShowProfitPanel] = useState(false);
  const [exchangeRates, setExchangeRates] = useState<Record<string, number>>({});
  const [showPermanentDelete, setShowPermanentDelete] = useState(false);

  // Line items
  const [items, setItems] = useState<LineItem[]>([]);
  const [additionalCharges, setAdditionalCharges] = useState<AdditionalCharge[]>([]);

  // Product search
  const [showProductSuggestions, setShowProductSuggestions] = useState<string | null>(null);
  const [productSuggestions, setProductSuggestions] = useState<any[]>([]);
  const [productSearchValues, setProductSearchValues] = useState<Record<string, string>>({});
  const [showPricePopup, setShowPricePopup] = useState(false);
  const [pricePopupProduct, setPricePopupProduct] = useState<{ id: number | null; name: string } | null>(null);
  const [pricePopupForItem, setPricePopupForItem] = useState<string | null>(null);

  const customerRef = useRef<HTMLDivElement>(null);
  const vesselRef = useRef<HTMLDivElement>(null);

  const fetchQuotation = useCallback(async () => {
    try {
      const [qRes, custRes, vesRes, prodRes, ratesRes] = await Promise.all([
        fetch(`/api/quotations?id=${params.id}`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`/api/customers?search=`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`/api/vessels?search=`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`/api/products?search=`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`/api/exchange-rates`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);

      const [qJson, custJson, vesJson, prodJson, ratesJson] = await Promise.all([
        qRes.json(), custRes.json(), vesRes.json(), prodRes.json(), ratesRes.json()
      ]);

      if (qJson.success) {
        const q = qJson.data;
        setQuotation(q);
        setDate(q.date?.split('T')[0] || '');
        setRemarks(q.remarks || '');
        setTermsAndConditions(q.termsAndConditions || '');
        setCurrency(q.currency || 'INR');
        setExchangeRate(q.exchangeRate || 1);
        setOverallDiscountType(q.overallDiscountType || '');
        setOverallDiscountValue(q.overallDiscountValue || 0);
        setStatus(q.status || 'draft');

        // Set customer/vessel
        if (q.customerId && custJson.success) {
          const cust = custJson.data.find((c: any) => c.id === q.customerId);
          if (cust) setSelectedCustomer(cust);
        }
        if (q.vesselId && vesJson.success) {
          const ves = vesJson.data.find((v: any) => v.id === q.vesselId);
          if (ves) setSelectedVessel(ves);
        }

        // Set items
        setItems((q.items || []).map((i: any) => ({
          id: `item-${i.id || Math.random().toString(36).substring(7)}`,
          productId: i.productId,
          productCode: i.productCode || '',
          productName: i.productName || '',
          description: i.description || '',
          unit: i.unit || 'Nos',
          hsnCode: i.hsnCode || '',
          quantity: i.quantity || 1,
          rate: i.rate || 0,
          discount: i.discount || 0,
          gstRate: i.gstRate || 18,
          amount: i.amount || 0,
          taxAmount: i.taxAmount || 0,
          total: i.total || 0,
          purchaseCost: i.purchaseCost || 0,
          profit: i.profit || 0,
          marginPercent: i.marginPercent || 0,
        })));

        // Set additional charges
        setAdditionalCharges((q.additionalCharges || []).map((c: any) => ({
          id: `charge-${c.id || Math.random().toString(36).substring(7)}`,
          description: c.description || '',
          amount: c.amount || 0,
          currency: c.currency || 'INR',
          gstRate: c.gstRate || 18,
          taxAmount: c.taxAmount || 0,
          remarks: c.remarks || '',
        })));

        // Set search values for products
        const searchVals: Record<string, string> = {};
        (q.items || []).forEach((i: any, idx: number) => {
          const itemId = `item-${i.id || Math.random().toString(36).substring(7)}`;
          searchVals[itemId] = i.productCode || i.productName || '';
        });
        setProductSearchValues(searchVals);
      }

      if (custJson.success) setCustomers(custJson.data);
      if (vesJson.success) setVessels(vesJson.data);
      if (prodJson.success) setProducts(prodJson.data);
      if (ratesJson.success) {
        const rateMap: Record<string, number> = {};
        for (const r of ratesJson.data) rateMap[r.toCurrency] = r.rate;
        setExchangeRates(rateMap);
      }
    } catch { toast.error('Failed to load quotation'); }
    finally { setLoading(false); }
  }, [params.id, token]);

  useEffect(() => {
    if (params.id) fetchQuotation();
  }, [params.id, fetchQuotation]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (customerRef.current && !customerRef.current.contains(e.target as Node)) setShowCustomerDropdown(false);
      if (vesselRef.current && !vesselRef.current.contains(e.target as Node)) setShowVesselDropdown(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  async function fetchCustomers(search: string) {
    try {
      const res = await fetch(`/api/customers?search=${encodeURIComponent(search)}`, { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      if (json.success) setCustomers(json.data);
    } catch {}
  }

  async function fetchVessels(search: string) {
    try {
      const res = await fetch(`/api/vessels?search=${encodeURIComponent(search)}`, { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      if (json.success) setVessels(json.data);
    } catch {}
  }

  async function fetchProductSuggestions(search: string) {
    if (!search || search.length < 2) { setProductSuggestions([]); return; }
    try {
      const res = await fetch('/api/products/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ productName: search }),
      });
      const json = await res.json();
      if (json.success) setProductSuggestions(json.data);
    } catch {}
  }

  function recalculateItem(item: LineItem): LineItem {
    const qty = item.quantity || 0;
    const rate = item.rate || 0;
    const disc = item.discount || 0;
    const gst = item.gstRate || 0;
    const lineAmount = qty * rate;
    let discountAmt = (lineAmount * disc) / 100;
    const amount = lineAmount - discountAmt;
    const taxAmount = (amount * gst) / 100;
    const costTotal = (item.purchaseCost || 0) * qty;
    const profit = amount - costTotal;
    return {
      ...item,
      amount,
      taxAmount,
      total: amount + taxAmount,
      profit,
      marginPercent: amount > 0 ? (profit / amount) * 100 : 0,
    };
  }

  function updateItem(id: string, field: keyof LineItem, value: any) {
    setItems(prev => prev.map(item => {
      if (item.id !== id) return item;
      const updated = { ...item, [field]: value };

      if (field === 'productId' && value) {
        const product = products.find(p => p.id === value);
        if (product) {
          updated.productCode = product.code;
          updated.productName = product.name;
          updated.description = product.description;
          updated.unit = product.unit;
          updated.hsnCode = product.hsnCode;
          updated.gstRate = product.gstRate;
          updated.purchaseCost = product.purchaseCost || 0;
          setProductSearchValues(prev => ({ ...prev, [id]: product.code }));
          // Open price intelligence popup
          setPricePopupProduct({ id: product.id, name: product.name });
          setPricePopupForItem(id);
          setShowPricePopup(true);
          setShowProductSuggestions(null);
          setProductSuggestions([]);
        }
      }

      if (field === 'productCode') {
        setProductSearchValues(prev => ({ ...prev, [id]: value }));
        fetchProductSuggestions(value);
        setShowProductSuggestions(value ? id : null);
      }

      return recalculateItem(updated);
    }));
  }

  function selectProductSuggestion(itemId: string, product: any) {
    updateItem(itemId, 'productId', product.id);
  }

  function addItem() {
    const id = `new-${Math.random().toString(36).substring(7)}`;
    setItems([...items, {
      id, productId: null, productCode: '', productName: '', description: '',
      unit: 'Nos', hsnCode: '', quantity: 1, rate: 0, discount: 0,
      gstRate: 18, amount: 0, taxAmount: 0, total: 0, purchaseCost: 0, profit: 0, marginPercent: 0,
    }]);
    setProductSearchValues(prev => ({ ...prev, [id]: '' }));
  }

  function removeItem(id: string) {
    if (items.length <= 1) return;
    setItems(items.filter(i => i.id !== id));
  }

  function addAdditionalCharge(charge?: typeof DEFAULT_CHARGES[0]) {
    const chargeData = charge || { description: '', amount: 0, currency, gstRate: 18, taxAmount: 0, remarks: '' };
    setAdditionalCharges([...additionalCharges, {
      id: Math.random().toString(36).substring(7), ...chargeData,
    }]);
  }

  function updateAdditionalCharge(id: string, field: keyof AdditionalCharge, value: any) {
    setAdditionalCharges(prev => prev.map(c => {
      if (c.id !== id) return c;
      const updated = { ...c, [field]: value };
      updated.taxAmount = (updated.amount * updated.gstRate) / 100;
      return updated;
    }));
  }

  function removeAdditionalCharge(id: string) {
    setAdditionalCharges(additionalCharges.filter(c => c.id !== id));
  }

  // Calculations
  const subtotal = items.reduce((sum, i) => sum + (i.quantity * i.rate), 0);
  const itemDiscountTotal = items.reduce((sum, i) => {
    const lineAmount = i.quantity * i.rate;
    return sum + (lineAmount * i.discount) / 100;
  }, 0);
  const taxableTotal = items.reduce((sum, i) => sum + i.amount, 0);

  let overallDiscountAmount = 0;
  if (overallDiscountType === 'percent') overallDiscountAmount = (taxableTotal * overallDiscountValue) / 100;
  else if (overallDiscountType === 'fixed') overallDiscountAmount = overallDiscountValue;

  const afterOverallDiscount = taxableTotal - overallDiscountAmount;
  const taxTotal = items.reduce((sum, i) => sum + i.taxAmount, 0);
  const additionalChargesTotal = additionalCharges.reduce((sum, c) => sum + c.amount, 0);
  const additionalChargesTax = additionalCharges.reduce((sum, c) => sum + c.taxAmount, 0);
  const grandTotal = afterOverallDiscount + taxTotal + additionalChargesTotal + additionalChargesTax;
  const totalCost = items.reduce((sum, i) => sum + ((i.purchaseCost || 0) * i.quantity), 0);
  const profitTotal = items.reduce((sum, i) => sum + (i.profit || 0), 0);
  const marginPercent = taxableTotal > 0 ? (profitTotal / taxableTotal) * 100 : 0;

  async function handleDuplicate() {
    try {
      const res = await fetch(`/api/quotations?id=${params.id}`, { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      if (!json.success) return;
      const dup = { ...json.data };
      delete dup.id; delete dup.quotationNumber; delete dup.createdAt; delete dup.updatedAt; delete dup.revisions;
      dup.status = 'draft';
      const res2 = await fetch('/api/quotations', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(dup),
      });
      const json2 = await res2.json();
      if (json2.success) { toast.success('Quotation duplicated'); router.push(`/quotations/${json2.data.id}`); }
    } catch { toast.error('Failed to duplicate'); }
  }

  async function handleConvertToInvoice() {
    try {
      const res = await fetch('/api/invoices/convert', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ quotationId: Number(params.id) }),
      });
      const json = await res.json();
      if (json.success) { toast.success('Invoice created'); router.push(`/invoices/${json.data.id}`); }
      else { toast.error(json.error); }
    } catch { toast.error('Conversion failed'); }
  }

  async function handleSave(status?: string) {
    setSaving(true);
    try {
      const payload = {
        id: Number(params.id),
        customerId: selectedCustomer?.id || null,
        vesselId: selectedVessel?.id || null,
        date, currency, exchangeRate,
        baseCurrency: 'INR',
        remarks, termsAndConditions,
        status: status || 'draft',
        subtotal, discountTotal: itemDiscountTotal + overallDiscountAmount,
        overallDiscountType, overallDiscountValue,
        additionalChargesTotal,
        taxTotal, grandTotal,
        profitTotal, marginPercent,
        items: items.map(i => ({
          productId: i.productId, productCode: i.productCode, productName: i.productName,
          description: i.description, unit: i.unit, hsnCode: i.hsnCode,
          quantity: i.quantity, rate: i.rate,
          discount: i.discount, gstRate: i.gstRate,
          amount: i.amount, taxAmount: i.taxAmount, total: i.total,
          purchaseCost: i.purchaseCost, profit: i.profit, marginPercent: i.marginPercent,
        })),
        additionalCharges: additionalCharges.map(c => ({
          description: c.description, amount: c.amount, currency: c.currency,
          gstRate: c.gstRate, taxAmount: c.taxAmount, remarks: c.remarks,
        })),
      };

      const res = await fetch('/api/quotations', {
        method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success) {
        toast.success('Quotation saved');
        setEditing(false);
        fetchQuotation();
      } else { toast.error(json.error); }
    } catch { toast.error('Failed to save'); }
    finally { setSaving(false); }
  }

  async function handleCreateRevision() {
    setSaving(true);
    try {
      const payload = {
        id: Number(params.id),
        customerId: selectedCustomer?.id || null,
        vesselId: selectedVessel?.id || null,
        date, currency, exchangeRate,
        baseCurrency: 'INR',
        remarks, termsAndConditions,
        status: quotation?.status || 'draft',
        subtotal, discountTotal: itemDiscountTotal + overallDiscountAmount,
        overallDiscountType, overallDiscountValue,
        additionalChargesTotal, taxTotal, grandTotal,
        profitTotal, marginPercent,
        items: items.map(i => ({
          productId: i.productId, productCode: i.productCode, productName: i.productName,
          description: i.description, unit: i.unit, hsnCode: i.hsnCode,
          quantity: i.quantity, rate: i.rate,
          discount: i.discount, gstRate: i.gstRate,
          amount: i.amount, taxAmount: i.taxAmount, total: i.total,
          purchaseCost: i.purchaseCost, profit: i.profit, marginPercent: i.marginPercent,
        })),
        additionalCharges: additionalCharges.map(c => ({
          description: c.description, amount: c.amount, currency: c.currency,
          gstRate: c.gstRate, taxAmount: c.taxAmount, remarks: c.remarks,
        })),
        createRevision: true,
        revisionComment: `Revision created on ${new Date().toLocaleDateString()}`,
      };

      const res = await fetch('/api/quotations', {
        method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success) {
        toast.success('Revision created');
        setEditing(false);
        fetchQuotation();
      } else { toast.error(json.error); }
    } catch { toast.error('Failed to create revision'); }
    finally { setSaving(false); }
  }

  async function handleFinalizeQuotation() {
    setSaving(true);
    try {
      await fetch('/api/quotations', {
        method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          id: Number(params.id),
          customerId: selectedCustomer?.id || q.customerId,
          vesselId: selectedVessel?.id || q.vesselId,
          date, currency, exchangeRate: exchangeRate || q.exchangeRate,
          baseCurrency: 'INR', remarks, termsAndConditions,
          status: 'final',
          subtotal: subtotal || q.subtotal, discountTotal: (itemDiscountTotal + overallDiscountAmount) || q.discountTotal,
          additionalChargesTotal, taxTotal: taxTotal || q.taxTotal, grandTotal: grandTotal || q.grandTotal,
          items: (items.length > 0 ? items : (q.items || [])).map((i: any) => ({
            productId: i.productId, productCode: i.productCode || '', productName: i.productName || '',
            description: i.description || '', unit: i.unit || 'Nos', hsnCode: i.hsnCode || '',
            quantity: i.quantity || 1, rate: i.rate || 0, discount: i.discount || 0,
            gstRate: i.gstRate || 18, amount: i.amount || 0, taxAmount: i.taxAmount || 0, total: i.total || 0,
          })),
        }),
      });
      toast.success('Quotation marked as final');
      fetchQuotation();
    } catch { toast.error('Failed to finalize'); }
    finally { setSaving(false); }
  }

  function handlePrint() { window.print(); }

  function handleExportPDF() {
    try {
      const q = quotation;
      if (!q) return;
      const { default: jsPDF } = require('jspdf');
      require('jspdf-autotable');
      const doc = new jsPDF({ unit: 'mm', format: 'a4' });

      const brandNavy = [15, 27, 45] as const;
      const brandGold = [200, 168, 78] as const;
      const pageWidth = 210;
      const margin = 15;
      const contentWidth = pageWidth - 2 * margin;
      let yPos = 15;

      doc.setFontSize(7);
      doc.setTextColor(...brandGold);
      doc.text('★ RISING GROUP ★', pageWidth / 2, yPos, { align: 'center' });
      yPos += 6;

      doc.setFontSize(20);
      doc.setTextColor(...brandNavy);
      doc.setFont('helvetica', 'bold');
      doc.text('V-MARINE SERVICES', pageWidth / 2, yPos, { align: 'center' });
      yPos += 5;

      doc.setFontSize(7);
      doc.setTextColor(...brandGold);
      doc.text('SHIP CHANDLERS & MARINE ENGINEERS', pageWidth / 2, yPos, { align: 'center' });
      yPos += 3;

      doc.setDrawColor(...brandGold);
      doc.setLineWidth(0.4);
      doc.line(margin, yPos, pageWidth - margin, yPos);
      yPos += 6;

      doc.setFontSize(14);
      doc.setTextColor(...brandNavy);
      doc.setFont('helvetica', 'bold');
      doc.text('QUOTATION', margin, yPos);
      yPos += 6;

      doc.setFontSize(8);
      doc.setTextColor(80, 80, 80);
      doc.setFont('helvetica', 'normal');
      
      const infoLeft = [
        `Number: ${q.quotationNumber}`,
        `Date: ${formatDate(date || q.date)}`,
        `Status: ${(quotation?.status || q.status || 'draft').toUpperCase()}`,
      ];
      const infoRight = [
        `Customer: ${selectedCustomer?.companyName || q.customerName || 'N/A'}`,
        `Vessel: ${selectedVessel?.vesselName || q.vesselName || 'N/A'}`,
        `Currency: ${currency || q.currency || 'INR'}`,
        q.revisionNumber > 1 ? `Revision: REV-${q.revisionNumber}` : '',
      ].filter(Boolean);

      for (const line of infoLeft) { doc.text(line, margin, yPos); yPos += 4; }
      let rightY = 33;
      for (const line of infoRight) { doc.text(line, pageWidth / 2 + 10, rightY); rightY += 4; }
      yPos = Math.max(yPos + 4, 55);

      const displayItems = items.length > 0 ? items : (q.items || []);
      const tableData = displayItems.map((item: any, i: number) => [
        i + 1,
        [item.productCode, item.productName].filter(Boolean).join(' - '),
        item.description || '',
        item.unit || '',
        item.quantity || 0,
        (item.rate || 0).toFixed(2),
        `${item.gstRate || 0}%`,
        (item.amount || 0).toFixed(2),
        (item.taxAmount || 0).toFixed(2),
        (item.total || 0).toFixed(2),
      ]);

      (doc as any).autoTable({
        startY: yPos,
        head: [['#', 'Product', 'Description', 'Unit', 'Qty', 'Rate', 'GST%', 'Amt', 'Tax', 'Total']],
        body: tableData,
        styles: { fontSize: 7, cellPadding: 1.5 },
        headStyles: { fillColor: brandNavy as any, textColor: [255, 255, 255] as any, fontSize: 7 },
        alternateRowStyles: { fillColor: [248, 247, 242] as any },
        columnStyles: { 0: { cellWidth: 7, halign: 'center' }, 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'center', cellWidth: 10 }, 7: { halign: 'right' }, 8: { halign: 'right' }, 9: { halign: 'right', fontStyle: 'bold' } },
        margin: { left: margin, right: margin },
        tableLineColor: [220, 218, 210] as any,
        tableLineWidth: 0.1,
      });

      let finalY = (doc as any).lastAutoTable.finalY + 5;

      const charges = additionalCharges.length > 0 ? additionalCharges : (q.additionalCharges || []);
      if (charges.filter((c: any) => c.amount > 0).length > 0) {
        doc.setFontSize(8);
        doc.setTextColor(...brandNavy);
        doc.setFont('helvetica', 'bold');
        doc.text('Additional Charges:', margin, finalY);
        finalY += 4;

        const chargeData = charges.filter((c: any) => c.amount > 0).map((c: any) => [
          c.description || '', (c.amount || 0).toFixed(2),
          `${c.gstRate || 0}%`, (c.taxAmount || 0).toFixed(2), (c.amount + c.taxAmount).toFixed(2),
        ]);

        (doc as any).autoTable({
          startY: finalY, head: [['Description', 'Amount', 'GST%', 'Tax', 'Total']], body: chargeData,
          styles: { fontSize: 7, cellPadding: 1.5 },
          headStyles: { fillColor: brandNavy as any, textColor: [255, 255, 255] as any, fontSize: 7 },
          margin: { left: margin, right: margin },
          tableLineColor: [220, 218, 210] as any, tableLineWidth: 0.1,
        });
        finalY = (doc as any).lastAutoTable.finalY + 5;
      }

      const totals = [
        ['Subtotal:', (subtotal || q.subtotal || 0).toFixed(2)],
        ['Discount:', `-${(itemDiscountTotal + overallDiscountAmount || q.discountTotal || 0).toFixed(2)}`],
        ['Total Tax:', (taxTotal || q.taxTotal || 0).toFixed(2)],
      ];
      for (const [label, value] of totals) {
        doc.setFontSize(9); doc.setTextColor(80, 80, 80); doc.setFont('helvetica', 'normal');
        doc.text(label, margin, finalY); doc.text(value, pageWidth - margin, finalY, { align: 'right' });
        finalY += 5;
      }

      doc.setDrawColor(...brandGold); doc.setLineWidth(0.3);
      doc.line(margin, finalY - 2, pageWidth - margin, finalY - 2);
      doc.setFontSize(13); doc.setTextColor(...brandNavy); doc.setFont('helvetica', 'bold');
      doc.text('Grand Total:', margin, finalY + 4);
      doc.text(formatCurrency(grandTotal || q.grandTotal || 0, currency || q.currency), pageWidth - margin, finalY + 4, { align: 'right' });
      finalY += 10;

      if ((currency || q.currency) !== 'INR' && (exchangeRate || q.exchangeRate) && (exchangeRate || q.exchangeRate) !== 1) {
        doc.setFontSize(8); doc.setTextColor(130, 130, 130); doc.setFont('helvetica', 'italic');
        doc.text(`Exchange Rate: 1 ${currency || q.currency} = ${exchangeRate || q.exchangeRate} INR`, margin, finalY);
        doc.text(`Amount in INR: ${formatCurrency((grandTotal || q.grandTotal || 0) * (exchangeRate || q.exchangeRate || 1), 'INR')}`, pageWidth - margin, finalY, { align: 'right' });
        finalY += 6;
      }

      if (remarks || q.remarks) {
        finalY += 2; doc.setFontSize(9); doc.setTextColor(...brandNavy); doc.setFont('helvetica', 'bold');
        doc.text('Remarks:', margin, finalY); finalY += 4;
        doc.setFontSize(8); doc.setTextColor(80, 80, 80); doc.setFont('helvetica', 'normal');
        const remarkLines = doc.splitTextToSize(remarks || q.remarks, contentWidth);
        doc.text(remarkLines, margin, finalY); finalY += remarkLines.length * 4 + 2;
      }
      if (termsAndConditions || q.termsAndConditions) {
        doc.setFontSize(9); doc.setTextColor(...brandNavy); doc.setFont('helvetica', 'bold');
        doc.text('Terms & Conditions:', margin, finalY); finalY += 4;
        doc.setFontSize(8); doc.setTextColor(80, 80, 80); doc.setFont('helvetica', 'normal');
        const termsLines = doc.splitTextToSize(termsAndConditions || q.termsAndConditions, contentWidth);
        doc.text(termsLines, margin, finalY); finalY += termsLines.length * 4 + 4;
      }

      const gstGroups = groupByHSN(displayItems);
      if (gstGroups.length > 0) {
        finalY += 2; doc.setFontSize(9); doc.setTextColor(...brandNavy); doc.setFont('helvetica', 'bold');
        doc.text('GST Summary', margin, finalY); finalY += 4;
        const gstData = gstGroups.map((g: any) => [
          g.hsnCode || '-', (g.taxable || 0).toFixed(2), `${g.gstRate}%`,
          ((g.taxable * g.gstRate) / 200).toFixed(2), ((g.taxable * g.gstRate) / 200).toFixed(2),
          ((g.taxable * g.gstRate) / 100).toFixed(2),
        ]);
        (doc as any).autoTable({
          startY: finalY, head: [['HSN', 'Taxable', 'GST%', 'CGST', 'SGST', 'Total Tax']], body: gstData,
          styles: { fontSize: 7, cellPadding: 1.5 },
          headStyles: { fillColor: brandNavy as any, textColor: [255, 255, 255] as any, fontSize: 7 },
          margin: { left: margin, right: margin },
          tableLineColor: [220, 218, 210] as any, tableLineWidth: 0.1,
        });
      }

      doc.setFontSize(6); doc.setTextColor(...brandGold);
      doc.text('V-Marine Services — RISING GROUP ★ Ship Chandlers & Marine Engineers', pageWidth / 2, 288, { align: 'center' });
      doc.save(`${q.quotationNumber}.pdf`);
      toast.success('Professional PDF exported');
    } catch (e) { console.error(e); toast.error('Failed to export PDF'); }
  }

  function handleExportExcel() {
    try {
      const XLSX = require('xlsx');
      const q = quotation;
      if (!q) return;

      const wb = XLSX.utils.book_new();
      const displayItems = items.length > 0 ? items : (q.items || []);
      const headerData: any[][] = [
        ['V-MARINE SERVICES', '', '', '', '', '', '', '', '', ''],
        ['Ship Chandlers & Marine Engineers', '', '', '', '', '', '', '', '', ''],
        ['', '', '', '', '', '', '', '', '', ''],
        ['QUOTATION', '', '', '', '', '', '', '', '', ''],
        ['Number:', q.quotationNumber, '', 'Date:', formatDate(date || q.date), '', 'Status:', quotation?.status || q.status, '', ''],
        ['Customer:', selectedCustomer?.companyName || q.customerName || 'N/A', '', 'Vessel:', selectedVessel?.vesselName || q.vesselName || 'N/A', '', 'Currency:', currency || q.currency, '', ''],
        ['', '', '', '', '', '', '', '', '', ''],
      ];

      const itemHeaders = ['#', 'Product Code', 'Product Name', 'Description', 'Unit', 'Quantity', 'Rate', 'Discount %', 'GST%', 'Amount', 'Tax', 'Total'];
      const itemData = displayItems.map((item: any, i: number) => [
        i + 1, item.productCode || '', item.productName || '', item.description || '',
        item.unit || '', item.quantity || 0, item.rate || 0, item.discount || 0,
        item.gstRate || 0, item.amount || 0, item.taxAmount || 0, item.total || 0,
      ]);

      const ws = XLSX.utils.aoa_to_sheet([...headerData, itemHeaders, ...itemData]);
      ws['!cols'] = [{ wch: 5 }, { wch: 15 }, { wch: 25 }, { wch: 30 }, { wch: 8 }, { wch: 10 }, { wch: 12 }, { wch: 10 }, { wch: 8 }, { wch: 12 }, { wch: 12 }, { wch: 12 }];
      XLSX.utils.book_append_sheet(wb, ws, 'Quotation Items');

      const charges = additionalCharges.length > 0 ? additionalCharges : (q.additionalCharges || []);
      if (charges.length > 0) {
        const chargeSheet = XLSX.utils.json_to_sheet(charges.map((c: any) => ({
          'Description': c.description, 'Amount': c.amount, 'Currency': c.currency, 'GST%': c.gstRate, 'Tax': c.taxAmount, 'Remarks': c.remarks,
        })));
        XLSX.utils.book_append_sheet(wb, chargeSheet, 'Additional Charges');
      }

      const summaryData: any[][] = [
        ['Summary', ''], ['Subtotal', subtotal || q.subtotal || 0],
        ['Discount', itemDiscountTotal + overallDiscountAmount || q.discountTotal || 0],
        ['Taxable', (subtotal || q.subtotal || 0) - (itemDiscountTotal + overallDiscountAmount || q.discountTotal || 0)],
        ['Tax Total', taxTotal || q.taxTotal || 0],
        ['Additional Charges', additionalChargesTotal || q.additionalChargesTotal || 0],
        ['Grand Total', grandTotal || q.grandTotal || 0], ['', ''],
        ['GST Breakup', ''],
      ];
      const gstGroups = groupByHSN(displayItems);
      summaryData.push(['HSN', 'Taxable', 'GST%', 'CGST', 'SGST', 'Total Tax']);
      gstGroups.forEach((g: any) => {
        summaryData.push([g.hsnCode || '-', g.taxable || 0, g.gstRate, (g.taxable * g.gstRate) / 200, (g.taxable * g.gstRate) / 200, (g.taxable * g.gstRate) / 100]);
      });
      if (remarks || q.remarks) summaryData.push(['', ''], ['Remarks:', remarks || q.remarks]);
      if (termsAndConditions || q.termsAndConditions) summaryData.push(['Terms:', termsAndConditions || q.termsAndConditions]);

      const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);
      summarySheet['!cols'] = [{ wch: 20 }, { wch: 15 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 12 }];
      XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary');

      XLSX.writeFile(wb, `${q.quotationNumber}.xlsx`);
      toast.success('Excel exported with formatting');
    } catch { toast.error('Failed to export Excel'); }
  }

  async function handleTranslate(targetLang: string) {
    if (!editing) { setEditing(true); return; }
    setTranslating(true);
    setTargetLang(targetLang);
    const textsToTranslate: { idx: number; text: string }[] = [
      ...items.map((item, idx) => ({ idx, text: item.description })),
    ];
    if (remarks) textsToTranslate.push({ idx: -1, text: remarks });
    if (termsAndConditions) textsToTranslate.push({ idx: -2, text: termsAndConditions });

    for (const t of textsToTranslate) {
      if (!t.text) continue;
      try {
        await fetch('/api/translate', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ text: t.text, targetLang }),
        });
      } catch {}
    }
    setTranslating(false);
    toast.success('Translation complete');
  }

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" /></div>;
  if (!quotation) return <div className="text-center py-12 text-muted-foreground">Quotation not found</div>;

  const q = quotation;
  const revisions = q.revisions || [];
  const displayItems = items.length > 0 ? items : (q.items || []);
  const isLocked = status === 'converted' || status === 'final';

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button onClick={() => router.push('/quotations')} className="p-2 rounded-lg hover:bg-muted">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">{q.quotationNumber}</h1>
              {q.revisionNumber > 1 && (
                <span className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full text-xs font-medium">REV-{q.revisionNumber}</span>
              )}
              {q.status === 'converted' && (
                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-full text-xs font-medium">Converted</span>
              )}
            </div>
            <p className="text-muted-foreground text-sm">
              {selectedCustomer?.companyName || q.customerName || 'No customer'} • {selectedVessel?.vesselName || q.vesselName || 'No vessel'} • {formatDate(date || q.date)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 no-print">
          <div className="relative group">
            <button className="p-2 rounded-xl border border-border hover:bg-muted" title="Translate">
              <Globe className="w-4 h-4" />
            </button>
            <div className="absolute right-0 top-full mt-1 bg-card border border-border rounded-xl shadow-lg p-2 hidden group-hover:block z-50 min-w-[180px]">
              <p className="text-xs font-medium px-2 py-1 text-muted-foreground">Translate to:</p>
              {['ar', 'zh-CN', 'zh-TW', 'ru'].map(lang => (
                <button key={lang} onClick={() => handleTranslate(lang)} disabled={translating}
                  className="w-full text-left px-2 py-1.5 text-sm hover:bg-muted rounded-lg transition-colors">
                  {lang === 'ar' ? '🇦🇪 Arabic' : lang === 'zh-CN' ? '🇨🇳 Chinese (Simplified)' : lang === 'zh-TW' ? '🇹🇼 Chinese (Traditional)' : '🇷🇺 Russian'}
                </button>
              ))}
            </div>
          </div>
          {revisions.length > 0 && (
            <button onClick={() => setShowRevisions(!showRevisions)}
              className="relative p-2 rounded-xl border border-border hover:bg-muted" title="Revision History">
              <History className="w-4 h-4" />
              <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-amber-500 text-white rounded-full text-[9px] flex items-center justify-center font-bold">{revisions.length}</span>
            </button>
          )}
          <button onClick={handleDuplicate} className="p-2 rounded-xl border border-border hover:bg-muted" title="Duplicate"><Copy className="w-4 h-4" /></button>
          <button onClick={handlePrint} className="p-2 rounded-xl border border-border hover:bg-muted" title="Print"><Printer className="w-4 h-4" /></button>
          <button onClick={handleExportPDF} className="p-2 rounded-xl border border-border hover:bg-muted" title="Export PDF"><FileDown className="w-4 h-4" /></button>
          <button onClick={handleExportExcel} className="p-2 rounded-xl border border-border hover:bg-muted" title="Export Excel"><FileSpreadsheet className="w-4 h-4" /></button>
          
          {/* Mark as Final */}
          {!editing && !isLocked && status !== 'final' && (
            <button onClick={handleFinalizeQuotation} disabled={saving}
              className="flex items-center gap-1.5 px-3 py-2 bg-green-600 text-white rounded-xl text-sm hover:bg-green-700 disabled:opacity-50">
              Finalize Quotation
            </button>
          )}
          {!editing && !isLocked && (
            <button onClick={() => setEditing(true)}
              className="flex items-center gap-1.5 px-3 py-2 bg-primary text-primary-foreground rounded-xl text-sm hover:opacity-90">
              <FileText className="w-4 h-4" /> Edit
            </button>
          )}
          {!isLocked && (
            <button onClick={handleConvertToInvoice}
              className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 text-white rounded-xl text-sm hover:bg-emerald-700">
              <FileText className="w-4 h-4" /> Convert to Invoice
            </button>
          )}
          {isAdmin && (
            <button onClick={() => setShowPermanentDelete(true)}
              className="flex items-center gap-1.5 px-3 py-2 bg-red-600 text-white rounded-xl text-sm hover:bg-red-700">
              <Trash2 className="w-4 h-4" /> Delete
            </button>
          )}
        </div>
      </div>

      {/* Revision History Panel */}
      {showRevisions && revisions.length > 0 && (
        <div className="bg-card border border-amber-200 dark:border-amber-800 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold flex items-center gap-2"><History className="w-4 h-4 text-amber-500" /> Revision History</h3>
            <button onClick={() => setShowRevisions(false)} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
          </div>
          <div className="space-y-2">
            {revisions.map((rev: any) => (
              <div key={rev.id} className="flex items-center justify-between px-3 py-2 bg-muted/30 rounded-lg">
                <div className="flex items-center gap-3">
                  <span className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded text-xs font-medium">REV-{rev.revisionNumber}</span>
                  <span className="text-sm">{formatDate(rev.createdAt)}</span>
                  <span className="text-xs text-muted-foreground">{rev.createdBy}</span>
                </div>
                <button onClick={() => { try { setRevisionData(JSON.parse(rev.data)); } catch {} }}
                  className="text-xs text-blue-600 hover:underline">View Details</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quotation Details */}
      <div className="bg-card border border-border rounded-xl p-6 print:p-4">
        {/* Header Fields */}
        {editing ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {/* Customer */}
            <div ref={customerRef} className="relative">
              <label className="block text-xs font-medium text-muted-foreground mb-1">Customer</label>
              {selectedCustomer ? (
                <div className="flex items-center justify-between px-3 py-2 bg-background border border-input rounded-xl text-sm">
                  <span>{selectedCustomer.companyName}</span>
                  <button onClick={() => setSelectedCustomer(null)} className="text-muted-foreground hover:text-foreground"><X className="w-3.5 h-3.5" /></button>
                </div>
              ) : (
                <>
                  <div className="relative">
                    <input type="text" value={customerSearch}
                      onChange={(e) => { setCustomerSearch(e.target.value); fetchCustomers(e.target.value); setShowCustomerDropdown(true); }}
                      placeholder="Search customer..." className="w-full pl-9 pr-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  </div>
                  {showCustomerDropdown && customers.length > 0 && (
                    <div className="absolute z-50 mt-1 w-full bg-card border border-border rounded-xl shadow-lg max-h-48 overflow-y-auto">
                      {customers.map(c => (
                        <button key={c.id} type="button"
                          onClick={() => { setSelectedCustomer(c); setShowCustomerDropdown(false); setCustomerSearch(''); }}
                          className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors">{c.companyName}</button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Vessel */}
            <div ref={vesselRef} className="relative">
              <label className="block text-xs font-medium text-muted-foreground mb-1">Vessel</label>
              {selectedVessel ? (
                <div className="flex items-center justify-between px-3 py-2 bg-background border border-input rounded-xl text-sm">
                  <span>{selectedVessel.vesselName}</span>
                  <button onClick={() => setSelectedVessel(null)} className="text-muted-foreground hover:text-foreground"><X className="w-3.5 h-3.5" /></button>
                </div>
              ) : (
                <>
                  <div className="relative">
                    <input type="text" value={vesselSearch}
                      onChange={(e) => { setVesselSearch(e.target.value); fetchVessels(e.target.value); setShowVesselDropdown(true); }}
                      placeholder="Search vessel..." className="w-full pl-9 pr-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  </div>
                  {showVesselDropdown && vessels.length > 0 && (
                    <div className="absolute z-50 mt-1 w-full bg-card border border-border rounded-xl shadow-lg max-h-48 overflow-y-auto">
                      {vessels.map(v => (
                        <button key={v.id} type="button"
                          onClick={() => { setSelectedVessel(v); setShowVesselDropdown(false); setVesselSearch(''); }}
                          className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors">{v.vesselName}</button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Date */}
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Date</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>

            {/* Status */}
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring">
                <option value="draft">Draft</option>
                <option value="sent">Sent</option>
                <option value="converted">Converted</option>
                <option value="cancelled">Cancelled</option>
                <option value="final">Final</option>
              </select>
            </div>

            {/* Currency */}
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Currency</label>
              <select value={currency} onChange={(e) => {
                const newCurrency = e.target.value;
                setCurrency(newCurrency);
                if (newCurrency !== 'INR' && exchangeRates[newCurrency]) {
                  setExchangeRate(exchangeRates[newCurrency]);
                } else if (newCurrency === 'INR') {
                  setExchangeRate(1);
                }
              }} className="w-full px-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring">
                {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              {currency !== 'INR' && (
                <div className="flex items-center gap-1 mt-1">
                  <input type="number" value={exchangeRate}
                    onChange={(e) => setExchangeRate(parseFloat(e.target.value) || 1)}
                    className="w-full px-2 py-1 bg-background border border-input rounded-lg text-xs text-right focus:outline-none focus:ring-1 focus:ring-ring"
                    step="0.01" min="0" />
                  <span className="text-[10px] text-muted-foreground">Rate</span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div><p className="text-xs text-muted-foreground">Customer</p><p className="font-medium">{selectedCustomer?.companyName || q.customerName || 'N/A'}</p></div>
            <div><p className="text-xs text-muted-foreground">Vessel</p><p className="font-medium">{selectedVessel?.vesselName || q.vesselName || 'N/A'}</p></div>
            <div><p className="text-xs text-muted-foreground">Date</p><p className="font-medium">{formatDate(date || q.date)}</p></div>
            <div><p className="text-xs text-muted-foreground">Currency</p><p className="font-medium">{currency || q.currency} {exchangeRate && exchangeRate !== 1 ? `(Rate: ${exchangeRate})` : ''}</p></div>
          </div>
        )}

        {/* Items Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50 border-y border-border">
                <th className="text-left py-2 px-3 font-medium text-muted-foreground">#</th>
                <th className="text-left py-2 px-3 font-medium text-muted-foreground">Product</th>
                <th className="text-left py-2 px-3 font-medium text-muted-foreground">Description</th>
                <th className="text-center py-2 px-3 font-medium text-muted-foreground">Unit</th>
                <th className="text-right py-2 px-3 font-medium text-muted-foreground">Qty</th>
                <th className="text-right py-2 px-3 font-medium text-muted-foreground">Rate</th>
                <th className="text-right py-2 px-3 font-medium text-muted-foreground">Disc%</th>
                <th className="text-right py-2 px-3 font-medium text-muted-foreground">GST%</th>
                <th className="text-right py-2 px-3 font-medium text-muted-foreground">Amount</th>
                <th className="text-right py-2 px-3 font-medium text-muted-foreground">Tax</th>
                <th className="text-right py-2 px-3 font-medium text-muted-foreground">Total</th>
                {isAdmin && showProfitPanel && <th className="text-right py-2 px-3 font-medium text-muted-foreground">Profit</th>}
                {editing && <th className="text-center py-2 px-3 font-medium text-muted-foreground w-[35px]"></th>}
              </tr>
            </thead>
            <tbody>
              {displayItems.map((item: any, idx: number) => (
                <tr key={item.id || idx} className="border-b border-border/50">
                  {editing ? (
                    <>
                      <td className="py-2 px-3 text-muted-foreground">{idx + 1}</td>
                      <td className="py-2 px-3">
                        <div className="relative">
                          <input type="text" value={productSearchValues[item.id] || item.productCode || item.productName || ''}
                            onChange={(e) => updateItem(item.id, 'productCode', e.target.value)}
                            placeholder="Type product name..." className="w-full px-2 py-1 bg-background border border-input rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-ring" />
                          {showProductSuggestions === item.id && productSuggestions.length > 0 && (
                            <div className="absolute z-50 mt-1 w-[320px] bg-card border border-border rounded-lg shadow-lg max-h-52 overflow-y-auto">
                              {productSuggestions.map(p => (
                                <button key={`${p.source || 'unknown'}-${p.id || p.code || p.name}-${p.name}`} type="button"
                                  onClick={() => selectProductSuggestion(item.id, p)}
                                  className="w-full text-left px-2.5 py-2 text-xs hover:bg-muted transition-colors border-b border-border/30 last:border-0">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="font-medium truncate">{p.name}</span>
                                      {p.source === 'quotation_history' && (
                                        <span className="shrink-0 px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded text-[9px] font-medium">History</span>
                                      )}
                                      {p.source === 'product_master' && (
                                        <span className="shrink-0 px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded text-[9px] font-medium">Master</span>
                                      )}
                                    </div>
                                    <span className="text-[10px] text-muted-foreground ml-2 shrink-0">{p.code}</span>
                                  </div>
                                  <div className="flex items-center justify-between mt-0.5">
                                    <span className="text-[10px] text-muted-foreground">
                                      {p.unit} • GST: {p.gstRate}% • Match: {p.score}%
                                    </span>
                                    {p.timesQuoted && (
                                      <span className="text-[10px] text-muted-foreground">
                                        Used {p.timesQuoted}x{p.lastRate ? ` • Last: ${formatCurrency(p.lastRate)}` : ''}
                                      </span>
                                    )}
                                  </div>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-3">
                        <input type="text" value={item.description}
                          onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                          className="w-full px-2 py-1 bg-background border border-input rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-ring" />
                      </td>
                      <td className="py-2 px-3">
                        <input type="text" value={item.unit}
                          onChange={(e) => updateItem(item.id, 'unit', e.target.value)}
                          className="w-full px-2 py-1 bg-background border border-input rounded-lg text-xs text-center focus:outline-none focus:ring-2 focus:ring-ring" />
                      </td>
                      <td className="py-2 px-3">
                        <input type="number" value={item.quantity}
                          onChange={(e) => updateItem(item.id, 'quantity', parseFloat(e.target.value) || 0)}
                          className="w-full px-2 py-1 bg-background border border-input rounded-lg text-xs text-right focus:outline-none focus:ring-2 focus:ring-ring" min="0" step="0.01" />
                      </td>
                      <td className="py-2 px-3">
                        <input type="number" value={item.rate}
                          onChange={(e) => updateItem(item.id, 'rate', parseFloat(e.target.value) || 0)}
                          className="w-full px-2 py-1 bg-background border border-input rounded-lg text-xs text-right focus:outline-none focus:ring-2 focus:ring-ring" min="0" step="0.01" />
                      </td>
                      <td className="py-2 px-3">
                        <input type="number" value={item.discount}
                          onChange={(e) => updateItem(item.id, 'discount', parseFloat(e.target.value) || 0)}
                          className="w-full px-2 py-1 bg-background border border-input rounded-lg text-xs text-right focus:outline-none focus:ring-2 focus:ring-ring" min="0" step="0.1" />
                      </td>
                      <td className="py-2 px-3">
                        <select value={item.gstRate}
                          onChange={(e) => updateItem(item.id, 'gstRate', parseFloat(e.target.value))}
                          className="w-full px-2 py-1 bg-background border border-input rounded-lg text-xs text-right focus:outline-none focus:ring-2 focus:ring-ring">
                          {GST_RATES.map(r => <option key={r} value={r}>{r}%</option>)}
                        </select>
                      </td>
                      <td className="py-2 px-3 text-right text-xs">{formatCurrency(item.amount)}</td>
                      <td className="py-2 px-3 text-right text-xs">{formatCurrency(item.taxAmount)}</td>
                      <td className="py-2 px-3 text-right text-xs font-medium">{formatCurrency(item.total)}</td>
                      {isAdmin && showProfitPanel && <td className="py-2 px-3 text-right text-xs">{formatCurrency(item.profit || 0)}</td>}
                      <td className="py-2 px-3 text-center">
                        <button onClick={() => removeItem(item.id)} className="p-1 rounded hover:bg-red-50 text-muted-foreground hover:text-red-600">
                          <X className="w-3 h-3" />
                        </button>
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="py-2 px-3 text-muted-foreground">{idx + 1}</td>
                      <td className="py-2 px-3">
                        <span className="font-mono text-xs">{item.productCode}</span>
                        <p className="font-medium">{item.productName}</p>
                      </td>
                      <td className="py-2 px-3 text-xs text-muted-foreground max-w-[200px] truncate">{item.description}</td>
                      <td className="py-2 px-3 text-center">{item.unit}</td>
                      <td className="py-2 px-3 text-right">{item.quantity}</td>
                      <td className="py-2 px-3 text-right">{formatCurrency(item.rate)}</td>
                      <td className="py-2 px-3 text-right">{item.discount}%</td>
                      <td className="py-2 px-3 text-right">{item.gstRate}%</td>
                      <td className="py-2 px-3 text-right">{formatCurrency(item.amount)}</td>
                      <td className="py-2 px-3 text-right">{formatCurrency(item.taxAmount)}</td>
                      <td className="py-2 px-3 text-right font-medium">{formatCurrency(item.total)}</td>
                      {isAdmin && showProfitPanel && (
                        <td className="py-2 px-3 text-right"><span className={item.profit >= 0 ? 'text-emerald-600' : 'text-red-600'}>{formatCurrency(item.profit || 0)}</span></td>
                      )}
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Add Item Button (Edit mode) */}
        {editing && (
          <div className="flex items-center justify-between mt-3">
            <button onClick={addItem} className="flex items-center gap-1.5 text-sm text-primary hover:text-primary/80 font-medium">
              <Plus className="w-4 h-4" /> Add Item
            </button>
            <div className="flex items-center gap-3">
              <button onClick={() => setShowDiscountPanel(!showDiscountPanel)}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  showDiscountPanel ? 'bg-blue-100 text-blue-700' : 'bg-muted hover:bg-muted/80'
                }`}>
                <BadgePercent className="w-3.5 h-3.5" /> Discount
              </button>
              {isAdmin && (
                <button onClick={() => setShowProfitPanel(!showProfitPanel)}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    showProfitPanel ? 'bg-emerald-100 text-emerald-700' : 'bg-muted hover:bg-muted/80'
                  }`}>
                  <TrendingUp className="w-3.5 h-3.5" /> Profit
                </button>
              )}
            </div>
          </div>
        )}

        {/* Overall Discount Panel */}
        {editing && showDiscountPanel && (
          <div className="mt-3 p-4 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-xl">
            <div className="flex items-center gap-3">
              <select value={overallDiscountType} onChange={(e) => setOverallDiscountType(e.target.value as any)}
                className="px-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring">
                <option value="">No Discount</option>
                <option value="percent">Percentage %</option>
                <option value="fixed">Fixed Amount</option>
              </select>
              {overallDiscountType && (
                <div className="flex items-center gap-2">
                  <input type="number" value={overallDiscountValue}
                    onChange={(e) => setOverallDiscountValue(parseFloat(e.target.value) || 0)}
                    className="w-24 px-3 py-2 bg-background border border-input rounded-xl text-sm text-right focus:outline-none focus:ring-2 focus:ring-ring"
                    min="0" step="0.01" />
                  <span className="text-sm text-muted-foreground">{overallDiscountType === 'percent' ? '%' : currency}</span>
                  {overallDiscountAmount > 0 && (
                    <span className="text-sm text-green-600 font-medium">(-{formatCurrency(overallDiscountAmount, currency)})</span>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Additional Charges */}
        {editing && (
          <div className="mt-4">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-medium">Additional Charges</h4>
              <div className="flex gap-1">
                {DEFAULT_CHARGES.map((dc, i) => (
                  <button key={i} onClick={() => addAdditionalCharge(dc)}
                    className="text-[10px] px-2 py-1 rounded-lg bg-muted hover:bg-muted/80 transition-colors">
                    +{dc.description.split(' ')[0]}
                  </button>
                ))}
                <button onClick={() => addAdditionalCharge()}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg border border-border text-xs hover:bg-muted">
                  <Plus className="w-3 h-3" /> Custom
                </button>
              </div>
            </div>
            {additionalCharges.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-muted/30 border-b border-border">
                      <th className="text-left py-1 px-2 font-medium text-muted-foreground">Description</th>
                      <th className="text-right py-1 px-2 font-medium text-muted-foreground w-24">Amount</th>
                      <th className="text-center py-1 px-2 font-medium text-muted-foreground w-16">GST%</th>
                      <th className="text-right py-1 px-2 font-medium text-muted-foreground w-20">Tax</th>
                      <th className="text-left py-1 px-2 font-medium text-muted-foreground">Remarks</th>
                      <th className="text-center py-1 px-2 font-medium text-muted-foreground w-8"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {additionalCharges.map((charge) => (
                      <tr key={charge.id} className="border-b border-border/30">
                        <td className="py-1 px-2">
                          <input type="text" value={charge.description}
                            onChange={(e) => updateAdditionalCharge(charge.id, 'description', e.target.value)}
                            className="w-full px-2 py-1 bg-background border border-input rounded text-[11px] focus:outline-none focus:ring-1 focus:ring-ring" />
                        </td>
                        <td className="py-1 px-2">
                          <input type="number" value={charge.amount}
                            onChange={(e) => updateAdditionalCharge(charge.id, 'amount', parseFloat(e.target.value) || 0)}
                            className="w-full px-2 py-1 bg-background border border-input rounded text-[11px] text-right focus:outline-none focus:ring-1 focus:ring-ring" min="0" step="0.01" />
                        </td>
                        <td className="py-1 px-2">
                          <select value={charge.gstRate}
                            onChange={(e) => updateAdditionalCharge(charge.id, 'gstRate', parseFloat(e.target.value))}
                            className="w-full px-1 py-1 bg-background border border-input rounded text-[11px] focus:outline-none focus:ring-1 focus:ring-ring">
                            {GST_RATES.map(r => <option key={r} value={r}>{r}%</option>)}
                          </select>
                        </td>
                        <td className="py-1 px-2 text-right font-medium">{formatCurrency(charge.taxAmount)}</td>
                        <td className="py-1 px-2">
                          <input type="text" value={charge.remarks}
                            onChange={(e) => updateAdditionalCharge(charge.id, 'remarks', e.target.value)}
                            className="w-full px-2 py-1 bg-background border border-input rounded text-[11px] focus:outline-none focus:ring-1 focus:ring-ring" placeholder="Optional..." />
                        </td>
                        <td className="py-1 px-2 text-center">
                          <button onClick={() => removeAdditionalCharge(charge.id)} className="p-1 rounded hover:bg-red-50 text-muted-foreground hover:text-red-600">
                            <X className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Additional Charges Display (View mode) */}
        {!editing && additionalCharges.filter((c: any) => c.amount > 0).length > 0 && (
          <div className="mt-4">
            <h4 className="text-sm font-medium mb-2">Additional Charges</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-muted/30 border-b border-border">
                    <th className="text-left py-1.5 px-2 font-medium text-muted-foreground">Description</th>
                    <th className="text-right py-1.5 px-2 font-medium text-muted-foreground">Amount</th>
                    <th className="text-center py-1.5 px-2 font-medium text-muted-foreground">GST%</th>
                    <th className="text-right py-1.5 px-2 font-medium text-muted-foreground">Tax</th>
                  </tr>
                </thead>
                <tbody>
                  {additionalCharges.filter((c: any) => c.amount > 0).map((charge: any, idx: number) => (
                    <tr key={idx} className="border-b border-border/30">
                      <td className="py-1.5 px-2">{charge.description}</td>
                      <td className="py-1.5 px-2 text-right">{formatCurrency(charge.amount)}</td>
                      <td className="py-1.5 px-2 text-center">{charge.gstRate}%</td>
                      <td className="py-1.5 px-2 text-right">{formatCurrency(charge.taxAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Totals */}
        <div className="flex justify-end mt-4">
          <div className="w-full max-w-xs space-y-1.5">
            <div className="flex justify-between text-sm"><span className="text-muted-foreground">Subtotal</span><span>{formatCurrency(editing ? subtotal : q.subtotal, editing ? currency : q.currency)}</span></div>
            <div className="flex justify-between text-sm"><span className="text-muted-foreground">Item Discount</span><span className="text-green-600">-{formatCurrency(editing ? itemDiscountTotal : q.discountTotal, editing ? currency : q.currency)}</span></div>
            {editing && overallDiscountAmount > 0 && (
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">Overall Discount</span><span className="text-green-600">-{formatCurrency(overallDiscountAmount, currency)}</span></div>
            )}
            <div className="flex justify-between text-sm"><span className="text-muted-foreground">Taxable</span><span>{formatCurrency(editing ? afterOverallDiscount : (q.subtotal || 0) - (q.discountTotal || 0), editing ? currency : q.currency)}</span></div>
            <div className="flex justify-between text-sm"><span className="text-muted-foreground">Total Tax</span><span>{formatCurrency(editing ? taxTotal : q.taxTotal, editing ? currency : q.currency)}</span></div>
            {(editing ? additionalChargesTotal : (q.additionalChargesTotal || 0)) > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Additional Charges</span>
                <span>{formatCurrency(editing ? additionalChargesTotal + additionalChargesTax : (q.additionalCharges || []).reduce((s: number, c: any) => s + c.amount + c.taxAmount, 0), editing ? currency : q.currency)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-bold border-t border-border pt-2">
              <span>Grand Total</span>
              <span>{formatCurrency(editing ? grandTotal : q.grandTotal, editing ? currency : q.currency)}</span>
            </div>
            {isAdmin && (editing ? profitTotal : q.profitTotal) > 0 && (
              <div className="flex justify-between text-sm text-emerald-600">
                <span>Profit</span>
                <span>{formatCurrency(editing ? profitTotal : q.profitTotal, editing ? currency : q.currency)} ({editing ? marginPercent?.toFixed(1) : q.marginPercent?.toFixed(1)}%)</span>
              </div>
            )}
            {(editing ? currency : q.currency) !== 'INR' && (editing ? exchangeRate : q.exchangeRate) && (editing ? exchangeRate : q.exchangeRate) !== 1 && (
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>In INR (Rate: {editing ? exchangeRate : q.exchangeRate})</span>
                <span>{formatCurrency((editing ? grandTotal : q.grandTotal || 0) * (editing ? exchangeRate : q.exchangeRate || 1), 'INR')}</span>
              </div>
            )}
          </div>
        </div>

        {/* Remarks & Terms */}
        {editing ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            <div>
              <label className="block text-xs font-medium mb-1">Remarks</label>
              <textarea value={remarks} onChange={(e) => setRemarks(e.target.value)}
                rows={2} className="w-full px-2 py-1.5 bg-background border border-input rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Terms & Conditions</label>
              <textarea value={termsAndConditions} onChange={(e) => setTermsAndConditions(e.target.value)}
                rows={2} className="w-full px-2 py-1.5 bg-background border border-input rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none" />
            </div>
          </div>
        ) : (
          <>
            {(remarks || q.remarks) && <div className="mt-4 text-sm"><p className="text-muted-foreground font-medium">Remarks:</p><p>{remarks || q.remarks}</p></div>}
            {(termsAndConditions || q.termsAndConditions) && <div className="mt-4 text-sm"><p className="text-muted-foreground font-medium">Terms & Conditions:</p><p>{termsAndConditions || q.termsAndConditions}</p></div>}
          </>
        )}

        {/* Edit/Revision Buttons */}
        {editing && (
          <div className="flex justify-end gap-3 mt-4">
            <button onClick={() => { setEditing(false); fetchQuotation(); }}
              className="px-4 py-2 rounded-xl border border-border text-sm hover:bg-muted">Cancel</button>
            <button onClick={handleCreateRevision} disabled={saving}
              className="px-4 py-2 rounded-xl border border-amber-300 text-amber-700 text-sm hover:bg-amber-50 disabled:opacity-50">
              Save as Revision
            </button>
            <button onClick={() => handleSave()} disabled={saving}
              className="flex items-center gap-2 px-6 py-2 bg-primary text-primary-foreground rounded-xl text-sm hover:opacity-90 disabled:opacity-50">
              {saving && <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
              Save Changes
            </button>
          </div>
        )}
      </div>

      {/* GST Breakup */}
      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="font-semibold mb-3">GST Summary</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50 border-b border-border">
                <th className="text-left py-2 px-3 font-medium text-muted-foreground">HSN</th>
                <th className="text-right py-2 px-3 font-medium text-muted-foreground">Taxable Value</th>
                <th className="text-right py-2 px-3 font-medium text-muted-foreground">GST%</th>
                <th className="text-right py-2 px-3 font-medium text-muted-foreground">CGST</th>
                <th className="text-right py-2 px-3 font-medium text-muted-foreground">SGST</th>
                <th className="text-right py-2 px-3 font-medium text-muted-foreground">Total Tax</th>
              </tr>
            </thead>
            <tbody>
              {groupByHSN(displayItems).map((group: any, idx: number) => (
                <tr key={idx} className="border-b border-border/50">
                  <td className="py-2 px-3 font-mono text-xs">{group.hsnCode || '-'}</td>
                  <td className="py-2 px-3 text-right">{formatCurrency(group.taxable)}</td>
                  <td className="py-2 px-3 text-right">{group.gstRate}%</td>
                  <td className="py-2 px-3 text-right">{formatCurrency(group.taxable * group.gstRate / 200)}</td>
                  <td className="py-2 px-3 text-right">{formatCurrency(group.taxable * group.gstRate / 200)}</td>
                  <td className="py-2 px-3 text-right font-medium">{formatCurrency(group.taxable * group.gstRate / 100)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Revision Data Modal */}
      {revisionData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-card border border-border rounded-2xl w-full max-w-2xl max-h-[80vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-border">
              <h2 className="text-lg font-semibold">Revision Details</h2>
              <button onClick={() => setRevisionData(null)} className="p-1 rounded-lg hover:bg-muted"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-muted-foreground">
                Grand Total: {formatCurrency(revisionData.quotation?.grandTotal || 0)} • Items: {revisionData.items?.length || 0} • Date: {formatDate(revisionData.quotation?.date || '')}
              </p>
              {revisionData.comment && <div className="px-3 py-2 bg-amber-50 rounded-lg text-sm"><span className="font-medium">Comment:</span> {revisionData.comment}</div>}
            </div>
          </div>
        </div>
      )}

      {/* Permanent Delete Modal */}
      <PermanentDeleteModal
        isOpen={showPermanentDelete}
        onClose={() => setShowPermanentDelete(false)}
        onDeleted={() => router.push('/quotations')}
        entityType="quotation"
        entityId={Number(params.id)}
        entityName={q.quotationNumber}
      />

      {/* Price Intelligence Popup */}
      <PriceHistoryPopup
        isOpen={showPricePopup}
        onClose={() => setShowPricePopup(false)}
        productId={pricePopupProduct?.id || null}
        productName={pricePopupProduct?.name || ''}
        vesselId={selectedVessel?.id}
        customerId={selectedCustomer?.id}
        companyName={selectedCustomer?.companyName || ''}
        currentCurrency={currency}         onApplyPrice={(data) => {
           if (pricePopupForItem) {
             setItems(prev => prev.map(item => {
               if (item.id !== pricePopupForItem) return item;
               return recalculateItem({
                 ...item,
                 description: data.description || item.description,
                 rate: data.rate || item.rate,
                 unit: data.unit || item.unit,
                 discount: data.discount !== undefined ? data.discount : item.discount,
                 productCode: data.productCode || item.productCode,
                 hsnCode: data.hsnCode || item.hsnCode,
                 gstRate: data.gstRate || item.gstRate,
               });
             }));
             setShowPricePopup(false);
             toast.success('Price applied from history');
           }
         }}
      />
    </div>
  );
}

function groupByHSN(items: any[]) {
  const groups: Record<string, any> = {};
  for (const item of items || []) {
    const key = `${item.hsnCode || ''}-${item.gstRate}`;
    if (!groups[key]) groups[key] = { hsnCode: item.hsnCode, gstRate: item.gstRate, taxable: 0 };
    groups[key].taxable += item.amount || 0;
  }
  return Object.values(groups);
}
