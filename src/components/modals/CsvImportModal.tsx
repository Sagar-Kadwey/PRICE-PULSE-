import React, { useRef, useState } from 'react';
import Papa from 'papaparse';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import { Product, SaleRecord } from '../../types/pricing';
import { downloadCSV } from '../../utils/format';
import { Button, Modal, Tabs } from '../ui/Primitives';

interface CsvImportModalProps {
  open: boolean;
  onClose: () => void;
  existingProductIds: string[];
  onImportProducts: (products: Product[], mode: 'replace' | 'merge') => void;
  onImportSales: (sales: SaleRecord[], mode: 'replace' | 'merge') => void;
}

const PRODUCT_FIELDS: { key: keyof Product; label: string; required: boolean }[] = [
  { key: 'product_id', label: 'Product ID', required: true },
  { key: 'product_name', label: 'Product Name', required: true },
  { key: 'category', label: 'Category', required: true },
  { key: 'brand', label: 'Brand', required: false },
  { key: 'cost_price', label: 'Cost Price (₹)', required: true },
  { key: 'selling_price', label: 'Selling Price (₹)', required: true },
  { key: 'stock_quantity', label: 'Stock Quantity', required: true },
  { key: 'units_sold', label: 'Units Sold (30d)', required: true },
  { key: 'pack_size', label: 'Pack Size', required: true },
  { key: 'pack_unit', label: 'Pack Unit (g/kg/ml/l/pieces)', required: true },
];

const SALES_FIELDS: { key: keyof SaleRecord; label: string; required: boolean }[] = [
  { key: 'date', label: 'Date (YYYY-MM-DD)', required: true },
  { key: 'product_id', label: 'Product ID', required: true },
  { key: 'units_sold', label: 'Units Sold', required: true },
  { key: 'revenue', label: 'Revenue (₹)', required: true },
];

interface ParsedPreviewRow {
  rowNum: number;
  raw: Record<string, string>;
  errors: string[];
  warnings: string[];
  product?: Product;
  sale?: SaleRecord;
}

export const CsvImportModal: React.FC<CsvImportModalProps> = ({
  open,
  onClose,
  existingProductIds,
  onImportProducts,
  onImportSales,
}) => {
  const [importType, setImportType] = useState<'products' | 'sales'>('products');
  const [step, setStep] = useState<'upload' | 'map' | 'preview' | 'success'>('upload');
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [previewRows, setPreviewRows] = useState<ParsedPreviewRow[]>([]);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [importedCount, setImportedCount] = useState(0);
  const [parseError, setParseError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetWizard = () => {
    setStep('upload');
    setFileName('');
    setHeaders([]);
    setRawRows([]);
    setMapping({});
    setPreviewRows([]);
    setParseError(null);
  };

  const handleFile = (file: File) => {
    setParseError(null);
    setFileName(file.name);
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        if (!results.data || results.data.length === 0) {
          setParseError('CSV file has no data rows.');
          return;
        }
        const cols = results.meta.fields || Object.keys(results.data[0]);
        setHeaders(cols);
        setRawRows(results.data);

        // Auto-map matching column headers
        const targetFields = importType === 'products' ? PRODUCT_FIELDS : SALES_FIELDS;
        const autoMap: Record<string, string> = {};
        for (const f of targetFields) {
          const exact = cols.find((c) => c.trim().toLowerCase() === f.key.toLowerCase());
          const fuzzy = cols.find((c) =>
            c.trim().toLowerCase().replace(/[^a-z0-9]/g, '').includes(f.key.replace(/_/g, ''))
          );
          autoMap[f.key] = exact || fuzzy || '';
        }
        setMapping(autoMap);
        setStep('map');
      },
      error: (err) => {
        setParseError(`Failed to parse CSV: ${err.message}`);
      },
    });
  };

  const buildPreview = () => {
    const seenIds = new Set<string>();
    const evaluated: ParsedPreviewRow[] = rawRows.map((raw, idx) => {
      const errors: string[] = [];
      const warnings: string[] = [];

      if (importType === 'products') {
        const get = (k: string) => (mapping[k] ? (raw[mapping[k]] ?? '').trim() : '');
        const pid = get('product_id');
        const pname = get('product_name');
        const category = get('category') || 'General';
        const brand = get('brand') || 'Store Brand';
        const cost = Number(get('cost_price'));
        const price = Number(get('selling_price'));
        const stock = Number(get('stock_quantity'));
        const units = Number(get('units_sold'));
        const packSize = Number(get('pack_size'));
        const packUnit = get('pack_unit') || 'g';

        if (!pid) errors.push('Missing product_id');
        else if (seenIds.has(pid)) errors.push(`Duplicate product_id "${pid}" in file`);
        else seenIds.add(pid);

        if (!pname) errors.push('Missing product_name');
        if (!Number.isFinite(cost) || cost <= 0) errors.push('cost_price must be > 0');
        if (!Number.isFinite(price) || price <= 0) errors.push('selling_price must be > 0');
        if (!Number.isFinite(stock) || stock < 0) errors.push('stock_quantity must be >= 0');
        if (!Number.isFinite(units) || units < 0) errors.push('units_sold must be >= 0');
        if (!Number.isFinite(packSize) || packSize <= 0) errors.push('pack_size must be > 0');
        if (Number.isFinite(price) && Number.isFinite(cost) && price > 0 && price < cost) {
          warnings.push('Selling price is below cost price');
        }

        return {
          rowNum: idx + 2,
          raw,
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
      } else {
        const get = (k: string) => (mapping[k] ? (raw[mapping[k]] ?? '').trim() : '');
        const date = get('date');
        const pid = get('product_id');
        const units = Number(get('units_sold'));
        const revenue = Number(get('revenue'));

        if (!date || Number.isNaN(Date.parse(date))) errors.push('Invalid date (use YYYY-MM-DD)');
        if (!pid) errors.push('Missing product_id');
        else if (existingProductIds.length > 0 && !existingProductIds.includes(pid)) {
          warnings.push(`Product ID "${pid}" not in current catalog yet`);
        }
        if (!Number.isFinite(units) || units < 0) errors.push('units_sold must be >= 0');
        if (!Number.isFinite(revenue) || revenue < 0) errors.push('revenue must be >= 0');

        return {
          rowNum: idx + 2,
          raw,
          errors,
          warnings,
          sale:
            errors.length === 0
              ? { date, product_id: pid, units_sold: units, revenue }
              : undefined,
        };
      }
    });

    setPreviewRows(evaluated);
    setStep('preview');
  };

  const confirmImport = () => {
    if (importType === 'products') {
      const valid = previewRows.filter((r) => r.product).map((r) => r.product!);
      onImportProducts(valid, importMode);
      setImportedCount(valid.length);
    } else {
      const valid = previewRows.filter((r) => r.sale).map((r) => r.sale!);
      onImportSales(valid, importMode);
      setImportedCount(valid.length);
    }
    setStep('success');
  };

  const downloadSampleProducts = () => {
    downloadCSV(
      'price_pulse_sample_products.csv',
      ['product_id', 'product_name', 'category', 'brand', 'cost_price', 'selling_price', 'stock_quantity', 'units_sold', 'pack_size', 'pack_unit'],
      [
        ['SKU101', 'Organic Wildflower Honey 500g', 'Honey & Sweeteners', 'GreenLeaf', 200, 330, 180, 90, 500, 'g'],
        ['SKU102', 'Raw California Almonds 500g', 'Nuts & Dry Fruits', 'GreenLeaf', 400, 520, 120, 110, 500, 'g'],
        ['SKU103', 'Cold-Pressed Coconut Oil 500ml', 'Cold-Pressed Oils', 'GreenLeaf', 190, 310, 150, 130, 500, 'ml'],
      ]
    );
  };

  const downloadSampleSales = () => {
    downloadCSV(
      'price_pulse_sample_sales.csv',
      ['date', 'product_id', 'units_sold', 'revenue'],
      [
        ['2026-10-05', 'GL01', 30, 9900],
        ['2026-11-02', 'GL01', 25, 8250],
        ['2026-12-01', 'GL01', 20, 6600],
      ]
    );
  };

  const validCount = previewRows.filter((r) => r.errors.length === 0).length;
  const errorCount = previewRows.length - validCount;
  const fields = importType === 'products' ? PRODUCT_FIELDS : SALES_FIELDS;

  return (
    <Modal
      open={open}
      onClose={() => {
        resetWizard();
        onClose();
      }}
      title="Import CSV Data"
      subtitle="Upload products or weekly sales history with column mapping and automatic validation."
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-5">
        {step === 'upload' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Tabs
                items={[
                  { id: 'products', label: 'Products CSV' },
                  { id: 'sales', label: 'Sales History CSV' },
                ]}
                activeId={importType}
                onChange={(id) => setImportType(id as 'products' | 'sales')}
              />
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Download className="w-3.5 h-3.5" />}
                onClick={importType === 'products' ? downloadSampleProducts : downloadSampleSales}
              >
                Sample {importType === 'products' ? 'Products' : 'Sales'} CSV
              </Button>
            </div>

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) handleFile(file);
              }}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-deep-teal/25 hover:border-deep-teal rounded-[24px] bg-cream p-10 text-center cursor-pointer transition-colors"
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
              <div className="w-14 h-14 rounded-2xl bg-white text-deep-teal flex items-center justify-center mx-auto shadow-sm mb-3">
                <Upload className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-dark-forest">
                Drag and drop your {importType === 'products' ? 'Products' : 'Sales'} CSV here, or click to browse
              </p>
              <p className="text-xs text-dark-forest/60 mt-1.5">
                {importType === 'products'
                  ? 'Required: product_id, product_name, category, cost_price, selling_price, stock_quantity, units_sold, pack_size, pack_unit'
                  : 'Required: date (YYYY-MM-DD), product_id, units_sold, revenue'}
              </p>
            </div>

            {parseError && (
              <div className="p-3.5 rounded-2xl bg-danger/10 text-danger text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{parseError}</span>
              </div>
            )}
          </>
        )}

        {step === 'map' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 bg-cream px-4 py-3 rounded-2xl text-xs">
              <span className="flex items-center gap-2 font-bold text-dark-forest">
                <FileSpreadsheet className="w-4 h-4 text-deep-teal" />
                {fileName} ({rawRows.length} rows detected)
              </span>
              <button
                type="button"
                onClick={resetWizard}
                className="text-deep-teal font-bold hover:underline cursor-pointer"
              >
                Choose another file
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {fields.map((f) => (
                <label key={f.key} className="block">
                  <span className="text-xs font-semibold text-dark-forest/80">
                    {f.label} {f.required && <span className="text-danger">*</span>}
                  </span>
                  <select
                    value={mapping[f.key] || ''}
                    onChange={(e) => setMapping((m) => ({ ...m, [f.key]: e.target.value }))}
                    className="mt-1 w-full rounded-full border border-deep-teal/15 bg-white px-4 py-2 text-xs font-medium text-dark-forest focus:outline-none focus:ring-2 focus:ring-deep-teal"
                  >
                    <option value="">-- Not mapped --</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-3 text-xs">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === 'merge'}
                    onChange={() => setImportMode('merge')}
                  />
                  <span>Merge with existing</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === 'replace'}
                    onChange={() => setImportMode('replace')}
                  />
                  <span>Replace existing</span>
                </label>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={resetWizard}>
                  Back
                </Button>
                <Button variant="primary" size="sm" onClick={buildPreview}>
                  Validate & Preview
                </Button>
              </div>
            </div>
          </div>
        )}

        {step === 'preview' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-cream px-4 py-3 rounded-2xl text-xs">
              <div className="flex items-center gap-4">
                <span className="font-bold text-emerald-brand">Valid rows: {validCount}</span>
                <span className="font-bold text-danger">Rejected rows: {errorCount}</span>
              </div>
              <span className="text-dark-forest/60">
                Invalid prices, negative values, blanks, and duplicate IDs are automatically excluded.
              </span>
            </div>

            <div className="max-h-72 overflow-auto rounded-2xl border border-light-grey">
              <table className="w-full text-left text-xs">
                <thead className="bg-light-grey text-dark-forest/75 sticky top-0">
                  <tr>
                    <th className="py-2.5 px-3">Row</th>
                    <th className="py-2.5 px-3">Key Info</th>
                    <th className="py-2.5 px-3">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-grey">
                  {previewRows.slice(0, 50).map((row) => (
                    <tr
                      key={row.rowNum}
                      className={row.errors.length > 0 ? 'bg-danger/6' : row.warnings.length > 0 ? 'bg-amber-brand/8' : ''}
                    >
                      <td className="py-2 px-3 font-mono tabular-nums text-dark-forest/70">#{row.rowNum}</td>
                      <td className="py-2 px-3 font-medium text-dark-forest">
                        {importType === 'products'
                          ? `${row.raw[mapping.product_id] || '—'} · ${row.raw[mapping.product_name] || '—'} (Cost ${row.raw[mapping.cost_price] || '—'}, Price ${row.raw[mapping.selling_price] || '—'})`
                          : `${row.raw[mapping.date] || '—'} · ${row.raw[mapping.product_id] || '—'} (${row.raw[mapping.units_sold] || '—'} units)`}
                      </td>
                      <td className="py-2 px-3">
                        {row.errors.length > 0 ? (
                          <span className="text-danger font-semibold">{row.errors.join('; ')}</span>
                        ) : row.warnings.length > 0 ? (
                          <span className="text-amber-brand font-semibold">Valid ({row.warnings.join('; ')})</span>
                        ) : (
                          <span className="text-emerald-brand font-semibold">Ready to import</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setStep('map')}>
                Adjust Mapping
              </Button>
              <Button variant="primary" size="sm" disabled={validCount === 0} onClick={confirmImport}>
                Import {validCount} Valid Row{validCount === 1 ? '' : 's'}
              </Button>
            </div>
          </div>
        )}

        {step === 'success' && (
          <div className="py-6 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-brand/14 text-emerald-brand flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-dark-forest">
                Successfully imported {importedCount} {importType === 'products' ? 'products' : 'sales records'}
              </h3>
              <p className="text-xs text-dark-forest/65 mt-1">
                Matching, margin guardrails, and recommendations have been recalculated automatically.
              </p>
            </div>
            <Button
              variant="primary"
              onClick={() => {
                resetWizard();
                onClose();
              }}
            >
              Done
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
};
