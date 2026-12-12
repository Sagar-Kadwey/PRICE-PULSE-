import React from 'react';
import { Check } from 'lucide-react';
import { formatINR } from '../../utils/format';

export const ScoreRing: React.FC<{
  score: number;
  label: string;
  size?: number;
  simulatedScore?: number;
}> = ({ score, label, size = 156, simulatedScore }) => {
  const strokeWidth = 13;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 80
      ? 'var(--pp-emerald)'
      : clamped >= 60
      ? 'var(--pp-amber)'
      : 'var(--pp-red)';

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--pp-light-grey)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
          <span className="text-3xl font-extrabold text-dark-forest tabular-nums leading-none">
            {clamped}
          </span>
          <span className="text-[11px] font-semibold text-dark-forest/55 mt-1">out of 100</span>
          <span
            className={`text-xs font-bold mt-1.5 ${
              clamped >= 80
                ? 'text-emerald-brand'
                : clamped >= 60
                ? 'text-amber-brand'
                : 'text-danger'
            }`}
          >
            {label}
          </span>
        </div>
      </div>
      {simulatedScore !== undefined && simulatedScore !== clamped && (
        <div className="mt-3 text-xs text-dark-forest/70 text-center">
          Simulated if accepted:{' '}
          <span className="font-bold text-emerald-brand tabular-nums">{simulatedScore}/100</span>
        </div>
      )}
    </div>
  );
};

export const PriceRangeBar: React.FC<{
  lowest: number;
  median: number;
  highest: number;
  yourPrice: number;
  unitLabel: string;
}> = ({ lowest, median, highest, yourPrice, unitLabel }) => {
  const minBound = Math.min(lowest, yourPrice) * 0.94;
  const maxBound = Math.max(highest, yourPrice) * 1.06;
  const span = Math.max(1, maxBound - minBound);

  const pct = (v: number) => Math.max(2, Math.min(98, ((v - minBound) / span) * 100));
  const lowPos = pct(lowest);
  const medPos = pct(median);
  const highPos = pct(highest);
  const yourPos = pct(yourPrice);

  return (
    <div className="w-full py-2">
      <div className="flex items-center justify-between text-[11px] text-dark-forest/65 mb-2">
        <span>
          Lowest: <strong className="text-dark-forest tabular-nums">{formatINR(lowest, 1)}</strong>
        </span>
        <span>
          Median: <strong className="text-deep-teal tabular-nums">{formatINR(median, 1)}</strong>{' '}
          <span className="opacity-75">{unitLabel}</span>
        </span>
        <span>
          Highest: <strong className="text-dark-forest tabular-nums">{formatINR(highest, 1)}</strong>
        </span>
      </div>
      <div className="relative h-6 flex items-center">
        {/* Full track */}
        <div className="w-full h-2 rounded-full bg-light-grey" />
        {/* Market span bar */}
        <div
          className="absolute h-2 rounded-full bg-deep-teal/25"
          style={{ left: `${lowPos}%`, width: `${Math.max(2, highPos - lowPos)}%` }}
        />
        {/* Median tick */}
        <div
          className="absolute w-1 h-4 rounded-full bg-emerald-brand -translate-x-1/2"
          style={{ left: `${medPos}%` }}
          title={`Market median: ${formatINR(median, 1)} ${unitLabel}`}
        />
        {/* Your price dot */}
        <div
          className="absolute w-4 h-4 rounded-full bg-deep-teal border-2 border-white shadow-md -translate-x-1/2"
          style={{ left: `${yourPos}%` }}
          title={`Your unit price: ${formatINR(yourPrice, 1)} ${unitLabel}`}
        />
      </div>
      <div className="flex items-center justify-between text-[11px] text-dark-forest/60 mt-1">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-deep-teal inline-block" />
          Your unit price: <strong className="text-dark-forest tabular-nums">{formatINR(yourPrice, 1)}</strong> {unitLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-1.5 h-3 rounded-full bg-emerald-brand inline-block" />
          Market median
        </span>
      </div>
    </div>
  );
};

export interface DemoStepItem {
  num: number;
  id: string;
  label: string;
  done: boolean;
  targetPage: string;
}

export const StepBar: React.FC<{
  steps: DemoStepItem[];
  activePage: string;
  onSelectStep: (targetPage: string) => void;
}> = ({ steps, activePage, onSelectStep }) => (
  <div className="w-full overflow-x-auto pb-1">
    <div className="inline-flex items-center gap-2 min-w-max">
      {steps.map((step) => {
        const isCurrent = step.targetPage === activePage;
        return (
          <button
            key={step.id}
            type="button"
            onClick={() => onSelectStep(step.targetPage)}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive ${
              step.done
                ? isCurrent
                  ? 'bg-emerald-brand text-white shadow-sm'
                  : 'bg-emerald-brand/14 text-emerald-brand hover:bg-emerald-brand/20'
                : isCurrent
                ? 'bg-deep-teal text-white shadow-sm'
                : 'bg-white text-dark-forest/75 hover:bg-light-grey'
            }`}
          >
            <span
              className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold ${
                step.done
                  ? isCurrent
                    ? 'bg-white/20 text-white'
                    : 'bg-emerald-brand text-white'
                  : isCurrent
                  ? 'bg-olive text-dark-forest'
                  : 'bg-light-grey text-dark-forest/70'
              }`}
            >
              {step.done ? <Check className="w-3 h-3" /> : step.num}
            </span>
            <span>{step.label}</span>
          </button>
        );
      })}
    </div>
  </div>
);
