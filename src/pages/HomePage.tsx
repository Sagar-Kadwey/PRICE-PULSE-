import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import {
  DashboardSummary,
  ProductAnalysis,
  RecommendationDecisionRecord,
  Settings,
} from '../types/pricing';
import {
  formatDurationSeconds,
  formatINR,
  formatIndianNumber,
  formatSignedINR,
  t,
} from '../utils/format';
import { Button, Card, EmptyState, KPICard, ProductTile } from '../components/ui/Primitives';
import { SimulatedBadge, StatusBadge } from '../components/ui/DataBadges';
import { ScoreRing } from '../components/ui/VisualMeters';
import { PageId } from '../components/layout/AppShell';

interface HomePageProps {
  analyses: ProductAnalysis[];
  summary: DashboardSummary;
  decisions: RecommendationDecisionRecord[];
  settings: Settings;
  onNavigate: (page: PageId) => void;
  onReviewProductAdvice: (productId: string, filterTab?: 'high' | 'low' | 'good') => void;
  onKeepProductPrice: (productId: string) => void;
  onLoadDemo: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  analyses,
  summary,
  decisions,
  settings,
  onNavigate,
  onReviewProductAdvice,
  onKeepProductPrice,
  onLoadDemo,
}) => {
  const lang = settings.language;
  const [showMoreMetrics, setShowMoreMetrics] = useState(false);

  const alreadyGoodCount = summary.competitiveCount + summary.keepCount;

  const decidedProductIds = useMemo(() => {
    const decided = new Set<string>();
    const seen = new Set<string>();
    for (const d of decisions) {
      if (!seen.has(d.product_id) && !d.undone) {
        seen.add(d.product_id);
        if (d.action === 'accepted' || d.action === 'rejected') {
          decided.add(d.product_id);
        }
      }
    }
    return decided;
  }, [decisions]);

  // Pick the 3 most important & representative pricing opportunities:
  // Prefer unreviewed items first in each bucket: 1 Too High, 1 Too Low, 1 Good Price
  const topOpportunities = useMemo(() => {
    const preferUnreviewed = (a: ProductAnalysis, b: ProductAnalysis) => {
      const aDone = decidedProductIds.has(a.product.product_id) ? 1 : 0;
      const bDone = decidedProductIds.has(b.product.product_id) ? 1 : 0;
      return aDone - bDone;
    };

    const high = analyses
      .filter((a) => a.recommendation.status === 'OVERPRICED')
      .sort((a, b) => {
        const revDiff = preferUnreviewed(a, b);
        if (revDiff !== 0) return revDiff;
        return (
          Math.abs(b.recommendation.simulated30dProfitDeltaB) -
          Math.abs(a.recommendation.simulated30dProfitDeltaB)
        );
      });
    const low = analyses
      .filter((a) => a.recommendation.status === 'UNDERPRICED')
      .sort((a, b) => {
        const revDiff = preferUnreviewed(a, b);
        if (revDiff !== 0) return revDiff;
        return (
          b.recommendation.simulated30dProfitDeltaB - a.recommendation.simulated30dProfitDeltaB
        );
      });
    const good = analyses
      .filter(
        (a) =>
          a.recommendation.status === 'COMPETITIVE' ||
          a.recommendation.status === 'KEEP CURRENT PRICE'
      )
      .sort((a, b) => {
        const revDiff = preferUnreviewed(a, b);
        if (revDiff !== 0) return revDiff;
        return b.product.units_sold - a.product.units_sold;
      });

    const picks: ProductAnalysis[] = [];
    if (high[0]) picks.push(high[0]);
    if (low[0]) picks.push(low[0]);
    if (good[0]) picks.push(good[0]);

    const remaining = [...high.slice(1), ...low.slice(1), ...good.slice(1)];
    for (const item of remaining) {
      if (picks.length >= 3) break;
      if (!picks.some((p) => p.product.product_id === item.product.product_id)) {
        picks.push(item);
      }
    }
    return picks;
  }, [analyses, decidedProductIds]);

  const getShortOpportunityLine = (a: ProductAnalysis) => {
    if (a.recommendation.status === 'OVERPRICED') {
      return t(
        lang,
        'Your price is higher than similar products in the market.',
        'आपकी कीमत बाज़ार के समान उत्पादों से अधिक है।'
      );
    }
    if (a.recommendation.status === 'UNDERPRICED') {
      return t(
        lang,
        'Your price is lower than the market, and your profit margin is small.',
        'आपकी कीमत बाज़ार से कम है और आपका मुनाफ़ा मार्जिन छोटा है।'
      );
    }
    if (a.recommendation.subStatus === 'outdated' || a.recommendation.subStatus === 'no_data') {
      return t(
        lang,
        'There is not enough recent market data to suggest a change right now.',
        'अभी बदलाव का सुझाव देने के लिए पर्याप्त ताज़ा बाज़ार डेटा नहीं है।'
      );
    }
    return t(
      lang,
      'Your price is competitive. No change is needed.',
      'आपकी कीमत प्रतिस्पर्धी है। किसी बदलाव की आवश्यकता नहीं है।'
    );
  };

  if (analyses.length === 0) {
    return (
      <EmptyState
        title={t(lang, 'No products added yet', 'अभी कोई उत्पाद नहीं जोड़ा गया')}
        description={t(
          lang,
          'Upload your product list or explore the GreenLeaf Organics demo store to see clear pricing advice in minutes.',
          'कुछ ही मिनटों में स्पष्ट मूल्य सलाह देखने के लिए अपनी उत्पाद सूची अपलोड करें या GreenLeaf Organics डेमो स्टोर देखें।'
        )}
        actionLabel={t(lang, 'Upload My Business Data', 'अपना डेटा अपलोड करें')}
        onAction={() => onNavigate('upload')}
        secondaryLabel={t(lang, 'Explore Demo Store', 'डेमो स्टोर देखें')}
        onSecondary={onLoadDemo}
      />
    );
  }

  return (
    <div className="space-y-8">
      {/* Greeting Header */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-dark-forest leading-tight">
            {t(
              lang,
              'Good morning! Here is your business pricing update.',
              'सुप्रभात! यह रहा आपके व्यवसाय का मूल्य अपडेट।'
            )}
          </h1>
          <p className="text-sm text-dark-forest/65 mt-1.5">
            {t(
              lang,
              'See which prices to adjust and which ones are already working well.',
              'जानें किन कीमतों में बदलाव करना चाहिए और कौन सी कीमतें पहले से सही हैं।'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Upload className="w-3.5 h-3.5" />}
            onClick={() => onNavigate('upload')}
          >
            {t(lang, 'Upload Data', 'डेटा अपलोड')}
          </Button>
          <Button
            variant="olive"
            size="sm"
            leftIcon={<SlidersHorizontal className="w-3.5 h-3.5" />}
            onClick={() => onNavigate('simulator')}
          >
            {t(lang, 'Test a Price', 'कीमत आज़माएँ')}
          </Button>
        </div>
      </section>

      {/* 4 Simple Summary Cards */}
      <section
        aria-label="Business pricing summary"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <KPICard
          label={t(lang, 'Products Analysed', 'विश्लेषित उत्पाद')}
          value={formatIndianNumber(summary.totalProducts)}
          subtext={t(lang, 'View all your products', 'अपने सभी उत्पाद देखें')}
          accent="teal"
          onClick={() => onNavigate('products')}
        />
        <KPICard
          label={t(lang, 'Prices to Reduce', 'कम करने योग्य कीमतें')}
          value={formatIndianNumber(summary.overpricedCount)}
          subtext={t(lang, 'Higher than similar market items', 'बाज़ार के समान उत्पादों से महंगे')}
          accent="danger"
          onClick={() => onReviewProductAdvice('', 'high')}
        />
        <KPICard
          label={t(lang, 'Prices You Can Increase', 'बढ़ाने योग्य कीमतें')}
          value={formatIndianNumber(summary.underpricedCount)}
          subtext={t(lang, 'Room to earn better profit', 'अधिक मुनाफ़े की गुंजाइश')}
          accent="amber"
          onClick={() => onReviewProductAdvice('', 'low')}
        />
        <KPICard
          label={t(lang, 'Prices That Are Already Good', 'पहले से सही कीमतें')}
          value={formatIndianNumber(alreadyGoodCount)}
          subtext={t(lang, 'Competitive — keep as they are', 'प्रतिस्पर्धी — बदलाव ज़रूरी नहीं')}
          accent="emerald"
          onClick={() => onReviewProductAdvice('', 'good')}
        />
      </section>

      {/* Your Top Pricing Opportunities (Top 3 Only) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold text-dark-forest">
              {t(lang, 'Your Top Pricing Opportunities', 'आपके शीर्ष मूल्य अवसर')}
            </h2>
            <p className="text-sm text-dark-forest/60 mt-0.5">
              {t(
                lang,
                'Start with these three products — no charts or spreadsheets needed.',
                'इन तीन उत्पादों से शुरुआत करें — किसी जटिल चार्ट की ज़रूरत नहीं।'
              )}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {topOpportunities.map((a) => {
            const rec = a.recommendation;
            const isActionable =
              rec.status === 'OVERPRICED' || rec.status === 'UNDERPRICED';
            const targetTab: 'high' | 'low' | 'good' =
              rec.status === 'OVERPRICED'
                ? 'high'
                : rec.status === 'UNDERPRICED'
                ? 'low'
                : 'good';
            const openThisProduct = () =>
              onReviewProductAdvice(a.product.product_id, targetTab);

            return (
              <Card
                key={a.product.product_id}
                hoverable
                className="flex flex-col justify-between gap-5 cursor-pointer"
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={openThisProduct}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openThisProduct();
                    }
                  }}
                  className="space-y-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-teal rounded-xl"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ProductTile
                        name={a.product.product_name}
                        category={a.product.category}
                      />
                      <div className="min-w-0">
                        <h3 className="text-base font-extrabold text-dark-forest leading-snug">
                          {a.product.product_name}
                        </h3>
                        <p className="text-xs text-dark-forest/55 mt-0.5">
                          {a.product.category}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <StatusBadge status={rec.status} subStatus={rec.subStatus} />
                  </div>

                  <p className="text-sm text-dark-forest/80 leading-relaxed">
                    {getShortOpportunityLine(a)}
                  </p>

                  {/* Clean Price Comparison Box */}
                  <div className="p-4 rounded-2xl bg-cream flex items-center justify-between gap-4">
                    <div>
                      <span className="text-xs text-dark-forest/60 block">
                        {t(lang, 'Current Price', 'वर्तमान कीमत')}
                      </span>
                      <strong className="text-lg font-extrabold text-dark-forest tabular-nums">
                        {formatINR(rec.currentPrice)}
                      </strong>
                    </div>

                    {isActionable ? (
                      <div className="text-right">
                        <span className="text-xs text-dark-forest/60 block">
                          {t(lang, 'Suggested Price', 'सुझाई गई कीमत')}
                        </span>
                        <strong
                          className={`text-lg font-extrabold tabular-nums ${
                            rec.status === 'OVERPRICED'
                              ? 'text-deep-teal'
                              : 'text-emerald-brand'
                          }`}
                        >
                          {formatINR(rec.recommendedPrice)}
                        </strong>
                      </div>
                    ) : (
                      <div className="text-right">
                        <span className="text-xs text-dark-forest/60 block">
                          {t(lang, 'Profit Margin', 'मुनाफ़ा मार्जिन')}
                        </span>
                        <strong className="text-lg font-extrabold text-emerald-brand tabular-nums">
                          {a.grossMarginPct}%
                        </strong>
                      </div>
                    )}
                  </div>
                </div>

                {/* Clear Single Action */}
                <div>
                  {isActionable ? (
                    <Button
                      variant="primary"
                      size="md"
                      className="w-full"
                      rightIcon={<ArrowRight className="w-4 h-4" />}
                      onClick={(e) => {
                        e.stopPropagation();
                        openThisProduct();
                      }}
                    >
                      {t(lang, 'Review Price', 'कीमत की समीक्षा करें')}
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      size="md"
                      className="w-full"
                      onClick={(e) => {
                        e.stopPropagation();
                        onKeepProductPrice(a.product.product_id);
                      }}
                    >
                      {t(lang, 'Keep Price', 'वर्तमान कीमत रखें')}
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>

        {/* One Clear Main CTA */}
        <div className="pt-2 flex justify-center sm:justify-start">
          <Button
            variant="primary"
            size="lg"
            rightIcon={<ArrowRight className="w-4 h-4" />}
            onClick={() => onNavigate('advice')}
          >
            {t(lang, 'View All Recommendations', 'सभी मूल्य सुझाव देखें')}
          </Button>
        </div>
      </section>

      {/* Progressive Disclosure: Optional Business Health & Details */}
      <section className="pt-2">
        <button
          type="button"
          onClick={() => setShowMoreMetrics((v) => !v)}
          className="inline-flex items-center gap-2 text-xs font-bold text-deep-teal hover:underline cursor-pointer"
        >
          {showMoreMetrics ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
          <span>
            {showMoreMetrics
              ? t(lang, 'Hide detailed business health summary', 'विस्तृत सारांश छिपाएँ')
              : t(lang, 'Show overall Price Health Score & profit summary', 'समग्र प्राइस हेल्थ स्कोर व लाभ सारांश देखें')}
          </span>
        </button>

        {showMoreMetrics && (
          <Card className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-4 flex flex-col items-center">
              <ScoreRing
                score={summary.businessHealthScore}
                label={summary.businessHealthLabel}
                simulatedScore={summary.simulatedBusinessHealthScore}
                size={140}
              />
              <p className="text-[11px] text-dark-forest/55 mt-2 text-center">
                Price Pulse health score (0–100)
              </p>
            </div>
            <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="p-4 rounded-2xl bg-cream">
                <span className="text-xs text-dark-forest/60 block">Average Gross Margin</span>
                <strong className="text-xl font-extrabold text-deep-teal tabular-nums mt-0.5 block">
                  {summary.averageGrossMarginPct}%
                </strong>
                <span className="text-xs text-dark-forest/55">
                  Target margin: {settings.targetMarginPct}%
                </span>
              </div>
              <div className="p-4 rounded-2xl bg-cream">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-dark-forest/60">30-Day Profit Estimate</span>
                  <SimulatedBadge />
                </div>
                <strong className="text-xl font-extrabold text-emerald-brand tabular-nums mt-0.5 block">
                  {formatSignedINR(summary.simulatedProfitGainB)}
                </strong>
                <span className="text-xs text-dark-forest/55">
                  If all suggestions are accepted (uncertain)
                </span>
              </div>
              <div className="p-4 rounded-2xl bg-cream flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs text-dark-forest/60 block">Minimum Profit Safety</span>
                  <strong className="text-base font-extrabold text-emerald-brand tabular-nums">
                    {summary.guardrailCompliancePct}% safe
                  </strong>
                </div>
                <ShieldCheck className="w-5 h-5 text-emerald-brand" />
              </div>
              <div className="p-4 rounded-2xl bg-cream">
                <span className="text-xs text-dark-forest/60 block">Analysis Speed & Data</span>
                <strong className="text-base font-extrabold text-dark-forest tabular-nums">
                  {formatDurationSeconds(summary.timeToFirstInsightSeconds)} ·{' '}
                  {summary.dataQualityScorePct}% data coverage
                </strong>
              </div>
            </div>
          </Card>
        )}
      </section>
    </div>
  );
};
