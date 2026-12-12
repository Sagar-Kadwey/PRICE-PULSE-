export type UnitFamily = 'weight' | 'volume' | 'count';

export type DataTypeLabel =
  | 'Synthetic'
  | 'Official API'
  | 'Permitted Public Data'
  | 'User Supplied';

export type MatchStatus =
  | 'Exact Match'
  | 'Probable Match'
  | 'Needs Review'
  | 'Not Comparable';

export type PriceStatus =
  | 'OVERPRICED'
  | 'UNDERPRICED'
  | 'COMPETITIVE'
  | 'KEEP CURRENT PRICE';

export type PricePosition =
  | 'Lowest'
  | 'Below market'
  | 'At market'
  | 'Above market'
  | 'Highest'
  | 'No market data';

export type SalesTrendLabel =
  | 'Growing'
  | 'Stable'
  | 'Declining'
  | 'Insufficient data';

export type StockStatus = 'Overstock' | 'Healthy' | 'Low stock' | 'No sales data';

export type ConfidenceLevel = 'High' | 'Medium' | 'Low';

export type PriceEndingStyle = 'none' | 'ends_in_9' | 'ends_in_5';

export type Language = 'en' | 'hi';

export interface Product {
  product_id: string;
  product_name: string;
  category: string;
  brand: string;
  cost_price: number;
  selling_price: number;
  stock_quantity: number;
  units_sold: number; // 30-day units sold (or latest 30-day total)
  pack_size: number;
  pack_unit: string; // g, kg, ml, l, pieces, dozen, etc.
  min_margin_override?: number | null;
  fixed_cost_override?: number | null;
  fee_percent_override?: number | null;
}

export interface SaleRecord {
  date: string; // YYYY-MM-DD
  product_id: string;
  units_sold: number;
  revenue: number;
}

export interface CompetitorListing {
  listing_id: string;
  competitor_name: string;
  listing_title: string;
  brand?: string;
  category?: string;
  price: number;
  previous_price?: number;
  previous_date?: string;
  pack_size: number;
  pack_unit: string;
  source_name: string;
  collection_date: string; // YYYY-MM-DD
  data_type: DataTypeLabel;
}

export interface OwnerMatchDecision {
  product_id: string;
  listing_id: string;
  decision: 'confirmed' | 'rejected';
  include_outlier?: boolean;
  decided_at: string;
}

export interface MatchAccuracyLabel {
  product_id: string;
  listing_id: string;
  is_correct: boolean;
  labelled_at: string;
}

export interface MatchScoreBreakdown {
  nameScore: number; // out of 50
  categoryScore: number; // out of 15
  sizeScore: number; // out of 20
  variantScore: number; // out of 15
  reasons: string[];
  variantConflict: boolean;
  unitFamilyMismatch: boolean;
  differentBrand: boolean;
}

export interface ProductMatch {
  product_id: string;
  listing_id: string;
  listing: CompetitorListing;
  score: number; // 0 to 100
  engineStatus: MatchStatus;
  effectiveStatus: MatchStatus;
  ownerDecision?: 'confirmed' | 'rejected';
  includeOutlier?: boolean;
  breakdown: MatchScoreBreakdown;
  unitPrice: number;
  displayUnitLabel: string;
  ageDays: number;
  isOutdated: boolean;
  isOutlier: boolean;
  outlierReason?: string;
  usableInMarket: boolean;
  geminiSuggestion?: {
    same_product_type: boolean;
    variant_conflict: boolean;
    reason: string;
  };
}

export interface ConfidenceDetails {
  level: ConfidenceLevel;
  score: number; // 0 to 8
  matchesPoints: number;
  qualityPoints: number;
  agePoints: number;
  salesPoints: number;
  reasons: string[];
  reasonsHi: string[];
}

export interface ElasticityEstimate {
  value: number;
  isMeasured: boolean;
  label: string;
  labelHi: string;
  rSquared?: number;
  weeklyPoints: number;
  priceRangePct: number;
}

export interface SimulationScenario {
  price: number;
  units: number;
  profitPerUnit: number;
  marginPct: number;
  revenue: number;
  grossProfit: number;
  grossProfitDelta: number;
}

export interface SimulationResult {
  productId: string;
  current: SimulationScenario;
  scenarioA: SimulationScenario;
  scenarioB: SimulationScenario;
  elasticity: ElasticityEstimate;
  minAllowedPrice: number;
  breaksGuardrail: boolean;
  guardrailReason?: string;
}

export interface StagedRolloutPlan {
  needed: boolean;
  step1Price: number;
  step2Price: number;
  gapRemainingAfterStep1: number;
}

export interface Recommendation {
  product_id: string;
  status: PriceStatus;
  subStatus?: 'premium' | 'value' | 'no_data' | 'outdated' | 'overstock_clearance' | 'low_stock_protect';
  currentPrice: number;
  recommendedPrice: number;
  marketMedianUnitPrice: number | null;
  marketPackPrice: number | null;
  minAllowedPrice: number;
  trueMinAllowedPrice: number;
  guardrailClamped: boolean;
  guardrailCompliant: boolean;
  currentMarginPct: number;
  projectedMarginPct: number;
  currentTrueMarginPct: number;
  projectedTrueMarginPct: number;
  priceDifference: number;
  priceDifferencePct: number;
  reasonEn: string;
  reasonHi: string;
  reasonCodes: string[];
  formulaNotes: string[];
  confidence: ConfidenceDetails;
  stagedRollout: StagedRolloutPlan;
  stockAdviceEn?: string;
  stockAdviceHi?: string;
  sourceSummary: string;
  lastUpdatedDate: string | null;
  simulated30dProfitDeltaA: number;
  simulated30dProfitDeltaB: number;
}

export interface RecommendationDecisionRecord {
  id: string;
  product_id: string;
  product_name: string;
  action: 'accepted' | 'rejected' | 'undone';
  old_price: number;
  new_price: number;
  recommended_price: number;
  status_at_decision: PriceStatus;
  reason: string;
  timestamp: string;
  avg_daily_units_before_14d: number;
  undone?: boolean;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  event_type: 'import' | 'product_add' | 'product_edit' | 'product_delete' | 'accept' | 'reject' | 'undo' | 'settings_change' | 'demo_load' | 'match_decision';
  summary: string;
  old_value?: string;
  new_value?: string;
  product_id?: string;
}

export interface EventReminder {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
  lead_days: number;
}

export interface Settings {
  businessName: string;
  analysisDate: string; // YYYY-MM-DD
  minimumMarginPct: number; // default 20
  targetMarginPct: number; // default 30
  marketBandPct: number; // default 10
  priceStepCapPct: number; // default 10
  staleDataLimitDays: number; // default 30
  salesTrendLimitPct: number; // default 10
  overstockDays: number; // default 60
  lowStockDays: number; // default 7
  defaultElasticity: number; // default -1.0
  alertThresholdPct: number; // default 5
  priceEndingStyle: PriceEndingStyle; // default 'ends_in_9'
  fixedCostPerUnit: number; // F, default 0
  feePercent: number; // f%, default 0
  taxPercent: number; // t%, default 0
  language: Language; // default 'en'
}

export interface PriceChangeAlert {
  id: string;
  product_id: string;
  product_name: string;
  competitor_name: string;
  listing_title: string;
  source_name: string;
  old_price: number;
  new_price: number;
  old_date: string;
  new_date: string;
  change_pct: number;
  position_effect: string;
  position_effect_hi: string;
}

export interface SmartBundle {
  id: string;
  category: string;
  slowProduct: Product;
  fastProduct: Product;
  slowCoverDays: number;
  sumCurrentPrice: number;
  sumMinAllowedPrice: number;
  maxSafeDiscountPct: number;
  appliedDiscountPct: number;
  bundlePrice: number;
  bundleMarginPct: number;
}

export interface ProductAnalysis {
  product: Product;
  unitFamily: UnitFamily;
  baseQty: number;
  displayQty: number;
  displayUnitLabel: string;
  yourUnitPrice: number;
  grossProfitPerUnit: number;
  grossMarginPct: number;
  markupPct: number;
  trueProfitPerUnit: number;
  trueMarginPct: number;
  minAllowedPrice: number;
  matches: ProductMatch[];
  usableMatches: ProductMatch[];
  marketLowestUnitPrice: number | null;
  marketMedianUnitPrice: number | null;
  marketHighestUnitPrice: number | null;
  marketPackPrice: number | null;
  priceGapPct: number | null;
  pricePosition: PricePosition;
  monthlyUnits: { month: string; units: number; revenue: number }[];
  weeksOfSales: number;
  salesTrendPct: number | null;
  salesTrendLabel: SalesTrendLabel;
  avgDailyUnits30d: number;
  daysOfStockCover: number | null;
  stockStatus: StockStatus;
  elasticity: ElasticityEstimate;
  recommendation: Recommendation;
  healthScore: number; // 0 to 100
  healthLabel: 'Healthy' | 'Needs attention' | 'Act now';
  healthPenalties: { p1: number; p2: number; p3: number; p4: number };
  simulatedHealthScoreAfterRec: number;
  hasSufficientFreshData: boolean;
  dataQualityIssue?: string;
}

export interface MondayActionItem {
  id: string;
  type: 'price_change' | 'data_action';
  product_id?: string;
  titleEn: string;
  titleHi: string;
  reasonEn: string;
  reasonHi: string;
  currentPrice?: number;
  recommendedPrice?: number;
  status?: PriceStatus;
  confidence?: ConfidenceLevel;
  simulated30dGain?: number;
  actionTargetTab: string;
}

export interface DashboardSummary {
  totalProducts: number;
  overpricedCount: number;
  underpricedCount: number;
  competitiveCount: number;
  keepCount: number;
  averageGrossMarginPct: number;
  simulatedProfitGainA: number;
  simulatedProfitGainB: number;
  guardrailCompliancePct: number;
  failingGuardrailProducts: string[];
  timeToFirstInsightSeconds: number | null;
  businessHealthScore: number;
  businessHealthLabel: 'Healthy' | 'Needs attention' | 'Act now';
  simulatedBusinessHealthScore: number;
  dataQualityScorePct: number;
  productsWithGoodData: number;
  outdatedProductsCount: number;
  needsReviewMatchCount: number;
  mondayActions: MondayActionItem[];
  dailyInsightsEn: { id: string; title: string; detail: string; tone: 'danger' | 'amber' | 'emerald' | 'olive' }[];
  dailyInsightsHi: { id: string; title: string; detail: string; tone: 'danger' | 'amber' | 'emerald' | 'olive' }[];
  alerts: PriceChangeAlert[];
  bundles: SmartBundle[];
  isDemoDataMode: boolean;
}

export interface AppStorageState {
  products: Product[];
  sales: SaleRecord[];
  competitorListings: CompetitorListing[];
  matchDecisions: OwnerMatchDecision[];
  accuracyLabels: MatchAccuracyLabel[];
  recommendationDecisions: RecommendationDecisionRecord[];
  auditLog: AuditLogEntry[];
  eventReminders: EventReminder[];
  settings: Settings;
  importFinishedAt: string | null;
  firstInsightAt: string | null;
  hasUserUploadedData: boolean;
  hasCompletedOnboarding: boolean;
  geminiMatchSuggestions: Record<string, { same_product_type: boolean; variant_conflict: boolean; reason: string }>;
}
