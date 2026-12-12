import React, { useState } from 'react';
import { Bot, Send, Sparkles } from 'lucide-react';
import { DashboardSummary, ProductAnalysis, Settings } from '../../types/pricing';
import { answerAssistantDeterministically } from '../../engine/pricingEngine';
import { t } from '../../utils/format';
import { Button, Drawer } from '../ui/Primitives';

interface AskAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  analyses: ProductAnalysis[];
  summary: DashboardSummary;
  settings: Settings;
  authToken: string | null;
  onOpenAuth: () => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  sourceLabel?: string;
}

const SUGGESTED_QUESTIONS_EN = [
  'Which products are priced too high?',
  'Which products have the lowest profit margins?',
  'What should I review first today?',
  'Why should I raise prices on some items?',
  'What happens if I raise all prices by 5%?',
];

const SUGGESTED_QUESTIONS_HI = [
  'कौन से उत्पाद बहुत महंगे हैं और क्यों?',
  'सबसे कम मुनाफ़े वाले उत्पाद कौन से हैं?',
  'आज मुझे सबसे पहले क्या देखना चाहिए?',
  'कुछ उत्पादों की कीमत क्यों बढ़ाएं?',
  'अगर सभी कीमतें 5% बढ़ जाएं तो क्या होगा?',
];

export const AskAssistantDrawer: React.FC<AskAssistantDrawerProps> = ({
  open,
  onClose,
  analyses,
  summary,
  settings,
  authToken,
  onOpenAuth,
}) => {
  const lang = settings.language;
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text:
        lang === 'hi'
          ? 'नमस्ते! मैं Price Pulse सहायक हूँ। मैं केवल आपके स्टोर के वास्तविक डेटा के आधार पर आसान भाषा में जवाब देता हूँ। नीचे दिए गए किसी भी सवाल पर क्लिक करें या अपना प्रश्न पूछें।'
          : 'Hi! I am your Price Pulse helper. I answer using only your real store prices and margins in plain language — never guessing numbers. Tap a question below or ask me anything.',
      sourceLabel: 'Based on your store data',
    },
  ]);

  const buildGroundedSnapshot = () => {
    const overpriced = analyses
      .filter((a) => a.recommendation.status === 'OVERPRICED')
      .map((a) => ({
        name: a.product.product_name,
        price: a.product.selling_price,
        cost: a.product.cost_price,
        marginPct: a.grossMarginPct,
        marketPackPrice: a.marketPackPrice,
        gapPct: a.priceGapPct,
        salesTrend: `${a.salesTrendLabel} (${a.salesTrendPct}%/mo)`,
        recommendedPrice: a.recommendation.recommendedPrice,
        projectedMarginPct: a.recommendation.projectedMarginPct,
        minAllowedPrice: a.minAllowedPrice,
        confidence: a.recommendation.confidence.level,
      }));

    const underpriced = analyses
      .filter((a) => a.recommendation.status === 'UNDERPRICED')
      .map((a) => ({
        name: a.product.product_name,
        price: a.product.selling_price,
        cost: a.product.cost_price,
        marginPct: a.grossMarginPct,
        marketPackPrice: a.marketPackPrice,
        gapPct: a.priceGapPct,
        recommendedPrice: a.recommendation.recommendedPrice,
        projectedMarginPct: a.recommendation.projectedMarginPct,
        simulated30dGainB: a.recommendation.simulated30dProfitDeltaB,
      }));

    const lowestMargins = [...analyses]
      .sort((a, b) => a.grossMarginPct - b.grossMarginPct)
      .slice(0, 6)
      .map((a) => ({
        name: a.product.product_name,
        price: a.product.selling_price,
        cost: a.product.cost_price,
        marginPct: a.grossMarginPct,
        minAllowedPrice: a.minAllowedPrice,
      }));

    const fivePctAnswer = answerAssistantDeterministically(
      'What if all prices rise 5%?',
      analyses,
      summary,
      settings
    );

    return {
      businessName: settings.businessName,
      analysisDate: settings.analysisDate,
      summary: {
        totalProducts: summary.totalProducts,
        overpricedCount: summary.overpricedCount,
        underpricedCount: summary.underpricedCount,
        competitiveCount: summary.competitiveCount,
        keepCount: summary.keepCount,
        averageGrossMarginPct: summary.averageGrossMarginPct,
        simulated30dProfitGainA: summary.simulatedProfitGainA,
        simulated30dProfitGainB: summary.simulatedProfitGainB,
        guardrailCompliancePct: summary.guardrailCompliancePct,
        businessHealthScore: summary.businessHealthScore,
        dataQualityScorePct: summary.dataQualityScorePct,
      },
      mondayActions: summary.mondayActions.map((m) => ({
        title: lang === 'hi' ? m.titleHi : m.titleEn,
        simulated30dGain: m.simulated30dGain,
        confidence: m.confidence,
      })),
      overpriced,
      underpriced,
      lowestMargins,
      precomputedFivePercentAllPricesSimulation: fivePctAnswer,
    };
  };

  const askQuestion = async (questionText: string) => {
    const trimmed = questionText.trim().slice(0, 400);
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    // If not signed in, answer immediately with the local deterministic engine (protects server AI quota)
    if (!authToken) {
      const fallback = answerAssistantDeterministically(trimmed, analyses, summary, settings);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: fallback,
          sourceLabel: 'Local Pricing Engine (Sign in for AI wording)',
        },
      ]);
      setIsLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          question: trimmed,
          language: lang,
          contextSnapshot: buildGroundedSnapshot(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.available && data.answer) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: data.answer,
            sourceLabel: 'Gemini · Grounded on Engine',
          },
        ]);
      } else {
        const fallback = answerAssistantDeterministically(trimmed, analyses, summary, settings);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: fallback,
            sourceLabel: 'Local Pricing Engine',
          },
        ]);
      }
    } catch {
      const fallback = answerAssistantDeterministically(trimmed, analyses, summary, settings);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: fallback,
          sourceLabel: 'Local Pricing Engine',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const chips = lang === 'hi' ? SUGGESTED_QUESTIONS_HI : SUGGESTED_QUESTIONS_EN;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={t(lang, 'Ask Price Pulse', 'Price Pulse से पूछें')}
      subtitle={t(
        lang,
        'Grounded strictly on your loaded data & deterministic engine',
        'केवल आपके लोड डेटा और निर्धारित इंजन आउटपुट पर आधारित'
      )}
      widthClass="md:max-w-md"
    >
      <div className="flex flex-col h-full justify-between gap-4">
        {!authToken && (
          <div className="p-3 rounded-2xl bg-deep-teal/8 flex items-center justify-between gap-2 text-xs text-deep-teal shrink-0">
            <span>Local engine active. Sign in to unlock AI wording.</span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAuth();
              }}
              className="px-3 py-1 rounded-full bg-deep-teal text-white font-bold cursor-pointer shrink-0"
            >
              Sign In
            </button>
          </div>
        )}

        {/* Suggested Question Chips */}
        <div className="space-y-2 shrink-0">
          <p className="text-[11px] font-bold text-dark-forest/55">
            {t(lang, 'Suggested questions:', 'सुझाए गए प्रश्न:')}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {chips.map((q) => (
              <button
                key={q}
                type="button"
                disabled={isLoading}
                onClick={() => askQuestion(q)}
                className="text-left px-3 py-1.5 rounded-full bg-white border border-deep-teal/15 hover:border-deep-teal text-xs font-semibold text-deep-teal transition-colors cursor-pointer disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Message List */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1 min-h-[240px]">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[90%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed whitespace-pre-line ${
                  m.role === 'user'
                    ? 'bg-deep-teal text-white rounded-br-md'
                    : 'bg-white text-dark-forest shadow-sm rounded-bl-md'
                }`}
              >
                {m.text}
              </div>
              {m.sourceLabel && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-dark-forest/50 mt-1 px-1">
                  {m.sourceLabel.includes('Gemini') ? (
                    <Sparkles className="w-3 h-3 text-olive" />
                  ) : (
                    <Bot className="w-3 h-3 text-deep-teal" />
                  )}
                  {m.sourceLabel}
                </span>
              )}
            </div>
          ))}
          {isLoading && (
            <div className="bg-white rounded-2xl px-4 py-3 text-xs text-dark-forest/60 inline-block shadow-sm">
              {t(lang, 'Checking engine outputs…', 'इंजन डेटा की जाँच हो रही है…')}
            </div>
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion(input);
          }}
          className="flex items-center gap-2 pt-2 border-t border-deep-teal/10 shrink-0"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t(lang, 'Ask about margins, prices, or +5%...', 'मार्जिन, कीमतों या +5% के बारे में पूछें...')}
            className="flex-1 rounded-full bg-white border border-deep-teal/15 px-4 py-2.5 text-sm text-dark-forest focus:outline-none focus:ring-2 focus:ring-deep-teal"
          />
          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={isLoading || !input.trim()}
            rightIcon={<Send className="w-3.5 h-3.5" />}
          >
            {t(lang, 'Ask', 'पूछें')}
          </Button>
        </form>
      </div>
    </Drawer>
  );
};
