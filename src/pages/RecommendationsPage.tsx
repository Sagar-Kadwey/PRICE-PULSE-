import React, { useMemo, useState } from 'react';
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
  X,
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
  ConfidenceBadge,
  GuardrailWarningBadge,
  SimulatedBadge,
  StatusBadge,
} from '../components/ui/DataBadges';

interface RecommendationsPageProps {
  analyses: ProductAnalysis[];
  summary: DashboardSummary;
  decisions: RecommendationDecisionRecord[];
  sales: SaleRecord[];
  settings: Settings;
  highlightedProductId?: string | null;
  onAcceptRecommendation: (productId: string, finalPrice: number) => void;
  onRejectRecommendation: (productId: string) => void;
  onUndoDecision: (decisionId: string) => void;
  onLoadDemo: () => void;
}

export const RecommendationsPage: React.FC<RecommendationsPageProps> = ({
  analyses,
  summary,
  decisions,
  sales,
  settings,
  highlightedProductId,
  onAcceptRecommendation,
  onRejectRecommendation,
  onUndoDecision,
  onLoadDemo,
}) => {
  const lang = settings.language;
  const [activeTab, setActiveTab] = useState<'pending' | 'accepted' | 'rejected' | 'history' | 'bundles'>('pending');
  const [expandedWhy, setExpandedWhy] = useState<Record<string, boolean>>({});
  const [manualPrices, setManualPrices] = useState<Record<string, string>>({});
  const [confirmModal, setConfirmModal] = useState<{
    analysis: ProductAnalysis;
    proposedPrice: number;
  } | null>(null);

  const latestDecisionByProduct = useMemo(() => {
    const map = new Map<string, RecommendationDecisionRecord>();
    for (const d of decisions) {
      if (!map.has(d.product_id) && !d.undone) {
        map.set(d.product_id, d);
      }
    }
    return map;
  }, [decisions]);

  const pendingItems = useMemo(() => {
    return analyses
      .filter((a) => {
        const latest = latestDecisionByProduct.get(a.product.product_id);
        return !latest || latest.action === 'undone';
      })
      .sort((a, b) => {
        if (highlightedProductId && a.product.product_id === highlightedProductId) return -1;
        if (highlightedProductId && b.product.product_id === highlightedProductId) return 1;
        const prio = (s: string) => (s === 'OVERPRICED' ? 0 : s === 'UNDERPRICED' ? 1 : s === 'KEEP CURRENT PRICE' ? 2 : 3);
        const diff = prio(a.recommendation.status) - prio(b.recommendation.status);
        if (diff !== 0) return diff;
        return Math.abs(b.recommendation.simulated30dProfitDeltaB) - Math.abs(a.recommendation.simulated30dProfitDeltaB);
      });
  }, [analyses, latestDecisionByProduct, highlightedProductId]);

  const acceptedItems = useMemo(
    () => decisions.filter((d) => d.action === 'accepted' && !d.undone),
    [decisions]
  );

  const rejectedItems = useMemo(
    () => decisions.filter((d) => d.action === 'rejected' && !d.undone),
    [decisions]
  );

  const hasTrueMarginExtras =
    settings.fixedCostPerUnit > 0 || settings.feePercent > 0 || settings.taxPercent > 0;

  if (analyses.length === 0) {
    return (
      <EmptyState
        title="No recommendations available"
        description="Load the GreenLeaf Organics demo dataset or import your catalog to generate guardrail-safe price recommendations."
        actionLabel="Load GreenLeaf Demo Data"
        onAction={onLoadDemo}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-dark-forest">
            {t(lang, 'Pricing Recommendations', 'मूल्य सुझाव')}
          </h2>
          <p className="text-xs text-dark-forest/60">
            {t(
              lang,
              `Every recommendation is checked against your ${settings.minimumMarginPct}% margin guardrail and ${settings.priceStepCapPct}% step cap.`,
              `हर सुझाव आपकी ${settings.minimumMarginPct}% मार्जिन सुरक्षा सीमा और ${settings.priceStepCapPct}% चरण सीमा के भीतर जांचा जाता है।`
            )}
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white shadow-sm text-xs font-bold text-emerald-brand">
          <ShieldCheck className="w-4 h-4" />
          <span>Guardrail Compliance: {summary.guardrailCompliancePct}%</span>
        </div>
      </div>

      <Tabs
        items={[
          { id: 'pending', label: t(lang, 'Pending', 'लंबित'), count: pendingItems.length },
          { id: 'accepted', label: t(lang, 'Accepted', 'स्वीकृत'), count: acceptedItems.length },
          { id: 'rejected', label: t(lang, 'Rejected', 'अस्वीकृत'), count: rejectedItems.length },
          { id: 'history', label: t(lang, 'History & Undo', 'इतिहास व पूर्ववत'), count: decisions.length },
          { id: 'bundles', label: t(lang, 'Smart Bundles', 'स्मार्ट बंडल'), count: summary.bundles.length },
        ]}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as typeof activeTab)}
      />

      {/* TAB 1: PENDING */}
      {activeTab === 'pending' && (
        <div className="space-y-4">
          {pendingItems.map((a) => {
            const rec = a.recommendation;
            const pid = a.product.product_id;
            const rawManual = manualPrices[pid];
            const proposedPrice =
              rawManual !== undefined && rawManual !== ''
                ? Number(rawManual)
                : rec.recommendedPrice;
            const activeMin = hasTrueMarginExtras ? rec.trueMinAllowedPrice : rec.minAllowedPrice;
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
                className={`space-y-4 ${
                  isHighlighted ? 'ring-2 ring-olive' : ''
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  {/* Left: Product info + status + prices */}
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <ProductTile name={a.product.product_name} category={a.product.category} size="lg" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-extrabold text-dark-forest">
                          {a.product.product_name}
                        </h3>
                        <StatusBadge status={rec.status} subStatus={rec.subStatus} />
                        <ConfidenceBadge level={rec.confidence.level} score={rec.confidence.score} />
                        {!guardrail.valid && <GuardrailWarningBadge text="Invalid: Below Guardrail" />}
                      </div>

                      {/* Price & Margin summary row */}
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                        <div>
                          <span className="text-dark-forest/55 block">Current → Recommended</span>
                          <span className="text-sm font-extrabold text-dark-forest tabular-nums">
                            {formatINR(rec.currentPrice)}{' '}
                            <ArrowRight className="w-3.5 h-3.5 inline mx-0.5 text-dark-forest/45" />{' '}
                            <span
                              className={
                                !guardrail.valid
                                  ? 'text-danger'
                                  : proposedPrice > rec.currentPrice
                                  ? 'text-emerald-brand'
                                  : proposedPrice < rec.currentPrice
                                  ? 'text-deep-teal'
                                  : 'text-dark-forest'
                              }
                            >
                              {formatINR(Number.isFinite(proposedPrice) ? proposedPrice : rec.recommendedPrice)}
                            </span>
                          </span>
                        </div>
                        <div>
                          <span className="text-dark-forest/55 block">Market Pack Median</span>
                          <span className="text-sm font-bold text-deep-teal tabular-nums">
                            {rec.marketPackPrice !== null ? formatINR(rec.marketPackPrice) : '—'}
                          </span>
                        </div>
                        <div>
                          <span className="text-dark-forest/55 block">Margin Before → After</span>
                          <span className="text-sm font-bold tabular-nums text-dark-forest">
                            {formatPct(rec.currentMarginPct)} →{' '}
                            <span className={liveMargin < settings.minimumMarginPct ? 'text-danger' : 'text-emerald-brand'}>
                              {formatPct(liveMargin)}
                            </span>
                          </span>
                        </div>
                        {hasTrueMarginExtras && (
                          <div>
                            <span className="text-dark-forest/55 block">True Margin (post-fees)</span>
                            <span className="text-sm font-bold tabular-nums text-deep-teal">
                              {formatPct(rec.currentTrueMarginPct)} → {formatPct(rec.projectedTrueMarginPct)}
                            </span>
                          </div>
                        )}
                        <div>
                          <span className="text-dark-forest/55 block">Guardrail Floor</span>
                          <span className="text-sm font-bold tabular-nums text-dark-forest">
                            {formatINR(activeMin, 2)}
                          </span>
                        </div>
                      </div>

                      {/* Plain English / Hindi Reason */}
                      <p className="text-xs sm:text-sm text-dark-forest/80 leading-relaxed">
                        {lang === 'hi' ? rec.reasonHi : rec.reasonEn}
                      </p>

                      {/* Staged Rollout Notice (N8) */}
                      {rec.stagedRollout.needed && (
                        <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-cream text-xs text-deep-teal font-semibold">
                          <span>Staged rollout:</span>
                          <span className="tabular-nums">
                            Step 1 now: <strong>{formatINR(rec.stagedRollout.step1Price)}</strong>
                          </span>
                          <span>→</span>
                          <span className="tabular-nums">
                            Step 2 after review: <strong>{formatINR(rec.stagedRollout.step2Price)}</strong>
                          </span>
                        </div>
                      )}

                      {/* Simulated Profit Delta + Source/Date */}
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-dark-forest/60 pt-1">
                        {rec.recommendedPrice !== rec.currentPrice && (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-brand">
                            <SimulatedBadge label="Simulated 30d" />
                            <span className="tabular-nums">
                              {formatSignedINR(rec.simulated30dProfitDeltaB)} (Scenario B)
                            </span>
                          </span>
                        )}
                        <span>Source: {rec.sourceSummary}</span>
                        {rec.lastUpdatedDate && <span>Updated: {rec.lastUpdatedDate}</span>}
                      </div>
                    </div>
                  </div>

                  {/* Right: Manual Price Override + Accept / Reject Buttons */}
                  <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-end justify-between gap-3 shrink-0 lg:w-56">
                    <label className="block w-full">
                      <span className="text-[11px] font-bold text-dark-forest/65 block mb-1">
                        Accept Price (₹) — editable
                      </span>
                      <input
                        type="number"
                        step="1"
                        value={rawManual !== undefined ? rawManual : String(rec.recommendedPrice)}
                        onChange={(e) =>
                          setManualPrices((prev) => ({ ...prev, [pid]: e.target.value }))
                        }
                        className={`w-full rounded-full px-4 py-2 text-sm font-bold tabular-nums border focus:outline-none focus:ring-2 ${
                          !guardrail.valid
                            ? 'border-danger bg-danger/8 text-danger focus:ring-danger'
                            : 'border-deep-teal/20 bg-cream text-dark-forest focus:ring-deep-teal'
                        }`}
                      />
                    </label>

                    <div className="flex items-center gap-2 w-full">
                      <Button
                        variant="primary"
                        size="sm"
                        className="flex-1"
                        disabled={!guardrail.valid || !Number.isFinite(proposedPrice) || proposedPrice <= 0}
                        leftIcon={<Check className="w-3.5 h-3.5" />}
                        onClick={() =>
                          setConfirmModal({ analysis: a, proposedPrice })
                        }
                      >
                        {t(lang, 'Accept', 'स्वीकार')}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        leftIcon={<X className="w-3.5 h-3.5" />}
                        onClick={() => onRejectRecommendation(pid)}
                      >
                        {t(lang, 'Reject', 'अस्वीकार')}
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Guardrail Violation Banner */}
                {!guardrail.valid && (
                  <div className="p-3.5 rounded-2xl bg-danger/10 border border-danger/25 flex items-start gap-2.5 text-xs text-danger font-semibold">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p>{lang === 'hi' ? guardrail.reasonHi : guardrail.reasonEn}</p>
                      <p className="font-normal text-dark-forest/75 mt-0.5">
                        Accept is blocked until the price is at least {formatINR(activeMin, 2)}.
                      </p>
                    </div>
                  </div>
                )}

                {/* "Why this price?" Expander */}
                <div className="pt-2 border-t border-light-grey">
                  <button
                    type="button"
                    onClick={() => setExpandedWhy((prev) => ({ ...prev, [pid]: !prev[pid] }))}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-deep-teal hover:underline cursor-pointer"
                  >
                    {isWhyOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    <span>{t(lang, 'Why this price? (Formula & confidence breakdown)', 'यह कीमत क्यों? (सूत्र व विश्वास विवरण)')}</span>
                  </button>

                  {isWhyOpen && (
                    <div className="mt-3 p-4 rounded-2xl bg-cream grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="space-y-1.5">
                        <h4 className="font-bold text-dark-forest">Deterministic Calculation Steps</h4>
                        <ul className="list-disc pl-4 space-y-1 text-dark-forest/75">
                          <li>
                            Cost: {formatINR(a.product.cost_price)}, Current Price: {formatINR(a.product.selling_price)} (Margin {rec.currentMarginPct}%)
                          </li>
                          <li>
                            Minimum Allowed Price ({a.product.min_margin_override ?? settings.minimumMarginPct}% min margin):{' '}
                            <strong>{formatINR(activeMin, 2)}</strong>
                          </li>
                          <li>
                            Price Gap vs Median: {formatPct(a.priceGapPct, 1, true)} (Band ±{settings.marketBandPct}%) · Sales Trend: {a.salesTrendLabel}
                          </li>
                          {rec.formulaNotes.map((note, idx) => (
                            <li key={idx}>{note}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="space-y-1.5">
                        <h4 className="font-bold text-dark-forest">
                          Confidence Score ({rec.confidence.score}/8 — {rec.confidence.level})
                        </h4>
                        <ul className="list-disc pl-4 space-y-1 text-dark-forest/75">
                          {(lang === 'hi' ? rec.confidence.reasonsHi : rec.confidence.reasons).map(
                            (r, idx) => (
                              <li key={idx}>{r}</li>
                            )
                          )}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* TAB 2: ACCEPTED */}
      {activeTab === 'accepted' && (
        <div className="space-y-3">
          {acceptedItems.length === 0 ? (
            <EmptyState
              title="No accepted recommendations yet"
              description="Accept any pending recommendation to update your local selling price and track before/after daily sales."
              actionLabel="View Pending"
              onAction={() => setActiveTab('pending')}
            />
          ) : (
            acceptedItems.map((d) => {
              const observed = calcObservedChangeAfterAccept(d, sales);
              return (
                <Card key={d.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-dark-forest">{d.product_name}</h3>
                      <StatusBadge status={d.status_at_decision} />
                      <span className="text-xs font-bold text-emerald-brand">Accepted</span>
                    </div>
                    <p className="text-xs text-dark-forest/75 tabular-nums">
                      Price updated: <strong>{formatINR(d.old_price)}</strong> →{' '}
                      <strong className="text-deep-teal">{formatINR(d.new_price)}</strong> on{' '}
                      {new Date(d.timestamp).toLocaleString('en-IN')}
                    </p>
                    <p className="text-xs text-dark-forest/60">
                      Test-and-Learn: Before <strong>{observed.beforeDaily} units/day</strong>
                      {observed.hasAfterData ? ` → After ${observed.afterDaily} units/day` : ''} ·{' '}
                      <em>{observed.note}</em>
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                    onClick={() => onUndoDecision(d.id)}
                  >
                    Undo Change
                  </Button>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: REJECTED */}
      {activeTab === 'rejected' && (
        <div className="space-y-3">
          {rejectedItems.length === 0 ? (
            <EmptyState
              title="No rejected recommendations"
              description="Rejected suggestions are saved here for your audit trail while keeping your selling price unchanged."
              actionLabel="View Pending"
              onAction={() => setActiveTab('pending')}
            />
          ) : (
            rejectedItems.map((d) => (
              <Card key={d.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-dark-forest">{d.product_name}</h3>
                    <span className="text-xs font-bold text-dark-forest/60">Rejected</span>
                  </div>
                  <p className="text-xs text-dark-forest/70">
                    Kept {formatINR(d.old_price)} (declined {formatINR(d.recommended_price)}) on{' '}
                    {new Date(d.timestamp).toLocaleString('en-IN')}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                  onClick={() => onUndoDecision(d.id)}
                >
                  Restore to Pending
                </Button>
              </Card>
            ))
          )}
        </div>
      )}

      {/* TAB 4: HISTORY & UNDO (N12) */}
      {activeTab === 'history' && (
        <Card className="space-y-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-deep-teal" />
            <h3 className="text-base font-bold text-dark-forest">Decision History & Undo</h3>
          </div>
          {decisions.length === 0 ? (
            <p className="text-xs text-dark-forest/60">
              No actions taken yet. Accepted, rejected, and undone actions are logged here permanently.
            </p>
          ) : (
            <div className="divide-y divide-light-grey">
              {decisions.map((d) => (
                <div key={d.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="font-bold text-dark-forest">{d.product_name}</span>{' '}
                    <span className="uppercase font-extrabold text-deep-teal">[{d.action}]</span>
                    <div className="text-dark-forest/65 mt-0.5 tabular-nums">
                      {formatINR(d.old_price)} → {formatINR(d.new_price)} ·{' '}
                      {new Date(d.timestamp).toLocaleString('en-IN')}
                    </div>
                  </div>
                  {d.action === 'accepted' && !d.undone && (
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                      onClick={() => onUndoDecision(d.id)}
                    >
                      Undo
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* TAB 5: SMART BUNDLES (N9) */}
      {activeTab === 'bundles' && (
        <div className="space-y-4">
          <Card className="bg-deep-teal text-white">
            <div className="flex items-center gap-2">
              <Package className="w-5 h-5 text-olive" />
              <h3 className="text-base font-bold">Smart Bundles — Move Slow Stock Safely</h3>
            </div>
            <p className="text-xs text-white/80 mt-1">
              Suggestion from your own data: pairs overstock items (&gt;{settings.overstockDays} days cover) with fast sellers in the same category. Discount is capped at min(5%, maximum safe discount) so both items stay above guardrails.
            </p>
          </Card>

          {summary.bundles.length === 0 ? (
            <EmptyState
              title="No overstock bundles needed"
              description={`None of your products exceed ${settings.overstockDays} days of stock cover with a same-category fast seller.`}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {summary.bundles.map((b) => (
                <Card key={b.id} className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-deep-teal">{b.category}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-olive/20 text-dark-forest text-xs font-bold tabular-nums">
                      {b.appliedDiscountPct}% safe discount (max {b.maxSafeDiscountPct}%)
                    </span>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="p-3 rounded-2xl bg-cream">
                      <span className="text-dark-forest/55">Slow stock ({b.slowCoverDays}d cover):</span>{' '}
                      <strong className="text-dark-forest">{b.slowProduct.product_name}</strong> ({formatINR(b.slowProduct.selling_price)})
                    </div>
                    <div className="p-3 rounded-2xl bg-cream">
                      <span className="text-dark-forest/55">Paired fast seller:</span>{' '}
                      <strong className="text-dark-forest">{b.fastProduct.product_name}</strong> ({formatINR(b.fastProduct.selling_price)})
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-light-grey">
                    <div>
                      <span className="text-xs text-dark-forest/55 block">Bundle Margin</span>
                      <strong className="text-base font-extrabold text-emerald-brand tabular-nums">
                        {b.bundleMarginPct}%
                      </strong>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-dark-forest/55 line-through tabular-nums block">
                        Sum {formatINR(b.sumCurrentPrice)}
                      </span>
                      <strong className="text-xl font-extrabold text-deep-teal tabular-nums">
                        Bundle {formatINR(b.bundlePrice)}
                      </strong>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Confirmation Dialog for Accept */}
      <Modal
        open={Boolean(confirmModal)}
        onClose={() => setConfirmModal(null)}
        title="Confirm Price Update"
        subtitle="Updating the selling price saves locally and logs an Undo-capable entry in your audit log."
      >
        {confirmModal && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-cream space-y-2 text-sm">
              <p className="font-bold text-dark-forest">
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
                <span>New Gross Margin:</span>
                <strong className="text-emerald-brand tabular-nums">
                  {calcGrossMarginPct(
                    confirmModal.proposedPrice,
                    confirmModal.analysis.product.cost_price
                  )}
                  %
                </strong>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span>Guardrail Minimum Allowed:</span>
                <strong className="tabular-nums">
                  {formatINR(confirmModal.analysis.minAllowedPrice, 2)} (Passed)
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
