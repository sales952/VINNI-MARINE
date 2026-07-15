'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Plus, Trash2, Search, X, History, Upload, FileSpreadsheet, FileText,
  Download, DollarSign, Percent, BadgePercent, Globe, Bitcoin, Settings,
  TrendingUp, Eye, EyeOff, RefreshCw, ChevronDown, Check, Package
} from 'lucide-react';
import { toast } from 'sonner';
import { formatCurrency, formatDate } from '@/lib/utils';
import PriceHistoryPopup from '@/components/PriceHistoryPopup';

interface Product {
  id: number; code: string; name: string; description: string; 
  unit: string; hsnCode: string; gstRate: number; purchaseCost: number;
}

interface Customer {
  id: number; companyName: string;
}

interface Vessel {
  id: number; vesselName: string;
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

interface LineItem {
  id: string;
  productId: number | null;
  productCode: string;
  productName: string;
  description: string;
  descriptionAr: string;
  descriptionZh: string;
  descriptionZhTw: string;
  descriptionRu: string;
  unit: string;
  hsnCode: string;
  quantity: number;
  rate: number;
  rateInBaseCurrency: number;
  discount: number;
  discountType: string;
  gstRate: number;
  amount: number;
  taxAmount: number;
  total: number;
  purchaseCost: number;
  profit: number;
  marginPercent: number;
}

interface PriceHistoryItem {
  quotationNumber: string;
  date: string;
  customerName: string;
  vesselName: string;
  quantity: number;
  rate: number;
  unit: string;
  description: string;
  currency: string;
}

interface ProductMatch {
  id: number;
  code: string;
  name: string;
  unit: string;
  hsnCode: string;
  gstRate: number;
  purchaseCost: number;
  matchType: string;
  score: number;
  source?: string;
  timesQuoted?: number;
  lastRate?: number;
  lastQuotedDate?: string;
}

const DEFAULT_CHARGES = [
  { description: 'Delivery Charges', amount: 0, currency: 'INR', gstRate: 18, taxAmount: 0, remarks: '' },
  { description: 'Transportation Charges', amount: 0, currency: 'INR', gstRate: 18, taxAmount: 0, remarks: '' },
  { description: 'Launch Charges', amount: 0, currency: 'INR', gstRate: 18, taxAmount: 0, remarks: '' },
  { description: 'Tug Boat Charges', amount: 0, currency: 'INR', gstRate: 18, taxAmount: 0, remarks: '' },
  { description: 'Documentation Charges', amount: 0, currency: 'INR', gstRate: 18, taxAmount: 0, remarks: '' },
  { description: 'Survey Charges', amount: 0, currency: 'INR', gstRate: 18, taxAmount: 0, remarks: '' },
  { description: 'Packing Charges', amount: 0, currency: 'INR', gstRate: 18, taxAmount: 0, remarks: '' },
  { description: 'Custom Charges', amount: 0, currency: 'INR', gstRate: 18, taxAmount: 0, remarks: '' },
  { description: 'Other', amount: 0, currency: 'INR', gstRate: 18, taxAmount: 0, remarks: '' },
];

const LANGUAGES = [
  { code: 'ar', label: 'Arabic', nativeLabel: 'العربية' },
  { code: 'zh-CN', label: 'Chinese (Simplified)', nativeLabel: '简体中文' },
  { code: 'zh-TW', label: 'Chinese (Traditional)', nativeLabel: '繁體中文' },
  { code: 'ru', label: 'Russian', nativeLabel: 'Русский' },
];

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'SGD', 'AED', 'JPY'];
const GST_RATES = [0, 5, 12, 18, 28];

export default function NewQuotationPage() {
  const router = useRouter();
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
  const user = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('user') || '{}') : {};
  const isAdmin = user.role === 'admin';

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [vessels, setVessels] = useState<Vessel[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [vesselSearch, setVesselSearch] = useState('');
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [showVesselDropdown, setShowVesselDropdown] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [selectedVessel, setSelectedVessel] = useState<Vessel | null>(null);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [currency, setCurrency] = useState('INR');
  const [exchangeRate, setExchangeRate] = useState(1);
  const [baseCurrency, setBaseCurrency] = useState('INR');
  const [remarks, setRemarks] = useState('');
  const [termsAndConditions, setTermsAndConditions] = useState('');
  const [items, setItems] = useState<LineItem[]>([]);
  const [additionalCharges, setAdditionalCharges] = useState<AdditionalCharge[]>([]);
  const [priceHistory, setPriceHistory] = useState<PriceHistoryItem[]>([]);
  const [priceStats, setPriceStats] = useState<any>(null);
  const [showPriceHistory, setShowPriceHistory] = useState(false);
  const [showPriceHistoryForItem, setShowPriceHistoryForItem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importing, setImporting] = useState(false);
  const [showDiscountPanel, setShowDiscountPanel] = useState(false);
  const [overallDiscountType, setOverallDiscountType] = useState<'percent' | 'fixed' | ''>('');
  const [overallDiscountValue, setOverallDiscountValue] = useState(0);
  const [showTranslationPanel, setShowTranslationPanel] = useState(false);
  const [targetLanguage, setTargetLanguage] = useState('ar');
  const [translating, setTranslating] = useState(false);
  const [showProfitPanel, setShowProfitPanel] = useState(false);
  const [importMatches, setImportMatches] = useState<any[]>([]);
  const [importNewProducts, setImportNewProducts] = useState<any[]>([]);
  const [showRatesModal, setShowRatesModal] = useState(false);
  const [exchangeRates, setExchangeRates] = useState<Record<string, number>>({});
  const [showProductSuggestions, setShowProductSuggestions] = useState<string | null>(null);
  const [productSuggestions, setProductSuggestions] = useState<ProductMatch[]>([]);
  const [showPricePopup, setShowPricePopup] = useState(false);
  const [pricePopupProduct, setPricePopupProduct] = useState<{ id: number | null; name: string } | null>(null);
  const [pricePopupForItem, setPricePopupForItem] = useState<string | null>(null);

  const customerRef = useRef<HTMLDivElement>(null);
  const vesselRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchData = useCallback(async () => {
    try {
      const [custRes, vesRes, prodRes, ratesRes] = await Promise.all([
        fetch(`/api/customers?search=`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`/api/vessels?search=`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`/api/products?search=`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`/api/exchange-rates`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      
      const [custJson, vesJson, prodJson, ratesJson] = await Promise.all([
        custRes.json(), vesRes.json(), prodRes.json(), ratesRes.json()
      ]);
      
      if (custJson.success) setCustomers(custJson.data);
      if (vesJson.success) setVessels(vesJson.data);
      if (prodJson.success) setProducts(prodJson.data);
      if (ratesJson.success) {
        const rateMap: Record<string, number> = {};
        for (const r of ratesJson.data) {
          rateMap[r.toCurrency] = r.rate;
        }
        setExchangeRates(rateMap);
      }
    } catch {}
  }, [token]);

  useEffect(() => {
    fetchData();
    addItem();
  }, [fetchData]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (customerRef.current && !customerRef.current.contains(e.target as Node)) setShowCustomerDropdown(false);
      if (vesselRef.current && !vesselRef.current.contains(e.target as Node)) setShowVesselDropdown(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Update exchange rate when currency changes
  useEffect(() => {
    if (currency !== baseCurrency && exchangeRates[currency]) {
      setExchangeRate(exchangeRates[currency]);
    } else if (currency === baseCurrency) {
      setExchangeRate(1);
    }
  }, [currency, exchangeRates, baseCurrency]);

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

  async function fetchProducts(search: string) {
    try {
      const res = await fetch(`/api/products?search=${encodeURIComponent(search)}`, { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      if (json.success) setProducts(json.data);
    } catch {}
  }

  async function fetchPriceHistory(productId: number) {
    try {
      const res = await fetch(`/api/quotations/price-history?productId=${productId}`, { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      if (json.success) {
        setPriceHistory(json.data.history);
        setPriceStats(json.data.stats);
        if (json.data.history.length > 0) setShowPriceHistory(true);
      }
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

  function applyExchangeRate(items: LineItem[], rate: number): LineItem[] {
    return items.map(item => {
      const baseRate = item.rateInBaseCurrency || item.rate;
      const convertedRate = rate > 0 ? baseRate / rate : baseRate;
      const qty = item.quantity || 0;
      const disc = item.discount || 0;
      const gst = item.gstRate || 0;
      const lineAmount = qty * convertedRate;
      const discountAmt = (lineAmount * disc) / 100;
      const amount = lineAmount - discountAmt;
      const taxAmount = (amount * gst) / 100;
      return {
        ...item,
        rate: convertedRate,
        amount,
        taxAmount,
        total: amount + taxAmount,
      };
    });
  }

  function handleCurrencyChange(newCurrency: string) {
    const oldCurrency = currency;
    setCurrency(newCurrency);
    
    if (newCurrency !== baseCurrency && exchangeRates[newCurrency]) {
      const rate = exchangeRates[newCurrency];
      setExchangeRate(rate);
      setItems(applyExchangeRate(items, rate));
    } else if (newCurrency === baseCurrency) {
      setExchangeRate(1);
      setItems(items.map(item => {
        const baseRate = item.rateInBaseCurrency || item.rate;
        const qty = item.quantity || 0;
        const disc = item.discount || 0;
        const gst = item.gstRate || 0;
        const lineAmount = qty * baseRate;
        const discountAmt = (lineAmount * disc) / 100;
        const amount = lineAmount - discountAmt;
        const taxAmount = (amount * gst) / 100;
        return { ...item, rate: baseRate, amount, taxAmount, total: amount + taxAmount };
      }));
    }
  }

  function addItem() {
    setItems([...items, {
      id: Math.random().toString(36).substring(7),
      productId: null, productCode: '', productName: '', description: '',
      descriptionAr: '', descriptionZh: '', descriptionZhTw: '', descriptionRu: '',
      unit: 'Nos', hsnCode: '', quantity: 1, rate: 0, rateInBaseCurrency: 0,
      discount: 0, discountType: 'percent', gstRate: 18,
      amount: 0, taxAmount: 0, total: 0, purchaseCost: 0, profit: 0, marginPercent: 0,
    }]);
  }

  function removeItem(id: string) {
    if (items.length <= 1) return;
    setItems(items.filter(i => i.id !== id));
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
          // Open price intelligence popup
          setPricePopupProduct({ id: product.id, name: product.name });
          setPricePopupForItem(item.id);
          setShowPricePopup(true);
          setShowProductSuggestions(null);
          setProductSuggestions([]);
        }
      }

      if (field === 'productCode') {
        fetchProductSuggestions(value);
        setShowProductSuggestions(value ? id : null);
      }

      return recalculateItem(updated);
    }));
  }

  function recalculateItem(item: LineItem): LineItem {
    const qty = item.quantity || 0;
    const rate = item.rate || 0;
    const disc = item.discount || 0;
    const gst = item.gstRate || 0;
    const lineAmount = qty * rate;
    
    let discountAmt = 0;
    if (item.discountType === 'percent') {
      discountAmt = (lineAmount * disc) / 100;
    } else {
      discountAmt = disc;
    }
    
    item.rateInBaseCurrency = rate * (exchangeRate || 1);
    item.amount = lineAmount - discountAmt;
    item.taxAmount = (item.amount * gst) / 100;
    item.total = item.amount + item.taxAmount;
    
    // Calculate profit
    const costTotal = (item.purchaseCost || 0) * qty;
    item.profit = item.amount - costTotal;
    item.marginPercent = item.amount > 0 ? (item.profit / item.amount) * 100 : 0;

    return item;
  }

  function selectProductSuggestion(itemId: string, product: ProductMatch) {
    setItems(prev => prev.map(item => {
      if (item.id !== itemId) return item;
      const updated = {
        ...item,
        productId: product.id,
        productCode: product.code,
        productName: product.name,
        unit: product.unit,
        hsnCode: product.hsnCode,
        gstRate: product.gstRate,
        purchaseCost: product.purchaseCost || 0,
      };
      if (product.id) {
        setPricePopupProduct({ id: product.id, name: product.name });
        setPricePopupForItem(itemId);
        setShowPricePopup(true);
      }
      setShowProductSuggestions(null);
      setProductSuggestions([]);
      return recalculateItem(updated);
    }));
  }

  function handleApplyPriceFromHistory(itemId: string, priceData: { description?: string; rate: number; unit?: string; discount?: number; productCode?: string; hsnCode?: string; gstRate?: number }) {
    setItems(prev => prev.map(item => {
      if (item.id !== itemId) return item;
      const updated = {
        ...item,
        description: priceData.description || item.description,
        rate: priceData.rate || item.rate,
        unit: priceData.unit || item.unit,
        discount: priceData.discount !== undefined ? priceData.discount : item.discount,
        productCode: priceData.productCode || item.productCode,
        hsnCode: priceData.hsnCode || item.hsnCode,
        gstRate: priceData.gstRate || item.gstRate,
      };
      return recalculateItem(updated);
    }));
    setShowPricePopup(false);
    toast.success('Price applied from history');
  }

  function applyPriceToItem(itemId: string, historyItem: any) {
    setItems(prev => prev.map(item => {
      if (item.id !== itemId) return item;
      return recalculateItem({ 
        ...item, 
        description: historyItem.description || item.description,
        rate: historyItem.rate || item.rate,
        unit: historyItem.unit || item.unit,
      });
    }));
    setShowPriceHistory(false);
    setShowPriceHistoryForItem(null);
    toast.success('Price applied from history');
  }

  function addAdditionalCharge(charge?: typeof DEFAULT_CHARGES[0]) {
    const chargeData = charge || { description: '', amount: 0, currency, gstRate: 18, taxAmount: 0, remarks: '' };
    setAdditionalCharges([...additionalCharges, {
      id: Math.random().toString(36).substring(7),
      ...chargeData,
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
    if (i.discountType === 'percent') return sum + ((lineAmount * i.discount) / 100);
    return sum + i.discount;
  }, 0);
  const taxableTotal = items.reduce((sum, i) => sum + i.amount, 0);

  // Overall discount
  let overallDiscountAmount = 0;
  if (overallDiscountType === 'percent') {
    overallDiscountAmount = (taxableTotal * overallDiscountValue) / 100;
  } else if (overallDiscountType === 'fixed') {
    overallDiscountAmount = overallDiscountValue;
  }

  const afterOverallDiscount = taxableTotal - overallDiscountAmount;

  // GST on items
  const taxTotal = items.reduce((sum, i) => sum + i.taxAmount, 0);
  
  // Tax breakup by rate
  const taxBreakup: Record<number, { taxable: number; cgst: number; sgst: number; igst: number }> = {};
  items.forEach(item => {
    const rate = item.gstRate;
    if (!taxBreakup[rate]) taxBreakup[rate] = { taxable: 0, cgst: 0, sgst: 0, igst: 0 };
    taxBreakup[rate].taxable += item.amount;
    taxBreakup[rate].cgst += item.taxAmount / 2;
    taxBreakup[rate].sgst += item.taxAmount / 2;
  });

  // Additional charges
  const additionalChargesTotal = additionalCharges.reduce((sum, c) => sum + c.amount, 0);
  const additionalChargesTax = additionalCharges.reduce((sum, c) => sum + c.taxAmount, 0);

  const grandTotal = afterOverallDiscount + taxTotal + additionalChargesTotal + additionalChargesTax;

  // Profit analysis
  const totalCost = items.reduce((sum, i) => sum + ((i.purchaseCost || 0) * i.quantity), 0);
  const profitTotal = items.reduce((sum, i) => sum + (i.profit || 0), 0);
  const marginPercent = taxableTotal > 0 ? (profitTotal / taxableTotal) * 100 : 0;

  // Translation
  async function translateAll(targetLang: string) {
    setTranslating(true);
    const fieldsToTranslate = [
      ...items.map((item, idx) => ({ type: 'item', idx, field: 'description', text: item.description })),
      { type: 'remarks', idx: -1, field: 'remarks', text: remarks },
      { type: 'terms', idx: -1, field: 'terms', text: termsAndConditions },
    ];

    const translatedFields: Record<string, any> = {};

    for (const f of fieldsToTranslate) {
      if (!f.text) continue;
      try {
        const res = await fetch('/api/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ text: f.text, targetLang }),
        });
        const json = await res.json();
        if (json.success) {
          const key = `${f.type}_${f.idx}_${f.field}`;
          translatedFields[key] = json.data.translatedText;
        }
      } catch {}
    }

    // Apply translations
    const fieldMap: Record<string, string> = {
      'ar': 'descriptionAr',
      'zh-CN': 'descriptionZh',
      'zh-TW': 'descriptionZhTw',
      'ru': 'descriptionRu',
    };
    const targetField = fieldMap[targetLang] || 'descriptionAr';

    setItems(prev => prev.map((item, idx) => {
      const key = `item_${idx}_description`;
      if (translatedFields[key]) {
        return { ...item, [targetField]: translatedFields[key] };
      }
      return item;
    }));

    setTranslating(false);
    toast.success('Translation complete');
  }

  async function handleImportRFQ(e: React.FormEvent) {
    e.preventDefault();
    const file = fileInputRef.current?.files?.[0];
    if (!file) { toast.error('Please select a file'); return; }

    setImporting(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      if (selectedCustomer) formData.append('customerId', String(selectedCustomer.id));
      if (selectedVessel) formData.append('vesselId', String(selectedVessel.id));

      const res = await fetch('/api/rfq/import', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const json = await res.json();
      if (!json.success) { toast.error(json.error); return; }

      // Load the imported quotation items
      const importedItems = json.data.quotation.items.map((qi: any) => ({
        id: Math.random().toString(36).substring(7),
        productId: qi.productId,
        productCode: qi.productCode || '',
        productName: qi.productName || '',
        description: qi.description || '',
        descriptionAr: '', descriptionZh: '', descriptionZhTw: '', descriptionRu: '',
        unit: qi.unit || 'Nos',
        hsnCode: qi.hsnCode || '',
        quantity: qi.quantity || 1,
        rate: qi.rate || 0,
        rateInBaseCurrency: 0,
        discount: qi.discount || 0,
        discountType: 'percent',
        gstRate: qi.gstRate || 18,
        amount: qi.amount || 0,
        taxAmount: qi.taxAmount || 0,
        total: qi.total || 0,
        purchaseCost: qi.purchaseCost || 0,
        profit: 0,
        marginPercent: 0,
      }));

      setItems(importedItems);
      setImportMatches(json.data.matches || []);
      setImportNewProducts(json.data.newProducts || []);
      setShowImportModal(false);
      toast.success(`Imported ${json.data.totalExtracted} items from RFQ`);
    } catch { toast.error('Failed to import RFQ'); }
    finally { setImporting(false); }
  }

  async function handleCreateNewProduct(productName: string, unit: string) {
    try {
      const code = `NEW-${Date.now().toString(36).toUpperCase()}`;
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ code, name: productName, unit, description: productName }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success(`Product "${productName}" created`);
        fetchProducts('');
        return json.data;
      }
    } catch { toast.error('Failed to create product'); }
    return null;
  }

  async function handleCreateAllNewProducts() {
    for (const np of importNewProducts) {
      await handleCreateNewProduct(np.productName, np.unit);
    }
    toast.success('All new products created');
    setImportNewProducts([]);
  }

  async function handleSave(status: string) {
    setSaving(true);
    try {
      const payload = {
        customerId: selectedCustomer?.id || null,
        vesselId: selectedVessel?.id || null,
        date, currency, exchangeRate, baseCurrency, remarks, termsAndConditions, status,
        subtotal, discountTotal: itemDiscountTotal + overallDiscountAmount,
        overallDiscountType, overallDiscountValue,
        additionalChargesTotal,
        taxTotal, grandTotal,
        profitTotal, marginPercent,
        items: items.map(i => ({
          productId: i.productId, productCode: i.productCode, productName: i.productName,
          description: i.description, unit: i.unit, hsnCode: i.hsnCode,
          quantity: i.quantity, rate: i.rate, rateInBaseCurrency: i.rateInBaseCurrency,
          discount: i.discount, discountType: i.discountType,
          gstRate: i.gstRate, amount: i.amount, taxAmount: i.taxAmount, total: i.total,
          purchaseCost: i.purchaseCost, profit: i.profit, marginPercent: i.marginPercent,
          descriptionAr: i.descriptionAr, descriptionZh: i.descriptionZh,
          descriptionZhTw: i.descriptionZhTw, descriptionRu: i.descriptionRu,
        })),
        additionalCharges: additionalCharges.map(c => ({
          description: c.description, amount: c.amount, currency: c.currency,
          gstRate: c.gstRate, taxAmount: c.taxAmount, remarks: c.remarks,
        })),
      };

      const res = await fetch('/api/quotations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!json.success) { toast.error(json.error); return; }
      toast.success(`Quotation ${json.data.quotationNumber} created`);
      router.push('/quotations');
    } catch { toast.error('Failed to save quotation'); }
    finally { setSaving(false); }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold tracking-tight">New Quotation</h1>
          <p className="text-muted-foreground mt-1">Create a professional quotation</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowImportModal(true)}
            className="flex items-center gap-2 px-3 py-2 rounded-xl border border-border text-sm hover:bg-muted transition-colors">
            <Upload className="w-4 h-4" /> Import RFQ
          </button>
          <button onClick={() => handleSave('draft')} disabled={saving}
            className="px-4 py-2 rounded-xl border border-border text-sm hover:bg-muted transition-colors disabled:opacity-50">
            Save Draft
          </button>
          <button onClick={() => handleSave('sent')} disabled={saving}
            className="px-6 py-2 bg-primary text-primary-foreground rounded-xl text-sm hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center gap-2">
            {saving && <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
            Create Quotation
          </button>
        </div>
      </div>

      {/* Customer & Vessel Selection */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 bg-card border border-border rounded-xl p-5">
        <div ref={customerRef} className="relative">
          <label className="block text-xs font-medium text-muted-foreground mb-1">Customer</label>
          {selectedCustomer ? (
            <div className="flex items-center justify-between px-3 py-2 bg-background border border-input rounded-xl text-sm">
              <span>{selectedCustomer.companyName}</span>
              <button onClick={() => setSelectedCustomer(null)} className="text-muted-foreground hover:text-foreground">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <>
              <div className="relative">
                <input type="text" value={customerSearch}
                  onChange={(e) => { setCustomerSearch(e.target.value); fetchCustomers(e.target.value); setShowCustomerDropdown(true); }}
                  placeholder="Search customer..."
                  className="w-full pl-9 pr-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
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

        <div ref={vesselRef} className="relative">
          <label className="block text-xs font-medium text-muted-foreground mb-1">Vessel</label>
          {selectedVessel ? (
            <div className="flex items-center justify-between px-3 py-2 bg-background border border-input rounded-xl text-sm">
              <span>{selectedVessel.vesselName}</span>
              <button onClick={() => setSelectedVessel(null)} className="text-muted-foreground hover:text-foreground">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <>
              <div className="relative">
                <input type="text" value={vesselSearch}
                  onChange={(e) => { setVesselSearch(e.target.value); fetchVessels(e.target.value); setShowVesselDropdown(true); }}
                  placeholder="Search vessel..."
                  className="w-full pl-9 pr-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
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

        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1">Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
            className="w-full px-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
        </div>

        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1">Currency</label>
          <div className="flex gap-1">
            <select value={currency} onChange={(e) => handleCurrencyChange(e.target.value)}
              className="flex-1 px-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring">
              {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <button onClick={() => setShowRatesModal(true)}
              className="px-2 py-2 bg-background border border-input rounded-xl text-muted-foreground hover:text-foreground"
              title="Exchange Rates">
              <Settings className="w-4 h-4" />
            </button>
          </div>
          {currency !== baseCurrency && (
            <p className="text-[10px] text-muted-foreground mt-0.5">
              1 {currency} = {exchangeRate?.toFixed(4)} {baseCurrency}
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1">Actions</label>
          <div className="flex gap-1">
            <button onClick={() => setShowDiscountPanel(!showDiscountPanel)}
              className={`flex-1 flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                showDiscountPanel ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' : 'bg-background border border-input hover:bg-muted'
              }`}>
              <BadgePercent className="w-3.5 h-3.5" /> Discount
            </button>
            <button onClick={() => setShowTranslationPanel(!showTranslationPanel)}
              className={`flex-1 flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                showTranslationPanel ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300' : 'bg-background border border-input hover:bg-muted'
              }`}>
              <Globe className="w-3.5 h-3.5" /> Translate
            </button>
            {isAdmin && (
              <button onClick={() => setShowProfitPanel(!showProfitPanel)}
                className={`flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                  showProfitPanel ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' : 'bg-background border border-input hover:bg-muted'
                }`}>
                <TrendingUp className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Overall Discount Panel */}
      {showDiscountPanel && (
        <div className="bg-card border border-blue-200 dark:border-blue-800 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <BadgePercent className="w-4 h-4 text-blue-500" />
              Overall Discount
            </h3>
            <button onClick={() => setShowDiscountPanel(false)} className="text-muted-foreground hover:text-foreground">
              <X className="w-4 h-4" />
            </button>
          </div>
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
                <span className="text-sm text-muted-foreground">
                  {overallDiscountType === 'percent' ? '%' : currency}
                </span>
                {overallDiscountValue > 0 && (
                  <span className="text-sm text-green-600 font-medium">
                    (-{formatCurrency(overallDiscountAmount, currency)})
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Translation Panel */}
      {showTranslationPanel && (
        <div className="bg-card border border-purple-200 dark:border-purple-800 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Globe className="w-4 h-4 text-purple-500" />
              Language Translation
            </h3>
            <button onClick={() => setShowTranslationPanel(false)} className="text-muted-foreground hover:text-foreground">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-3">
            <select value={targetLanguage} onChange={(e) => setTargetLanguage(e.target.value)}
              className="px-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring">
              {LANGUAGES.map(l => (
                <option key={l.code} value={l.code}>{l.label} ({l.nativeLabel})</option>
              ))}
            </select>
            <button onClick={() => translateAll(targetLanguage)} disabled={translating}
              className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-xl text-sm hover:bg-purple-700 disabled:opacity-50">
              {translating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Globe className="w-3.5 h-3.5" />}
              Translate All
            </button>
            <p className="text-xs text-muted-foreground">
              Translates: Descriptions, Remarks, Terms & Conditions
            </p>
          </div>
        </div>
      )}

      {/* Profit Analysis Panel */}
      {showProfitPanel && isAdmin && (
        <div className="bg-card border border-emerald-200 dark:border-emerald-800 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-500" />
              Profit Analysis
            </h3>
            <button onClick={() => setShowProfitPanel(false)} className="text-muted-foreground hover:text-foreground">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="px-3 py-2 bg-muted rounded-lg">
              <p className="text-xs text-muted-foreground">Total Cost</p>
              <p className="font-semibold">{formatCurrency(totalCost, currency)}</p>
            </div>
            <div className="px-3 py-2 bg-muted rounded-lg">
              <p className="text-xs text-muted-foreground">Selling Price</p>
              <p className="font-semibold">{formatCurrency(taxableTotal, currency)}</p>
            </div>
            <div className="px-3 py-2 bg-emerald-50 dark:bg-emerald-950/30 rounded-lg">
              <p className="text-xs text-muted-foreground">Profit</p>
              <p className="font-semibold text-emerald-600">{formatCurrency(profitTotal, currency)}</p>
            </div>
            <div className="px-3 py-2 bg-blue-50 dark:bg-blue-950/30 rounded-lg">
              <p className="text-xs text-muted-foreground">Margin %</p>
              <p className="font-semibold text-blue-600">{marginPercent.toFixed(2)}%</p>
            </div>
          </div>
        </div>
      )}

      {/* Price History Panel */}
      {showPriceHistory && priceHistory.length > 0 && (
        <div className="bg-card border border-blue-200 dark:border-blue-800 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <History className="w-4 h-4 text-blue-500" />
              Price History - {showPriceHistoryForItem ? 'Item' : 'Last 10 Quotations'}
            </h3>
            <button onClick={() => setShowPriceHistory(false)} className="text-muted-foreground hover:text-foreground">
              <X className="w-4 h-4" />
            </button>
          </div>

          {priceStats && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
              <div className="px-3 py-2 bg-blue-50 dark:bg-blue-950/30 rounded-lg">
                <p className="text-xs text-muted-foreground">Last Price</p>
                <p className="font-semibold">{formatCurrency(priceStats.lastPrice)}</p>
              </div>
              <div className="px-3 py-2 bg-green-50 dark:bg-green-950/30 rounded-lg">
                <p className="text-xs text-muted-foreground">Lowest</p>
                <p className="font-semibold">{formatCurrency(priceStats.lowestPrice)}</p>
              </div>
              <div className="px-3 py-2 bg-red-50 dark:bg-red-950/30 rounded-lg">
                <p className="text-xs text-muted-foreground">Highest</p>
                <p className="font-semibold">{formatCurrency(priceStats.highestPrice)}</p>
              </div>
              <div className="px-3 py-2 bg-purple-50 dark:bg-purple-950/30 rounded-lg">
                <p className="text-xs text-muted-foreground">Average</p>
                <p className="font-semibold">{formatCurrency(priceStats.averagePrice)}</p>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-1.5 pr-2 font-medium text-muted-foreground">QTN #</th>
                  <th className="text-left py-1.5 pr-2 font-medium text-muted-foreground">Date</th>
                  <th className="text-left py-1.5 pr-2 font-medium text-muted-foreground">Customer</th>
                  <th className="text-left py-1.5 pr-2 font-medium text-muted-foreground">Vessel</th>
                  <th className="text-right py-1.5 pr-2 font-medium text-muted-foreground">Qty</th>
                  <th className="text-right py-1.5 pr-2 font-medium text-muted-foreground">Rate</th>
                  <th className="text-right py-1.5 pr-2 font-medium text-muted-foreground">Currency</th>
                  <th className="text-left py-1.5 font-medium text-muted-foreground">Unit</th>
                </tr>
              </thead>
              <tbody>
                {priceHistory.map((h: any, idx: number) => (
                  <tr key={idx}
                    onClick={() => showPriceHistoryForItem && applyPriceToItem(showPriceHistoryForItem, h)}
                    className="border-b border-border/30 hover:bg-muted/50 cursor-pointer transition-colors">
                    <td className="py-1.5 pr-2 font-mono">{h.quotationNumber}</td>
                    <td className="py-1.5 pr-2">{formatDate(h.date)}</td>
                    <td className="py-1.5 pr-2">{h.customerName || '-'}</td>
                    <td className="py-1.5 pr-2">{h.vesselName || '-'}</td>
                    <td className="py-1.5 pr-2 text-right">{h.quantity}</td>
                    <td className="py-1.5 pr-2 text-right font-medium">{formatCurrency(h.rate, h.currency || currency)}</td>
                    <td className="py-1.5 pr-2 text-right">{h.currency || currency}</td>
                    <td className="py-1.5">{h.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {showPriceHistoryForItem && (
            <p className="text-xs text-blue-600 mt-2">Click any row to apply its price to the current item</p>
          )}
        </div>
      )}

      {/* Line Items */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50 border-b border-border">
                <th className="text-left py-3 px-3 font-medium text-muted-foreground w-[200px]">Product</th>
                <th className="text-left py-3 px-3 font-medium text-muted-foreground">Description</th>
                <th className="text-center py-3 px-3 font-medium text-muted-foreground w-[55px]">Unit</th>
                <th className="text-right py-3 px-3 font-medium text-muted-foreground w-[65px]">Qty</th>
                <th className="text-right py-3 px-3 font-medium text-muted-foreground w-[95px]">Rate</th>
                <th className="text-right py-3 px-3 font-medium text-muted-foreground w-[65px]">Disc %</th>
                <th className="text-right py-3 px-3 font-medium text-muted-foreground w-[70px]">GST %</th>
                <th className="text-right py-3 px-3 font-medium text-muted-foreground w-[95px]">Amount</th>
                {showProfitPanel && isAdmin && (
                  <th className="text-right py-3 px-3 font-medium text-muted-foreground w-[80px]">Cost</th>
                )}
                <th className="text-center py-3 px-3 font-medium text-muted-foreground w-[35px]"></th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => (
                <tr key={item.id} className="border-b border-border/50">
                  <td className="py-2 px-3">
                    <div className="relative">
                      <input type="text"
                        placeholder="Search or type product..."
                        value={item.productCode || item.productName}
                        onChange={(e) => updateItem(item.id, 'productCode', e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-background border border-input rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                      {showProductSuggestions === item.id && productSuggestions.length > 0 && (
                        <div className="absolute z-50 mt-1 w-[340px] bg-card border border-border rounded-lg shadow-lg max-h-56 overflow-y-auto">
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
                    <div className="relative group">
                      <input type="text" value={item.description}
                        onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-background border border-input rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                        placeholder="Description" />
                      {(item.descriptionAr || item.descriptionZh || item.descriptionZhTw || item.descriptionRu) && (
                        <div className="absolute top-full left-0 mt-1 w-full bg-card border border-border rounded-lg shadow-lg p-2 hidden group-hover:block z-50">
                          {item.descriptionAr && <p className="text-xs text-muted-foreground border-b border-border/50 pb-1 mb-1">🇦🇪 {item.descriptionAr}</p>}
                          {item.descriptionZh && <p className="text-xs text-muted-foreground border-b border-border/50 pb-1 mb-1">🇨🇳 {item.descriptionZh}</p>}
                          {item.descriptionZhTw && <p className="text-xs text-muted-foreground border-b border-border/50 pb-1 mb-1">🇹🇼 {item.descriptionZhTw}</p>}
                          {item.descriptionRu && <p className="text-xs text-muted-foreground">🇷🇺 {item.descriptionRu}</p>}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="py-2 px-3">
                    <input type="text" value={item.unit}
                      onChange={(e) => updateItem(item.id, 'unit', e.target.value)}
                      className="w-full px-2 py-1.5 bg-background border border-input rounded-lg text-xs text-center focus:outline-none focus:ring-2 focus:ring-ring" />
                  </td>
                  <td className="py-2 px-3">
                    <input type="number" value={item.quantity}
                      onChange={(e) => updateItem(item.id, 'quantity', parseFloat(e.target.value) || 0)}
                      className="w-full px-2 py-1.5 bg-background border border-input rounded-lg text-xs text-right focus:outline-none focus:ring-2 focus:ring-ring" min="0" step="0.01" />
                  </td>
                  <td className="py-2 px-3">
                    <div className="flex items-center gap-1">
                      <input type="number" value={item.rate}
                        onChange={(e) => updateItem(item.id, 'rate', parseFloat(e.target.value) || 0)}
                        className="w-full px-2 py-1.5 bg-background border border-input rounded-lg text-xs text-right focus:outline-none focus:ring-2 focus:ring-ring" min="0" step="0.01" />
                      {item.productId && (
                        <button onClick={() => { fetchPriceHistory(item.productId!); setShowPriceHistoryForItem(item.id); }}
                          className="p-1 rounded hover:bg-blue-50 text-muted-foreground hover:text-blue-600"
                          title="Price History">
                          <History className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="py-2 px-3">
                    <input type="number" value={item.discount}
                      onChange={(e) => updateItem(item.id, 'discount', parseFloat(e.target.value) || 0)}
                      className="w-full px-2 py-1.5 bg-background border border-input rounded-lg text-xs text-right focus:outline-none focus:ring-2 focus:ring-ring" min="0" step="0.1" />
                  </td>
                  <td className="py-2 px-3">
                    <select value={item.gstRate}
                      onChange={(e) => updateItem(item.id, 'gstRate', parseFloat(e.target.value))}
                      className="w-full px-2 py-1.5 bg-background border border-input rounded-lg text-xs text-right focus:outline-none focus:ring-2 focus:ring-ring">
                      {GST_RATES.map(r => <option key={r} value={r}>{r}%</option>)}
                    </select>
                  </td>
                  <td className="py-2 px-3 text-right text-xs font-medium">{formatCurrency(item.total)}</td>
                  {showProfitPanel && isAdmin && (
                    <td className="py-2 px-3">
                      <div className="space-y-0.5">
                        <input type="number" value={item.purchaseCost}
                          onChange={(e) => updateItem(item.id, 'purchaseCost', parseFloat(e.target.value) || 0)}
                          className="w-full px-1.5 py-0.5 bg-background border border-input rounded text-[10px] text-right focus:outline-none focus:ring-1 focus:ring-ring"
                          min="0" step="0.01" placeholder="Cost" />
                        {item.profit !== 0 && (
                          <p className={`text-[10px] text-right ${item.profit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                            {formatCurrency(item.profit)}
                          </p>
                        )}
                      </div>
                    </td>
                  )}
                  <td className="py-2 px-3 text-center">
                    <button onClick={() => removeItem(item.id)}
                      className="p-1 rounded hover:bg-red-50 text-muted-foreground hover:text-red-600 transition-colors">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="p-3 border-t border-border flex items-center justify-between">
          <button onClick={addItem} className="flex items-center gap-1.5 text-sm text-primary hover:text-primary/80 font-medium transition-colors">
            <Plus className="w-4 h-4" /> Add Item
          </button>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{items.length} item{items.length !== 1 ? 's' : ''}</span>
            <span>•</span>
            <span>Qty: {items.reduce((s, i) => s + i.quantity, 0)}</span>
          </div>
        </div>
      </div>

      {/* Additional Charges */}
      <div className="bg-card border border-border rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Plus className="w-4 h-4 text-amber-500" />
            Additional Charges
          </h3>
          <div className="flex gap-2">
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
          <div className="overflow-x-auto mb-3">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-muted/30 border-b border-border">
                  <th className="text-left py-1.5 px-2 font-medium text-muted-foreground">Description</th>
                  <th className="text-right py-1.5 px-2 font-medium text-muted-foreground w-24">Amount</th>
                  <th className="text-center py-1.5 px-2 font-medium text-muted-foreground w-16">Currency</th>
                  <th className="text-center py-1.5 px-2 font-medium text-muted-foreground w-16">GST %</th>
                  <th className="text-right py-1.5 px-2 font-medium text-muted-foreground w-20">Tax</th>
                  <th className="text-left py-1.5 px-2 font-medium text-muted-foreground">Remarks</th>
                  <th className="text-center py-1.5 px-2 font-medium text-muted-foreground w-8"></th>
                </tr>
              </thead>
              <tbody>
                {additionalCharges.map((charge) => (
                  <tr key={charge.id} className="border-b border-border/30">
                    <td className="py-1.5 px-2">
                      <input type="text" value={charge.description}
                        onChange={(e) => updateAdditionalCharge(charge.id, 'description', e.target.value)}
                        className="w-full px-2 py-1 bg-background border border-input rounded text-[11px] focus:outline-none focus:ring-1 focus:ring-ring" />
                    </td>
                    <td className="py-1.5 px-2">
                      <input type="number" value={charge.amount}
                        onChange={(e) => updateAdditionalCharge(charge.id, 'amount', parseFloat(e.target.value) || 0)}
                        className="w-full px-2 py-1 bg-background border border-input rounded text-[11px] text-right focus:outline-none focus:ring-1 focus:ring-ring" min="0" step="0.01" />
                    </td>
                    <td className="py-1.5 px-2">
                      <select value={charge.currency}
                        onChange={(e) => updateAdditionalCharge(charge.id, 'currency', e.target.value)}
                        className="w-full px-1 py-1 bg-background border border-input rounded text-[11px] focus:outline-none focus:ring-1 focus:ring-ring">
                        {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </td>
                    <td className="py-1.5 px-2">
                      <select value={charge.gstRate}
                        onChange={(e) => updateAdditionalCharge(charge.id, 'gstRate', parseFloat(e.target.value))}
                        className="w-full px-1 py-1 bg-background border border-input rounded text-[11px] focus:outline-none focus:ring-1 focus:ring-ring">
                        {GST_RATES.map(r => <option key={r} value={r}>{r}%</option>)}
                      </select>
                    </td>
                    <td className="py-1.5 px-2 text-right font-medium">{formatCurrency(charge.taxAmount)}</td>
                    <td className="py-1.5 px-2">
                      <input type="text" value={charge.remarks}
                        onChange={(e) => updateAdditionalCharge(charge.id, 'remarks', e.target.value)}
                        className="w-full px-2 py-1 bg-background border border-input rounded text-[11px] focus:outline-none focus:ring-1 focus:ring-ring" placeholder="Optional..." />
                    </td>
                    <td className="py-1.5 px-2 text-center">
                      <button onClick={() => removeAdditionalCharge(charge.id)}
                        className="p-1 rounded hover:bg-red-50 text-muted-foreground hover:text-red-600">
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

      {/* Totals */}
      <div className="flex justify-end">
        <div className="w-full max-w-md bg-card border border-border rounded-xl p-5 space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Subtotal</span>
            <span>{formatCurrency(subtotal, currency)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Item Discount</span>
            <span className="text-green-600">-{formatCurrency(itemDiscountTotal, currency)}</span>
          </div>
          {overallDiscountAmount > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Overall Discount ({overallDiscountType === 'percent' ? `${overallDiscountValue}%` : 'Fixed'})</span>
              <span className="text-green-600">-{formatCurrency(overallDiscountAmount, currency)}</span>
            </div>
          )}
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Taxable Value</span>
            <span>{formatCurrency(afterOverallDiscount, currency)}</span>
          </div>
          {Object.entries(taxBreakup).map(([rate, data]: [string, any]) => (
            <div key={rate} className="flex justify-between text-xs text-muted-foreground pl-3">
              <span>GST @ {rate}% (CGST: {formatCurrency(data.cgst)} + SGST: {formatCurrency(data.sgst)})</span>
              <span>{formatCurrency(data.cgst + data.sgst)}</span>
            </div>
          ))}
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Total Tax</span>
            <span>{formatCurrency(taxTotal, currency)}</span>
          </div>
          {additionalChargesTotal > 0 && (
            <>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Additional Charges</span>
                <span>{formatCurrency(additionalChargesTotal, currency)}</span>
              </div>
              {additionalChargesTax > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Charges Tax</span>
                  <span>{formatCurrency(additionalChargesTax, currency)}</span>
                </div>
              )}
            </>
          )}
          <div className="flex justify-between text-lg font-bold border-t border-border pt-2">
            <span>Grand Total</span>
            <span>{formatCurrency(grandTotal, currency)}</span>
          </div>
          {currency !== baseCurrency && (
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>In {baseCurrency} (Rate: {exchangeRate?.toFixed(4)})</span>
              <span>{formatCurrency(grandTotal * (exchangeRate || 1), baseCurrency)}</span>
            </div>
          )}
          {showProfitPanel && isAdmin && (
            <div className="flex justify-between text-sm font-medium border-t border-border pt-2 mt-2">
              <span className="text-emerald-600">Estimated Profit</span>
              <span className="text-emerald-600">{formatCurrency(profitTotal, currency)} ({marginPercent.toFixed(1)}%)</span>
            </div>
          )}
        </div>
      </div>

      {/* Remarks & Terms */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">Remarks / Notes</label>
          <textarea value={remarks} onChange={(e) => setRemarks(e.target.value)}
            rows={3} className="w-full px-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
            placeholder="Enter any additional notes..." />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Terms & Conditions</label>
          <textarea value={termsAndConditions} onChange={(e) => setTermsAndConditions(e.target.value)}
            rows={3} className="w-full px-3 py-2 bg-background border border-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
            placeholder="Payment terms, delivery terms, validity..." />
        </div>
      </div>

      {/* RFQ Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-card border border-border rounded-2xl w-full max-w-lg shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-border">
              <div>
                <h2 className="text-lg font-semibold">Import RFQ</h2>
                <p className="text-xs text-muted-foreground mt-0.5">Upload Excel (.xlsx, .xls) or PDF</p>
              </div>
              <button onClick={() => setShowImportModal(false)} className="p-1 rounded-lg hover:bg-muted">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleImportRFQ} className="p-6 space-y-4">
              <div className="border-2 border-dashed border-border rounded-xl p-8 text-center hover:bg-muted/30 transition-colors cursor-pointer"
                onClick={() => fileInputRef.current?.click()}>
                <Upload className="w-10 h-10 mx-auto mb-3 text-muted-foreground" />
                <p className="text-sm font-medium mb-1">Click to upload or drag & drop</p>
                <p className="text-xs text-muted-foreground">Support: .xlsx, .xls, .pdf</p>
                <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.pdf" className="hidden" />
              </div>
              <p className="text-xs text-muted-foreground">
                The system will automatically detect tables, extract products, and create a quotation draft.
              </p>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowImportModal(false)}
                  className="px-4 py-2 rounded-xl border border-border text-sm hover:bg-muted">Cancel</button>
                <button type="submit" disabled={importing}
                  className="flex items-center gap-2 px-6 py-2 bg-primary text-primary-foreground rounded-xl text-sm hover:opacity-90 disabled:opacity-50">
                  {importing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  {importing ? 'Importing...' : 'Import & Create Draft'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import Matches Results */}
      {importMatches.length > 0 && (
        <div className="bg-card border border-emerald-200 dark:border-emerald-800 rounded-xl p-4">
          <h3 className="text-sm font-semibold flex items-center gap-2 mb-2">
            <Check className="w-4 h-4 text-emerald-500" />
            Product Matching Results
          </h3>
          <div className="space-y-2 text-xs">
            <p className="text-muted-foreground">
              {importMatches.length} products matched • {importNewProducts.length} new products detected
            </p>
            {importNewProducts.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-amber-600 font-medium">New Product Detected:</span>
                <button onClick={handleCreateAllNewProducts}
                  className="px-3 py-1 bg-amber-100 text-amber-700 rounded-lg text-xs font-medium hover:bg-amber-200 transition-colors">
                  Create All in Product Master
                </button>
              </div>
            )}
            {importNewProducts.map((np: any, idx: number) => (
              <div key={idx} className="flex items-center justify-between px-3 py-1.5 bg-amber-50 dark:bg-amber-950/20 rounded-lg">
                <span className="font-medium">{np.productName}</span>
                <span className="text-muted-foreground">{np.unit} • Qty: {np.quantity}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Exchange Rates Modal */}
      {showRatesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-card border border-border rounded-2xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-border">
              <h2 className="text-lg font-semibold">Exchange Rates</h2>
              <button onClick={() => setShowRatesModal(false)} className="p-1 rounded-lg hover:bg-muted">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3">
              <p className="text-xs text-muted-foreground mb-3">Set exchange rates against {baseCurrency} (INR)</p>
              {['USD', 'EUR', 'GBP', 'AED', 'SGD', 'JPY'].map(curr => (
                <div key={curr} className="flex items-center justify-between">
                  <span className="text-sm font-medium w-16">{curr} → {baseCurrency}</span>
                  <input type="number" value={exchangeRates[curr] || ''}
                    onChange={async (e) => {
                      const rate = parseFloat(e.target.value) || 0;
                      setExchangeRates(prev => ({ ...prev, [curr]: rate }));
                      try {
                        await fetch('/api/exchange-rates', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                          body: JSON.stringify({ fromCurrency: curr, toCurrency: baseCurrency, rate }),
                        });
                      } catch {}
                    }}
                    className="w-28 px-3 py-1.5 bg-background border border-input rounded-lg text-sm text-right focus:outline-none focus:ring-2 focus:ring-ring"
                    step="0.01" min="0" />
                </div>
              ))}
              <div className="flex justify-end pt-2">
                <button onClick={() => setShowRatesModal(false)}
                  className="px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm hover:opacity-90">
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Price Intelligence Popup */}
      <PriceHistoryPopup
        isOpen={showPricePopup}
        onClose={() => setShowPricePopup(false)}
        productId={pricePopupProduct?.id || null}
        productName={pricePopupProduct?.name || ''}
        vesselId={selectedVessel?.id}
        customerId={selectedCustomer?.id}
        companyName={selectedCustomer?.companyName || ''}
        currentCurrency={currency}
        onApplyPrice={(data) => pricePopupForItem && handleApplyPriceFromHistory(pricePopupForItem, data)}
      />
    </div>
  );
}
