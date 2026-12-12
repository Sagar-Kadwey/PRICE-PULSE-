import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileBarChart2,
  Globe,
  Home,
  Info,
  LogIn,
  LogOut,
  MessageCircle,
  MoreHorizontal,
  Package,
  RefreshCw,
  Scale,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Upload,
} from 'lucide-react';
import { DashboardSummary, Language, Settings } from '../../types/pricing';
import { t } from '../../utils/format';
import { IconButton } from '../ui/Primitives';
import { AuthUser } from '../modals/AuthModal';
import { LegalDocTab } from '../../pages/LegalPage';

export type PageId =
  | 'home'
  | 'products'
  | 'advice'
  | 'settings'
  | 'upload'
  | 'simulator'
  | 'market'
  | 'reports'
  | 'compliance'
  | 'legal';

interface AppShellProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onOpenLegal: (tab: LegalDocTab) => void;
  settings: Settings;
  summary: DashboardSummary;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onRefreshAnalysis: () => void;
  onToggleLanguage: () => void;
  onOpenAssistant: () => void;
  authUser: AuthUser | null;
  onOpenAuth: () => void;
  onLogout: () => void;
  isRefreshing: boolean;
  children: React.ReactNode;
}

export const PricePulseLogo: React.FC<{ collapsed?: boolean }> = ({ collapsed = false }) => (
  <div className="flex items-center gap-3 min-w-0">
    <svg
      width="36"
      height="36"
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      role="img"
      aria-label="PRICE PULSE logo"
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
  onOpenLegal,
  settings,
  summary,
  searchQuery,
  onSearchChange,
  onRefreshAnalysis,
  onToggleLanguage,
  onOpenAssistant,
  authUser,
  onOpenAuth,
  onLogout,
  isRefreshing,
  children,
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [moreExpanded, setMoreExpanded] = useState(
    ['upload', 'simulator', 'market', 'reports', 'compliance', 'legal'].includes(activePage)
  );
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const lang: Language = settings.language;

  const primaryNav: { id: PageId; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: 'home',
      label: t(lang, 'Home', 'होम'),
      icon: <Home className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'products',
      label: t(lang, 'My Products', 'मेरे उत्पाद'),
      icon: <Package className="w-4 h-4 shrink-0" />,
      badge: summary.totalProducts > 0 ? summary.totalProducts : undefined,
    },
    {
      id: 'advice',
      label: t(lang, 'Price Advice', 'मूल्य सलाह'),
      icon: <Sparkles className="w-4 h-4 shrink-0" />,
      badge:
        summary.overpricedCount + summary.underpricedCount > 0
          ? summary.overpricedCount + summary.underpricedCount
          : undefined,
    },
    {
      id: 'settings',
      label: t(lang, 'Settings', 'सेटिंग्स'),
      icon: <SettingsIcon className="w-4 h-4 shrink-0" />,
    },
  ];

  const moreNav: { id: PageId; label: string; icon: React.ReactNode }[] = [
    {
      id: 'upload',
      label: t(lang, 'Upload Data', 'डेटा अपलोड'),
      icon: <Upload className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'simulator',
      label: t(lang, 'What-If Simulator', 'प्राइस सिम्युलेटर'),
      icon: <SlidersHorizontal className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'market',
      label: t(lang, 'Market & Matching', 'बाज़ार तुलना'),
      icon: <Scale className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'reports',
      label: t(lang, 'Reports & Export', 'रिपोर्ट्स व एक्सपोर्ट'),
      icon: <FileBarChart2 className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'compliance',
      label: t(lang, 'Data Sources', 'डेटा स्रोत'),
      icon: <ShieldCheck className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'legal',
      label: t(lang, 'Legal & Privacy', 'कानूनी व गोपनीयता'),
      icon: <Info className="w-4 h-4 shrink-0" />,
    },
  ];

  const isMorePageActive = moreNav.some((m) => m.id === activePage);

  return (
    <div className="min-h-screen bg-deep-teal flex flex-col md:flex-row">
      <a href="#main-content" className="pp-skip-link">
        {t(lang, 'Skip to main content', 'मुख्य सामग्री पर जाएं')}
      </a>
      {/* Clean 4-item Desktop Sidebar + Optional More Group */}
      <aside
        className={`hidden md:flex flex-col justify-between bg-deep-teal text-white shrink-0 transition-all duration-200 py-5 px-3.5 ${
          sidebarCollapsed ? 'w-[80px]' : 'w-[244px]'
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2 px-1.5 mb-8">
            <button
              type="button"
              onClick={() => onNavigate('home')}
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

          {/* 4 Primary Navigation Options */}
          <nav aria-label="Primary navigation" className="flex flex-col gap-1.5">
            {primaryNav.map((item) => {
              const active = item.id === activePage;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`flex items-center justify-between gap-3 px-4 py-3 rounded-full text-sm font-bold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive ${
                    active
                      ? 'bg-cream text-deep-teal shadow-sm'
                      : 'text-white/85 hover:bg-white/10 hover:text-white'
                  } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    {item.icon}
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!sidebarCollapsed && item.badge !== undefined && (
                    <span
                      className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full tabular-nums ${
                        active ? 'bg-deep-teal/12 text-deep-teal' : 'bg-white/14 text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Optional "More" Section (Progressive Disclosure) */}
          <div className="mt-6 pt-5 border-t border-white/10">
            <button
              type="button"
              aria-expanded={moreExpanded}
              onClick={() => {
                if (sidebarCollapsed) {
                  setSidebarCollapsed(false);
                  setMoreExpanded(true);
                } else {
                  setMoreExpanded((v) => !v);
                }
              }}
              className={`w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                isMorePageActive && !moreExpanded
                  ? 'bg-white/15 text-white'
                  : 'text-white/75 hover:text-white hover:bg-white/10'
              } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
            >
              <span className="flex items-center gap-2.5">
                <MoreHorizontal className="w-4 h-4 shrink-0" />
                {!sidebarCollapsed && <span>{t(lang, 'More Tools', 'अन्य टूल')}</span>}
              </span>
              {!sidebarCollapsed && (
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${moreExpanded ? 'rotate-180' : ''}`}
                />
              )}
            </button>

            {!sidebarCollapsed && moreExpanded && (
              <div className="mt-1.5 flex flex-col gap-1 pl-2">
                {moreNav.map((item) => {
                  const active = item.id === activePage;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigate(item.id)}
                      className={`flex items-center gap-2.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                        active
                          ? 'bg-cream text-deep-teal shadow-sm'
                          : 'text-white/75 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {item.icon}
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Calm Profit Protection Note */}
        {!sidebarCollapsed && (
          <div className="bg-dark-forest rounded-[20px] p-4 mt-6 space-y-1.5">
            <p className="text-[11px] font-semibold text-white/65">
              {t(lang, 'Minimum Profit Safety', 'न्यूनतम मुनाफ़ा सुरक्षा')}
            </p>
            <p className="text-sm font-extrabold text-olive tabular-nums">
              {settings.minimumMarginPct}% {t(lang, 'floor active', 'सुरक्षा सक्रिय')}
            </p>
            <p className="text-[11px] text-white/60 leading-snug">
              {t(
                lang,
                'Suggestions never drop below your minimum margin.',
                'सुझाव कभी आपके न्यूनतम मार्जिन से नीचे नहीं जाते।'
              )}
            </p>
          </div>
        )}
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Top Header Band */}
        <header className="bg-deep-teal text-white px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="md:hidden">
                <PricePulseLogo collapsed />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-white/70 truncate">{settings.businessName}</p>
                <p className="text-sm font-bold text-white truncate">
                  {t(lang, 'Simple Pricing Advisor', 'सरल मूल्य सलाहकार')}
                </p>
              </div>
            </div>

            {/* Clean Search Pill */}
            <div className="order-3 lg:order-2 w-full lg:w-80 relative">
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
                placeholder={t(lang, 'Search your products...', 'अपना उत्पाद खोजें...')}
                aria-label="Search your products"
                className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white text-dark-forest placeholder:text-dark-forest/45 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-olive"
              />
            </div>

            {/* Minimal Right Actions */}
            <div className="order-2 lg:order-3 flex items-center gap-2 shrink-0">
              {authUser ? (
                <div className="flex items-center gap-1.5">
                  <span
                    className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-dark-forest text-xs font-bold text-white/95"
                    title={`${authUser.name} (${authUser.email})`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-olive" />
                    <span className="max-w-[110px] truncate">{authUser.name}</span>
                    <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-white/15 text-olive">
                      {authUser.role === 'admin' ? 'Owner' : 'Member'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={onLogout}
                    aria-label="Sign out"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/12 hover:bg-white/20 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{t(lang, 'Sign Out', 'लॉग आउट')}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  aria-label="Sign in to account"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/14 hover:bg-white/24 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5 text-olive" />
                  <span>{t(lang, 'Sign In', 'साइन इन')}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onToggleLanguage}
                aria-label="Switch language"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/12 hover:bg-white/20 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              >
                <Globe className="w-3.5 h-3.5 text-olive" />
                <span>{lang === 'en' ? 'EN / हिं' : 'हिं / EN'}</span>
              </button>

              <IconButton variant="olive" label="Refresh prices" onClick={onRefreshAnalysis}>
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              </IconButton>
            </div>
          </div>
        </header>

        {/* Warm Cream Rounded Workspace */}
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 bg-cream md:rounded-tl-[32px] px-4 sm:px-6 lg:px-10 pt-6 pb-28 md:pb-10 flex flex-col gap-6 min-w-0 focus:outline-none"
        >
          {/* Subtle Demo Notice (only when using synthetic demo data) */}
          {summary.isDemoDataMode && summary.totalProducts > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-deep-teal/7 text-deep-teal text-xs font-semibold">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 shrink-0" />
                <span>
                  {t(
                    lang,
                    'Demo store active: showing GreenLeaf Organics with synthetic market prices.',
                    'डेमो स्टोर सक्रिय: GreenLeaf Organics और सिंथेटिक बाज़ार कीमतें दिखाई जा रही हैं।'
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('upload')}
                className="underline font-bold hover:text-dark-forest cursor-pointer"
              >
                {t(lang, 'Upload your own data', 'अपना डेटा अपलोड करें')}
              </button>
            </div>
          )}

          {/* Page Content */}
          <div className="flex-1 min-w-0 max-w-6xl w-full mx-auto">{children}</div>

          {/* Calm Footer Note & Legal Links */}
          <footer className="mt-8 pt-4 border-t border-deep-teal/12 max-w-6xl w-full mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-dark-forest/75">
            <span>
              {t(
                lang,
                'Advice is for your own prices only. Price Pulse does not help businesses coordinate prices.',
                'यह सलाह केवल आपकी अपनी कीमतों के लिए है। Price Pulse व्यवसायों को कीमतों का समन्वय करने में मदद नहीं करता।'
              )}
            </span>
            <nav aria-label="Legal and compliance links" className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <button
                type="button"
                onClick={() => onOpenLegal('privacy')}
                className="font-semibold hover:text-deep-teal underline underline-offset-2 cursor-pointer"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => onOpenLegal('terms')}
                className="font-semibold hover:text-deep-teal underline underline-offset-2 cursor-pointer"
              >
                Terms
              </button>
              <button
                type="button"
                onClick={() => onOpenLegal('cookies')}
                className="font-semibold hover:text-deep-teal underline underline-offset-2 cursor-pointer"
              >
                Cookies
              </button>
              <button
                type="button"
                onClick={() => onOpenLegal('refunds')}
                className="font-semibold hover:text-deep-teal underline underline-offset-2 cursor-pointer"
              >
                Refunds
              </button>
              <button
                type="button"
                onClick={() => onOpenLegal('business')}
                className="font-semibold hover:text-deep-teal underline underline-offset-2 cursor-pointer"
              >
                Business Details
              </button>
            </nav>
          </footer>
        </main>
      </div>

      {/* Floating Ask Price Pulse Helper Button */}
      <button
        type="button"
        onClick={onOpenAssistant}
        aria-label="Ask Price Pulse"
        title={t(lang, 'Ask Price Pulse', 'Price Pulse से पूछें')}
        className="fixed bottom-20 md:bottom-6 right-5 z-40 px-4 h-12 rounded-full bg-olive text-dark-forest font-bold text-xs pp-shadow-float flex items-center gap-2 hover:brightness-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-teal"
      >
        <MessageCircle className="w-4 h-4" />
        <span className="hidden sm:inline">{t(lang, 'Ask Price Pulse', 'सवाल पूछें')}</span>
      </button>

      {/* Mobile More Popover */}
      {mobileMoreOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-dark-forest/45 flex items-end p-4"
          onClick={() => setMobileMoreOpen(false)}
        >
          <div
            className="w-full bg-white rounded-[24px] p-4 space-y-1.5 pp-shadow-float mb-16"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs font-bold text-dark-forest/55 px-3 py-1">
              {t(lang, 'More Tools', 'अन्य टूल')}
            </p>
            {moreNav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  setMobileMoreOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold cursor-pointer ${
                  activePage === item.id
                    ? 'bg-deep-teal text-white'
                    : 'text-dark-forest hover:bg-cream'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Mobile Floating Pill Bottom Nav: 4 Primary + More */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-3 left-3 right-3 z-40 bg-deep-teal/95 backdrop-blur-md text-white rounded-full px-2 py-2 pp-shadow-float flex items-center justify-around"
      >
        {primaryNav.map((item) => {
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
              {active && <span className="truncate max-w-[74px]">{item.label}</span>}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMoreOpen((v) => !v)}
          aria-label="More tools"
          className={`flex items-center gap-1 px-3 py-2 rounded-full text-xs font-bold cursor-pointer ${
            isMorePageActive ? 'bg-cream text-deep-teal' : 'text-white/80'
          }`}
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>
      </nav>
    </div>
  );
};
