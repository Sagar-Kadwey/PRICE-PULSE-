import React, { useState } from 'react';
import { CalendarPlus, Database, RotateCcw, Save, Trash2 } from 'lucide-react';
import { EventReminder, PriceEndingStyle, Settings } from '../types/pricing';
import { DEFAULT_SETTINGS, calcMinimumAllowedPrice } from '../engine/pricingEngine';
import { formatINR, t } from '../utils/format';
import { Button, Card, Modal } from '../components/ui/Primitives';

interface SettingsPageProps {
  settings: Settings;
  eventReminders: EventReminder[];
  hasUserUploadedData: boolean;
  onSaveSettings: (next: Settings) => void;
  onAddEventReminder: (event: Omit<EventReminder, 'id'>) => void;
  onDeleteEventReminder: (id: string) => void;
  onLoadDemo: () => void;
  onResetDemo: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  eventReminders,
  hasUserUploadedData,
  onSaveSettings,
  onAddEventReminder,
  onDeleteEventReminder,
  onLoadDemo,
  onResetDemo,
}) => {
  const lang = settings.language;
  const [draft, setDraft] = useState<Settings>({ ...settings });
  const [eventName, setEventName] = useState('');
  const [eventDate, setEventDate] = useState('2026-12-25');
  const [eventLead, setEventLead] = useState(14);
  const [confirmDemoAction, setConfirmDemoAction] = useState<'load' | 'reset' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (draft.minimumMarginPct < 0 || draft.minimumMarginPct > 90) {
      setErrorMsg('Minimum margin must be between 0% and 90%.');
      return;
    }
    if (draft.targetMarginPct < draft.minimumMarginPct) {
      setErrorMsg('Target margin must be at least the minimum margin.');
      return;
    }
    setErrorMsg(null);
    onSaveSettings(draft);
  };

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventName.trim() || !eventDate) return;
    onAddEventReminder({
      name: eventName.trim(),
      date: eventDate,
      lead_days: Math.max(1, Number(eventLead) || 14),
    });
    setEventName('');
  };

  // Live preview of True Margin guardrail on an example Rs 200 cost item
  const sampleTrueMin = calcMinimumAllowedPrice(
    200,
    draft.minimumMarginPct,
    draft.fixedCostPerUnit,
    draft.feePercent,
    draft.taxPercent
  );

  return (
    <div className="space-y-6">
      <form onSubmit={handleSave} className="space-y-6">
        <Card className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-dark-forest">
                {t(lang, 'Pricing Engine Settings & Defaults', 'मूल्य इंजन सेटिंग्स व डिफ़ॉल्ट')}
              </h2>
              <p className="text-xs text-dark-forest/60">
                Starting values below are demo defaults. Every rule is editable and immediately recalculates all recommendations and guardrails.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={() => setDraft({ ...DEFAULT_SETTINGS, language: draft.language })}
              >
                Restore Defaults
              </Button>
              <Button type="submit" variant="primary" size="sm" leftIcon={<Save className="w-3.5 h-3.5" />}>
                Save Settings
              </Button>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-2xl bg-danger/10 text-danger text-xs font-bold">
              {errorMsg}
            </div>
          )}

          {/* Business & Language */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Business Name</span>
              <input
                type="text"
                value={draft.businessName}
                onChange={(e) => setDraft({ ...draft, businessName: e.target.value })}
                className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2.5 text-sm font-semibold"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Analysis Reference Date</span>
              <input
                type="date"
                value={draft.analysisDate}
                onChange={(e) => setDraft({ ...draft, analysisDate: e.target.value })}
                className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2.5 text-sm font-semibold tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Language (English / Hindi)</span>
              <select
                value={draft.language}
                onChange={(e) => setDraft({ ...draft, language: e.target.value as 'en' | 'hi' })}
                className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2.5 text-sm font-semibold"
              >
                <option value="en">English (en-IN numbers)</option>
                <option value="hi">हिन्दी — Hindi (en-IN numbers)</option>
              </select>
            </label>
          </div>

          {/* Core Guardrail & Market Parameters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-light-grey">
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Minimum Margin % (Default: 20%)</span>
              <input
                type="number"
                min={0}
                max={90}
                step={1}
                value={draft.minimumMarginPct}
                onChange={(e) => setDraft({ ...draft, minimumMarginPct: Number(e.target.value) })}
                className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2 text-sm font-bold tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Target Margin % (Default: 30%)</span>
              <input
                type="number"
                min={0}
                max={95}
                step={1}
                value={draft.targetMarginPct}
                onChange={(e) => setDraft({ ...draft, targetMarginPct: Number(e.target.value) })}
                className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2 text-sm font-bold tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Market Band ±% (Default: 10%)</span>
              <input
                type="number"
                min={1}
                max={40}
                step={1}
                value={draft.marketBandPct}
                onChange={(e) => setDraft({ ...draft, marketBandPct: Number(e.target.value) })}
                className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2 text-sm font-bold tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Price Step Cap % (Default: 10%)</span>
              <input
                type="number"
                min={1}
                max={50}
                step={1}
                value={draft.priceStepCapPct}
                onChange={(e) => setDraft({ ...draft, priceStepCapPct: Number(e.target.value) })}
                className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2 text-sm font-bold tabular-nums"
              />
            </label>

            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Stale Data Limit (Default: 30d)</span>
              <input
                type="number"
                min={1}
                max={180}
                value={draft.staleDataLimitDays}
                onChange={(e) => setDraft({ ...draft, staleDataLimitDays: Number(e.target.value) })}
                className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2 text-sm font-bold tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Sales Trend Limit ±% (Default: 10%)</span>
              <input
                type="number"
                min={1}
                max={50}
                value={draft.salesTrendLimitPct}
                onChange={(e) => setDraft({ ...draft, salesTrendLimitPct: Number(e.target.value) })}
                className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2 text-sm font-bold tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Overstock / Low Stock Days (60 / 7)</span>
              <div className="mt-1 grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={10}
                  value={draft.overstockDays}
                  onChange={(e) => setDraft({ ...draft, overstockDays: Number(e.target.value) })}
                  aria-label="Overstock days"
                  className="w-full rounded-full bg-cream border border-deep-teal/15 px-3 py-2 text-sm font-bold tabular-nums"
                />
                <input
                  type="number"
                  min={1}
                  value={draft.lowStockDays}
                  onChange={(e) => setDraft({ ...draft, lowStockDays: Number(e.target.value) })}
                  aria-label="Low stock days"
                  className="w-full rounded-full bg-cream border border-deep-teal/15 px-3 py-2 text-sm font-bold tabular-nums"
                />
              </div>
            </label>
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Price Ending Style (Default: Ends in 9)</span>
              <select
                value={draft.priceEndingStyle}
                onChange={(e) =>
                  setDraft({ ...draft, priceEndingStyle: e.target.value as PriceEndingStyle })
                }
                className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2 text-sm font-semibold"
              >
                <option value="ends_in_9">Ends in 9 (e.g. ₹299)</option>
                <option value="ends_in_5">Ends in 5 (e.g. ₹295)</option>
                <option value="none">None (Exact price)</option>
              </select>
            </label>
          </div>

          {/* N3: True Margin Inputs (Fees, Shipping, Tax) */}
          <div className="p-4 rounded-2xl bg-cream space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-dark-forest">
                  True Margin Inputs — Packaging, Shipping, Marketplace Fees & Tax (Optional)
                </h3>
                <p className="text-xs text-dark-forest/65">
                  Defaults to 0 so core gross-margin formulas hold. When set, your guardrail automatically enforces the true minimum price.
                </p>
              </div>
              <span className="text-xs font-bold text-deep-teal tabular-nums">
                Check (₹200 cost → min {formatINR(sampleTrueMin, 2)})
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block">
                <span className="text-xs font-bold text-dark-forest">Fixed Cost / Unit F (₹ packaging/shipping)</span>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={draft.fixedCostPerUnit}
                  onChange={(e) => setDraft({ ...draft, fixedCostPerUnit: Math.max(0, Number(e.target.value)) })}
                  className="mt-1 w-full rounded-full bg-white border border-deep-teal/15 px-4 py-2 text-sm font-bold tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-dark-forest">Platform + Payment Fees f (%)</span>
                <input
                  type="number"
                  min={0}
                  max={60}
                  step="0.5"
                  value={draft.feePercent}
                  onChange={(e) => setDraft({ ...draft, feePercent: Math.max(0, Number(e.target.value)) })}
                  className="mt-1 w-full rounded-full bg-white border border-deep-teal/15 px-4 py-2 text-sm font-bold tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-dark-forest">Included Tax Rate t (%)</span>
                <input
                  type="number"
                  min={0}
                  max={40}
                  step="0.5"
                  value={draft.taxPercent}
                  onChange={(e) => setDraft({ ...draft, taxPercent: Math.max(0, Number(e.target.value)) })}
                  className="mt-1 w-full rounded-full bg-white border border-deep-teal/15 px-4 py-2 text-sm font-bold tabular-nums"
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Default Elasticity (Illustrative fallback: -1.0)</span>
              <input
                type="number"
                min={-3}
                max={-0.1}
                step="0.1"
                value={draft.defaultElasticity}
                onChange={(e) => setDraft({ ...draft, defaultElasticity: Number(e.target.value) })}
                className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2 text-sm font-bold tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Competitor Alert Threshold % (Default: 5%)</span>
              <input
                type="number"
                min={1}
                max={50}
                step="1"
                value={draft.alertThresholdPct}
                onChange={(e) => setDraft({ ...draft, alertThresholdPct: Number(e.target.value) })}
                className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2 text-sm font-bold tabular-nums"
              />
            </label>
          </div>
        </Card>
      </form>

      {/* N10: Event Review Reminders */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2">
          <CalendarPlus className="w-5 h-5 text-deep-teal" />
          <div>
            <h3 className="text-base font-bold text-dark-forest">Event Review Reminders</h3>
            <p className="text-xs text-dark-forest/60">
              Reminder only — lists your top-selling products to review before festivals or sales. No invented seasonal demand claims.
            </p>
          </div>
        </div>

        <form onSubmit={handleAddEvent} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <label className="sm:col-span-5 block">
            <span className="text-xs font-bold text-dark-forest">Event Name</span>
            <input
              type="text"
              placeholder="e.g. Diwali Sale, Holi Festival"
              value={eventName}
              onChange={(e) => setEventName(e.target.value)}
              className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2 text-sm"
            />
          </label>
          <label className="sm:col-span-3 block">
            <span className="text-xs font-bold text-dark-forest">Event Date</span>
            <input
              type="date"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2 text-sm tabular-nums"
            />
          </label>
          <label className="sm:col-span-2 block">
            <span className="text-xs font-bold text-dark-forest">Remind (days)</span>
            <input
              type="number"
              min={1}
              max={60}
              value={eventLead}
              onChange={(e) => setEventLead(Number(e.target.value))}
              className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2 text-sm tabular-nums"
            />
          </label>
          <div className="sm:col-span-2">
            <Button type="submit" variant="olive" size="md" className="w-full">
              Add Event
            </Button>
          </div>
        </form>

        <div className="divide-y divide-light-grey">
          {eventReminders.map((ev) => (
            <div key={ev.id} className="py-3 flex items-center justify-between gap-3 text-xs">
              <div>
                <strong className="text-dark-forest">{ev.name}</strong>
                <span className="text-dark-forest/60 ml-2 tabular-nums">
                  {ev.date} (Remind {ev.lead_days} days before)
                </span>
              </div>
              <button
                type="button"
                onClick={() => onDeleteEventReminder(ev.id)}
                aria-label={`Delete ${ev.name}`}
                className="p-1.5 rounded-full hover:bg-danger/10 text-dark-forest/60 hover:text-danger cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </Card>

      {/* Demo Data Controls */}
      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Database className="w-5 h-5 text-deep-teal shrink-0 mt-0.5" />
          <div>
            <h3 className="text-base font-bold text-dark-forest">Demo Dataset Controls</h3>
            <p className="text-xs text-dark-forest/65 mt-0.5">
              Load or reset the 40-product GreenLeaf Organics starter dataset (12 categories, 3 months of sales, synthetic competitor prices).
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              if (hasUserUploadedData) setConfirmDemoAction('load');
              else onLoadDemo();
            }}
          >
            Load GreenLeaf Demo Data
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setConfirmDemoAction('reset')}
          >
            Reset Demo Data
          </Button>
        </div>
      </Card>

      <Modal
        open={Boolean(confirmDemoAction)}
        onClose={() => setConfirmDemoAction(null)}
        title={confirmDemoAction === 'reset' ? 'Reset Demo Data?' : 'Overwrite Current Data?'}
        subtitle="Please confirm before replacing your current catalog and saved decisions."
      >
        <div className="space-y-4">
          <p className="text-sm text-dark-forest">
            This will restore the fresh GreenLeaf Organics 40-product dataset and clear unsaved custom edits. Do you want to continue?
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmDemoAction(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                if (confirmDemoAction === 'reset') onResetDemo();
                else onLoadDemo();
                setConfirmDemoAction(null);
              }}
            >
              Confirm & Reload
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
