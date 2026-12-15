import bcrypt from 'bcryptjs';
import { computeProductStatus, execute, initDatabase, queryOne } from './database';
import { env } from '../config/env';

export const NIKE_CATALOG_SEED = [
  {
    sku: 'NK-AM90-BLK',
    name: 'Nike Air Max 90',
    category: 'Lifestyle',
    gender: 'Men',
    colorway: 'Black/White/Anthracite',
    price: 130.0,
    cost_price: 58.0,
    stock_qty: 145,
    reorder_level: 25,
    warehouse_location: 'WH-NA-01',
    description: 'Iconic Nike Air Max 90 with Waffle outsole, stitched overlays, and classic TPU accents.',
  },
  {
    sku: 'NK-AF1-WHT',
    name: 'Nike Air Force 1 07',
    category: 'Lifestyle',
    gender: 'Unisex',
    colorway: 'Triple White',
    price: 115.0,
    cost_price: 49.0,
    stock_qty: 280,
    reorder_level: 40,
    warehouse_location: 'WH-NA-01',
    description: 'The radiance lives on in the Nike Air Force 1 07, the b-ball OG with crisp leather.',
  },
  {
    sku: 'NK-PEG41-BLU',
    name: 'Nike Pegasus 41',
    category: 'Running',
    gender: 'Men',
    colorway: 'Racer Blue/Volt',
    price: 140.0,
    cost_price: 62.0,
    stock_qty: 92,
    reorder_level: 20,
    warehouse_location: 'WH-EU-02',
    description: 'Responsive cushioning in the Pegasus provides an energized ride for everyday road running.',
  },
  {
    sku: 'NK-VAP3-WHT',
    name: 'Nike Vaporfly 3',
    category: 'Running',
    gender: 'Unisex',
    colorway: 'White/Bright Crimson',
    price: 260.0,
    cost_price: 118.0,
    stock_qty: 14,
    reorder_level: 15,
    warehouse_location: 'WH-NA-02',
    description: 'Carbon-fiber Flyplate and ZoomX foam engineered for marathon race-day speed.',
  },
  {
    sku: 'NK-ALP3-VOLT',
    name: 'Nike Alphafly 3',
    category: 'Running',
    gender: 'Women',
    colorway: 'Volt/Concord',
    price: 285.0,
    cost_price: 130.0,
    stock_qty: 0,
    reorder_level: 12,
    warehouse_location: 'WH-NA-02',
    description: 'Fine-tuned for marathon speed with dual Air Zoom units and full-length carbon plate.',
  },
  {
    sku: 'NK-DUNK-PAN',
    name: 'Nike Dunk Low Retro',
    category: 'Lifestyle',
    gender: 'Unisex',
    colorway: 'Black/White (Panda)',
    price: 115.0,
    cost_price: 48.0,
    stock_qty: 310,
    reorder_level: 50,
    warehouse_location: 'WH-APAC-01',
    description: 'Created for the hardwood but taken to the streets, the 80s b-ball icon returns.',
  },
  {
    sku: 'NK-AJ1-CHI',
    name: 'Air Jordan 1 Retro High OG',
    category: 'Basketball',
    gender: 'Men',
    colorway: 'Varsity Red/Black/Sail',
    price: 180.0,
    cost_price: 82.0,
    stock_qty: 12,
    reorder_level: 20,
    warehouse_location: 'WH-NA-01',
    description: 'Classic high-top Jordan 1 silhouette with full-grain leather and Air-Sole cushioning.',
  },
  {
    sku: 'NK-LEBRON21-PRP',
    name: 'Nike LeBron XXI',
    category: 'Basketball',
    gender: 'Men',
    colorway: 'Akoya/Purple',
    price: 200.0,
    cost_price: 92.0,
    stock_qty: 64,
    reorder_level: 15,
    warehouse_location: 'WH-NA-01',
    description: 'Low-to-the-ground Zoom Turbo cushioning and cabling system for explosive court play.',
  },
  {
    sku: 'NK-KOBE8-WHT',
    name: 'Nike Kobe 8 Protro',
    category: 'Basketball',
    gender: 'Unisex',
    colorway: 'Halo White',
    price: 190.0,
    cost_price: 86.0,
    stock_qty: 8,
    reorder_level: 15,
    warehouse_location: 'WH-APAC-01',
    description: 'Engineered mesh upper with React foam drop-in midsole for court feel and responsiveness.',
  },
  {
    sku: 'NK-MET9-BLK',
    name: 'Nike Metcon 9',
    category: 'Training',
    gender: 'Women',
    colorway: 'Black/Metallic Gold',
    price: 150.0,
    cost_price: 64.0,
    stock_qty: 76,
    reorder_level: 18,
    warehouse_location: 'WH-EU-02',
    description: 'Larger Hyperlift plate and rubber rope wrap built for heavy lifting and HIIT.',
  },
  {
    sku: 'NK-INV3-PNK',
    name: 'Nike Invincible 3',
    category: 'Running',
    gender: 'Women',
    colorway: 'Pink Foam/Burgundy',
    price: 180.0,
    cost_price: 78.0,
    stock_qty: 53,
    reorder_level: 15,
    warehouse_location: 'WH-EU-02',
    description: 'Maximum ZoomX cushioning for high-mileage comfort and underfoot support.',
  },
  {
    sku: 'NK-MERC-ELITE',
    name: 'Nike Mercurial Superfly 10 Elite',
    category: 'Football',
    gender: 'Unisex',
    colorway: 'Electric Pack/Orange',
    price: 285.0,
    cost_price: 124.0,
    stock_qty: 34,
    reorder_level: 10,
    warehouse_location: 'WH-EU-01',
    description: 'Air Zoom unit and Gripknit upper built for elite-level pitch acceleration.',
  },
  {
    sku: 'NK-PHANTOM-GX2',
    name: 'Nike Phantom GX 2 Elite',
    category: 'Football',
    gender: 'Unisex',
    colorway: 'Mint/Black',
    price: 260.0,
    cost_price: 112.0,
    stock_qty: 41,
    reorder_level: 12,
    warehouse_location: 'WH-EU-01',
    description: 'Nike Cyclone 360 traction plate and Gripknit touch zone for precision playmaking.',
  },
  {
    sku: 'NK-VOM5-SLV',
    name: 'Nike Zoom Vomero 5',
    category: 'Lifestyle',
    gender: 'Women',
    colorway: 'Metallic Silver/Sail',
    price: 160.0,
    cost_price: 68.0,
    stock_qty: 118,
    reorder_level: 20,
    warehouse_location: 'WH-NA-01',
    description: 'Layered mesh, synthetic leather, and plastic accents in an early-2000s runner.',
  },
  {
    sku: 'NK-TECH-HDY',
    name: 'Nike Tech Fleece Windrunner Hoodie',
    category: 'Apparel',
    gender: 'Men',
    colorway: 'Heather Grey/Black',
    price: 145.0,
    cost_price: 52.0,
    stock_qty: 195,
    reorder_level: 30,
    warehouse_location: 'WH-NA-03',
    description: 'Smooth-on-both-sides Tech Fleece delivers premium warmth without added bulk.',
  },
  {
    sku: 'NK-DRIFIT-TEE',
    name: 'Nike Dri-FIT Primary Training Tee',
    category: 'Apparel',
    gender: 'Unisex',
    colorway: 'Obsidian Navy',
    price: 45.0,
    cost_price: 14.0,
    stock_qty: 420,
    reorder_level: 60,
    warehouse_location: 'WH-NA-03',
    description: 'Soft sweat-wicking knit fabric with underarm gussets for full range of motion.',
  },
  {
    sku: 'NK-BLAZER77-WHT',
    name: 'Nike Blazer Mid 77 Vintage',
    category: 'Lifestyle',
    gender: 'Unisex',
    colorway: 'White/Black',
    price: 105.0,
    cost_price: 44.0,
    stock_qty: 88,
    reorder_level: 20,
    warehouse_location: 'WH-APAC-01',
    description: '70s hoops classic with vintage midsole finish and exposed foam tongue.',
  },
  {
    sku: 'NK-FREE-MET5',
    name: 'Nike Free Metcon 5',
    category: 'Training',
    gender: 'Men',
    colorway: 'Smoke Grey/Volt',
    price: 120.0,
    cost_price: 51.0,
    stock_qty: 11,
    reorder_level: 15,
    warehouse_location: 'WH-NA-02',
    description: 'Combines forefoot flexibility with rearfoot stability for dynamic gym workouts.',
  },
];

export async function seedDatabase(force = false): Promise<void> {
  await initDatabase();

  // 1. Seed Human Users (Admin, Inventory Manager, Analyst)
  const users = [
    { email: 'admin@nike-ops.local', name: 'Alex Mercer (Admin)', pass: 'Admin@123', role: 'ADMIN' },
    { email: 'manager@nike-ops.local', name: 'Jordan Lee (Inventory Manager)', pass: 'Manager@123', role: 'INVENTORY_MANAGER' },
    { email: 'analyst@nike-ops.local', name: 'Maya Lin (Data Analyst)', pass: 'Analyst@123', role: 'ANALYST' },
  ];

  for (const u of users) {
    const existing = queryOne('SELECT id FROM users WHERE email = ?', [u.email]);
    if (!existing) {
      const hash = bcrypt.hashSync(u.pass, 10);
      execute('INSERT INTO users (email, name, password_hash, role) VALUES (?, ?, ?, ?)', [
        u.email,
        u.name,
        hash,
        u.role,
      ]);
    }
  }

  // 2. Seed AI Agents
  const agents = [
    {
      agent_id: 'nike-analyst-agent',
      name: 'Nike Catalog & Sales Analyst Agent',
      key: env.agentKeys.readonly,
      role: 'AGENT_READONLY',
      description: 'Read-only AI agent for querying Nike catalog, stock levels, and sales analytics.',
    },
    {
      agent_id: 'nike-ops-agent',
      name: 'Nike Inventory Operations Agent',
      key: env.agentKeys.operator,
      role: 'AGENT_OPERATOR',
      description: 'Operational AI agent & MCP client allowed to read catalog and update/create inventory.',
    },
    {
      agent_id: 'nike-admin-agent',
      name: 'Nike Autonomous Admin Agent',
      key: env.agentKeys.admin,
      role: 'AGENT_ADMIN',
      description: 'Full-privilege AI agent for automated catalog lifecycle and audit inspection.',
    },
  ];

  for (const a of agents) {
    const existing = queryOne('SELECT id FROM agents WHERE agent_id = ?', [a.agent_id]);
    if (!existing) {
      const hash = bcrypt.hashSync(a.key, 10);
      execute(
        'INSERT INTO agents (agent_id, name, api_key_hash, role, description) VALUES (?, ?, ?, ?, ?)',
        [a.agent_id, a.name, hash, a.role, a.description]
      );
    }
  }

  // 3. Seed Nike Products
  const existingCount = queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM products');
  if (!existingCount || existingCount.cnt === 0 || force) {
    for (const p of NIKE_CATALOG_SEED) {
      const exists = queryOne('SELECT id FROM products WHERE sku = ?', [p.sku]);
      if (!exists) {
        const status = computeProductStatus(p.stock_qty, p.reorder_level);
        execute(
          `INSERT INTO products (sku, name, brand, category, gender, colorway, price, cost_price, stock_qty, reorder_level, warehouse_location, status, description)
           VALUES (?, ?, 'Nike', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            p.sku,
            p.name,
            p.category,
            p.gender,
            p.colorway,
            p.price,
            p.cost_price,
            p.stock_qty,
            p.reorder_level,
            p.warehouse_location,
            status,
            p.description,
          ]
        );
      }
    }
  }

  // 4. Seed Sales Data
  const salesCount = queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM sales');
  if (!salesCount || salesCount.cnt === 0 || force) {
    const channels = ['D2C_WEB', 'NIKE_APP', 'FLAGSHIP', 'WHOLESALE'];
    const regions = ['North America', 'EMEA', 'APAC', 'LATAM'];
    const sampleSales = [
      { sku: 'NK-AF1-WHT', qty: 42, daysAgo: 1, ch: 0, reg: 0 },
      { sku: 'NK-DUNK-PAN', qty: 58, daysAgo: 2, ch: 1, reg: 2 },
      { sku: 'NK-AM90-BLK', qty: 24, daysAgo: 3, ch: 0, reg: 1 },
      { sku: 'NK-PEG41-BLU', qty: 31, daysAgo: 4, ch: 1, reg: 0 },
      { sku: 'NK-VAP3-WHT', qty: 18, daysAgo: 5, ch: 1, reg: 1 },
      { sku: 'NK-AJ1-CHI', qty: 27, daysAgo: 6, ch: 2, reg: 0 },
      { sku: 'NK-TECH-HDY', qty: 46, daysAgo: 7, ch: 0, reg: 1 },
      { sku: 'NK-DRIFIT-TEE', qty: 95, daysAgo: 8, ch: 3, reg: 0 },
      { sku: 'NK-LEBRON21-PRP', qty: 15, daysAgo: 10, ch: 2, reg: 2 },
      { sku: 'NK-MERC-ELITE', qty: 19, daysAgo: 12, ch: 0, reg: 1 },
      { sku: 'NK-VOM5-SLV', qty: 34, daysAgo: 14, ch: 1, reg: 0 },
      { sku: 'NK-MET9-BLK', qty: 22, daysAgo: 16, ch: 0, reg: 3 },
      { sku: 'NK-INV3-PNK', qty: 17, daysAgo: 18, ch: 1, reg: 1 },
      { sku: 'NK-PHANTOM-GX2', qty: 14, daysAgo: 20, ch: 3, reg: 1 },
      { sku: 'NK-BLAZER77-WHT', qty: 29, daysAgo: 22, ch: 0, reg: 2 },
      { sku: 'NK-KOBE8-WHT', qty: 21, daysAgo: 25, ch: 1, reg: 0 },
    ];

    let idx = 1001;
    for (const s of sampleSales) {
      const prod = queryOne<{ id: number; price: number }>('SELECT id, price FROM products WHERE sku = ?', [s.sku]);
      if (!prod) continue;
      const orderRef = `NK-ORD-${idx++}`;
      const exists = queryOne('SELECT id FROM sales WHERE order_ref = ?', [orderRef]);
      if (!exists) {
        const total = Number((prod.price * s.qty).toFixed(2));
        execute(
          `INSERT INTO sales (order_ref, product_id, sku, quantity, unit_price, total_amount, channel, region, sold_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))`,
          [orderRef, prod.id, s.sku, s.qty, prod.price, total, channels[s.ch], regions[s.reg], `-${s.daysAgo} days`]
        );
      }
    }
  }
}

if (require.main === module) {
  seedDatabase()
    .then(() => {
      console.log('Nike catalog, users, agents, and sales seeded successfully.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
