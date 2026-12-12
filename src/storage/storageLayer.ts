import { AppStorageState } from '../types/pricing';
import { DEFAULT_SETTINGS } from '../engine/pricingEngine';
import { buildGreenLeafDemoData } from '../data/greenLeafDemo';

const STORAGE_KEY = 'price_pulse_state_v2';

export interface StorageAdapter {
  load(): AppStorageState | null;
  save(state: AppStorageState): void;
  clear(): void;
}

class LocalStorageAdapter implements StorageAdapter {
  load(): AppStorageState | null {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<AppStorageState>;
      if (!parsed || !Array.isArray(parsed.products) || !parsed.settings) {
        return null;
      }
      return {
        products: parsed.products,
        sales: Array.isArray(parsed.sales) ? parsed.sales : [],
        competitorListings: Array.isArray(parsed.competitorListings) ? parsed.competitorListings : [],
        matchDecisions: Array.isArray(parsed.matchDecisions) ? parsed.matchDecisions : [],
        accuracyLabels: Array.isArray(parsed.accuracyLabels) ? parsed.accuracyLabels : [],
        recommendationDecisions: Array.isArray(parsed.recommendationDecisions) ? parsed.recommendationDecisions : [],
        auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : [],
        eventReminders: Array.isArray(parsed.eventReminders) ? parsed.eventReminders : [],
        settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
        importFinishedAt: parsed.importFinishedAt ?? null,
        firstInsightAt: parsed.firstInsightAt ?? null,
        hasUserUploadedData: Boolean(parsed.hasUserUploadedData),
        hasCompletedOnboarding: Boolean(parsed.hasCompletedOnboarding),
        geminiMatchSuggestions: parsed.geminiMatchSuggestions ?? {},
      };
    } catch {
      return null;
    }
  }

  save(state: AppStorageState): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  clear(): void {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore errors
    }
  }
}

export const storage: StorageAdapter = new LocalStorageAdapter();

export function createDemoInitialState(completedOnboarding = true): AppStorageState {
  const demo = buildGreenLeafDemoData();
  const importDone = new Date(Date.now() - 2400).toISOString();
  const firstInsight = new Date().toISOString();

  return {
    products: demo.products,
    sales: demo.sales,
    competitorListings: demo.competitorListings,
    matchDecisions: [],
    accuracyLabels: [],
    recommendationDecisions: [],
    auditLog: demo.initialAuditLog,
    eventReminders: demo.eventReminders,
    settings: { ...DEFAULT_SETTINGS },
    importFinishedAt: importDone,
    firstInsightAt: firstInsight,
    hasUserUploadedData: false,
    hasCompletedOnboarding: completedOnboarding,
    geminiMatchSuggestions: {},
  };
}

export function createEmptyState(completedOnboarding = false): AppStorageState {
  return {
    products: [],
    sales: [],
    competitorListings: [],
    matchDecisions: [],
    accuracyLabels: [],
    recommendationDecisions: [],
    auditLog: [],
    eventReminders: [],
    settings: { ...DEFAULT_SETTINGS },
    importFinishedAt: null,
    firstInsightAt: null,
    hasUserUploadedData: false,
    hasCompletedOnboarding: completedOnboarding,
    geminiMatchSuggestions: {},
  };
}
