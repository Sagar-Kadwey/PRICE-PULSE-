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
import { AlertTriangle, RotateCcw, ShieldCheck } from 'lucide-react';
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
        title="No products to simulate"
        description="Load the GreenLeaf demo dataset or import your catalog to run What-If price simulations."
        actionLabel="Load GreenLeaf Demo Data"
        onAction={onLoadDemo}
      />
    );
  }

  const sliderMin = Math.max(10, Math.floor(active.product.cost_price * 0.8));
  const sliderMax = Math.ceil(
    Math.max(active.product.selling_price, active.marketPackPrice ?? active.product.selling_price) * 1.45
  );
  const redZonePct = Math.max(
    0,
    Math.min(100, ((simulation.minAllowedPrice - sliderMin) / Math.max(1, sliderMax - sliderMin)) * 100)
  );

  const activeScenario = scenarioMode === 'B' ? simulation.scenarioB : simulation.scenarioA;

  const chartData = [
    {
      name: '30d Gross Profit (₹)',
      'Actual historical sales': Math.round(simulation.current.grossProfit),
      'Projected (Scenario A)': Math.round(simulation.scenarioA.grossProfit),
      'Simulated demand (Scenario B)': Math.round(simulation.scenarioB.grossProfit),
    },
    {
      name: '30d Revenue (₹)',
      'Actual historical sales': Math.round(simulation.current.revenue),
      'Projected (Scenario A)': Math.round(simulation.scenarioA.revenue),
      'Simulated demand (Scenario B)': Math.round(simulation.scenarioB.revenue),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Control Card */}
      <Card className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-extrabold text-dark-forest">
                {t(lang, 'What-If Price Simulator', 'व्हाट-इफ प्राइस सिम्युलेटर')}
              </h2>
              <SimulatedBadge label={t(lang, 'Simulated Projections Only', 'केवल सिम्युलेटेड अनुमान')} />
            </div>
            <p className="text-xs text-dark-forest/60 mt-1">
              Test any selling price and compare Scenario A (units unchanged) against Scenario B (constant-elasticity demand model). Never called &quot;achieved&quot;.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={() => setProposedPrice(active.product.selling_price)}
          >
            {t(lang, 'Reset to Current', 'वर्तमान पर रीसेट')}
          </Button>
        </div>

        {/* Product Selector + Elasticity Tag */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-6 flex items-center gap-3">
            <ProductTile name={active.product.product_name} category={active.product.category} />
            <div className="flex-1 min-w-0">
              <label className="text-[11px] font-bold text-dark-forest/60 block mb-1">
                Select Product
              </label>
              <select
                value={active.product.product_id}
                onChange={(e) => setSelectedId(e.target.value)}
                className="w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2.5 text-sm font-bold text-dark-forest focus:outline-none focus:ring-2 focus:ring-deep-teal"
              >
                {analyses.map((a) => (
                  <option key={a.product.product_id} value={a.product.product_id}>
                    {a.product.product_name} ({formatINR(a.product.selling_price)} · {a.recommendation.status})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-wrap items-center justify-between lg:justify-end gap-3">
            <StatusBadge
              status={active.recommendation.status}
              subStatus={active.recommendation.subStatus}
            />
            <div className="px-3.5 py-2 rounded-2xl bg-cream text-xs">
              <span className="text-dark-forest/60">Elasticity (E): </span>
              <strong className="font-mono text-deep-teal tabular-nums">
                {active.elasticity.value}
              </strong>{' '}
              <span className="text-[11px] font-semibold text-dark-forest/70 block sm:inline">
                ({lang === 'hi' ? active.elasticity.labelHi : active.elasticity.label})
              </span>
            </div>
          </div>
        </div>

        {/* Price Slider with Red Guardrail Danger Zone + Number Input */}
        <div className="p-5 rounded-2xl bg-cream space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-dark-forest">
                Proposed Selling Price (₹)
              </span>
              <p className="text-[11px] text-dark-forest/60">
                Red zone marks prices below your guardrail minimum ({formatINR(simulation.minAllowedPrice, 2)}).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                step="1"
                min={1}
                value={proposedPrice}
                onChange={(e) => setProposedPrice(Math.max(1, Number(e.target.value)))}
                aria-label="Proposed price input"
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
                  Use Rec ({formatINR(active.recommendation.recommendedPrice)})
                </Button>
              )}
            </div>
          </div>

          {/* Slider track with red guardrail zone */}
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
              aria-label="Proposed price slider"
              className="pp-slider w-full absolute left-0 top-1.5 h-5"
            />
            <div className="flex items-center justify-between text-[11px] text-dark-forest/60 mt-2 tabular-nums">
              <span>{formatINR(sliderMin)}</span>
              <span className="text-danger font-bold">
                Guardrail Min: {formatINR(simulation.minAllowedPrice, 2)}
              </span>
              {active.marketPackPrice && (
                <span className="text-deep-teal font-bold">
                  Market Median: {formatINR(active.marketPackPrice)}
                </span>
              )}
              <span>{formatINR(sliderMax)}</span>
            </div>
          </div>

          {simulation.breaksGuardrail && (
            <div className="p-3.5 rounded-2xl bg-danger/12 border border-danger/25 flex items-center gap-2.5 text-xs font-bold text-danger">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{simulation.guardrailReason}</span>
            </div>
          )}
        </div>

        {/* Scenario Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs
            items={[
              { id: 'B', label: 'Scenario B: Modelled Demand (Realistic)' },
              { id: 'A', label: 'Scenario A: Units Unchanged (Optimistic)' },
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
            Apply {formatINR(proposedPrice)} to Product
          </Button>
        </div>
      </Card>

      {/* Side-by-side Scenario Cards: Current vs Proposed */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-dark-forest">
              Current (Actual Historical Sales)
            </h3>
            <span className="text-xs font-semibold text-dark-forest/55">30-day baseline</span>
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">Selling Price</span>
              <strong className="text-lg font-extrabold text-dark-forest tabular-nums">
                {formatINR(simulation.current.price)}
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">Profit per Unit</span>
              <strong className="text-lg font-extrabold text-dark-forest tabular-nums">
                {formatINR(simulation.current.profitPerUnit, 2)}
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">Margin %</span>
              <strong className="text-lg font-extrabold text-deep-teal tabular-nums">
                {formatPct(simulation.current.marginPct)}
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">Monthly Units</span>
              <strong className="text-lg font-extrabold text-dark-forest tabular-nums">
                {formatIndianNumber(simulation.current.units)}
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">Actual 30d Revenue</span>
              <strong className="text-base font-extrabold text-dark-forest tabular-nums">
                {formatINR(simulation.current.revenue)}
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">Actual 30d Gross Profit</span>
              <strong className="text-base font-extrabold text-dark-forest tabular-nums">
                {formatINR(simulation.current.grossProfit)}
              </strong>
            </div>
          </div>
        </Card>

        <Card className="space-y-4 ring-1 ring-deep-teal/15">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-extrabold text-deep-teal">
              Proposed ({scenarioMode === 'B' ? 'Simulated Demand' : 'Units Unchanged'})
            </h3>
            <div className="flex items-center gap-1.5">
              {simulation.breaksGuardrail && <GuardrailWarningBadge />}
              <SimulatedBadge label="Simulated" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">Proposed Price</span>
              <strong className="text-lg font-extrabold text-deep-teal tabular-nums">
                {formatINR(activeScenario.price)}
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">Projected Profit/Unit</span>
              <strong
                className={`text-lg font-extrabold tabular-nums ${
                  activeScenario.profitPerUnit < 0 ? 'text-danger' : 'text-dark-forest'
                }`}
              >
                {formatINR(activeScenario.profitPerUnit, 2)}
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">Projected Margin %</span>
              <strong
                className={`text-lg font-extrabold tabular-nums ${
                  simulation.breaksGuardrail ? 'text-danger' : 'text-emerald-brand'
                }`}
              >
                {formatPct(activeScenario.marginPct)}
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">
                {scenarioMode === 'B' ? 'Simulated Demand (Units)' : 'Assumed Units'}
              </span>
              <strong className="text-lg font-extrabold text-dark-forest tabular-nums">
                {formatIndianNumber(Math.round(activeScenario.units))}{' '}
                <span className="text-xs font-medium text-dark-forest/55">
                  ({activeScenario.units.toFixed(1)})
                </span>
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">Projected 30d Revenue</span>
              <strong className="text-base font-extrabold text-dark-forest tabular-nums">
                {formatINR(activeScenario.revenue)}
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-cream">
              <span className="text-xs text-dark-forest/60 block">Projected 30d Gross Profit</span>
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
        </Card>
      </div>

      {/* Comparison Chart */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-base font-bold text-dark-forest">
              Actual Historical Sales vs Projected (Scenario A) vs Simulated Demand (Scenario B)
            </h3>
            <p className="text-xs text-dark-forest/60">
              Constant-elasticity demand formula: New units = Current units × (New price / Current price) ^ {active.elasticity.value}.
            </p>
          </div>
          <SimulatedBadge label="Simulated Comparison" />
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EFF2EE" />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#102D2A' }} />
              <YAxis tick={{ fontSize: 11, fill: '#102D2A' }} />
              <Tooltip
                formatter={(val, name) => [formatINR(Number(val ?? 0)), String(name ?? '')]}
                contentStyle={{ borderRadius: 14, border: 'none', boxShadow: '0 8px 24px rgba(7,59,58,0.12)' }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Actual historical sales" fill="#073B3A" radius={[8, 8, 0, 0]} />
              <Bar dataKey="Projected (Scenario A)" fill="#91A83D" radius={[8, 8, 0, 0]} />
              <Bar dataKey="Simulated demand (Scenario B)" fill="#16865A" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
};
