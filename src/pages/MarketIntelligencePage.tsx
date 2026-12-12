import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Check,
  ChevronDown,
  ChevronUp,
  Sparkles,
  X,
} from 'lucide-react';
import {
  DashboardSummary,
  ProductAnalysis,
  ProductMatch,
  Settings,
} from '../types/pricing';
import { formatINR, formatPct, t } from '../utils/format';
import { Button, Card, Chip, EmptyState, ProductTile } from '../components/ui/Primitives';
import {
  DataTypeBadge,
  MatchStatusBadge,
  OutdatedBadge,
  StatusBadge,
} from '../components/ui/DataBadges';
import { PriceRangeBar } from '../components/ui/VisualMeters';

interface MarketIntelligencePageProps {
  analyses: ProductAnalysis[];
  summary: DashboardSummary;
  settings: Settings;
  onMatchDecision: (
    productId: string,
    listingId: string,
    decision: 'confirmed' | 'rejected',
    includeOutlier?: boolean
  ) => void;
  onRunGeminiAssist: (productId: string, listingId: string) => Promise<void>;
  geminiLoadingKey: string | null;
  onLoadDemo: () => void;
}

export const MarketIntelligencePage: React.FC<MarketIntelligencePageProps> = ({
  analyses,
  summary,
  settings,
  onMatchDecision,
  onRunGeminiAssist,
  geminiLoadingKey,
  onLoadDemo,
}) => {
  const lang = settings.language;
  const [filterMode, setFilterMode] = useState<'all' | 'needs_review' | 'outdated' | 'outliers'>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    if (analyses[0]) init[analyses[0].product.product_id] = true;
    return init;
  });

  const filteredAnalyses = useMemo(() => {
    return analyses.filter((a) => {
      if (filterMode === 'needs_review') {
        return a.matches.some((m) => m.effectiveStatus === 'Needs Review');
      }
      if (filterMode === 'outdated') {
        return a.matches.some((m) => m.isOutdated);
      }
      if (filterMode === 'outliers') {
        return a.matches.some((m) => m.isOutlier);
      }
      return true;
    });
  }, [analyses, filterMode]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (analyses.length === 0) {
    return (
      <EmptyState
        title="No market intelligence yet"
        description="Load the GreenLeaf demo data or import products to compare unit prices across pack sizes."
        actionLabel="Load GreenLeaf Demo Data"
        onAction={onLoadDemo}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Competitor Price-Change Alerts Section (N6) */}
      {summary.alerts.length > 0 && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-amber-brand" />
              <h2 className="text-base font-bold text-dark-forest">
                {t(
                  lang,
                  `Competitor Price-Change Alerts (≥ ${settings.alertThresholdPct}%)`,
                  `प्रतिस्पर्धी मूल्य परिवर्तन अलर्ट (≥ ${settings.alertThresholdPct}%)`
                )}
              </h2>
            </div>
            <span className="text-xs text-dark-forest/55">
              For your own pricing review only · Never suggests matching a competitor
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {summary.alerts.slice(0, 6).map((al) => (
              <div key={al.id} className="p-3.5 rounded-2xl bg-cream/90 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-dark-forest truncate">{al.product_name}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full font-extrabold tabular-nums shrink-0 ${
                      al.change_pct < 0
                        ? 'bg-danger/12 text-danger'
                        : 'bg-emerald-brand/12 text-emerald-brand'
                    }`}
                  >
                    {al.change_pct > 0 ? '+' : ''}
                    {al.change_pct}%
                  </span>
                </div>
                <p className="text-dark-forest/75">
                  <strong>{al.competitor_name}</strong> ({al.source_name}): {formatINR(al.old_price)}{' '}
                  <span className="text-dark-forest/50">({al.old_date})</span> →{' '}
                  <strong>{formatINR(al.new_price)}</strong>{' '}
                  <span className="text-dark-forest/50">({al.new_date})</span>
                </p>
                <p className="text-dark-forest/60 leading-snug">
                  {lang === 'hi' ? al.position_effect_hi : al.position_effect}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-dark-forest">
            {t(lang, 'Unit-Price Market Comparisons & Match Review', 'यूनिट-कीमत तुलना व मिलान समीक्षा')}
          </h2>
          <p className="text-xs text-dark-forest/60">
            All comparisons use normalised unit prices (per 100 g, per 100 ml, or per 1 piece) and the market median — never pack price or lowest loss-leader.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Chip active={filterMode === 'all'} onClick={() => setFilterMode('all')}>
            All ({analyses.length})
          </Chip>
          <Chip active={filterMode === 'needs_review'} onClick={() => setFilterMode('needs_review')}>
            Needs Review ({summary.needsReviewMatchCount})
          </Chip>
          <Chip active={filterMode === 'outdated'} onClick={() => setFilterMode('outdated')}>
            Outdated ({summary.outdatedProductsCount})
          </Chip>
          <Chip active={filterMode === 'outliers'} onClick={() => setFilterMode('outliers')}>
            Outliers
          </Chip>
        </div>
      </div>

      {/* Expandable Product Cards */}
      <div className="space-y-4">
        {filteredAnalyses.map((a) => {
          const isExpanded = Boolean(expandedIds[a.product.product_id]);
          const hasReview = a.matches.some((m) => m.effectiveStatus === 'Needs Review');
          const hasOutdated = a.matches.some((m) => m.isOutdated);

          return (
            <Card key={a.product.product_id} className="p-0 overflow-hidden">
              <button
                type="button"
                onClick={() => toggleExpand(a.product.product_id)}
                className="w-full p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-left hover:bg-cream/40 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <ProductTile name={a.product.product_name} category={a.product.category} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm sm:text-base font-bold text-dark-forest truncate">
                        {a.product.product_name}
                      </h3>
                      <StatusBadge
                        status={a.recommendation.status}
                        subStatus={a.recommendation.subStatus}
                      />
                      {hasReview && (
                        <span className="text-[11px] font-bold text-amber-brand">
                          • Review pending
                        </span>
                      )}
                      {hasOutdated && <OutdatedBadge />}
                    </div>
                    <p className="text-xs text-dark-forest/60 mt-1">
                      Your unit price:{' '}
                      <strong className="text-dark-forest tabular-nums">
                        {formatINR(a.yourUnitPrice, 2)} {a.displayUnitLabel}
                      </strong>{' '}
                      · Market median:{' '}
                      <strong className="text-deep-teal tabular-nums">
                        {a.marketMedianUnitPrice !== null
                          ? `${formatINR(a.marketMedianUnitPrice, 2)} ${a.displayUnitLabel}`
                          : 'No fresh data'}
                      </strong>{' '}
                      · Gap:{' '}
                      <strong className="tabular-nums">
                        {formatPct(a.priceGapPct, 1, true)}
                      </strong>{' '}
                      ({a.pricePosition})
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between lg:justify-end gap-4 shrink-0">
                  <div className="text-xs text-dark-forest/65 tabular-nums">
                    <strong className="text-dark-forest">{a.usableMatches.length}</strong> usable /{' '}
                    {a.matches.length} matched
                  </div>
                  <div className="w-8 h-8 rounded-full bg-light-grey flex items-center justify-center text-dark-forest">
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </div>
                </div>
              </button>

              {isExpanded && (
                <div className="px-5 pb-5 pt-2 border-t border-light-grey space-y-4 bg-cream/35">
                  {/* PriceRangeBar */}
                  {a.marketLowestUnitPrice !== null &&
                  a.marketMedianUnitPrice !== null &&
                  a.marketHighestUnitPrice !== null ? (
                    <div className="bg-white rounded-2xl p-4">
                      <PriceRangeBar
                        lowest={a.marketLowestUnitPrice}
                        median={a.marketMedianUnitPrice}
                        highest={a.marketHighestUnitPrice}
                        yourPrice={a.yourUnitPrice}
                        unitLabel={a.displayUnitLabel}
                      />
                    </div>
                  ) : (
                    <div className="bg-white rounded-2xl p-4 text-xs text-dark-forest/65">
                      No fresh, confirmed matches in the usable market set yet. Confirm a &quot;Needs Review&quot; listing below or refresh outdated listings.
                    </div>
                  )}

                  {/* Competitor Listings Table / List */}
                  <div className="space-y-2.5">
                    {a.matches.map((m: ProductMatch) => {
                      const key = `${a.product.product_id}::${m.listing_id}`;
                      const isGeminiEligible = m.score >= 50 && m.score <= 89;
                      return (
                        <div
                          key={m.listing_id}
                          className={`p-4 rounded-2xl bg-white border transition-colors ${
                            m.usableInMarket
                              ? 'border-emerald-brand/20'
                              : m.isOutlier
                              ? 'border-amber-brand/30'
                              : 'border-light-grey'
                          }`}
                        >
                          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                            <div className="space-y-1.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-bold text-dark-forest">
                                  {m.listing.listing_title}
                                </span>
                                <MatchStatusBadge status={m.effectiveStatus} />
                                {m.breakdown.differentBrand && (
                                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-brand/15 text-dark-forest">
                                    Different brand
                                  </span>
                                )}
                                {m.isOutdated && <OutdatedBadge ageDays={m.ageDays} />}
                                {m.isOutlier && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-danger/10 text-danger">
                                    <AlertTriangle className="w-3 h-3" />
                                    Outlier {m.includeOutlier ? '(Included by owner)' : '(Excluded)'}
                                  </span>
                                )}
                                <DataTypeBadge dataType={m.listing.data_type} />
                              </div>

                              <div className="text-xs text-dark-forest/65 flex flex-wrap items-center gap-x-3 gap-y-1">
                                <span>
                                  Competitor: <strong>{m.listing.competitor_name}</strong>
                                </span>
                                <span>
                                  Pack: {m.listing.pack_size} {m.listing.pack_unit} at{' '}
                                  <strong className="tabular-nums">{formatINR(m.listing.price)}</strong>
                                </span>
                                <span>
                                  Unit price:{' '}
                                  <strong className="text-deep-teal tabular-nums">
                                    {formatINR(m.unitPrice, 2)} {m.displayUnitLabel}
                                  </strong>
                                </span>
                                <span>
                                  Source: {m.listing.source_name} ({m.listing.collection_date})
                                </span>
                              </div>

                              {/* Score Bar + Reasons */}
                              <div className="flex flex-wrap items-center gap-3 pt-1">
                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] font-semibold text-dark-forest/60">
                                    Match Score:
                                  </span>
                                  <div className="w-24 h-2 rounded-full bg-light-grey overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${
                                        m.score >= 90
                                          ? 'bg-emerald-brand'
                                          : m.score >= 70
                                          ? 'bg-olive'
                                          : m.score >= 50
                                          ? 'bg-amber-brand'
                                          : 'bg-danger'
                                      }`}
                                      style={{ width: `${m.score}%` }}
                                    />
                                  </div>
                                  <span className="text-xs font-bold tabular-nums text-dark-forest">
                                    {m.score}/100
                                  </span>
                                </div>
                                <span className="text-[11px] text-dark-forest/55">
                                  {m.breakdown.reasons.slice(0, 3).join(' · ')}
                                </span>
                              </div>

                              {m.outlierReason && (
                                <p className="text-[11px] text-danger font-medium">
                                  {m.outlierReason}
                                </p>
                              )}

                              {m.geminiSuggestion && (
                                <p className="text-[11px] text-deep-teal bg-cream px-3 py-1.5 rounded-xl inline-block">
                                  <strong>Gemini Assist:</strong>{' '}
                                  {m.geminiSuggestion.same_product_type
                                    ? 'Same product type'
                                    : 'Different product'}
                                  {m.geminiSuggestion.variant_conflict ? ' (Variant conflict)' : ''} —{' '}
                                  {m.geminiSuggestion.reason}
                                </p>
                              )}
                            </div>

                            {/* Action Buttons */}
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {isGeminiEligible && !m.breakdown.variantConflict && !m.breakdown.unitFamilyMismatch && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  leftIcon={<Sparkles className="w-3.5 h-3.5 text-olive" />}
                                  disabled={geminiLoadingKey === key}
                                  onClick={() => onRunGeminiAssist(a.product.product_id, m.listing_id)}
                                >
                                  {geminiLoadingKey === key ? 'Checking…' : 'Gemini Assist'}
                                </Button>
                              )}
                              {m.isOutlier && !m.includeOutlier && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() =>
                                    onMatchDecision(a.product.product_id, m.listing_id, 'confirmed', true)
                                  }
                                >
                                  Include Outlier
                                </Button>
                              )}
                              <Button
                                variant={m.ownerDecision === 'confirmed' ? 'primary' : 'olive'}
                                size="sm"
                                leftIcon={<Check className="w-3.5 h-3.5" />}
                                onClick={() =>
                                  onMatchDecision(a.product.product_id, m.listing_id, 'confirmed', m.includeOutlier)
                                }
                              >
                                {m.ownerDecision === 'confirmed' ? 'Confirmed' : 'Confirm'}
                              </Button>
                              <Button
                                variant={m.ownerDecision === 'rejected' ? 'danger' : 'ghost'}
                                size="sm"
                                leftIcon={<X className="w-3.5 h-3.5" />}
                                onClick={() =>
                                  onMatchDecision(a.product.product_id, m.listing_id, 'rejected', false)
                                }
                              >
                                {m.ownerDecision === 'rejected' ? 'Rejected' : 'Reject'}
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
};
