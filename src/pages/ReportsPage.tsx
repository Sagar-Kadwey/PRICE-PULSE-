import React, { useMemo } from 'react';
import { Check, Download, FileSpreadsheet, ShieldCheck, X } from 'lucide-react';
import {
  DashboardSummary,
  MatchAccuracyLabel,
  ProductAnalysis,
  RecommendationDecisionRecord,
  Settings,
} from '../types/pricing';
import {
  downloadCSV,
  formatDurationSeconds,
  formatINR,
  formatPct,
  formatSignedINR,
  t,
} from '../utils/format';
import { Button, Card, EmptyState } from '../components/ui/Primitives';
import { MatchStatusBadge, SimulatedBadge } from '../components/ui/DataBadges';

interface ReportsPageProps {
  analyses: ProductAnalysis[];
  summary: DashboardSummary;
  decisions: RecommendationDecisionRecord[];
  accuracyLabels: MatchAccuracyLabel[];
  settings: Settings;
  onLabelAccuracyPair: (productId: string, listingId: string, isCorrect: boolean) => void;
  onExportToast: (reportName: string) => void;
  onLoadDemo: () => void;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({
  analyses,
  summary,
  decisions,
  accuracyLabels,
  settings,
  onLabelAccuracyPair,
  onExportToast,
  onLoadDemo,
}) => {
  const lang = settings.language;

  // Build up to 30 candidate pairs for Match Accuracy labelling tool
  const candidatePairs = useMemo(() => {
    const pairs: {
      productId: string;
      productName: string;
      listingId: string;
      listingTitle: string;
      competitorName: string;
      score: number;
      status: ProductAnalysis['matches'][number]['engineStatus'];
    }[] = [];

    for (const a of analyses) {
      if (a.matches.length > 0 && pairs.length < 30) {
        const top = a.matches[0];
        pairs.push({
          productId: a.product.product_id,
          productName: a.product.product_name,
          listingId: top.listing_id,
          listingTitle: top.listing.listing_title,
          competitorName: top.listing.competitor_name,
          score: top.score,
          status: top.engineStatus,
        });
      }
    }
    return pairs;
  }, [analyses]);

  const labelMap = useMemo(() => {
    const m = new Map<string, boolean>();
    for (const l of accuracyLabels) {
      m.set(`${l.product_id}::${l.listing_id}`, l.is_correct);
    }
    return m;
  }, [accuracyLabels]);

  const labelledCount = accuracyLabels.length;
  const correctCount = accuracyLabels.filter((l) => l.is_correct).length;
  // Build rule: Do NOT show an accuracy figure before labelling!
  const accuracyPct = labelledCount > 0 ? Number(((correctCount / labelledCount) * 100).toFixed(1)) : null;

  const productsLackingData = useMemo(
    () => analyses.filter((a) => !a.hasSufficientFreshData),
    [analyses]
  );

  if (analyses.length === 0) {
    return (
      <EmptyState
        title="No reports to export"
        description="Load the GreenLeaf Organics demo dataset or import your CSV catalog first."
        actionLabel="Load GreenLeaf Demo Data"
        onAction={onLoadDemo}
      />
    );
  }

  // Export handlers for all 6 required reports
  const exportPricingAnalysis = () => {
    downloadCSV(
      'price_pulse_pricing_analysis.csv',
      ['Product ID', 'Product Name', 'Category', 'Current Price', 'Market Pack Median', 'Gap %', 'Position', 'Status', 'Recommended Price', 'Confidence', 'Price Health Score'],
      analyses.map((a) => [
        a.product.product_id,
        a.product.product_name,
        a.product.category,
        a.product.selling_price,
        a.marketPackPrice ?? '',
        a.priceGapPct ?? '',
        a.pricePosition,
        a.recommendation.status,
        a.recommendation.recommendedPrice,
        a.recommendation.confidence.level,
        a.healthScore,
      ])
    );
    onExportToast('Pricing Analysis CSV');
  };

  const exportMarginAnalysis = () => {
    downloadCSV(
      'price_pulse_margin_analysis.csv',
      ['Product ID', 'Product Name', 'Cost Price', 'Selling Price', 'Profit/Unit', 'Gross Margin %', 'Markup % (Info)', 'True Margin %', 'Guardrail Min Price', 'Guardrail Compliant'],
      analyses.map((a) => [
        a.product.product_id,
        a.product.product_name,
        a.product.cost_price,
        a.product.selling_price,
        a.grossProfitPerUnit,
        a.grossMarginPct,
        a.markupPct,
        a.trueMarginPct,
        a.minAllowedPrice,
        a.recommendation.guardrailCompliant ? 'Yes' : 'No',
      ])
    );
    onExportToast('Margin Analysis CSV');
  };

  const exportCompetitorPosition = () => {
    downloadCSV(
      'price_pulse_competitor_position.csv',
      ['Product ID', 'Product Name', 'Unit Display', 'Your Unit Price', 'Lowest Unit Price', 'Median Unit Price', 'Highest Unit Price', 'Usable Matches', 'Data Quality OK'],
      analyses.map((a) => [
        a.product.product_id,
        a.product.product_name,
        a.displayUnitLabel,
        a.yourUnitPrice,
        a.marketLowestUnitPrice ?? '',
        a.marketMedianUnitPrice ?? '',
        a.marketHighestUnitPrice ?? '',
        a.usableMatches.length,
        a.hasSufficientFreshData ? 'Yes' : a.dataQualityIssue || 'No',
      ])
    );
    onExportToast('Competitor Position CSV');
  };

  const exportRecHistory = () => {
    downloadCSV(
      'price_pulse_recommendation_history.csv',
      ['Timestamp', 'Product ID', 'Product Name', 'Action', 'Old Price', 'New Price', 'Recommended Price', 'Status'],
      decisions.map((d) => [
        d.timestamp,
        d.product_id,
        d.product_name,
        d.action,
        d.old_price,
        d.new_price,
        d.recommended_price,
        d.status_at_decision,
      ])
    );
    onExportToast('Recommendation History CSV');
  };

  const exportSimulatedImprovement = () => {
    downloadCSV(
      'price_pulse_simulated_improvement.csv',
      ['Product ID', 'Product Name', 'Current Price', 'Recommended Price', 'Elasticity (E)', 'Elasticity Source', 'Simulated 30d Profit Delta (Scenario A)', 'Simulated 30d Profit Delta (Scenario B)'],
      analyses.map((a) => [
        a.product.product_id,
        a.product.product_name,
        a.product.selling_price,
        a.recommendation.recommendedPrice,
        a.elasticity.value,
        a.elasticity.label,
        a.recommendation.simulated30dProfitDeltaA,
        a.recommendation.simulated30dProfitDeltaB,
      ])
    );
    onExportToast('Simulated Improvement CSV');
  };

  const exportMatchAccuracy = () => {
    downloadCSV(
      'price_pulse_match_accuracy.csv',
      ['Product ID', 'Listing ID', 'Owner Label', 'Labelled At'],
      accuracyLabels.map((l) => [
        l.product_id,
        l.listing_id,
        l.is_correct ? 'Correct' : 'Incorrect',
        l.labelled_at,
      ])
    );
    onExportToast('Match Accuracy CSV');
  };

  const reportCards = [
    {
      title: '1. Pricing Analysis',
      desc: 'Full catalog status, market pack median, gap %, recommended price, and Price Health Score.',
      preview: `${summary.overpricedCount} Overpriced · ${summary.underpricedCount} Underpriced · ${summary.competitiveCount} Competitive`,
      onExport: exportPricingAnalysis,
    },
    {
      title: '2. Margin Analysis',
      desc: 'Unit cost, gross margin %, markup % (info), true margin %, and guardrail floor per SKU.',
      preview: `Avg gross margin ${summary.averageGrossMarginPct}% · Guardrail compliance ${summary.guardrailCompliancePct}%`,
      onExport: exportMarginAnalysis,
    },
    {
      title: '3. Competitor Position',
      desc: 'Normalised unit-price lowest, median, highest anchors and usable match counts.',
      preview: `Data Quality Score: ${summary.dataQualityScorePct}% (${summary.productsWithGoodData}/${summary.totalProducts} SKUs with 2+ fresh matches)`,
      onExport: exportCompetitorPosition,
    },
    {
      title: '4. Recommendation History',
      desc: 'Audit log of every accepted, rejected, and undone pricing decision with timestamps.',
      preview: `${decisions.length} recorded decision event${decisions.length === 1 ? '' : 's'}`,
      onExport: exportRecHistory,
    },
    {
      title: '5. Simulated Improvement',
      desc: '30-day Scenario A & B projected profit deltas with per-product elasticity assumptions.',
      preview: `Scenario B: ${formatSignedINR(summary.simulatedProfitGainB)} · Scenario A: ${formatSignedINR(summary.simulatedProfitGainA)} (Simulated)`,
      onExport: exportSimulatedImprovement,
    },
    {
      title: '6. Match Accuracy',
      desc: 'Owner-labelled match verification results from the 30-pair accuracy tool.',
      preview:
        accuracyPct !== null
          ? `${correctCount}/${labelledCount} labelled correct (${accuracyPct}%)`
          : `${labelledCount}/30 pairs labelled (label pairs below to measure)`,
      onExport: exportMatchAccuracy,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Section 10: Success Metrics Panel (calculated, never invented) */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-dark-forest">
              {t(lang, 'Success Metrics (Calculated from Live Records)', 'सफलता मेट्रिक्स (वास्तविक डेटा से गणना)')}
            </h2>
            <p className="text-xs text-dark-forest/60">
              Every figure below is computed deterministically from your loaded dataset and owner actions.
            </p>
          </div>
          <SimulatedBadge label="Simulated impacts clearly marked" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div className="p-4 rounded-2xl bg-cream">
            <span className="text-xs text-dark-forest/60 block">Product Match Accuracy</span>
            <strong className="text-xl font-extrabold text-deep-teal tabular-nums mt-1 block">
              {accuracyPct !== null ? `${accuracyPct}%` : 'Not yet labelled'}
            </strong>
            <span className="text-[11px] text-dark-forest/55">
              {labelledCount} of {candidatePairs.length} pairs labelled
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-cream">
            <span className="text-xs text-dark-forest/60 block">Guardrail Compliance</span>
            <strong className="text-xl font-extrabold text-emerald-brand tabular-nums mt-1 block">
              {summary.guardrailCompliancePct}%
            </strong>
            <span className="text-[11px] text-dark-forest/55">Target: 100%</span>
          </div>

          <div className="p-4 rounded-2xl bg-cream">
            <span className="text-xs text-dark-forest/60 block">Simulated Margin Impact</span>
            <strong className="text-xl font-extrabold text-emerald-brand tabular-nums mt-1 block">
              {formatSignedINR(summary.simulatedProfitGainB)}
            </strong>
            <span className="text-[11px] text-dark-forest/55">
              Simulated (Scenario B · A: {formatSignedINR(summary.simulatedProfitGainA)})
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-cream">
            <span className="text-xs text-dark-forest/60 block">Time to First Insight</span>
            <strong className="text-xl font-extrabold text-deep-teal tabular-nums mt-1 block">
              {formatDurationSeconds(summary.timeToFirstInsightSeconds)}
            </strong>
            <span className="text-[11px] text-dark-forest/55">Import finish → first rec</span>
          </div>

          <div className="p-4 rounded-2xl bg-cream">
            <span className="text-xs text-dark-forest/60 block">Price Health Score (Sim.)</span>
            <strong className="text-xl font-extrabold text-dark-forest tabular-nums mt-1 block">
              {summary.businessHealthScore} → {summary.simulatedBusinessHealthScore}
            </strong>
            <span className="text-[11px] text-dark-forest/55">Now vs if all recs accepted</span>
          </div>
        </div>
      </Card>

      {/* 6 Report Export Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {reportCards.map((rc) => (
          <Card key={rc.title} className="flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-deep-teal" />
                <h3 className="text-sm font-bold text-dark-forest">{rc.title}</h3>
              </div>
              <p className="text-xs text-dark-forest/65 leading-relaxed">{rc.desc}</p>
              <p className="text-xs font-semibold text-deep-teal bg-cream px-3 py-2 rounded-xl mt-2">
                {rc.preview}
              </p>
            </div>
            <div className="flex justify-end">
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Download className="w-3.5 h-3.5" />}
                onClick={rc.onExport}
              >
                Export CSV
              </Button>
            </div>
          </Card>
        ))}
      </section>

      {/* 30-Pair Match Accuracy Labelling Tool (Section 3C) */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-dark-forest">
              30-Pair Match Accuracy Labelling Tool
            </h3>
            <p className="text-xs text-dark-forest/60">
              Judge up to 30 engine-matched pairs as Correct or Incorrect. Accuracy % appears only after you label pairs.
            </p>
          </div>
          <div className="px-3.5 py-1.5 rounded-full bg-cream text-xs font-bold text-deep-teal tabular-nums">
            Labelled: {labelledCount} / {candidatePairs.length}
            {accuracyPct !== null && ` · Accuracy: ${accuracyPct}%`}
          </div>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-light-grey border border-light-grey rounded-2xl">
          {candidatePairs.map((pair, idx) => {
            const key = `${pair.productId}::${pair.listingId}`;
            const verdict = labelMap.get(key);
            return (
              <div
                key={key}
                className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white hover:bg-cream/50 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-dark-forest/50">#{idx + 1}</span>
                    <strong className="text-dark-forest">{pair.productName}</strong>
                    <span className="text-dark-forest/45">↔</span>
                    <span className="font-semibold text-deep-teal">
                      {pair.listingTitle} ({pair.competitorName})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MatchStatusBadge status={pair.status} />
                    <span className="text-dark-forest/55 tabular-nums">Score: {pair.score}/100</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant={verdict === true ? 'primary' : 'secondary'}
                    size="sm"
                    leftIcon={<Check className="w-3.5 h-3.5" />}
                    onClick={() => onLabelAccuracyPair(pair.productId, pair.listingId, true)}
                  >
                    Correct
                  </Button>
                  <Button
                    variant={verdict === false ? 'danger' : 'ghost'}
                    size="sm"
                    leftIcon={<X className="w-3.5 h-3.5" />}
                    onClick={() => onLabelAccuracyPair(pair.productId, pair.listingId, false)}
                  >
                    Incorrect
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Data Quality Score Missing-Data Breakdown (N11) */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-deep-teal" />
            <h3 className="text-base font-bold text-dark-forest">
              Data Quality Score Breakdown ({summary.dataQualityScorePct}%)
            </h3>
          </div>
          <span className="text-xs text-dark-forest/60">
            {summary.productsWithGoodData} of {summary.totalProducts} products have 2+ fresh usable matches
          </span>
        </div>

        {productsLackingData.length === 0 ? (
          <p className="text-xs text-emerald-brand font-semibold">
            All products currently have at least 2 usable, fresh competitor matches.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {productsLackingData.map((a) => (
              <div
                key={a.product.product_id}
                className="p-3 rounded-2xl bg-cream flex items-center justify-between gap-3 text-xs"
              >
                <span className="font-bold text-dark-forest truncate">{a.product.product_name}</span>
                <span className="text-amber-brand font-semibold shrink-0">{a.dataQualityIssue}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
