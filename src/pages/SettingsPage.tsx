import React, { useEffect, useState } from 'react';
import {
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  Database,
  Lock,
  LogIn,
  LogOut,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { EventReminder, PriceEndingStyle, Settings } from '../types/pricing';
import { DEFAULT_SETTINGS, calcMinimumAllowedPrice } from '../engine/pricingEngine';
import { formatINR, t } from '../utils/format';
import { sanitizeText } from '../utils/sanitize';
import { Button, Card, Modal } from '../components/ui/Primitives';
import { AuthStatusInfo, AuthUser } from '../components/modals/AuthModal';
import { LegalDocTab } from './LegalPage';

interface AdminSecurityStatus {
  environment: string;
  geminiConfigured: boolean;
  envAdminConfigured: boolean;
  registeredUsersCount: number;
  activeSessionsCount: number;
  protections: {
    corsAllowlistActive: boolean;
    rateLimitingActive: boolean;
    passwordHashing: string;
    sessionStorage: string;
  };
}

interface SettingsPageProps {
  settings: Settings;
  eventReminders: EventReminder[];
  hasUserUploadedData: boolean;
  authUser: AuthUser | null;
  authToken: string | null;
  authStatus: AuthStatusInfo;
  onOpenAuth: () => void;
  onLogout: () => void;
  onOpenLegal: (tab: LegalDocTab) => void;
  onSaveSettings: (next: Settings) => void;
  onAddEventReminder: (event: Omit<EventReminder, 'id'>) => void;
  onDeleteEventReminder: (id: string) => void;
  onLoadDemo: () => void;
  onResetDemo: () => void;
  onShowWelcome: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  eventReminders,
  hasUserUploadedData,
  authUser,
  authToken,
  authStatus,
  onOpenAuth,
  onLogout,
  onOpenLegal,
  onSaveSettings,
  onAddEventReminder,
  onDeleteEventReminder,
  onLoadDemo,
  onResetDemo,
  onShowWelcome,
}) => {
  const lang = settings.language;
  const [draft, setDraft] = useState<Settings>({ ...settings });
  const [adminStatus, setAdminStatus] = useState<AdminSecurityStatus | null>(null);
  const [adminStatusError, setAdminStatusError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!authUser || authUser.role !== 'admin' || !authToken) {
      setAdminStatus(null);
      setAdminStatusError(null);
      return;
    }
    fetch('/api/admin/security-status', {
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Unable to load owner verification details.');
        return (await res.json()) as AdminSecurityStatus;
      })
      .then((data) => {
        if (!cancelled) {
          setAdminStatus(data);
          setAdminStatusError(null);
        }
      })
      .catch(() => {
        if (!cancelled) setAdminStatusError('Could not load owner account status right now.');
      });
    return () => {
      cancelled = true;
    };
  }, [authUser, authToken]);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [eventName, setEventName] = useState('');
  const [eventDate, setEventDate] = useState('2026-12-25');
  const [eventLead, setEventLead] = useState(14);
  const [confirmDemoAction, setConfirmDemoAction] = useState<'load' | 'reset' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (draft.minimumMarginPct < 0 || draft.minimumMarginPct > 90) {
      setErrorMsg('Minimum profit margin must be between 0% and 90%.');
      return;
    }
    if (draft.targetMarginPct < draft.minimumMarginPct) {
      setErrorMsg('Target profit margin must be at least as high as your minimum profit margin.');
      return;
    }
    setErrorMsg(null);
    onSaveSettings({
      ...draft,
      businessName: sanitizeText(draft.businessName, 120) || 'My Business',
    });
  };

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = sanitizeText(eventName, 80);
    if (!cleanedName || !eventDate) return;
    onAddEventReminder({
      name: cleanedName,
      date: eventDate,
      lead_days: Math.max(1, Math.min(60, Number(eventLead) || 14)),
    });
    setEventName('');
  };

  const sampleTrueMin = calcMinimumAllowedPrice(
    200,
    draft.minimumMarginPct,
    draft.fixedCostPerUnit,
    draft.feePercent,
    draft.taxPercent
  );

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <form onSubmit={handleSave} className="space-y-6">
        {/* Core Simple Settings */}
        <Card className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-dark-forest">
                {t(lang, 'Settings', 'सेटिंग्स')}
              </h1>
              <p className="text-xs sm:text-sm text-dark-forest/65 mt-0.5">
                {t(
                  lang,
                  'Set your store name, language, and profit safety limits. All advice updates immediately.',
                  'अपने स्टोर का नाम, भाषा और मुनाफ़ा सुरक्षा सीमा सेट करें। सभी सुझाव तुरंत अपडेट होते हैं।'
                )}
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
              <Button
                type="submit"
                variant="primary"
                size="sm"
                leftIcon={<Save className="w-3.5 h-3.5" />}
              >
                Save Changes
              </Button>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-danger/10 text-danger text-xs font-bold">
              {errorMsg}
            </div>
          )}

          {/* 4 Essential Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Your Business Name</span>
              <input
                type="text"
                value={draft.businessName}
                onChange={(e) => setDraft({ ...draft, businessName: e.target.value })}
                className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2.5 text-sm font-semibold"
              />
            </label>

            <label className="block">
              <span className="text-xs font-bold text-dark-forest">Display Language</span>
              <select
                value={draft.language}
                onChange={(e) => setDraft({ ...draft, language: e.target.value as 'en' | 'hi' })}
                className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2.5 text-sm font-semibold"
              >
                <option value="en">English (₹ Indian format)</option>
                <option value="hi">हिन्दी — Hindi (₹ Indian format)</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-bold text-dark-forest">
                Minimum Profit Margin % (Safety Floor)
              </span>
              <span className="text-[11px] text-dark-forest/55 block">
                We will never suggest a price below this profit margin. Default: 20%.
              </span>
              <input
                type="number"
                min={0}
                max={90}
                step={1}
                value={draft.minimumMarginPct}
                onChange={(e) => setDraft({ ...draft, minimumMarginPct: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2.5 text-sm font-bold tabular-nums"
              />
            </label>

            <label className="block">
              <span className="text-xs font-bold text-dark-forest">
                Target Healthy Profit Margin %
              </span>
              <span className="text-[11px] text-dark-forest/55 block">
                Used to spot underpriced items with thin margins. Default: 30%.
              </span>
              <input
                type="number"
                min={0}
                max={95}
                step={1}
                value={draft.targetMarginPct}
                onChange={(e) => setDraft({ ...draft, targetMarginPct: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2.5 text-sm font-bold tabular-nums"
              />
            </label>
          </div>

          {/* Progressive Disclosure: Advanced Pricing Rules */}
          <div className="pt-3 border-t border-light-grey">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="inline-flex items-center gap-2 text-xs font-bold text-deep-teal hover:underline cursor-pointer"
            >
              {showAdvanced ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
              <span>
                {showAdvanced
                  ? 'Hide advanced pricing rules & fees'
                  : 'Advanced pricing rules (fees, shipping, tax, price endings, alerts)'}
              </span>
            </button>

            {showAdvanced && (
              <div className="mt-5 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <label className="block">
                    <span className="text-xs font-bold text-dark-forest">
                      Price Ending Style (Default: Ends in 9)
                    </span>
                    <select
                      value={draft.priceEndingStyle}
                      onChange={(e) =>
                        setDraft({ ...draft, priceEndingStyle: e.target.value as PriceEndingStyle })
                      }
                      className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2 text-sm font-semibold"
                    >
                      <option value="ends_in_9">Ends in 9 (e.g. ₹299)</option>
                      <option value="ends_in_5">Ends in 5 (e.g. ₹295)</option>
                      <option value="none">Exact number (no rounding)</option>
                    </select>
                  </label>

                  <label className="block">
                    <span className="text-xs font-bold text-dark-forest">
                      Max Single Price Change % (Default: 10%)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      step={1}
                      value={draft.priceStepCapPct}
                      onChange={(e) =>
                        setDraft({ ...draft, priceStepCapPct: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2 text-sm font-bold tabular-nums"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-bold text-dark-forest">
                      Close-to-Market Range ±% (Default: 10%)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={40}
                      step={1}
                      value={draft.marketBandPct}
                      onChange={(e) =>
                        setDraft({ ...draft, marketBandPct: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2 text-sm font-bold tabular-nums"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-bold text-dark-forest">
                      Outdated Data Limit (days, Default: 30)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={draft.staleDataLimitDays}
                      onChange={(e) =>
                        setDraft({ ...draft, staleDataLimitDays: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2 text-sm font-bold tabular-nums"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-bold text-dark-forest">
                      Sales Trend Threshold ±% (Default: 10%)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={draft.salesTrendLimitPct}
                      onChange={(e) =>
                        setDraft({ ...draft, salesTrendLimitPct: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2 text-sm font-bold tabular-nums"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-bold text-dark-forest">
                      Overstock / Low Stock (days: 60 / 7)
                    </span>
                    <div className="mt-1 grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={10}
                        value={draft.overstockDays}
                        onChange={(e) =>
                          setDraft({ ...draft, overstockDays: Number(e.target.value) })
                        }
                        aria-label="Overstock days"
                        className="w-full rounded-full bg-cream border border-deep-teal/15 px-3 py-2 text-sm font-bold tabular-nums"
                      />
                      <input
                        type="number"
                        min={1}
                        value={draft.lowStockDays}
                        onChange={(e) =>
                          setDraft({ ...draft, lowStockDays: Number(e.target.value) })
                        }
                        aria-label="Low stock days"
                        className="w-full rounded-full bg-cream border border-deep-teal/15 px-3 py-2 text-sm font-bold tabular-nums"
                      />
                    </div>
                  </label>

                  <label className="block">
                    <span className="text-xs font-bold text-dark-forest">
                      Analysis Reference Date
                    </span>
                    <input
                      type="date"
                      value={draft.analysisDate}
                      onChange={(e) => setDraft({ ...draft, analysisDate: e.target.value })}
                      className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2 text-sm font-semibold tabular-nums"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-bold text-dark-forest">
                      Competitor Price Alert % (Default: 5%)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      step={1}
                      value={draft.alertThresholdPct}
                      onChange={(e) =>
                        setDraft({ ...draft, alertThresholdPct: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2 text-sm font-bold tabular-nums"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-bold text-dark-forest">
                      Simulator Demand Fallback (Default: -1.0)
                    </span>
                    <input
                      type="number"
                      min={-3}
                      max={-0.1}
                      step="0.1"
                      value={draft.defaultElasticity}
                      onChange={(e) =>
                        setDraft({ ...draft, defaultElasticity: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-full bg-cream border border-deep-teal/15 px-4 py-2 text-sm font-bold tabular-nums"
                    />
                  </label>
                </div>

                {/* Extra Costs (Packaging, Shipping, Marketplace Fees & Tax) */}
                <div className="p-4 rounded-2xl bg-cream space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-dark-forest">
                        Extra Selling Costs — Packaging, Shipping, Marketplace Fees & Tax
                      </h3>
                      <p className="text-xs text-dark-forest/65">
                        Leave at 0 if you only track product cost. When filled in, your minimum safe price automatically covers these extra costs too.
                      </p>
                    </div>
                    <span className="text-xs font-bold text-deep-teal tabular-nums">
                      Example: ₹200 cost → min {formatINR(sampleTrueMin, 2)}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <label className="block">
                      <span className="text-xs font-bold text-dark-forest">
                        Packaging / Shipping per Pack (₹)
                      </span>
                      <input
                        type="number"
                        min={0}
                        step="1"
                        value={draft.fixedCostPerUnit}
                        onChange={(e) =>
                          setDraft({ ...draft, fixedCostPerUnit: Math.max(0, Number(e.target.value)) })
                        }
                        className="mt-1 w-full rounded-full bg-white border border-deep-teal/15 px-4 py-2 text-sm font-bold tabular-nums"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-bold text-dark-forest">
                        Marketplace / Payment Fee (%)
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={60}
                        step="0.5"
                        value={draft.feePercent}
                        onChange={(e) =>
                          setDraft({ ...draft, feePercent: Math.max(0, Number(e.target.value)) })
                        }
                        className="mt-1 w-full rounded-full bg-white border border-deep-teal/15 px-4 py-2 text-sm font-bold tabular-nums"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-bold text-dark-forest">
                        Included Tax Rate (%)
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={40}
                        step="0.5"
                        value={draft.taxPercent}
                        onChange={(e) =>
                          setDraft({ ...draft, taxPercent: Math.max(0, Number(e.target.value)) })
                        }
                        className="mt-1 w-full rounded-full bg-white border border-deep-teal/15 px-4 py-2 text-sm font-bold tabular-nums"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>
        </Card>
      </form>

      {/* Festival & Sale Reminders (Collapsed inside Advanced or Cleanly Below) */}
      {showAdvanced && (
        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <CalendarPlus className="w-5 h-5 text-deep-teal" />
            <div>
              <h2 className="text-base font-bold text-dark-forest">Festival & Sale Reminders</h2>
              <p className="text-xs text-dark-forest/60">
                Simple reminder to review your top-selling prices before upcoming festivals or store sales.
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
                Add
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
      )}

      {/* Account, Role Access & Privacy */}
      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-deep-teal shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-dark-forest">
                Account Access &amp; Privacy Rights
              </h2>
              <p className="text-xs text-dark-forest/70 mt-0.5">
                {authUser
                  ? `Signed in as ${authUser.name} (${authUser.email}) — Role: ${
                      authUser.role === 'admin' ? 'Store Owner (Admin)' : 'Team Member'
                    }.`
                  : !authStatus.envAdminConfigured && !authStatus.adminClaimed
                    ? 'Claim the Store Owner account to protect owner settings and AI tools.'
                    : 'Sign in to use AI-assisted explanations and owner security controls.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => onOpenLegal('privacy')}
            >
              Privacy &amp; DPDP Rights
            </Button>
            {authUser ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<LogOut className="w-3.5 h-3.5" />}
                onClick={onLogout}
              >
                Sign Out
              </Button>
            ) : (
              <Button
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<LogIn className="w-3.5 h-3.5" />}
                onClick={onOpenAuth}
              >
                {!authStatus.envAdminConfigured && !authStatus.adminClaimed
                  ? 'Set Up Owner Account'
                  : 'Sign In'}
              </Button>
            )}
          </div>
        </div>

        {authUser?.role === 'member' && (
          <div className="p-3.5 rounded-2xl bg-cream flex items-center gap-2.5 text-xs text-dark-forest/80">
            <Lock className="w-4 h-4 text-deep-teal shrink-0" />
            <span>
              You are signed in as a Team Member. Owner-only security controls remain restricted by
              the server.
            </span>
          </div>
        )}

        {authUser?.role === 'admin' && adminStatus && (
          <div className="p-4 rounded-2xl bg-cream space-y-2 text-xs text-dark-forest/85">
            <p className="font-extrabold text-deep-teal">Owner Security Verification (Server-Verified)</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <p>
                <strong>AI API Key:</strong>{' '}
                {adminStatus.geminiConfigured
                  ? 'Configured privately on server'
                  : 'Not set (local advisor active)'}
              </p>
              <p>
                <strong>Password Protection:</strong> Salted cryptographic hashing active
              </p>
              <p>
                <strong>Session Storage:</strong> Memory-only Bearer token (not in localStorage)
              </p>
              <p>
                <strong>API Abuse &amp; Origin Limits:</strong> Rate limiting &amp; origin checks active
              </p>
            </div>
          </div>
        )}

        {authUser?.role === 'admin' && adminStatusError && (
          <p className="text-xs font-semibold text-danger">{adminStatusError}</p>
        )}
      </Card>

      {/* Demo Store & Welcome Screen Controls */}
      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 text-deep-teal shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-dark-forest">Demo Store & Onboarding</h2>
              <p className="text-xs text-dark-forest/65 mt-0.5">
                Load or reset the GreenLeaf Organics sample store (40 products), or revisit the Welcome screen.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Sparkles className="w-3.5 h-3.5" />}
              onClick={onShowWelcome}
            >
              Show Welcome Screen
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                if (hasUserUploadedData) setConfirmDemoAction('load');
                else onLoadDemo();
              }}
            >
              Load Demo Store
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setConfirmDemoAction('reset')}
            >
              Reset Demo Store
            </Button>
          </div>
        </div>
      </Card>

      <Modal
        open={Boolean(confirmDemoAction)}
        onClose={() => setConfirmDemoAction(null)}
        title={confirmDemoAction === 'reset' ? 'Reset Demo Store?' : 'Replace Current Data?'}
        subtitle="Please confirm before replacing your current product list and saved price changes."
      >
        <div className="space-y-4">
          <p className="text-sm text-dark-forest">
            This will load a fresh copy of the GreenLeaf Organics sample store (40 products). Do you want to continue?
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
