'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { hashPasswordSha1 } = require('./auth');

const DEFAULT_DB_PATH = path.join(__dirname, '..', 'data', 'sy_restaurant.db');

function resolveDbPath() {
  const configured = process.env.DB_PATH || DEFAULT_DB_PATH;
  const dir = path.dirname(configured);
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.accessSync(dir, fs.constants.W_OK);
    return configured;
  } catch {
    // Fallback cleanly if configured Render disk mount path isn't attached (e.g. free tier)
    const fallbackDir = path.dirname(DEFAULT_DB_PATH);
    fs.mkdirSync(fallbackDir, { recursive: true });
    console.warn(`[DB] Path "${configured}" not writable; falling back to "${DEFAULT_DB_PATH}".`);
    return DEFAULT_DB_PATH;
  }
}

function initDatabase() {
  const dbPath = resolveDbPath();
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS menu_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      is_veg INTEGER NOT NULL DEFAULT 1,
      description TEXT NOT NULL,
      long_description TEXT NOT NULL,
      price REAL NOT NULL,
      image_url TEXT NOT NULL,
      rating REAL NOT NULL DEFAULT 4.7,
      prep_time TEXT NOT NULL DEFAULT '20-25 min',
      spice_level TEXT NOT NULL DEFAULT 'Medium',
      calories INTEGER NOT NULL DEFAULT 320,
      is_special INTEGER NOT NULL DEFAULT 0,
      is_popular INTEGER NOT NULL DEFAULT 0,
      in_stock INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      delivery_address TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      payment_method TEXT NOT NULL,
      payment_status TEXT NOT NULL,
      payment_ref TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Confirmed',
      subtotal REAL NOT NULL,
      discount REAL NOT NULL DEFAULT 0,
      delivery_fee REAL NOT NULL DEFAULT 0,
      tax REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL,
      promo_code TEXT NOT NULL DEFAULT '',
      estimated_delivery TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      menu_item_id INTEGER,
      item_name TEXT NOT NULL,
      item_image TEXT NOT NULL,
      unit_price REAL NOT NULL,
      quantity INTEGER NOT NULL,
      line_total REAL NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS blogs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      excerpt TEXT NOT NULL,
      content_html TEXT NOT NULL,
      category TEXT NOT NULL,
      tags TEXT NOT NULL,
      author TEXT NOT NULL,
      read_time TEXT NOT NULL,
      image_url TEXT NOT NULL,
      published_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedAdminAndDemoUser(db);
  seedMenuItems(db);
  seedBlogs(db);

  // Clean up expired sessions on startup
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());

  return { db, dbPath };
}

function seedAdminAndDemoUser(db) {
  const adminEmail = 'admin@gmail.com';
  const existingAdmin = db.prepare('SELECT id FROM users WHERE email = ?').get(adminEmail);
  if (!existingAdmin) {
    db.prepare(
      `INSERT INTO users (name, email, phone, address, password_hash, role)
       VALUES (?, ?, ?, ?, ?, 'admin')`
    ).run(
      'SY Admin',
      adminEmail,
      '9876543210',
      'SY Flagship Kitchen, MG Road, Pune 411001',
      hashPasswordSha1('Admin@123')
    );
  }
}

function seedMenuItems(db) {
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM menu_items').get();
  if (countRow.cnt > 0) return;

  const dishes = [
    // VEG (7 requested items)
    {
      slug: 'malai-paneer',
      name: 'Malai Paneer',
      category: 'veg',
      is_veg: 1,
      description: 'Silky cottage cheese cubes simmered in a velvety cashew, cream, and cardamom gravy.',
      long_description:
        'Our signature Malai Paneer starts with fresh house-pressed paneer gently folded into a slow-simmered reduction of roasted cashews, sweet cream, white pepper, and green cardamom. Finished with a delicate swirl of saffron butter and toasted fenugreek leaves — mild, luxurious, and unforgettable with Butter Naan.',
      price: 299,
      image_url: '/images/malai-paneer.jpg',
      rating: 4.9,
      prep_time: '18-22 min',
      spice_level: 'Mild',
      calories: 390,
      is_special: 1,
      is_popular: 1
    },
    {
      slug: 'pbm-paneer-butter-masala',
      name: 'PBM (Paneer Butter Masala)',
      category: 'veg',
      is_veg: 1,
      description: 'Classic rich tomato-butter makhani gravy with tender paneer and kasuri methi aroma.',
      long_description:
        'SY’s beloved PBM balances tangy vine-ripened tomatoes, cultured butter, and Kashmiri red chili with a subtle hint of honey and cashew richness. Charred just lightly for depth and topped with a swirl of cream and roasted kasuri methi — the crowd favorite that pairs with every bread on our menu.',
      price: 289,
      image_url: '/images/paneer-butter-masala.jpg',
      rating: 4.9,
      prep_time: '18-22 min',
      spice_level: 'Mild',
      calories: 410,
      is_special: 1,
      is_popular: 1
    },
    {
      slug: 'kadai-paneer',
      name: 'Kadai Paneer',
      category: 'veg',
      is_veg: 1,
      description: 'Wok-tossed paneer, crunchy bell peppers, and onions in freshly pounded kadai masala.',
      long_description:
        'Flash-seared in a seasoned iron kadai with freshly roasted coriander seeds, cracked black peppercorns, and dry red chilies. Crisp capsicum and sweet red onions meet soft paneer cubes in a bright, bold tomato masala that wakes up every taste bud.',
      price: 279,
      image_url: '/images/paneer-butter-masala.jpg',
      rating: 4.8,
      prep_time: '20-25 min',
      spice_level: 'Medium',
      calories: 345,
      is_special: 0,
      is_popular: 1
    },
    {
      slug: 'palak-paneer',
      name: 'Palak Paneer',
      category: 'veg',
      is_veg: 1,
      description: 'Velvety emerald spinach purée enriched with garlic tadka and golden seared paneer.',
      long_description:
        'Farm-fresh baby spinach leaves are blanched and shock-cooled to lock in their vibrant emerald color, then blended with ginger, green chilies, and aromatic cumin. Folded with golden paneer cubes and crowned with sizzling garlic-chili butter.',
      price: 269,
      image_url: '/images/palak-paneer.jpg',
      rating: 4.7,
      prep_time: '18-22 min',
      spice_level: 'Mild',
      calories: 310,
      is_special: 0,
      is_popular: 0
    },
    {
      slug: 'mix-veg',
      name: 'Mix Veg',
      category: 'veg',
      is_veg: 1,
      description: 'Seasonal garden vegetables tossed with paneer in a comforting golden onion-tomato masala.',
      long_description:
        'A vibrant medley of tender carrots, cauliflower florets, green peas, French beans, and sweet bell peppers gently cooked to keep their bite, simmered in a lightly spiced turmeric-coriander masala with diced paneer.',
      price: 239,
      image_url: '/images/paneer-butter-masala.jpg',
      rating: 4.6,
      prep_time: '15-20 min',
      spice_level: 'Medium',
      calories: 265,
      is_special: 0,
      is_popular: 0
    },
    {
      slug: 'aloo-gobi',
      name: 'Aloo Gobi',
      category: 'veg',
      is_veg: 1,
      description: 'Homestyle golden potatoes and charred cauliflower sautéed with cumin, ginger, and turmeric.',
      long_description:
        'Comfort food elevated: crisp-edged cauliflower florets and golden potato cubes dry-roasted with fragrant cumin seeds, fresh ginger juliennes, amchur tang, and vibrant turmeric. Finished with chopped coriander and a squeeze of lime.',
      price: 219,
      image_url: '/images/malai-paneer.jpg',
      rating: 4.6,
      prep_time: '15-20 min',
      spice_level: 'Medium',
      calories: 240,
      is_special: 0,
      is_popular: 0
    },
    {
      slug: 'sev-bhaji',
      name: 'Sev Bhaji',
      category: 'veg',
      is_veg: 1,
      description: 'Spicy Maharashtrian-style onion-tomato rassa topped generously with crispy thick golden sev.',
      long_description:
        'A bold regional favorite crafted with slow-browned onions, roasted coconut, hand-ground goda masala, and fiery red chili oil. Served bubbling hot with a generous pack of crunchy thick besan sev to keep every spoonful crisp.',
      price: 229,
      image_url: '/images/chicken-handi.jpg',
      rating: 4.8,
      prep_time: '15-18 min',
      spice_level: 'Spicy',
      calories: 360,
      is_special: 1,
      is_popular: 0
    },

    // NON-VEG (4 requested items)
    {
      slug: 'chicken-masala',
      name: 'Chicken Masala',
      category: 'non-veg',
      is_veg: 0,
      description: 'Succulent bone-in chicken simmered in a robust spiced onion, tomato, and garam masala gravy.',
      long_description:
        'A timeless dhaba-inspired classic cooked low and slow with caramelized red onions, vine tomatoes, freshly ground ginger-garlic paste, and SY’s house garam masala. Deep, soulful heat balanced with tender, fall-off-the-bone chicken.',
      price: 329,
      image_url: '/images/chicken-handi.jpg',
      rating: 4.8,
      prep_time: '25-30 min',
      spice_level: 'Spicy',
      calories: 440,
      is_special: 0,
      is_popular: 1
    },
    {
      slug: 'butter-chicken',
      name: 'Butter Chicken',
      category: 'non-veg',
      is_veg: 0,
      description: 'Smoky tandoor-roasted chicken tikka glazed in silky, buttery tomato-cashew makhani sauce.',
      long_description:
        'Marinated overnight in hung curd, Kashmiri chili, and roasted cumin, grilled over live charcoal, then simmered in our signature velvety tomato-butter gravy enriched with sweet cream and fenugreek aroma. Unmistakably rich and addictive.',
      price: 349,
      image_url: '/images/butter-chicken.jpg',
      rating: 4.9,
      prep_time: '22-28 min',
      spice_level: 'Mild',
      calories: 480,
      is_special: 1,
      is_popular: 1
    },
    {
      slug: 'chicken-handi',
      name: 'Chicken Handi',
      category: 'non-veg',
      is_veg: 0,
      description: 'Aromatic slow-cooked clay-pot chicken infused with whole spices, yogurt, and smoky ghee.',
      long_description:
        'Sealed and simmered in a traditional earthen handi so every aroma stays locked inside. Tender chicken cuts absorb notes of black cardamom, cinnamon, browned shallots, whisked yogurt, and rich Desi ghee.',
      price: 359,
      image_url: '/images/chicken-handi.jpg',
      rating: 4.8,
      prep_time: '25-30 min',
      spice_level: 'Medium',
      calories: 460,
      is_special: 0,
      is_popular: 0
    },
    {
      slug: 'chicken-biryani',
      name: 'Chicken Biryani',
      category: 'non-veg',
      is_veg: 0,
      description: 'Layered saffron basmati rice and spiced chicken dum-cooked with mint and crispy birista.',
      long_description:
        'Long-grain aged basmati rice infused with Kashmiri saffron milk, layered over tender marinated chicken, fresh pudina, coriander, and golden caramelized onions, then slow dum-cooked under a sealed crust. Served with chilled cucumber raita.',
      price: 339,
      image_url: '/images/biryani.jpg',
      rating: 4.9,
      prep_time: '25-30 min',
      spice_level: 'Medium',
      calories: 540,
      is_special: 1,
      is_popular: 1
    },

    // ROTI (4 requested items)
    {
      slug: 'chapati',
      name: 'Chapati',
      category: 'roti',
      is_veg: 1,
      description: 'Soft, pillowy whole-wheat tawa flatbread puffed over open flame for everyday comfort.',
      long_description:
        'Hand-rolled from stone-milled whole wheat flour, cooked on a hot cast-iron tawa, and gently puffed over an open flame. Light, wholesome, and served warm so it stays soft from kitchen to table.',
      price: 25,
      image_url: '/images/garlic-naan.jpg',
      rating: 4.7,
      prep_time: '8-10 min',
      spice_level: 'None',
      calories: 110,
      is_special: 0,
      is_popular: 0
    },
    {
      slug: 'tandoori-roti',
      name: 'Tandoori Roti',
      category: 'roti',
      is_veg: 1,
      description: 'Crisp-edged whole-wheat roti baked on glowing clay tandoor walls with smoky flavor.',
      long_description:
        'Hand-slapped onto our screaming-hot clay tandoor until beautifully blistered and charred at the edges, imparting that unmistakable earthy crunch that stands up to thick gravies like Kadai Paneer and Chicken Handi.',
      price: 35,
      image_url: '/images/butter-naan.jpg',
      rating: 4.8,
      prep_time: '10-12 min',
      spice_level: 'None',
      calories: 125,
      is_special: 0,
      is_popular: 1
    },
    {
      slug: 'plain-naan',
      name: 'Plain Naan',
      category: 'roti',
      is_veg: 1,
      description: 'Light, airy leavened flatbread blistered golden inside a traditional charcoal tandoor.',
      long_description:
        'Crafted with slow-fermented refined flour, yogurt, and a hint of milk for a wonderfully chewy tear and crisp golden underside. Baked fresh to order — the perfect canvas for rich curries.',
      price: 49,
      image_url: '/images/garlic-naan.jpg',
      rating: 4.7,
      prep_time: '10-12 min',
      spice_level: 'None',
      calories: 210,
      is_special: 0,
      is_popular: 0
    },
    {
      slug: 'butter-naan',
      name: 'Butter Naan',
      category: 'roti',
      is_veg: 1,
      description: 'Fluffy tandoor-baked naan generously brushed with melted golden butter and fresh coriander.',
      long_description:
        'Our #1 bread pairing! Pillowy leavened naan pulled blistered and steaming from the clay oven, immediately basted with fragrant cultured butter and topped with a scatter of freshly chopped coriander.',
      price: 65,
      image_url: '/images/butter-naan.jpg',
      rating: 4.9,
      prep_time: '10-12 min',
      spice_level: 'None',
      calories: 260,
      is_special: 0,
      is_popular: 1
    },

    // STARTERS (curated crowd favorites)
    {
      slug: 'paneer-tikka',
      name: 'Paneer Tikka',
      category: 'starters',
      is_veg: 1,
      description: 'Charcoal-grilled smoky paneer skewers marinated with spiced hung curd and roasted peppers.',
      long_description:
        'Thick hand-cut cubes of fresh malai paneer marinated with saffron-tinted hung yogurt, ajwain, Kashmiri chili, and mustard oil, then skewered with crunchy bell peppers and red onions inside the clay tandoor. Served with mint chutney.',
      price: 269,
      image_url: '/images/paneer-butter-masala.jpg',
      rating: 4.9,
      prep_time: '15-20 min',
      spice_level: 'Medium',
      calories: 320,
      is_special: 1,
      is_popular: 1
    },
    {
      slug: 'crispy-veg-manchurian',
      name: 'Crispy Veg Manchurian',
      category: 'starters',
      is_veg: 1,
      description: 'Golden vegetable dumplings tossed in glossy garlic, ginger, soy, and spring onion chili glaze.',
      long_description:
        'Finely grated cabbage, carrots, and bell peppers shaped into crispy golden spheres, wok-tossed over high flame in an aromatic Indo-Chinese reduction of charred garlic, ginger, soy, and crushed green chilies.',
      price: 219,
      image_url: '/images/chicken-handi.jpg',
      rating: 4.7,
      prep_time: '15-18 min',
      spice_level: 'Medium',
      calories: 295,
      is_special: 0,
      is_popular: 0
    },
    {
      slug: 'hara-bhara-kabab',
      name: 'Hara Bhara Kabab',
      category: 'starters',
      is_veg: 1,
      description: 'Crisp emerald patties of spinach, green peas, and roasted potatoes crowned with cashew.',
      long_description:
        'Delicately spiced vegetarian cutlets combining blanched spinach, sweet garden peas, potato, and aromatic chaat masala, shallow-seared golden with a whole roasted cashew on top. Served with tangy tamarind and mint chutneys.',
      price: 209,
      image_url: '/images/palak-paneer.jpg',
      rating: 4.6,
      prep_time: '15-18 min',
      spice_level: 'Mild',
      calories: 250,
      is_special: 0,
      is_popular: 0
    },
    {
      slug: 'chicken-tikka',
      name: 'Chicken Tikka',
      category: 'starters',
      is_veg: 0,
      description: 'Juicy boneless chicken morsels charred over live embers with smoky tandoori spices.',
      long_description:
        'Overnight-marinated boneless chicken thighs bathed in spiced yogurt, roasted cumin, crushed coriander, and smoky mustard oil, roasted on skewers until caramelized outside and impossibly juicy inside. Served with onion rings and mint dip.',
      price: 309,
      image_url: '/images/butter-chicken.jpg',
      rating: 4.9,
      prep_time: '18-22 min',
      spice_level: 'Medium',
      calories: 340,
      is_special: 0,
      is_popular: 1
    },
    {
      slug: 'tandoori-malai-chaap',
      name: 'Tandoori Malai Chaap',
      category: 'starters',
      is_veg: 1,
      description: 'Velvety soya chaap roasted in rich cream, cheese, cardamom, and white pepper marinade.',
      long_description:
        'Succulent soya chaap drenched in a luxurious blend of thick cream, cream cheese, ginger-garlic, and crushed green cardamom, roasted golden in the clay oven and tossed with melted butter and tangy chaat dust.',
      price: 249,
      image_url: '/images/malai-paneer.jpg',
      rating: 4.7,
      prep_time: '18-20 min',
      spice_level: 'Mild',
      calories: 335,
      is_special: 0,
      is_popular: 0
    },
    {
      slug: 'chicken-lollipop',
      name: 'Chicken Lollipop',
      category: 'starters',
      is_veg: 0,
      description: 'Crispy frenched chicken wings lacquered in fiery sweet-spicy Schezwan garlic sauce.',
      long_description:
        'A party starter favorite: perfectly seasoned chicken drumettes fried crisp in a light pepper batter, then tossed generously in our smoky in-house Schezwan chili-garlic glaze with fresh scallions.',
      price: 299,
      image_url: '/images/chicken-handi.jpg',
      rating: 4.8,
      prep_time: '18-22 min',
      spice_level: 'Spicy',
      calories: 390,
      is_special: 0,
      is_popular: 0
    }
  ];

  const stmt = db.prepare(`
    INSERT INTO menu_items (
      slug, name, category, is_veg, description, long_description, price,
      image_url, rating, prep_time, spice_level, calories, is_special, is_popular, in_stock
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  for (const d of dishes) {
    stmt.run(
      d.slug,
      d.name,
      d.category,
      d.is_veg,
      d.description,
      d.long_description,
      d.price,
      d.image_url,
      d.rating,
      d.prep_time,
      d.spice_level,
      d.calories,
      d.is_special,
      d.is_popular
    );
  }
}

function seedBlogs(db) {
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM blogs').get();
  if (countRow.cnt > 0) return;

  const posts = [
    {
      slug: 'nodejs-sqlite-realtime-restaurant-orders',
      title: 'Building Zero-Dependency Restaurant Order APIs with Node.js & SQLite',
      excerpt:
        'How SY powers sub-millisecond menu lookups, ACID-safe checkout transactions, and Render-ready deployments using built-in node:sqlite and WAL mode.',
      category: 'Backend Architecture',
      tags: 'Node.js,SQLite,Backend,API,Render',
      author: 'SY Engineering Team',
      read_time: '6 min read',
      image_url: '/images/blog-nodejs-sqlite.jpg',
      published_at: '2026-12-10',
      content_html: `
        <p class="lead">Modern food-delivery platforms don’t always need a sprawling cluster of microservices to stay blazingly fast. At <strong>SY Kitchen &amp; Spice</strong>, our entire ordering pipeline runs on a lightweight Node.js server paired with built-in SQLite in Write-Ahead Logging (WAL) mode.</p>

        <h2>Why Built-In <code>node:sqlite</code> Matters on Cloud PaaS</h2>
        <p>Traditional SQLite drivers often depend on native C++ compilation during <code>npm install</code>, which can slow down CI pipelines or break across Linux container updates. With Node.js 22.13+ and 24+, the built-in <code>node:sqlite</code> module gives us synchronous prepared statements, strict foreign-key integrity, and zero native build headaches on platforms like Render.</p>

        <pre><code>const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('/var/data/sy_restaurant.db');
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');</code></pre>

        <h2>Never Trust Client-Side Cart Prices</h2>
        <p>A critical vulnerability in naive e-commerce demos is trusting the <code>totalAmount</code> or item price sent from the browser. When a customer hits <strong>Place Order</strong>, our Node.js backend re-reads every dish price straight from SQLite, verifies stock status, validates promo codes (like <code>SY10</code> or <code>WELCOME50</code>), computes GST and delivery fees, and writes both <code>orders</code> and <code>order_items</code> inside an atomic transaction.</p>

        <pre><code>db.exec('BEGIN TRANSACTION');
try {
  // Insert order header + verified order_items rows
  db.exec('COMMIT');
} catch (err) {
  db.exec('ROLLBACK');
  throw err;
}</code></pre>

        <h2>WAL Mode &amp; Read Concurrency</h2>
        <p>Enabling WAL mode lets readers browse the SY menu and food detail pages simultaneously while an order write commits in microseconds. Combined with indexed foreign keys and clean SQLite backup strategies on a persistent disk, a single Node.js instance comfortably serves thousands of daily food orders.</p>

        <h2>Key Takeaways for Your Next Build</h2>
        <ul>
          <li>Always use parameterized prepared statements (<code>?</code> placeholders) to eliminate SQL injection.</li>
          <li>Recalculate prices, discounts, and taxes exclusively on the server during checkout.</li>
          <li>Pin your Node.js runtime version in <code>render.yaml</code> and <code>.node-version</code> for predictable deployments.</li>
          <li>Use WAL mode and graceful <code>SIGINT</code>/<code>SIGTERM</code> shutdown handlers so in-flight writes flush cleanly.</li>
        </ul>
      `
    },
    {
      slug: 'technical-seo-core-web-vitals-food-ecommerce',
      title: 'Technical SEO & Core Web Vitals Blueprint for Food E-Commerce Sites',
      excerpt:
        'A practical engineering checklist—from JSON-LD Restaurant schema and dynamic XML sitemaps to LCP image priority—to rank faster on Google and Bing.',
      category: 'SEO & Performance',
      tags: 'SEO,Core Web Vitals,Schema.org,Google,Bing',
      author: 'SY Growth & Web Team',
      read_time: '7 min read',
      image_url: '/images/blog-seo-performance.svg',
      published_at: '2026-12-14',
      content_html: `
        <p class="lead">Ranking a new food &amp; beverage website on Google Search and Bing Search takes more than great dishes. Search engines reward sites that load instantaneously on mobile, communicate structured meaning clearly, and publish genuinely helpful content regularly.</p>

        <h2>1. Structured Data (JSON-LD) Earns Rich Results</h2>
        <p>Embedding <code>Restaurant</code>, <code>Menu</code>, <code>MenuItem</code>, and <code>BlogPosting</code> JSON-LD blocks directly inside your HTML lets Google and Bing understand your cuisine type, price range, dish ratings, and hours without guessing. That foundation helps unlock rich snippets and higher click-through rates.</p>

        <pre><code>{
  "@context": "https://schema.org",
  "@type": "Restaurant",
  "name": "SY Kitchen & Spice",
  "servesCuisine": ["Indian", "North Indian", "Mughlai"],
  "priceRange": "₹₹",
  "hasMenu": "/menu"
}</code></pre>

        <h2>2. Dynamic <code>sitemap.xml</code> &amp; Clean <code>robots.txt</code></h2>
        <p>Whenever a new dish or blog post is added to SQLite, SY’s backend automatically reflects it in <code>/sitemap.xml</code> with fresh <code>&lt;lastmod&gt;</code> timestamps and crawl priorities. Meanwhile, <code>/robots.txt</code> steers crawlers away from private routes like <code>/admin</code>, <code>/checkout</code>, and <code>/api/</code> so crawl budget stays focused on indexable menu and blog pages.</p>

        <h2>3. Winning Largest Contentful Paint (LCP) on Mobile</h2>
        <ul>
          <li>Give your hero banner image <code>fetchpriority="high"</code> and <code>decoding="async"</code> so the browser prioritizes it immediately.</li>
          <li>Apply <code>loading="lazy"</code> and explicit <code>aspect-ratio</code> boxes on below-the-fold dish cards to eliminate Cumulative Layout Shift (CLS).</li>
          <li>Serve compressed local images with descriptive, keyword-rich <code>alt</code> attributes.</li>
        </ul>

        <h2>4. Realistic Timeline to Rank</h2>
        <p>While no platform can legitimately <em>guarantee</em> page-one rankings in 30 days, submitting your sitemap in both <strong>Google Search Console</strong> and <strong>Bing Webmaster Tools</strong>, targeting long-tail local dish keywords (e.g., “order Malai Paneer &amp; Butter Naan online”), earning local directory citations, and publishing weekly technical/culinary blogs gives new domains the strongest realistic velocity.</p>
      `
    },
    {
      slug: 'frictionless-mobile-checkout-payment-ux',
      title: 'Designing Frictionless Mobile Checkout & Multi-Payment UX in HTML, CSS & JS',
      excerpt:
        'Inside our thumb-friendly cart, 10-digit phone validation, instant UPI QR preview, COD, and masked Card payment flow built with progressive enhancement.',
      category: 'Frontend & UX',
      tags: 'UX,Mobile,Tailwind CSS,Payments,JavaScript',
      author: 'SY Design Engineering',
      read_time: '5 min read',
      image_url: '/images/blog-mobile-checkout.svg',
      published_at: '2026-12-18',
      content_html: `
        <p class="lead">More than 75% of food delivery orders happen on a smartphone—often one-handed while hungry. Every unnecessary form field, clipped button, or confusing payment step directly costs completed orders.</p>

        <h2>Progressive Multi-Step Confidence</h2>
        <p>Instead of dumping cart editing, delivery inputs, and payment options into one intimidating wall of fields, SY separates the journey into focused, breathable steps with a live progress indicator: <strong>Cart → Checkout → Payment → Confirmation</strong>. Persistent order summaries stay visible on desktop and collapse cleanly on mobile.</p>

        <h2>Accessible, Native-Friendly Form Inputs</h2>
        <p>Small HTML attributes dramatically improve mobile conversion:</p>
        <pre><code>&lt;input
  type="tel"
  inputmode="numeric"
  maxlength="10"
  pattern="[0-9]{10}"
  autocomplete="tel-national"
  placeholder="10-digit mobile number"
  required
/&gt;</code></pre>
        <p>Setting <code>inputmode="numeric"</code> immediately brings up the mobile dial pad, <code>maxlength="10"</code> prevents accidental extra digits, and proper <code>autocomplete</code> hints let browsers fill addresses in a single tap.</p>

        <h2>Supporting UPI, COD, and Card Without Clutter</h2>
        <p>Indian diners expect choice at checkout. Our Payment page uses crisp radio-card tabs that expand only the fields relevant to the selected method:</p>
        <ul>
          <li><strong>UPI:</strong> Instant UPI handle validation plus a scannable vector QR preview generated right in the browser.</li>
          <li><strong>Cash on Delivery (COD):</strong> Zero extra fields—one tap confirms the order for doorstep payment.</li>
          <li><strong>Card Payment:</strong> Auto-formatted 16-digit card input, MM/YY expiry masking, and strict backend masking so raw card numbers or CVVs are <em>never</em> stored in SQLite.</li>
        </ul>

        <h2>Respecting Motion &amp; Reorder Delight</h2>
        <p>Micro-interactions—cart badge pulses, smooth scroll reveals, and animated delivery progress bars—make ordering feel alive. We wrap custom CSS animations inside <code>@media (prefers-reduced-motion: reduce)</code> so every user enjoys a comfortable experience, and our <strong>One-Click Reorder</strong> flow on the My Orders page gets returning guests back to dinner in under 10 seconds.</p>
      `
    }
  ];

  const stmt = db.prepare(`
    INSERT INTO blogs (
      slug, title, excerpt, content_html, category, tags, author, read_time, image_url, published_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const b of posts) {
    stmt.run(
      b.slug,
      b.title,
      b.excerpt,
      b.content_html,
      b.category,
      b.tags,
      b.author,
      b.read_time,
      b.image_url,
      b.published_at
    );
  }
}

module.exports = { initDatabase, resolveDbPath };
