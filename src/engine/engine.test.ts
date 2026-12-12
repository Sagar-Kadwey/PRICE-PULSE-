import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  analyzeCatalog,
  applyOutlierDetection,
  calcGrossMarginPct,
  calcGrossProfitPerUnit,
  calcMarkupPct,
  calcMedian,
  calcMinimumAllowedPrice,
  calcPriceGapPct,
  calcPriceHealthScore,
  calcPricePosition,
  calcSalesTrend,
  calcSmartBundlePrice,
  calcStockCover,
  calcUnitPrice,
  checkGuardrail,
  computeRecommendation,
  estimateElasticityFromSales,
  normalisePackSize,
  scoreProductMatch,
  simulatePriceChange,
} from './pricingEngine';
import { buildGreenLeafDemoData } from '../data/greenLeafDemo';
import { CompetitorListing, Product, Settings } from '../types/pricing';

let passed = 0;

function runTest(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    throw err;
  }
}

// 1. Margin: Cost 200, price 300 -> Profit 100, margin 33.3%, markup 50%
runTest('Section 9.1 - Margin & Markup', () => {
  assert.equal(calcGrossProfitPerUnit(300, 200), 100);
  assert.equal(calcGrossMarginPct(300, 200), 33.3);
  assert.equal(calcMarkupPct(300, 200), 50);
  assert.equal(calcGrossMarginPct(0, 200), 0);
});

// 2. Minimum price: Cost 200, minimum margin 20% -> Rs 250
runTest('Section 9.2 - Minimum allowed price', () => {
  assert.equal(calcMinimumAllowedPrice(200, 20), 250);
});

// 3. Guardrail block: Proposed price 240, minimum 250 -> Blocked / clamped to 250
runTest('Section 9.3 - Guardrail block', () => {
  const g = checkGuardrail(240, 250);
  assert.equal(g.valid, false);
  assert.equal(g.clampedPrice, 250);
  assert.ok(g.reasonEn && g.reasonEn.includes('250'));
});

// 4. Unit price: 500 g Rs 300; 1 kg Rs 500; 250 g Rs 170 -> 60, 50, 68 per 100 g
runTest('Section 9.4 - Unit price normalisation', () => {
  const p1 = normalisePackSize(500, 'g');
  const p2 = normalisePackSize(1, 'kg');
  const p3 = normalisePackSize(250, 'g');
  assert.equal(calcUnitPrice(300, p1), 60);
  assert.equal(calcUnitPrice(500, p2), 50);
  assert.equal(calcUnitPrice(170, p3), 68);
  assert.equal(p1.displayUnitLabel, 'per 100 g');
});

// 5. Median: Prices 50, 55, 68 -> 55; then add 20 -> 52.5
runTest('Section 9.5 - Median anchor', () => {
  assert.equal(calcMedian([50, 55, 68]), 55);
  assert.equal(calcMedian([20, 50, 55, 68]), 52.5);
});

// 6. Gap and band: Your 60 vs median 55, band 10% -> +9.1%, At market, COMPETITIVE
runTest('Section 9.6 - Price gap, position & COMPETITIVE status', () => {
  assert.equal(calcPriceGapPct(60, 55), 9.1);
  assert.equal(calcPricePosition(60, 50, 55, 68, 10), 'At market');
});

// 7. Sales trend: Units 120, 100, 80 -> -20% per month, Declining
runTest('Section 9.7 - Sales trend regression', () => {
  const res = calcSalesTrend([120, 100, 80], 12, 10);
  assert.equal(res.trendPctPerMonth, -20);
  assert.equal(res.label, 'Declining');
});

// 8. Stock cover: Stock 300, 100 units in 30 days -> 90 days, Overstock
runTest('Section 9.8 - Stock cover & Overstock', () => {
  const cover = calcStockCover(300, 100, 60, 7);
  assert.equal(cover.daysOfCover, 90);
  assert.equal(cover.status, 'Overstock');
});

// 9. Overpriced: Cost 200, price 330, market pack price 275, falling sales, min 20% -> Recommend 299, Margin 39.4% to 33.1%
runTest('Section 9.9 - Overpriced recommendation & price ending', () => {
  const prod: Product = {
    product_id: 'T1',
    product_name: 'Organic Honey 500g',
    category: 'Honey & Sweeteners',
    brand: 'GreenLeaf',
    cost_price: 200,
    selling_price: 330,
    stock_quantity: 120,
    units_sold: 100,
    pack_size: 500,
    pack_unit: 'g',
  };
  const listing: CompetitorListing = {
    listing_id: 'C1',
    competitor_name: 'CompA',
    listing_title: 'Natural Honey 0.5 kg',
    category: 'Honey & Sweeteners',
    price: 275,
    pack_size: 500,
    pack_unit: 'g',
    source_name: 'Starter Dataset',
    collection_date: '2026-12-09',
    data_type: 'Synthetic',
  };
  const m = scoreProductMatch(prod, listing, '2026-12-11', 30);
  m.usableInMarket = true;
  const rec = computeRecommendation({
    product: prod,
    usableMatches: [m, m, m],
    allMatchesOutdated: false,
    marketMedianUnitPrice: 55,
    marketPackPrice: 275,
    priceGapPct: 20,
    salesTrendLabel: 'Declining',
    salesTrendPct: -20,
    weeksOfSales: 12,
    stockStatus: 'Healthy',
    daysOfStockCover: 36,
    elasticity: { value: -1.0, isMeasured: false, label: 'Illustrative', labelHi: '', weeklyPoints: 0, priceRangePct: 0 },
    settings: DEFAULT_SETTINGS,
  });
  assert.equal(rec.status, 'OVERPRICED');
  assert.equal(rec.recommendedPrice, 299);
  assert.equal(rec.currentMarginPct, 39.4);
  assert.equal(rec.projectedMarginPct, 33.1);
  assert.ok(rec.recommendedPrice >= 250);
  assert.equal(rec.guardrailCompliant, true);
});

// 10. Underpriced: Cost 400, price 520, market 600, sales growing, target 30% -> Recommend 579, Margin 23.1% to 30.9%, <= 600
runTest('Section 9.10 - Underpriced recommendation', () => {
  const prod: Product = {
    product_id: 'T2',
    product_name: 'California Almonds 500g',
    category: 'Nuts & Dry Fruits',
    brand: 'GreenLeaf',
    cost_price: 400,
    selling_price: 520,
    stock_quantity: 120,
    units_sold: 100,
    pack_size: 500,
    pack_unit: 'g',
  };
  const listing: CompetitorListing = {
    listing_id: 'C2',
    competitor_name: 'CompA',
    listing_title: 'California Almonds 500g',
    category: 'Nuts & Dry Fruits',
    price: 600,
    pack_size: 500,
    pack_unit: 'g',
    source_name: 'Starter Dataset',
    collection_date: '2026-12-09',
    data_type: 'Synthetic',
  };
  const m = scoreProductMatch(prod, listing, '2026-12-11', 30);
  m.usableInMarket = true;
  const rec = computeRecommendation({
    product: prod,
    usableMatches: [m, m, m],
    allMatchesOutdated: false,
    marketMedianUnitPrice: 120,
    marketPackPrice: 600,
    priceGapPct: -13.3,
    salesTrendLabel: 'Growing',
    salesTrendPct: 15,
    weeksOfSales: 12,
    stockStatus: 'Healthy',
    daysOfStockCover: 36,
    elasticity: { value: -1.0, isMeasured: false, label: 'Illustrative', labelHi: '', weeklyPoints: 0, priceRangePct: 0 },
    settings: DEFAULT_SETTINGS,
  });
  assert.equal(rec.status, 'UNDERPRICED');
  assert.equal(rec.recommendedPrice, 579);
  assert.equal(rec.currentMarginPct, 23.1);
  assert.equal(rec.projectedMarginPct, 30.9);
  assert.ok(rec.recommendedPrice <= 600);
  assert.equal(rec.guardrailCompliant, true);
});

// 11. Simulator: Cost 200, price 300 to 330, 100 units, E -0.8 -> B: ~92.7 units, GP ~12,045; A: 13,000; Now: 10,000
runTest('Section 9.11 - What-if Simulator Scenario A & B', () => {
  const prod: Product = {
    product_id: 'T3',
    product_name: 'Test Honey',
    category: 'Honey & Sweeteners',
    brand: 'GreenLeaf',
    cost_price: 200,
    selling_price: 300,
    stock_quantity: 100,
    units_sold: 100,
    pack_size: 500,
    pack_unit: 'g',
  };
  const sim = simulatePriceChange(
    prod,
    330,
    { value: -0.8, isMeasured: true, label: 'Measured', labelHi: 'मापा गया', weeklyPoints: 13, priceRangePct: 12 },
    DEFAULT_SETTINGS
  );
  assert.equal(sim.current.grossProfit, 10000);
  assert.equal(sim.scenarioA.grossProfit, 13000);
  assert.equal(sim.scenarioB.units, 92.7);
  assert.ok(Math.abs(sim.scenarioB.grossProfit - 12045.65) < 1);
});

// 12. Elasticity fallback: fewer than 8 weekly points -> E = -1.0 labelled Illustrative
runTest('Section 9.12 - Elasticity fallback', () => {
  const est = estimateElasticityFromSales(
    [
      { date: '2026-11-01', product_id: 'P1', units_sold: 20, revenue: 6000 },
      { date: '2026-11-08', product_id: 'P1', units_sold: 22, revenue: 6600 },
    ],
    -1.0
  );
  assert.equal(est.value, -1.0);
  assert.equal(est.isMeasured, false);
  assert.ok(est.label.toLowerCase().includes('illustrative'));
});

// 13. Stale data: Collected 45 days ago -> Outdated badge, left out of market set
runTest('Section 9.13 - Stale data exclusion', () => {
  const prod: Product = {
    product_id: 'T4',
    product_name: 'Organic Honey 500g',
    category: 'Honey & Sweeteners',
    brand: 'GreenLeaf',
    cost_price: 200,
    selling_price: 300,
    stock_quantity: 50,
    units_sold: 40,
    pack_size: 500,
    pack_unit: 'g',
  };
  const staleListing: CompetitorListing = {
    listing_id: 'C_STALE',
    competitor_name: 'OldComp',
    listing_title: 'Organic Honey 500g',
    category: 'Honey & Sweeteners',
    price: 290,
    pack_size: 500,
    pack_unit: 'g',
    source_name: 'Starter Dataset',
    collection_date: '2026-10-27', // 45 days before 2026-12-11
    data_type: 'Synthetic',
  };
  const m = scoreProductMatch(prod, staleListing, '2026-12-11', 30);
  const [checked] = applyOutlierDetection([m]);
  assert.equal(checked.ageDays, 45);
  assert.equal(checked.isOutdated, true);
  assert.equal(checked.usableInMarket, false);
});

// 14. True margin: Cost 200, F 20, f 10%, min margin 20% -> Minimum price Rs 314.29
runTest('Section 9.14 - True Margin minimum price', () => {
  const minP = calcMinimumAllowedPrice(200, 20, 20, 10, 0);
  assert.equal(minP, 314.29);
});

// 15. Bundle: A 300 (min 250), B 200 (min 170), discount cap 5% -> Bundle Rs 475
runTest('Section 9.15 - Smart Bundle pricing', () => {
  const b = calcSmartBundlePrice(300, 250, 200, 170, 0.05);
  assert.equal(b.maxSafeDiscountPct, 16);
  assert.equal(b.appliedDiscountPct, 5);
  assert.equal(b.bundlePrice, 475);
});

// Bonus check: Price Health Score example from Section 8 N1 (Gap +20%, band 10%, Margin 39.4% above 30%, Declining, High -> Score 65)
runTest('Section 8 N1 - Price Health Score example', () => {
  const h = calcPriceHealthScore({
    priceGapPct: 20,
    bandPct: 10,
    marginPct: 39.4,
    targetMarginPct: 30,
    salesTrendLabel: 'Declining',
    confidenceLevel: 'High',
  });
  assert.equal(h.score, 65);
  assert.equal(h.label, 'Needs attention');
});

// Bonus check: Matching variant conflict (Roasted Almonds vs Raw Almonds -> Not Comparable)
runTest('Section 3C - Variant conflict & different brand rules', () => {
  const rawAlmond: Product = {
    product_id: 'A1',
    product_name: 'Raw California Almonds 500g',
    category: 'Nuts & Dry Fruits',
    brand: 'GreenLeaf',
    cost_price: 400,
    selling_price: 520,
    stock_quantity: 100,
    units_sold: 80,
    pack_size: 500,
    pack_unit: 'g',
  };
  const roastedComp: CompetitorListing = {
    listing_id: 'C_ROAST',
    competitor_name: 'NutHouse',
    listing_title: 'Roasted California Almonds 500g',
    brand: 'NutHouse',
    category: 'Nuts & Dry Fruits',
    price: 620,
    pack_size: 500,
    pack_unit: 'g',
    source_name: 'Starter Dataset',
    collection_date: '2026-12-09',
    data_type: 'Synthetic',
  };
  const mConflict = scoreProductMatch(rawAlmond, roastedComp, '2026-12-11', 30);
  assert.equal(mConflict.engineStatus, 'Not Comparable');
  assert.equal(mConflict.breakdown.variantConflict, true);

  const sameTypeDiffBrand: CompetitorListing = {
    ...roastedComp,
    listing_id: 'C_RAW_DIFF',
    listing_title: 'Raw California Almonds 500g',
  };
  const mBrand = scoreProductMatch(rawAlmond, sameTypeDiffBrand, '2026-12-11', 30);
  assert.equal(mBrand.breakdown.differentBrand, true);
  assert.equal(mBrand.engineStatus, 'Probable Match');
});

runTest('Section 5 & 9.16 - GreenLeaf 40-product portfolio & 100% guardrail compliance', () => {
  const demo = buildGreenLeafDemoData();
  assert.equal(demo.products.length, 40);
  const categories = new Set(demo.products.map((p) => p.category));
  assert.equal(categories.size, 12);

  const { analyses, summary } = analyzeCatalog({
    products: demo.products,
    sales: demo.sales,
    competitorListings: demo.competitorListings,
    matchDecisions: [],
    settings: DEFAULT_SETTINGS,
  });

  assert.equal(summary.totalProducts, 40);
  assert.equal(summary.guardrailCompliancePct, 100);
  assert.ok(summary.overpricedCount >= 1, 'Expected at least 1 overpriced product');
  assert.ok(summary.underpricedCount >= 1, 'Expected at least 1 underpriced product');
  assert.ok(summary.competitiveCount >= 1, 'Expected at least 1 competitive product');
  assert.ok(analyses.some((a) => a.recommendation.subStatus === 'premium'), 'Expected premium product to keep');
  assert.ok(analyses.some((a) => a.recommendation.subStatus === 'outdated'), 'Expected outdated competitor product');
  assert.ok(summary.alerts.length >= 1, 'Expected competitor price-change alerts');
  assert.ok(summary.bundles.length >= 1, 'Expected smart bundle suggestions');

  // Verify hero GL01 (Overpriced -> 299) and GL05 (Underpriced -> 579)
  const gl01 = analyses.find((a) => a.product.product_id === 'GL01')!;
  assert.equal(gl01.recommendation.status, 'OVERPRICED');
  assert.equal(gl01.recommendation.recommendedPrice, 299);

  const gl05 = analyses.find((a) => a.product.product_id === 'GL05')!;
  assert.equal(gl05.recommendation.status, 'UNDERPRICED');
  assert.equal(gl05.recommendation.recommendedPrice, 579);
});

console.log(`\nAll ${passed} engine unit tests passed!`);
