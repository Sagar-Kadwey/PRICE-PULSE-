import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Database,
  Lightbulb,
  Package,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  DashboardSummary,
  EventReminder,
  ProductAnalysis,
  Settings,
} from '../types/pricing';
import {
  formatDurationSeconds,
  formatINR,
  formatIndianNumber,
  formatPct,
  formatSignedINR,
  t,
} from '../utils/format';
import { getActiveEventReminders } from '../engine/pricingEngine';
import { Button, Card, EmptyState, KPICard, SkeletonBlock } from '../components/ui/Primitives';
import { ConfidenceBadge, SimulatedBadge, StatusBadge } from '../components/ui/DataBadges';
import { ScoreRing } from '../components/ui/VisualMeters';
import { PageId } from '../components/layout/AppShell';

interface OverviewPageProps {
  analyses: ProductAnalysis[];
  summary: DashboardSummary;
  settings: Settings;
  eventReminders: EventReminder[];
  isLoading: boolean;
  onNavigate: (page: PageId) => void;
  onQuickAccept: (productId: string) => void;
  onLoadDemo: () => void;
  onOpenImport: () => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  analyses,
  summary,
  settings,
  eventReminders,
  isLoading,
  onNavigate,
  onQuickAccept,
  onLoadDemo,
  onOpenImport,
}) => {
  const lang = settings.language;

  // Chart 1: Donut pricing health split
  const donutData = useMemo(
    () => [
      { name: 'Competitive', value: summary.competitiveCount, color: '#16865A' },
      { name: 'Overpriced', value: summary.overpricedCount, color: '#DC6262' },
      { name: 'Underpriced', value: summary.underpricedCount, color: '#E9A23B' },
      { name: 'Keep Current', value: summary.keepCount, color: '#91A83D' },
    ].filter((d) => d.value > 0),
    [summary]
  );

  // Chart 2: Bar chart - Your price vs Market median (top 6 actionable/notable SKUs)
  const priceComparisonData = useMemo(() => {
    return analyses
      .filter((a) => a.marketPackPrice !== null)
      .sort((a, b) => Math.abs(b.priceGapPct ?? 0) - Math.abs(a.priceGapPct ?? 0))
      .slice(0, 6)
      .map((a) => ({
        name:
          a.product.product_name.length > 16
            ? `${a.product.product_name.slice(0, 15)}…`
            : a.product.product_name,
        fullName: a.product.product_name,
        yourPrice: a.product.selling_price,
        marketMedian: Math.round(a.marketPackPrice ?? 0),
      }));
  }, [analyses]);

  // Chart 3: Line chart - Aggregate 3-month sales trend across loaded products
  const salesTrendData = useMemo(() => {
    const byMonth = new Map<string, { month: string; units: number; revenue: number }>();
    for (const a of analyses) {
      for (const m of a.monthlyUnits) {
        const cur = byMonth.get(m.month) || { month: m.month, units: 0, revenue: 0 };
        cur.units += m.units;
        cur.revenue += m.revenue;
        byMonth.set(m.month, cur);
      }
    }
    return Array.from(byMonth.values()).sort((x, y) => x.month.localeCompare(y.month));
  }, [analyses]);

  const dueReminders = useMemo(
    () => getActiveEventReminders(eventReminders, analyses, settings.analysisDate).filter((r) => r.isDue),
    [eventReminders, analyses, settings.analysisDate]
  );

  if (isLoading) {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonBlock key={i} className="h-28" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <SkeletonBlock className="h-72" />
          <SkeletonBlock className="h-72 lg:col-span-2" />
        </div>
      </div>
    );
  }

  if (analyses.length === 0) {
    return (
      <EmptyState
        title={t(lang, 'Welcome to Price Pulse', 'Price Pulse में आपका स्वागत है')}
        description={t(
          lang,
          'Load the GreenLeaf Organics 40-product demo dataset or upload your own products CSV to compute margins, match competitors, and get guardrail-safe recommendations.',
          'मार्जिन गणना, प्रतिस्पर्धी मिलान और सुरक्षित मूल्य सुझाव देखने के लिए GreenLeaf Organics डेमो डेटा लोड करें या अपनी CSV अपलोड करें।'
        )}
        actionLabel={t(lang, 'Load GreenLeaf Demo Data', 'GreenLeaf डेमो डेटा लोड करें')}
        onAction={onLoadDemo}
        secondaryLabel={t(lang, 'Import CSV', 'CSV इम्पोर्ट करें')}
        onSecondary={onOpenImport}
      />
    );
  }

  const insights = lang === 'hi' ? summary.dailyInsightsHi : summary.dailyInsightsEn;

  return (
    <div className="space-y-6">
      {/* Row 1: 6 KPI Cards */}
      <section aria-label="Key pricing indicators" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <KPICard
          label={t(lang, 'Products Analysed', 'विश्लेषित उत्पाद')}
          value={formatIndianNumber(summary.totalProducts)}
          subtext={t(lang, 'Active catalogue', 'सक्रिय सूची')}
          accent="teal"
          onClick={() => onNavigate('products')}
        />
        <KPICard
          label={t(lang, 'Overpriced', 'अधिक कीमत')}
          value={formatIndianNumber(summary.overpricedCount)}
          subtext={t(lang, 'Above band & falling', 'सीमा से ऊपर, गिरती बिक्री')}
          accent="danger"
          onClick={() => onNavigate('recommendations')}
        />
        <KPICard
          label={t(lang, 'Underpriced', 'कम कीमत')}
          value={formatIndianNumber(summary.underpricedCount)}
          subtext={t(lang, 'Room to lift margin', 'मार्जिन बढ़ाने का अवसर')}
          accent="amber"
          onClick={() => onNavigate('recommendations')}
        />
        <KPICard
          label={t(lang, 'Competitive', 'प्रतिस्पर्धी')}
          value={formatIndianNumber(summary.competitiveCount)}
          subtext={t(lang, `Within ±${settings.marketBandPct}% band`, `±${settings.marketBandPct}% सीमा के भीतर`)}
          accent="emerald"
          onClick={() => onNavigate('market')}
        />
        <KPICard
          label={t(lang, 'Average Gross Margin', 'औसत ग्रॉस मार्जिन')}
          value={formatPct(summary.averageGrossMarginPct)}
          subtext={t(lang, `Target: ${settings.targetMarginPct}%`, `लक्ष्य: ${settings.targetMarginPct}%`)}
          accent="teal"
        />
        <KPICard
          label={t(lang, '30-Day Profit Gain', '30-दिन लाभ प्रभाव')}
          value={formatSignedINR(summary.simulatedProfitGainB)}
          subtext={t(lang, 'Scenario B modelled', 'परिदृश्य B मॉडल')}
          accent="emerald"
          badge={<SimulatedBadge label={t(lang, 'Simulated', 'सिम्युलेटेड')} />}
          onClick={() => onNavigate('simulator')}
        />
      </section>

      {/* Row 2: Price Health Score + Pricing Health Split + Bar Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Price Health Score Gauge (N1) */}
        <Card className="lg:col-span-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-dark-forest">
                {t(lang, 'Price Health Score', 'प्राइस हेल्थ स्कोर')}
              </h2>
              <SimulatedBadge label={t(lang, '0–100 Index', '0–100 सूचकांक')} />
            </div>
            <p className="text-xs text-dark-forest/60 mt-1">
              {t(
                lang,
                'Gross-profit weighted across all products. Price Pulse own scoring design.',
                'सभी उत्पादों का ग्रॉस-प्रॉफिट भारित स्कोर। यह Price Pulse की अपनी स्कोरिंग प्रणाली है।'
              )}
            </p>
          </div>
          <div className="my-5">
            <ScoreRing
              score={summary.businessHealthScore}
              label={summary.businessHealthLabel}
              simulatedScore={summary.simulatedBusinessHealthScore}
            />
          </div>
          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-light-grey text-center text-[11px]">
            <div>
              <span className="font-bold text-emerald-brand block">80–100</span>
              <span className="text-dark-forest/60">Healthy</span>
            </div>
            <div>
              <span className="font-bold text-amber-brand block">60–79</span>
              <span className="text-dark-forest/60">Attention</span>
            </div>
            <div>
              <span className="font-bold text-danger block">&lt; 60</span>
              <span className="text-dark-forest/60">Act now</span>
            </div>
          </div>
        </Card>

        {/* Donut: Pricing Health Split */}
        <Card className="lg:col-span-4 flex flex-col">
          <h2 className="text-base font-bold text-dark-forest">
            {t(lang, 'Pricing Position Split', 'मूल्य स्थिति विभाजन')}
          </h2>
          <p className="text-xs text-dark-forest/60 mt-1">
            {t(lang, 'Distribution of engine classifications', 'इंजन वर्गीकरण का वितरण')}
          </p>
          <div className="h-56 w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {donutData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [`${Number(value ?? 0)} products`, 'Count']}
                  contentStyle={{ borderRadius: 14, border: 'none', boxShadow: '0 8px 24px rgba(7,59,58,0.12)' }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Bar Chart: Your Price vs Market Median */}
        <Card className="lg:col-span-4 flex flex-col">
          <h2 className="text-base font-bold text-dark-forest">
            {t(lang, 'Your Price vs Market Median', 'आपकी कीमत बनाम बाज़ार माध्यिका')}
          </h2>
          <p className="text-xs text-dark-forest/60 mt-1">
            {t(lang, 'Top 6 widest price gaps (pack-equivalent ₹)', 'शीर्ष 6 सबसे बड़े मूल्य अंतर (पैक-समतुल्य ₹)')}
          </p>
          <div className="h-56 w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priceComparisonData} margin={{ top: 8, right: 8, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFF2EE" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#102D2A' }} interval={0} angle={-15} textAnchor="end" height={42} />
                <YAxis tick={{ fontSize: 11, fill: '#102D2A' }} />
                <Tooltip
                  formatter={(val, name) => [formatINR(Number(val ?? 0)), String(name ?? '')]}
                  contentStyle={{ borderRadius: 14, border: 'none', boxShadow: '0 8px 24px rgba(7,59,58,0.12)' }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="yourPrice" name="Your Price" fill="#073B3A" radius={[6, 6, 0, 0]} />
                <Bar dataKey="marketMedian" name="Market Median" fill="#91A83D" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </section>

      {/* Row 3: Monday Action Plan (N2) + Sales Trend Line Chart & Daily Insights */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Monday Action Plan */}
        <Card className="lg:col-span-7 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-dark-forest">
                {t(lang, 'Monday Action Plan', 'सोमवार कार्य योजना')}
              </h2>
              <p className="text-xs text-dark-forest/60 mt-0.5">
                {t(
                  lang,
                  'Top 5 actions ranked by simulated 30-day gross profit impact (Scenario B)',
                  'सिम्युलेटेड 30-दिन के ग्रॉस प्रॉफिट प्रभाव (परिदृश्य B) के अनुसार शीर्ष 5 कदम'
                )}
              </p>
            </div>
            <SimulatedBadge label={t(lang, 'Effects Simulated', 'प्रभाव सिम्युलेटेड')} />
          </div>

          <div className="space-y-3">
            {summary.mondayActions.map((act, idx) => (
              <div
                key={act.id}
                className="p-4 rounded-2xl bg-cream/85 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-deep-teal text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                      {idx + 1}
                    </span>
                    <h3 className="text-sm font-bold text-dark-forest leading-snug">
                      {lang === 'hi' ? act.titleHi : act.titleEn}
                    </h3>
                  </div>
                  <p className="text-xs text-dark-forest/65 leading-relaxed line-clamp-2">
                    {lang === 'hi' ? act.reasonHi : act.reasonEn}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {act.status && <StatusBadge status={act.status} />}
                    {act.confidence && <ConfidenceBadge level={act.confidence} />}
                    {act.simulated30dGain !== undefined && (
                      <span className="text-xs font-bold text-emerald-brand tabular-nums">
                        {formatSignedINR(act.simulated30dGain)}/30d ({t(lang, 'Simulated', 'सिम्युलेटेड')})
                      </span>
                    )}
                  </div>
                </div>
                <div className="shrink-0">
                  {act.type === 'price_change' && act.product_id ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onQuickAccept(act.product_id!)}
                    >
                      {t(lang, 'Review & Accept', 'समीक्षा व स्वीकार')}
                    </Button>
                  ) : (
                    <Button
                      variant="olive"
                      size="sm"
                      rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                      onClick={() => onNavigate(act.actionTargetTab as PageId)}
                    >
                      {t(lang, 'Open Market Intel', 'बाज़ार डेटा खोलें')}
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Right Column: Sales Trend Line Chart + Daily Insights */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <Card>
            <h2 className="text-base font-bold text-dark-forest">
              {t(lang, 'Portfolio Sales Trend', 'पोर्टफोलियो बिक्री रुझान')}
            </h2>
            <p className="text-xs text-dark-forest/60 mt-0.5">
              {t(lang, 'Actual historical monthly units sold across loaded catalog', 'लोड किए गए उत्पादों की वास्तविक मासिक बिक्री इकाइयाँ')}
            </p>
            <div className="h-44 w-full mt-3">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={salesTrendData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFF2EE" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#102D2A' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#102D2A' }} />
                  <Tooltip
                    formatter={(v) => [formatIndianNumber(Number(v ?? 0)), 'Units Sold']}
                    contentStyle={{ borderRadius: 14, border: 'none', boxShadow: '0 8px 24px rgba(7,59,58,0.12)' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="units"
                    name="Actual Units"
                    stroke="#073B3A"
                    strokeWidth={3}
                    dot={{ r: 4, fill: '#91A83D', stroke: '#073B3A', strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Daily Pricing Insights */}
          <Card className="flex-1">
            <div className="flex items-center gap-2 mb-3">
              <Lightbulb className="w-4 h-4 text-olive" />
              <h2 className="text-base font-bold text-dark-forest">
                {t(lang, 'Daily Pricing Insights', 'दैनिक मूल्य अंतर्दृष्टि')}
              </h2>
            </div>
            <div className="space-y-2.5">
              {insights.map((ins) => {
                const icon =
                  ins.tone === 'danger' ? (
                    <TrendingDown className="w-4 h-4 text-danger shrink-0 mt-0.5" />
                  ) : ins.tone === 'amber' ? (
                    <TrendingUp className="w-4 h-4 text-amber-brand shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-brand shrink-0 mt-0.5" />
                  );
                return (
                  <div key={ins.id} className="p-3 rounded-2xl bg-cream/85 flex items-start gap-2.5">
                    {icon}
                    <div>
                      <p className="text-xs font-bold text-dark-forest">{ins.title}</p>
                      <p className="text-xs text-dark-forest/65 mt-0.5 leading-snug">{ins.detail}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </section>

      {/* Row 4: Small Trust & Speed Metric Cards + Event Reminders */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-dark-forest/60">
              {t(lang, 'Guardrail Compliance', 'गार्डरेल अनुपालन')}
            </p>
            <p className="text-2xl font-extrabold text-emerald-brand tabular-nums mt-1">
              {summary.guardrailCompliancePct}%
            </p>
            <p className="text-xs text-dark-forest/60 mt-0.5">
              {summary.failingGuardrailProducts.length === 0
                ? t(lang, `All ${summary.totalProducts} recommendations safe`, `सभी ${summary.totalProducts} सुझाव सुरक्षित`)
                : `${summary.failingGuardrailProducts.length} failing`}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-brand/12 text-emerald-brand flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </Card>

        <Card className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-dark-forest/60">
              {t(lang, 'Time to First Insight', 'प्रथम अंतर्दृष्टि समय')}
            </p>
            <p className="text-2xl font-extrabold text-deep-teal tabular-nums mt-1">
              {formatDurationSeconds(summary.timeToFirstInsightSeconds)}
            </p>
            <p className="text-xs text-dark-forest/60 mt-0.5">
              {t(lang, 'Measured from import finish', 'इम्पोर्ट समाप्ति से मापा गया')}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-deep-teal/10 text-deep-teal flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </Card>

        <Card className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-dark-forest/60">
              {t(lang, 'Data Quality Score', 'डेटा गुणवत्ता स्कोर')}
            </p>
            <p className="text-2xl font-extrabold text-dark-forest tabular-nums mt-1">
              {summary.dataQualityScorePct}%
            </p>
            <p className="text-xs text-dark-forest/60 mt-0.5">
              {summary.productsWithGoodData} of {summary.totalProducts}{' '}
              {t(lang, 'with 2+ fresh matches', 'में 2+ ताज़ा मिलान')}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-olive/20 text-deep-teal flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </div>
        </Card>
      </section>

      {/* Active Event Review Reminders (N10) & Smart Bundles (N9) Preview */}
      {(dueReminders.length > 0 || summary.bundles.length > 0) && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {dueReminders.length > 0 && (
            <Card>
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-amber-brand" />
                  <h2 className="text-base font-bold text-dark-forest">
                    {t(lang, 'Upcoming Event Review Reminder', 'आगामी उत्सव समीक्षा रिमाइंडर')}
                  </h2>
                </div>
                <span className="text-[11px] font-semibold text-dark-forest/55">
                  Reminder only · No demand forecast
                </span>
              </div>
              {dueReminders.slice(0, 2).map((item) => (
                <div key={item.event.id} className="p-3.5 rounded-2xl bg-cream/90 mb-2 last:mb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-dark-forest">{item.event.name}</span>
                    <span className="text-xs font-bold text-deep-teal tabular-nums">
                      In {item.daysUntil}d ({item.event.date})
                    </span>
                  </div>
                  <p className="text-xs text-dark-forest/65 mt-1">
                    Top-selling products to review before this event:{' '}
                    {item.topProducts.slice(0, 3).map((p) => p.product.product_name).join(', ')}.
                  </p>
                </div>
              ))}
            </Card>
          )}

          {summary.bundles.length > 0 && (
            <Card>
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-emerald-brand" />
                  <h2 className="text-base font-bold text-dark-forest">
                    {t(lang, 'Smart Bundle Ideas (Overstock + Fast Seller)', 'स्मार्ट बंडल सुझाव')}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('recommendations')}
                  className="text-xs font-bold text-deep-teal hover:underline cursor-pointer"
                >
                  {t(lang, 'See all', 'सभी देखें')}
                </button>
              </div>
              <p className="text-[11px] text-dark-forest/55 mb-2.5">
                Suggestion from your own inventory & guardrail data.
              </p>
              <div className="space-y-2">
                {summary.bundles.slice(0, 2).map((b) => (
                  <div
                    key={b.id}
                    className="p-3.5 rounded-2xl bg-cream/90 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-dark-forest truncate">
                        {b.slowProduct.product_name} + {b.fastProduct.product_name}
                      </p>
                      <p className="text-[11px] text-dark-forest/65 mt-0.5">
                        {b.slowCoverDays}d stock cover · {b.appliedDiscountPct}% safe discount · Bundle margin{' '}
                        <strong className="text-emerald-brand">{b.bundleMarginPct}%</strong>
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-extrabold text-deep-teal tabular-nums">
                        {formatINR(b.bundlePrice)}
                      </div>
                      <div className="text-[11px] text-dark-forest/50 line-through tabular-nums">
                        {formatINR(b.sumCurrentPrice)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </section>
      )}

      {summary.failingGuardrailProducts.length > 0 && (
        <Card className="bg-danger/8 border border-danger/20 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-danger shrink-0" />
          <p className="text-xs font-semibold text-dark-forest">
            Guardrail alert: {summary.failingGuardrailProducts.join(', ')} require immediate review.
          </p>
        </Card>
      )}
    </div>
  );
};
