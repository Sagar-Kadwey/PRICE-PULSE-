import React from 'react';
import {
  ArrowRight,
  Globe,
  Scale,
  ShieldCheck,
  Sparkles,
  Store,
  Upload,
} from 'lucide-react';
import { Language } from '../types/pricing';
import { t } from '../utils/format';
import { PricePulseLogo } from '../components/layout/AppShell';
import { Button } from '../components/ui/Primitives';

import { LegalDocTab } from './LegalPage';

interface WelcomePageProps {
  language: Language;
  onToggleLanguage: () => void;
  onAnalyseMyPrices: () => void;
  onUploadBusinessData: () => void;
  onExploreDemoStore: () => void;
  onOpenLegal: (tab: LegalDocTab) => void;
}

export const WelcomePage: React.FC<WelcomePageProps> = ({
  language,
  onToggleLanguage,
  onAnalyseMyPrices,
  onUploadBusinessData,
  onExploreDemoStore,
  onOpenLegal,
}) => {
  const steps = [
    {
      num: 1,
      icon: <Upload className="w-5 h-5 text-deep-teal" />,
      title: t(language, 'Step 1: Upload Products', 'चरण 1: उत्पाद अपलोड करें'),
      desc: t(
        language,
        'Add your product list with cost and selling prices — or try our sample store in one click.',
        'अपनी लागत और बिक्री कीमत की सूची जोड़ें — या एक क्लिक में डेमो स्टोर देखें।'
      ),
    },
    {
      num: 2,
      icon: <Scale className="w-5 h-5 text-deep-teal" />,
      title: t(language, 'Step 2: Compare Market Prices', 'चरण 2: बाज़ार कीमतों से तुलना'),
      desc: t(
        language,
        'We automatically match similar products and pack sizes across the market for a fair comparison.',
        'हम सही तुलना के लिए बाज़ार में समान उत्पादों और पैक साइज़ का स्वतः मिलान करते हैं।'
      ),
    },
    {
      num: 3,
      icon: <Sparkles className="w-5 h-5 text-deep-teal" />,
      title: t(language, 'Step 3: Get Price Advice', 'चरण 3: स्पष्ट मूल्य सलाह पाएं'),
      desc: t(
        language,
        'See which items are too high, too low, or already good — with safe profit protection built in.',
        'जानें कौन सी कीमत ज़्यादा, कम या बिल्कुल सही है — सुरक्षित मुनाफ़े की गारंटी के साथ।'
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-deep-teal flex flex-col">
      <a href="#main-content" className="pp-skip-link">
        {t(language, 'Skip to main content', 'मुख्य सामग्री पर जाएं')}
      </a>
      {/* Calm Minimal Top Header */}
      <header className="px-6 sm:px-10 py-5 flex items-center justify-between max-w-6xl w-full mx-auto">
        <PricePulseLogo />
        <button
          type="button"
          onClick={onToggleLanguage}
          aria-label="Switch language"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/12 hover:bg-white/20 text-xs font-bold text-white cursor-pointer"
        >
          <Globe className="w-3.5 h-3.5 text-olive" />
          <span>{language === 'en' ? 'EN / हिं' : 'हिं / EN'}</span>
        </button>
      </header>

      {/* Main Welcome Canvas */}
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 bg-cream rounded-t-[36px] px-5 sm:px-10 py-10 sm:py-14 flex items-center justify-center focus:outline-none"
      >
        <div className="max-w-4xl w-full mx-auto space-y-10">
          {/* Hero Centerpiece */}
          <div className="text-center space-y-5 max-w-2xl mx-auto">
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-dark-forest leading-tight">
              {t(language, 'Welcome to Price Pulse', 'Price Pulse में आपका स्वागत है')}
            </h1>
            <p className="text-base sm:text-xl text-dark-forest/70 leading-relaxed">
              {t(
                language,
                'Find the right price for your products and protect your profits.',
                'अपने उत्पादों की सही कीमत जानें और अपना मुनाफ़ा सुरक्षित रखें।'
              )}
            </p>

            {/* One Prominent Primary CTA */}
            <div className="pt-2">
              <Button
                variant="primary"
                size="lg"
                onClick={onAnalyseMyPrices}
                rightIcon={<ArrowRight className="w-4 h-4" />}
                className="px-8 py-4 text-base shadow-md"
              >
                {t(language, 'Analyse My Prices', 'मेरी कीमतों का विश्लेषण करें')}
              </Button>
            </div>
          </div>

          {/* Two Clear Getting-Started Choices */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <button
              type="button"
              onClick={onUploadBusinessData}
              className="pp-card p-6 sm:p-7 text-left hover:-translate-y-0.5 transition-all cursor-pointer group border border-transparent hover:border-deep-teal/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-teal"
            >
              <div className="w-12 h-12 rounded-2xl bg-cream flex items-center justify-center text-deep-teal mb-4 group-hover:bg-deep-teal group-hover:text-white transition-colors">
                <Upload className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-extrabold text-dark-forest">
                {t(language, 'Upload My Business Data', 'अपना बिज़नेस डेटा अपलोड करें')}
              </h2>
              <p className="text-sm text-dark-forest/65 mt-1.5 leading-relaxed">
                {t(
                  language,
                  'Upload your product list CSV and sales history. Takes less than 2 minutes.',
                  'अपने उत्पादों और बिक्री की CSV फ़ाइल अपलोड करें। इसमें 2 मिनट से भी कम लगते हैं।'
                )}
              </p>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-deep-teal mt-4 group-hover:translate-x-0.5 transition-transform">
                {t(language, 'Start upload', 'अपलोड शुरू करें')}
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={onExploreDemoStore}
              className="pp-card p-6 sm:p-7 text-left hover:-translate-y-0.5 transition-all cursor-pointer group border border-transparent hover:border-olive/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-teal"
            >
              <div className="w-12 h-12 rounded-2xl bg-olive/20 flex items-center justify-center text-deep-teal mb-4 group-hover:bg-olive transition-colors">
                <Store className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-extrabold text-dark-forest">
                {t(language, 'Explore Demo Store', 'डेमो स्टोर देखें')}
              </h2>
              <p className="text-sm text-dark-forest/65 mt-1.5 leading-relaxed">
                {t(
                  language,
                  'Try Price Pulse right away with GreenLeaf Organics (40 sample products & market prices).',
                  'GreenLeaf Organics के 40 नमूना उत्पादों के साथ तुरंत Price Pulse आज़माएँ।'
                )}
              </p>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-brand mt-4 group-hover:translate-x-0.5 transition-transform">
                {t(language, 'Open GreenLeaf Organics', 'GreenLeaf Organics खोलें')}
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          </div>

          {/* Simple 3-Step Progress Indicator Explained in Plain Language */}
          <div className="bg-white rounded-[24px] p-6 sm:p-7 shadow-sm">
            <p className="text-xs font-bold text-dark-forest/55 mb-5 text-center sm:text-left">
              {t(language, 'How it works — in 3 simple steps', 'यह कैसे काम करता है — 3 आसान चरणों में')}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {steps.map((s) => (
                <div key={s.num} className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-2xl bg-cream flex items-center justify-center shrink-0">
                    {s.icon}
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-extrabold text-dark-forest">{s.title}</h3>
                    <p className="text-xs text-dark-forest/65 leading-relaxed">{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Trust & Legal Footer */}
          <footer className="space-y-3 pt-2 border-t border-deep-teal/10">
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-dark-forest/75 text-center">
              <ShieldCheck className="w-4 h-4 text-emerald-brand shrink-0" />
              <span>
                {t(
                  language,
                  'Your prices never change automatically. Every suggestion protects your minimum profit margin.',
                  'आपकी कीमतें कभी अपने आप नहीं बदलतीं। हर सुझाव आपके न्यूनतम मुनाफ़े की रक्षा करता है।'
                )}
              </span>
            </div>
            <nav
              aria-label="Legal and compliance links"
              className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-xs text-dark-forest/75"
            >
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
                Terms &amp; Conditions
              </button>
              <button
                type="button"
                onClick={() => onOpenLegal('cookies')}
                className="font-semibold hover:text-deep-teal underline underline-offset-2 cursor-pointer"
              >
                Cookie Policy
              </button>
              <button
                type="button"
                onClick={() => onOpenLegal('refunds')}
                className="font-semibold hover:text-deep-teal underline underline-offset-2 cursor-pointer"
              >
                Refund Policy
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
        </div>
      </main>
    </div>
  );
};
