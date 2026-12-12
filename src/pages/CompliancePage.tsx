import React, { useMemo } from 'react';
import { CheckCircle2, History, Info, ShieldCheck, XCircle } from 'lucide-react';
import { AuditLogEntry, CompetitorListing, Settings } from '../types/pricing';
import { formatIndianNumber, t } from '../utils/format';
import { Card } from '../components/ui/Primitives';
import { DataTypeBadge } from '../components/ui/DataBadges';

interface CompliancePageProps {
  competitorListings: CompetitorListing[];
  auditLog: AuditLogEntry[];
  isDemoDataMode: boolean;
  settings: Settings;
}

export const CompliancePage: React.FC<CompliancePageProps> = ({
  competitorListings,
  auditLog,
  isDemoDataMode,
  settings,
}) => {
  const lang = settings.language;

  const sourceSummaries = useMemo(() => {
    const map = new Map<
      string,
      {
        source_name: string;
        data_type: CompetitorListing['data_type'];
        latestDate: string;
        count: number;
        termsStatus: string;
      }
    >();

    for (const c of competitorListings) {
      const existing = map.get(c.source_name);
      if (!existing) {
        map.set(c.source_name, {
          source_name: c.source_name,
          data_type: c.data_type,
          latestDate: c.collection_date,
          count: 1,
          termsStatus:
            c.data_type === 'Synthetic'
              ? 'Demo synthetic dataset (offline safe)'
              : c.data_type === 'User Supplied'
              ? 'Owner uploaded / entered'
              : 'Permitted API / Public terms verified',
        });
      } else {
        existing.count += 1;
        if (c.collection_date > existing.latestDate) {
          existing.latestDate = c.collection_date;
        }
      }
    }
    return Array.from(map.values());
  }, [competitorListings]);

  return (
    <div className="space-y-6">
      {/* Demo Notice */}
      {isDemoDataMode && (
        <Card className="bg-deep-teal text-white flex items-start gap-3">
          <Info className="w-5 h-5 text-olive shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-base font-bold">
              {t(
                lang,
                'Demo Data Mode Active: Synthetic Competitor Prices',
                'डेमो डेटा मोड सक्रिय: सिंथेटिक प्रतिस्पर्धी कीमतें'
              )}
            </h2>
            <p className="text-xs text-white/80 leading-relaxed">
              No live external scraping or unpermitted source is configured. All starter competitor records are labelled &quot;Synthetic&quot; and never displayed as live marketplace prices. Price Pulse builds no automatic scraper.
            </p>
          </div>
        </Card>
      )}

      {/* Data Sources Table */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-deep-teal" />
          <h2 className="text-base font-extrabold text-dark-forest">
            {t(lang, 'Registered Data Sources & Compliance Record', 'पंजीकृत डेटा स्रोत व अनुपालन रिकॉर्ड')}
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-cream text-dark-forest/65 border-b border-light-grey">
                <th className="py-3 px-4 rounded-l-xl">Source Name</th>
                <th className="py-3 px-4">Data Type</th>
                <th className="py-3 px-4">Latest Collection Date</th>
                <th className="py-3 px-4 text-right">Records</th>
                <th className="py-3 px-4 rounded-r-xl">Terms & Legality Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-grey">
              {sourceSummaries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-dark-forest/60">
                    No competitor data sources loaded yet.
                  </td>
                </tr>
              ) : (
                sourceSummaries.map((s) => (
                  <tr key={s.source_name}>
                    <td className="py-3.5 px-4 font-bold text-dark-forest">{s.source_name}</td>
                    <td className="py-3.5 px-4">
                      <DataTypeBadge dataType={s.data_type} />
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-dark-forest/80">
                      {s.latestDate}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold">
                      {formatIndianNumber(s.count)}
                    </td>
                    <td className="py-3.5 px-4 text-dark-forest/75">{s.termsStatus}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Legal Data Policy (Two Columns: Allowed / Not Allowed) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card className="space-y-3">
          <div className="flex items-center gap-2 text-emerald-brand">
            <CheckCircle2 className="w-5 h-5" />
            <h3 className="text-base font-extrabold text-dark-forest">Allowed Data Sources</h3>
          </div>
          <ul className="space-y-2.5 text-xs sm:text-sm text-dark-forest/80">
            <li className="p-3 rounded-2xl bg-cream">Synthetic data (clearly labelled &quot;Synthetic&quot;)</li>
            <li className="p-3 rounded-2xl bg-cream">Open datasets with a suitable licence</li>
            <li className="p-3 rounded-2xl bg-cream">Official APIs used strictly within platform terms</li>
            <li className="p-3 rounded-2xl bg-cream">Public pages only if robots.txt and terms allow, at a polite rate</li>
            <li className="p-3 rounded-2xl bg-cream">Data entered or uploaded directly by the business owner</li>
          </ul>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2 text-danger">
            <XCircle className="w-5 h-5" />
            <h3 className="text-base font-extrabold text-dark-forest">Not Allowed (Strictly Blocked)</h3>
          </div>
          <ul className="space-y-2.5 text-xs sm:text-sm text-dark-forest/80">
            <li className="p-3 rounded-2xl bg-danger/6">Scraping behind a login or paywall</li>
            <li className="p-3 rounded-2xl bg-danger/6">Bypassing CAPTCHAs, rate limits, or bot protection</li>
            <li className="p-3 rounded-2xl bg-danger/6">Ignoring robots.txt or site terms of service</li>
            <li className="p-3 rounded-2xl bg-danger/6">Collecting personal customer data</li>
            <li className="p-3 rounded-2xl bg-danger/6">Coordinating prices with competitors or sharing private prices</li>
          </ul>
        </Card>
      </div>

      {/* Audit Log Viewer (N12) */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-deep-teal" />
            <h3 className="text-base font-bold text-dark-forest">Full System Audit Log</h3>
          </div>
          <span className="text-xs text-dark-forest/55 tabular-nums">{auditLog.length} events</span>
        </div>
        <div className="max-h-72 overflow-y-auto divide-y divide-light-grey text-xs">
          {auditLog.length === 0 ? (
            <p className="py-4 text-dark-forest/60">No audit events recorded yet.</p>
          ) : (
            auditLog.map((entry) => (
              <div key={entry.id} className="py-2.5 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="font-bold uppercase text-[10px] px-2 py-0.5 rounded-full bg-light-grey text-deep-teal mr-2">
                    {entry.event_type}
                  </span>
                  <span className="text-dark-forest font-medium">{entry.summary}</span>
                  {(entry.old_value || entry.new_value) && (
                    <span className="text-dark-forest/55 ml-2 tabular-nums">
                      ({entry.old_value ?? '—'} → {entry.new_value ?? '—'})
                    </span>
                  )}
                </div>
                <span className="text-dark-forest/50 font-mono tabular-nums shrink-0">
                  {new Date(entry.timestamp).toLocaleString('en-IN')}
                </span>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
};
