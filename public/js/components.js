/* SY — Kitchen & Spice | Shared Layout Components (Header, Footer, Mobile Nav, Dish Card) */
(function () {
  const navLinks = [
    { href: '/', label: 'Home', key: 'home' },
    { href: '/menu', label: 'Menu', key: 'menu' },
    { href: '/orders', label: 'My Orders', key: 'orders' },
    { href: '/blogs', label: 'Blogs', key: 'blogs' }
  ];

  function activeKey() {
    const p = window.location.pathname.toLowerCase();
    if (p === '/' || p === '/index.html' || p === '/home') return 'home';
    if (p.startsWith('/menu') || p.startsWith('/food')) return 'menu';
    if (p.startsWith('/order') || p.startsWith('/orders')) return 'orders';
    if (p.startsWith('/blog')) return 'blogs';
    if (p.startsWith('/cart')) return 'cart';
    if (p.startsWith('/admin')) return 'admin';
    return '';
  }

  function renderHeader() {
    const mount = document.getElementById('sy-header-mount');
    if (!mount) return;
    const current = activeKey();
    const isHeroPage = mount.dataset.transparent === 'true';

    mount.innerHTML = `
      <header id="sy-site-header" class="sy-header fixed top-0 inset-x-0 z-50 border-b ${
        isHeroPage
          ? 'bg-transparent border-transparent'
          : 'bg-[#14110F]/95 backdrop-blur-md border-[#D99A26]/20 shadow-lg'
      }">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 py-3 flex items-center justify-between gap-4">
          <a href="/" class="flex items-center gap-2.5 group shrink-0" aria-label="SY Kitchen & Spice Home">
            <img src="/logo.svg" alt="SY Kitchen & Spice Logo" width="168" height="48" class="h-10 sm:h-11 w-auto transition-transform duration-300 group-hover:scale-[1.03]" />
          </a>

          <nav class="hidden md:flex items-center gap-1 bg-white/5 border border-white/10 rounded-full px-1.5 py-1" aria-label="Primary Navigation">
            ${navLinks
              .map(
                (l) => `
              <a href="${l.href}" class="px-4 py-1.5 rounded-full text-sm font-medium transition ${
                  current === l.key
                    ? 'bg-[#C84B24] text-white shadow-sm'
                    : 'text-[#EAE2D6] hover:text-white hover:bg-white/10'
                }">${l.label}</a>`
              )
              .join('')}
          </nav>

          <div class="flex items-center gap-2.5">
            <a href="/cart" class="relative inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-[#FAF6F0] border border-white/15 text-sm font-semibold transition" aria-label="Shopping Cart">
              <svg class="w-4.5 h-4.5 w-[18px] h-[18px]" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2 9m12-9l2 9M9 21h.01M17 21h.01"/>
              </svg>
              <span class="hidden sm:inline">Cart</span>
              <span data-cart-badge class="hidden min-w-[20px] h-5 px-1.5 rounded-full bg-[#E87A35] text-white text-[11px] font-bold inline-flex items-center justify-center shadow">0</span>
            </a>

            <div id="sy-auth-slot" class="hidden sm:flex items-center gap-2">
              <a href="/login" class="px-4 py-2 rounded-full text-sm font-semibold text-[#FAF6F0] border border-white/20 hover:bg-white/10 transition">Sign In</a>
            </div>

            <button id="sy-mobile-menu-btn" type="button" class="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/10 text-[#FAF6F0] border border-white/15 hover:bg-white/20 transition" aria-label="Toggle Menu" aria-expanded="false">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16"/>
              </svg>
            </button>
          </div>
        </div>

        <!-- Mobile Slide Drawer -->
        <div id="sy-mobile-drawer" class="hidden md:hidden bg-[#14110F]/98 backdrop-blur-xl border-t border-white/10 px-4 py-4 space-y-1.5">
          ${navLinks
            .map(
              (l) => `
            <a href="${l.href}" class="block px-4 py-2.5 rounded-xl text-sm font-medium ${
                current === l.key ? 'bg-[#C84B24] text-white' : 'text-[#EAE2D6] hover:bg-white/10'
              }">${l.label}</a>`
            )
            .join('')}
          <div id="sy-mobile-auth-slot" class="pt-3 mt-2 border-t border-white/10 flex flex-col gap-2">
            <a href="/login" class="block text-center px-4 py-2.5 rounded-xl bg-white/10 text-white text-sm font-semibold">Sign In</a>
            <a href="/register" class="block text-center px-4 py-2.5 rounded-xl bg-[#D99A26] text-[#14110F] text-sm font-bold">Create Account</a>
          </div>
        </div>
      </header>
    `;

    const header = document.getElementById('sy-site-header');
    if (isHeroPage) {
      const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 36);
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
    }

    const menuBtn = document.getElementById('sy-mobile-menu-btn');
    const drawer = document.getElementById('sy-mobile-drawer');
    if (menuBtn && drawer) {
      menuBtn.addEventListener('click', () => {
        const isOpen = !drawer.classList.contains('hidden');
        drawer.classList.toggle('hidden', isOpen);
        menuBtn.setAttribute('aria-expanded', String(!isOpen));
      });
    }

    updateAuthSlots(window.SY.user);
    window.SY.updateCartBadges(false);
  }

  function updateAuthSlots(user) {
    const slot = document.getElementById('sy-auth-slot');
    const mobileSlot = document.getElementById('sy-mobile-auth-slot');
    if (!slot) return;

    if (user) {
      const firstName = window.SY.escapeHtml((user.name || 'Guest').split(' ')[0]);
      slot.innerHTML = `
        <div class="relative group">
          <button type="button" class="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#D99A26]/18 hover:bg-[#D99A26]/28 border border-[#D99A26]/40 text-[#F8D89C] text-sm font-semibold transition">
            <span class="w-6 h-6 rounded-full bg-[#C84B24] text-white text-xs font-bold inline-flex items-center justify-center">${firstName[0] || 'U'}</span>
            <span>${firstName}</span>
          </button>
          <div class="invisible opacity-0 group-hover:visible group-hover:opacity-100 focus-within:visible focus-within:opacity-100 transition-all duration-200 absolute right-0 mt-2 w-48 rounded-2xl bg-[#1A1512] border border-white/15 shadow-2xl p-1.5 z-50">
            <a href="/profile" class="block px-3.5 py-2 rounded-xl text-sm text-[#EAE2D6] hover:bg-white/10">My Profile</a>
            <a href="/orders" class="block px-3.5 py-2 rounded-xl text-sm text-[#EAE2D6] hover:bg-white/10">My Orders</a>
            ${
              user.role === 'admin'
                ? `<a href="/admin" class="block px-3.5 py-2 rounded-xl text-sm text-[#F8D89C] hover:bg-[#D99A26]/20 font-semibold">Admin Dashboard</a>`
                : ''
            }
            <hr class="my-1 border-white/10"/>
            <button type="button" data-sy-logout class="w-full text-left px-3.5 py-2 rounded-xl text-sm text-red-300 hover:bg-red-500/15">Sign Out</button>
          </div>
        </div>
      `;
      if (mobileSlot) {
        mobileSlot.innerHTML = `
          <a href="/profile" class="block px-4 py-2 rounded-xl text-sm text-[#EAE2D6] hover:bg-white/10">Profile (${firstName})</a>
          ${
            user.role === 'admin'
              ? `<a href="/admin" class="block px-4 py-2 rounded-xl text-sm text-[#F8D89C] bg-[#D99A26]/15 font-semibold">Admin Dashboard</a>`
              : ''
          }
          <button type="button" data-sy-logout class="w-full text-left px-4 py-2 rounded-xl text-sm text-red-300 hover:bg-red-500/15">Sign Out</button>
        `;
      }
      document.querySelectorAll('[data-sy-logout]').forEach((btn) =>
        btn.addEventListener('click', () => window.SY.logout())
      );
    } else {
      slot.innerHTML = `
        <a href="/login" class="px-4 py-2 rounded-full text-sm font-semibold text-[#FAF6F0] border border-white/20 hover:bg-white/10 transition">Sign In</a>
      `;
      if (mobileSlot) {
        mobileSlot.innerHTML = `
          <a href="/login" class="block text-center px-4 py-2.5 rounded-xl bg-white/10 text-white text-sm font-semibold">Sign In</a>
          <a href="/register" class="block text-center px-4 py-2.5 rounded-xl bg-[#D99A26] text-[#14110F] text-sm font-bold">Create Account</a>
        `;
      }
    }
  }

  function renderFooter() {
    const mount = document.getElementById('sy-footer-mount');
    if (!mount) return;
    mount.innerHTML = `
      <footer class="bg-[#14110F] text-[#D8CEC2] border-t border-[#D99A26]/20 mt-20">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
            <div class="space-y-4">
              <a href="/" class="inline-block">
                <img src="/logo.svg" alt="SY Kitchen & Spice" width="180" height="52" class="h-12 w-auto" />
              </a>
              <p class="text-sm text-[#A99D90] leading-relaxed">
                Crafted North Indian classics, sizzling tandoori starters, fluffy butter naans, and royal saffron biryani—freshly prepared and delivered warm to your door.
              </p>
              <div class="flex items-center gap-2 text-xs text-[#E8B85C] font-medium">
                <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                Open Daily · 11:00 AM – 11:30 PM
              </div>
            </div>

            <div>
              <h3 class="font-display text-white text-lg font-semibold mb-4">Quick Explore</h3>
              <ul class="space-y-2.5 text-sm">
                <li><a href="/menu" class="hover:text-[#F8D27A] transition">Full Menu</a></li>
                <li><a href="/menu?category=veg" class="hover:text-[#F8D27A] transition">Veg Specials (Malai Paneer, PBM)</a></li>
                <li><a href="/menu?category=non-veg" class="hover:text-[#F8D27A] transition">Non-Veg &amp; Biryani</a></li>
                <li><a href="/menu?category=roti" class="hover:text-[#F8D27A] transition">Tandoori Roti &amp; Naan</a></li>
                <li><a href="/menu?category=starters" class="hover:text-[#F8D27A] transition">Starters &amp; Kebabs</a></li>
              </ul>
            </div>

            <div>
              <h3 class="font-display text-white text-lg font-semibold mb-4">Account &amp; Tech</h3>
              <ul class="space-y-2.5 text-sm">
                <li><a href="/orders" class="hover:text-[#F8D27A] transition">My Orders &amp; Reorder</a></li>
                <li><a href="/cart" class="hover:text-[#F8D27A] transition">Shopping Cart</a></li>
                <li><a href="/blogs" class="hover:text-[#F8D27A] transition">Technical Blogs</a></li>
                <li><a href="/sitemap.xml" class="hover:text-[#F8D27A] transition">XML Sitemap</a></li>
                <li><a href="/admin" class="hover:text-[#F8D27A] transition">Admin Portal</a></li>
              </ul>
            </div>

            <div>
              <h3 class="font-display text-white text-lg font-semibold mb-4">Get Offers &amp; Articles</h3>
              <p class="text-sm text-[#A99D90] mb-3">Subscribe for chef specials, promo codes (try <span class="text-[#F8D27A] font-semibold">SY10</span>), and new tech posts.</p>
              <form id="sy-newsletter-form" class="flex flex-col sm:flex-row gap-2">
                <input type="email" required placeholder="you@email.com" aria-label="Email address" class="flex-1 min-w-0 px-4 py-2.5 rounded-full bg-white/8 border border-white/15 text-sm text-white placeholder-[#9C9083]" />
                <button type="submit" class="px-5 py-2.5 rounded-full bg-[#C84B24] hover:bg-[#E87A35] text-white text-sm font-semibold transition shrink-0">Join</button>
              </form>
              <p class="text-xs text-[#8D8174] mt-4">📍 MG Road, Pune · 📞 +91 98765 43210</p>
            </div>
          </div>

          <div class="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#9C9083]">
            <p>© ${new Date().getFullYear()} SY Kitchen &amp; Spice. All rights reserved.</p>
            <p>Built with HTML, Tailwind CSS, JS, Node.js &amp; SQLite · Render Ready</p>
          </div>
        </div>
      </footer>
    `;

    const nlForm = document.getElementById('sy-newsletter-form');
    if (nlForm) {
      nlForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = nlForm.querySelector('input[type="email"]');
        try {
          const res = await window.SY.api('/api/newsletter', {
            method: 'POST',
            body: { email: input.value.trim() }
          });
          input.value = '';
          window.SY.toast(res.message || 'Subscribed!', 'success');
        } catch (err) {
          window.SY.toast(err.message, 'error');
        }
      });
    }
  }

  function renderMobileNav() {
    if (document.getElementById('sy-mobile-nav')) return;
    document.body.classList.add('has-mobile-nav');
    const current = activeKey();
    const items = [
      { href: '/', key: 'home', label: 'Home', icon: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5z"/>' },
      { href: '/menu', key: 'menu', label: 'Menu', icon: '<path d="M4 6h16M4 12h16M4 18h10"/>' },
      { href: '/cart', key: 'cart', label: 'Cart', badge: true, icon: '<path d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2 9m12-9l2 9"/>' },
      { href: '/orders', key: 'orders', label: 'Orders', icon: '<path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2"/>' },
      { href: '/blogs', key: 'blogs', label: 'Blogs', icon: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>' }
    ];
    const nav = document.createElement('nav');
    nav.id = 'sy-mobile-nav';
    nav.setAttribute('aria-label', 'Mobile Bottom Navigation');
    nav.className = 'md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#14110F]/96 backdrop-blur-lg border-t border-white/10 flex items-center justify-around px-1 py-2';
    nav.innerHTML = items
      .map(
        (it) => `
      <a href="${it.href}" class="relative flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-medium transition ${
          current === it.key ? 'text-[#F8D27A]' : 'text-[#A99D90]'
        }">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">${it.icon}</svg>
        <span>${it.label}</span>
        ${
          it.badge
            ? `<span data-cart-badge class="hidden absolute top-0 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#E87A35] text-white text-[10px] font-bold flex items-center justify-center">0</span>`
            : ''
        }
      </a>`
      )
      .join('');
    document.body.appendChild(nav);
    window.SY.updateCartBadges(false);
  }

  function renderDishCard(dish, idx = 0) {
    const safeName = window.SY.escapeHtml(dish.name);
    const safeDesc = window.SY.escapeHtml(dish.description);
    const safeImg = window.SY.escapeHtml(dish.image_url);
    const href = `/food/${encodeURIComponent(dish.slug)}`;
    const delay = Math.min(idx * 60, 280);
    const catLabel =
      dish.category === 'non-veg'
        ? 'Non-Veg'
        : dish.category === 'roti'
        ? 'Roti & Bread'
        : dish.category === 'starters'
        ? 'Starter'
        : 'Veg';

    return `
      <article class="dish-card reveal bg-white rounded-3xl border border-[#EAE2D6] overflow-hidden flex flex-col h-full shadow-sm" style="transition-delay:${delay}ms">
        <a href="${href}" class="relative block aspect-[4/3] overflow-hidden bg-[#F2E9DD] group">
          <img src="${safeImg}" alt="${safeName} — SY Kitchen &amp; Spice" loading="lazy" decoding="async" class="w-full h-full object-cover" />
          <div class="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-60"></div>
          <div class="absolute top-3 left-3 flex items-center gap-1.5">
            <span class="diet-mark ${dish.is_veg ? 'veg' : 'non-veg'}" title="${dish.is_veg ? 'Vegetarian' : 'Non-Vegetarian'}"></span>
            ${dish.is_special ? `<span class="px-2.5 py-0.5 rounded-full bg-[#D99A26] text-[#14110F] text-[10px] font-bold uppercase tracking-wider shadow">Today's Special</span>` : ''}
          </div>
          <div class="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-[#14110F]/80 backdrop-blur-sm text-[#F8D27A] text-xs font-bold flex items-center gap-1">
            <span>★</span> ${Number(dish.rating).toFixed(1)}
          </div>
          <span class="absolute bottom-3 left-3 text-[11px] font-semibold uppercase tracking-wider text-white/95 bg-black/45 backdrop-blur-sm px-2.5 py-0.5 rounded-full">${catLabel}</span>
        </a>

        <div class="p-5 flex-1 flex flex-col">
          <div class="flex items-start justify-between gap-2 mb-1.5">
            <a href="${href}" class="font-display text-lg font-bold text-[#1A1512] hover:text-[#C84B24] transition leading-snug line-clamp-1">${safeName}</a>
          </div>
          <p class="text-sm text-[#6E635A] leading-relaxed line-clamp-2 mb-4 flex-1">${safeDesc}</p>

          <div class="flex items-center justify-between gap-3 pt-3 border-t border-[#F0E8DC]">
            <div>
              <span class="block text-xs text-[#8C7E71]">${window.SY.escapeHtml(dish.prep_time)}</span>
              <span class="font-display text-xl font-bold text-[#14110F]">${window.SY.formatINR(dish.price)}</span>
            </div>
            <div class="flex items-center gap-2">
              <a href="${href}" class="px-3 py-2 rounded-full border border-[#E5DBCE] text-xs font-semibold text-[#5C5148] hover:border-[#C84B24] hover:text-[#C84B24] transition">View</a>
              <button type="button" data-add-cart='${window.SY.escapeHtml(JSON.stringify({
                id: dish.id,
                slug: dish.slug,
                name: dish.name,
                price: dish.price,
                image_url: dish.image_url,
                is_veg: dish.is_veg,
                category: dish.category
              }))}' class="px-4 py-2 rounded-full bg-[#C84B24] hover:bg-[#A63A19] active:scale-95 text-white text-xs font-bold shadow-sm transition cursor-pointer">
                + Add
              </button>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  function bindAddToCartDelegation() {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-add-cart]');
      if (!btn) return;
      try {
        const dish = JSON.parse(btn.getAttribute('data-add-cart'));
        window.SY.addToCart(dish, 1);
        const orig = btn.textContent;
        btn.textContent = 'Added ✓';
        btn.classList.add('bg-[#1B7F46]');
        btn.classList.remove('bg-[#C84B24]');
        setTimeout(() => {
          btn.textContent = orig;
          btn.classList.remove('bg-[#1B7F46]');
          btn.classList.add('bg-[#C84B24]');
        }, 900);
      } catch {}
    });
  }

  window.SYUI = {
    renderHeader,
    renderFooter,
    renderMobileNav,
    renderDishCard
  };

  window.addEventListener('sy:auth-change', (e) => updateAuthSlots(e.detail));

  document.addEventListener('DOMContentLoaded', () => {
    renderHeader();
    renderFooter();
    renderMobileNav();
    bindAddToCartDelegation();
    window.SY.fetchCurrentUser();
    window.SY.initReveal();
  });
})();
