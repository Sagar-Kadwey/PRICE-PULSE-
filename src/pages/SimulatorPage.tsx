import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Info, RotateCcw, ShieldCheck } from 'lucide-react';
import { ProductAnalysis, Settings } from '../types/pricing';
import { simulatePriceChange } from '../engine/pricingEngine';
import { formatINR, formatIndianNumber, formatPct, formatSignedINR, t } from '../utils/format';
import { Button, Card, EmptyState, ProductTile, Tabs } from '../components/ui/Primitives';
import { GuardrailWarningBadge, SimulatedBadge, StatusBadge } from '../components/ui/DataBadges';

interface SimulatorPageProps {
  analyses: ProductAnalysis[];
  settings: Settings;
  initialProductId?: string | null;
  onApplySimulatedPrice: (productId: string, newPrice: number) => void;
  onLoadDemo: () => void;
}

export const SimulatorPage: React.FC<SimulatorPageProps> = ({
  analyses,
  settings,
  initialProductId,
  onApplySimulatedPrice,
  onLoadDemo,
}) => {
  const lang = settings.language;
  const [selectedId, setSelectedId] = useState<string>(
    initialProductId || analyses[0]?.product.product_id || ''
  );
  const [scenarioMode, setScenarioMode] = useState<'B' | 'A'>('B');

  const active = useMemo(
    () => analyses.find((a) => a.product.product_id === selectedId) || analyses[0] || null,
    [analyses, selectedId]
  );

  const [proposedPrice, setProposedPrice] = useState<number>(
    active?.recommendation.recommendedPrice ?? active?.product.selling_price ?? 300
  );

  useEffect(() => {
    if (initialProductId && analyses.some((a) => a.product.product_id === initialProductId)) {
      setSelectedId(initialProductId);
    }
  }, [initialProductId, analyses]);

  useEffect(() => {
    if (active) {
      setProposedPrice(active.recommendation.recommendedPrice || active.product.selling_price);
    }
  }, [active?.product.product_id]);

  const simulation = useMemo(() => {
    if (!active) return null;
    return simulatePriceChange(active.product, proposedPrice, active.elasticity, settings);
  }, [active, proposedPrice, settings]);

  if (!active || !simulation) {
    return (
      <EmptyState
        title="No products to test yet"
        description="Upload your products or explore the GreenLeaf Organics demo store to try out different prices."
        actionLabel="Explore Demo Store"
        onAction={onLoadDemo}
      />
    );
  }

  const sliderMin = Math.max(10, Math.floor(active.product.cost_price * 0.8));
  const sliderMax = Math.ceil(
    Math.max(active.product.selling_price, active.marketPackPrice ?? active.product.selling_price) *
      1.45
  );
  const redZonePct = Math.max(
    0,
    Math.min(
      100,
      ((simulation.minAllowedPrice - sliderMin) / Math.max(1, sliderMax - sliderMin)) * 100
    )
  );

  const activeScenario = scenarioMode === 'B' ? simulation.scenarioB : simulation.scenarioA;
  const profitDiffPerUnit = Number(
    (activeScenario.profitPerUnit - simulation.current.profitPerUnit).toFixed(0)
  );

  // Friendly plain-English explanation box
  const buildPlainExplanation = () => {
    if (proposedPrice === simulation.current.price) {
      return t(
        lang,
        'Move the slider or type a new price above to see how it affects your profit per item and monthly earnings.',
        'स्लाइडर खिसकाएँ या नई कीमत लिखें ताकि आप प्रति पैक मुनाफ़े और मासिक कमाई पर असर देख सकें।'
      );
    }
    if (simulation.breaksGuardrail) {
      return t(
        lang,
        `At ${formatINR(proposedPrice)}, your profit margin drops below your ${settings.minimumMarginPct}% safety limit. We recommend staying at or above ${formatINR(simulation.minAllowedPrice, 2)}.`,
        `${formatINR(proposedPrice)} पर आपका मुनाफ़ा मार्जिन आपकी ${settings.minimumMarginPct}% सुरक्षा सीमा से नीचे चला जाता है। कृपया ${formatINR(simulation.minAllowedPrice, 2)} या उससे ऊपर रखें।`
      );
    }
    if (proposedPrice < simulation.current.price) {
      return t(
        lang,
        `Your profit per item will decrease by ${formatINR(Math.abs(profitDiffPerUnit))}, but a lower price may improve competitiveness and help win back customers. The actual effect on sales is uncertain.`,
        `प्रति पैक आपका मुनाफ़ा ${formatINR(Math.abs(profitDiffPerUnit))} कम होगा, लेकिन कम कीमत आपकी प्रतिस्पर्धा बढ़ा सकती है। बिक्री पर वास्तविक असर अनिश्चित है।`
      );
    }
    return t(
      lang,
      `Your profit per item will increase by ${formatINR(Math.abs(profitDiffPerUnit))}, improving your margin from ${simulation.current.marginPct}% to ${activeScenario.marginPct}%. However, a higher price can slow down sales — the actual effect on sales is uncertain.`,
      `प्रति पैक आपका मुनाफ़ा ${formatINR(Math.abs(profitDiffPerUnit))} बढ़ेगा और मार्जिन ${simulation.current.marginPct}% से ${activeScenario.marginPct}% होगा। हालांकि, बढ़ी कीमत से बिक्री धीमी हो सकती है — वास्तविक असर अनिश्चित है।`
    );
  };

  const chartData = [
    {
      name: 'Monthly Gross Profit (₹)',
      'Current Sales (Actual)': Math.round(simulation.current.grossProfit),
      'If Sales Stay Same (Simulated)': Math.round(simulation.scenarioA.grossProfit),
      'If Demand Adjusts (Simulated)': Math.round(simulation.scenarioB.grossProfit),
    },
    {
      name: 'Monthly Revenue (₹)',
      'Current Sales (Actual)': Math.round(simulation.current.revenue),
      'If Sales Stay Same (Simulated)': Math.round(simulation.scenarioA.revenue),
      'If Demand Adjusts (Simulated)': Math.round(simulation.scenarioB.revenue),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Main Interactive Control Card */}
      <Card className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-dark-forest">
                {t(lang, 'What if I change my price?', 'अगर मैं कीमत बदलूँ तो क्या होगा?')}
              </h1>
              <SimulatedBadge label={t(lang, 'Simulated Estimate', 'सिम्युलेटेड अनुमान')} />
            </div>
            <p className="text-xs sm:text-sm text-dark-forest/65 mt-1">
              {t(
                lang,
                'Pick any product and slide the price to preview your profit before making a real change.',
                'कोई भी उत्पाद चुनें और असली बदलाव करने से पहले अपने मुनाफ़े पर असर देखें।'
              )}
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={() => setProposedPrice(active.product.selling_price)}
          >
            {t(lang, 'Reset', 'रीसेट')}
          </Button>
        </div>

        {/* Product Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <ProductTile name={active.product.product_name} category={active.product.category} />
            <div className="flex-1 min-w-0">
              <label className="text-xs font-bold text-dark-forest/60 block mb-1">
                Choose a product
              </label>
              <select
                value={active.product.product_id}
                onChange={(e) => setSelectedId(e.target.value)}
                className="w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2.5 text-sm font-bold text-dark-forest focus:outline-none focus:ring-2 focus:ring-deep-teal"
              >
                {analyses.map((a) => (
                  <option key={a.product.product_id} value={a.product.product_id}>
                    {a.product.product_name} — Currently {formatINR(a.product.selling_price)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <StatusBadge
            status={active.recommendation.status}
            subStatus={active.recommendation.subStatus}
          />
        </div>

        {/* Slider & Number Input */}
        <div className="p-5 rounded-2xl bg-cream space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-sm font-extrabold text-dark-forest">New Price to Test (₹)</span>
              <p className="text-xs text-dark-forest/60">
                Red zone marks prices below your minimum safe price ({formatINR(simulation.minAllowedPrice, 2)}).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                step="1"
                min={1}
                value={proposedPrice}
                onChange={(e) => setProposedPrice(Math.max(1, Number(e.target.value)))}
                aria-label="New price input"
                className={`w-28 rounded-full px-4 py-2 text-base font-extrabold text-right tabular-nums border bg-white focus:outline-none focus:ring-2 ${
                  simulation.breaksGuardrail
                    ? 'border-danger text-danger focus:ring-danger'
                    : 'border-deep-teal/20 text-deep-teal focus:ring-deep-teal'
                }`}
              />
              {active.recommendation.recommendedPrice !== active.product.selling_price && (
                <Button
                  variant="olive"
                  size="sm"
                  onClick={() => setProposedPrice(active.recommendation.recommendedPrice)}
                >
                  Try Suggested ({formatINR(active.recommendation.recommendedPrice)})
                </Button>
              )}
            </div>
          </div>

          <div className="relative pt-2 pb-1">
            <div className="relative h-3 rounded-full bg-light-grey overflow-hidden pointer-events-none">
              <div
                className="absolute left-0 top-0 bottom-0 bg-danger/40"
                style={{ width: `${redZonePct}%` }}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-danger"
                style={{ left: `${redZonePct}%` }}
              />
            </div>
            <input
              type="range"
              min={sliderMin}
              max={sliderMax}
              step={1}
              value={Math.min(sliderMax, Math.max(sliderMin, proposedPrice))}
              onChange={(e) => setProposedPrice(Number(e.target.value))}
              aria-label="New price slider"
              className="pp-slider w-full absolute left-0 top-1.5 h-5"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-dark-forest/60 mt-2 tabular-nums">
              <span>{formatINR(sliderMin)}</span>
              <span className="text-danger font-bold">
                Minimum Safe: {formatINR(simulation.minAllowedPrice, 2)}
              </span>
              {active.marketPackPrice && (
                <span className="text-deep-teal font-bold">
                  Market Average: {formatINR(active.marketPackPrice)}
                </span>
              )}
              <span>{formatINR(sliderMax)}</span>
            </div>
          </div>

          {/* Plain-English Explanation Box */}
          <div
            className={`p-4 rounded-2xl flex items-start gap-3 text-sm leading-relaxed ${
              simulation.breaksGuardrail
                ? 'bg-danger/12 text-danger font-semibold'
                : 'bg-white text-dark-forest'
            }`}
          >
            {simulation.breaksGuardrail ? (
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            ) : (
              <Info className="w-5 h-5 text-deep-teal shrink-0 mt-0.5" />
            )}
            <p>{buildPlainExplanation()}</p>
          </div>
        </div>

        {/* Simple Scenario Switch + Apply Action */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs
            items={[
              { id: 'B', label: 'If customer demand adjusts (Simulated)' },
              { id: 'A', label: 'If monthly sales stay the same' },
            ]}
            activeId={scenarioMode}
            onChange={(id) => setScenarioMode(id as 'A' | 'B')}
          />

          <Button
            variant="primary"
            disabled={simulation.breaksGuardrail || proposedPrice === active.product.selling_price}
            leftIcon={<ShieldCheck className="w-4 h-4" />}
            onClick={() => onApplySimulatedPrice(active.product.product_id, proposedPrice)}
          >
            Update Price to {formatINR(proposedPrice)}
          </Button>
        </div>
      </Card>

      {/* Instant Side-by-Side Comparison: Current vs New */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-dark-forest">Current Price</h2>
            <span className="text-xs font-semibold text-dark-forest/55">Based on actual sales</span>
          </div>
          <div className="grid grid-cols-2 gap-3.5 text-sm">
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">Current Price</span>
              <strong className="text-lg font-extrabold text-dark-forest tabular-nums">
                {formatINR(simulation.current.price)}
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">Profit Per Unit</span>
              <strong className="text-lg font-extrabold text-dark-forest tabular-nums">
                {formatINR(simulation.current.profitPerUnit, 2)}
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">Gross Margin</span>
              <strong className="text-lg font-extrabold text-deep-teal tabular-nums">
                {formatPct(simulation.current.marginPct)}
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">Monthly Packs Sold</span>
              <strong className="text-lg font-extrabold text-dark-forest tabular-nums">
                {formatIndianNumber(simulation.current.units)}
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">Current Monthly Revenue</span>
              <strong className="text-base font-extrabold text-dark-forest tabular-nums">
                {formatINR(simulation.current.revenue)}
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">Current Monthly Profit</span>
              <strong className="text-base font-extrabold text-dark-forest tabular-nums">
                {formatINR(simulation.current.grossProfit)}
              </strong>
            </div>
          </div>
        </Card>

        <Card className="space-y-4 ring-1 ring-deep-teal/15">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-deep-teal">New Price Preview</h2>
            <div className="flex items-center gap-1.5">
              {simulation.breaksGuardrail && <GuardrailWarningBadge text="Below Safe Floor" />}
              <SimulatedBadge label="Simulated" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3.5 text-sm">
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">New Price</span>
              <strong className="text-lg font-extrabold text-deep-teal tabular-nums">
                {formatINR(activeScenario.price)}
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">New Profit Per Unit</span>
              <strong
                className={`text-lg font-extrabold tabular-nums ${
                  activeScenario.profitPerUnit < 0 ? 'text-danger' : 'text-dark-forest'
                }`}
              >
                {formatINR(activeScenario.profitPerUnit, 2)}
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">New Gross Margin</span>
              <strong
                className={`text-lg font-extrabold tabular-nums ${
                  simulation.breaksGuardrail ? 'text-danger' : 'text-emerald-brand'
                }`}
              >
                {formatPct(activeScenario.marginPct)}
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">Estimated Monthly Packs</span>
              <strong className="text-lg font-extrabold text-dark-forest tabular-nums">
                {formatIndianNumber(Math.round(activeScenario.units))}
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">Estimated Monthly Revenue</span>
              <strong className="text-base font-extrabold text-dark-forest tabular-nums">
                {formatINR(activeScenario.revenue)}
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">Estimated Monthly Profit</span>
              <strong
                className={`text-base font-extrabold tabular-nums ${
                  activeScenario.grossProfitDelta >= 0 ? 'text-emerald-brand' : 'text-danger'
                }`}
              >
                {formatINR(activeScenario.grossProfit)}{' '}
                <span className="text-xs block">
                  ({formatSignedINR(activeScenario.grossProfitDelta)} Simulated)
                </span>
              </strong>
            </div>
          </div>
          <p className="text-[11px] text-dark-forest/60">
            Assumption:{' '}
            {scenarioMode === 'A'
              ? 'Assumes you sell the exact same number of packs each month.'
              : active.elasticity.isMeasured
              ? 'Estimated from how your own past sales responded to price changes. Real results may vary.'
              : 'Uses an illustrative demand assumption (not measured from past price changes). Real results may vary.'}
          </p>
        </Card>
      </div>

      {/* Clean Visual Bar Comparison */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-bold text-dark-forest">
              Monthly Profit & Revenue Comparison
            </h3>
            <p className="text-xs text-dark-forest/60">
              Compares your actual current sales against both simulated estimates.
            </p>
          </div>
          <SimulatedBadge label="Simulated" />
        </div>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EFF2EE" />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#102D2A' }} />
              <YAxis tick={{ fontSize: 11, fill: '#102D2A' }} />
              <Tooltip
                formatter={(val, name) => [formatINR(Number(val ?? 0)), String(name ?? '')]}
                contentStyle={{
                  borderRadius: 14,
                  border: 'none',
                  boxShadow: '0 8px 24px rgba(7,59,58,0.12)',
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Current Sales (Actual)" fill="#073B3A" radius={[8, 8, 0, 0]} />
              <Bar dataKey="If Sales Stay Same (Simulated)" fill="#91A83D" radius={[8, 8, 0, 0]} />
              <Bar dataKey="If Demand Adjusts (Simulated)" fill="#16865A" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
};
