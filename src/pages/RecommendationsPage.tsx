import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  History,
  Package,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import {
  DashboardSummary,
  ProductAnalysis,
  RecommendationDecisionRecord,
  SaleRecord,
  Settings,
} from '../types/pricing';
import {
  calcGrossMarginPct,
  calcObservedChangeAfterAccept,
  checkGuardrail,
} from '../engine/pricingEngine';
import { formatINR, formatPct, formatSignedINR, t } from '../utils/format';
import {
  Button,
  Card,
  EmptyState,
  Modal,
  ProductTile,
  Tabs,
} from '../components/ui/Primitives';
import {
  GuardrailWarningBadge,
  SimulatedBadge,
  StatusBadge,
} from '../components/ui/DataBadges';

export type AdviceFilterTab = 'all' | 'high' | 'low' | 'good';

interface RecommendationsPageProps {
  analyses: ProductAnalysis[];
  summary: DashboardSummary;
  decisions: RecommendationDecisionRecord[];
  sales: SaleRecord[];
  settings: Settings;
  highlightedProductId?: string | null;
  initialFilterTab?: AdviceFilterTab;
  onAcceptRecommendation: (productId: string, finalPrice: number) => void;
  onRejectRecommendation: (productId: string) => void;
  onUndoDecision: (decisionId: string) => void;
  onOpenSimulator: (productId: string) => void;
  onLoadDemo: () => void;
}

export const RecommendationsPage: React.FC<RecommendationsPageProps> = ({
  analyses,
  summary,
  decisions,
  sales,
  settings,
  highlightedProductId,
  initialFilterTab = 'all',
  onAcceptRecommendation,
  onRejectRecommendation,
  onUndoDecision,
  onOpenSimulator,
  onLoadDemo,
}) => {
  const lang = settings.language;
  const [filterTab, setFilterTab] = useState<AdviceFilterTab>(initialFilterTab);
  const [subView, setSubView] = useState<'advice' | 'history' | 'bundles'>('advice');
  const [expandedWhy, setExpandedWhy] = useState<Record<string, boolean>>({});
  const [manualPrices, setManualPrices] = useState<Record<string, string>>({});
  const [confirmModal, setConfirmModal] = useState<{
    analysis: ProductAnalysis;
    proposedPrice: number;
  } | null>(null);

  useEffect(() => {
    setFilterTab(initialFilterTab);
    setSubView('advice');
  }, [initialFilterTab, highlightedProductId]);

  const latestDecisionByProduct = useMemo(() => {
    const map = new Map<string, RecommendationDecisionRecord>();
    for (const d of decisions) {
      if (!map.has(d.product_id) && !d.undone) {
        map.set(d.product_id, d);
      }
    }
    return map;
  }, [decisions]);

  const sortedAnalyses = useMemo(() => {
    return [...analyses].sort((a, b) => {
      if (highlightedProductId && a.product.product_id === highlightedProductId) return -1;
      if (highlightedProductId && b.product.product_id === highlightedProductId) return 1;

      const aDecided = latestDecisionByProduct.has(a.product.product_id) ? 1 : 0;
      const bDecided = latestDecisionByProduct.has(b.product.product_id) ? 1 : 0;
      if (aDecided !== bDecided) return aDecided - bDecided;

      const prio = (s: string) =>
        s === 'OVERPRICED' ? 0 : s === 'UNDERPRICED' ? 1 : 2;
      const diff = prio(a.recommendation.status) - prio(b.recommendation.status);
      if (diff !== 0) return diff;
      return (
        Math.abs(b.recommendation.simulated30dProfitDeltaB) -
        Math.abs(a.recommendation.simulated30dProfitDeltaB)
      );
    });
  }, [analyses, latestDecisionByProduct, highlightedProductId]);

  const highItems = useMemo(
    () => sortedAnalyses.filter((a) => a.recommendation.status === 'OVERPRICED'),
    [sortedAnalyses]
  );
  const lowItems = useMemo(
    () => sortedAnalyses.filter((a) => a.recommendation.status === 'UNDERPRICED'),
    [sortedAnalyses]
  );
  const goodItems = useMemo(
    () =>
      sortedAnalyses.filter(
        (a) =>
          a.recommendation.status === 'COMPETITIVE' ||
          a.recommendation.status === 'KEEP CURRENT PRICE'
      ),
    [sortedAnalyses]
  );

  const visibleItems = useMemo(() => {
    const base =
      filterTab === 'high'
        ? highItems
        : filterTab === 'low'
        ? lowItems
        : filterTab === 'good'
        ? goodItems
        : sortedAnalyses;

    // Always guarantee a specifically clicked product is visible at the top even if its status changed
    if (
      highlightedProductId &&
      !base.some((item) => item.product.product_id === highlightedProductId)
    ) {
      const target = analyses.find((item) => item.product.product_id === highlightedProductId);
      if (target) return [target, ...base];
    }
    return base;
  }, [filterTab, highItems, lowItems, goodItems, sortedAnalyses, highlightedProductId, analyses]);

  const hasTrueMarginExtras =
    settings.fixedCostPerUnit > 0 || settings.feePercent > 0 || settings.taxPercent > 0;

  if (analyses.length === 0) {
    return (
      <EmptyState
        title={t(lang, 'No price advice yet', 'अभी कोई मूल्य सलाह नहीं है')}
        description={t(
          lang,
          'Upload your products or explore the GreenLeaf Organics demo store to see clear pricing suggestions.',
          'स्पष्ट मूल्य सुझाव देखने के लिए अपने उत्पाद अपलोड करें या GreenLeaf Organics डेमो स्टोर देखें।'
        )}
        actionLabel={t(lang, 'Explore Demo Store', 'डेमो स्टोर देखें')}
        onAction={onLoadDemo}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Calm Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-dark-forest">
            {t(lang, 'Price Advice', 'मूल्य सलाह')}
          </h1>
          <p className="text-xs sm:text-sm text-dark-forest/65 mt-1">
            {t(
              lang,
              `Clear suggestions that always protect your ${settings.minimumMarginPct}% minimum profit margin. Nothing changes until you confirm.`,
              `स्पष्ट सुझाव जो हमेशा आपके ${settings.minimumMarginPct}% न्यूनतम मुनाफ़े की रक्षा करते हैं। आपकी पुष्टि के बिना कुछ नहीं बदलता।`
            )}
          </p>
        </div>

        {/* Secondary views tucked neatly */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={subView === 'history' ? 'primary' : 'secondary'}
            size="sm"
            leftIcon={<History className="w-3.5 h-3.5" />}
            onClick={() => setSubView(subView === 'history' ? 'advice' : 'history')}
          >
            {t(lang, 'Past Decisions & Undo', 'पिछले निर्णय व पूर्ववत')} ({decisions.length})
          </Button>
          {summary.bundles.length > 0 && (
            <Button
              variant={subView === 'bundles' ? 'primary' : 'secondary'}
              size="sm"
              leftIcon={<Package className="w-3.5 h-3.5" />}
              onClick={() => setSubView(subView === 'bundles' ? 'advice' : 'bundles')}
            >
              {t(lang, 'Bundle Ideas', 'बंडल सुझाव')} ({summary.bundles.length})
            </Button>
          )}
        </div>
      </div>

      {/* MAIN ADVICE VIEW: 3 Simple Categories */}
      {subView === 'advice' && (
        <>
          <Tabs
            items={[
              { id: 'all', label: t(lang, 'All Advice', 'सभी सुझाव'), count: sortedAnalyses.length },
              { id: 'high', label: t(lang, 'Price Too High', 'कीमत अधिक है'), count: highItems.length },
              { id: 'low', label: t(lang, 'Price Too Low', 'कीमत कम है'), count: lowItems.length },
              { id: 'good', label: t(lang, 'Good Price', 'सही कीमत'), count: goodItems.length },
            ]}
            activeId={filterTab}
            onChange={(id) => setFilterTab(id as AdviceFilterTab)}
          />

          {visibleItems.length === 0 ? (
            <EmptyState
              title={t(lang, 'No products in this category', 'इस श्रेणी में कोई उत्पाद नहीं है')}
              description={t(
                lang,
                'None of your products fall into this pricing group right now. Check All Advice to view every product.',
                'अभी आपका कोई भी उत्पाद इस मूल्य समूह में नहीं है। सभी उत्पाद देखने के लिए सभी सुझाव देखें।'
              )}
              actionLabel={t(lang, 'View All Advice', 'सभी सुझाव देखें')}
              onAction={() => setFilterTab('all')}
            />
          ) : (
            <div className="space-y-4">
              {visibleItems.map((a) => {
                const rec = a.recommendation;
                const pid = a.product.product_id;
                const latestDecision = latestDecisionByProduct.get(pid);
                const isActionable =
                  rec.status === 'OVERPRICED' || rec.status === 'UNDERPRICED';
                const rawManual = manualPrices[pid];
                const proposedPrice =
                  rawManual !== undefined && rawManual !== ''
                    ? Number(rawManual)
                    : rec.recommendedPrice;
                const activeMin = hasTrueMarginExtras
                  ? rec.trueMinAllowedPrice
                  : rec.minAllowedPrice;
                const guardrail = checkGuardrail(
                  Number.isFinite(proposedPrice) ? proposedPrice : 0,
                  activeMin
                );
                const liveMargin = calcGrossMarginPct(
                  Number.isFinite(proposedPrice) ? proposedPrice : 0,
                  a.product.cost_price
                );
                const isWhyOpen = Boolean(expandedWhy[pid]);
                const isHighlighted = highlightedProductId === pid;

                return (
                  <Card
                    key={pid}
                    className={`space-y-4 ${isHighlighted ? 'ring-2 ring-olive' : ''}`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                      {/* Left: Clear Product Info & Human Advice */}
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        <ProductTile
                          name={a.product.product_name}
                          category={a.product.category}
                          size="lg"
                        />
                        <div className="min-w-0 flex-1 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-base sm:text-lg font-extrabold text-dark-forest">
                              {a.product.product_name}
                            </h2>
                            <StatusBadge status={rec.status} subStatus={rec.subStatus} />
                            {isHighlighted && (
                              <span className="px-2.5 py-0.5 rounded-full bg-olive/25 text-dark-forest text-[11px] font-bold">
                                {t(lang, 'Selected Product', 'चुना गया उत्पाद')}
                              </span>
                            )}
                            {latestDecision && (
                              <span className="px-2.5 py-0.5 rounded-full bg-emerald-brand/12 text-emerald-brand text-[11px] font-bold">
                                {latestDecision.action === 'accepted'
                                  ? t(lang, 'Price Updated', 'कीमत अपडेट की गई')
                                  : t(lang, 'Kept Current Price', 'वर्तमान कीमत रखी गई')}
                              </span>
                            )}
                            {!guardrail.valid && (
                              <GuardrailWarningBadge text="Below Minimum Safe Price" />
                            )}
                          </div>

                          {/* Warm, jargon-free explanation */}
                          <p className="text-sm text-dark-forest/80 leading-relaxed">
                            {lang === 'hi' ? rec.reasonHi : rec.reasonEn}
                          </p>

                          {/* Clean 4-number comparison strip */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-2xl bg-cream text-xs">
                            <div>
                              <span className="text-dark-forest/55 block">Current Price</span>
                              <strong className="text-sm font-extrabold text-dark-forest tabular-nums">
                                {formatINR(rec.currentPrice)}
                              </strong>
                            </div>
                            <div>
                              <span className="text-dark-forest/55 block">Market Average</span>
                              <strong className="text-sm font-bold text-deep-teal tabular-nums">
                                {rec.marketPackPrice !== null
                                  ? formatINR(rec.marketPackPrice)
                                  : 'Not enough data'}
                              </strong>
                            </div>
                            <div>
                              <span className="text-dark-forest/55 block">
                                {isActionable ? 'Suggested Price' : 'Advice'}
                              </span>
                              <strong
                                className={`text-sm font-extrabold tabular-nums ${
                                  !guardrail.valid
                                    ? 'text-danger'
                                    : isActionable
                                    ? 'text-emerald-brand'
                                    : 'text-dark-forest'
                                }`}
                              >
                                {isActionable
                                  ? formatINR(
                                      Number.isFinite(proposedPrice)
                                        ? proposedPrice
                                        : rec.recommendedPrice
                                    )
                                  : 'Keep Current'}
                              </strong>
                            </div>
                            <div>
                              <span className="text-dark-forest/55 block">Profit Margin</span>
                              <strong className="text-sm font-bold tabular-nums text-dark-forest">
                                {formatPct(rec.currentMarginPct)}
                                {isActionable && (
                                  <>
                                    {' '}
                                    <ArrowRight className="w-3 h-3 inline text-dark-forest/45" />{' '}
                                    <span
                                      className={
                                        liveMargin < settings.minimumMarginPct
                                          ? 'text-danger'
                                          : 'text-emerald-brand'
                                      }
                                    >
                                      {formatPct(liveMargin)}
                                    </span>
                                  </>
                                )}
                              </strong>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Right: Two Clear Decisions + Simulator Shortcut */}
                      <div className="flex flex-col sm:flex-row lg:flex-col items-stretch gap-2.5 shrink-0 lg:w-56">
                        {isActionable ? (
                          <Button
                            variant="primary"
                            size="md"
                            disabled={
                              !guardrail.valid ||
                              !Number.isFinite(proposedPrice) ||
                              proposedPrice <= 0
                            }
                            leftIcon={<Check className="w-4 h-4" />}
                            onClick={() =>
                              setConfirmModal({ analysis: a, proposedPrice })
                            }
                          >
                            {t(lang, 'Accept Suggestion', 'सुझाव स्वीकार करें')}
                          </Button>
                        ) : (
                          <Button
                            variant="primary"
                            size="md"
                            leftIcon={<Check className="w-4 h-4" />}
                            onClick={() => onRejectRecommendation(pid)}
                          >
                            {t(lang, 'Keep My Current Price', 'वर्तमान कीमत रखें')}
                          </Button>
                        )}

                        {isActionable && (
                          <Button
                            variant="secondary"
                            size="md"
                            onClick={() => onRejectRecommendation(pid)}
                          >
                            {t(lang, 'Keep My Current Price', 'वर्तमान कीमत रखें')}
                          </Button>
                        )}

                        {latestDecision && !latestDecision.undone && (
                          <Button
                            variant="ghost"
                            size="sm"
                            leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                            onClick={() => onUndoDecision(latestDecision.id)}
                          >
                            {latestDecision.action === 'accepted'
                              ? t(lang, 'Undo Last Change', 'पिछला बदलाव वापस लें')
                              : t(lang, 'Clear Kept Status', 'स्थिति रीसेट करें')}
                          </Button>
                        )}

                        <button
                          type="button"
                          onClick={() => onOpenSimulator(pid)}
                          className="inline-flex items-center justify-center gap-1.5 py-2 text-xs font-bold text-deep-teal hover:underline cursor-pointer"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          <span>{t(lang, 'Test a different price', 'अलग कीमत आज़माएँ')}</span>
                        </button>
                      </div>
                    </div>

                    {/* Guardrail Violation Banner if owner entered custom price below floor */}
                    {!guardrail.valid && (
                      <div className="p-3.5 rounded-2xl bg-danger/10 border border-danger/25 flex items-start gap-2.5 text-xs text-danger font-semibold">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <div>
                          <p>{lang === 'hi' ? guardrail.reasonHi : guardrail.reasonEn}</p>
                          <p className="font-normal text-dark-forest/75 mt-0.5">
                            To protect your profits, please keep the price at or above{' '}
                            {formatINR(activeMin, 2)}.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Progressive Disclosure: "Why am I seeing this?" */}
                    <div className="pt-2 border-t border-light-grey">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedWhy((prev) => ({ ...prev, [pid]: !prev[pid] }))
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-deep-teal hover:underline cursor-pointer"
                      >
                        {isWhyOpen ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {t(lang, 'Why am I seeing this? (Details & custom price)', 'यह सलाह क्यों दिख रही है? (विवरण व कस्टम कीमत)')}
                        </span>
                      </button>

                      {isWhyOpen && (
                        <div className="mt-3 p-4 rounded-2xl bg-cream space-y-4 text-xs">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                              <h4 className="font-bold text-dark-forest">How we checked this</h4>
                              <ul className="list-disc pl-4 space-y-1 text-dark-forest/75">
                                <li>
                                  Your cost is {formatINR(a.product.cost_price)}, so your minimum safe price ({a.product.min_margin_override ?? settings.minimumMarginPct}% profit floor) is{' '}
                                  <strong>{formatINR(activeMin, 2)}</strong>.
                                </li>
                                {rec.stagedRollout.needed && (
                                  <li>
                                    Gradual change suggested: try{' '}
                                    <strong>{formatINR(rec.stagedRollout.step1Price)}</strong> first, then review before moving toward{' '}
                                    <strong>{formatINR(rec.stagedRollout.step2Price)}</strong>.
                                  </li>
                                )}
                                {rec.recommendedPrice !== rec.currentPrice && (
                                  <li className="flex flex-wrap items-center gap-1.5">
                                    <span>Estimated 30-day profit effect:</span>
                                    <strong className="text-emerald-brand tabular-nums">
                                      {formatSignedINR(rec.simulated30dProfitDeltaB)}
                                    </strong>
                                    <SimulatedBadge label="Simulated" />
                                  </li>
                                )}
                                <li>
                                  Market data source: {rec.sourceSummary}
                                  {rec.lastUpdatedDate ? ` (checked ${rec.lastUpdatedDate})` : ''}
                                </li>
                              </ul>
                            </div>

                            <div className="space-y-1.5">
                              <h4 className="font-bold text-dark-forest">
                                Data Confidence: {rec.confidence.level} ({rec.confidence.score}/8)
                              </h4>
                              <ul className="list-disc pl-4 space-y-1 text-dark-forest/75">
                                {(lang === 'hi'
                                  ? rec.confidence.reasonsHi
                                  : rec.confidence.reasons
                                ).map((r, idx) => (
                                  <li key={idx}>{r}</li>
                                ))}
                              </ul>
                            </div>
                          </div>

                          {/* Optional custom price override */}
                          {isActionable && (
                            <div className="pt-3 border-t border-deep-teal/10 flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <span className="font-bold text-dark-forest block">
                                  Want to use a different price?
                                </span>
                                <span className="text-dark-forest/60">
                                  Type your own price below — we will check it against your {formatINR(activeMin, 2)} safety floor.
                                </span>
                              </div>
                              <input
                                type="number"
                                step="1"
                                value={
                                  rawManual !== undefined
                                    ? rawManual
                                    : String(rec.recommendedPrice)
                                }
                                onChange={(e) =>
                                  setManualPrices((prev) => ({
                                    ...prev,
                                    [pid]: e.target.value,
                                  }))
                                }
                                aria-label={`Custom price for ${a.product.product_name}`}
                                className={`w-32 rounded-full px-4 py-2 text-sm font-bold tabular-nums border bg-white focus:outline-none focus:ring-2 ${
                                  !guardrail.valid
                                    ? 'border-danger text-danger focus:ring-danger'
                                    : 'border-deep-teal/20 text-dark-forest focus:ring-deep-teal'
                                }`}
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* PAST DECISIONS & UNDO */}
      {subView === 'history' && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-dark-forest">
                Past Decisions & Undo
              </h2>
              <p className="text-xs text-dark-forest/60">
                Every price update you accept or skip is saved here. You can undo any change safely.
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setSubView('advice')}>
              Back to Price Advice
            </Button>
          </div>

          {decisions.length === 0 ? (
            <p className="text-sm text-dark-forest/60 py-6 text-center">
              No price decisions saved yet. Accept or keep any suggestion to track it here.
            </p>
          ) : (
            <div className="divide-y divide-light-grey">
              {decisions.map((d) => {
                const observed =
                  d.action === 'accepted' && !d.undone
                    ? calcObservedChangeAfterAccept(d, sales)
                    : null;
                return (
                  <div
                    key={d.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-sm text-dark-forest">{d.product_name}</strong>
                        <span className="px-2.5 py-0.5 rounded-full bg-cream font-bold text-deep-teal capitalize">
                          {d.action === 'rejected' ? 'Kept current price' : d.action}
                        </span>
                      </div>
                      <p className="text-dark-forest/70 tabular-nums">
                        {formatINR(d.old_price)} → {formatINR(d.new_price)} ·{' '}
                        {new Date(d.timestamp).toLocaleString('en-IN')}
                      </p>
                      {observed && (
                        <p className="text-dark-forest/60">
                          Before: <strong>{observed.beforeDaily} packs/day</strong>
                          {observed.hasAfterData
                            ? ` → After: ${observed.afterDaily} packs/day`
                            : ''}{' '}
                          · <em>{observed.note}</em>
                        </p>
                      )}
                    </div>
                    {!d.undone && (d.action === 'accepted' || d.action === 'rejected') && (
                      <Button
                        variant="secondary"
                        size="sm"
                        leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                        onClick={() => onUndoDecision(d.id)}
                      >
                        {d.action === 'accepted' ? 'Undo Price Change' : 'Review Again'}
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* SMART BUNDLES VIEW */}
      {subView === 'bundles' && (
        <div className="space-y-4">
          <Card className="bg-deep-teal text-white flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold">Smart Bundle Ideas for Slow-Moving Stock</h2>
              <p className="text-xs text-white/80 mt-1">
                Pair slower items with popular products from the same category using a small, profit-safe discount.
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setSubView('advice')}>
              Back to Price Advice
            </Button>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {summary.bundles.map((b) => (
              <Card key={b.id} className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-deep-teal">{b.category}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-olive/20 text-dark-forest text-xs font-bold tabular-nums">
                    {b.appliedDiscountPct}% safe discount
                  </span>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="p-3 rounded-2xl bg-cream">
                    <span className="text-dark-forest/55">Slow-moving item:</span>{' '}
                    <strong className="text-dark-forest">{b.slowProduct.product_name}</strong> (
                    {formatINR(b.slowProduct.selling_price)})
                  </div>
                  <div className="p-3 rounded-2xl bg-cream">
                    <span className="text-dark-forest/55">Popular item:</span>{' '}
                    <strong className="text-dark-forest">{b.fastProduct.product_name}</strong> (
                    {formatINR(b.fastProduct.selling_price)})
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-light-grey">
                  <div>
                    <span className="text-xs text-dark-forest/55 block">Bundle Profit Margin</span>
                    <strong className="text-base font-extrabold text-emerald-brand tabular-nums">
                      {b.bundleMarginPct}%
                    </strong>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-dark-forest/55 line-through tabular-nums block">
                      {formatINR(b.sumCurrentPrice)}
                    </span>
                    <strong className="text-xl font-extrabold text-deep-teal tabular-nums">
                      Bundle {formatINR(b.bundlePrice)}
                    </strong>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Confirmation Modal (Never auto-change prices) */}
      <Modal
        open={Boolean(confirmModal)}
        onClose={() => setConfirmModal(null)}
        title="Confirm Price Change"
        subtitle="Your selling price will be updated locally. You can undo this anytime."
      >
        {confirmModal && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-cream space-y-2.5 text-sm">
              <p className="font-extrabold text-dark-forest">
                {confirmModal.analysis.product.product_name}
              </p>
              <div className="flex items-center justify-between text-xs">
                <span>Current Selling Price:</span>
                <strong className="tabular-nums">
                  {formatINR(confirmModal.analysis.product.selling_price)}
                </strong>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span>New Selling Price:</span>
                <strong className="text-deep-teal text-sm tabular-nums">
                  {formatINR(confirmModal.proposedPrice)}
                </strong>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span>New Profit Margin:</span>
                <strong className="text-emerald-brand tabular-nums">
                  {calcGrossMarginPct(
                    confirmModal.proposedPrice,
                    confirmModal.analysis.product.cost_price
                  )}
                  %
                </strong>
              </div>
              <div className="flex items-center justify-between text-xs pt-1 border-t border-deep-teal/10">
                <span className="inline-flex items-center gap-1 text-emerald-brand font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Minimum Safe Price Check
                </span>
                <strong className="tabular-nums">
                  Above {formatINR(confirmModal.analysis.minAllowedPrice, 2)}
                </strong>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirmModal(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  onAcceptRecommendation(
                    confirmModal.analysis.product.product_id,
                    confirmModal.proposedPrice
                  );
                  setConfirmModal(null);
                }}
              >
                Confirm & Update Price
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
