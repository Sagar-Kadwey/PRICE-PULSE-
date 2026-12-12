import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Edit3,
  LayoutGrid,
  List,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Product, ProductAnalysis, Settings } from '../types/pricing';
import { calcGrossMarginPct, calcMinimumAllowedPrice } from '../engine/pricingEngine';
import { formatINR, formatIndianNumber, formatPct, t } from '../utils/format';
import {
  Button,
  Card,
  Chip,
  Drawer,
  EmptyState,
  Modal,
  ProductTile,
} from '../components/ui/Primitives';
import { StatusBadge } from '../components/ui/DataBadges';
import { PriceRangeBar } from '../components/ui/VisualMeters';

interface ProductsPageProps {
  analyses: ProductAnalysis[];
  settings: Settings;
  globalSearch: string;
  onGlobalSearchChange: (v: string) => void;
  onAddProduct: (product: Product) => void;
  onUpdateProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
  onOpenImport: () => void;
  onOpenSimulator: (productId: string) => void;
  onLoadDemo: () => void;
}

type SortKey = 'name' | 'price_desc' | 'price_asc' | 'margin_asc' | 'margin_desc' | 'stock_desc' | 'health_asc';

const EMPTY_FORM: Product = {
  product_id: '',
  product_name: '',
  category: 'Honey & Sweeteners',
  brand: 'GreenLeaf Organics',
  cost_price: 200,
  selling_price: 300,
  stock_quantity: 100,
  units_sold: 60,
  pack_size: 500,
  pack_unit: 'g',
};

export const ProductsPage: React.FC<ProductsPageProps> = ({
  analyses,
  settings,
  globalSearch,
  onGlobalSearchChange,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onOpenImport,
  onOpenSimulator,
  onLoadDemo,
}) => {
  const lang = settings.language;
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [sortBy, setSortBy] = useState<SortKey>('health_asc');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formState, setFormState] = useState<Product>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(analyses.map((a) => a.product.category))).sort();
    return ['All', ...cats];
  }, [analyses]);

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    const list = analyses.filter((a) => {
      if (selectedCategory !== 'All' && a.product.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        a.product.product_name.toLowerCase().includes(q) ||
        a.product.product_id.toLowerCase().includes(q) ||
        a.product.category.toLowerCase().includes(q) ||
        a.recommendation.status.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'price_desc':
          return b.product.selling_price - a.product.selling_price;
        case 'price_asc':
          return a.product.selling_price - b.product.selling_price;
        case 'margin_asc':
          return a.grossMarginPct - b.grossMarginPct;
        case 'margin_desc':
          return b.grossMarginPct - a.grossMarginPct;
        case 'stock_desc':
          return b.product.stock_quantity - a.product.stock_quantity;
        case 'health_asc':
          return a.healthScore - b.healthScore;
        default:
          return a.product.product_name.localeCompare(b.product.product_name);
      }
    });
  }, [analyses, globalSearch, selectedCategory, sortBy]);

  const activeDetail = useMemo(
    () => analyses.find((a) => a.product.product_id === detailId) || null,
    [analyses, detailId]
  );

  const openAddDrawer = () => {
    setEditingId(null);
    setFormState({
      ...EMPTY_FORM,
      product_id: `SKU${String(analyses.length + 1).padStart(2, '0')}`,
      brand: settings.businessName,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openEditDrawer = (p: Product) => {
    setEditingId(p.product_id);
    setFormState({ ...p });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.product_id.trim() || !formState.product_name.trim()) {
      setFormError('Product ID and Name are required.');
      return;
    }
    if (formState.cost_price <= 0 || formState.selling_price <= 0 || formState.pack_size <= 0) {
      setFormError('Cost price, selling price, and pack size must all be above 0.');
      return;
    }
    if (!editingId && analyses.some((a) => a.product.product_id === formState.product_id.trim())) {
      setFormError(`Product ID "${formState.product_id}" already exists.`);
      return;
    }
    if (editingId) {
      onUpdateProduct({ ...formState, product_id: editingId });
    } else {
      onAddProduct({ ...formState, product_id: formState.product_id.trim() });
    }
    setFormOpen(false);
  };

  const liveFormMinPrice = calcMinimumAllowedPrice(
    Number(formState.cost_price) || 0,
    formState.min_margin_override ?? settings.minimumMarginPct,
    settings.fixedCostPerUnit,
    settings.feePercent,
    settings.taxPercent
  );
  const liveFormMargin = calcGrossMarginPct(
    Number(formState.selling_price) || 0,
    Number(formState.cost_price) || 0
  );

  if (analyses.length === 0) {
    return (
      <EmptyState
        title={t(lang, 'No products yet', 'अभी कोई उत्पाद नहीं है')}
        description={t(
          lang,
          'Add your first product, import a CSV catalog, or load the GreenLeaf Organics 40-product demo.',
          'अपना पहला उत्पाद जोड़ें, CSV इम्पोर्ट करें या GreenLeaf Organics डेमो लोड करें।'
        )}
        actionLabel={t(lang, 'Load GreenLeaf Demo Data', 'GreenLeaf डेमो डेटा लोड करें')}
        onAction={onLoadDemo}
        secondaryLabel={t(lang, 'Import CSV', 'CSV इम्पोर्ट करें')}
        onSecondary={onOpenImport}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-dark-forest">
              {t(lang, 'My Products', 'मेरे उत्पाद')} ({filtered.length})
            </h2>
            <p className="text-xs text-dark-forest/60">
              {t(
                lang,
                'Click any product row to view sales trend, market position, and margin details.',
                'बिक्री रुझान, बाज़ार स्थिति और मार्जिन विवरण देखने के लिए किसी भी उत्पाद पर क्लिक करें।'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Upload className="w-3.5 h-3.5" />}
              onClick={onOpenImport}
            >
              {t(lang, 'Import CSV', 'CSV इम्पोर्ट')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={openAddDrawer}
            >
              {t(lang, 'Add Product', 'उत्पाद जोड़ें')}
            </Button>
          </div>
        </div>

        {/* Search, Sort & View Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-dark-forest/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => onGlobalSearchChange(e.target.value)}
              placeholder={t(lang, 'Filter by name, ID, category, or status...', 'नाम, आईडी, श्रेणी या स्थिति से खोजें...')}
              className="w-full pl-10 pr-4 py-2 rounded-full bg-cream border border-deep-teal/12 text-xs font-medium text-dark-forest focus:outline-none focus:ring-2 focus:ring-deep-teal"
            />
          </div>

          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="rounded-full bg-cream border border-deep-teal/12 px-4 py-2 text-xs font-semibold text-dark-forest focus:outline-none focus:ring-2 focus:ring-deep-teal"
          >
            <option value="health_asc">Sort: Price Health (Lowest first)</option>
            <option value="margin_asc">Sort: Margin % (Lowest first)</option>
            <option value="margin_desc">Sort: Margin % (Highest first)</option>
            <option value="price_desc">Sort: Selling Price (High → Low)</option>
            <option value="price_asc">Sort: Selling Price (Low → High)</option>
            <option value="stock_desc">Sort: Stock (High → Low)</option>
            <option value="name">Sort: Name (A → Z)</option>
          </select>

          <div className="hidden md:inline-flex items-center p-1 rounded-full bg-light-grey">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`p-1.5 rounded-full cursor-pointer ${
                viewMode === 'table' ? 'bg-deep-teal text-white' : 'text-dark-forest/65'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-1.5 rounded-full cursor-pointer ${
                viewMode === 'grid' ? 'bg-deep-teal text-white' : 'text-dark-forest/65'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {categories.map((cat) => (
            <Chip
              key={cat}
              active={selectedCategory === cat}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </Chip>
          ))}
        </div>
      </Card>

      {/* Product Table (desktop when table mode) or Cards (mobile / grid mode) */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No matching products"
          description="Try clearing your search filter or selecting 'All' categories."
          actionLabel="Clear Filters"
          onAction={() => {
            onGlobalSearchChange('');
            setSelectedCategory('All');
          }}
        />
      ) : (
        <>
          {/* Desktop Table View */}
          {viewMode === 'table' && (
            <Card className="hidden md:block p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-cream/80 text-[11px] font-bold text-dark-forest/65 border-b border-light-grey">
                      <th className="py-3.5 px-5">Product</th>
                      <th className="py-3.5 px-3 text-right">Cost</th>
                      <th className="py-3.5 px-3 text-right">Price</th>
                      <th className="py-3.5 px-3 text-right">Profit/Unit</th>
                      <th className="py-3.5 px-3 text-right">Margin</th>
                      <th className="py-3.5 px-3 text-right">Stock / 30d</th>
                      <th className="py-3.5 px-3">Status</th>
                      <th className="py-3.5 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-grey text-sm">
                    {filtered.map((a) => (
                      <tr
                        key={a.product.product_id}
                        onClick={() => setDetailId(a.product.product_id)}
                        className="hover:bg-cream/60 cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-5">
                          <div className="flex items-center gap-3 min-w-[210px]">
                            <ProductTile
                              name={a.product.product_name}
                              category={a.product.category}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="font-bold text-dark-forest truncate">
                                {a.product.product_name}
                              </div>
                              <div className="text-xs text-dark-forest/55">
                                {a.product.product_id} · {a.product.category} · {a.product.pack_size}{' '}
                                {a.product.pack_unit}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-dark-forest/75">
                          {formatINR(a.product.cost_price)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs font-bold tabular-nums text-dark-forest">
                          {formatINR(a.product.selling_price)}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono text-xs font-bold tabular-nums ${
                            a.grossProfitPerUnit < 0 ? 'text-danger' : 'text-dark-forest'
                          }`}
                        >
                          {formatINR(a.grossProfitPerUnit)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs font-bold tabular-nums">
                          <span
                            className={
                              a.grossMarginPct < settings.minimumMarginPct
                                ? 'text-danger'
                                : a.grossMarginPct < settings.targetMarginPct
                                ? 'text-amber-brand'
                                : 'text-emerald-brand'
                            }
                          >
                            {formatPct(a.grossMarginPct)}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right text-xs tabular-nums text-dark-forest/75">
                          <div>{formatIndianNumber(a.product.stock_quantity)} stk</div>
                          <div className="text-[11px] text-dark-forest/50">
                            {formatIndianNumber(a.product.units_sold)} sold
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <StatusBadge
                            status={a.recommendation.status}
                            subStatus={a.recommendation.subStatus}
                          />
                        </td>
                        <td
                          className="py-3 px-5 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditDrawer(a.product)}
                              aria-label={`Edit ${a.product.product_name}`}
                              className="p-2 rounded-full hover:bg-light-grey text-dark-forest/70 hover:text-deep-teal cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(a.product)}
                              aria-label={`Delete ${a.product.product_name}`}
                              className="p-2 rounded-full hover:bg-danger/10 text-dark-forest/70 hover:text-danger cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* Grid Cards (always visible on mobile, and on desktop when grid mode is selected) */}
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 ${
              viewMode === 'table' ? 'md:hidden' : ''
            }`}
          >
            {filtered.map((a) => (
              <Card key={a.product.product_id} hoverable className="flex flex-col justify-between gap-4">
                <div
                  onClick={() => setDetailId(a.product.product_id)}
                  className="cursor-pointer space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ProductTile name={a.product.product_name} category={a.product.category} />
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-dark-forest truncate">
                          {a.product.product_name}
                        </h3>
                        <p className="text-xs text-dark-forest/55">
                          {a.product.category} · {a.product.pack_size} {a.product.pack_unit}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <StatusBadge
                      status={a.recommendation.status}
                      subStatus={a.recommendation.subStatus}
                    />
                    <span className="text-xs font-bold text-dark-forest/65 tabular-nums">
                      Health {a.healthScore}/100
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-light-grey text-xs">
                    <div>
                      <span className="text-dark-forest/55 block">Cost / Price</span>
                      <span className="font-bold text-dark-forest tabular-nums">
                        {formatINR(a.product.cost_price)} / {formatINR(a.product.selling_price)}
                      </span>
                    </div>
                    <div>
                      <span className="text-dark-forest/55 block">Profit / Margin</span>
                      <span
                        className={`font-bold tabular-nums ${
                          a.grossProfitPerUnit < 0 ? 'text-danger' : 'text-emerald-brand'
                        }`}
                      >
                        {formatINR(a.grossProfitPerUnit)} ({a.grossMarginPct}%)
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-dark-forest/55 block">Stock / 30d</span>
                      <span className="font-bold text-dark-forest tabular-nums">
                        {a.product.stock_quantity} / {a.product.units_sold}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-light-grey">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openEditDrawer(a.product)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeleteTarget(a.product)}
                  >
                    Delete
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      {/* Product Detail Drawer */}
      <Drawer
        open={Boolean(activeDetail)}
        onClose={() => setDetailId(null)}
        title={activeDetail?.product.product_name || ''}
        subtitle={
          activeDetail
            ? `${activeDetail.product.product_id} · ${activeDetail.product.category} · ${activeDetail.product.pack_size} ${activeDetail.product.pack_unit}`
            : ''
        }
      >
        {activeDetail && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusBadge
                status={activeDetail.recommendation.status}
                subStatus={activeDetail.recommendation.subStatus}
              />
              <Button
                variant="olive"
                size="sm"
                leftIcon={<SlidersHorizontal className="w-3.5 h-3.5" />}
                onClick={() => {
                  const id = activeDetail.product.product_id;
                  setDetailId(null);
                  onOpenSimulator(id);
                }}
              >
                Open in Price Simulator
              </Button>
            </div>

            {/* Key Financials */}
            <Card className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-dark-forest/60">Cost / Selling Price</p>
                <p className="text-base font-extrabold text-dark-forest tabular-nums mt-0.5">
                  {formatINR(activeDetail.product.cost_price)} /{' '}
                  {formatINR(activeDetail.product.selling_price)}
                </p>
              </div>
              <div>
                <p className="text-xs text-dark-forest/60">Gross Margin (Markup info)</p>
                <p className="text-base font-extrabold text-emerald-brand tabular-nums mt-0.5">
                  {activeDetail.grossMarginPct}%{' '}
                  <span className="text-xs font-medium text-dark-forest/55">
                    (Markup {activeDetail.markupPct}%)
                  </span>
                </p>
              </div>
              <div>
                <p className="text-xs text-dark-forest/60">Guardrail Minimum</p>
                <p className="text-base font-extrabold text-deep-teal tabular-nums mt-0.5">
                  {formatINR(activeDetail.minAllowedPrice, 2)}
                </p>
              </div>
              <div>
                <p className="text-xs text-dark-forest/60">Your Unit Price</p>
                <p className="text-sm font-bold text-dark-forest tabular-nums mt-0.5">
                  {formatINR(activeDetail.yourUnitPrice, 2)} {activeDetail.displayUnitLabel}
                </p>
              </div>
              <div>
                <p className="text-xs text-dark-forest/60">Stock Cover</p>
                <p className="text-sm font-bold text-dark-forest tabular-nums mt-0.5">
                  {activeDetail.daysOfStockCover !== null
                    ? `${activeDetail.daysOfStockCover} days (${activeDetail.stockStatus})`
                    : activeDetail.stockStatus}
                </p>
              </div>
              <div>
                <p className="text-xs text-dark-forest/60">Price Elasticity (E)</p>
                <p className="text-sm font-bold text-dark-forest tabular-nums mt-0.5">
                  {activeDetail.elasticity.value}{' '}
                  <span className="text-[11px] font-medium text-dark-forest/60 block">
                    {activeDetail.elasticity.isMeasured ? 'Measured' : 'Illustrative'}
                  </span>
                </p>
              </div>
            </Card>

            {/* Market Position */}
            <Card>
              <h3 className="text-sm font-bold text-dark-forest mb-2">
                Market Position ({activeDetail.pricePosition})
              </h3>
              {activeDetail.marketLowestUnitPrice !== null &&
              activeDetail.marketMedianUnitPrice !== null &&
              activeDetail.marketHighestUnitPrice !== null ? (
                <PriceRangeBar
                  lowest={activeDetail.marketLowestUnitPrice}
                  median={activeDetail.marketMedianUnitPrice}
                  highest={activeDetail.marketHighestUnitPrice}
                  yourPrice={activeDetail.yourUnitPrice}
                  unitLabel={activeDetail.displayUnitLabel}
                />
              ) : (
                <p className="text-xs text-dark-forest/65">
                  No fresh usable competitor matches available for this product.
                </p>
              )}
            </Card>

            {/* Sales Chart */}
            <Card>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold text-dark-forest">Monthly Sales History</h3>
                <span className="text-xs font-semibold text-dark-forest/65">
                  Trend: {activeDetail.salesTrendLabel}{' '}
                  {activeDetail.salesTrendPct !== null &&
                    `(${activeDetail.salesTrendPct > 0 ? '+' : ''}${activeDetail.salesTrendPct}%/mo)`}
                </span>
              </div>
              {activeDetail.monthlyUnits.length > 0 ? (
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={activeDetail.monthlyUnits}>
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="units"
                        stroke="#073B3A"
                        strokeWidth={2.5}
                        dot={{ r: 4, fill: '#91A83D' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-xs text-dark-forest/60">No weekly/monthly sales records loaded.</p>
              )}
            </Card>

            <Card>
              <h3 className="text-sm font-bold text-dark-forest mb-1">Engine Recommendation</h3>
              <p className="text-xs text-dark-forest/75 leading-relaxed">
                {lang === 'hi'
                  ? activeDetail.recommendation.reasonHi
                  : activeDetail.recommendation.reasonEn}
              </p>
            </Card>
          </div>
        )}
      </Drawer>

      {/* Add / Edit Product Slide-Over Drawer */}
      <Drawer
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Product' : 'Add New Product'}
        subtitle="Cost and selling price must be above ₹0. Margin guardrail is computed live."
      >
        <form onSubmit={handleSaveForm} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Product ID *</span>
              <input
                type="text"
                required
                disabled={Boolean(editingId)}
                value={formState.product_id}
                onChange={(e) => setFormState({ ...formState, product_id: e.target.value })}
                className="mt-1 w-full rounded-full bg-white border border-deep-teal/15 px-4 py-2.5 text-sm disabled:opacity-60"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Category *</span>
              <input
                type="text"
                required
                value={formState.category}
                onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                className="mt-1 w-full rounded-full bg-white border border-deep-teal/15 px-4 py-2.5 text-sm"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-bold text-dark-forest">Product Name *</span>
            <input
              type="text"
              required
              value={formState.product_name}
              onChange={(e) => setFormState({ ...formState, product_name: e.target.value })}
              className="mt-1 w-full rounded-full bg-white border border-deep-teal/15 px-4 py-2.5 text-sm"
            />
          </label>

          <label className="block">
            <span className="text-xs font-bold text-dark-forest">Brand</span>
            <input
              type="text"
              value={formState.brand}
              onChange={(e) => setFormState({ ...formState, brand: e.target.value })}
              className="mt-1 w-full rounded-full bg-white border border-deep-teal/15 px-4 py-2.5 text-sm"
            />
          </label>

          <div className="grid grid-cols-2 gap-3.5">
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Cost Price (₹) *</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={formState.cost_price}
                onChange={(e) => setFormState({ ...formState, cost_price: Number(e.target.value) })}
                className="mt-1 w-full rounded-full bg-white border border-deep-teal/15 px-4 py-2.5 text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Selling Price (₹) *</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={formState.selling_price}
                onChange={(e) =>
                  setFormState({ ...formState, selling_price: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-full bg-white border border-deep-teal/15 px-4 py-2.5 text-sm tabular-nums"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Stock Quantity *</span>
              <input
                type="number"
                min="0"
                required
                value={formState.stock_quantity}
                onChange={(e) =>
                  setFormState({ ...formState, stock_quantity: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-full bg-white border border-deep-teal/15 px-4 py-2.5 text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Units Sold (30d) *</span>
              <input
                type="number"
                min="0"
                required
                value={formState.units_sold}
                onChange={(e) => setFormState({ ...formState, units_sold: Number(e.target.value) })}
                className="mt-1 w-full rounded-full bg-white border border-deep-teal/15 px-4 py-2.5 text-sm tabular-nums"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Pack Size *</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={formState.pack_size}
                onChange={(e) => setFormState({ ...formState, pack_size: Number(e.target.value) })}
                className="mt-1 w-full rounded-full bg-white border border-deep-teal/15 px-4 py-2.5 text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Pack Unit *</span>
              <select
                value={formState.pack_unit}
                onChange={(e) => setFormState({ ...formState, pack_unit: e.target.value })}
                className="mt-1 w-full rounded-full bg-white border border-deep-teal/15 px-4 py-2.5 text-sm"
              >
                <option value="g">g (grams)</option>
                <option value="kg">kg (kilograms)</option>
                <option value="ml">ml (millilitres)</option>
                <option value="l">l (litres)</option>
                <option value="pieces">pieces / bags</option>
                <option value="dozen">dozen</option>
              </select>
            </label>
          </div>

          {/* Live margin preview */}
          <div className="p-4 rounded-2xl bg-white border border-light-grey text-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-dark-forest/65">Computed Gross Margin:</span>
              <strong
                className={`tabular-nums ${
                  liveFormMargin < settings.minimumMarginPct ? 'text-danger' : 'text-emerald-brand'
                }`}
              >
                {liveFormMargin}%
              </strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-dark-forest/65">Guardrail Minimum Allowed Price:</span>
              <strong className="tabular-nums text-deep-teal">
                {formatINR(liveFormMinPrice, 2)}
              </strong>
            </div>
            {formState.selling_price < formState.cost_price && (
              <p className="text-danger font-bold flex items-center gap-1.5 pt-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                Warning: Selling price is below cost price!
              </p>
            )}
          </div>

          {formError && (
            <p className="text-xs font-bold text-danger bg-danger/10 p-3 rounded-2xl">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              {editingId ? 'Save Changes' : 'Add Product'}
            </Button>
          </div>
        </form>
      </Drawer>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Product?"
        subtitle="This removes the product from your local catalog and recalculates dashboard metrics."
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-dark-forest">
              Are you sure you want to delete <strong>{deleteTarget.product_name}</strong> (
              {deleteTarget.product_id})?
            </p>
            <div className="flex items-center justify-end gap-2">
              <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  onDeleteProduct(deleteTarget.product_id);
                  setDeleteTarget(null);
                }}
              >
                Delete Product
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
