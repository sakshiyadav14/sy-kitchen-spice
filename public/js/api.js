/* SY — Kitchen & Spice | Shared API, Auth, Cart & Utility Layer */
(function () {
  const CART_KEY = 'sy_cart_v1';
  const DRAFT_KEY = 'sy_checkout_draft_v1';
  const PROMO_KEY = 'sy_promo_v1';
  const GUEST_ORDERS_KEY = 'sy_guest_orders_v1';

  const SY = {
    CART_KEY,
    DRAFT_KEY,
    PROMO_KEY,
    GUEST_ORDERS_KEY,
    user: null,
    userLoaded: false,

    escapeHtml(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },

    formatINR(amount) {
      const n = Number(amount) || 0;
      return `₹${n.toFixed(n % 1 === 0 ? 0 : 2)}`;
    },

    formatDate(dateStr) {
      if (!dateStr) return '';
      const d = new Date(dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T') + 'Z');
      if (Number.isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    },

    async api(path, options = {}) {
      const headers = { ...(options.headers || {}) };
      if (options.body && typeof options.body !== 'string') {
        headers['Content-Type'] = 'application/json';
      }
      const res = await fetch(path, {
        credentials: 'same-origin',
        ...options,
        headers,
        body:
          options.body && typeof options.body !== 'string'
            ? JSON.stringify(options.body)
            : options.body
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = new Error(data.error || `Request failed (${res.status})`);
        err.status = res.status;
        err.data = data;
        throw err;
      }
      return data;
    },

    async fetchCurrentUser() {
      try {
        const { user } = await this.api('/api/auth/me');
        this.user = user || null;
      } catch {
        this.user = null;
      }
      this.userLoaded = true;
      window.dispatchEvent(new CustomEvent('sy:auth-change', { detail: this.user }));
      return this.user;
    },

    async logout() {
      try {
        await this.api('/api/auth/logout', { method: 'POST' });
      } catch {}
      this.user = null;
      window.dispatchEvent(new CustomEvent('sy:auth-change', { detail: null }));
      this.toast('Signed out successfully', 'info');
      setTimeout(() => {
        window.location.href = '/';
      }, 350);
    },

    // ---- CART ----
    getCart() {
      try {
        const raw = localStorage.getItem(CART_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    },

    saveCart(items) {
      localStorage.setItem(CART_KEY, JSON.stringify(items));
      this.updateCartBadges(true);
      window.dispatchEvent(new CustomEvent('sy:cart-change', { detail: items }));
    },

    getCartCount() {
      return this.getCart().reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
    },

    addToCart(dish, qty = 1) {
      const cart = this.getCart();
      const id = Number(dish.id);
      const quantity = Math.max(1, Math.min(30, Number(qty) || 1));
      const existing = cart.find((i) => Number(i.id) === id);
      if (existing) {
        existing.quantity = Math.min(30, existing.quantity + quantity);
        existing.price = Number(dish.price);
        existing.name = dish.name;
        existing.image_url = dish.image_url;
        existing.is_veg = dish.is_veg;
        existing.slug = dish.slug;
      } else {
        cart.push({
          id,
          slug: dish.slug,
          name: dish.name,
          price: Number(dish.price),
          image_url: dish.image_url,
          is_veg: dish.is_veg,
          category: dish.category,
          quantity
        });
      }
      this.saveCart(cart);
      this.toast(`${dish.name} added to cart`, 'success', {
        actionLabel: 'View Cart',
        actionHref: '/cart'
      });
    },

    updateCartQty(id, qty) {
      const cart = this.getCart();
      const targetId = Number(id);
      if (qty <= 0) {
        this.saveCart(cart.filter((i) => Number(i.id) !== targetId));
        return;
      }
      const next = cart.map((i) =>
        Number(i.id) === targetId ? { ...i, quantity: Math.min(30, Number(qty)) } : i
      );
      this.saveCart(next);
    },

    removeFromCart(id) {
      const targetId = Number(id);
      const cart = this.getCart();
      const removed = cart.find((i) => Number(i.id) === targetId);
      this.saveCart(cart.filter((i) => Number(i.id) !== targetId));
      if (removed) {
        this.toast(`Removed ${removed.name}`, 'info');
      }
    },

    clearCart() {
      localStorage.removeItem(PROMO_KEY);
      this.saveCart([]);
    },

    getPromo() {
      return (localStorage.getItem(PROMO_KEY) || '').toUpperCase();
    },

    setPromo(code) {
      if (code) localStorage.setItem(PROMO_KEY, String(code).toUpperCase().trim());
      else localStorage.removeItem(PROMO_KEY);
    },

    getCheckoutDraft() {
      try {
        return JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
      } catch {
        return null;
      }
    },

    saveCheckoutDraft(draft) {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    },

    clearCheckoutDraft() {
      localStorage.removeItem(DRAFT_KEY);
    },

    rememberGuestOrder(orderCode) {
      try {
        const list = JSON.parse(localStorage.getItem(GUEST_ORDERS_KEY) || '[]');
        const next = [orderCode, ...list.filter((c) => c !== orderCode)].slice(0, 20);
        localStorage.setItem(GUEST_ORDERS_KEY, JSON.stringify(next));
      } catch {}
    },

    getGuestOrders() {
      try {
        const list = JSON.parse(localStorage.getItem(GUEST_ORDERS_KEY) || '[]');
        return Array.isArray(list) ? list : [];
      } catch {
        return [];
      }
    },

    updateCartBadges(animate = false) {
      const count = this.getCartCount();
      document.querySelectorAll('[data-cart-badge]').forEach((el) => {
        el.textContent = count;
        el.classList.toggle('hidden', count === 0);
        if (animate && count > 0) {
          el.classList.remove('cart-bounce');
          void el.offsetWidth;
          el.classList.add('cart-bounce');
        }
      });
    },

    // Phone input strictly digits & max 10 digits
    bindPhoneInput(inputEl) {
      if (!inputEl) return;
      inputEl.addEventListener('input', () => {
        const digits = inputEl.value.replace(/\D/g, '').slice(0, 10);
        if (inputEl.value !== digits) inputEl.value = digits;
      });
    },

    // ---- TOAST ----
    toast(message, type = 'success', opts = {}) {
      let container = document.getElementById('sy-toast-container');
      if (!container) {
        container = document.createElement('div');
        container.id = 'sy-toast-container';
        container.setAttribute('role', 'status');
        container.setAttribute('aria-live', 'polite');
        document.body.appendChild(container);
      }

      const palette =
        type === 'error'
          ? 'bg-[#2a1210] border-red-500/40 text-red-100'
          : type === 'info'
          ? 'bg-[#1a1613] border-amber-400/30 text-amber-50'
          : 'bg-[#161e18] border-emerald-500/40 text-emerald-50';

      const dot =
        type === 'error'
          ? 'bg-red-400'
          : type === 'info'
          ? 'bg-amber-400'
          : 'bg-emerald-400';

      const el = document.createElement('div');
      el.className = `sy-toast flex items-center gap-3 px-4 py-3 rounded-2xl border shadow-2xl backdrop-blur-md text-sm font-medium ${palette}`;
      el.innerHTML = `
        <span class="w-2.5 h-2.5 rounded-full shrink-0 ${dot}"></span>
        <span class="flex-1">${this.escapeHtml(message)}</span>
        ${
          opts.actionHref
            ? `<a href="${opts.actionHref}" class="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold transition whitespace-nowrap">${this.escapeHtml(
                opts.actionLabel || 'Open'
              )}</a>`
            : ''
        }
      `;
      container.appendChild(el);
      setTimeout(() => {
        el.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
        el.style.opacity = '0';
        el.style.transform = 'translateY(8px)';
        setTimeout(() => el.remove(), 260);
      }, 3200);
    },

    // ---- SCROLL REVEAL ----
    initReveal() {
      const els = document.querySelectorAll('.reveal:not(.in-view)');
      if (!els.length) return;
      if (!('IntersectionObserver' in window)) {
        els.forEach((e) => e.classList.add('in-view'));
        return;
      }
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('in-view');
              io.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.1, rootMargin: '0px 0px -30px 0px' }
      );
      els.forEach((e) => io.observe(e));
    },

    getSlugOrId(prefix) {
      const params = new URLSearchParams(window.location.search);
      if (params.get('slug')) return params.get('slug');
      if (params.get('id')) return params.get('id');
      const parts = window.location.pathname.split('/').filter(Boolean);
      const idx = parts.indexOf(prefix);
      if (idx !== -1 && parts[idx + 1]) return decodeURIComponent(parts[idx + 1]);
      return null;
    }
  };

  window.SY = SY;
})();
