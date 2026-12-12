import React, { useState } from 'react';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  FileBarChart2,
  Globe,
  Info,
  LayoutDashboard,
  MessageCircle,
  Package,
  RefreshCw,
  Scale,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { DashboardSummary, Language, Settings } from '../../types/pricing';
import { formatINR, t } from '../../utils/format';
import { DemoStepItem, StepBar } from '../ui/VisualMeters';
import { IconButton } from '../ui/Primitives';

export type PageId =
  | 'overview'
  | 'products'
  | 'market'
  | 'recommendations'
  | 'simulator'
  | 'reports'
  | 'compliance'
  | 'settings';

interface AppShellProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  settings: Settings;
  summary: DashboardSummary;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onRefreshAnalysis: () => void;
  onToggleLanguage: () => void;
  onOpenAssistant: () => void;
  demoSteps: DemoStepItem[];
  isRefreshing: boolean;
  children: React.ReactNode;
}

const PricePulseLogo: React.FC<{ collapsed?: boolean }> = ({ collapsed = false }) => (
  <div className="flex items-center gap-3 min-w-0">
    <svg
      width="36"
      height="36"
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="12" fill="#102D2A" />
      <path
        d="M9 24.5C9 16.5 14.5 10.5 25.5 9.5C25.5 19.5 20.5 25.5 12 25.5"
        stroke="#91A83D"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11 23L16 18.5L19.5 21L25 14.5"
        stroke="#F8F7F0"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="25" cy="14.5" r="2.2" fill="#91A83D" />
    </svg>
    {!collapsed && (
      <span className="text-base font-extrabold tracking-tight text-white whitespace-nowrap truncate">
        PRICE PULSE
      </span>
    )}
  </div>
);

export const AppShell: React.FC<AppShellProps> = ({
  activePage,
  onNavigate,
  settings,
  summary,
  searchQuery,
  onSearchChange,
  onRefreshAnalysis,
  onToggleLanguage,
  onOpenAssistant,
  demoSteps,
  isRefreshing,
  children,
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const lang: Language = settings.language;

  const navItems: { id: PageId; label: string; icon: React.ReactNode; count?: number }[] = [
    {
      id: 'overview',
      label: t(lang, 'Overview', 'ओवरव्यू'),
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'products',
      label: t(lang, 'My Products', 'मेरे उत्पाद'),
      icon: <Package className="w-4 h-4 shrink-0" />,
      count: summary.totalProducts,
    },
    {
      id: 'market',
      label: t(lang, 'Market Intel', 'बाज़ार डेटा'),
      icon: <Scale className="w-4 h-4 shrink-0" />,
      count: summary.needsReviewMatchCount > 0 ? summary.needsReviewMatchCount : undefined,
    },
    {
      id: 'recommendations',
      label: t(lang, 'Recommendations', 'सुझाव'),
      icon: <Sparkles className="w-4 h-4 shrink-0" />,
      count: summary.overpricedCount + summary.underpricedCount,
    },
    {
      id: 'simulator',
      label: t(lang, 'Price Simulator', 'प्राइस सिम्युलेटर'),
      icon: <SlidersHorizontal className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'reports',
      label: t(lang, 'Reports', 'रिपोर्ट्स'),
      icon: <FileBarChart2 className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'compliance',
      label: t(lang, 'Data & Compliance', 'डेटा व अनुपालन'),
      icon: <ShieldCheck className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'settings',
      label: t(lang, 'Settings', 'सेटिंग्स'),
      icon: <SettingsIcon className="w-4 h-4 shrink-0" />,
    },
  ];

  const mobileNavIds: PageId[] = ['overview', 'products', 'market', 'recommendations', 'simulator'];

  const businessInitials = settings.businessName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

  return (
    <div className="min-h-screen bg-deep-teal flex flex-col md:flex-row">
      {/* Desktop Left Sidebar */}
      <aside
        className={`hidden md:flex flex-col justify-between bg-deep-teal text-white shrink-0 transition-all duration-200 py-5 px-3 ${
          sidebarCollapsed ? 'w-[80px]' : 'w-[248px]'
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2 px-2 mb-7">
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive rounded-xl"
            >
              <PricePulseLogo collapsed={sidebarCollapsed} />
            </button>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="w-8 h-8 rounded-full bg-dark-forest/80 hover:bg-dark-forest text-white/80 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
            >
              {sidebarCollapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          </div>

          <nav aria-label="Main navigation" className="flex flex-col gap-1.5">
            {navItems.map((item) => {
              const active = item.id === activePage;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-full text-sm font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive ${
                    active
                      ? 'bg-cream text-deep-teal shadow-sm'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    {item.icon}
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!sidebarCollapsed && item.count !== undefined && item.count > 0 && (
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                        active ? 'bg-deep-teal/12 text-deep-teal' : 'bg-white/12 text-white/90'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom quick card inside sidebar */}
        {!sidebarCollapsed && (
          <div className="bg-dark-forest rounded-[20px] p-4 mt-6">
            <div className="flex items-center justify-between text-xs text-white/75">
              <span>{t(lang, 'Guardrail Floor', 'गार्डरेल सुरक्षा')}</span>
              <span className="font-bold text-olive tabular-nums">{settings.minimumMarginPct}%</span>
            </div>
            <div className="flex items-center justify-between text-xs text-white/75 mt-2">
              <span>{t(lang, 'Compliance', 'अनुपालन')}</span>
              <span className="font-bold text-white tabular-nums">
                {summary.guardrailCompliancePct}%
              </span>
            </div>
          </div>
        )}
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header Band in Deep Teal */}
        <header className="bg-deep-teal text-white px-4 sm:px-6 lg:px-8 pt-4 pb-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Greeting & Business Name */}
            <div className="flex items-center gap-3 min-w-0">
              <div className="md:hidden">
                <PricePulseLogo collapsed />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-white/70 truncate">
                  {t(lang, 'Welcome back,', 'वापसी पर स्वागत है,')}
                </p>
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white truncate">
                  {settings.businessName}
                </h1>
              </div>
            </div>

            {/* Search Pill */}
            <div className="order-3 lg:order-2 w-full lg:w-80 xl:w-96 relative">
              <Search className="w-4 h-4 text-dark-forest/50 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  if (activePage !== 'products' && e.target.value.trim().length > 0) {
                    onNavigate('products');
                  }
                }}
                placeholder={t(lang, 'Search products...', 'उत्पाद खोजें...')}
                aria-label="Search products"
                className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white text-dark-forest placeholder:text-dark-forest/45 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-olive"
              />
            </div>

            {/* Right Controls */}
            <div className="order-2 lg:order-3 flex items-center gap-2 sm:gap-2.5 shrink-0">
              {/* Analysis Date Chip */}
              <span className="hidden sm:inline-flex items-center px-3.5 py-2 rounded-full bg-dark-forest text-xs font-semibold text-white/85 tabular-nums whitespace-nowrap">
                {t(lang, 'Analysis:', 'तिथि:')} {settings.analysisDate}
              </span>

              {/* Language Switch (English / Hindi) */}
              <button
                type="button"
                onClick={onToggleLanguage}
                aria-label="Switch language between English and Hindi"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/12 hover:bg-white/20 text-xs font-bold text-white cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive"
              >
                <Globe className="w-3.5 h-3.5 text-olive" />
                <span>{lang === 'en' ? 'EN / हिं' : 'हिं / EN'}</span>
              </button>

              {/* Notification Bell (Competitor Price Alerts Popover) */}
              <div className="relative">
                <IconButton
                  variant="light"
                  label="Competitor price alerts"
                  onClick={() => setAlertsOpen((v) => !v)}
                >
                  <Bell className="w-4 h-4" />
                  {summary.alerts.length > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-brand text-dark-forest text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                      {summary.alerts.length}
                    </span>
                  )}
                </IconButton>

                {alertsOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white text-dark-forest rounded-[22px] pp-shadow-float z-40 overflow-hidden border border-light-grey">
                    <div className="px-4 py-3 bg-cream flex items-center justify-between border-b border-light-grey">
                      <span className="text-xs font-bold text-dark-forest">
                        {t(lang, 'Competitor Price Change Alerts', 'प्रतिस्पर्धी मूल्य परिवर्तन अलर्ट')}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setAlertsOpen(false);
                          onNavigate('market');
                        }}
                        className="text-xs font-bold text-deep-teal hover:underline cursor-pointer"
                      >
                        {t(lang, 'View all', 'सभी देखें')}
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-light-grey">
                      {summary.alerts.length === 0 ? (
                        <p className="p-4 text-xs text-dark-forest/65">
                          No competitor price moves above {settings.alertThresholdPct}% threshold.
                        </p>
                      ) : (
                        summary.alerts.slice(0, 5).map((al) => (
                          <div key={al.id} className="p-3.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-dark-forest truncate">
                                {al.product_name}
                              </span>
                              <span
                                className={`font-extrabold tabular-nums shrink-0 ${
                                  al.change_pct < 0 ? 'text-danger' : 'text-emerald-brand'
                                }`}
                              >
                                {al.change_pct > 0 ? '+' : ''}
                                {al.change_pct}%
                              </span>
                            </div>
                            <p className="text-dark-forest/70 mt-1">
                              {al.competitor_name}: {formatINR(al.old_price)} ({al.old_date}) →{' '}
                              {formatINR(al.new_price)} ({al.new_date})
                            </p>
                            <p className="text-dark-forest/55 mt-1 leading-snug">
                              {lang === 'hi' ? al.position_effect_hi : al.position_effect}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Refresh Analysis Olive Circle Button */}
              <IconButton
                variant="olive"
                label="Refresh analysis"
                onClick={onRefreshAnalysis}
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              </IconButton>

              {/* Business Profile Avatar */}
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                title={`${settings.businessName} settings`}
                className="w-10 h-10 rounded-full bg-cream text-deep-teal font-extrabold text-xs flex items-center justify-center shrink-0 cursor-pointer hover:ring-2 hover:ring-olive transition-all"
              >
                {businessInitials || 'GL'}
              </button>
            </div>
          </div>
        </header>

        {/* Cream Rounded Workspace Container */}
        <main className="flex-1 bg-cream md:rounded-tl-[32px] px-4 sm:px-6 lg:px-8 pt-5 pb-28 md:pb-10 flex flex-col gap-5 min-w-0">
          {/* Demo Data Mode Banner */}
          {summary.isDemoDataMode && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-deep-teal/8 text-deep-teal text-xs font-semibold">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 shrink-0 text-deep-teal" />
                <span>
                  {t(
                    lang,
                    'Demo data mode: competitor prices are synthetic.',
                    'डेमो डेटा मोड: प्रतिस्पर्धी कीमतें सिंथेटिक (उदाहरण) हैं।'
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('compliance')}
                className="underline font-bold hover:text-dark-forest cursor-pointer"
              >
                {t(lang, 'View Data Sources', 'डेटा स्रोत देखें')}
              </button>
            </div>
          )}

          {/* Guided 6-Step Demo Bar */}
          <StepBar
            steps={demoSteps}
            activePage={activePage}
            onSelectStep={(p) => onNavigate(p as PageId)}
          />

          {/* Active Page Content */}
          <div className="flex-1 min-w-0">{children}</div>

          {/* Non-coordination Footer Note on Every Page */}
          <footer className="mt-6 pt-4 border-t border-deep-teal/10 flex flex-wrap items-center justify-between gap-2 text-xs text-dark-forest/60">
            <span>
              {t(
                lang,
                'Advice is for your own prices only. Price Pulse does not help businesses coordinate prices.',
                'यह सलाह केवल आपकी अपनी कीमतों के लिए है। Price Pulse व्यवसायों को कीमतों का समन्वय करने में मदद नहीं करता।'
              )}
            </span>
            <span className="tabular-nums">
              {settings.businessName} · {t(lang, 'Deterministic Engine', 'निर्धारित गणना इंजन')}
            </span>
          </footer>
        </main>
      </div>

      {/* Floating Circular Olive Button: Ask Price Pulse */}
      <button
        type="button"
        onClick={onOpenAssistant}
        aria-label="Open Ask Price Pulse assistant"
        title={t(lang, 'Ask Price Pulse', 'Price Pulse से पूछें')}
        className="fixed bottom-20 md:bottom-6 right-5 z-40 w-14 h-14 rounded-full bg-olive text-dark-forest pp-shadow-float flex items-center justify-center hover:scale-105 transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-teal focus-visible:ring-offset-2"
      >
        <MessageCircle className="w-6 h-6" />
      </button>

      {/* Mobile Floating Pill Bottom Navigation (< 768px) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-3 left-3 right-3 z-40 bg-deep-teal/95 backdrop-blur-md text-white rounded-full px-2 py-2 pp-shadow-float flex items-center justify-around"
      >
        {navItems
          .filter((n) => mobileNavIds.includes(n.id))
          .map((item) => {
            const active = item.id === activePage;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  active ? 'bg-cream text-deep-teal' : 'text-white/80'
                }`}
              >
                {item.icon}
                {active && <span className="truncate max-w-[80px]">{item.label}</span>}
              </button>
            );
          })}
      </nav>
    </div>
  );
};
