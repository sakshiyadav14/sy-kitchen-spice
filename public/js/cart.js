/* SY — Kitchen & Spice | Cart Page */
(function () {
  document.addEventListener('DOMContentLoaded', () => {
    const itemsEl = document.getElementById('cart-items-list');
    const summaryEl = document.getElementById('cart-summary-panel');
    const emptyEl = document.getElementById('cart-empty-state');
    const contentEl = document.getElementById('cart-content-grid');

    async function render() {
      const cart = window.SY.getCart();
      if (!cart.length) {
        emptyEl?.classList.remove('hidden');
        contentEl?.classList.add('hidden');
        return;
      }
      emptyEl?.classList.add('hidden');
      contentEl?.classList.remove('hidden');

      const promoCode = window.SY.getPromo();
      let quote;
      try {
        quote = await window.SY.api('/api/cart/quote', {
          method: 'POST',
          body: { items: cart.map((i) => ({ id: i.id, quantity: i.quantity })), promoCode }
        });
      } catch {
        const subtotal = cart.reduce((s, i) => s + Number(i.price) * Number(i.quantity), 0);
        const deliveryFee = subtotal >= 499 ? 0 : 40;
        const tax = Math.round(subtotal * 0.05 * 100) / 100;
        quote = {
          items: cart.map((i) => ({ ...i, lineTotal: i.price * i.quantity })),
          subtotal,
          discount: 0,
          deliveryFee,
          tax,
          totalAmount: subtotal + deliveryFee + tax,
          appliedPromo: '',
          promoMessage: ''
        };
      }

      itemsEl.innerHTML = (quote.items || [])
        .map(
          (item) => `
        <div class="bg-white rounded-3xl border border-[#EAE2D6] p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4 shadow-sm transition hover:border-[#D99A26]/50">
          <a href="/food/${encodeURIComponent(item.slug || item.id)}" class="w-24 h-24 rounded-2xl overflow-hidden bg-[#F2E9DD] shrink-0">
            <img src="${window.SY.escapeHtml(item.image_url)}" alt="${window.SY.escapeHtml(item.name)}" class="w-full h-full object-cover" />
          </a>

          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-2 mb-1">
              <span class="diet-mark ${item.is_veg ? 'veg' : 'non-veg'}"></span>
              <a href="/food/${encodeURIComponent(item.slug || item.id)}" class="font-display text-lg font-bold text-[#1A1512] hover:text-[#C84B24] truncate">${window.SY.escapeHtml(item.name)}</a>
            </div>
            <p class="text-sm text-[#6E635A]">${window.SY.formatINR(item.price)} each</p>
          </div>

          <div class="flex items-center justify-between w-full sm:w-auto gap-4">
            <div class="inline-flex items-center bg-[#F4EEE4] border border-[#E5DBCE] rounded-full p-1">
              <button type="button" data-dec="${item.id}" class="w-8 h-8 rounded-full bg-white hover:bg-[#14110F] hover:text-white font-bold text-sm transition cursor-pointer" aria-label="Decrease quantity">−</button>
              <span class="w-8 text-center font-bold text-sm text-[#14110F]">${item.quantity}</span>
              <button type="button" data-inc="${item.id}" class="w-8 h-8 rounded-full bg-white hover:bg-[#14110F] hover:text-white font-bold text-sm transition cursor-pointer" aria-label="Increase quantity">+</button>
            </div>

            <div class="text-right min-w-[78px]">
              <span class="font-display text-lg font-bold text-[#14110F]">${window.SY.formatINR(item.lineTotal)}</span>
            </div>

            <button type="button" data-remove="${item.id}" class="p-2 rounded-full text-[#8C7E71] hover:text-red-600 hover:bg-red-50 transition cursor-pointer" title="Remove item" aria-label="Remove ${window.SY.escapeHtml(item.name)}">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
              </svg>
            </button>
          </div>
        </div>`
        )
        .join('');

      const freeRemaining = Math.max(0, 499 - (quote.subtotal - quote.discount));
      summaryEl.innerHTML = `
        <h2 class="font-display text-2xl font-bold text-[#14110F] mb-5">Order Summary</h2>

        <form id="promo-form" class="mb-5">
          <label for="promo-input" class="block text-xs font-semibold uppercase tracking-wider text-[#6E635A] mb-1.5">Promo Code</label>
          <div class="flex gap-2">
            <input id="promo-input" type="text" value="${window.SY.escapeHtml(promoCode)}" placeholder="Try SY10 or WELCOME50" class="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#FBF8F3] border border-[#E5DBCE] text-sm uppercase font-semibold" />
            <button type="submit" class="px-4 py-2.5 rounded-xl bg-[#14110F] hover:bg-[#C84B24] text-white text-sm font-bold transition cursor-pointer">Apply</button>
          </div>
          ${
            quote.promoMessage
              ? `<p class="text-xs mt-1.5 font-medium ${quote.appliedPromo ? 'text-emerald-700' : 'text-amber-700'}">${window.SY.escapeHtml(quote.promoMessage)}</p>`
              : `<p class="text-[11px] mt-1.5 text-[#8C7E71]">Codes: <strong>SY10</strong> (10% off ₹199+), <strong>WELCOME50</strong> (₹50 off ₹299+)</p>`
          }
        </form>

        ${
          freeRemaining > 0
            ? `<div class="mb-5 p-3 rounded-2xl bg-[#FDF6E8] border border-[#E8C577]/60 text-xs text-[#6B4E16] font-medium">Add <strong>${window.SY.formatINR(freeRemaining)}</strong> more for <strong>FREE delivery</strong>!</div>`
            : `<div class="mb-5 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold">🎉 You unlocked FREE delivery on this order!</div>`
        }

        <dl class="space-y-3 text-sm border-t border-[#F0E8DC] pt-4 mb-5">
          <div class="flex justify-between text-[#5C5148]">
            <dt>Subtotal</dt>
            <dd class="font-semibold text-[#1A1512]">${window.SY.formatINR(quote.subtotal)}</dd>
          </div>
          ${
            quote.discount > 0
              ? `<div class="flex justify-between text-emerald-700">
                  <dt>Discount (${window.SY.escapeHtml(quote.appliedPromo)})</dt>
                  <dd class="font-semibold">−${window.SY.formatINR(quote.discount)}</dd>
                </div>`
              : ''
          }
          <div class="flex justify-between text-[#5C5148]">
            <dt>Delivery Fee</dt>
            <dd class="font-semibold ${quote.deliveryFee === 0 ? 'text-emerald-700' : 'text-[#1A1512]'}">${quote.deliveryFee === 0 ? 'FREE' : window.SY.formatINR(quote.deliveryFee)}</dd>
          </div>
          <div class="flex justify-between text-[#5C5148]">
            <dt>GST (5%)</dt>
            <dd class="font-semibold text-[#1A1512]">${window.SY.formatINR(quote.tax)}</dd>
          </div>
          <div class="flex justify-between items-baseline pt-3 border-t border-[#EAE2D6]">
            <dt class="font-display text-lg font-bold text-[#14110F]">Total Amount</dt>
            <dd class="font-display text-2xl font-bold text-[#C84B24]">${window.SY.formatINR(quote.totalAmount)}</dd>
          </div>
        </dl>

        <a href="/checkout" class="block w-full text-center py-3.5 px-6 rounded-full bg-[#C84B24] hover:bg-[#A63A19] text-white font-bold shadow-lg shadow-[#C84B24]/25 transition">Proceed to Checkout →</a>
        <div class="flex items-center justify-between mt-4 text-xs">
          <a href="/menu" class="text-[#6E635A] hover:text-[#14110F] font-semibold">← Add more dishes</a>
          <button type="button" id="clear-cart-btn" class="text-red-600 hover:underline font-semibold cursor-pointer">Clear cart</button>
        </div>
      `;

      itemsEl.querySelectorAll('[data-dec]').forEach((b) =>
        b.addEventListener('click', () => {
          const id = Number(b.dataset.dec);
          const item = cart.find((i) => Number(i.id) === id);
          if (item) { window.SY.updateCartQty(id, item.quantity - 1); render(); }
        })
      );
      itemsEl.querySelectorAll('[data-inc]').forEach((b) =>
        b.addEventListener('click', () => {
          const id = Number(b.dataset.inc);
          const item = cart.find((i) => Number(i.id) === id);
          if (item) { window.SY.updateCartQty(id, item.quantity + 1); render(); }
        })
      );
      itemsEl.querySelectorAll('[data-remove]').forEach((b) =>
        b.addEventListener('click', () => {
          window.SY.removeFromCart(Number(b.dataset.remove));
          render();
        })
      );

      document.getElementById('promo-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const code = document.getElementById('promo-input').value.trim().toUpperCase();
        window.SY.setPromo(code);
        render();
      });

      document.getElementById('clear-cart-btn')?.addEventListener('click', () => {
        window.SY.clearCart();
        render();
      });
    }

    render();
  });
})();
