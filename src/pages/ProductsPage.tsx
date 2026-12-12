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
import { sanitizeCode, sanitizeText } from '../utils/sanitize';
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

type SortKey = 'attention' | 'name' | 'margin_asc' | 'price_desc' | 'price_asc' | 'stock_desc';

const EMPTY_FORM: Product = {
  product_id: '',
  product_name: '',
  category: 'Honey & Sweeteners',
  brand: 'My Store',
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
  const [sortBy, setSortBy] = useState<SortKey>('attention');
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
      const simpleStatus =
        a.recommendation.status === 'OVERPRICED'
          ? 'too high overpriced'
          : a.recommendation.status === 'UNDERPRICED'
          ? 'too low underpriced'
          : 'good price competitive';
      return (
        a.product.product_name.toLowerCase().includes(q) ||
        a.product.product_id.toLowerCase().includes(q) ||
        a.product.category.toLowerCase().includes(q) ||
        simpleStatus.includes(q)
      );
    });

    const statusOrder = (s: string) =>
      s === 'OVERPRICED' ? 0 : s === 'UNDERPRICED' ? 1 : 2;

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'attention': {
          const diff = statusOrder(a.recommendation.status) - statusOrder(b.recommendation.status);
          if (diff !== 0) return diff;
          return a.product.product_name.localeCompare(b.product.product_name);
        }
        case 'price_desc':
          return b.product.selling_price - a.product.selling_price;
        case 'price_asc':
          return a.product.selling_price - b.product.selling_price;
        case 'margin_asc':
          return a.grossMarginPct - b.grossMarginPct;
        case 'stock_desc':
          return b.product.stock_quantity - a.product.stock_quantity;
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
    const cleanId = sanitizeCode(editingId || formState.product_id, 40);
    const cleanName = sanitizeText(formState.product_name, 120);
    const cleanCategory = sanitizeText(formState.category, 60) || 'General';
    const cleanBrand = sanitizeText(formState.brand, 60) || settings.businessName;

    if (!cleanId || !cleanName) {
      setFormError('Please enter both a valid product code and product name.');
      return;
    }
    if (formState.cost_price <= 0 || formState.selling_price <= 0 || formState.pack_size <= 0) {
      setFormError('Cost price, selling price, and pack size must all be above ₹0.');
      return;
    }
    if (!editingId && analyses.some((a) => a.product.product_id === cleanId)) {
      setFormError(`Product code "${cleanId}" is already in your catalog.`);
      return;
    }
    const cleanProduct: Product = {
      ...formState,
      product_id: cleanId,
      product_name: cleanName,
      category: cleanCategory,
      brand: cleanBrand,
    };
    if (editingId) {
      onUpdateProduct(cleanProduct);
    } else {
      onAddProduct(cleanProduct);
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
          'Upload a CSV of your products, add one manually, or explore the GreenLeaf Organics demo store.',
          'अपने उत्पादों की CSV फ़ाइल अपलोड करें, नया उत्पाद जोड़ें या GreenLeaf Organics डेमो स्टोर देखें।'
        )}
        actionLabel={t(lang, 'Upload Products CSV', 'CSV अपलोड करें')}
        onAction={onOpenImport}
        secondaryLabel={t(lang, 'Explore Demo Store', 'डेमो स्टोर देखें')}
        onSecondary={onLoadDemo}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Calm Header & Controls */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-dark-forest">
              {t(lang, 'My Products', 'मेरे उत्पाद')}{' '}
              <span className="text-dark-forest/45 font-bold text-base">({filtered.length})</span>
            </h1>
            <p className="text-xs sm:text-sm text-dark-forest/60 mt-0.5">
              {t(
                lang,
                'Tap any product to see its market comparison, sales history, or test a new price.',
                'बाज़ार तुलना, बिक्री इतिहास देखने या नई कीमत आज़माने के लिए किसी भी उत्पाद पर क्लिक करें।'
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
              {t(lang, 'Upload CSV', 'CSV अपलोड')}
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

        {/* Search + Simple Sort + View Switch */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-dark-forest/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => onGlobalSearchChange(e.target.value)}
              placeholder={t(lang, 'Search by product name or status (Too High, Too Low)...', 'उत्पाद के नाम या स्थिति से खोजें...')}
              className="w-full pl-10 pr-4 py-2.5 rounded-full bg-cream border border-deep-teal/12 text-xs sm:text-sm font-medium text-dark-forest focus:outline-none focus:ring-2 focus:ring-deep-teal"
            />
          </div>

          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="rounded-full bg-cream border border-deep-teal/12 px-4 py-2.5 text-xs font-semibold text-dark-forest focus:outline-none focus:ring-2 focus:ring-deep-teal"
          >
            <option value="attention">Sort: Needs attention first</option>
            <option value="name">Sort: Name (A → Z)</option>
            <option value="margin_asc">Sort: Lowest profit margin</option>
            <option value="price_desc">Sort: Highest selling price</option>
            <option value="price_asc">Sort: Lowest selling price</option>
            <option value="stock_desc">Sort: Highest stock</option>
          </select>

          <div className="hidden md:inline-flex items-center p-1 rounded-full bg-light-grey">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="List view"
              className={`p-1.5 rounded-full cursor-pointer ${
                viewMode === 'table' ? 'bg-deep-teal text-white' : 'text-dark-forest/65'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Card view"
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

      {/* Clean List / Cards showing ONLY essential 7 fields */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No matching products"
          description="Try clearing your search or choosing 'All' categories."
          actionLabel="Show All Products"
          onAction={() => {
            onGlobalSearchChange('');
            setSelectedCategory('All');
          }}
        />
      ) : (
        <>
          {viewMode === 'table' && (
            <Card className="hidden md:block p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-cream/85 text-xs font-bold text-dark-forest/65 border-b border-light-grey">
                      <th className="py-3.5 px-5">Product</th>
                      <th className="py-3.5 px-4 text-right">Selling Price</th>
                      <th className="py-3.5 px-4 text-right">Cost Price</th>
                      <th className="py-3.5 px-4 text-right">Gross Margin</th>
                      <th className="py-3.5 px-4 text-right">Stock</th>
                      <th className="py-3.5 px-4">Price Status</th>
                      <th className="py-3.5 px-5 text-right">Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-grey text-sm">
                    {filtered.map((a) => (
                      <tr
                        key={a.product.product_id}
                        onClick={() => setDetailId(a.product.product_id)}
                        className="hover:bg-cream/65 cursor-pointer transition-colors"
                      >
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3 min-w-[220px]">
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
                                {a.product.category}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold tabular-nums text-dark-forest">
                          {formatINR(a.product.selling_price)}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-dark-forest/75">
                          {formatINR(a.product.cost_price)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold tabular-nums">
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
                        <td className="py-3.5 px-4 text-right tabular-nums text-dark-forest/80">
                          {formatIndianNumber(a.product.stock_quantity)}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge
                            status={a.recommendation.status}
                            subStatus={a.recommendation.subStatus}
                          />
                        </td>
                        <td
                          className="py-3.5 px-5 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditDrawer(a.product)}
                              aria-label={`Edit ${a.product.product_name}`}
                              className="p-2 rounded-full hover:bg-light-grey text-dark-forest/65 hover:text-deep-teal cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(a.product)}
                              aria-label={`Delete ${a.product.product_name}`}
                              className="p-2 rounded-full hover:bg-danger/10 text-dark-forest/65 hover:text-danger cursor-pointer"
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

          {/* Clean Cards (Mobile + Grid Mode) */}
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 ${
              viewMode === 'table' ? 'md:hidden' : ''
            }`}
          >
            {filtered.map((a) => (
              <Card
                key={a.product.product_id}
                hoverable
                className="flex flex-col justify-between gap-4"
              >
                <div
                  onClick={() => setDetailId(a.product.product_id)}
                  className="cursor-pointer space-y-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ProductTile name={a.product.product_name} category={a.product.category} />
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-dark-forest truncate">
                        {a.product.product_name}
                      </h3>
                      <p className="text-xs text-dark-forest/55">{a.product.category}</p>
                    </div>
                  </div>

                  <div>
                    <StatusBadge
                      status={a.recommendation.status}
                      subStatus={a.recommendation.subStatus}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-cream text-xs">
                    <div>
                      <span className="text-dark-forest/55 block">Selling Price</span>
                      <strong className="text-sm font-extrabold text-dark-forest tabular-nums">
                        {formatINR(a.product.selling_price)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-dark-forest/55 block">Cost Price</span>
                      <strong className="text-sm font-bold text-dark-forest/80 tabular-nums">
                        {formatINR(a.product.cost_price)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-dark-forest/55 block">Gross Margin</span>
                      <strong
                        className={`text-sm font-extrabold tabular-nums ${
                          a.grossMarginPct < settings.minimumMarginPct
                            ? 'text-danger'
                            : 'text-emerald-brand'
                        }`}
                      >
                        {formatPct(a.grossMarginPct)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-dark-forest/55 block">Stock</span>
                      <strong className="text-sm font-bold text-dark-forest tabular-nums">
                        {formatIndianNumber(a.product.stock_quantity)}
                      </strong>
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

      {/* Calm Product Details Drawer */}
      <Drawer
        open={Boolean(activeDetail)}
        onClose={() => setDetailId(null)}
        title={activeDetail?.product.product_name || ''}
        subtitle={
          activeDetail
            ? `${activeDetail.product.category} · Pack size ${activeDetail.product.pack_size} ${activeDetail.product.pack_unit}`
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
                {t(lang, 'Test a Different Price', 'अलग कीमत आज़माएँ')}
              </Button>
            </div>

            <Card className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-dark-forest/60">Selling Price</p>
                <p className="text-lg font-extrabold text-dark-forest tabular-nums mt-0.5">
                  {formatINR(activeDetail.product.selling_price)}
                </p>
              </div>
              <div>
                <p className="text-xs text-dark-forest/60">Cost Price</p>
                <p className="text-lg font-bold text-dark-forest/80 tabular-nums mt-0.5">
                  {formatINR(activeDetail.product.cost_price)}
                </p>
              </div>
              <div>
                <p className="text-xs text-dark-forest/60">Profit Per Pack</p>
                <p
                  className={`text-base font-extrabold tabular-nums mt-0.5 ${
                    activeDetail.grossProfitPerUnit < 0 ? 'text-danger' : 'text-emerald-brand'
                  }`}
                >
                  {formatINR(activeDetail.grossProfitPerUnit)} ({activeDetail.grossMarginPct}%)
                </p>
              </div>
              <div>
                <p className="text-xs text-dark-forest/60">Minimum Safe Price</p>
                <p className="text-base font-extrabold text-deep-teal tabular-nums mt-0.5">
                  {formatINR(activeDetail.minAllowedPrice, 2)}
                </p>
              </div>
              <div>
                <p className="text-xs text-dark-forest/60">Stock On Hand</p>
                <p className="text-sm font-bold text-dark-forest tabular-nums mt-0.5">
                  {formatIndianNumber(activeDetail.product.stock_quantity)} packs
                  {activeDetail.daysOfStockCover !== null
                    ? ` (~${activeDetail.daysOfStockCover} days cover)`
                    : ''}
                </p>
              </div>
              <div>
                <p className="text-xs text-dark-forest/60">Recent Monthly Sales</p>
                <p className="text-sm font-bold text-dark-forest tabular-nums mt-0.5">
                  {formatIndianNumber(activeDetail.product.units_sold)} packs ({activeDetail.salesTrendLabel})
                </p>
              </div>
            </Card>

            <Card>
              <h3 className="text-sm font-bold text-dark-forest mb-1.5">Our Pricing Advice</h3>
              <p className="text-xs sm:text-sm text-dark-forest/80 leading-relaxed">
                {lang === 'hi'
                  ? activeDetail.recommendation.reasonHi
                  : activeDetail.recommendation.reasonEn}
              </p>
            </Card>

            <Card>
              <h3 className="text-sm font-bold text-dark-forest mb-2">
                How Your Price Compares to Similar Products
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
                  No recent matching market prices found for this product yet.
                </p>
              )}
            </Card>

            {activeDetail.monthlyUnits.length > 0 && (
              <Card>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-bold text-dark-forest">Monthly Sales History</h3>
                  <span className="text-xs font-semibold text-dark-forest/60">
                    {activeDetail.salesTrendLabel}
                  </span>
                </div>
                <div className="h-40 w-full">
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
              </Card>
            )}
          </div>
        )}
      </Drawer>

      {/* Add / Edit Product Slide-Over Drawer */}
      <Drawer
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Product' : 'Add New Product'}
        subtitle="Enter your cost and selling price to calculate your profit margin automatically."
      >
        <form onSubmit={handleSaveForm} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Product Code *</span>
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
              <span className="text-xs font-bold text-dark-forest">Stock On Hand *</span>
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
              <span className="text-xs font-bold text-dark-forest">Monthly Sales (packs) *</span>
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
                <option value="pieces">pieces / packs</option>
                <option value="dozen">dozen</option>
              </select>
            </label>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-light-grey text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-dark-forest/65">Your Gross Margin:</span>
              <strong
                className={`tabular-nums ${
                  liveFormMargin < settings.minimumMarginPct ? 'text-danger' : 'text-emerald-brand'
                }`}
              >
                {liveFormMargin}%
              </strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-dark-forest/65">Minimum Safe Price:</span>
              <strong className="tabular-nums text-deep-teal">
                {formatINR(liveFormMinPrice, 2)}
              </strong>
            </div>
            {formState.selling_price < formState.cost_price && (
              <p className="text-danger font-bold flex items-center gap-1.5 pt-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                Warning: Selling price is below your cost price.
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
        title="Remove Product?"
        subtitle="This removes the product from your store list."
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-dark-forest">
              Are you sure you want to remove <strong>{deleteTarget.product_name}</strong>?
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
                Remove Product
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
