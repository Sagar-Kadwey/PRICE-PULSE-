import React from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Database,
  HelpCircle,
  MinusCircle,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  ConfidenceLevel,
  DataTypeLabel,
  MatchStatus,
  PriceStatus,
} from '../../types/pricing';

export const StatusBadge: React.FC<{
  status: PriceStatus;
  subStatus?: string;
}> = ({ status, subStatus }) => {
  if (status === 'OVERPRICED') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-danger/12 text-danger whitespace-nowrap shrink-0">
        <ArrowDownRight className="w-3.5 h-3.5" />
        OVERPRICED
      </span>
    );
  }
  if (status === 'UNDERPRICED') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-brand/15 text-dark-forest whitespace-nowrap shrink-0">
        <ArrowUpRight className="w-3.5 h-3.5 text-amber-brand" />
        UNDERPRICED
      </span>
    );
  }
  if (status === 'COMPETITIVE') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-brand/12 text-emerald-brand whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5" />
        COMPETITIVE
      </span>
    );
  }
  const label = subStatus === 'premium' ? 'KEEP · Premium' : subStatus === 'value' ? 'KEEP · Value' : 'KEEP CURRENT';
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-olive/18 text-dark-forest whitespace-nowrap shrink-0">
      <MinusCircle className="w-3.5 h-3.5 text-olive" />
      {label}
    </span>
  );
};

export const ConfidenceBadge: React.FC<{
  level: ConfidenceLevel;
  score?: number;
}> = ({ level, score }) => {
  const styles: Record<ConfidenceLevel, string> = {
    High: 'bg-emerald-brand/12 text-emerald-brand',
    Medium: 'bg-amber-brand/16 text-dark-forest',
    Low: 'bg-light-grey text-dark-forest/70',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 ${styles[level]}`}
    >
      <ShieldCheck className="w-3.5 h-3.5" />
      {level}
      {score !== undefined && <span className="tabular-nums opacity-75">({score}/8)</span>}
    </span>
  );
};

export const MatchStatusBadge: React.FC<{ status: MatchStatus }> = ({ status }) => {
  if (status === 'Exact Match') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-brand/12 text-emerald-brand whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Exact Match
      </span>
    );
  }
  if (status === 'Probable Match') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-olive/20 text-dark-forest whitespace-nowrap">
        <Sparkles className="w-3.5 h-3.5 text-olive" />
        Probable Match
      </span>
    );
  }
  if (status === 'Needs Review') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-brand/16 text-dark-forest whitespace-nowrap">
        <HelpCircle className="w-3.5 h-3.5 text-amber-brand" />
        Needs Review
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-danger/10 text-danger whitespace-nowrap">
      <XCircle className="w-3.5 h-3.5" />
      Not Comparable
    </span>
  );
};

export const DataTypeBadge: React.FC<{ dataType: DataTypeLabel }> = ({ dataType }) => {
  const isSynthetic = dataType === 'Synthetic';
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${
        isSynthetic
          ? 'bg-light-grey text-dark-forest/75'
          : 'bg-deep-teal/10 text-deep-teal'
      }`}
    >
      <Database className="w-3 h-3" />
      {dataType}
    </span>
  );
};

export const OutdatedBadge: React.FC<{ ageDays?: number }> = ({ ageDays }) => (
  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-light-grey text-dark-forest/70 whitespace-nowrap">
    <Clock className="w-3 h-3" />
    Outdated{ageDays !== undefined ? ` (${ageDays}d)` : ''}
  </span>
);

export const SimulatedBadge: React.FC<{ label?: string }> = ({ label = 'Simulated' }) => (
  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border border-dashed border-deep-teal/45 text-deep-teal bg-cream whitespace-nowrap shrink-0">
    {label}
  </span>
);

export const GuardrailWarningBadge: React.FC<{ text?: string }> = ({ text = 'Breaks Guardrail' }) => (
  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-danger/12 text-danger whitespace-nowrap">
    <AlertTriangle className="w-3.5 h-3.5" />
    {text}
  </span>
);
