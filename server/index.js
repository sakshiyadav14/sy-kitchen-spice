'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');

const { initDatabase } = require('./db');
const {
  hashPasswordSha1,
  verifyPasswordSha1,
  createSession,
  createSessionCookie,
  clearSessionCookie,
  getAuthenticatedUser,
  revokeSession
} = require('./auth');
const {
  ALLOWED_CATEGORIES,
  ALLOWED_ORDER_STATUSES,
  cleanText,
  slugify,
  validateRegister,
  validateLogin,
  validateProfileUpdate,
  validateOrder,
  validateMenuItem
} = require('./validators');
const { getBaseUrl, buildRobotsTxt, buildSitemapXml } = require('./seo');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const MAX_BODY_BYTES = 1024 * 1024; // 1 MB

const { db, dbPath } = initDatabase();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.woff2': 'font/woff2'
};

const PROMO_CODES = {
  SY10: { type: 'percent', value: 10, minSubtotal: 199, label: '10% off orders above ₹199' },
  WELCOME50: { type: 'flat', value: 50, minSubtotal: 299, label: '₹50 flat off above ₹299' },
  FEAST100: { type: 'flat', value: 100, minSubtotal: 699, label: '₹100 flat off above ₹699' }
};

function isHttpsRequest(req) {
  return req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production';
}

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  setSecurityHeaders(res);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let bytes = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function calculateTotals(subtotal, promoCode = '') {
  const cleanPromo = String(promoCode || '').trim().toUpperCase();
  let discount = 0;
  let appliedPromo = '';
  let promoMessage = '';

  if (cleanPromo && PROMO_CODES[cleanPromo]) {
    const rule = PROMO_CODES[cleanPromo];
    if (subtotal >= rule.minSubtotal) {
      discount = rule.type === 'percent' ? Math.round((subtotal * rule.value) / 100) : rule.value;
      discount = Math.min(discount, subtotal);
      appliedPromo = cleanPromo;
      promoMessage = `${cleanPromo} applied (${rule.label})`;
    } else {
      promoMessage = `Add ₹${Math.ceil(rule.minSubtotal - subtotal)} more to use ${cleanPromo}`;
    }
  } else if (cleanPromo) {
    promoMessage = `Invalid promo code "${cleanPromo}"`;
  }

  const discountedSubtotal = Math.max(0, subtotal - discount);
  const deliveryFee = discountedSubtotal === 0 ? 0 : discountedSubtotal >= 499 ? 0 : 40;
  const tax = Math.round(discountedSubtotal * 0.05 * 100) / 100; // 5% GST
  const totalAmount = Math.round((discountedSubtotal + deliveryFee + tax) * 100) / 100;

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    discount: Math.round(discount * 100) / 100,
    deliveryFee,
    tax,
    totalAmount,
    appliedPromo,
    promoMessage
  };
}

function generateOrderCode() {
  const year = new Date().getFullYear();
  const row = db.prepare('SELECT COALESCE(MAX(id), 0) AS maxId FROM orders').get();
  const seq = 1001 + Number(row.maxId || 0);
  const rand = Math.floor(10 + Math.random() * 89);
  return `SY-${year}-${seq}${rand}`;
}

function getEstimatedDeliveryText() {
  const mins = 30 + Math.floor(Math.random() * 11); // 30-40 min
  const arrival = new Date(Date.now() + mins * 60 * 1000);
  const hh = String(arrival.getHours()).padStart(2, '0');
  const mm = String(arrival.getMinutes()).padStart(2, '0');
  return `${mins}-${mins + 10} mins (around ${hh}:${mm})`;
}

function hydrateOrder(order) {
  if (!order) return null;
  const items = db
    .prepare(
      `SELECT id, menu_item_id, item_name, item_image, unit_price, quantity, line_total
       FROM order_items WHERE order_id = ? ORDER BY id ASC`
    )
    .all(order.id);
  return { ...order, items };
}

function serveFile(res, filePath, statusCode = 200, cacheControl = 'public, max-age=3600') {
  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      const notFound = path.join(PUBLIC_DIR, '404.html');
      if (filePath !== notFound && fs.existsSync(notFound)) {
        return serveFile(res, notFound, 404, 'no-store');
      }
      setSecurityHeaders(res);
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const finalCache = ext === '.html' ? 'no-cache' : cacheControl;

    setSecurityHeaders(res);
    res.writeHead(statusCode, {
      'Content-Type': contentType,
      'Content-Length': stats.size,
      'Cache-Control': finalCache
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

async function handleApi(req, res, pathname, urlObj) {
  const method = req.method || 'GET';

  // Health check for Render
  if (method === 'GET' && pathname === '/api/health') {
    const menuCount = db.prepare('SELECT COUNT(*) AS cnt FROM menu_items').get().cnt;
    return sendJson(res, 200, {
      status: 'ok',
      brand: 'SY',
      database: 'sqlite',
      menuItems: menuCount,
      uptime: Math.round(process.uptime())
    });
  }

  // ---- AUTH ----
  if (method === 'POST' && pathname === '/api/auth/register') {
    const body = await readJsonBody(req);
    const { errors, data } = validateRegister(body);
    if (errors.length > 0) {
      return sendJson(res, 400, { error: errors[0], errors });
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(data.email);
    if (existing) {
      return sendJson(res, 409, { error: 'An account with this email already exists.' });
    }

    const passwordHash = hashPasswordSha1(data.password);
    const result = db
      .prepare(
        `INSERT INTO users (name, email, phone, address, password_hash, role)
         VALUES (?, ?, ?, ?, ?, 'user')`
      )
      .run(data.name, data.email, data.phone, data.address, passwordHash);

    const userId = Number(result.lastInsertRowid);
    const { token } = createSession(db, userId);
    const user = db
      .prepare('SELECT id, name, email, phone, address, role, created_at FROM users WHERE id = ?')
      .get(userId);

    return sendJson(
      res,
      201,
      { user, message: 'Account created successfully! Welcome to SY.' },
      { 'Set-Cookie': createSessionCookie(token, isHttpsRequest(req)) }
    );
  }

  if (method === 'POST' && pathname === '/api/auth/login') {
    const body = await readJsonBody(req);
    const { errors, data } = validateLogin(body);
    if (errors.length > 0) {
      return sendJson(res, 400, { error: errors[0], errors });
    }

    const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(data.email);
    if (!userRow || !verifyPasswordSha1(data.password, userRow.password_hash)) {
      return sendJson(res, 401, { error: 'Invalid email or password.' });
    }

    const { token } = createSession(db, userRow.id);
    const user = {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      phone: userRow.phone,
      address: userRow.address,
      role: userRow.role,
      created_at: userRow.created_at
    };

    return sendJson(
      res,
      200,
      { user, message: `Welcome back, ${user.name}!` },
      { 'Set-Cookie': createSessionCookie(token, isHttpsRequest(req)) }
    );
  }

  if (method === 'POST' && pathname === '/api/auth/logout') {
    revokeSession(db, req);
    return sendJson(
      res,
      200,
      { message: 'Signed out successfully.' },
      { 'Set-Cookie': clearSessionCookie(isHttpsRequest(req)) }
    );
  }

  if (method === 'GET' && pathname === '/api/auth/me') {
    const user = getAuthenticatedUser(db, req);
    if (!user) return sendJson(res, 200, { user: null });
    const { token, ...safeUser } = user;
    return sendJson(res, 200, { user: safeUser });
  }

  if (method === 'PUT' && pathname === '/api/auth/profile') {
    const user = getAuthenticatedUser(db, req);
    if (!user) return sendJson(res, 401, { error: 'Please sign in to update your profile.' });

    const body = await readJsonBody(req);
    const { errors, data } = validateProfileUpdate(body);
    if (errors.length > 0) return sendJson(res, 400, { error: errors[0], errors });

    db.prepare('UPDATE users SET name = ?, phone = ?, address = ? WHERE id = ?').run(
      data.name,
      data.phone,
      data.address,
      user.id
    );

    const updated = db
      .prepare('SELECT id, name, email, phone, address, role, created_at FROM users WHERE id = ?')
      .get(user.id);
    return sendJson(res, 200, { user: updated, message: 'Profile updated.' });
  }

  // ---- MENU ----
  if (method === 'GET' && pathname === '/api/menu') {
    const category = (urlObj.searchParams.get('category') || '').toLowerCase();
    const search = (urlObj.searchParams.get('q') || '').trim().toLowerCase();
    const special = urlObj.searchParams.get('special');
    const popular = urlObj.searchParams.get('popular');
    const veg = urlObj.searchParams.get('veg');
    const includeOutOfStock = urlObj.searchParams.get('all') === '1';

    const where = [];
    const params = [];

    if (!includeOutOfStock) {
      where.push('in_stock = 1');
    }
    if (category && ALLOWED_CATEGORIES.has(category)) {
      where.push('category = ?');
      params.push(category);
    }
    if (special === '1' || special === 'true') where.push('is_special = 1');
    if (popular === '1' || popular === 'true') where.push('is_popular = 1');
    if (veg === '1' || veg === 'true') where.push('is_veg = 1');
    if (veg === '0' || veg === 'false') where.push('is_veg = 0');
    if (search) {
      where.push('(LOWER(name) LIKE ? OR LOWER(description) LIKE ? OR LOWER(category) LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    const sql = `SELECT * FROM menu_items ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY is_special DESC, is_popular DESC, id ASC`;
    const items = db.prepare(sql).all(...params);
    return sendJson(res, 200, { items });
  }

  const menuSingleMatch = pathname.match(/^\/api\/menu\/([^/]+)$/);
  if (method === 'GET' && menuSingleMatch) {
    const param = decodeURIComponent(menuSingleMatch[1]);
    const item = /^\d+$/.test(param)
      ? db.prepare('SELECT * FROM menu_items WHERE id = ?').get(Number(param))
      : db.prepare('SELECT * FROM menu_items WHERE slug = ?').get(param);
    if (!item) return sendJson(res, 404, { error: 'Dish not found.' });

    const related = db
      .prepare(
        `SELECT * FROM menu_items
         WHERE id != ? AND in_stock = 1 AND (category = ? OR is_popular = 1)
         ORDER BY CASE WHEN category = ? THEN 0 ELSE 1 END, is_popular DESC
         LIMIT 4`
      )
      .all(item.id, item.category, item.category);

    return sendJson(res, 200, { item, related });
  }

  // ---- PROMO CHECK ----
  if (method === 'POST' && pathname === '/api/cart/quote') {
    const body = await readJsonBody(req);
    const items = Array.isArray(body.items) ? body.items : [];
    const promoCode = cleanText(body.promoCode || '', 30).toUpperCase();

    let subtotal = 0;
    const verifiedItems = [];
    for (const raw of items) {
      const id = Number(raw.id);
      const qty = Math.max(1, Math.min(30, Number(raw.quantity) || 1));
      if (!Number.isInteger(id) || id <= 0) continue;
      const dish = db.prepare('SELECT id, slug, name, price, image_url, is_veg, in_stock FROM menu_items WHERE id = ?').get(id);
      if (!dish || !dish.in_stock) continue;
      const lineTotal = Math.round(dish.price * qty * 100) / 100;
      subtotal += lineTotal;
      verifiedItems.push({ ...dish, quantity: qty, lineTotal });
    }

    const totals = calculateTotals(subtotal, promoCode);
    return sendJson(res, 200, { items: verifiedItems, ...totals });
  }

  // ---- ORDERS ----
  if (method === 'POST' && pathname === '/api/orders') {
    const body = await readJsonBody(req);
    const { errors, data } = validateOrder(body);
    if (errors.length > 0) {
      return sendJson(res, 400, { error: errors[0], errors });
    }

    const user = getAuthenticatedUser(db, req);

    // Recalculate prices from SQLite — never trust client prices
    let subtotal = 0;
    const verifiedLines = [];
    for (const entry of data.items) {
      const dish = db
        .prepare('SELECT id, name, image_url, price, in_stock FROM menu_items WHERE id = ?')
        .get(entry.id);
      if (!dish || !dish.in_stock) {
        return sendJson(res, 400, { error: `One of the selected dishes is unavailable.` });
      }
      const lineTotal = Math.round(dish.price * entry.quantity * 100) / 100;
      subtotal += lineTotal;
      verifiedLines.push({
        menu_item_id: dish.id,
        item_name: dish.name,
        item_image: dish.image_url,
        unit_price: dish.price,
        quantity: entry.quantity,
        line_total: lineTotal
      });
    }

    const totals = calculateTotals(subtotal, data.promoCode);
    const orderCode = generateOrderCode();
    const estimatedDelivery = getEstimatedDeliveryText();

    db.exec('BEGIN TRANSACTION');
    try {
      const insertOrder = db
        .prepare(
          `INSERT INTO orders (
            order_code, user_id, customer_name, customer_phone, delivery_address, notes,
            payment_method, payment_status, payment_ref, status,
            subtotal, discount, delivery_fee, tax, total_amount, promo_code, estimated_delivery
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Confirmed', ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          orderCode,
          user ? user.id : null,
          data.customerName,
          data.customerPhone,
          data.deliveryAddress,
          data.notes,
          data.paymentMethod,
          data.paymentStatus,
          data.paymentRef,
          totals.subtotal,
          totals.discount,
          totals.deliveryFee,
          totals.tax,
          totals.totalAmount,
          totals.appliedPromo,
          estimatedDelivery
        );

      const orderId = Number(insertOrder.lastInsertRowid);
      const insertLine = db.prepare(
        `INSERT INTO order_items (order_id, menu_item_id, item_name, item_image, unit_price, quantity, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      for (const line of verifiedLines) {
        insertLine.run(
          orderId,
          line.menu_item_id,
          line.item_name,
          line.item_image,
          line.unit_price,
          line.quantity,
          line.line_total
        );
      }

      db.exec('COMMIT');
      const created = hydrateOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId));
      return sendJson(res, 201, { order: created, message: 'Order confirmed!' });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  if (method === 'GET' && pathname === '/api/orders/mine') {
    const user = getAuthenticatedUser(db, req);
    if (!user) {
      return sendJson(res, 401, { error: 'Please sign in to view your orders.' });
    }
    const orders = db
      .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC')
      .all(user.id)
      .map(hydrateOrder);
    return sendJson(res, 200, { orders });
  }

  if (method === 'GET' && pathname === '/api/orders/lookup') {
    const code = cleanText(urlObj.searchParams.get('code') || '', 40).toUpperCase();
    const codesParam = cleanText(urlObj.searchParams.get('codes') || '', 1000);
    if (codesParam) {
      const codes = codesParam
        .split(',')
        .map((c) => c.trim().toUpperCase())
        .filter(Boolean)
        .slice(0, 25);
      if (codes.length === 0) return sendJson(res, 200, { orders: [] });
      const placeholders = codes.map(() => '?').join(',');
      const orders = db
        .prepare(`SELECT * FROM orders WHERE order_code IN (${placeholders}) ORDER BY id DESC`)
        .all(...codes)
        .map(hydrateOrder);
      return sendJson(res, 200, { orders });
    }

    if (!code) return sendJson(res, 400, { error: 'Order code is required.' });
    const order = db.prepare('SELECT * FROM orders WHERE order_code = ?').get(code);
    if (!order) return sendJson(res, 404, { error: 'Order not found.' });
    return sendJson(res, 200, { order: hydrateOrder(order) });
  }

  // ---- BLOGS ----
  if (method === 'GET' && pathname === '/api/blogs') {
    const blogs = db
      .prepare(
        'SELECT id, slug, title, excerpt, category, tags, author, read_time, image_url, published_at FROM blogs ORDER BY published_at DESC, id DESC'
      )
      .all();
    return sendJson(res, 200, { blogs });
  }

  const blogMatch = pathname.match(/^\/api\/blogs\/([^/]+)$/);
  if (method === 'GET' && blogMatch) {
    const slug = decodeURIComponent(blogMatch[1]);
    const blog = db.prepare('SELECT * FROM blogs WHERE slug = ?').get(slug);
    if (!blog) return sendJson(res, 404, { error: 'Blog post not found.' });
    const more = db
      .prepare(
        'SELECT id, slug, title, excerpt, category, read_time, image_url, published_at FROM blogs WHERE id != ? ORDER BY published_at DESC LIMIT 2'
      )
      .all(blog.id);
    return sendJson(res, 200, { blog, more });
  }

  // ---- NEWSLETTER ----
  if (method === 'POST' && pathname === '/api/newsletter') {
    const body = await readJsonBody(req);
    const email = cleanText(body.email || '', 120).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return sendJson(res, 400, { error: 'Please enter a valid email address.' });
    }
    db.prepare('INSERT OR IGNORE INTO newsletter_subscribers (email) VALUES (?)').run(email);
    return sendJson(res, 201, { message: 'Subscribed! Fresh specials & tech posts heading your way.' });
  }

  // ---- ADMIN API (Protected) ----
  if (pathname.startsWith('/api/admin/')) {
    const user = getAuthenticatedUser(db, req);
    if (!user) return sendJson(res, 401, { error: 'Admin authentication required.' });
    if (user.role !== 'admin') return sendJson(res, 403, { error: 'Admin access denied.' });

    if (method === 'GET' && pathname === '/api/admin/stats') {
      const totalOrders = db.prepare('SELECT COUNT(*) AS cnt FROM orders').get().cnt;
      const revenue = db
        .prepare("SELECT COALESCE(SUM(total_amount), 0) AS total FROM orders WHERE status != 'Cancelled'")
        .get().total;
      const totalUsers = db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'user'").get().cnt;
      const totalDishes = db.prepare('SELECT COUNT(*) AS cnt FROM menu_items').get().cnt;
      const activeOrders = db
        .prepare("SELECT COUNT(*) AS cnt FROM orders WHERE status IN ('Confirmed','Preparing','Out for Delivery')")
        .get().cnt;
      const totalBlogs = db.prepare('SELECT COUNT(*) AS cnt FROM blogs').get().cnt;
      const topDishes = db
        .prepare(
          `SELECT item_name, SUM(quantity) AS qty, SUM(line_total) AS sales
           FROM order_items
           GROUP BY item_name
           ORDER BY qty DESC
           LIMIT 5`
        )
        .all();

      return sendJson(res, 200, {
        stats: {
          totalOrders,
          activeOrders,
          revenue: Math.round(revenue * 100) / 100,
          totalUsers,
          totalDishes,
          totalBlogs
        },
        topDishes
      });
    }

    if (method === 'GET' && pathname === '/api/admin/orders') {
      const status = urlObj.searchParams.get('status') || '';
      const rows = status && ALLOWED_ORDER_STATUSES.has(status)
        ? db.prepare('SELECT * FROM orders WHERE status = ? ORDER BY id DESC').all(status)
        : db.prepare('SELECT * FROM orders ORDER BY id DESC').all();
      return sendJson(res, 200, { orders: rows.map(hydrateOrder) });
    }

    const adminOrderStatusMatch = pathname.match(/^\/api\/admin\/orders\/(\d+)\/status$/);
    if (method === 'PATCH' && adminOrderStatusMatch) {
      const orderId = Number(adminOrderStatusMatch[1]);
      const body = await readJsonBody(req);
      const status = cleanText(body.status || '', 30);
      if (!ALLOWED_ORDER_STATUSES.has(status)) {
        return sendJson(res, 400, { error: 'Invalid order status.' });
      }
      const resUpdate = db
        .prepare("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?")
        .run(status, orderId);
      if (resUpdate.changes === 0) return sendJson(res, 404, { error: 'Order not found.' });
      const updated = hydrateOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId));
      return sendJson(res, 200, { order: updated, message: `Order updated to ${status}.` });
    }

    if (method === 'GET' && pathname === '/api/admin/users') {
      const users = db
        .prepare(
          `SELECT u.id, u.name, u.email, u.phone, u.address, u.role, u.created_at,
                  (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS order_count
           FROM users u
           ORDER BY u.id DESC`
        )
        .all();
      return sendJson(res, 200, { users });
    }

    if (method === 'GET' && pathname === '/api/admin/menu') {
      const items = db.prepare('SELECT * FROM menu_items ORDER BY id DESC').all();
      return sendJson(res, 200, { items });
    }

    if (method === 'POST' && pathname === '/api/admin/menu') {
      const body = await readJsonBody(req);
      const { errors, data } = validateMenuItem(body, false);
      if (errors.length > 0) return sendJson(res, 400, { error: errors[0], errors });

      let slug = data.slug || slugify(data.name);
      const exists = db.prepare('SELECT id FROM menu_items WHERE slug = ?').get(slug);
      if (exists) slug = `${slug}-${Date.now().toString().slice(-4)}`;

      const result = db
        .prepare(
          `INSERT INTO menu_items (
            slug, name, category, is_veg, description, long_description, price,
            image_url, rating, prep_time, spice_level, calories, is_special, is_popular, in_stock
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          slug,
          data.name,
          data.category,
          data.is_veg,
          data.description,
          data.long_description,
          data.price,
          data.image_url,
          data.rating,
          data.prep_time,
          data.spice_level,
          data.calories,
          data.is_special,
          data.is_popular,
          data.in_stock
        );
      const created = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(Number(result.lastInsertRowid));
      return sendJson(res, 201, { item: created, message: 'Dish added to menu.' });
    }

    const adminMenuMatch = pathname.match(/^\/api\/admin\/menu\/(\d+)$/);
    if (method === 'PUT' && adminMenuMatch) {
      const id = Number(adminMenuMatch[1]);
      const existing = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id);
      if (!existing) return sendJson(res, 404, { error: 'Dish not found.' });

      const body = await readJsonBody(req);
      const merged = { ...existing, ...body };
      const { errors, data } = validateMenuItem(merged, false);
      if (errors.length > 0) return sendJson(res, 400, { error: errors[0], errors });

      db.prepare(
        `UPDATE menu_items SET
          name = ?, category = ?, is_veg = ?, description = ?, long_description = ?,
          price = ?, image_url = ?, rating = ?, prep_time = ?, spice_level = ?,
          calories = ?, is_special = ?, is_popular = ?, in_stock = ?
         WHERE id = ?`
      ).run(
        data.name,
        data.category,
        data.is_veg,
        data.description,
        data.long_description,
        data.price,
        data.image_url,
        data.rating,
        data.prep_time,
        data.spice_level,
        data.calories,
        data.is_special,
        data.is_popular,
        data.in_stock,
        id
      );
      const updated = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id);
      return sendJson(res, 200, { item: updated, message: 'Dish updated.' });
    }

    if (method === 'DELETE' && adminMenuMatch) {
      const id = Number(adminMenuMatch[1]);
      const del = db.prepare('DELETE FROM menu_items WHERE id = ?').run(id);
      if (del.changes === 0) return sendJson(res, 404, { error: 'Dish not found.' });
      return sendJson(res, 200, { message: 'Dish deleted.' });
    }
  }

  return sendJson(res, 404, { error: 'API route not found.' });
}

const CLEAN_HTML_ROUTES = {
  '/': 'index.html',
  '/home': 'index.html',
  '/menu': 'menu.html',
  '/food': 'food.html',
  '/cart': 'cart.html',
  '/checkout': 'checkout.html',
  '/payment': 'payment.html',
  '/order-confirmation': 'order-confirmation.html',
  '/orders': 'orders.html',
  '/blogs': 'blogs.html',
  '/blog': 'blog.html',
  '/login': 'login.html',
  '/register': 'register.html',
  '/profile': 'profile.html',
  '/admin': 'admin.html'
};

const server = http.createServer(async (req, res) => {
  try {
    const host = req.headers.host || `localhost:${PORT}`;
    const urlObj = new URL(req.url || '/', `http://${host}`);
    const pathname = decodeURIComponent(urlObj.pathname);

    if (pathname.startsWith('/api/')) {
      return await handleApi(req, res, pathname, urlObj);
    }

    // Dynamic SEO files
    if (pathname === '/robots.txt') {
      setSecurityHeaders(res);
      res.writeHead(200, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, must-revalidate'
      });
      console.log('ROBOTS HANDLER HIT:', buildRobotsTxt(getBaseUrl(req)));
      res.end(buildRobotsTxt(getBaseUrl(req)));
      return;
    }

    if (pathname === '/sitemap.xml') {
      setSecurityHeaders(res);
      res.writeHead(200, {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, must-revalidate'
      });
      res.end(buildSitemapXml(db, getBaseUrl(req)));
      return;
    }

    // Clean dynamic routes
    if (CLEAN_HTML_ROUTES[pathname]) {
      return serveFile(res, path.join(PUBLIC_DIR, CLEAN_HTML_ROUTES[pathname]));
    }
    if (pathname.startsWith('/food/')) {
      return serveFile(res, path.join(PUBLIC_DIR, 'food.html'));
    }
    if (pathname.startsWith('/blog/')) {
      return serveFile(res, path.join(PUBLIC_DIR, 'blog.html'));
    }

    // Static asset resolution with strict path traversal guard
    const normalized = path.normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, '');
    const resolved = path.join(PUBLIC_DIR, normalized);
    if (!resolved.startsWith(PUBLIC_DIR)) {
      setSecurityHeaders(res);
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    return serveFile(res, resolved);
  } catch (err) {
    if (err.message === 'PAYLOAD_TOO_LARGE') {
      return sendJson(res, 413, { error: 'Request payload is too large.' });
    }
    if (err.message === 'INVALID_JSON') {
      return sendJson(res, 400, { error: 'Malformed JSON body.' });
    }
    console.error('[SERVER ERROR]', err);
    if (!res.headersSent) {
      return sendJson(res, 500, { error: 'Internal server error.' });
    }
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🍽️  SY Kitchen & Spice running at http://localhost:${PORT}`);
  console.log(`🗄️  SQLite database: ${dbPath}`);
  console.log(`🔐 Admin login: admin@gmail.com / Admin@123\n`);
});

function gracefulShutdown() {
  console.log('\nShutting down SY server gracefully...');
  server.close(() => {
    try {
      db.close();
    } catch {}
    process.exit(0);
  });
}

process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);
