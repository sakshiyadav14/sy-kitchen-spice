# SY Kitchen & Spice — Food & Beverage E-Commerce Platform

A full-stack, mobile-friendly, **Render-deployable** food & beverage e-commerce platform built with **HTML, Tailwind CSS, JavaScript, Node.js, and SQLite** (zero external npm build dependencies using Node's built-in `node:sqlite`).

## Features Included

- **Brand & Visuals**: Custom `SY` SVG logo (`public/logo.svg` & `public/favicon.svg`), appetizing editorial hero banner, bespoke dish imagery, smooth scroll reveals, cart bounce micro-interactions, and responsive mobile bottom navigation.
- **Home Page (`/`)**: Hero food banner, Explore Menu CTA, Today's Special, Popular Dishes, Category cards, About Restaurant section, Promo banner (`SY10`, `WELCOME50`, `FEAST100`), and Featured Technical Blogs.
- **Menu (`/menu`)**:
  - **Veg**: Malai Paneer, PBM (Paneer Butter Masala), Kadai Paneer, Palak Paneer, Mix Veg, Aloo Gobi, Sev Bhaji
  - **Non-Veg**: Chicken Masala, Butter Chicken, Chicken Handi, Chicken Biryani
  - **Roti**: Chapati, Tandoori Roti, Plain Naan, Butter Naan
  - **Starters**: Paneer Tikka, Crispy Veg Manchurian, Hara Bhara Kabab, Chicken Tikka, Tandoori Malai Chaap, Chicken Lollipop
  - Live search, category tabs, diet filters, quick Add-to-Cart.
- **Food Details (`/food/:slug`)**: Large photo, full description, prep time, spice level, calories, price, quantity selector, Add to Cart, related dishes, dynamic `MenuItem` JSON-LD schema.
- **Cart (`/cart`)**: Quantity +/- controls, remove items, server-verified promo codes, free-delivery threshold meter (free above ₹499), GST (5%), live total.
- **Checkout (`/checkout`)**: Customer name, strictly validated 10-digit phone number, delivery address, optional kitchen notes, order summary.
- **Payment (`/payment`)**: Demo gateway supporting **UPI** (handle validation + vector QR preview), **COD** (Cash on Delivery), and **Card** (auto-formatted inputs; only masked last 4 digits stored — never raw card numbers or CVVs).
- **Order Confirmation (`/order-confirmation`)**: Order ID, ordered items, total bill, delivery address, estimated delivery time, animated status tracker, print receipt button.
- **My Orders (`/orders`)**: Previous orders, live status tracker, lookup by Order ID, and **One-Click Reorder** back to cart.
- **Technical Blogs (`/blogs` & `/blog/:slug`)**: 3 original technical articles with cover illustrations (`Node.js + SQLite`, `Technical SEO & Core Web Vitals`, `Mobile Checkout & Payment UX`) and `BlogPosting` JSON-LD schema.
- **Auth & Roles**:
  - **User**: Register with Name, Email, Contact No. (max 10 digits), Address, Password (hashed with **SHA-1** per specification).
  - **Admin**: Pre-seeded account — Email: `admin@gmail.com` / Default Password: `Admin@123`.
- **Admin Dashboard (`/admin`)**: KPI stats (revenue, orders, active queue, customers, dishes), live order status management, add/toggle/delete menu items, view customers.
- **SEO**: Meta title, description, keywords, Open Graph & Twitter tags, canonical URLs, `Restaurant`/`MenuItem`/`BlogPosting` JSON-LD schemas, dynamic `/robots.txt` and `/sitemap.xml`.

## Run Locally

Requires **Node.js >= 22.13.0** (tested on v24.21.0).

```bash
npm start
```

Open **http://localhost:3000** in your browser.
The SQLite database auto-creates and auto-seeds at `data/sy_restaurant.db` on first startup.

## Deploy on Render

1. Push this repository to GitHub/GitLab.
2. In Render, click **New + → Blueprint** and connect the repository (Render automatically reads `render.yaml`).
3. Verify:
   - `NODE_VERSION`: `22.16.0`
   - `startCommand`: `npm start`
   - `healthCheckPath`: `/api/health`
   - `SITE_URL`: Update to your live Render URL so `sitemap.xml` and `robots.txt` emit canonical links.
4. *(Recommended for persistent data on paid plans)* Uncomment the `disk:` block in `render.yaml` so `/var/data/sy_restaurant.db` persists across redeploys. On the free tier, the server gracefully falls back to `data/sy_restaurant.db`.

## Post-Launch SEO Checklist (Google & Bing)

No website can legitimately *guarantee* page-1 ranking within 30 days, but to accelerate discovery:
1. Set `SITE_URL` to your custom domain or Render URL.
2. Verify your site in **Google Search Console** and **Bing Webmaster Tools**.
3. Submit `<YOUR_SITE_URL>/sitemap.xml` to both consoles.
4. Publish fresh technical/culinary blogs weekly and build local Google Business Profile citations.

## Security Note

User and admin passwords are stored using **SHA-1** as explicitly requested by the project specification. For production environments handling sensitive user data, migrate `server/auth.js` from SHA-1 to a salted adaptive password hash such as Node's built-in `crypto.scrypt` or Argon2id.
