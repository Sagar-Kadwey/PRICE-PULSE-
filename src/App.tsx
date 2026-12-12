import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AppStorageState,
  AuditLogEntry,
  CompetitorListing,
  EventReminder,
  Product,
  RecommendationDecisionRecord,
  SaleRecord,
  Settings,
} from './types/pricing';
import { analyzeCatalog, checkGuardrail } from './engine/pricingEngine';
import { createDemoInitialState, storage } from './storage/storageLayer';
import { formatINR } from './utils/format';
import { AppShell, PageId } from './components/layout/AppShell';
import { ToastContainer, ToastMessage } from './components/ui/Primitives';
import { WelcomePage } from './pages/WelcomePage';
import { HomePage } from './pages/HomePage';
import { UploadPage } from './pages/UploadPage';
import { ProductsPage } from './pages/ProductsPage';
import { MarketIntelligencePage } from './pages/MarketIntelligencePage';
import { AdviceFilterTab, RecommendationsPage } from './pages/RecommendationsPage';
import { SimulatorPage } from './pages/SimulatorPage';
import { ReportsPage } from './pages/ReportsPage';
import { CompliancePage } from './pages/CompliancePage';
import { SettingsPage } from './pages/SettingsPage';
import { AskAssistantDrawer } from './components/panels/AskAssistantDrawer';

function makeAudit(
  event_type: AuditLogEntry['event_type'],
  summary: string,
  extra?: Partial<AuditLogEntry>
): AuditLogEntry {
  return {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    event_type,
    summary,
    ...extra,
  };
}

export default function App() {
  const [state, setState] = useState<AppStorageState>(() => {
    const saved = storage.load();
    if (saved) return saved;
    // First-time visitors start on the friendly Welcome screen with demo data ready to explore
    const initial = createDemoInitialState(false);
    storage.save(initial);
    return initial;
  });

  const [activePage, setActivePage] = useState<PageId>('home');
  const [adviceFilterTab, setAdviceFilterTab] = useState<AdviceFilterTab>('all');
  const [globalSearch, setGlobalSearch] = useState('');
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [simulatorProductId, setSimulatorProductId] = useState<string | null>(null);
  const [highlightedRecProductId, setHighlightedRecProductId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [geminiLoadingKey, setGeminiLoadingKey] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Persist every state change to modular storage
  useEffect(() => {
    storage.save(state);
  }, [state]);

  const pushToast = (text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  };

  // Pure deterministic calculation engine runs on every data/settings update
  const { analyses, summary } = useMemo(
    () =>
      analyzeCatalog({
        products: state.products,
        sales: state.sales,
        competitorListings: state.competitorListings,
        matchDecisions: state.matchDecisions,
        geminiSuggestions: state.geminiMatchSuggestions,
        settings: state.settings,
        importFinishedAt: state.importFinishedAt,
        firstInsightAt: state.firstInsightAt,
      }),
    [
      state.products,
      state.sales,
      state.competitorListings,
      state.matchDecisions,
      state.geminiMatchSuggestions,
      state.settings,
      state.importFinishedAt,
      state.firstInsightAt,
    ]
  );

  // Onboarding Actions
  const handleExploreDemoFromWelcome = () => {
    const demo = createDemoInitialState(true);
    setState({ ...demo, settings: { ...demo.settings, language: state.settings.language } });
    setActivePage('home');
    pushToast('Welcome! Exploring GreenLeaf Organics demo store.');
  };

  const handleUploadFromWelcome = () => {
    setState((prev) => ({ ...prev, hasCompletedOnboarding: true }));
    setActivePage('upload');
  };

  const handleAnalyseFromWelcome = () => {
    if (state.products.length > 0) {
      setState((prev) => ({ ...prev, hasCompletedOnboarding: true }));
      setActivePage('home');
    } else {
      handleExploreDemoFromWelcome();
    }
  };

  // Core App Actions
  const handleRefreshAnalysis = () => {
    setIsRefreshing(true);
    window.setTimeout(() => {
      setIsRefreshing(false);
      pushToast('Prices and advice refreshed with your latest settings.');
    }, 350);
  };

  const handleToggleLanguage = () => {
    setState((prev) => {
      const nextLang = prev.settings.language === 'en' ? 'hi' : 'en';
      return {
        ...prev,
        settings: { ...prev.settings, language: nextLang },
        auditLog: [
          makeAudit(
            'settings_change',
            `Switched display language to ${nextLang === 'hi' ? 'Hindi' : 'English'}.`
          ),
          ...prev.auditLog,
        ],
      };
    });
  };

  const handleLoadDemo = () => {
    const demo = createDemoInitialState(true);
    setState({ ...demo, settings: { ...demo.settings, language: state.settings.language } });
    setActivePage('home');
    pushToast('Loaded GreenLeaf Organics demo store (40 products).');
  };

  const handleResetDemo = () => {
    const demo = createDemoInitialState(true);
    setState({ ...demo, settings: { ...demo.settings, language: state.settings.language } });
    pushToast('Demo store reset to fresh starting prices.');
  };

  const handleAddProduct = (product: Product) => {
    setState((prev) => ({
      ...prev,
      products: [product, ...prev.products],
      hasUserUploadedData: true,
      auditLog: [
        makeAudit(
          'product_add',
          `Added product ${product.product_name} (${product.product_id}) at ${formatINR(product.selling_price)}.`,
          {
            product_id: product.product_id,
            new_value: formatINR(product.selling_price),
          }
        ),
        ...prev.auditLog,
      ],
    }));
    pushToast(`Added ${product.product_name}.`);
  };

  const handleUpdateProduct = (product: Product) => {
    setState((prev) => {
      const old = prev.products.find((p) => p.product_id === product.product_id);
      return {
        ...prev,
        products: prev.products.map((p) => (p.product_id === product.product_id ? product : p)),
        auditLog: [
          makeAudit('product_edit', `Updated ${product.product_name} (${product.product_id}).`, {
            product_id: product.product_id,
            old_value: old ? formatINR(old.selling_price) : undefined,
            new_value: formatINR(product.selling_price),
          }),
          ...prev.auditLog,
        ],
      };
    });
    pushToast(`Saved changes to ${product.product_name}.`);
  };

  const handleDeleteProduct = (productId: string) => {
    setState((prev) => {
      const old = prev.products.find((p) => p.product_id === productId);
      return {
        ...prev,
        products: prev.products.filter((p) => p.product_id !== productId),
        auditLog: [
          makeAudit('product_delete', `Removed ${old?.product_name || productId}.`, {
            product_id: productId,
          }),
          ...prev.auditLog,
        ],
      };
    });
    pushToast('Product removed from your list.', 'info');
  };

  const handleImportProducts = (imported: Product[], mode: 'replace' | 'merge') => {
    const finishTs = new Date().toISOString();
    const insightTs = new Date(Date.now() + 900).toISOString();
    setState((prev) => {
      let nextProducts: Product[];
      if (mode === 'replace') {
        nextProducts = imported;
      } else {
        const byId = new Map(prev.products.map((p) => [p.product_id, p]));
        for (const p of imported) byId.set(p.product_id, p);
        nextProducts = Array.from(byId.values());
      }
      return {
        ...prev,
        products: nextProducts,
        hasUserUploadedData: true,
        hasCompletedOnboarding: true,
        importFinishedAt: finishTs,
        firstInsightAt: insightTs,
        auditLog: [
          makeAudit('import', `Imported ${imported.length} products via CSV (${mode}).`),
          ...prev.auditLog,
        ],
      };
    });
    pushToast(`Imported ${imported.length} products successfully.`);
  };

  const handleImportSales = (imported: SaleRecord[], mode: 'replace' | 'merge') => {
    setState((prev) => ({
      ...prev,
      sales: mode === 'replace' ? imported : [...prev.sales, ...imported],
      hasUserUploadedData: true,
      hasCompletedOnboarding: true,
      auditLog: [
        makeAudit('import', `Imported ${imported.length} sales records via CSV (${mode}).`),
        ...prev.auditLog,
      ],
    }));
    pushToast(`Imported ${imported.length} sales records successfully.`);
  };

  const handleImportCompetitors = (
    imported: CompetitorListing[],
    mode: 'replace' | 'merge'
  ) => {
    setState((prev) => ({
      ...prev,
      competitorListings:
        mode === 'replace' ? imported : [...imported, ...prev.competitorListings],
      hasUserUploadedData: true,
      hasCompletedOnboarding: true,
      auditLog: [
        makeAudit(
          'import',
          `Imported ${imported.length} market price listings via CSV (${mode}).`
        ),
        ...prev.auditLog,
      ],
    }));
    pushToast(`Imported ${imported.length} market prices and updated comparisons.`);
  };

  const handleMatchDecision = (
    productId: string,
    listingId: string,
    decision: 'confirmed' | 'rejected',
    includeOutlier = false
  ) => {
    setState((prev) => {
      const filtered = prev.matchDecisions.filter(
        (d) => !(d.product_id === productId && d.listing_id === listingId)
      );
      return {
        ...prev,
        matchDecisions: [
          ...filtered,
          {
            product_id: productId,
            listing_id: listingId,
            decision,
            include_outlier: includeOutlier,
            decided_at: new Date().toISOString(),
          },
        ],
        auditLog: [
          makeAudit(
            'match_decision',
            `${decision === 'confirmed' ? 'Confirmed' : 'Rejected'} market match ${listingId} for ${productId}.`,
            { product_id: productId }
          ),
          ...prev.auditLog,
        ],
      };
    });
    pushToast(
      decision === 'confirmed'
        ? 'Match confirmed and included in market comparison.'
        : 'Match excluded from market comparison.'
    );
  };

  const handleRunGeminiAssist = async (productId: string, listingId: string) => {
    const analysis = analyses.find((a) => a.product.product_id === productId);
    const match = analysis?.matches.find((m) => m.listing_id === listingId);
    if (!analysis || !match) return;

    const key = `${productId}::${listingId}`;
    setGeminiLoadingKey(key);
    try {
      const res = await fetch('/api/match-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerTitle: analysis.product.product_name,
          competitorTitle: match.listing.listing_title,
          ownerCategory: analysis.product.category,
          competitorCategory: match.listing.category,
        }),
      });
      const data = await res.json();
      if (res.ok && data.available && data.result) {
        setState((prev) => ({
          ...prev,
          geminiMatchSuggestions: {
            ...prev.geminiMatchSuggestions,
            [key]: data.result,
          },
        }));
        pushToast(`Match helper: ${data.result.reason}`);
      } else {
        pushToast(
          data.error || 'AI match helper unavailable. You can still confirm or reject manually.',
          'warning'
        );
      }
    } catch {
      pushToast('AI match helper unavailable. You can still confirm or reject manually.', 'warning');
    } finally {
      setGeminiLoadingKey(null);
    }
  };

  const handleAcceptRecommendation = (productId: string, finalPrice: number) => {
    const analysis = analyses.find((a) => a.product.product_id === productId);
    if (!analysis) return;

    const guardrail = checkGuardrail(finalPrice, analysis.minAllowedPrice);
    if (!guardrail.valid) {
      pushToast(guardrail.reasonEn || 'Blocked by your minimum profit safety floor.', 'error');
      return;
    }

    const oldPrice = analysis.product.selling_price;
    const record: RecommendationDecisionRecord = {
      id: `dec-${Date.now()}`,
      product_id: productId,
      product_name: analysis.product.product_name,
      action: 'accepted',
      old_price: oldPrice,
      new_price: finalPrice,
      recommended_price: analysis.recommendation.recommendedPrice,
      status_at_decision: analysis.recommendation.status,
      reason: analysis.recommendation.reasonEn,
      timestamp: new Date().toISOString(),
      avg_daily_units_before_14d: analysis.avgDailyUnits30d,
    };

    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.product_id === productId ? { ...p, selling_price: finalPrice } : p
      ),
      recommendationDecisions: [record, ...prev.recommendationDecisions],
      auditLog: [
        makeAudit(
          'accept',
          `Updated ${analysis.product.product_name}: ${formatINR(oldPrice)} → ${formatINR(finalPrice)}.`,
          {
            product_id: productId,
            old_value: formatINR(oldPrice),
            new_value: formatINR(finalPrice),
          }
        ),
        ...prev.auditLog,
      ],
    }));

    pushToast(`Updated ${analysis.product.product_name} to ${formatINR(finalPrice)}.`);
  };

  const handleRejectRecommendation = (productId: string) => {
    const analysis = analyses.find((a) => a.product.product_id === productId);
    if (!analysis) return;

    const record: RecommendationDecisionRecord = {
      id: `dec-${Date.now()}`,
      product_id: productId,
      product_name: analysis.product.product_name,
      action: 'rejected',
      old_price: analysis.product.selling_price,
      new_price: analysis.product.selling_price,
      recommended_price: analysis.recommendation.recommendedPrice,
      status_at_decision: analysis.recommendation.status,
      reason: 'Owner chose to keep current price',
      timestamp: new Date().toISOString(),
      avg_daily_units_before_14d: analysis.avgDailyUnits30d,
    };

    setState((prev) => ({
      ...prev,
      recommendationDecisions: [record, ...prev.recommendationDecisions],
      auditLog: [
        makeAudit('reject', `Kept current price for ${analysis.product.product_name}.`, {
          product_id: productId,
          old_value: formatINR(analysis.product.selling_price),
          new_value: formatINR(analysis.product.selling_price),
        }),
        ...prev.auditLog,
      ],
    }));

    pushToast(`Kept current price for ${analysis.product.product_name}.`, 'info');
  };

  const handleUndoDecision = (decisionId: string) => {
    const target = state.recommendationDecisions.find((d) => d.id === decisionId);
    if (!target) return;

    const analysis = analyses.find((a) => a.product.product_id === target.product_id);
    if (target.action === 'accepted' && analysis) {
      const guardrail = checkGuardrail(target.old_price, analysis.minAllowedPrice);
      if (!guardrail.valid) {
        pushToast(
          `Cannot undo to ${formatINR(target.old_price)}: it is below your current minimum safe price (${formatINR(analysis.minAllowedPrice, 2)}).`,
          'error'
        );
        return;
      }
    }

    const undoRecord: RecommendationDecisionRecord = {
      id: `undo-${Date.now()}`,
      product_id: target.product_id,
      product_name: target.product_name,
      action: 'undone',
      old_price: target.new_price,
      new_price: target.old_price,
      recommended_price: target.recommended_price,
      status_at_decision: target.status_at_decision,
      reason: `Undid ${target.action} decision`,
      timestamp: new Date().toISOString(),
      avg_daily_units_before_14d: target.avg_daily_units_before_14d,
    };

    setState((prev) => ({
      ...prev,
      products:
        target.action === 'accepted'
          ? prev.products.map((p) =>
              p.product_id === target.product_id ? { ...p, selling_price: target.old_price } : p
            )
          : prev.products,
      recommendationDecisions: [
        undoRecord,
        ...prev.recommendationDecisions.map((d) =>
          d.id === decisionId ? { ...d, undone: true } : d
        ),
      ],
      auditLog: [
        makeAudit(
          'undo',
          `Undid change for ${target.product_name}: restored ${formatINR(target.old_price)}.`,
          {
            product_id: target.product_id,
            old_value: formatINR(target.new_price),
            new_value: formatINR(target.old_price),
          }
        ),
        ...prev.auditLog,
      ],
    }));

    pushToast(`Restored ${target.product_name} to ${formatINR(target.old_price)}.`);
  };

  const handleLabelAccuracyPair = (productId: string, listingId: string, isCorrect: boolean) => {
    setState((prev) => {
      const without = prev.accuracyLabels.filter(
        (l) => !(l.product_id === productId && l.listing_id === listingId)
      );
      if (without.length >= 30) {
        return prev;
      }
      return {
        ...prev,
        accuracyLabels: [
          ...without,
          {
            product_id: productId,
            listing_id: listingId,
            is_correct: isCorrect,
            labelled_at: new Date().toISOString(),
          },
        ],
      };
    });
  };

  const handleSaveSettings = (next: Settings) => {
    setState((prev) => ({
      ...prev,
      settings: next,
      auditLog: [
        makeAudit(
          'settings_change',
          `Updated settings (Min Margin ${next.minimumMarginPct}%, Target ${next.targetMarginPct}%).`
        ),
        ...prev.auditLog,
      ],
    }));
    pushToast('Settings saved and all price advice updated.');
  };

  const handleAddEventReminder = (event: Omit<EventReminder, 'id'>) => {
    const newEv: EventReminder = { ...event, id: `ev-${Date.now()}` };
    setState((prev) => ({
      ...prev,
      eventReminders: [...prev.eventReminders, newEv],
    }));
    pushToast(`Added reminder: ${event.name}.`);
  };

  const handleDeleteEventReminder = (id: string) => {
    setState((prev) => ({
      ...prev,
      eventReminders: prev.eventReminders.filter((e) => e.id !== id),
    }));
    pushToast('Removed reminder.', 'info');
  };

  // First-time Welcome Experience
  if (!state.hasCompletedOnboarding) {
    return (
      <>
        <WelcomePage
          language={state.settings.language}
          onToggleLanguage={handleToggleLanguage}
          onAnalyseMyPrices={handleAnalyseFromWelcome}
          onUploadBusinessData={handleUploadFromWelcome}
          onExploreDemoStore={handleExploreDemoFromWelcome}
        />
        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
      </>
    );
  }

  return (
    <>
      <AppShell
        activePage={activePage}
        onNavigate={(page) => {
          if (page === 'advice') {
            setAdviceFilterTab('all');
            setHighlightedRecProductId(null);
          }
          setActivePage(page);
        }}
        settings={state.settings}
        summary={summary}
        searchQuery={globalSearch}
        onSearchChange={setGlobalSearch}
        onRefreshAnalysis={handleRefreshAnalysis}
        onToggleLanguage={handleToggleLanguage}
        onOpenAssistant={() => setAssistantOpen(true)}
        isRefreshing={isRefreshing}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activePage}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
          >
            {activePage === 'home' && (
              <HomePage
                analyses={analyses}
                summary={summary}
                settings={state.settings}
                onNavigate={setActivePage}
                onReviewProductAdvice={(productId, filterTab) => {
                  setHighlightedRecProductId(productId || null);
                  setAdviceFilterTab(filterTab || 'all');
                  setActivePage('advice');
                }}
                onKeepProductPrice={(productId) => handleRejectRecommendation(productId)}
                onLoadDemo={handleLoadDemo}
              />
            )}

            {activePage === 'products' && (
              <ProductsPage
                analyses={analyses}
                settings={state.settings}
                globalSearch={globalSearch}
                onGlobalSearchChange={setGlobalSearch}
                onAddProduct={handleAddProduct}
                onUpdateProduct={handleUpdateProduct}
                onDeleteProduct={handleDeleteProduct}
                onOpenImport={() => setActivePage('upload')}
                onOpenSimulator={(productId) => {
                  setSimulatorProductId(productId);
                  setActivePage('simulator');
                }}
                onLoadDemo={handleLoadDemo}
              />
            )}

            {activePage === 'advice' && (
              <RecommendationsPage
                analyses={analyses}
                summary={summary}
                decisions={state.recommendationDecisions}
                sales={state.sales}
                settings={state.settings}
                highlightedProductId={highlightedRecProductId}
                initialFilterTab={adviceFilterTab}
                onAcceptRecommendation={handleAcceptRecommendation}
                onRejectRecommendation={handleRejectRecommendation}
                onUndoDecision={handleUndoDecision}
                onOpenSimulator={(productId) => {
                  setSimulatorProductId(productId);
                  setActivePage('simulator');
                }}
                onLoadDemo={handleLoadDemo}
              />
            )}

            {activePage === 'upload' && (
              <UploadPage
                language={state.settings.language}
                existingProductIds={state.products.map((p) => p.product_id)}
                onImportProducts={handleImportProducts}
                onImportSales={handleImportSales}
                onImportCompetitors={handleImportCompetitors}
                onExploreDemo={handleLoadDemo}
                onGoToAdvice={() => {
                  setAdviceFilterTab('all');
                  setActivePage('advice');
                }}
              />
            )}

            {activePage === 'simulator' && (
              <SimulatorPage
                analyses={analyses}
                settings={state.settings}
                initialProductId={simulatorProductId}
                onApplySimulatedPrice={handleAcceptRecommendation}
                onLoadDemo={handleLoadDemo}
              />
            )}

            {activePage === 'market' && (
              <MarketIntelligencePage
                analyses={analyses}
                summary={summary}
                settings={state.settings}
                onMatchDecision={handleMatchDecision}
                onRunGeminiAssist={handleRunGeminiAssist}
                geminiLoadingKey={geminiLoadingKey}
                onLoadDemo={handleLoadDemo}
              />
            )}

            {activePage === 'reports' && (
              <ReportsPage
                analyses={analyses}
                summary={summary}
                decisions={state.recommendationDecisions}
                accuracyLabels={state.accuracyLabels}
                settings={state.settings}
                onLabelAccuracyPair={handleLabelAccuracyPair}
                onExportToast={(name) => pushToast(`Downloaded ${name}.`)}
                onLoadDemo={handleLoadDemo}
              />
            )}

            {activePage === 'compliance' && (
              <CompliancePage
                competitorListings={state.competitorListings}
                auditLog={state.auditLog}
                isDemoDataMode={summary.isDemoDataMode}
                settings={state.settings}
              />
            )}

            {activePage === 'settings' && (
              <SettingsPage
                settings={state.settings}
                eventReminders={state.eventReminders}
                hasUserUploadedData={state.hasUserUploadedData}
                onSaveSettings={handleSaveSettings}
                onAddEventReminder={handleAddEventReminder}
                onDeleteEventReminder={handleDeleteEventReminder}
                onLoadDemo={handleLoadDemo}
                onResetDemo={handleResetDemo}
                onShowWelcome={() =>
                  setState((prev) => ({ ...prev, hasCompletedOnboarding: false }))
                }
              />
            )}
          </motion.div>
        </AnimatePresence>
      </AppShell>

      <AskAssistantDrawer
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        analyses={analyses}
        summary={summary}
        settings={state.settings}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </>
  );
}
