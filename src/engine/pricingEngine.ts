import {
  CompetitorListing,
  ConfidenceDetails,
  ConfidenceLevel,
  DashboardSummary,
  ElasticityEstimate,
  EventReminder,
  MatchScoreBreakdown,
  MatchStatus,
  MondayActionItem,
  OwnerMatchDecision,
  PriceChangeAlert,
  PriceEndingStyle,
  PricePosition,
  PriceStatus,
  Product,
  ProductAnalysis,
  ProductMatch,
  Recommendation,
  RecommendationDecisionRecord,
  SaleRecord,
  SalesTrendLabel,
  Settings,
  SimulationResult,
  SmartBundle,
  StagedRolloutPlan,
  StockStatus,
  UnitFamily,
} from '../types/pricing';
import { formatINR, formatIndianNumber } from '../utils/format';

export const DEFAULT_SETTINGS: Settings = {
  businessName: 'GreenLeaf Organics',
  analysisDate: '2026-12-11',
  minimumMarginPct: 20,
  targetMarginPct: 30,
  marketBandPct: 10,
  priceStepCapPct: 10,
  staleDataLimitDays: 30,
  salesTrendLimitPct: 10,
  overstockDays: 60,
  lowStockDays: 7,
  defaultElasticity: -1.0,
  alertThresholdPct: 5,
  priceEndingStyle: 'ends_in_9',
  fixedCostPerUnit: 0,
  feePercent: 0,
  taxPercent: 0,
  language: 'en',
};

export function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

// ============================================================================
// A. MONEY & TRUE MARGIN CALCULATIONS (Section 3A + N3)
// ============================================================================

export function calcGrossProfitPerUnit(sellingPrice: number, costPrice: number): number {
  return roundTo(sellingPrice - costPrice, 2);
}

export function calcGrossMarginPct(sellingPrice: number, costPrice: number): number {
  if (sellingPrice <= 0) return 0;
  return roundTo(((sellingPrice - costPrice) / sellingPrice) * 100, 1);
}

export function calcMarkupPct(sellingPrice: number, costPrice: number): number {
  if (costPrice <= 0) return 0;
  return roundTo(((sellingPrice - costPrice) / costPrice) * 100, 1);
}

export function calcMinimumAllowedPrice(
  costPrice: number,
  minimumMarginPct: number,
  fixedCostPerUnit = 0,
  feePercent = 0,
  taxPercent = 0
): number {
  const minMarginFrac = Math.max(0, Math.min(0.9, minimumMarginPct / 100));
  const feeFrac = Math.max(0, Math.min(0.8, feePercent / 100));
  const taxFrac = Math.max(0, taxPercent / 100);
  const denom = 1 - minMarginFrac - feeFrac;
  if (denom <= 0.01) {
    return roundTo((costPrice + fixedCostPerUnit) * 10 * (1 + taxFrac), 2);
  }
  const preTaxMin = (costPrice + fixedCostPerUnit) / denom;
  const finalMin = preTaxMin * (1 + taxFrac);
  return roundTo(finalMin, 2);
}

export function calcTrueProfitAndMargin(
  sellingPrice: number,
  costPrice: number,
  fixedCostPerUnit = 0,
  feePercent = 0,
  taxPercent = 0
): { profitPerUnit: number; marginPct: number } {
  if (sellingPrice <= 0) return { profitPerUnit: -costPrice - fixedCostPerUnit, marginPct: 0 };
  const taxFrac = Math.max(0, taxPercent / 100);
  const feeFrac = Math.max(0, feePercent / 100);
  const netPrice = taxFrac > 0 ? sellingPrice / (1 + taxFrac) : sellingPrice;
  const feeAmount = netPrice * feeFrac;
  const profit = netPrice - costPrice - fixedCostPerUnit - feeAmount;
  const marginPct = netPrice > 0 ? (profit / netPrice) * 100 : 0;
  return {
    profitPerUnit: roundTo(profit, 2),
    marginPct: roundTo(marginPct, 1),
  };
}

export function checkGuardrail(
  proposedPrice: number,
  minAllowedPrice: number
): { valid: boolean; clampedPrice: number; reasonEn?: string; reasonHi?: string } {
  if (proposedPrice < minAllowedPrice - 0.001) {
    return {
      valid: false,
      clampedPrice: roundTo(minAllowedPrice, 2),
      reasonEn: `Price ${formatINR(proposedPrice, 2)} breaks the margin guardrail. Minimum allowed price is ${formatINR(minAllowedPrice, 2)}.`,
      reasonHi: `कीमत ${formatINR(proposedPrice, 2)} मार्जिन सुरक्षा सीमा (गार्डरेल) से नीचे है। न्यूनतम अनुमत कीमत ${formatINR(minAllowedPrice, 2)} है।`,
    };
  }
  return { valid: true, clampedPrice: proposedPrice };
}

// ============================================================================
// B. PACK SIZE, UNIT NORMALISATION & UNIT PRICE (Section 3B)
// ============================================================================

export interface NormalisedPack {
  family: UnitFamily;
  baseQty: number; // g, ml, or pieces
  displayQty: number; // 100 g, 100 ml, or 1 piece
  displayUnitLabel: string; // "per 100 g", "per 100 ml", "per 1 piece"
}

export function normalisePackSize(
  packSize: number,
  packUnitRaw: string,
  titleHint?: string
): NormalisedPack {
  let qty = Number(packSize) || 1;
  let unit = (packUnitRaw || 'g').trim().toLowerCase();

  // Handle multipack strings inside pack_unit or titleHint like "2 x 250 g"
  const multiMatch = (titleHint || '').match(/(\d+)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(kg|g|gm|gms|ml|l|ltr|litre|liter|pcs|pieces|pc|dozen|doz)/i);
  if (multiMatch && (!packSize || packSize <= 0)) {
    qty = parseFloat(multiMatch[1]) * parseFloat(multiMatch[2]);
    unit = multiMatch[3].toLowerCase();
  }

  // Weight family -> base g, display 100 g
  if (['kg', 'kgs', 'kilogram', 'kilograms'].includes(unit)) {
    return { family: 'weight', baseQty: qty * 1000, displayQty: 100, displayUnitLabel: 'per 100 g' };
  }
  if (['g', 'gm', 'gms', 'gram', 'grams'].includes(unit)) {
    return { family: 'weight', baseQty: qty, displayQty: 100, displayUnitLabel: 'per 100 g' };
  }
  if (['mg', 'milligram', 'milligrams'].includes(unit)) {
    return { family: 'weight', baseQty: qty / 1000, displayQty: 100, displayUnitLabel: 'per 100 g' };
  }

  // Volume family -> base ml, display 100 ml
  if (['l', 'ltr', 'ltrs', 'liter', 'liters', 'litre', 'litres'].includes(unit)) {
    return { family: 'volume', baseQty: qty * 1000, displayQty: 100, displayUnitLabel: 'per 100 ml' };
  }
  if (['ml', 'milliliter', 'milliliters', 'millilitre', 'millilitres'].includes(unit)) {
    return { family: 'volume', baseQty: qty, displayQty: 100, displayUnitLabel: 'per 100 ml' };
  }

  // Count family -> base pieces, display 1 piece
  if (['dozen', 'doz'].includes(unit)) {
    return { family: 'count', baseQty: qty * 12, displayQty: 1, displayUnitLabel: 'per 1 piece' };
  }
  return { family: 'count', baseQty: qty, displayQty: 1, displayUnitLabel: 'per 1 piece' };
}

export function parseMultipackString(text: string): NormalisedPack | null {
  const multi = text.match(/(\d+)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(kg|g|gm|gms|ml|l|ltr|litre|liter|pcs|pieces|pc|dozen|doz)\b/i);
  if (multi) {
    const total = parseFloat(multi[1]) * parseFloat(multi[2]);
    return normalisePackSize(total, multi[3]);
  }
  const single = text.match(/(\d+(?:\.\d+)?)\s*(kg|g|gm|gms|ml|l|ltr|litre|liter|pcs|pieces|pc|dozen|doz|bags|sachets|bars|packs)\b/i);
  if (single) {
    return normalisePackSize(parseFloat(single[1]), single[2]);
  }
  return null;
}

export function calcUnitPrice(price: number, pack: NormalisedPack): number {
  if (pack.baseQty <= 0) return 0;
  return roundTo((price / pack.baseQty) * pack.displayQty, 2);
}

// ============================================================================
// C. PRODUCT MATCHING ENGINE (Section 3C)
// ============================================================================

const FILLER_WORDS = new Set([
  'premium',
  'best',
  'fresh',
  'pack',
  'of',
  'pure',
  'finest',
  'select',
  'classic',
  'choice',
  'jar',
  'bottle',
  'pouch',
  'box',
  'tin',
  'can',
  'combo',
  'original',
  'authentic',
  'handpicked',
  'farm',
  'quality',
  'grade',
  'super',
  'special',
  'healthy',
  'daily',
  'natural', // handled via synonym map when organic present
]);

const VARIANT_CONFLICT_PAIRS: [string[], string[]][] = [
  [['raw', 'unroasted'], ['roasted']],
  [['salted'], ['unsalted']],
  [['whole', 'beans', 'pods', 'seeds', 'kernels'], ['powder', 'ground', 'flour', 'crushed']],
  [['plain', 'unflavoured', 'unflavored', 'classic'], ['flavoured', 'flavored', 'masala', 'spiced', 'chocolate', 'vanilla', 'strawberry', 'mango', 'honey-roasted', 'peri-peri', 'mint', 'ginger', 'lemon', 'cinnamon', 'cardamom']],
  [['cold-pressed', 'coldpressed', 'extra-virgin', 'extravirgin', 'wood-pressed'], ['refined']],
  [['sugar-free', 'sugarfree', 'unsweetened'], ['sweetened', 'jaggery', 'honey-glazed']],
  [['crunchy', 'chunky'], ['creamy', 'smooth']],
  [['a2', 'bilona'], ['regular', 'standard']],
];

const FLAVOUR_KEYWORDS = [
  'chocolate',
  'cocoa',
  'vanilla',
  'strawberry',
  'mango',
  'mint',
  'ginger',
  'lemon',
  'tulsi',
  'cardamom',
  'cinnamon',
  'turmeric',
  'pepper',
  'rose',
  'saffron',
  'chamomile',
  'jasmine',
  'hibiscus',
  'berry',
  'blueberry',
  'cranberry',
  'orange',
  'espresso',
  'coffee',
  'masala',
  'peri',
  'chili',
  'chilli',
  'garlic',
  'herb',
  'matcha',
  'earl',
  'darjeeling',
  'assam',
];

const ALL_VARIANT_KEYWORDS = [
  'organic',
  'raw',
  'roasted',
  'salted',
  'unsalted',
  'flavoured',
  'flavored',
  'cold-pressed',
  'extra-virgin',
  'whole',
  'powder',
  'ground',
  'sugar-free',
  'plain',
  'creamy',
  'crunchy',
  'refined',
  ...FLAVOUR_KEYWORDS,
];

export function normaliseProductName(title: string): {
  tokens: string[];
  variants: Set<string>;
  flavours: Set<string>;
} {
  let clean = title.toLowerCase();
  // Normalize hyphenated variants before stripping punctuation
  clean = clean
    .replace(/cold\s*-?\s*pressed/g, 'cold-pressed')
    .replace(/extra\s*-?\s*virgin/g, 'extra-virgin')
    .replace(/sugar\s*-?\s*free/g, 'sugar-free')
    .replace(/wood\s*-?\s*pressed/g, 'wood-pressed')
    .replace(/peri\s*-?\s*peri/g, 'peri-peri');

  // Remove size patterns
  clean = clean.replace(/\b\d+\s*[x×]\s*\d+(?:\.\d+)?\s*(kg|g|gm|gms|ml|l|ltr|litre|liter|pcs|pieces|pc|dozen|doz)\b/gi, ' ');
  clean = clean.replace(/\b\d+(?:\.\d+)?\s*(kg|g|gm|gms|ml|l|ltr|litre|liter|pcs|pieces|pc|dozen|doz|bags|sachets|bars)\b/gi, ' ');

  // Remove non-alphanumeric except hyphens
  clean = clean.replace(/[^a-z0-9-\s]/g, ' ');

  const rawWords = clean.split(/\s+/).filter(Boolean);
  const variants = new Set<string>();
  const flavours = new Set<string>();
  const tokens: string[] = [];

  for (const w of rawWords) {
    // Map natural -> organic synonym for scoring
    const mapped = w === 'natural' ? 'organic' : w;
    if (ALL_VARIANT_KEYWORDS.includes(mapped)) {
      variants.add(mapped);
    }
    if (FLAVOUR_KEYWORDS.includes(mapped)) {
      flavours.add(mapped);
    }
    if (!FILLER_WORDS.has(w) || mapped === 'organic') {
      // Singularize simple plurals for better token match (almonds -> almond, oats -> oat)
      const singular =
        mapped.length > 4 && mapped.endsWith('s') && !mapped.endsWith('ss')
          ? mapped.slice(0, -1)
          : mapped;
      tokens.push(singular);
    }
  }

  return {
    tokens: Array.from(new Set(tokens)),
    variants,
    flavours,
  };
}

export function detectVariantConflict(
  a: { variants: Set<string>; flavours: Set<string> },
  b: { variants: Set<string>; flavours: Set<string> }
): { conflict: boolean; reason?: string } {
  // Check explicit opposing pairs
  for (const [group1, group2] of VARIANT_CONFLICT_PAIRS) {
    const aIn1 = group1.some((k) => a.variants.has(k));
    const aIn2 = group2.some((k) => a.variants.has(k));
    const bIn1 = group1.some((k) => b.variants.has(k));
    const bIn2 = group2.some((k) => b.variants.has(k));
    if ((aIn1 && bIn2) || (aIn2 && bIn1)) {
      const termA = [...a.variants].find((k) => (aIn1 ? group1 : group2).includes(k));
      const termB = [...b.variants].find((k) => (aIn1 ? group2 : group1).includes(k));
      return { conflict: true, reason: `Variant conflict: "${termA}" vs "${termB}"` };
    }
  }

  // Check conflicting flavours (if both have flavours and no overlap, or one is explicitly flavoured while other isn't)
  if (a.flavours.size > 0 && b.flavours.size > 0) {
    const overlap = [...a.flavours].some((f) => b.flavours.has(f));
    if (!overlap) {
      return {
        conflict: true,
        reason: `Flavour conflict: "${[...a.flavours].join(', ')}" vs "${[...b.flavours].join(', ')}"`,
      };
    }
  } else if (a.flavours.size !== b.flavours.size) {
    // One has an explicit flavour and the other doesn't (e.g. Plain Peanut Butter vs Chocolate Peanut Butter)
    const extraFlavour = a.flavours.size > 0 ? [...a.flavours][0] : [...b.flavours][0];
    return {
      conflict: true,
      reason: `Flavour mismatch: one listing specifies "${extraFlavour}"`,
    };
  }

  return { conflict: false };
}

export function tokenSetRatio(tokensA: string[], tokensB: string[]): number {
  if (tokensA.length === 0 || tokensB.length === 0) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection++;
  }
  const union = new Set([...setA, ...setB]).size;
  const minSize = Math.min(setA.size, setB.size);
  // Blend Dice coefficient and containment ratio (token-set ratio)
  const dice = (2 * intersection) / (setA.size + setB.size);
  const containment = intersection / minSize;
  const jaccard = intersection / union;
  return Math.min(1, dice * 0.55 + containment * 0.3 + jaccard * 0.15);
}

export function scoreProductMatch(
  product: Product,
  listing: CompetitorListing,
  analysisDate: string,
  staleDataLimitDays: number,
  ownerDecision?: OwnerMatchDecision,
  geminiSuggestion?: { same_product_type: boolean; variant_conflict: boolean; reason: string }
): ProductMatch {
  const normProd = normaliseProductName(product.product_name);
  const normComp = normaliseProductName(listing.listing_title);

  const prodPack = normalisePackSize(product.pack_size, product.pack_unit, product.product_name);
  const compPack = normalisePackSize(listing.pack_size, listing.pack_unit, listing.listing_title);

  const unitFamilyMismatch = prodPack.family !== compPack.family;
  const variantCheck = detectVariantConflict(normProd, normComp);

  // 1. Name similarity (50%)
  const sim = tokenSetRatio(normProd.tokens, normComp.tokens);
  const nameScore = roundTo(sim * 50, 1);

  // 2. Same category (15%)
  const sameCategory =
    !listing.category ||
    listing.category.trim().toLowerCase() === product.category.trim().toLowerCase();
  const categoryScore = sameCategory ? 15 : 0;

  // 3. Same unit family & pack size between 0.25x and 4x (20%)
  const sizeRatio = prodPack.baseQty > 0 ? compPack.baseQty / prodPack.baseQty : 0;
  const sizeInRange = !unitFamilyMismatch && sizeRatio >= 0.25 && sizeRatio <= 4.0;
  const sizeScore = sizeInRange ? 20 : !unitFamilyMismatch ? 8 : 0;

  // 4. Variant keywords agree (15%)
  const variantScore = variantCheck.conflict ? 0 : 15;

  const totalScore = Math.min(100, Math.round(nameScore + categoryScore + sizeScore + variantScore));

  // Brand comparison: different brand caps status at Probable Match
  const prodBrand = (product.brand || '').trim().toLowerCase();
  const compBrand = (listing.brand || '').trim().toLowerCase();
  const differentBrand = Boolean(prodBrand && compBrand && prodBrand !== compBrand);

  const reasons: string[] = [
    `Name similarity: ${Math.round(sim * 100)}% (${nameScore}/50)`,
    sameCategory ? 'Same category (+15)' : 'Different category (0/15)',
    unitFamilyMismatch
      ? `Unit family mismatch: ${prodPack.family} vs ${compPack.family} (0/20)`
      : sizeInRange
      ? `Pack size compatible (${roundTo(sizeRatio, 2)}x, +20)`
      : `Pack size ratio ${roundTo(sizeRatio, 2)}x outside 0.25x–4x (+8)`,
    variantCheck.conflict
      ? `${variantCheck.reason} (0/15)`
      : 'Variant keywords compatible (+15)',
  ];
  if (differentBrand) {
    reasons.push(`Different brand (${listing.brand} vs ${product.brand}) — capped at Probable Match`);
  }

  let engineStatus: MatchStatus;
  if (unitFamilyMismatch || variantCheck.conflict || totalScore < 50) {
    engineStatus = 'Not Comparable';
  } else if (totalScore >= 90) {
    engineStatus = differentBrand ? 'Probable Match' : 'Exact Match';
  } else if (totalScore >= 70) {
    engineStatus = 'Probable Match';
  } else {
    engineStatus = 'Needs Review';
  }

  // Apply optional Gemini assist ONLY for 50–89 scores, and code rules STILL override conflicts
  if (
    geminiSuggestion &&
    totalScore >= 50 &&
    totalScore <= 89 &&
    !unitFamilyMismatch &&
    !variantCheck.conflict
  ) {
    if (geminiSuggestion.variant_conflict || !geminiSuggestion.same_product_type) {
      engineStatus = 'Not Comparable';
      reasons.push(`Gemini Assist flagged non-match: ${geminiSuggestion.reason}`);
    } else if (engineStatus === 'Needs Review') {
      reasons.push(`Gemini Assist suggests same product type: ${geminiSuggestion.reason}`);
    }
  }

  let effectiveStatus: MatchStatus = engineStatus;
  if (ownerDecision?.decision === 'confirmed') {
    effectiveStatus = 'Exact Match';
  } else if (ownerDecision?.decision === 'rejected') {
    effectiveStatus = 'Not Comparable';
  }

  const ageDays = diffDays(analysisDate, listing.collection_date);
  const isOutdated = ageDays > staleDataLimitDays;
  const unitPrice = calcUnitPrice(listing.price, compPack);

  const breakdown: MatchScoreBreakdown = {
    nameScore,
    categoryScore,
    sizeScore,
    variantScore,
    reasons,
    variantConflict: variantCheck.conflict,
    unitFamilyMismatch,
    differentBrand,
  };

  return {
    product_id: product.product_id,
    listing_id: listing.listing_id,
    listing,
    score: totalScore,
    engineStatus,
    effectiveStatus,
    ownerDecision: ownerDecision?.decision,
    includeOutlier: ownerDecision?.include_outlier,
    breakdown,
    unitPrice,
    displayUnitLabel: compPack.displayUnitLabel,
    ageDays,
    isOutdated,
    isOutlier: false,
    usableInMarket: false,
    geminiSuggestion,
  };
}

// ============================================================================
// D. MARKET STATS, OUTLIERS, GAP & POSITION (Section 3B)
// ============================================================================

export function calcMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return roundTo(sorted[mid], 2);
  }
  return roundTo((sorted[mid - 1] + sorted[mid]) / 2, 2);
}

export function calcPercentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * p;
  const lower = Math.floor(idx);
  const upper = Math.ceil(idx);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (idx - lower);
}

export function applyOutlierDetection(matches: ProductMatch[]): ProductMatch[] {
  // Candidate pool: Exact Match, Probable Match, or owner-confirmed, and fresh (not outdated)
  const candidates = matches.filter(
    (m) =>
      !m.isOutdated &&
      m.ownerDecision !== 'rejected' &&
      (m.effectiveStatus === 'Exact Match' ||
        m.effectiveStatus === 'Probable Match' ||
        m.ownerDecision === 'confirmed')
  );

  const prices = candidates.map((c) => c.unitPrice).sort((a, b) => a - b);
  const median = calcMedian(prices);

  let lowerFence = -Infinity;
  let upperFence = Infinity;
  const useIQR = prices.length >= 5;

  if (useIQR) {
    const q1 = calcPercentile(prices, 0.25);
    const q3 = calcPercentile(prices, 0.75);
    const iqr = q3 - q1;
    lowerFence = q1 - 1.5 * iqr;
    upperFence = q3 + 1.5 * iqr;
  }

  return matches.map((m) => {
    const isCandidate =
      !m.isOutdated &&
      m.ownerDecision !== 'rejected' &&
      (m.effectiveStatus === 'Exact Match' ||
        m.effectiveStatus === 'Probable Match' ||
        m.ownerDecision === 'confirmed');

    if (!isCandidate) {
      return { ...m, usableInMarket: false };
    }

    let isOutlier = false;
    let outlierReason: string | undefined;
    let effectiveStatus = m.effectiveStatus;

    if (useIQR) {
      if (m.unitPrice < lowerFence || m.unitPrice > upperFence) {
        isOutlier = true;
        outlierReason = `Unit price ${formatINR(m.unitPrice, 2)} is outside IQR fence [${formatINR(Math.max(0, lowerFence), 2)} – ${formatINR(upperFence, 2)}]`;
      }
    } else if (prices.length >= 3 && median > 0) {
      const dev = Math.abs(m.unitPrice - median) / median;
      if (dev > 0.5) {
        isOutlier = true;
        outlierReason = `More than 50% away from median (${formatINR(median, 2)}) with fewer than 5 listings — flagged as Needs Review`;
        if (m.ownerDecision !== 'confirmed' && !m.includeOutlier) {
          effectiveStatus = 'Needs Review';
        }
      }
    }

    const usableInMarket = !isOutlier || Boolean(m.includeOutlier);
    return {
      ...m,
      effectiveStatus,
      isOutlier,
      outlierReason,
      usableInMarket,
    };
  });
}

export function calcPriceGapPct(yourUnitPrice: number, medianUnitPrice: number): number {
  if (medianUnitPrice <= 0) return 0;
  return roundTo(((yourUnitPrice - medianUnitPrice) / medianUnitPrice) * 100, 1);
}

export function calcPricePosition(
  yourUnitPrice: number,
  lowest: number,
  median: number,
  highest: number,
  bandPct: number
): PricePosition {
  const gap = calcPriceGapPct(yourUnitPrice, median);
  if (yourUnitPrice <= lowest) return 'Lowest';
  if (yourUnitPrice >= highest) return 'Highest';
  if (gap < -bandPct) return 'Below market';
  if (gap > bandPct) return 'Above market';
  return 'At market';
}

// ============================================================================
// E. SALES TREND & STOCK COVER (Section 3D)
// ============================================================================

export function calcSalesTrend(
  monthlyUnits: number[],
  weeksOfSales: number,
  salesTrendLimitPct = 10
): { trendPctPerMonth: number | null; label: SalesTrendLabel } {
  if (weeksOfSales < 8 || monthlyUnits.length < 2) {
    return { trendPctPerMonth: null, label: 'Insufficient data' };
  }

  const n = monthlyUnits.length;
  const meanX = (n - 1) / 2;
  const meanY = monthlyUnits.reduce((s, y) => s + y, 0) / n;
  if (meanY <= 0) {
    return { trendPctPerMonth: 0, label: 'Stable' };
  }

  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (i - meanX) * (monthlyUnits[i] - meanY);
    den += (i - meanX) * (i - meanX);
  }
  const slope = den > 0 ? num / den : 0;
  const trendPctPerMonth = roundTo((slope / meanY) * 100, 1);

  let label: SalesTrendLabel = 'Stable';
  if (trendPctPerMonth >= salesTrendLimitPct) {
    label = 'Growing';
  } else if (trendPctPerMonth <= -salesTrendLimitPct) {
    label = 'Declining';
  }

  return { trendPctPerMonth, label };
}

export function calcStockCover(
  stockQuantity: number,
  unitsLast30Days: number,
  overstockDays = 60,
  lowStockDays = 7
): { avgDailyUnits: number; daysOfCover: number | null; status: StockStatus } {
  const avgDailyUnits = unitsLast30Days / 30;
  if (avgDailyUnits <= 0) {
    return { avgDailyUnits: 0, daysOfCover: null, status: 'No sales data' };
  }
  const daysOfCover = roundTo(stockQuantity / avgDailyUnits, 1);
  let status: StockStatus = 'Healthy';
  if (daysOfCover > overstockDays) status = 'Overstock';
  else if (daysOfCover < lowStockDays) status = 'Low stock';
  return { avgDailyUnits: roundTo(avgDailyUnits, 2), daysOfCover, status };
}

// ============================================================================
// F. PRICE ENDINGS, DECISION ENGINE & CONFIDENCE (Section 3D + N4 + N5 + N7 + N8)
// ============================================================================

export function applyPriceEnding(
  rawPrice: number,
  style: PriceEndingStyle,
  direction: 'up' | 'down' | 'hold',
  marketPackPrice: number | null,
  minAllowedPrice: number
): number {
  let price = Math.max(rawPrice, minAllowedPrice);

  if (style === 'none' || direction === 'hold') {
    return Math.max(roundTo(price, 2), minAllowedPrice);
  }

  const targetDigit = style === 'ends_in_9' ? 9 : 5;

  const roundUpToDigit = (val: number, digit: number): number => {
    const ceilInt = Math.ceil(val);
    const mod = ceilInt % 10;
    const diff = (digit - mod + 10) % 10;
    return ceilInt + diff;
  };

  const roundDownToDigit = (val: number, digit: number): number => {
    const floorInt = Math.floor(val);
    const mod = floorInt % 10;
    const diff = (mod - digit + 10) % 10;
    return Math.max(0, floorInt - diff);
  };

  // Spec rule: always round UP to the next ending so margin is never hurt.
  // For increases, if rounding up passes the market pack price, round down instead.
  let ended = roundUpToDigit(price, targetDigit);
  if (direction === 'up' && marketPackPrice !== null && ended > marketPackPrice) {
    const downCandidate = roundDownToDigit(marketPackPrice, targetDigit);
    if (downCandidate >= minAllowedPrice) {
      ended = downCandidate;
    } else {
      // Guardrail wins over ending rule
      ended = Math.ceil(minAllowedPrice);
    }
  }

  // Guardrail check runs AFTER rounding
  if (ended < minAllowedPrice) {
    ended = roundUpToDigit(minAllowedPrice, targetDigit);
  }

  return ended;
}

export function calcConfidence(
  usableMatches: ProductMatch[],
  weeksOfSales: number,
  staleDataLimitDays: number
): ConfidenceDetails {
  if (usableMatches.length === 0) {
    return {
      level: 'Low',
      score: 0,
      matchesPoints: 0,
      qualityPoints: 0,
      agePoints: 0,
      salesPoints: weeksOfSales >= 8 ? 2 : weeksOfSales >= 4 ? 1 : 0,
      reasons: ['No fresh usable competitor matches available'],
      reasonsHi: ['कोई ताज़ा और उपयोगी प्रतिस्पर्धी मिलान उपलब्ध नहीं है'],
    };
  }

  const matchesPoints = usableMatches.length >= 3 ? 2 : 1;
  const allExactOrConfirmed = usableMatches.every(
    (m) => m.effectiveStatus === 'Exact Match' || m.ownerDecision === 'confirmed'
  );
  const qualityPoints = allExactOrConfirmed ? 2 : 1;

  const freshestAge = Math.min(...usableMatches.map((m) => m.ageDays));
  const agePoints = freshestAge <= 7 ? 2 : freshestAge <= staleDataLimitDays ? 1 : 0;

  const salesPoints = weeksOfSales >= 8 ? 2 : weeksOfSales >= 4 ? 1 : 0;

  const total = matchesPoints + qualityPoints + agePoints + salesPoints;
  const level: ConfidenceLevel = total >= 6 ? 'High' : total >= 3 ? 'Medium' : 'Low';

  const reasons = [
    `${usableMatches.length} usable competitor match${usableMatches.length === 1 ? '' : 'es'} (+${matchesPoints}/2)`,
    allExactOrConfirmed ? 'All matches Exact or owner-confirmed (+2/2)' : 'Mixed Exact/Probable match quality (+1/2)',
    freshestAge <= 7
      ? `Fresh market data (${freshestAge}d old, +2/2)`
      : freshestAge <= staleDataLimitDays
      ? `Recent market data (${freshestAge}d old, +1/2)`
      : `Outdated market data (${freshestAge}d old, 0/2)`,
    weeksOfSales >= 8
      ? `${weeksOfSales} weeks of sales history (+2/2)`
      : weeksOfSales >= 4
      ? `${weeksOfSales} weeks of sales history (+1/2)`
      : `Under 4 weeks of sales history (0/2)`,
  ];

  const reasonsHi = [
    `${usableMatches.length} उपयोगी प्रतिस्पर्धी मिलान (+${matchesPoints}/2)`,
    allExactOrConfirmed ? 'सभी मिलान सटीक या मालिक द्वारा पुष्ट (+2/2)' : 'मिश्रित सटीक/संभावित मिलान गुणवत्ता (+1/2)',
    freshestAge <= 7
      ? `ताज़ा बाज़ार डेटा (${freshestAge} दिन पुराना, +2/2)`
      : freshestAge <= staleDataLimitDays
      ? `हालिया बाज़ार डेटा (${freshestAge} दिन पुराना, +1/2)`
      : `पुराना बाज़ार डेटा (${freshestAge} दिन पुराना, 0/2)`,
    weeksOfSales >= 8
      ? `${weeksOfSales} सप्ताह का बिक्री इतिहास (+2/2)`
      : weeksOfSales >= 4
      ? `${weeksOfSales} सप्ताह का बिक्री इतिहास (+1/2)`
      : `4 सप्ताह से कम बिक्री इतिहास (0/2)`,
  ];

  return {
    level,
    score: total,
    matchesPoints,
    qualityPoints,
    agePoints,
    salesPoints,
    reasons,
    reasonsHi,
  };
}

export interface CoreDecisionInput {
  product: Product;
  usableMatches: ProductMatch[];
  allMatchesOutdated: boolean;
  marketMedianUnitPrice: number | null;
  marketPackPrice: number | null;
  priceGapPct: number | null;
  salesTrendLabel: SalesTrendLabel;
  salesTrendPct: number | null;
  weeksOfSales: number;
  stockStatus: StockStatus;
  daysOfStockCover: number | null;
  elasticity: ElasticityEstimate;
  settings: Settings;
}

export function computeRecommendation(input: CoreDecisionInput): Recommendation {
  const {
    product,
    usableMatches,
    allMatchesOutdated,
    marketMedianUnitPrice,
    marketPackPrice,
    priceGapPct,
    salesTrendLabel,
    salesTrendPct,
    weeksOfSales,
    stockStatus,
    daysOfStockCover,
    elasticity,
    settings,
  } = input;

  const minMarginPct = product.min_margin_override ?? settings.minimumMarginPct;
  const fixedCost = product.fixed_cost_override ?? settings.fixedCostPerUnit;
  const feePct = product.fee_percent_override ?? settings.feePercent;
  const taxPct = settings.taxPercent;

  const minAllowedPrice = calcMinimumAllowedPrice(product.cost_price, minMarginPct, 0, 0, 0);
  const trueMinAllowedPrice = calcMinimumAllowedPrice(
    product.cost_price,
    minMarginPct,
    fixedCost,
    feePct,
    taxPct
  );
  const activeGuardrailMin =
    fixedCost > 0 || feePct > 0 || taxPct > 0 ? trueMinAllowedPrice : minAllowedPrice;

  const currentMarginPct = calcGrossMarginPct(product.selling_price, product.cost_price);
  const currentTrue = calcTrueProfitAndMargin(
    product.selling_price,
    product.cost_price,
    fixedCost,
    feePct,
    taxPct
  );

  const confidence = calcConfidence(usableMatches, weeksOfSales, settings.staleDataLimitDays);
  const stepCap = product.selling_price * (settings.priceStepCapPct / 100);

  let status: PriceStatus = 'COMPETITIVE';
  let subStatus: Recommendation['subStatus'];
  let rawTarget = product.selling_price;
  let direction: 'up' | 'down' | 'hold' = 'hold';
  const reasonCodes: string[] = [];
  const formulaNotes: string[] = [];

  // EXACT DECISION ORDER (Section 3D):
  // 1) No usable matches or all data outdated -> KEEP, Low confidence
  if (usableMatches.length === 0 || marketPackPrice === null || priceGapPct === null) {
    status = 'KEEP CURRENT PRICE';
    subStatus = allMatchesOutdated ? 'outdated' : 'no_data';
    reasonCodes.push(allMatchesOutdated ? 'ALL_DATA_OUTDATED' : 'NO_USABLE_MATCHES');
  } else if (priceGapPct > settings.marketBandPct) {
    // 2) Gap above +band: if Declining -> OVERPRICED, else KEEP (premium)
    if (salesTrendLabel === 'Declining') {
      status = 'OVERPRICED';
      direction = 'down';
      const step = Math.min(product.selling_price - marketPackPrice, stepCap);
      rawTarget = product.selling_price - Math.max(0, step);
      reasonCodes.push('ABOVE_MARKET_BAND', 'SALES_DECLINING');
      formulaNotes.push(
        `Step cut = min(${formatINR(product.selling_price - marketPackPrice, 2)}, ${settings.priceStepCapPct}% cap ${formatINR(stepCap, 2)}) = ${formatINR(step, 2)} -> raw ${formatINR(rawTarget, 2)}`
      );
    } else {
      status = 'KEEP CURRENT PRICE';
      subStatus = 'premium';
      reasonCodes.push('PREMIUM_POSITIONING');
    }
  } else if (priceGapPct < -settings.marketBandPct) {
    // 3) Gap below -band: if margin below target and not Declining -> UNDERPRICED, else KEEP (value)
    if (currentMarginPct < settings.targetMarginPct && salesTrendLabel !== 'Declining') {
      status = 'UNDERPRICED';
      direction = 'up';
      const step = Math.min(marketPackPrice - product.selling_price, stepCap);
      rawTarget = Math.min(marketPackPrice, product.selling_price + Math.max(0, step));
      reasonCodes.push('BELOW_MARKET_BAND', 'MARGIN_BELOW_TARGET', 'SALES_NOT_DECLINING');
      formulaNotes.push(
        `Step raise = min(${formatINR(marketPackPrice - product.selling_price, 2)}, ${settings.priceStepCapPct}% cap ${formatINR(stepCap, 2)}) = ${formatINR(step, 2)} -> raw ${formatINR(rawTarget, 2)}`
      );
    } else {
      status = 'KEEP CURRENT PRICE';
      subStatus = 'value';
      reasonCodes.push('VALUE_POSITIONING');
    }
  } else {
    // 4) Else COMPETITIVE
    status = 'COMPETITIVE';
    reasonCodes.push('WITHIN_MARKET_BAND');
  }

  // N4: Stock-aware pricing advice (adds to reason text; never overrides guardrail or step cap)
  let stockAdviceEn: string | undefined;
  let stockAdviceHi: string | undefined;
  if (
    stockStatus === 'Overstock' &&
    daysOfStockCover !== null &&
    (status === 'COMPETITIVE' || status === 'OVERPRICED') &&
    subStatus !== 'premium'
  ) {
    stockAdviceEn = `Overstock alert (${daysOfStockCover} days of cover > ${settings.overstockDays}d): consider a controlled clearance step within the ${settings.priceStepCapPct}% step cap to free cash.`;
    stockAdviceHi = `अधिक स्टॉक चेतावनी (${daysOfStockCover} दिनों का स्टॉक > ${settings.overstockDays} दिन): नकदी मुक्त करने के लिए ${settings.priceStepCapPct}% सीमा के भीतर नियंत्रित छूट पर विचार करें।`;
    reasonCodes.push('OVERSTOCK_CLEARANCE_NOTE');
  } else if (stockStatus === 'Low stock' && daysOfStockCover !== null && salesTrendLabel === 'Growing') {
    stockAdviceEn = `Low stock (${daysOfStockCover} days of cover < ${settings.lowStockDays}d) with growing demand: do not discount; restock soon${marketPackPrice && product.selling_price < marketPackPrice ? ' and consider holding or raising slightly toward market median.' : '.'}`;
    stockAdviceHi = `कम स्टॉक (${daysOfStockCover} दिनों का स्टॉक < ${settings.lowStockDays} दिन) और बढ़ती मांग: छूट न दें; जल्द रीस्टॉक करें।`;
    reasonCodes.push('LOW_STOCK_RESTOCK_NOTE');
    if (status === 'OVERPRICED') {
      // Do not discount low stock with growing sales
      direction = 'hold';
      rawTarget = product.selling_price;
    }
  }

  // With Low confidence, do not give a confident price change
  if (confidence.level === 'Low' && (status === 'OVERPRICED' || status === 'UNDERPRICED')) {
    direction = 'hold';
    rawTarget = product.selling_price;
    reasonCodes.push('LOW_CONFIDENCE_HOLD');
  }

  // Guardrail clamp BEFORE rounding
  let guardrailClamped = false;
  if (rawTarget < activeGuardrailMin) {
    guardrailClamped = true;
    formulaNotes.push(
      `Guardrail clamped ${formatINR(rawTarget, 2)} up to minimum allowed price ${formatINR(activeGuardrailMin, 2)} (${minMarginPct}% min margin).`
    );
    rawTarget = activeGuardrailMin;
    reasonCodes.push('GUARDRAIL_CLAMPED');
  }

  // Apply price ending rule (N7) and final guardrail check
  let recommendedPrice =
    direction === 'hold'
      ? Math.max(product.selling_price, activeGuardrailMin)
      : applyPriceEnding(
          rawTarget,
          settings.priceEndingStyle,
          direction,
          marketPackPrice,
          activeGuardrailMin
        );

  if (recommendedPrice < activeGuardrailMin) {
    guardrailClamped = true;
    recommendedPrice = activeGuardrailMin;
  }

  // Also ensure even HOLD products that are currently violating guardrail flag it and lift recommendation to guardrail min
  if (direction === 'hold' && product.selling_price < activeGuardrailMin) {
    guardrailClamped = true;
    recommendedPrice = applyPriceEnding(
      activeGuardrailMin,
      settings.priceEndingStyle,
      'up',
      null,
      activeGuardrailMin
    );
    formulaNotes.push(
      `Current selling price ${formatINR(product.selling_price)} is below minimum allowed price ${formatINR(activeGuardrailMin, 2)}; raised to ${formatINR(recommendedPrice)}.`
    );
    reasonCodes.push('CURRENT_BELOW_GUARDRAIL');
  }

  const projectedMarginPct = calcGrossMarginPct(recommendedPrice, product.cost_price);
  const projectedTrue = calcTrueProfitAndMargin(
    recommendedPrice,
    product.cost_price,
    fixedCost,
    feePct,
    taxPct
  );

  // Staged rollout (N8)
  let stagedRollout: StagedRolloutPlan = {
    needed: false,
    step1Price: recommendedPrice,
    step2Price: recommendedPrice,
    gapRemainingAfterStep1: 0,
  };
  if (
    marketPackPrice !== null &&
    (status === 'OVERPRICED' || status === 'UNDERPRICED') &&
    Math.abs(product.selling_price - marketPackPrice) > stepCap + 1
  ) {
    const step2Cap = recommendedPrice * (settings.priceStepCapPct / 100);
    const rawStep2 =
      status === 'OVERPRICED'
        ? Math.max(activeGuardrailMin, recommendedPrice - Math.min(recommendedPrice - marketPackPrice, step2Cap))
        : Math.min(marketPackPrice, recommendedPrice + Math.min(marketPackPrice - recommendedPrice, step2Cap));
    const step2Price = applyPriceEnding(
      rawStep2,
      settings.priceEndingStyle,
      status === 'OVERPRICED' ? 'down' : 'up',
      marketPackPrice,
      activeGuardrailMin
    );
    if (Math.abs(step2Price - recommendedPrice) >= 1) {
      stagedRollout = {
        needed: true,
        step1Price: recommendedPrice,
        step2Price,
        gapRemainingAfterStep1: roundTo(Math.abs(marketPackPrice - recommendedPrice), 2),
      };
    }
  }

  // Simulate 30-day profit delta under Scenario A & B for this recommendation
  const sim = simulatePriceChange(product, recommendedPrice, elasticity, settings);

  // Build bilingual plain-language explanations (N5) using exact engine numbers
  const { reasonEn, reasonHi } = buildExplanationText({
    product,
    status,
    subStatus,
    recommendedPrice,
    marketPackPrice,
    priceGapPct,
    salesTrendLabel,
    salesTrendPct,
    currentMarginPct,
    projectedMarginPct,
    activeGuardrailMin,
    guardrailClamped,
    stockAdviceEn,
    stockAdviceHi,
    settings,
  });

  const sources = Array.from(new Set(usableMatches.map((m) => m.listing.source_name)));
  const latestDate =
    usableMatches.length > 0
      ? usableMatches.map((m) => m.listing.collection_date).sort().reverse()[0]
      : null;

  return {
    product_id: product.product_id,
    status,
    subStatus,
    currentPrice: product.selling_price,
    recommendedPrice,
    marketMedianUnitPrice,
    marketPackPrice,
    minAllowedPrice,
    trueMinAllowedPrice,
    guardrailClamped,
    guardrailCompliant: recommendedPrice >= activeGuardrailMin - 0.001,
    currentMarginPct,
    projectedMarginPct,
    currentTrueMarginPct: currentTrue.marginPct,
    projectedTrueMarginPct: projectedTrue.marginPct,
    priceDifference: roundTo(recommendedPrice - product.selling_price, 2),
    priceDifferencePct:
      product.selling_price > 0
        ? roundTo(((recommendedPrice - product.selling_price) / product.selling_price) * 100, 1)
        : 0,
    reasonEn,
    reasonHi,
    reasonCodes,
    formulaNotes,
    confidence,
    stagedRollout,
    stockAdviceEn,
    stockAdviceHi,
    sourceSummary: sources.length > 0 ? sources.join(', ') : 'No fresh source',
    lastUpdatedDate: latestDate,
    simulated30dProfitDeltaA: sim.scenarioA.grossProfitDelta,
    simulated30dProfitDeltaB: sim.scenarioB.grossProfitDelta,
  };
}

function buildExplanationText(params: {
  product: Product;
  status: PriceStatus;
  subStatus?: Recommendation['subStatus'];
  recommendedPrice: number;
  marketPackPrice: number | null;
  priceGapPct: number | null;
  salesTrendLabel: SalesTrendLabel;
  salesTrendPct: number | null;
  currentMarginPct: number;
  projectedMarginPct: number;
  activeGuardrailMin: number;
  guardrailClamped: boolean;
  stockAdviceEn?: string;
  stockAdviceHi?: string;
  settings: Settings;
}): { reasonEn: string; reasonHi: string } {
  const {
    product,
    status,
    subStatus,
    recommendedPrice,
    marketPackPrice,
    priceGapPct,
    salesTrendLabel,
    salesTrendPct,
    currentMarginPct,
    projectedMarginPct,
    activeGuardrailMin,
    guardrailClamped,
    stockAdviceEn,
    stockAdviceHi,
    settings,
  } = params;

  const curStr = formatINR(product.selling_price);
  const recStr = formatINR(recommendedPrice);
  const mktStr = marketPackPrice !== null ? formatINR(marketPackPrice) : '—';
  const gapStr = priceGapPct !== null ? `${priceGapPct > 0 ? '+' : ''}${priceGapPct.toFixed(1)}%` : '—';
  const trendStr = salesTrendPct !== null ? `${salesTrendPct > 0 ? '+' : ''}${salesTrendPct.toFixed(1)}%/mo` : salesTrendLabel;

  let en = '';
  let hi = '';

  if (status === 'OVERPRICED') {
    en = `Priced ${gapStr} above market median (${mktStr} equivalent) while sales are declining (${trendStr}). Recommend a moderate cut from ${curStr} to ${recStr} (margin ${currentMarginPct}% → ${projectedMarginPct}%, above ${formatINR(activeGuardrailMin)} guardrail).`;
    hi = `कीमत बाज़ार माध्यिका (${mktStr} समतुल्य) से ${gapStr} अधिक है और बिक्री घट रही है (${trendStr})। कीमत ${curStr} से घटाकर ${recStr} करने की सलाह है (मार्जिन ${currentMarginPct}% → ${projectedMarginPct}%, न्यूनतम सीमा ${formatINR(activeGuardrailMin)} से ऊपर)।`;
  } else if (status === 'UNDERPRICED') {
    en = `Priced ${gapStr} below market median (${mktStr} equivalent) with margin ${currentMarginPct}% below your ${settings.targetMarginPct}% target and ${salesTrendLabel.toLowerCase()} sales (${trendStr}). Recommend raising from ${curStr} to ${recStr} (margin → ${projectedMarginPct}%).`;
    hi = `कीमत बाज़ार माध्यिका (${mktStr} समतुल्य) से ${gapStr} कम है, मार्जिन ${currentMarginPct}% आपके ${settings.targetMarginPct}% लक्ष्य से कम है और बिक्री ${salesTrendLabel === 'Growing' ? 'बढ़ रही' : 'स्थिर'} है (${trendStr})। कीमत ${curStr} से बढ़ाकर ${recStr} करने की सलाह है (मार्जिन → ${projectedMarginPct}%)।`;
  } else if (status === 'COMPETITIVE') {
    en = `Priced ${gapStr} vs market median (${mktStr} equivalent), well within your ±${settings.marketBandPct}% market band with ${currentMarginPct}% margin. No price change needed.`;
    hi = `कीमत बाज़ार माध्यिका (${mktStr} समतुल्य) की तुलना में ${gapStr} है, जो आपकी ±${settings.marketBandPct}% बाज़ार सीमा के भीतर है (मार्जिन ${currentMarginPct}%)। कीमत बदलने की आवश्यकता नहीं है।`;
  } else {
    // KEEP CURRENT PRICE
    if (subStatus === 'premium') {
      en = `Premium product: do not compete on price. Priced ${gapStr} above market (${mktStr}), yet sales remain ${salesTrendLabel.toLowerCase()} (${trendStr}) with a strong ${currentMarginPct}% margin.`;
      hi = `प्रीमियम उत्पाद: कीमत पर प्रतिस्पर्धा न करें। बाज़ार (${mktStr}) से ${gapStr} ऊपर होने के बावजूद बिक्री ${salesTrendLabel === 'Growing' ? 'बढ़ रही' : 'स्थिर'} है (${trendStr}) और मार्जिन ${currentMarginPct}% मजबूत है।`;
    } else if (subStatus === 'value') {
      en = `Value positioning: priced ${gapStr} below market (${mktStr}), while your margin is already healthy at ${currentMarginPct}% (target ${settings.targetMarginPct}%). Keep current price.`;
      hi = `वैल्यू पोजिशनिंग: बाज़ार (${mktStr}) से ${gapStr} नीचे होने के बावजूद आपका मार्जिन ${currentMarginPct}% स्वस्थ है (लक्ष्य ${settings.targetMarginPct}%)। वर्तमान कीमत बनाए रखें।`;
    } else if (subStatus === 'outdated') {
      en = `All matched competitor listings are older than ${settings.staleDataLimitDays} days (outdated). Confidence is Low — refresh market data before changing price.`;
      hi = `सभी मिलान किए गए प्रतिस्पर्धी डेटा ${settings.staleDataLimitDays} दिनों से अधिक पुराने हैं। विश्वास स्तर कम है — कीमत बदलने से पहले बाज़ार डेटा अपडेट करें।`;
    } else {
      en = `No usable fresh competitor matches available. Confidence is Low — confirm matches or add competitor listings before changing price.`;
      hi = `कोई उपयोगी ताज़ा प्रतिस्पर्धी मिलान उपलब्ध नहीं है। विश्वास स्तर कम है — कीमत बदलने से पहले मिलान की पुष्टि करें।`;
    }
  }

  if (guardrailClamped) {
    en += ` Margin guardrail applied: price kept at or above ${formatINR(activeGuardrailMin)}.`;
    hi += ` मार्जिन सुरक्षा सीमा लागू: कीमत ${formatINR(activeGuardrailMin)} या उससे अधिक रखी गई है।`;
  }
  if (stockAdviceEn) en += ` ${stockAdviceEn}`;
  if (stockAdviceHi) hi += ` ${stockAdviceHi}`;

  return { reasonEn: en, reasonHi: hi };
}

// ============================================================================
// G. ELASTICITY & SIMULATOR (Section 3F)
// ============================================================================

export function estimateElasticityFromSales(
  sales: SaleRecord[],
  defaultElasticity = -1.0
): ElasticityEstimate {
  // Group sales by ISO week (bucket every 7 days starting from earliest date)
  const valid = sales
    .filter((s) => s.units_sold > 0 && s.revenue > 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (valid.length === 0) {
    return fallbackElasticity(defaultElasticity, 0, 0);
  }

  const startMs = new Date(valid[0].date).getTime();
  const weekBuckets = new Map<number, { units: number; revenue: number }>();
  for (const s of valid) {
    const weekIdx = Math.floor((new Date(s.date).getTime() - startMs) / (7 * 86400000));
    const cur = weekBuckets.get(weekIdx) || { units: 0, revenue: 0 };
    cur.units += s.units_sold;
    cur.revenue += s.revenue;
    weekBuckets.set(weekIdx, cur);
  }

  const points: { lnP: number; lnQ: number; price: number }[] = [];
  for (const bucket of weekBuckets.values()) {
    if (bucket.units > 0 && bucket.revenue > 0) {
      const avgPrice = bucket.revenue / bucket.units;
      points.push({ lnP: Math.log(avgPrice), lnQ: Math.log(bucket.units), price: avgPrice });
    }
  }

  if (points.length < 8) {
    return fallbackElasticity(defaultElasticity, points.length, 0);
  }

  const prices = points.map((p) => p.price);
  const minP = Math.min(...prices);
  const maxP = Math.max(...prices);
  const priceRangePct = minP > 0 ? roundTo(((maxP - minP) / minP) * 100, 1) : 0;

  if (priceRangePct < 5) {
    return fallbackElasticity(defaultElasticity, points.length, priceRangePct);
  }

  // OLS regression: ln(units) = a + E * ln(price)
  const n = points.length;
  const meanX = points.reduce((s, p) => s + p.lnP, 0) / n;
  const meanY = points.reduce((s, p) => s + p.lnQ, 0) / n;
  let ssXY = 0;
  let ssXX = 0;
  let ssYY = 0;
  for (const p of points) {
    const dx = p.lnP - meanX;
    const dy = p.lnQ - meanY;
    ssXY += dx * dy;
    ssXX += dx * dx;
    ssYY += dy * dy;
  }

  if (ssXX <= 0 || ssYY <= 0) {
    return fallbackElasticity(defaultElasticity, points.length, priceRangePct);
  }

  const slopeE = ssXY / ssXX;
  const r = ssXY / Math.sqrt(ssXX * ssYY);
  const rSquared = roundTo(r * r, 3);

  if (rSquared >= 0.3 && slopeE >= -3.0 && slopeE <= -0.2) {
    return {
      value: roundTo(slopeE, 2),
      isMeasured: true,
      label: `Measured from ${points.length} weekly points (R² = ${rSquared})`,
      labelHi: `${points.length} साप्ताहिक डेटा बिंदुओं से मापा गया (R² = ${rSquared})`,
      rSquared,
      weeklyPoints: points.length,
      priceRangePct,
    };
  }

  return fallbackElasticity(defaultElasticity, points.length, priceRangePct);
}

function fallbackElasticity(
  defaultElasticity: number,
  weeklyPoints: number,
  priceRangePct: number
): ElasticityEstimate {
  return {
    value: defaultElasticity,
    isMeasured: false,
    label: 'Illustrative assumption, not measured',
    labelHi: 'उदाहरणात्मक अनुमान, मापा नहीं गया',
    weeklyPoints,
    priceRangePct,
  };
}

export function simulatePriceChange(
  product: Product,
  proposedPrice: number,
  elasticity: ElasticityEstimate,
  settings: Settings
): SimulationResult {
  const minMarginPct = product.min_margin_override ?? settings.minimumMarginPct;
  const fixedCost = product.fixed_cost_override ?? settings.fixedCostPerUnit;
  const feePct = product.fee_percent_override ?? settings.feePercent;
  const taxPct = settings.taxPercent;

  const minAllowedPrice = calcMinimumAllowedPrice(
    product.cost_price,
    minMarginPct,
    fixedCost,
    feePct,
    taxPct
  );

  const guardrail = checkGuardrail(proposedPrice, minAllowedPrice);

  const currentUnits = Math.max(0, product.units_sold);
  const curProfitInfo = calcTrueProfitAndMargin(
    product.selling_price,
    product.cost_price,
    fixedCost,
    feePct,
    taxPct
  );
  const propProfitInfo = calcTrueProfitAndMargin(
    proposedPrice,
    product.cost_price,
    fixedCost,
    feePct,
    taxPct
  );

  const curRev = roundTo(product.selling_price * currentUnits, 2);
  const curGrossProfit = roundTo(curProfitInfo.profitPerUnit * currentUnits, 2);

  // Scenario A: units unchanged
  const revA = roundTo(proposedPrice * currentUnits, 2);
  const gpA = roundTo(propProfitInfo.profitPerUnit * currentUnits, 2);

  // Scenario B: constant elasticity demand model -> New units = Current units * (New price / Current price) ^ E
  const priceRatio = product.selling_price > 0 && proposedPrice > 0 ? proposedPrice / product.selling_price : 1;
  const rawUnitsB = currentUnits * Math.pow(priceRatio, elasticity.value);
  const revB = roundTo(proposedPrice * rawUnitsB, 2);
  const gpB = roundTo(propProfitInfo.profitPerUnit * rawUnitsB, 2);

  return {
    productId: product.product_id,
    current: {
      price: product.selling_price,
      units: currentUnits,
      profitPerUnit: curProfitInfo.profitPerUnit,
      marginPct: curProfitInfo.marginPct,
      revenue: curRev,
      grossProfit: curGrossProfit,
      grossProfitDelta: 0,
    },
    scenarioA: {
      price: proposedPrice,
      units: currentUnits,
      profitPerUnit: propProfitInfo.profitPerUnit,
      marginPct: propProfitInfo.marginPct,
      revenue: revA,
      grossProfit: gpA,
      grossProfitDelta: roundTo(gpA - curGrossProfit, 2),
    },
    scenarioB: {
      price: proposedPrice,
      units: roundTo(rawUnitsB, 1),
      profitPerUnit: propProfitInfo.profitPerUnit,
      marginPct: propProfitInfo.marginPct,
      revenue: revB,
      grossProfit: gpB,
      grossProfitDelta: roundTo(gpB - curGrossProfit, 2),
    },
    elasticity,
    minAllowedPrice,
    breaksGuardrail: !guardrail.valid,
    guardrailReason: guardrail.reasonEn,
  };
}

// ============================================================================
// H. PRICE HEALTH SCORE (N1), BUNDLES (N9), ALERTS (N6)
// ============================================================================

export function calcPriceHealthScore(params: {
  priceGapPct: number | null;
  bandPct: number;
  marginPct: number;
  targetMarginPct: number;
  salesTrendLabel: SalesTrendLabel;
  confidenceLevel: ConfidenceLevel;
}): {
  score: number;
  label: 'Healthy' | 'Needs attention' | 'Act now';
  penalties: { p1: number; p2: number; p3: number; p4: number };
} {
  const { priceGapPct, bandPct, marginPct, targetMarginPct, salesTrendLabel, confidenceLevel } = params;
  const absGap = priceGapPct !== null ? Math.abs(priceGapPct) : 0;
  const p1 = absGap > bandPct ? Math.min(40, roundTo(2 * (absGap - bandPct), 1)) : 0;
  const p2 = marginPct < targetMarginPct ? Math.min(30, roundTo(2 * (targetMarginPct - marginPct), 1)) : 0;
  const p3 = salesTrendLabel === 'Declining' ? 15 : 0;
  const p4 = confidenceLevel === 'Low' ? 15 : confidenceLevel === 'Medium' ? 5 : 0;
  const score = Math.max(0, Math.min(100, Math.round(100 - p1 - p2 - p3 - p4)));
  const label = score >= 80 ? 'Healthy' : score >= 60 ? 'Needs attention' : 'Act now';
  return { score, label, penalties: { p1, p2, p3, p4 } };
}

export function calcSmartBundlePrice(
  priceA: number,
  minAllowedA: number,
  priceB: number,
  minAllowedB: number,
  discountCap = 0.05
): {
  sumCurrentPrice: number;
  sumMinAllowedPrice: number;
  maxSafeDiscountPct: number;
  appliedDiscountPct: number;
  bundlePrice: number;
} {
  const sumCurrent = priceA + priceB;
  const sumMin = minAllowedA + minAllowedB;
  const maxSafeDiscount = sumCurrent > 0 ? Math.max(0, 1 - sumMin / sumCurrent) : 0;
  const applied = Math.min(discountCap, maxSafeDiscount);
  const bundlePrice = roundTo(sumCurrent * (1 - applied), 2);
  return {
    sumCurrentPrice: roundTo(sumCurrent, 2),
    sumMinAllowedPrice: roundTo(sumMin, 2),
    maxSafeDiscountPct: roundTo(maxSafeDiscount * 100, 1),
    appliedDiscountPct: roundTo(applied * 100, 1),
    bundlePrice,
  };
}

export function generateSmartBundles(analyses: ProductAnalysis[]): SmartBundle[] {
  const overstockItems = analyses.filter(
    (a) => a.daysOfStockCover !== null && a.daysOfStockCover > 60
  );
  const bundles: SmartBundle[] = [];

  for (const slow of overstockItems) {
    // Pair with a fast seller in the same category (different product)
    const fastCandidates = analyses
      .filter(
        (cand) =>
          cand.product.category === slow.product.category &&
          cand.product.product_id !== slow.product.product_id &&
          (cand.daysOfStockCover === null || cand.daysOfStockCover <= 45)
      )
      .sort((a, b) => b.product.units_sold - a.product.units_sold);

    if (fastCandidates.length === 0) continue;
    const fast = fastCandidates[0];
    const calc = calcSmartBundlePrice(
      slow.product.selling_price,
      slow.minAllowedPrice,
      fast.product.selling_price,
      fast.minAllowedPrice,
      0.05
    );
    const totalCost = slow.product.cost_price + fast.product.cost_price;
    const bundleMarginPct = calcGrossMarginPct(calc.bundlePrice, totalCost);

    bundles.push({
      id: `bundle-${slow.product.product_id}-${fast.product.product_id}`,
      category: slow.product.category,
      slowProduct: slow.product,
      fastProduct: fast.product,
      slowCoverDays: slow.daysOfStockCover ?? 0,
      sumCurrentPrice: calc.sumCurrentPrice,
      sumMinAllowedPrice: calc.sumMinAllowedPrice,
      maxSafeDiscountPct: calc.maxSafeDiscountPct,
      appliedDiscountPct: calc.appliedDiscountPct,
      bundlePrice: calc.bundlePrice,
      bundleMarginPct,
    });
  }

  return bundles.slice(0, 6);
}

export function computeCompetitorAlerts(
  analyses: ProductAnalysis[],
  alertThresholdPct: number
): PriceChangeAlert[] {
  const alerts: PriceChangeAlert[] = [];
  for (const a of analyses) {
    for (const m of a.usableMatches) {
      const prev = m.listing.previous_price;
      const prevDate = m.listing.previous_date;
      if (prev && prev > 0 && prevDate) {
        const changePct = roundTo(((m.listing.price - prev) / prev) * 100, 1);
        if (Math.abs(changePct) >= alertThresholdPct) {
          const directionWord = changePct < 0 ? 'dropped' : 'rose';
          const effectEn =
            changePct < 0
              ? `Competitor price ${directionWord} ${Math.abs(changePct)}%, making your ${formatINR(a.product.selling_price)} price relatively higher (${a.pricePosition}). For your own pricing review only.`
              : `Competitor price ${directionWord} +${changePct}%, giving your ${formatINR(a.product.selling_price)} price more headroom (${a.pricePosition}). For your own pricing review only.`;
          const effectHi =
            changePct < 0
              ? `प्रतिस्पर्धी की कीमत ${Math.abs(changePct)}% घटी है, जिससे आपकी ${formatINR(a.product.selling_price)} कीमत अपेक्षाकृत अधिक दिखती है। यह केवल आपके स्वयं के निर्णय के लिए जानकारी है।`
              : `प्रतिस्पर्धी की कीमत +${changePct}% बढ़ी है, जिससे आपकी ${formatINR(a.product.selling_price)} कीमत को अधिक मार्जिन गुंजाइश मिली है।`;
          alerts.push({
            id: `alert-${a.product.product_id}-${m.listing_id}`,
            product_id: a.product.product_id,
            product_name: a.product.product_name,
            competitor_name: m.listing.competitor_name,
            listing_title: m.listing.listing_title,
            source_name: m.listing.source_name,
            old_price: prev,
            new_price: m.listing.price,
            old_date: prevDate,
            new_date: m.listing.collection_date,
            change_pct: changePct,
            position_effect: effectEn,
            position_effect_hi: effectHi,
          });
        }
      }
    }
  }
  return alerts.sort((x, y) => Math.abs(y.change_pct) - Math.abs(x.change_pct));
}

// ============================================================================
// I. FULL PORTFOLIO ANALYSIS PIPELINE
// ============================================================================

export function diffDays(dateStrA: string, dateStrB: string): number {
  const a = new Date(dateStrA).getTime();
  const b = new Date(dateStrB).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.max(0, Math.round((a - b) / 86400000));
}

function aggregateMonthlySales(sales: SaleRecord[]): {
  monthly: { month: string; units: number; revenue: number }[];
  weeksOfSales: number;
  unitsLast30Days: number;
} {
  if (sales.length === 0) {
    return { monthly: [], weeksOfSales: 0, unitsLast30Days: 0 };
  }
  const sorted = [...sales].sort((a, b) => a.date.localeCompare(b.date));
  const byMonth = new Map<string, { units: number; revenue: number }>();
  for (const s of sorted) {
    const monthKey = s.date.slice(0, 7); // YYYY-MM
    const prev = byMonth.get(monthKey) || { units: 0, revenue: 0 };
    prev.units += s.units_sold;
    prev.revenue += s.revenue;
    byMonth.set(monthKey, prev);
  }
  const monthly = Array.from(byMonth.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, v]) => ({
      month,
      units: Math.round(v.units),
      revenue: roundTo(v.revenue, 2),
    }));

  const firstMs = new Date(sorted[0].date).getTime();
  const lastMs = new Date(sorted[sorted.length - 1].date).getTime();
  const spanDays = Math.max(1, Math.round((lastMs - firstMs) / 86400000) + 7);
  const weeksOfSales = Math.round(spanDays / 7);

  // Latest 30 days units
  const cutoffMs = lastMs - 30 * 86400000;
  const unitsLast30Days = sorted
    .filter((s) => new Date(s.date).getTime() >= cutoffMs)
    .reduce((sum, s) => sum + s.units_sold, 0);

  return { monthly, weeksOfSales, unitsLast30Days };
}

export function analyzeCatalog(params: {
  products: Product[];
  sales: SaleRecord[];
  competitorListings: CompetitorListing[];
  matchDecisions: OwnerMatchDecision[];
  geminiSuggestions?: Record<string, { same_product_type: boolean; variant_conflict: boolean; reason: string }>;
  settings: Settings;
  importFinishedAt?: string | null;
  firstInsightAt?: string | null;
}): { analyses: ProductAnalysis[]; summary: DashboardSummary } {
  const {
    products,
    sales,
    competitorListings,
    matchDecisions,
    geminiSuggestions = {},
    settings,
    importFinishedAt = null,
    firstInsightAt = null,
  } = params;

  const salesByProduct = new Map<string, SaleRecord[]>();
  for (const s of sales) {
    const arr = salesByProduct.get(s.product_id) || [];
    arr.push(s);
    salesByProduct.set(s.product_id, arr);
  }

  const decisionMap = new Map<string, OwnerMatchDecision>();
  for (const d of matchDecisions) {
    decisionMap.set(`${d.product_id}::${d.listing_id}`, d);
  }

  const analyses: ProductAnalysis[] = products.map((product) => {
    const prodPack = normalisePackSize(product.pack_size, product.pack_unit, product.product_name);
    const yourUnitPrice = calcUnitPrice(product.selling_price, prodPack);

    const minMarginPct = product.min_margin_override ?? settings.minimumMarginPct;
    const fixedCost = product.fixed_cost_override ?? settings.fixedCostPerUnit;
    const feePct = product.fee_percent_override ?? settings.feePercent;
    const taxPct = settings.taxPercent;

    const grossProfitPerUnit = calcGrossProfitPerUnit(product.selling_price, product.cost_price);
    const grossMarginPct = calcGrossMarginPct(product.selling_price, product.cost_price);
    const markupPct = calcMarkupPct(product.selling_price, product.cost_price);
    const trueInfo = calcTrueProfitAndMargin(
      product.selling_price,
      product.cost_price,
      fixedCost,
      feePct,
      taxPct
    );
    const minAllowedPrice = calcMinimumAllowedPrice(
      product.cost_price,
      minMarginPct,
      fixedCost,
      feePct,
      taxPct
    );

    // Match against relevant competitor listings (pre-filter by category or keyword overlap for speed, keeping relevant matches)
    const rawMatches: ProductMatch[] = [];
    for (const listing of competitorListings) {
      const key = `${product.product_id}::${listing.listing_id}`;
      const ownerDecision = decisionMap.get(key);
      const gemSug = geminiSuggestions[key];
      const match = scoreProductMatch(
        product,
        listing,
        settings.analysisDate,
        settings.staleDataLimitDays,
        ownerDecision,
        gemSug
      );
      // Retain listings that either scored >= 35, were explicitly decided by owner, or share category + name token overlap
      if (match.score >= 35 || ownerDecision || match.breakdown.nameScore >= 20) {
        rawMatches.push(match);
      }
    }

    // Sort matches by score desc and keep top 8 per product for clarity
    rawMatches.sort((a, b) => b.score - a.score);
    const topMatches = rawMatches.slice(0, 8);
    const matches = applyOutlierDetection(topMatches);
    const usableMatches = matches.filter((m) => m.usableInMarket);

    const hasAnyComparableMatch = matches.some(
      (m) =>
        m.effectiveStatus === 'Exact Match' ||
        m.effectiveStatus === 'Probable Match' ||
        m.ownerDecision === 'confirmed'
    );
    const allMatchesOutdated = hasAnyComparableMatch && usableMatches.length === 0 && matches.some((m) => m.isOutdated);

    let marketLowestUnitPrice: number | null = null;
    let marketMedianUnitPrice: number | null = null;
    let marketHighestUnitPrice: number | null = null;
    let marketPackPrice: number | null = null;
    let priceGapPct: number | null = null;
    let pricePosition: PricePosition = 'No market data';

    if (usableMatches.length > 0) {
      const unitPrices = usableMatches.map((m) => m.unitPrice).sort((a, b) => a - b);
      marketLowestUnitPrice = unitPrices[0];
      marketMedianUnitPrice = calcMedian(unitPrices);
      marketHighestUnitPrice = unitPrices[unitPrices.length - 1];
      marketPackPrice = roundTo(marketMedianUnitPrice * (prodPack.baseQty / prodPack.displayQty), 2);
      priceGapPct = calcPriceGapPct(yourUnitPrice, marketMedianUnitPrice);
      pricePosition = calcPricePosition(
        yourUnitPrice,
        marketLowestUnitPrice,
        marketMedianUnitPrice,
        marketHighestUnitPrice,
        settings.marketBandPct
      );
    }

    const prodSales = salesByProduct.get(product.product_id) || [];
    const { monthly, weeksOfSales, unitsLast30Days } = aggregateMonthlySales(prodSales);
    const effectiveUnits30d = product.units_sold > 0 ? product.units_sold : unitsLast30Days;
    const trend = calcSalesTrend(
      monthly.map((m) => m.units),
      weeksOfSales,
      settings.salesTrendLimitPct
    );
    const stockCover = calcStockCover(
      product.stock_quantity,
      effectiveUnits30d,
      settings.overstockDays,
      settings.lowStockDays
    );
    const elasticity = estimateElasticityFromSales(prodSales, settings.defaultElasticity);

    const recommendation = computeRecommendation({
      product: { ...product, units_sold: effectiveUnits30d },
      usableMatches,
      allMatchesOutdated,
      marketMedianUnitPrice,
      marketPackPrice,
      priceGapPct,
      salesTrendLabel: trend.label,
      salesTrendPct: trend.trendPctPerMonth,
      weeksOfSales,
      stockStatus: stockCover.status,
      daysOfStockCover: stockCover.daysOfCover,
      elasticity,
      settings,
    });

    const health = calcPriceHealthScore({
      priceGapPct,
      bandPct: settings.marketBandPct,
      marginPct: grossMarginPct,
      targetMarginPct: settings.targetMarginPct,
      salesTrendLabel: trend.label,
      confidenceLevel: recommendation.confidence.level,
    });

    const newUnitPrice = calcUnitPrice(recommendation.recommendedPrice, prodPack);
    const newGapPct =
      marketMedianUnitPrice !== null ? calcPriceGapPct(newUnitPrice, marketMedianUnitPrice) : null;
    const simulatedHealth = calcPriceHealthScore({
      priceGapPct: newGapPct,
      bandPct: settings.marketBandPct,
      marginPct: recommendation.projectedMarginPct,
      targetMarginPct: settings.targetMarginPct,
      salesTrendLabel: trend.label,
      confidenceLevel: recommendation.confidence.level,
    });

    const hasSufficientFreshData = usableMatches.length >= 2;
    let dataQualityIssue: string | undefined;
    if (!hasSufficientFreshData) {
      if (allMatchesOutdated) dataQualityIssue = 'Outdated competitor listings';
      else if (matches.some((m) => m.effectiveStatus === 'Needs Review'))
        dataQualityIssue = 'Pending Needs Review matches';
      else if (usableMatches.length === 1) dataQualityIssue = 'Only 1 usable fresh match (need 2+)';
      else dataQualityIssue = 'No matched competitor listings';
    }

    return {
      product: { ...product, units_sold: effectiveUnits30d },
      unitFamily: prodPack.family,
      baseQty: prodPack.baseQty,
      displayQty: prodPack.displayQty,
      displayUnitLabel: prodPack.displayUnitLabel,
      yourUnitPrice,
      grossProfitPerUnit,
      grossMarginPct,
      markupPct,
      trueProfitPerUnit: trueInfo.profitPerUnit,
      trueMarginPct: trueInfo.marginPct,
      minAllowedPrice,
      matches,
      usableMatches,
      marketLowestUnitPrice,
      marketMedianUnitPrice,
      marketHighestUnitPrice,
      marketPackPrice,
      priceGapPct,
      pricePosition,
      monthlyUnits: monthly,
      weeksOfSales,
      salesTrendPct: trend.trendPctPerMonth,
      salesTrendLabel: trend.label,
      avgDailyUnits30d: stockCover.avgDailyUnits,
      daysOfStockCover: stockCover.daysOfCover,
      stockStatus: stockCover.status,
      elasticity,
      recommendation,
      healthScore: health.score,
      healthLabel: health.label,
      healthPenalties: health.penalties,
      simulatedHealthScoreAfterRec: simulatedHealth.score,
      hasSufficientFreshData,
      dataQualityIssue,
    };
  });

  const summary = buildDashboardSummary(analyses, competitorListings, importFinishedAt, firstInsightAt);
  return { analyses, summary };
}

function buildDashboardSummary(
  analyses: ProductAnalysis[],
  competitorListings: CompetitorListing[],
  importFinishedAt: string | null,
  firstInsightAt: string | null
): DashboardSummary {
  const totalProducts = analyses.length;
  const overpricedCount = analyses.filter((a) => a.recommendation.status === 'OVERPRICED').length;
  const underpricedCount = analyses.filter((a) => a.recommendation.status === 'UNDERPRICED').length;
  const competitiveCount = analyses.filter((a) => a.recommendation.status === 'COMPETITIVE').length;
  const keepCount = analyses.filter((a) => a.recommendation.status === 'KEEP CURRENT PRICE').length;

  const averageGrossMarginPct =
    totalProducts > 0
      ? roundTo(analyses.reduce((s, a) => s + a.grossMarginPct, 0) / totalProducts, 1)
      : 0;

  const actionable = analyses.filter(
    (a) =>
      a.recommendation.status === 'OVERPRICED' ||
      a.recommendation.status === 'UNDERPRICED' ||
      a.recommendation.recommendedPrice !== a.product.selling_price
  );

  const simulatedProfitGainA = roundTo(
    actionable.reduce((s, a) => s + a.recommendation.simulated30dProfitDeltaA, 0),
    0
  );
  const simulatedProfitGainB = roundTo(
    actionable.reduce((s, a) => s + a.recommendation.simulated30dProfitDeltaB, 0),
    0
  );

  const failingGuardrailProducts = analyses
    .filter((a) => !a.recommendation.guardrailCompliant)
    .map((a) => a.product.product_name);
  const guardrailCompliancePct =
    totalProducts > 0
      ? roundTo(((totalProducts - failingGuardrailProducts.length) / totalProducts) * 100, 1)
      : 100;

  let timeToFirstInsightSeconds: number | null = null;
  if (importFinishedAt && firstInsightAt) {
    const diff = (new Date(firstInsightAt).getTime() - new Date(importFinishedAt).getTime()) / 1000;
    timeToFirstInsightSeconds = Math.max(0.5, roundTo(diff, 1));
  }

  // Business Price Health Score weighted by current 30d gross profit
  let weightSum = 0;
  let weightedNow = 0;
  let weightedSim = 0;
  for (const a of analyses) {
    const w = Math.max(100, a.grossProfitPerUnit * a.product.units_sold);
    weightSum += w;
    weightedNow += a.healthScore * w;
    weightedSim += a.simulatedHealthScoreAfterRec * w;
  }
  const businessHealthScore = weightSum > 0 ? Math.round(weightedNow / weightSum) : 0;
  const simulatedBusinessHealthScore = weightSum > 0 ? Math.round(weightedSim / weightSum) : 0;
  const businessHealthLabel =
    businessHealthScore >= 80
      ? 'Healthy'
      : businessHealthScore >= 60
      ? 'Needs attention'
      : 'Act now';

  const productsWithGoodData = analyses.filter((a) => a.hasSufficientFreshData).length;
  const dataQualityScorePct =
    totalProducts > 0 ? roundTo((productsWithGoodData / totalProducts) * 100, 1) : 0;
  const outdatedProductsCount = analyses.filter(
    (a) => a.recommendation.subStatus === 'outdated' || a.matches.some((m) => m.isOutdated)
  ).length;
  const needsReviewMatchCount = analyses.reduce(
    (sum, a) => sum + a.matches.filter((m) => m.effectiveStatus === 'Needs Review').length,
    0
  );

  // N2: Monday Action Plan (Top 5 actions)
  const priceActionCandidates = analyses
    .filter(
      (a) =>
        (a.recommendation.status === 'OVERPRICED' || a.recommendation.status === 'UNDERPRICED') &&
        a.recommendation.recommendedPrice !== a.product.selling_price
    )
    .sort((a, b) => b.recommendation.simulated30dProfitDeltaB - a.recommendation.simulated30dProfitDeltaB);

  const mondayActions: MondayActionItem[] = priceActionCandidates.slice(0, 4).map((a) => {
    const isRaise = a.recommendation.recommendedPrice > a.product.selling_price;
    return {
      id: `action-${a.product.product_id}`,
      type: 'price_change',
      product_id: a.product.product_id,
      titleEn: `${isRaise ? 'Raise' : 'Adjust'} ${a.product.product_name} from ${formatINR(a.product.selling_price)} to ${formatINR(a.recommendation.recommendedPrice)}`,
      titleHi: `${a.product.product_name} की कीमत ${formatINR(a.product.selling_price)} से ${formatINR(a.recommendation.recommendedPrice)} ${isRaise ? 'बढ़ाएं' : 'घटाएं'}`,
      reasonEn: a.recommendation.reasonEn,
      reasonHi: a.recommendation.reasonHi,
      currentPrice: a.product.selling_price,
      recommendedPrice: a.recommendation.recommendedPrice,
      status: a.recommendation.status,
      confidence: a.recommendation.confidence.level,
      simulated30dGain: a.recommendation.simulated30dProfitDeltaB,
      actionTargetTab: 'recommendations',
    };
  });

  if (outdatedProductsCount > 0 || needsReviewMatchCount > 0) {
    mondayActions.push({
      id: 'action-data-refresh',
      type: 'data_action',
      titleEn:
        outdatedProductsCount > 0
          ? `Refresh outdated competitor data for ${outdatedProductsCount} product${outdatedProductsCount === 1 ? '' : 's'}`
          : `Confirm ${needsReviewMatchCount} "Needs Review" competitor match${needsReviewMatchCount === 1 ? '' : 'es'}`,
      titleHi:
        outdatedProductsCount > 0
          ? `${outdatedProductsCount} उत्पादों का पुराना प्रतिस्पर्धी डेटा अपडेट करें`
          : `${needsReviewMatchCount} "समीक्षा आवश्यक" मिलानों की पुष्टि करें`,
      reasonEn:
        'Fresh, confirmed matches lift your Data Quality Score and unlock higher-confidence recommendations.',
      reasonHi: 'ताज़ा और पुष्ट मिलान आपके डेटा गुणवत्ता स्कोर को बढ़ाते हैं और अधिक विश्वसनीय सुझाव देते हैं।',
      actionTargetTab: 'market',
    });
  }

  // Daily Pricing Insights (plain English & Hindi, computed from real data)
  const alerts = computeCompetitorAlerts(analyses, 5);
  const bundles = generateSmartBundles(analyses);
  const premiumKeep = analyses.filter((a) => a.recommendation.subStatus === 'premium');
  const lowestMargin = [...analyses].sort((a, b) => a.grossMarginPct - b.grossMarginPct)[0];

  const dailyInsightsEn: DashboardSummary['dailyInsightsEn'] = [];
  const dailyInsightsHi: DashboardSummary['dailyInsightsHi'] = [];

  if (overpricedCount > 0) {
    dailyInsightsEn.push({
      id: 'ins-over',
      title: `${overpricedCount} overpriced product${overpricedCount === 1 ? '' : 's'} losing momentum`,
      detail: `Priced above the market band with declining sales. Controlled step-downs protect margin above your floor.`,
      tone: 'danger',
    });
    dailyInsightsHi.push({
      id: 'ins-over',
      title: `${overpricedCount} महंगे उत्पादों की बिक्री घट रही है`,
      detail: `ये बाज़ार सीमा से ऊपर हैं और बिक्री कम हो रही है। नियंत्रित कीमत सुधार से मार्जिन सुरक्षित रहेगा।`,
      tone: 'danger',
    });
  }
  if (underpricedCount > 0) {
    dailyInsightsEn.push({
      id: 'ins-under',
      title: `${underpricedCount} underpriced winner${underpricedCount === 1 ? '' : 's'} ready for a margin lift`,
      detail: `Strong demand below market median gives room to raise prices without exceeding the market pack price.`,
      tone: 'amber',
    });
    dailyInsightsHi.push({
      id: 'ins-under',
      title: `${underpricedCount} कम कीमत वाले उत्पादों में मार्जिन बढ़ाने का अवसर`,
      detail: `मजबूत मांग और बाज़ार से कम कीमत के कारण आप बाज़ार माध्यिका के भीतर रहते हुए कीमत बढ़ा सकते हैं।`,
      tone: 'amber',
    });
  }
  if (premiumKeep.length > 0) {
    dailyInsightsEn.push({
      id: 'ins-prem',
      title: `${premiumKeep.length} premium product${premiumKeep.length === 1 ? '' : 's'} holding strong above market`,
      detail: `Sales are stable or growing despite higher prices — do not discount these items.`,
      tone: 'olive',
    });
    dailyInsightsHi.push({
      id: 'ins-prem',
      title: `${premiumKeep.length} प्रीमियम उत्पाद बाज़ार से ऊपर भी मजबूत`,
      detail: `ऊंची कीमत के बावजूद बिक्री स्थिर या बढ़ रही है — इन पर छूट न दें।`,
      tone: 'olive',
    });
  }
  if (lowestMargin) {
    dailyInsightsEn.push({
      id: 'ins-lowm',
      title: `Tightest margin: ${lowestMargin.product.product_name} (${lowestMargin.grossMarginPct}%)`,
      detail: `Current price ${formatINR(lowestMargin.product.selling_price)} vs minimum guardrail ${formatINR(lowestMargin.minAllowedPrice)}.`,
      tone: 'emerald',
    });
    dailyInsightsHi.push({
      id: 'ins-lowm',
      title: `सबसे कम मार्जिन: ${lowestMargin.product.product_name} (${lowestMargin.grossMarginPct}%)`,
      detail: `वर्तमान कीमत ${formatINR(lowestMargin.product.selling_price)} बनाम न्यूनतम सुरक्षा सीमा ${formatINR(lowestMargin.minAllowedPrice)}।`,
      tone: 'emerald',
    });
  }

  const isDemoDataMode =
    competitorListings.length === 0 ||
    competitorListings.every((c) => c.data_type === 'Synthetic');

  return {
    totalProducts,
    overpricedCount,
    underpricedCount,
    competitiveCount,
    keepCount,
    averageGrossMarginPct,
    simulatedProfitGainA,
    simulatedProfitGainB,
    guardrailCompliancePct,
    failingGuardrailProducts,
    timeToFirstInsightSeconds,
    businessHealthScore,
    businessHealthLabel,
    simulatedBusinessHealthScore,
    dataQualityScorePct,
    productsWithGoodData,
    outdatedProductsCount,
    needsReviewMatchCount,
    mondayActions: mondayActions.slice(0, 5),
    dailyInsightsEn,
    dailyInsightsHi,
    alerts,
    bundles,
    isDemoDataMode,
  };
}

// ============================================================================
// J. TEST-AND-LEARN OBSERVED CHANGE (N8)
// ============================================================================

export function calcObservedChangeAfterAccept(
  decision: RecommendationDecisionRecord,
  sales: SaleRecord[]
): { hasAfterData: boolean; beforeDaily: number; afterDaily: number; note: string } {
  const decisionDate = decision.timestamp.slice(0, 10);
  const afterSales = sales.filter(
    (s) => s.product_id === decision.product_id && s.date > decisionDate
  );
  if (afterSales.length === 0) {
    return {
      hasAfterData: false,
      beforeDaily: decision.avg_daily_units_before_14d,
      afterDaily: 0,
      note: 'Add newer sales after this change date to observe before/after daily units.',
    };
  }
  const totalAfter = afterSales.reduce((s, r) => s + r.units_sold, 0);
  const uniqueDates = new Set(afterSales.map((s) => s.date)).size;
  const spanDays = Math.max(uniqueDates, 7);
  return {
    hasAfterData: true,
    beforeDaily: roundTo(decision.avg_daily_units_before_14d, 1),
    afterDaily: roundTo(totalAfter / spanDays, 1),
    note: 'Observed change. Other factors may also have changed. This is not proof.',
  };
}

// ============================================================================
// K. EVENT REMINDERS (N10)
// ============================================================================

export function getActiveEventReminders(
  events: EventReminder[],
  analyses: ProductAnalysis[],
  analysisDate: string
): {
  event: EventReminder;
  daysUntil: number;
  isDue: boolean;
  topProducts: ProductAnalysis[];
}[] {
  const topProducts = [...analyses]
    .sort((a, b) => b.product.units_sold - a.product.units_sold)
    .slice(0, 5);

  return events
    .map((event) => {
      const daysUntil = Math.round(
        (new Date(event.date).getTime() - new Date(analysisDate).getTime()) / 86400000
      );
      return {
        event,
        daysUntil,
        isDue: daysUntil >= 0 && daysUntil <= event.lead_days,
        topProducts,
      };
    })
    .sort((a, b) => a.daysUntil - b.daysUntil);
}

// ============================================================================
// L. DETERMINISTIC RULE-BASED ASSISTANT FALLBACK (Section 7 + N5)
// ============================================================================

export function answerAssistantDeterministically(
  question: string,
  analyses: ProductAnalysis[],
  summary: DashboardSummary,
  settings: Settings
): string {
  const q = question.toLowerCase();
  const isHi = settings.language === 'hi';

  if (analyses.length === 0) {
    return isHi
      ? 'अभी कोई उत्पाद डेटा लोड नहीं है। कृपया GreenLeaf डेमो डेटा लोड करें या CSV अपलोड करें।'
      : 'No product data is loaded yet. Please load the GreenLeaf Demo Data or import your products CSV first.';
  }

  // 1. What if all prices rise 5%?
  if (q.includes('5%') || q.includes('rise 5') || q.includes('increase all') || q.includes('सभी कीमत')) {
    let curTotalGP = 0;
    let simTotalGP_A = 0;
    let simTotalGP_B = 0;
    for (const a of analyses) {
      const newP = roundTo(a.product.selling_price * 1.05, 2);
      const sim = simulatePriceChange(a.product, newP, a.elasticity, settings);
      curTotalGP += sim.current.grossProfit;
      simTotalGP_A += sim.scenarioA.grossProfit;
      simTotalGP_B += sim.scenarioB.grossProfit;
    }
    const deltaA = roundTo(simTotalGP_A - curTotalGP, 0);
    const deltaB = roundTo(simTotalGP_B - curTotalGP, 0);
    return isHi
      ? `सिम्युलेटेड (+5% सभी उत्पादों पर, 30 दिन):\n• वर्तमान मासिक ग्रॉस प्रॉफिट: ${formatINR(curTotalGP)}\n• परिदृश्य A (मांग अपरिवर्तित): ${formatINR(simTotalGP_A)} (${deltaA >= 0 ? '+' : ''}${formatINR(deltaA)} सिम्युलेटेड)\n• परिदृश्य B (मॉडल की गई मांग, उत्पाद लोच के अनुसार): ${formatINR(simTotalGP_B)} (${deltaB >= 0 ? '+' : ''}${formatINR(deltaB)} सिम्युलेटेड)\nनोट: यह केवल सिम्युलेटेड अनुमान है। पहले से महंगे उत्पादों पर +5% बढ़ाने से बिक्री और गिर सकती है।`
      : `Simulated impact of raising all ${analyses.length} prices by 5% (30-day projection):\n• Current 30-day gross profit: ${formatINR(curTotalGP)}\n• Scenario A (units unchanged): ${formatINR(simTotalGP_A)} (${deltaA >= 0 ? '+' : ''}${formatINR(deltaA)} Simulated)\n• Scenario B (modelled demand using each product's elasticity): ${formatINR(simTotalGP_B)} (${deltaB >= 0 ? '+' : ''}${formatINR(deltaB)} Simulated)\nNote: These are simulated projections, not achieved results. Raising already overpriced items may accelerate declining sales.`;
  }

  // 2. Lowest margins
  if (q.includes('lowest margin') || q.includes('low margin') || q.includes('सबसे कम मार्जिन')) {
    const lowest = [...analyses].sort((a, b) => a.grossMarginPct - b.grossMarginPct).slice(0, 5);
    const lines = lowest.map(
      (a, idx) =>
        `${idx + 1}. ${a.product.product_name}: ${a.grossMarginPct}% (${formatINR(a.product.selling_price)} vs cost ${formatINR(a.product.cost_price)}, guardrail min ${formatINR(a.minAllowedPrice)})`
    );
    return isHi
      ? `सबसे कम मार्जिन वाले 5 उत्पाद (इंजन डेटा से):\n${lines.join('\n')}`
      : `Your 5 lowest-margin products (computed from loaded data):\n${lines.join('\n')}`;
  }

  // 3. Why is a product overpriced?
  if (q.includes('overpriced') || q.includes('महंग') || q.includes('क्यों ज्यादा')) {
    const overpriced = analyses.filter((a) => a.recommendation.status === 'OVERPRICED');
    if (overpriced.length === 0) {
      return isHi
        ? 'वर्तमान में कोई भी उत्पाद OVERPRICED श्रेणी में नहीं है।'
        : 'None of your products are currently flagged as OVERPRICED.';
    }
    const matched =
      overpriced.find((a) => q.includes(a.product.product_name.toLowerCase().split(' ')[0])) ||
      overpriced[0];
    return isHi
      ? `${overpriced.length} उत्पाद OVERPRICED हैं। उदाहरण — ${matched.product.product_name}:\n• ${matched.recommendation.reasonHi}\n• सुझाव: ${formatINR(matched.product.selling_price)} → ${formatINR(matched.recommendation.recommendedPrice)} (विश्वास: ${matched.recommendation.confidence.level})`
      : `${overpriced.length} product(s) are flagged OVERPRICED because they sit above your +${settings.marketBandPct}% market band AND have declining sales. Top example — ${matched.product.product_name}:\n• ${matched.recommendation.reasonEn}\n• Confidence: ${matched.recommendation.confidence.level} (${matched.recommendation.confidence.score}/8).`;
  }

  // 4. Why raise a price / underpriced?
  if (q.includes('raise') || q.includes('underpriced') || q.includes('बढ़ा')) {
    const under = analyses.filter((a) => a.recommendation.status === 'UNDERPRICED');
    if (under.length === 0) {
      return isHi
        ? 'वर्तमान में कोई उत्पाद UNDERPRICED नहीं है।'
        : 'No products are currently flagged as UNDERPRICED.';
    }
    const top = under.sort(
      (a, b) => b.recommendation.simulated30dProfitDeltaB - a.recommendation.simulated30dProfitDeltaB
    )[0];
    return isHi
      ? `कीमत बढ़ाने की सलाह तभी दी जाती है जब कीमत बाज़ार सीमा (-${settings.marketBandPct}%) से नीचे हो, मार्जिन ${settings.targetMarginPct}% लक्ष्य से कम हो, और बिक्री न गिर रही हो। मुख्य उदाहरण — ${top.product.product_name}:\n• ${top.recommendation.reasonHi}\n• सिम्युलेटेड 30-दिन लाभ प्रभाव (परिदृश्य B): +${formatINR(top.recommendation.simulated30dProfitDeltaB)}`
      : `Price Pulse recommends raising a price only when it is below your -${settings.marketBandPct}% market band, margin is below your ${settings.targetMarginPct}% target, and sales are stable or growing. Top example — ${top.product.product_name}:\n• ${top.recommendation.reasonEn}\n• Simulated 30-day profit change (Scenario B): +${formatINR(top.recommendation.simulated30dProfitDeltaB)}.`;
  }

  // 5. What to review first / Monday plan
  const topActions = summary.mondayActions.slice(0, 3);
  const actionLines = topActions.map(
    (act, i) =>
      `${i + 1}. ${isHi ? act.titleHi : act.titleEn}${act.simulated30dGain !== undefined ? ` (${act.simulated30dGain >= 0 ? '+' : ''}${formatINR(act.simulated30dGain)} Simulated)` : ''}`
  );
  return isHi
    ? `${settings.businessName} के लिए सबसे पहले समीक्षा करने योग्य कार्य (प्राइस हेल्थ स्कोर: ${summary.businessHealthScore}/100):\n${actionLines.join('\n')}\nकुल विश्लेषण: ${formatIndianNumber(summary.totalProducts)} उत्पाद (${summary.overpricedCount} Overpriced, ${summary.underpricedCount} Underpriced, ${summary.competitiveCount} Competitive)।`
    : `Top priorities to review first for ${settings.businessName} (Price Health Score: ${summary.businessHealthScore}/100, Guardrail Compliance: ${summary.guardrailCompliancePct}%):\n${actionLines.join('\n')}\nSummary: ${formatIndianNumber(summary.totalProducts)} products analysed (${summary.overpricedCount} Overpriced, ${summary.underpricedCount} Underpriced, ${summary.competitiveCount} Competitive).`;
}
