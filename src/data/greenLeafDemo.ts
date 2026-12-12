import {
  AuditLogEntry,
  CompetitorListing,
  EventReminder,
  Product,
  SaleRecord,
} from '../types/pricing';

interface DemoSeedProduct {
  id: string;
  name: string;
  category: string;
  cost: number;
  price: number;
  stock: number;
  packSize: number;
  packUnit: string;
  monthlyPattern: [number, number, number]; // Oct, Nov, Dec monthly units
  priceVariationForElasticity?: boolean;
  competitors: {
    compName: string;
    title: string;
    brand?: string;
    price: number;
    prevPrice?: number;
    prevDate?: string;
    packSize: number;
    packUnit: string;
    collectionDate: string;
    source?: string;
  }[];
}

// 40 realistic organic D2C SKUs across 12 categories for GreenLeaf Organics
// Analysis date = 2026-12-11
const SEED_PRODUCTS: DemoSeedProduct[] = [
  // 1. Honey & Sweeteners (4)
  {
    id: 'GL01',
    name: 'Organic Wildflower Honey 500g',
    category: 'Honey & Sweeteners',
    cost: 200,
    price: 330,
    stock: 220,
    packSize: 500,
    packUnit: 'g',
    monthlyPattern: [120, 100, 80], // -20%/mo Declining -> OVERPRICED (Rec: 299)
    priceVariationForElasticity: true,
    competitors: [
      { compName: 'NatureBasket', title: 'Natural Wildflower Honey 0.5 kg', price: 275, prevPrice: 305, prevDate: '2026-11-20', packSize: 0.5, packUnit: 'kg', collectionDate: '2026-12-09' },
      { compName: 'PureHarvest', title: 'Organic Wildflower Honey 1 kg', price: 500, prevPrice: 550, prevDate: '2026-11-18', packSize: 1, packUnit: 'kg', collectionDate: '2026-12-08' },
      { compName: 'FarmDirect', title: 'Wildflower Honey 250g Jar', price: 150, packSize: 250, packUnit: 'g', collectionDate: '2026-12-07' },
    ],
  },
  {
    id: 'GL02',
    name: 'Kashmiri Acacia Honey 250g',
    category: 'Honey & Sweeteners',
    cost: 165,
    price: 299,
    stock: 95,
    packSize: 250,
    packUnit: 'g',
    monthlyPattern: [72, 76, 80], // Stable/growing + above market -> KEEP (Premium)
    competitors: [
      { compName: 'NatureBasket', title: 'Kashmiri Acacia Honey 250g', price: 245, packSize: 250, packUnit: 'g', collectionDate: '2026-12-09' },
      { compName: 'ValleyBee', title: 'Natural Acacia Honey 500g', price: 470, packSize: 500, packUnit: 'g', collectionDate: '2026-12-06' },
      { compName: 'PureHarvest', title: 'Acacia Honey 250g', price: 240, packSize: 250, packUnit: 'g', collectionDate: '2026-12-08' },
    ],
  },
  {
    id: 'GL03',
    name: 'Organic Coconut Sugar 500g',
    category: 'Honey & Sweeteners',
    cost: 120,
    price: 189,
    stock: 140,
    packSize: 500,
    packUnit: 'g',
    monthlyPattern: [90, 92, 95],
    competitors: [
      { compName: 'NatureBasket', title: 'Organic Coconut Sugar 500g', price: 185, packSize: 500, packUnit: 'g', collectionDate: '2026-12-09' },
      { compName: 'GreenCart', title: 'Natural Coconut Sugar 1kg', price: 380, packSize: 1, packUnit: 'kg', collectionDate: '2026-12-07' },
      { compName: 'FarmDirect', title: 'Coconut Blossom Sugar 250g', price: 98, packSize: 250, packUnit: 'g', collectionDate: '2026-12-08' },
    ],
  },
  {
    id: 'GL04',
    name: 'Raw Forest Multiflora Honey 1kg',
    category: 'Honey & Sweeteners',
    cost: 340,
    price: 459,
    stock: 320, // Overstock (>60d)
    packSize: 1,
    packUnit: 'kg',
    monthlyPattern: [65, 62, 60],
    competitors: [
      { compName: 'PureHarvest', title: 'Raw Forest Multiflora Honey 1kg', price: 480, packSize: 1, packUnit: 'kg', collectionDate: '2026-12-08' },
      { compName: 'NatureBasket', title: 'Natural Forest Multiflora Honey 500g', price: 245, packSize: 500, packUnit: 'g', collectionDate: '2026-12-09' },
      { compName: 'ValleyBee', title: 'Raw Multiflora Honey 500g', price: 235, packSize: 500, packUnit: 'g', collectionDate: '2026-12-05' },
    ],
  },

  // 2. Nuts & Dry Fruits (4)
  {
    id: 'GL05',
    name: 'Raw California Almonds 500g',
    category: 'Nuts & Dry Fruits',
    cost: 400,
    price: 520,
    stock: 130,
    packSize: 500,
    packUnit: 'g',
    monthlyPattern: [85, 102, 120], // Growing + below market + low margin -> UNDERPRICED (Rec: 579)
    priceVariationForElasticity: true,
    competitors: [
      { compName: 'NutHouse', title: 'Raw California Almonds 500g', price: 600, prevPrice: 560, prevDate: '2026-11-15', packSize: 500, packUnit: 'g', collectionDate: '2026-12-10' },
      { compName: 'NatureBasket', title: 'Raw California Almonds 1 kg', price: 1180, packSize: 1, packUnit: 'kg', collectionDate: '2026-12-09' },
      { compName: 'GreenCart', title: 'California Raw Almonds 250g', price: 310, packSize: 250, packUnit: 'g', collectionDate: '2026-12-08' },
      // Variant conflict test listing (Roasted vs Raw -> Not Comparable)
      { compName: 'NutHouse', title: 'Roasted California Almonds 500g', brand: 'NutHouse', price: 650, packSize: 500, packUnit: 'g', collectionDate: '2026-12-10' },
    ],
  },
  {
    id: 'GL06',
    name: 'Whole Organic Cashews W240 500g',
    category: 'Nuts & Dry Fruits',
    cost: 410,
    price: 599,
    stock: 110,
    packSize: 500,
    packUnit: 'g',
    monthlyPattern: [95, 98, 102],
    competitors: [
      { compName: 'NutHouse', title: 'Whole Organic Cashews W240 500g', price: 590, packSize: 500, packUnit: 'g', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Organic Whole Cashews 250g', price: 305, packSize: 250, packUnit: 'g', collectionDate: '2026-12-08' },
      { compName: 'FarmDirect', title: 'Whole Natural Cashews 500g', price: 580, packSize: 500, packUnit: 'g', collectionDate: '2026-12-07' },
    ],
  },
  {
    id: 'GL07',
    name: 'Kashmiri Walnut Kernels 250g',
    category: 'Nuts & Dry Fruits',
    cost: 240,
    price: 419,
    stock: 180,
    packSize: 250,
    packUnit: 'g',
    monthlyPattern: [110, 92, 72], // Declining + above market -> OVERPRICED
    priceVariationForElasticity: true,
    competitors: [
      { compName: 'NutHouse', title: 'Kashmiri Walnut Kernels 250g', price: 345, prevPrice: 385, prevDate: '2026-11-12', packSize: 250, packUnit: 'g', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Kashmiri Walnut Kernels 500g', price: 680, packSize: 500, packUnit: 'g', collectionDate: '2026-12-08' },
      { compName: 'GreenCart', title: 'Walnut Kernels Kashmiri 250g', price: 350, packSize: 250, packUnit: 'g', collectionDate: '2026-12-07' },
    ],
  },
  {
    id: 'GL08',
    name: 'Medjool Dates 500g',
    category: 'Nuts & Dry Fruits',
    cost: 350,
    price: 499,
    stock: 280, // Overstock (>60d) -> Smart Bundle candidate with GL05/GL06
    packSize: 500,
    packUnit: 'g',
    monthlyPattern: [62, 60, 58],
    competitors: [
      { compName: 'NutHouse', title: 'Medjool Dates 500g', price: 510, packSize: 500, packUnit: 'g', collectionDate: '2026-12-08' },
      { compName: 'NatureBasket', title: 'Organic Medjool Dates 1kg', price: 990, packSize: 1, packUnit: 'kg', collectionDate: '2026-12-09' },
      { compName: 'FarmDirect', title: 'Medjool Dates 250g', price: 255, packSize: 250, packUnit: 'g', collectionDate: '2026-12-06' },
    ],
  },

  // 3. Cold-Pressed Oils (4)
  {
    id: 'GL09',
    name: 'Cold-Pressed Virgin Coconut Oil 500ml',
    category: 'Cold-Pressed Oils',
    cost: 190,
    price: 310,
    stock: 150,
    packSize: 500,
    packUnit: 'ml',
    monthlyPattern: [130, 134, 138], // COMPETITIVE
    competitors: [
      { compName: 'PureOilCo', title: 'Cold-Pressed Virgin Coconut Oil 500ml', price: 300, packSize: 500, packUnit: 'ml', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Cold-Pressed Virgin Coconut Oil 1 l', price: 590, packSize: 1, packUnit: 'l', collectionDate: '2026-12-08' },
      { compName: 'GreenCart', title: 'Virgin Cold-Pressed Coconut Oil 500ml', price: 315, packSize: 500, packUnit: 'ml', collectionDate: '2026-12-07' },
    ],
  },
  {
    id: 'GL10',
    name: 'Cold-Pressed Groundnut Oil 1L',
    category: 'Cold-Pressed Oils',
    cost: 270,
    price: 345,
    stock: 95,
    packSize: 1,
    packUnit: 'l',
    monthlyPattern: [110, 128, 148], // Growing + below market + low margin (21.7%) -> UNDERPRICED
    priceVariationForElasticity: true,
    competitors: [
      { compName: 'PureOilCo', title: 'Cold-Pressed Groundnut Oil 1 l', price: 410, prevPrice: 380, prevDate: '2026-11-15', packSize: 1, packUnit: 'l', collectionDate: '2026-12-10' },
      { compName: 'NatureBasket', title: 'Wood-Pressed Groundnut Oil 500ml', price: 210, packSize: 500, packUnit: 'ml', collectionDate: '2026-12-09' },
      { compName: 'FarmDirect', title: 'Cold-Pressed Groundnut Oil 1000ml', price: 405, packSize: 1000, packUnit: 'ml', collectionDate: '2026-12-07' },
    ],
  },
  {
    id: 'GL11',
    name: 'Cold-Pressed Black Mustard Oil 1L',
    category: 'Cold-Pressed Oils',
    cost: 195,
    price: 319,
    stock: 140,
    packSize: 1,
    packUnit: 'l',
    monthlyPattern: [88, 90, 92],
    competitors: [
      { compName: 'PureOilCo', title: 'Cold-Pressed Black Mustard Oil 1 l', price: 310, packSize: 1, packUnit: 'l', collectionDate: '2026-12-09' },
      { compName: 'FarmDirect', title: 'Cold-Pressed Mustard Oil 500ml', price: 162, packSize: 500, packUnit: 'ml', collectionDate: '2026-12-07' },
      { compName: 'GreenCart', title: 'Organic Cold-Pressed Mustard Oil 1L', price: 325, packSize: 1, packUnit: 'l', collectionDate: '2026-12-08' },
    ],
  },
  {
    id: 'GL12',
    name: 'Cold-Pressed Sesame Oil 500ml',
    category: 'Cold-Pressed Oils',
    cost: 175,
    price: 329,
    stock: 210,
    packSize: 500,
    packUnit: 'ml',
    monthlyPattern: [95, 78, 60], // Declining + above market -> OVERPRICED
    competitors: [
      { compName: 'PureOilCo', title: 'Cold-Pressed Sesame Oil 500ml', price: 265, prevPrice: 295, prevDate: '2026-11-16', packSize: 500, packUnit: 'ml', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Cold-Pressed Sesame Oil 1L', price: 520, packSize: 1, packUnit: 'l', collectionDate: '2026-12-08' },
      { compName: 'FarmDirect', title: 'Organic Sesame Oil Cold-Pressed 500ml', price: 270, packSize: 500, packUnit: 'ml', collectionDate: '2026-12-07' },
    ],
  },

  // 4. Organic Teas (4)
  {
    id: 'GL13',
    name: 'Darjeeling First Flush Green Tea 100g',
    category: 'Organic Teas',
    cost: 185,
    price: 349,
    stock: 85,
    packSize: 100,
    packUnit: 'g',
    monthlyPattern: [80, 88, 96], // Growing + above market -> KEEP (Premium)
    competitors: [
      { compName: 'TeaLeafCo', title: 'Darjeeling First Flush Green Tea 100g', price: 280, packSize: 100, packUnit: 'g', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Darjeeling Green Tea First Flush 200g', price: 540, packSize: 200, packUnit: 'g', collectionDate: '2026-12-08' },
      { compName: 'PureHarvest', title: 'Organic Darjeeling Green Tea 100g', price: 290, packSize: 100, packUnit: 'g', collectionDate: '2026-12-07' },
    ],
  },
  {
    id: 'GL14',
    name: 'Organic Tulsi Ginger Tea 25 Bags',
    category: 'Organic Teas',
    cost: 95,
    price: 159,
    stock: 190,
    packSize: 25,
    packUnit: 'pieces',
    monthlyPattern: [140, 145, 150],
    competitors: [
      { compName: 'TeaLeafCo', title: 'Organic Tulsi Ginger Tea 25 Bags', price: 165, packSize: 25, packUnit: 'pieces', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Tulsi Ginger Green Tea 50 Bags', price: 320, packSize: 50, packUnit: 'pieces', collectionDate: '2026-12-08' },
      { compName: 'GreenCart', title: 'Natural Tulsi Ginger Tea 25 Pieces', price: 155, packSize: 25, packUnit: 'pieces', collectionDate: '2026-12-07' },
    ],
  },
  {
    id: 'GL15',
    name: 'Chamomile Herbal Tea 50g',
    category: 'Organic Teas',
    cost: 130,
    price: 229,
    stock: 310, // Overstock (>60d) -> Smart Bundle with GL14
    packSize: 50,
    packUnit: 'g',
    monthlyPattern: [65, 63, 60],
    competitors: [
      { compName: 'TeaLeafCo', title: 'Chamomile Herbal Tea 50g', price: 220, packSize: 50, packUnit: 'g', collectionDate: '2026-12-08' },
      { compName: 'NatureBasket', title: 'Organic Chamomile Tea 100g', price: 450, packSize: 100, packUnit: 'g', collectionDate: '2026-12-09' },
      { compName: 'PureHarvest', title: 'Chamomile Whole Flower Tea 50g', price: 235, packSize: 50, packUnit: 'g', collectionDate: '2026-12-06' },
    ],
  },
  {
    id: 'GL16',
    name: 'Assam Organic CTC Tea 500g',
    category: 'Organic Teas',
    cost: 195,
    price: 259,
    stock: 18, // Low stock (<7d cover) + Growing sales -> N4 Stock-aware restock note!
    packSize: 500,
    packUnit: 'g',
    monthlyPattern: [120, 145, 175], // UNDERPRICED + Low Stock
    competitors: [
      { compName: 'TeaLeafCo', title: 'Assam Organic CTC Tea 500g', price: 305, packSize: 500, packUnit: 'g', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Organic Assam CTC Tea 1kg', price: 600, packSize: 1, packUnit: 'kg', collectionDate: '2026-12-08' },
      { compName: 'GreenCart', title: 'Assam Natural CTC Tea 500g', price: 299, packSize: 500, packUnit: 'g', collectionDate: '2026-12-07' },
    ],
  },

  // 5. Spices & Masalas (4)
  {
    id: 'GL17',
    name: 'Lakadong Turmeric Powder 200g',
    category: 'Spices & Masalas',
    cost: 110,
    price: 199,
    stock: 160,
    packSize: 200,
    packUnit: 'g',
    monthlyPattern: [140, 142, 145],
    competitors: [
      { compName: 'SpiceRoute', title: 'Lakadong Turmeric Powder 200g', price: 195, packSize: 200, packUnit: 'g', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Organic Lakadong Turmeric Powder 400g', price: 390, packSize: 400, packUnit: 'g', collectionDate: '2026-12-08' },
      { compName: 'FarmDirect', title: 'Meghalaya Lakadong Turmeric Powder 200g', price: 205, packSize: 200, packUnit: 'g', collectionDate: '2026-12-07' },
    ],
  },
  {
    id: 'GL18',
    name: 'Malabar Whole Black Pepper 200g',
    category: 'Spices & Masalas',
    cost: 145,
    price: 269,
    stock: 175,
    packSize: 200,
    packUnit: 'g',
    monthlyPattern: [105, 86, 68], // Declining + above market -> OVERPRICED
    priceVariationForElasticity: true,
    competitors: [
      { compName: 'SpiceRoute', title: 'Malabar Whole Black Pepper 200g', price: 220, prevPrice: 245, prevDate: '2026-11-14', packSize: 200, packUnit: 'g', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Organic Whole Black Pepper 400g', price: 430, packSize: 400, packUnit: 'g', collectionDate: '2026-12-08' },
      { compName: 'GreenCart', title: 'Malabar Black Pepper Whole 200g', price: 215, packSize: 200, packUnit: 'g', collectionDate: '2026-12-07' },
      // Variant conflict (Powder vs Whole)
      { compName: 'SpiceRoute', title: 'Malabar Black Pepper Powder 200g', price: 210, packSize: 200, packUnit: 'g', collectionDate: '2026-12-09' },
    ],
  },
  {
    id: 'GL19',
    name: 'Ceylon Cinnamon Powder 100g',
    category: 'Spices & Masalas',
    cost: 115,
    price: 155,
    stock: 120,
    packSize: 100,
    packUnit: 'g',
    monthlyPattern: [75, 88, 102], // Growing + below market + margin 25.8% < 30% -> UNDERPRICED
    competitors: [
      { compName: 'SpiceRoute', title: 'Ceylon Cinnamon Powder 100g', price: 190, packSize: 100, packUnit: 'g', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Organic Ceylon Cinnamon Powder 200g', price: 370, packSize: 200, packUnit: 'g', collectionDate: '2026-12-08' },
      { compName: 'FarmDirect', title: 'True Ceylon Cinnamon Powder 100g', price: 185, packSize: 100, packUnit: 'g', collectionDate: '2026-12-07' },
    ],
  },
  {
    id: 'GL20',
    name: 'Idukki Green Cardamom Whole 100g',
    category: 'Spices & Masalas',
    cost: 210,
    price: 339,
    stock: 75,
    packSize: 100,
    packUnit: 'g',
    monthlyPattern: [68, 70, 72],
    competitors: [
      { compName: 'SpiceRoute', title: 'Idukki Green Cardamom Whole 100g', price: 330, packSize: 100, packUnit: 'g', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Green Cardamom Whole 50g', price: 170, packSize: 50, packUnit: 'g', collectionDate: '2026-12-08' },
      { compName: 'GreenCart', title: 'Organic Green Cardamom Pods 100g', price: 345, packSize: 100, packUnit: 'g', collectionDate: '2026-12-07' },
    ],
  },

  // 6. Grains & Millets (4)
  {
    id: 'GL21',
    name: 'Organic Foxtail Millet 1kg',
    category: 'Grains & Millets',
    cost: 105,
    price: 169,
    stock: 210,
    packSize: 1,
    packUnit: 'kg',
    monthlyPattern: [155, 160, 165],
    competitors: [
      { compName: 'GrainBarn', title: 'Organic Foxtail Millet 1kg', price: 170, packSize: 1, packUnit: 'kg', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Natural Foxtail Millet 500g', price: 88, packSize: 500, packUnit: 'g', collectionDate: '2026-12-08' },
      { compName: 'FarmDirect', title: 'Foxtail Millet Organic 1kg', price: 165, packSize: 1, packUnit: 'kg', collectionDate: '2026-12-07' },
    ],
  },
  {
    id: 'GL22',
    name: 'Himalayan Red Rice 1kg',
    category: 'Grains & Millets',
    cost: 135,
    price: 219,
    stock: 290, // Overstock (>60d) -> Smart Bundle with GL21
    packSize: 1,
    packUnit: 'kg',
    monthlyPattern: [72, 70, 68],
    competitors: [
      { compName: 'GrainBarn', title: 'Himalayan Red Rice 1kg', price: 215, packSize: 1, packUnit: 'kg', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Organic Red Rice 500g', price: 112, packSize: 500, packUnit: 'g', collectionDate: '2026-12-08' },
      { compName: 'GreenCart', title: 'Natural Himalayan Red Rice 1kg', price: 225, packSize: 1, packUnit: 'kg', collectionDate: '2026-12-07' },
    ],
  },
  {
    id: 'GL23',
    name: 'Organic White Quinoa 500g',
    category: 'Grains & Millets',
    cost: 120,
    price: 159,
    stock: 110,
    packSize: 500,
    packUnit: 'g',
    monthlyPattern: [115, 130, 148], // Growing + below market + margin 24.5% -> UNDERPRICED
    competitors: [
      { compName: 'GrainBarn', title: 'Organic White Quinoa 500g', price: 195, packSize: 500, packUnit: 'g', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Organic White Quinoa 1kg', price: 380, packSize: 1, packUnit: 'kg', collectionDate: '2026-12-08' },
      { compName: 'FarmDirect', title: 'Natural White Quinoa 500g', price: 190, packSize: 500, packUnit: 'g', collectionDate: '2026-12-07' },
    ],
  },
  {
    id: 'GL24',
    name: 'Rolled Organic Oats 1kg',
    category: 'Grains & Millets',
    cost: 150,
    price: 239,
    stock: 195,
    packSize: 1,
    packUnit: 'kg',
    monthlyPattern: [175, 180, 185],
    competitors: [
      { compName: 'GrainBarn', title: 'Rolled Organic Oats 1kg', price: 245, packSize: 1, packUnit: 'kg', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Organic Rolled Oats 500g', price: 125, packSize: 500, packUnit: 'g', collectionDate: '2026-12-08' },
      { compName: 'GreenCart', title: 'Natural Rolled Oats 1kg', price: 235, packSize: 1, packUnit: 'kg', collectionDate: '2026-12-07' },
    ],
  },

  // 7. Nut Butters (3)
  {
    id: 'GL25',
    name: 'Unsweetened Creamy Peanut Butter 500g',
    category: 'Nut Butters',
    cost: 165,
    price: 259,
    stock: 145,
    packSize: 500,
    packUnit: 'g',
    monthlyPattern: [160, 165, 170],
    competitors: [
      { compName: 'FitNut', title: 'Unsweetened Creamy Peanut Butter 500g', price: 265, packSize: 500, packUnit: 'g', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Creamy Unsweetened Peanut Butter 1kg', price: 510, packSize: 1, packUnit: 'kg', collectionDate: '2026-12-08' },
      { compName: 'GreenCart', title: 'Natural Creamy Peanut Butter 500g', price: 255, packSize: 500, packUnit: 'g', collectionDate: '2026-12-07' },
      // Outlier listing (extreme flash sale / error price)
      { compName: 'FlashMart', title: 'Unsweetened Creamy Peanut Butter 500g', price: 950, packSize: 500, packUnit: 'g', collectionDate: '2026-12-09' },
    ],
  },
  {
    id: 'GL26',
    name: 'Roasted Almond Butter 250g',
    category: 'Nut Butters',
    cost: 290,
    price: 499,
    stock: 130,
    packSize: 250,
    packUnit: 'g',
    monthlyPattern: [85, 70, 56], // Declining + above market -> OVERPRICED
    priceVariationForElasticity: true,
    competitors: [
      { compName: 'FitNut', title: 'Roasted Almond Butter 250g', price: 410, prevPrice: 445, prevDate: '2026-11-18', packSize: 250, packUnit: 'g', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Roasted Almond Butter 500g', price: 810, packSize: 500, packUnit: 'g', collectionDate: '2026-12-08' },
      { compName: 'GreenCart', title: 'Organic Roasted Almond Butter 250g', price: 420, packSize: 250, packUnit: 'g', collectionDate: '2026-12-07' },
      // Ambiguous Hindi-English title for Gemini Assist (scores 50-89 -> Needs Review!)
      { compName: 'DesiRoots', title: 'Shudh Badam Makhan 250g', price: 415, packSize: 250, packUnit: 'g', collectionDate: '2026-12-09' },
    ],
  },
  {
    id: 'GL27',
    name: 'Organic Cashew Butter 250g',
    category: 'Nut Butters',
    cost: 245,
    price: 379,
    stock: 80,
    packSize: 250,
    packUnit: 'g',
    monthlyPattern: [64, 66, 68],
    competitors: [
      { compName: 'FitNut', title: 'Organic Cashew Butter 250g', price: 385, packSize: 250, packUnit: 'g', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Natural Cashew Butter 250g', price: 370, packSize: 250, packUnit: 'g', collectionDate: '2026-12-08' },
      { compName: 'FarmDirect', title: 'Cashew Spread Butter 250g', price: 390, packSize: 250, packUnit: 'g', collectionDate: '2026-12-06' },
    ],
  },

  // 8. Superfoods & Seeds (4)
  {
    id: 'GL28',
    name: 'Raw Organic Chia Seeds 500g',
    category: 'Superfoods & Seeds',
    cost: 195,
    price: 265,
    stock: 130,
    packSize: 500,
    packUnit: 'g',
    monthlyPattern: [120, 140, 162], // Growing + below market + low margin (26.4%) -> UNDERPRICED
    competitors: [
      { compName: 'SeedCraft', title: 'Raw Organic Chia Seeds 500g', price: 315, prevPrice: 290, prevDate: '2026-11-10', packSize: 500, packUnit: 'g', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Organic Raw Chia Seeds 1kg', price: 620, packSize: 1, packUnit: 'kg', collectionDate: '2026-12-08' },
      { compName: 'GreenCart', title: 'Natural Raw Chia Seeds 250g', price: 162, packSize: 250, packUnit: 'g', collectionDate: '2026-12-07' },
    ],
  },
  {
    id: 'GL29',
    name: 'Raw Pumpkin Seeds 250g',
    category: 'Superfoods & Seeds',
    cost: 140,
    price: 229,
    stock: 115,
    packSize: 250,
    packUnit: 'g',
    monthlyPattern: [98, 102, 106],
    competitors: [
      { compName: 'SeedCraft', title: 'Raw Pumpkin Seeds 250g', price: 225, packSize: 250, packUnit: 'g', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Organic Raw Pumpkin Seeds 500g', price: 440, packSize: 500, packUnit: 'g', collectionDate: '2026-12-08' },
      { compName: 'FarmDirect', title: 'Raw Green Pumpkin Seeds 250g', price: 235, packSize: 250, packUnit: 'g', collectionDate: '2026-12-07' },
    ],
  },
  {
    id: 'GL30',
    name: 'Organic Roasted Flax Seeds 500g',
    category: 'Superfoods & Seeds',
    cost: 95,
    price: 159,
    stock: 270, // Overstock (>60d) -> Smart Bundle with GL28
    packSize: 500,
    packUnit: 'g',
    monthlyPattern: [78, 76, 74],
    competitors: [
      { compName: 'SeedCraft', title: 'Organic Roasted Flax Seeds 500g', price: 165, packSize: 500, packUnit: 'g', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Roasted Flax Seeds 250g', price: 85, packSize: 250, packUnit: 'g', collectionDate: '2026-12-08' },
      { compName: 'GreenCart', title: 'Natural Roasted Flax Seeds 500g', price: 155, packSize: 500, packUnit: 'g', collectionDate: '2026-12-07' },
    ],
  },
  {
    id: 'GL31',
    name: 'Organic Spirulina Powder 200g',
    category: 'Superfoods & Seeds',
    cost: 210,
    price: 399,
    stock: 90,
    packSize: 200,
    packUnit: 'g',
    monthlyPattern: [70, 56, 44], // Declining + above market -> OVERPRICED
    competitors: [
      { compName: 'SeedCraft', title: 'Organic Spirulina Powder 200g', price: 325, prevPrice: 360, prevDate: '2026-11-14', packSize: 200, packUnit: 'g', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Natural Spirulina Powder 100g', price: 165, packSize: 100, packUnit: 'g', collectionDate: '2026-12-08' },
      { compName: 'PureHarvest', title: 'Spirulina Organic Powder 200g', price: 330, packSize: 200, packUnit: 'g', collectionDate: '2026-12-07' },
    ],
  },

  // 9. Dairy & Ghee (3)
  {
    id: 'GL32',
    name: 'A2 Gir Cow Bilona Ghee 500ml',
    category: 'Dairy & Ghee',
    cost: 620,
    price: 1049,
    stock: 70,
    packSize: 500,
    packUnit: 'ml',
    monthlyPattern: [84, 90, 96], // Growing + above market -> KEEP (Premium)
    competitors: [
      { compName: 'VedicFarm', title: 'A2 Gir Cow Bilona Ghee 500ml', price: 890, packSize: 500, packUnit: 'ml', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'A2 Bilona Cow Ghee 1 l', price: 1760, packSize: 1, packUnit: 'l', collectionDate: '2026-12-08' },
      { compName: 'PureHarvest', title: 'Gir Cow A2 Bilona Ghee 500ml', price: 910, packSize: 500, packUnit: 'ml', collectionDate: '2026-12-07' },
    ],
  },
  {
    id: 'GL33',
    name: 'Organic Cow Ghee 500ml',
    category: 'Dairy & Ghee',
    cost: 375,
    price: 549,
    stock: 110,
    packSize: 500,
    packUnit: 'ml',
    monthlyPattern: [115, 118, 120],
    competitors: [
      { compName: 'VedicFarm', title: 'Organic Cow Ghee 500ml', price: 540, packSize: 500, packUnit: 'ml', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Natural Cow Ghee 1 l', price: 1090, packSize: 1, packUnit: 'l', collectionDate: '2026-12-08' },
      { compName: 'FarmDirect', title: 'Organic Desi Cow Ghee 500ml', price: 560, packSize: 500, packUnit: 'ml', collectionDate: '2026-12-07' },
    ],
  },
  {
    id: 'GL34',
    name: 'Organic Almond Milk Unsweetened 1L',
    category: 'Dairy & Ghee',
    cost: 160,
    price: 249,
    stock: 85,
    packSize: 1,
    packUnit: 'l',
    monthlyPattern: [92, 95, 98],
    competitors: [
      { compName: 'NatureBasket', title: 'Organic Almond Milk Unsweetened 1L', price: 255, packSize: 1, packUnit: 'l', collectionDate: '2026-12-09' },
      { compName: 'GreenCart', title: 'Unsweetened Almond Milk 1000ml', price: 245, packSize: 1000, packUnit: 'ml', collectionDate: '2026-12-08' },
      { compName: 'PureHarvest', title: 'Natural Almond Milk Unsweetened 1 l', price: 260, packSize: 1, packUnit: 'l', collectionDate: '2026-12-07' },
    ],
  },

  // 10. Pulses & Lentils (2)
  {
    id: 'GL35',
    name: 'Organic Unpolished Toor Dal 1kg',
    category: 'Pulses & Lentils',
    cost: 155,
    price: 229,
    stock: 220,
    packSize: 1,
    packUnit: 'kg',
    monthlyPattern: [195, 200, 205],
    competitors: [
      { compName: 'GrainBarn', title: 'Organic Unpolished Toor Dal 1kg', price: 235, packSize: 1, packUnit: 'kg', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Unpolished Organic Toor Dal 500g', price: 120, packSize: 500, packUnit: 'g', collectionDate: '2026-12-08' },
      { compName: 'FarmDirect', title: 'Natural Toor Dal Unpolished 1kg', price: 225, packSize: 1, packUnit: 'kg', collectionDate: '2026-12-07' },
    ],
  },
  {
    id: 'GL36',
    name: 'Organic Green Moong Whole 1kg',
    category: 'Pulses & Lentils',
    cost: 125,
    price: 199,
    stock: 185,
    packSize: 1,
    packUnit: 'kg',
    monthlyPattern: [140, 142, 145], // Value positioning test (below market? no, let's make competitive)
    competitors: [
      { compName: 'GrainBarn', title: 'Organic Green Moong Whole 1kg', price: 205, packSize: 1, packUnit: 'kg', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Organic Whole Green Moong 500g', price: 104, packSize: 500, packUnit: 'g', collectionDate: '2026-12-08' },
      { compName: 'GreenCart', title: 'Natural Green Moong Whole 1kg', price: 195, packSize: 1, packUnit: 'kg', collectionDate: '2026-12-07' },
    ],
  },

  // 11. Healthy Snacks (2)
  {
    id: 'GL37',
    name: 'Roasted Peri-Peri Makhana 100g',
    category: 'Healthy Snacks',
    cost: 95,
    price: 179,
    stock: 150,
    packSize: 100,
    packUnit: 'g',
    monthlyPattern: [165, 172, 180], // Value positioning / Competitive
    competitors: [
      { compName: 'SnackWell', title: 'Roasted Peri-Peri Makhana 100g', price: 185, packSize: 100, packUnit: 'g', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Peri-Peri Roasted Makhana 200g', price: 360, packSize: 200, packUnit: 'g', collectionDate: '2026-12-08' },
      { compName: 'GreenCart', title: 'Organic Peri-Peri Makhana Roasted 100g', price: 175, packSize: 100, packUnit: 'g', collectionDate: '2026-12-07' },
    ],
  },
  {
    id: 'GL38',
    name: 'Organic Ragi Almond Cookies 200g',
    category: 'Healthy Snacks',
    cost: 100,
    price: 175,
    stock: 140,
    packSize: 200,
    packUnit: 'g',
    monthlyPattern: [110, 112, 114], // Value positioning: below market, healthy 42.9% margin -> KEEP (Value)
    competitors: [
      { compName: 'SnackWell', title: 'Organic Ragi Almond Cookies 200g', price: 215, packSize: 200, packUnit: 'g', collectionDate: '2026-12-09' },
      { compName: 'NatureBasket', title: 'Ragi Almond Organic Cookies 200g', price: 220, packSize: 200, packUnit: 'g', collectionDate: '2026-12-08' },
      { compName: 'PureHarvest', title: 'Natural Ragi Almond Cookies 200g', price: 210, packSize: 200, packUnit: 'g', collectionDate: '2026-12-07' },
    ],
  },

  // 12. Beverages & Mixes (2) — Stale Data & Missing/Needs Review Demo Cases!
  {
    id: 'GL39',
    name: 'Organic Moringa Leaf Powder 200g',
    category: 'Beverages & Mixes',
    cost: 130,
    price: 239,
    stock: 95,
    packSize: 200,
    packUnit: 'g',
    monthlyPattern: [75, 78, 80],
    // ALL competitor listings collected 45+ days ago -> Outdated badge, Low confidence!
    competitors: [
      { compName: 'PureHarvest', title: 'Organic Moringa Leaf Powder 200g', price: 215, packSize: 200, packUnit: 'g', collectionDate: '2026-10-25' },
      { compName: 'NatureBasket', title: 'Natural Moringa Leaf Powder 200g', price: 225, packSize: 200, packUnit: 'g', collectionDate: '2026-10-20' },
    ],
  },
  {
    id: 'GL40',
    name: 'Turmeric Ashwagandha Latte Mix 150g',
    category: 'Beverages & Mixes',
    cost: 165,
    price: 289,
    stock: 80,
    packSize: 150,
    packUnit: 'g',
    monthlyPattern: [60, 64, 68],
    // Only an ambiguous Needs Review match -> Low confidence until owner confirms!
    competitors: [
      { compName: 'AyurBlend', title: 'Haldi Wellness Milk Blend 150g', price: 275, packSize: 150, packUnit: 'g', collectionDate: '2026-12-08' },
    ],
  },
];

// Deterministic PRNG so demo data is 100% reproducible
function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export function buildGreenLeafDemoData(): {
  products: Product[];
  sales: SaleRecord[];
  competitorListings: CompetitorListing[];
  eventReminders: EventReminder[];
  initialAuditLog: AuditLogEntry[];
} {
  const rand = seededRandom(20261211);
  const products: Product[] = [];
  const sales: SaleRecord[] = [];
  const competitorListings: CompetitorListing[] = [];

  // 13 weekly dates spanning Sep 14, 2026 to Dec 7, 2026 (3 full months)
  const weeklyDates = [
    // Month 1 (Oct bucket: 4 weeks)
    '2026-10-01',
    '2026-10-08',
    '2026-10-15',
    '2026-10-22',
    // Month 2 (Nov bucket: 4 weeks)
    '2026-11-01',
    '2026-11-08',
    '2026-11-15',
    '2026-11-22',
    // Month 3 (Dec bucket / latest 30 days: 4 weeks up to Dec 10)
    '2026-12-01',
    '2026-12-04',
    '2026-12-07',
    '2026-12-10',
  ];

  // Wait: let's make sure weekly buckets have >= 10 distinct weeks so sales history >= 8 weeks AND monthly sums match exact monthlyPattern!
  // Weeks across 3 months: Oct (weeks 0..3), Nov (weeks 4..7), Dec (weeks 8..11 -> Sep, Oct, Nov actually so each month has 4 weekly rows!)
  const monthsAndWeeks: { monthIdx: number; date: string }[] = [
    { monthIdx: 0, date: '2026-09-18' },
    { monthIdx: 0, date: '2026-09-25' },
    { monthIdx: 0, date: '2026-10-02' },
    { monthIdx: 0, date: '2026-10-09' },
    { monthIdx: 1, date: '2026-10-16' },
    { monthIdx: 1, date: '2026-10-23' },
    { monthIdx: 1, date: '2026-10-30' },
    { monthIdx: 1, date: '2026-11-06' },
    { monthIdx: 2, date: '2026-11-13' },
    { monthIdx: 2, date: '2026-11-20' },
    { monthIdx: 2, date: '2026-11-27' },
    { monthIdx: 2, date: '2026-12-04' },
  ];
  // Actually let's keep each monthIdx cleanly in one YYYY-MM key: 2026-09, 2026-10, 2026-11 (or 2026-10, 2026-11, 2026-12) so monthlyUnits has exactly 3 months matching monthlyPattern!
  const cleanMonthlyWeeks: { monthIdx: number; date: string }[] = [
    // 2026-09 (4 weeks)
    { monthIdx: 0, date: '2026-09-07' },
    { monthIdx: 0, date: '2026-09-14' },
    { monthIdx: 0, date: '2026-09-21' },
    { monthIdx: 0, date: '2026-09-28' },
    // 2026-10 (4 weeks)
    { monthIdx: 1, date: '2026-10-05' },
    { monthIdx: 1, date: '2026-10-12' },
    { monthIdx: 1, date: '2026-10-19' },
    { monthIdx: 1, date: '2026-10-26' },
    // 2026-11 (4 weeks)
    { monthIdx: 2, date: '2026-11-02' },
    { monthIdx: 2, date: '2026-11-09' },
    { monthIdx: 2, date: '2026-11-16' },
    { monthIdx: 2, date: '2026-11-23' },
  ];
  void weeklyDates;
  void monthsAndWeeks;

  let listingCounter = 1;

  for (const seed of SEED_PRODUCTS) {
    products.push({
      product_id: seed.id,
      product_name: seed.name,
      category: seed.category,
      brand: 'GreenLeaf Organics',
      cost_price: seed.cost,
      selling_price: seed.price,
      stock_quantity: seed.stock,
      units_sold: seed.monthlyPattern[2], // latest 30-day units sold
      pack_size: seed.packSize,
      pack_unit: seed.packUnit,
    });

    // Generate 12 weekly sales rows (3 months) with realistic price variation for elasticity products
    const priceFactors = seed.priceVariationForElasticity
      ? [0.92, 0.94, 0.96, 0.98, 1.0, 1.02, 1.04, 1.06, 1.08, 1.05, 1.0, 1.0]
      : [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];

    // Distribute each month's exact total across its 4 weeks
    for (let m = 0; m < 3; m++) {
      const monthTotal = seed.monthlyPattern[m];
      const baseWeek = Math.floor(monthTotal / 4);
      let rem = monthTotal - baseWeek * 4;
      const weekIndices = [m * 4, m * 4 + 1, m * 4 + 2, m * 4 + 3];

      // If priceVariationForElasticity, skew weekly units inversely with priceFactor so R^2 >= 0.7 and E ~ -1.1
      const weights = weekIndices.map((wi) => {
        if (seed.priceVariationForElasticity) {
          return Math.pow(priceFactors[wi], -1.2);
        }
        return 0.95 + rand() * 0.1;
      });
      const weightSum = weights.reduce((a, b) => a + b, 0);
      const rawUnits = weights.map((w) => Math.max(1, Math.round((w / weightSum) * monthTotal)));
      const diff = monthTotal - rawUnits.reduce((a, b) => a + b, 0);
      rawUnits[0] = Math.max(1, rawUnits[0] + diff);
      void rem;

      weekIndices.forEach((wi, idx) => {
        const units = rawUnits[idx];
        const weekPrice = Math.round(seed.price * priceFactors[wi]);
        sales.push({
          date: cleanMonthlyWeeks[wi].date,
          product_id: seed.id,
          units_sold: units,
          revenue: Math.round(units * weekPrice),
        });
      });
    }

    // Add competitor listings
    for (const c of seed.competitors) {
      competitorListings.push({
        listing_id: `CL${String(listingCounter++).padStart(3, '0')}`,
        competitor_name: c.compName,
        listing_title: c.title,
        brand: c.brand,
        category: seed.category,
        price: c.price,
        previous_price: c.prevPrice,
        previous_date: c.prevDate,
        pack_size: c.packSize,
        pack_unit: c.packUnit,
        source_name: c.source || 'GreenLeaf Starter Dataset',
        collection_date: c.collectionDate,
        data_type: 'Synthetic',
      });
    }
  }

  const eventReminders: EventReminder[] = [
    {
      id: 'ev-winter-sale',
      name: 'Winter Wellness & Christmas Sale',
      date: '2026-12-22',
      lead_days: 14,
    },
    {
      id: 'ev-new-year',
      name: 'New Year Resolution Health Drive',
      date: '2027-01-01',
      lead_days: 14,
    },
    {
      id: 'ev-republic-day',
      name: 'Republic Day Organic Harvest Sale',
      date: '2027-01-26',
      lead_days: 14,
    },
  ];

  const nowIso = new Date().toISOString();
  const initialAuditLog: AuditLogEntry[] = [
    {
      id: 'audit-init-1',
      timestamp: nowIso,
      event_type: 'demo_load',
      summary: 'Loaded GreenLeaf Organics starter dataset (40 products, 480 weekly sales rows, synthetic competitor listings).',
    },
  ];

  return {
    products,
    sales,
    competitorListings,
    eventReminders,
    initialAuditLog,
  };
}
