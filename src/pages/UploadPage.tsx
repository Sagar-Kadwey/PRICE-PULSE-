import React, { useRef, useState } from 'react';
import Papa from 'papaparse';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Store,
  Upload,
} from 'lucide-react';
import { CompetitorListing, Language, Product, SaleRecord } from '../types/pricing';
import { parseMultipackString } from '../engine/pricingEngine';
import { downloadCSV, formatINR, t } from '../utils/format';
import { sanitizeCode, sanitizeText } from '../utils/sanitize';
import { Button, Card, Tabs } from '../components/ui/Primitives';

interface UploadPageProps {
  language: Language;
  existingProductIds: string[];
  onImportProducts: (products: Product[], mode: 'replace' | 'merge') => void;
  onImportSales: (sales: SaleRecord[], mode: 'replace' | 'merge') => void;
  onImportCompetitors: (listings: CompetitorListing[], mode: 'replace' | 'merge') => void;
  onExploreDemo: () => void;
  onGoToAdvice: () => void;
  onOpenPrivacy: () => void;
}

type UploadKind = 'products' | 'sales' | 'competitors';

interface FieldSpec {
  key: string;
  label: string;
  plainMissingHint: string;
  required: boolean;
  aliases: string[];
}

const PRODUCT_SCHEMA: FieldSpec[] = [
  {
    key: 'product_id',
    label: 'Product Code / ID',
    plainMissingHint: 'Each product needs a short code (like SKU01). If missing, we can generate one automatically.',
    required: false,
    aliases: ['product_id', 'sku', 'sku_id', 'item_id', 'id', 'product_code', 'code', 'barcode'],
  },
  {
    key: 'product_name',
    label: 'Product Name',
    plainMissingHint: 'Pick the column that has the name of each product.',
    required: true,
    aliases: ['product_name', 'name', 'title', 'item_name', 'product', 'item', 'description'],
  },
  {
    key: 'category',
    label: 'Category',
    plainMissingHint: 'Optional — groups products like Honey, Teas, or Nuts.',
    required: false,
    aliases: ['category', 'product_category', 'dept', 'department', 'group', 'type'],
  },
  {
    key: 'brand',
    label: 'Brand',
    plainMissingHint: 'Optional — defaults to your store name.',
    required: false,
    aliases: ['brand', 'brand_name', 'manufacturer', 'maker'],
  },
  {
    key: 'cost_price',
    label: 'Cost Price (₹)',
    plainMissingHint: 'Pick the column showing what each pack costs you to buy or make.',
    required: true,
    aliases: ['cost_price', 'unit_cost', 'cost', 'buy_price', 'purchase_price', 'cogs', 'landing_cost'],
  },
  {
    key: 'selling_price',
    label: 'Current Selling Price (₹)',
    plainMissingHint: 'Pick the column showing the price customers pay today.',
    required: true,
    aliases: ['selling_price', 'price', 'sale_price', 'mrp', 'retail_price', 'current_price', 'sp'],
  },
  {
    key: 'stock_quantity',
    label: 'Stock On Hand',
    plainMissingHint: 'Optional — how many packs you currently have in stock.',
    required: false,
    aliases: ['stock_quantity', 'stock', 'inventory', 'qty', 'quantity', 'on_hand', 'available_stock'],
  },
  {
    key: 'units_sold',
    label: 'Monthly Units Sold',
    plainMissingHint: 'Optional — roughly how many packs you sell in 30 days.',
    required: false,
    aliases: ['units_sold', 'monthly_units', 'monthly_sales', 'sold', 'units', 'qty_sold', 'sales_30d'],
  },
  {
    key: 'pack_size',
    label: 'Pack Size (e.g. 500)',
    plainMissingHint: 'Optional — if missing, we read pack size automatically from the product name (like "500g").',
    required: false,
    aliases: ['pack_size', 'size', 'weight', 'volume', 'net_weight', 'pack_qty', 'quantity_value'],
  },
  {
    key: 'pack_unit',
    label: 'Pack Unit (g, kg, ml, l, pieces)',
    plainMissingHint: 'Optional — if missing, we read the unit automatically from the product name.',
    required: false,
    aliases: ['pack_unit', 'unit', 'uom', 'weight_unit', 'measure', 'unit_type'],
  },
];

const SALES_SCHEMA: FieldSpec[] = [
  {
    key: 'date',
    label: 'Sale Date',
    plainMissingHint: 'Pick the column containing the sale date (e.g. 2026-11-15).',
    required: true,
    aliases: ['date', 'sale_date', 'order_date', 'week_start', 'week', 'period', 'day'],
  },
  {
    key: 'product_id',
    label: 'Product Code / ID',
    plainMissingHint: 'Pick the column matching your product code (SKU).',
    required: true,
    aliases: ['product_id', 'sku', 'sku_id', 'item_id', 'id', 'product_code'],
  },
  {
    key: 'units_sold',
    label: 'Units Sold',
    plainMissingHint: 'Pick the column showing how many packs were sold.',
    required: true,
    aliases: ['units_sold', 'units', 'qty', 'quantity', 'qty_sold', 'volume'],
  },
  {
    key: 'revenue',
    label: 'Total Sales Revenue (₹)',
    plainMissingHint: 'Pick the column showing total ₹ revenue for that row.',
    required: true,
    aliases: ['revenue', 'sales', 'total_sales', 'amount', 'total', 'gross_sales', 'net_sales'],
  },
];

const COMPETITOR_SCHEMA: FieldSpec[] = [
  {
    key: 'competitor_name',
    label: 'Competitor / Store Name',
    plainMissingHint: 'Pick the column with the competitor or store name.',
    required: true,
    aliases: ['competitor_name', 'competitor', 'seller', 'store', 'merchant', 'shop', 'platform'],
  },
  {
    key: 'listing_title',
    label: 'Competitor Product Title',
    plainMissingHint: 'Pick the column with the competitor product name.',
    required: true,
    aliases: ['listing_title', 'title', 'product_name', 'name', 'item_name', 'listing'],
  },
  {
    key: 'price',
    label: 'Competitor Price (₹)',
    plainMissingHint: 'Pick the column with the competitor selling price.',
    required: true,
    aliases: ['price', 'competitor_price', 'selling_price', 'listing_price', 'offer_price', 'mrp'],
  },
  {
    key: 'pack_size',
    label: 'Pack Size',
    plainMissingHint: 'Optional — auto-detected from title if not in a separate column.',
    required: false,
    aliases: ['pack_size', 'size', 'weight', 'volume', 'net_weight'],
  },
  {
    key: 'pack_unit',
    label: 'Pack Unit',
    plainMissingHint: 'Optional — auto-detected from title if not in a separate column.',
    required: false,
    aliases: ['pack_unit', 'unit', 'uom'],
  },
  {
    key: 'brand',
    label: 'Brand',
    plainMissingHint: 'Optional.',
    required: false,
    aliases: ['brand', 'brand_name'],
  },
  {
    key: 'category',
    label: 'Category',
    plainMissingHint: 'Optional.',
    required: false,
    aliases: ['category', 'product_category'],
  },
  {
    key: 'source_name',
    label: 'Source Name',
    plainMissingHint: 'Optional — defaults to "Uploaded CSV".',
    required: false,
    aliases: ['source_name', 'source', 'data_source', 'channel'],
  },
  {
    key: 'collection_date',
    label: 'Collection Date',
    plainMissingHint: 'Optional — defaults to today if omitted.',
    required: false,
    aliases: ['collection_date', 'date', 'collected_at', 'observed_date', 'updated_at', 'scraped_at'],
  },
];

function cleanHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

function autoMapColumns(headers: string[], schema: FieldSpec[]): Record<string, string> {
  const result: Record<string, string> = {};
  const usedHeaders = new Set<string>();

  for (const field of schema) {
    // 1. Exact alias match
    let matched = headers.find(
      (h) => !usedHeaders.has(h) && field.aliases.includes(cleanHeader(h))
    );
    // 2. Partial inclusion match
    if (!matched) {
      matched = headers.find((h) => {
        if (usedHeaders.has(h)) return false;
        const ch = cleanHeader(h);
        return field.aliases.some((al) => ch.includes(al) || al.includes(ch));
      });
    }
    if (matched) {
      result[field.key] = matched;
      usedHeaders.add(matched);
    } else {
      result[field.key] = '';
    }
  }
  return result;
}

function detectFileKind(headers: string[]): UploadKind {
  const norm = headers.map(cleanHeader);
  if (norm.some((h) => ['competitor_name', 'competitor', 'listing_title', 'collection_date'].includes(h))) {
    return 'competitors';
  }
  if (
    norm.some((h) => ['revenue', 'total_sales', 'sale_date', 'order_date'].includes(h)) &&
    !norm.some((h) => ['cost_price', 'unit_cost', 'cost'].includes(h))
  ) {
    return 'sales';
  }
  return 'products';
}

function parseNumeric(val: string | undefined): number {
  if (!val) return NaN;
  const cleaned = String(val).replace(/[₹$,\s]/g, '');
  return Number(cleaned);
}

interface PreviewEntry {
  rowNum: number;
  summary: string;
  secondary: string;
  errors: string[];
  warnings: string[];
  product?: Product;
  sale?: SaleRecord;
  competitor?: CompetitorListing;
}

export const UploadPage: React.FC<UploadPageProps> = ({
  language,
  existingProductIds,
  onImportProducts,
  onImportSales,
  onImportCompetitors,
  onExploreDemo,
  onGoToAdvice,
  onOpenPrivacy,
}) => {
  const [kind, setKind] = useState<UploadKind>('products');
  const [stage, setStage] = useState<'upload' | 'preview' | 'success'>('upload');
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [showColumnAdjuster, setShowColumnAdjuster] = useState(false);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [uploadConsent, setUploadConsent] = useState(false);
  const [importedCount, setImportedCount] = useState(0);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const schema =
    kind === 'products'
      ? PRODUCT_SCHEMA
      : kind === 'sales'
      ? SALES_SCHEMA
      : COMPETITOR_SCHEMA;

  const missingRequiredFields = schema.filter((f) => f.required && !mapping[f.key]);

  const handleFile = (file: File) => {
    setFileError(null);
    setUploadConsent(false);
    if (file.size > 5 * 1024 * 1024) {
      setFileError('This file is larger than 5 MB. Please upload a smaller CSV file.');
      return;
    }
    setFileName(sanitizeText(file.name, 100));
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        if (!results.data || results.data.length === 0) {
          setFileError('This file looks empty. Please choose a CSV file with product or sales rows.');
          return;
        }
        const cols = results.meta.fields || Object.keys(results.data[0]);
        const detectedKind = detectFileKind(cols);
        setKind(detectedKind);
        const chosenSchema =
          detectedKind === 'products'
            ? PRODUCT_SCHEMA
            : detectedKind === 'sales'
            ? SALES_SCHEMA
            : COMPETITOR_SCHEMA;
        const autoMapped = autoMapColumns(cols, chosenSchema);
        setHeaders(cols);
        setRawRows(results.data);
        setMapping(autoMapped);

        const anyMissingReq = chosenSchema.some((f) => f.required && !autoMapped[f.key]);
        setShowColumnAdjuster(anyMissingReq);
        setStage('preview');
      },
      error: (err) => {
        setFileError(`We could not read this CSV file (${err.message}). Please check the file format.`);
      },
    });
  };

  const buildPreviewRows = (): PreviewEntry[] => {
    const seenIds = new Set<string>();
    const todayStr = new Date().toISOString().slice(0, 10);

    return rawRows.map((raw, idx) => {
      const get = (k: string) => (mapping[k] ? (raw[mapping[k]] ?? '').trim() : '');
      const errors: string[] = [];
      const warnings: string[] = [];

      if (kind === 'products') {
        const pname = sanitizeText(get('product_name'), 120);
        const pid = sanitizeCode(get('product_id'), 40) || `SKU${String(idx + 1).padStart(3, '0')}`;
        const category = sanitizeText(get('category'), 60) || 'General';
        const brand = sanitizeText(get('brand'), 60) || 'My Store';
        const cost = parseNumeric(get('cost_price'));
        const price = parseNumeric(get('selling_price'));
        const stockRaw = parseNumeric(get('stock_quantity'));
        const stock = Number.isFinite(stockRaw) && stockRaw >= 0 ? stockRaw : 50;
        const unitsRaw = parseNumeric(get('units_sold'));
        const units = Number.isFinite(unitsRaw) && unitsRaw >= 0 ? unitsRaw : 30;

        let packSize = parseNumeric(get('pack_size'));
        let packUnit = get('pack_unit');
        if (!Number.isFinite(packSize) || packSize <= 0 || !packUnit) {
          const parsedFromTitle = parseMultipackString(pname);
          if (parsedFromTitle) {
            packSize = parsedFromTitle.baseQty;
            packUnit =
              parsedFromTitle.family === 'weight'
                ? 'g'
                : parsedFromTitle.family === 'volume'
                ? 'ml'
                : 'pieces';
          } else {
            packSize = Number.isFinite(packSize) && packSize > 0 ? packSize : 1;
            packUnit = packUnit || 'pieces';
          }
        }

        if (!pname) errors.push('Product name is missing.');
        if (seenIds.has(pid)) errors.push(`Duplicate product code "${pid}" in this file.`);
        else seenIds.add(pid);
        if (!Number.isFinite(cost) || cost <= 0) errors.push('Cost price must be a number greater than ₹0.');
        if (!Number.isFinite(price) || price <= 0) errors.push('Selling price must be a number greater than ₹0.');
        if (Number.isFinite(cost) && Number.isFinite(price) && price > 0 && price < cost) {
          warnings.push('Selling price is below cost price.');
        }

        return {
          rowNum: idx + 2,
          summary: pname || '(Missing product name)',
          secondary: `Cost ${Number.isFinite(cost) ? formatINR(cost) : '—'} · Price ${Number.isFinite(price) ? formatINR(price) : '—'} · ${packSize} ${packUnit}`,
          errors,
          warnings,
          product:
            errors.length === 0
              ? {
                  product_id: pid,
                  product_name: pname,
                  category,
                  brand,
                  cost_price: cost,
                  selling_price: price,
                  stock_quantity: stock,
                  units_sold: units,
                  pack_size: packSize,
                  pack_unit: packUnit,
                }
              : undefined,
        };
      }

      if (kind === 'sales') {
        const date = get('date');
        const pid = get('product_id');
        const units = parseNumeric(get('units_sold'));
        const revenue = parseNumeric(get('revenue'));

        if (!date || Number.isNaN(Date.parse(date))) errors.push('Date is missing or invalid.');
        if (!pid) errors.push('Product code is missing.');
        else if (existingProductIds.length > 0 && !existingProductIds.includes(pid)) {
          warnings.push(`Code "${pid}" isn't in your products list yet.`);
        }
        if (!Number.isFinite(units) || units < 0) errors.push('Units sold must be 0 or more.');
        if (!Number.isFinite(revenue) || revenue < 0) errors.push('Revenue must be 0 or more.');

        return {
          rowNum: idx + 2,
          summary: `${pid || '—'} · ${date || '—'}`,
          secondary: `${Number.isFinite(units) ? units : '—'} units · ${Number.isFinite(revenue) ? formatINR(revenue) : '—'}`,
          errors,
          warnings,
          sale:
            errors.length === 0
              ? { date, product_id: pid, units_sold: units, revenue }
              : undefined,
        };
      }

      // Competitor listings CSV
      const compName = sanitizeText(get('competitor_name'), 80);
      const title = sanitizeText(get('listing_title'), 140);
      const price = parseNumeric(get('price'));
      const sourceName = sanitizeText(get('source_name'), 80) || 'Owner Uploaded CSV';
      const collectionDate = get('collection_date') || todayStr;
      let packSize = parseNumeric(get('pack_size'));
      let packUnit = get('pack_unit');
      if (!Number.isFinite(packSize) || packSize <= 0 || !packUnit) {
        const parsed = parseMultipackString(title);
        if (parsed) {
          packSize = parsed.baseQty;
          packUnit = parsed.family === 'weight' ? 'g' : parsed.family === 'volume' ? 'ml' : 'pieces';
        } else {
          packSize = Number.isFinite(packSize) && packSize > 0 ? packSize : 1;
          packUnit = packUnit || 'pieces';
        }
      }

      if (!compName) errors.push('Competitor name is missing.');
      if (!title) errors.push('Competitor product title is missing.');
      if (!Number.isFinite(price) || price <= 0) errors.push('Price must be greater than ₹0.');

      return {
        rowNum: idx + 2,
        summary: `${title || '—'} (${compName || '—'})`,
        secondary: `${Number.isFinite(price) ? formatINR(price) : '—'} · ${packSize} ${packUnit} · ${collectionDate}`,
        errors,
        warnings,
        competitor:
          errors.length === 0
            ? {
                listing_id: `UPL-${Date.now()}-${idx}`,
                competitor_name: compName,
                listing_title: title,
                brand: get('brand') || undefined,
                category: get('category') || undefined,
                price,
                pack_size: packSize,
                pack_unit: packUnit,
                source_name: sourceName,
                collection_date: collectionDate,
                data_type: 'User Supplied',
              }
            : undefined,
      };
    });
  };

  const previewRows = stage === 'preview' ? buildPreviewRows() : [];
  const validRows = previewRows.filter((r) => r.errors.length === 0);
  const invalidCount = previewRows.length - validRows.length;

  const handleConfirmImport = () => {
    if (kind === 'products') {
      const items = validRows.map((r) => r.product!).filter(Boolean);
      onImportProducts(items, importMode);
      setImportedCount(items.length);
    } else if (kind === 'sales') {
      const items = validRows.map((r) => r.sale!).filter(Boolean);
      onImportSales(items, importMode);
      setImportedCount(items.length);
    } else {
      const items = validRows.map((r) => r.competitor!).filter(Boolean);
      onImportCompetitors(items, importMode);
      setImportedCount(items.length);
    }
    setStage('success');
  };

  const downloadSample = (sampleType: UploadKind) => {
    if (sampleType === 'products') {
      downloadCSV(
        'sample_products.csv',
        ['product_id', 'product_name', 'category', 'brand', 'cost_price', 'selling_price', 'stock_quantity', 'units_sold', 'pack_size', 'pack_unit'],
        [
          ['P01', 'Organic Wildflower Honey 500g', 'Honey & Sweeteners', 'My Store', 200, 330, 150, 90, 500, 'g'],
          ['P02', 'Raw California Almonds 500g', 'Nuts & Dry Fruits', 'My Store', 400, 520, 120, 110, 500, 'g'],
          ['P03', 'Darjeeling Green Tea 100g', 'Organic Teas', 'My Store', 110, 180, 90, 85, 100, 'g'],
        ]
      );
    } else if (sampleType === 'sales') {
      downloadCSV(
        'sample_sales.csv',
        ['date', 'product_id', 'units_sold', 'revenue'],
        [
          ['2026-10-05', 'P01', 35, 11550],
          ['2026-11-05', 'P01', 28, 9240],
          ['2026-12-01', 'P01', 22, 7260],
        ]
      );
    } else {
      downloadCSV(
        'sample_competitor_prices.csv',
        ['competitor_name', 'listing_title', 'price', 'pack_size', 'pack_unit', 'source_name', 'collection_date'],
        [
          ['NatureBasket', 'Natural Wildflower Honey 500g', 275, 500, 'g', 'Owner Market Check', '2026-12-09'],
          ['NutHouse', 'Raw California Almonds 500g', 600, 500, 'g', 'Owner Market Check', '2026-12-09'],
        ]
      );
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Simple 3-Step Progress Strip */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {[
          { num: 1, label: t(language, '1. Upload Products', '1. उत्पाद अपलोड'), done: stage === 'success', active: stage !== 'success' },
          { num: 2, label: t(language, '2. Compare Market Prices', '2. बाज़ार तुलना'), done: stage === 'success', active: false },
          { num: 3, label: t(language, '3. Get Price Advice', '3. मूल्य सलाह'), done: false, active: stage === 'success' },
        ].map((st) => (
          <div
            key={st.num}
            className={`px-3 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 ${
              st.done
                ? 'bg-emerald-brand/12 text-emerald-brand'
                : st.active
                ? 'bg-deep-teal text-white'
                : 'bg-white text-dark-forest/55'
            }`}
          >
            <span
              className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] shrink-0 ${
                st.done
                  ? 'bg-emerald-brand text-white'
                  : st.active
                  ? 'bg-olive text-dark-forest'
                  : 'bg-light-grey text-dark-forest/65'
              }`}
            >
              {st.done ? <Check className="w-3 h-3" /> : st.num}
            </span>
            <span className="truncate">{st.label}</span>
          </div>
        ))}
      </div>

      {/* Main Heading */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-dark-forest">
          {t(language, "Let's add your products", 'आइए अपने उत्पाद जोड़ें')}
        </h1>
        <p className="text-sm sm:text-base text-dark-forest/65 mt-1">
          {t(
            language,
            "Upload your product and sales data. We'll analyse your prices automatically.",
            'अपना उत्पाद और बिक्री डेटा अपलोड करें। हम आपकी कीमतों का स्वतः विश्लेषण करेंगे।'
          )}
        </p>
      </div>

      {/* STAGE 1: DRAG & DROP UPLOAD */}
      {stage === 'upload' && (
        <Card className="space-y-6">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files?.[0];
              if (file) handleFile(file);
            }}
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-deep-teal/25 hover:border-deep-teal rounded-[24px] bg-cream p-10 sm:p-14 text-center cursor-pointer transition-colors"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
              }}
            />
            <div className="w-16 h-16 rounded-2xl bg-white text-deep-teal flex items-center justify-center mx-auto shadow-sm mb-4">
              <Upload className="w-7 h-7" />
            </div>
            <p className="text-base sm:text-lg font-extrabold text-dark-forest">
              {t(language, 'Drop your CSV file here, or click to choose a file', 'अपनी CSV फ़ाइल यहाँ छोड़ें, या चुनने के लिए क्लिक करें')}
            </p>
            <p className="text-xs sm:text-sm text-dark-forest/60 mt-2 max-w-md mx-auto">
              Works with your own store CSV or sample datasets (Products, Sales History, or Competitor Prices). We detect your columns automatically.
            </p>
          </div>

          {fileError && (
            <div className="p-4 rounded-2xl bg-danger/10 text-danger text-sm font-semibold flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{fileError}</span>
            </div>
          )}

          {/* Friendly Sample Templates + Demo Shortcut */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-light-grey">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-dark-forest/60">Need a template?</span>
              <Button variant="secondary" size="sm" leftIcon={<Download className="w-3.5 h-3.5" />} onClick={() => downloadSample('products')}>
                Products CSV
              </Button>
              <Button variant="secondary" size="sm" leftIcon={<Download className="w-3.5 h-3.5" />} onClick={() => downloadSample('sales')}>
                Sales CSV
              </Button>
              <Button variant="secondary" size="sm" leftIcon={<Download className="w-3.5 h-3.5" />} onClick={() => downloadSample('competitors')}>
                Market Prices CSV
              </Button>
            </div>

            <Button
              variant="olive"
              size="sm"
              leftIcon={<Store className="w-4 h-4" />}
              onClick={onExploreDemo}
            >
              {t(language, 'Try Demo Store Instead', 'डेमो स्टोर आज़माएँ')}
            </Button>
          </div>
        </Card>
      )}

      {/* STAGE 2: SMART AUTO-MAPPED PREVIEW */}
      {stage === 'preview' && (
        <Card className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-cream p-4 rounded-2xl">
            <div className="flex items-center gap-3 min-w-0">
              <FileSpreadsheet className="w-5 h-5 text-deep-teal shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-dark-forest truncate">{fileName}</p>
                <p className="text-xs text-dark-forest/65">
                  Detected as{' '}
                  <strong className="text-deep-teal">
                    {kind === 'products'
                      ? 'Product List'
                      : kind === 'sales'
                      ? 'Sales History'
                      : 'Competitor Prices'}
                  </strong>{' '}
                  · {rawRows.length} rows found
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Tabs
                items={[
                  { id: 'products', label: 'Products' },
                  { id: 'sales', label: 'Sales' },
                  { id: 'competitors', label: 'Market Prices' },
                ]}
                activeId={kind}
                onChange={(id) => {
                  const nextKind = id as UploadKind;
                  setKind(nextKind);
                  const nextSchema =
                    nextKind === 'products'
                      ? PRODUCT_SCHEMA
                      : nextKind === 'sales'
                      ? SALES_SCHEMA
                      : COMPETITOR_SCHEMA;
                  const mapped = autoMapColumns(headers, nextSchema);
                  setMapping(mapped);
                  setShowColumnAdjuster(nextSchema.some((f) => f.required && !mapped[f.key]));
                }}
              />
            </div>
          </div>

          {/* Plain-English alert if any required column wasn't auto-detected */}
          {missingRequiredFields.length > 0 && (
            <div className="p-4 rounded-2xl bg-amber-brand/15 border border-amber-brand/30 space-y-2 text-xs text-dark-forest">
              <p className="font-extrabold text-sm">
                Almost ready — please help us find {missingRequiredFields.length} column
                {missingRequiredFields.length === 1 ? '' : 's'}:
              </p>
              <ul className="list-disc pl-4 space-y-1">
                {missingRequiredFields.map((f) => (
                  <li key={f.key}>
                    <strong>{f.label}:</strong> {f.plainMissingHint}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Optional Column Adjuster (open automatically only if something is missing) */}
          <div>
            <button
              type="button"
              onClick={() => setShowColumnAdjuster((v) => !v)}
              className="text-xs font-bold text-deep-teal hover:underline cursor-pointer"
            >
              {showColumnAdjuster ? 'Hide column matching' : 'Check or change matched columns'}
            </button>

            {showColumnAdjuster && (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-cream/80">
                {schema.map((f) => (
                  <label key={f.key} className="block">
                    <span className="text-xs font-bold text-dark-forest">
                      {f.label} {f.required && <span className="text-danger">*</span>}
                    </span>
                    <select
                      value={mapping[f.key] || ''}
                      onChange={(e) => setMapping((prev) => ({ ...prev, [f.key]: e.target.value }))}
                      className="mt-1 w-full rounded-full bg-white border border-deep-teal/15 px-3.5 py-2 text-xs font-semibold text-dark-forest"
                    >
                      <option value="">Not in my file</option>
                      {headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Simple Data Preview Table */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-dark-forest">
                Preview ({validRows.length} ready to import
                {invalidCount > 0 ? ` · ${invalidCount} rows skipped due to missing/invalid numbers` : ''})
              </span>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="uploadMode"
                    checked={importMode === 'merge'}
                    onChange={() => setImportMode('merge')}
                  />
                  <span>Add to existing</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="uploadMode"
                    checked={importMode === 'replace'}
                    onChange={() => setImportMode('replace')}
                  />
                  <span>Replace existing</span>
                </label>
              </div>
            </div>

            <div className="max-h-72 overflow-auto rounded-2xl border border-light-grey">
              <table className="w-full text-left text-xs">
                <thead className="bg-light-grey text-dark-forest/70 sticky top-0">
                  <tr>
                    <th className="py-2.5 px-4">Item</th>
                    <th className="py-2.5 px-4">Details</th>
                    <th className="py-2.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-grey">
                  {previewRows.slice(0, 40).map((row) => (
                    <tr
                      key={row.rowNum}
                      className={row.errors.length > 0 ? 'bg-danger/6' : 'bg-white'}
                    >
                      <td className="py-2.5 px-4 font-bold text-dark-forest">{row.summary}</td>
                      <td className="py-2.5 px-4 text-dark-forest/75 tabular-nums">{row.secondary}</td>
                      <td className="py-2.5 px-4">
                        {row.errors.length > 0 ? (
                          <span className="text-danger font-semibold">{row.errors.join(' ')}</span>
                        ) : row.warnings.length > 0 ? (
                          <span className="text-amber-brand font-semibold">
                            Ready ({row.warnings.join(' ')})
                          </span>
                        ) : (
                          <span className="text-emerald-brand font-semibold">Ready</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Explicit DPDP Act Data Minimisation & Processing Consent */}
          <label className="flex items-start gap-2.5 p-4 rounded-2xl bg-cream text-xs text-dark-forest cursor-pointer">
            <input
              type="checkbox"
              checked={uploadConsent}
              onChange={(e) => setUploadConsent(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-deep-teal shrink-0"
            />
            <span className="leading-relaxed">
              I confirm this file contains only business product/sales data (no customer personal
              data such as phone numbers or addresses) and I consent to processing it locally on my
              device as described in the{' '}
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="underline font-bold text-deep-teal cursor-pointer"
              >
                Privacy Policy
              </button>
              .
            </span>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Button
              variant="secondary"
              onClick={() => {
                setStage('upload');
                setFileName('');
              }}
            >
              Choose Another File
            </Button>
            <Button
              variant="primary"
              size="lg"
              disabled={validRows.length === 0 || missingRequiredFields.length > 0 || !uploadConsent}
              onClick={handleConfirmImport}
            >
              Confirm Import ({validRows.length} rows)
            </Button>
          </div>
        </Card>
      )}

      {/* STAGE 3: SUCCESS MESSAGE */}
      {stage === 'success' && (
        <Card className="py-10 text-center space-y-5">
          <div className="w-16 h-16 rounded-full bg-emerald-brand/14 text-emerald-brand flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-2xl font-extrabold text-dark-forest">
              {importedCount} {kind === 'products' ? 'products' : kind === 'sales' ? 'sales records' : 'market prices'} imported!
            </h2>
            <p className="text-sm text-dark-forest/65 max-w-md mx-auto">
              Price Pulse has updated your margins, compared similar pack sizes, and prepared fresh pricing advice.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button
              variant="primary"
              size="lg"
              rightIcon={<ArrowRight className="w-4 h-4" />}
              onClick={onGoToAdvice}
            >
              See My Price Advice
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                setStage('upload');
                setFileName('');
              }}
            >
              Upload Another File (e.g. Sales History)
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
};
