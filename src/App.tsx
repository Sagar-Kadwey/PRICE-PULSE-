import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AppStorageState,
  AuditLogEntry,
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
import { DemoStepItem } from './components/ui/VisualMeters';
import { OverviewPage } from './pages/OverviewPage';
import { ProductsPage } from './pages/ProductsPage';
import { MarketIntelligencePage } from './pages/MarketIntelligencePage';
import { RecommendationsPage } from './pages/RecommendationsPage';
import { SimulatorPage } from './pages/SimulatorPage';
import { ReportsPage } from './pages/ReportsPage';
import { CompliancePage } from './pages/CompliancePage';
import { SettingsPage } from './pages/SettingsPage';
import { CsvImportModal } from './components/modals/CsvImportModal';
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
    const demo = createDemoInitialState();
    storage.save(demo);
    return demo;
  });

  const [activePage, setActivePage] = useState<PageId>('overview');
  const [globalSearch, setGlobalSearch] = useState('');
  const [importOpen, setImportOpen] = useState(false);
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

  // Guided 6-step demo progress bar
  const demoSteps: DemoStepItem[] = useMemo(() => {
    const hasProducts = state.products.length > 0;
    const hasMatches = analyses.some((a) => a.usableMatches.length > 0);
    const hasPricePos = analyses.some((a) => a.marketMedianUnitPrice !== null);
    const hasFlags = summary.overpricedCount + summary.underpricedCount + summary.competitiveCount > 0;
    const hasRecs = analyses.length > 0;
    const hasDecision = state.recommendationDecisions.length > 0;
    return [
      { num: 1, id: 'upload', label: '1 Upload', done: hasProducts, targetPage: 'products' },
      { num: 2, id: 'match', label: '2 Match', done: hasMatches, targetPage: 'market' },
      { num: 3, id: 'pos', label: '3 Price position', done: hasPricePos, targetPage: 'market' },
      { num: 4, id: 'flags', label: '4 Flags', done: hasFlags, targetPage: 'overview' },
      { num: 5, id: 'rec', label: '5 Recommend', done: hasRecs, targetPage: 'recommendations' },
      { num: 6, id: 'decide', label: '6 What-if and decide', done: hasDecision, targetPage: 'simulator' },
    ];
  }, [state.products.length, state.recommendationDecisions.length, analyses, summary]);

  // Actions
  const handleRefreshAnalysis = () => {
    setIsRefreshing(true);
    window.setTimeout(() => {
      setIsRefreshing(false);
      pushToast('Analysis refreshed using saved owner match decisions and settings.');
    }, 350);
  };

  const handleToggleLanguage = () => {
    setState((prev) => {
      const nextLang = prev.settings.language === 'en' ? 'hi' : 'en';
      return {
        ...prev,
        settings: { ...prev.settings, language: nextLang },
        auditLog: [
          makeAudit('settings_change', `Switched display language to ${nextLang === 'hi' ? 'Hindi' : 'English'}.`),
          ...prev.auditLog,
        ],
      };
    });
  };

  const handleLoadDemo = () => {
    const demo = createDemoInitialState();
    setState(demo);
    pushToast('Loaded GreenLeaf Organics demo dataset (40 products, 12 categories).');
  };

  const handleResetDemo = () => {
    const demo = createDemoInitialState();
    setState(demo);
    pushToast('Demo data reset to clean initial state.');
  };

  const handleAddProduct = (product: Product) => {
    setState((prev) => ({
      ...prev,
      products: [product, ...prev.products],
      hasUserUploadedData: true,
      auditLog: [
        makeAudit('product_add', `Added product ${product.product_name} (${product.product_id}) at ${formatINR(product.selling_price)}.`, {
          product_id: product.product_id,
          new_value: formatINR(product.selling_price),
        }),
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
          makeAudit('product_delete', `Deleted ${old?.product_name || productId}.`, {
            product_id: productId,
          }),
          ...prev.auditLog,
        ],
      };
    });
    pushToast('Product removed from catalog.', 'info');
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
      auditLog: [
        makeAudit('import', `Imported ${imported.length} sales rows via CSV (${mode}).`),
        ...prev.auditLog,
      ],
    }));
    pushToast(`Imported ${imported.length} sales rows successfully.`);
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
            `${decision === 'confirmed' ? 'Confirmed' : 'Rejected'} competitor match ${listingId} for ${productId}.`,
            { product_id: productId }
          ),
          ...prev.auditLog,
        ],
      };
    });
    pushToast(
      decision === 'confirmed'
        ? 'Match confirmed and added to usable market set.'
        : 'Match rejected and excluded from market set.'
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
        pushToast(`Gemini Assist: ${data.result.reason}`);
      } else {
        pushToast(
          data.error || 'Gemini Assist unavailable. Manual confirmation remains active.',
          'warning'
        );
      }
    } catch {
      pushToast('Gemini Assist unavailable. Manual confirmation remains active.', 'warning');
    } finally {
      setGeminiLoadingKey(null);
    }
  };

  const handleAcceptRecommendation = (productId: string, finalPrice: number) => {
    const analysis = analyses.find((a) => a.product.product_id === productId);
    if (!analysis) return;

    const guardrail = checkGuardrail(finalPrice, analysis.minAllowedPrice);
    if (!guardrail.valid) {
      pushToast(guardrail.reasonEn || 'Blocked by margin guardrail.', 'error');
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
          `Accepted price change for ${analysis.product.product_name}: ${formatINR(oldPrice)} → ${formatINR(finalPrice)}.`,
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
      reason: 'Owner rejected recommendation',
      timestamp: new Date().toISOString(),
      avg_daily_units_before_14d: analysis.avgDailyUnits30d,
    };

    setState((prev) => ({
      ...prev,
      recommendationDecisions: [record, ...prev.recommendationDecisions],
      auditLog: [
        makeAudit('reject', `Rejected price recommendation for ${analysis.product.product_name}.`, {
          product_id: productId,
          old_value: formatINR(analysis.product.selling_price),
          new_value: formatINR(analysis.product.selling_price),
        }),
        ...prev.auditLog,
      ],
    }));

    pushToast(`Rejected recommendation for ${analysis.product.product_name}.`, 'info');
  };

  const handleUndoDecision = (decisionId: string) => {
    const target = state.recommendationDecisions.find((d) => d.id === decisionId);
    if (!target) return;

    const analysis = analyses.find((a) => a.product.product_id === target.product_id);
    if (target.action === 'accepted' && analysis) {
      // Build rule (N12): Undo still obeys the guardrail!
      const guardrail = checkGuardrail(target.old_price, analysis.minAllowedPrice);
      if (!guardrail.valid) {
        pushToast(
          `Cannot undo to ${formatINR(target.old_price)}: it breaks your current guardrail minimum (${formatINR(analysis.minAllowedPrice, 2)}).`,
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
          `Undid ${target.action} for ${target.product_name}: restored ${formatINR(target.old_price)}.`,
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
          `Updated pricing rules (Min Margin ${next.minimumMarginPct}%, Target ${next.targetMarginPct}%, Band ±${next.marketBandPct}%, Ending ${next.priceEndingStyle}).`
        ),
        ...prev.auditLog,
      ],
    }));
    pushToast('Settings saved and all recommendations recalculated.');
  };

  const handleAddEventReminder = (event: Omit<EventReminder, 'id'>) => {
    const newEv: EventReminder = { ...event, id: `ev-${Date.now()}` };
    setState((prev) => ({
      ...prev,
      eventReminders: [...prev.eventReminders, newEv],
    }));
    pushToast(`Added event reminder: ${event.name}.`);
  };

  const handleDeleteEventReminder = (id: string) => {
    setState((prev) => ({
      ...prev,
      eventReminders: prev.eventReminders.filter((e) => e.id !== id),
    }));
    pushToast('Removed event reminder.', 'info');
  };

  return (
    <>
      <AppShell
        activePage={activePage}
        onNavigate={setActivePage}
        settings={state.settings}
        summary={summary}
        searchQuery={globalSearch}
        onSearchChange={setGlobalSearch}
        onRefreshAnalysis={handleRefreshAnalysis}
        onToggleLanguage={handleToggleLanguage}
        onOpenAssistant={() => setAssistantOpen(true)}
        demoSteps={demoSteps}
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
            {activePage === 'overview' && (
              <OverviewPage
                analyses={analyses}
                summary={summary}
                settings={state.settings}
                eventReminders={state.eventReminders}
                isLoading={isRefreshing}
                onNavigate={setActivePage}
                onQuickAccept={(productId) => {
                  setHighlightedRecProductId(productId);
                  setActivePage('recommendations');
                }}
                onLoadDemo={handleLoadDemo}
                onOpenImport={() => setImportOpen(true)}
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
                onOpenImport={() => setImportOpen(true)}
                onOpenSimulator={(productId) => {
                  setSimulatorProductId(productId);
                  setActivePage('simulator');
                }}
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

            {activePage === 'recommendations' && (
              <RecommendationsPage
                analyses={analyses}
                summary={summary}
                decisions={state.recommendationDecisions}
                sales={state.sales}
                settings={state.settings}
                highlightedProductId={highlightedRecProductId}
                onAcceptRecommendation={handleAcceptRecommendation}
                onRejectRecommendation={handleRejectRecommendation}
                onUndoDecision={handleUndoDecision}
                onLoadDemo={handleLoadDemo}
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
              />
            )}
          </motion.div>
        </AnimatePresence>
      </AppShell>

      <CsvImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        existingProductIds={state.products.map((p) => p.product_id)}
        onImportProducts={handleImportProducts}
        onImportSales={handleImportSales}
      />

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
