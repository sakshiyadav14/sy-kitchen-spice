/* SY — Kitchen & Spice | My Orders & Reorder Page */
(function () {
  const STEPS = ['Confirmed', 'Preparing', 'Out for Delivery', 'Delivered'];

  const STATUS_BADGE = {
    Confirmed: 'bg-blue-50 text-blue-700 border-blue-200',
    Preparing: 'bg-amber-50 text-amber-800 border-amber-200',
    'Out for Delivery': 'bg-purple-50 text-purple-700 border-purple-200',
    Delivered: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Cancelled: 'bg-red-50 text-red-700 border-red-200'
  };

  document.addEventListener('DOMContentLoaded', async () => {
    const listEl = document.getElementById('orders-list');
    const lookupForm = document.getElementById('order-lookup-form');
    const authHint = document.getElementById('orders-auth-hint');

    let currentOrders = [];

    function renderOrders(orders) {
      currentOrders = orders || [];
      if (!currentOrders.length) {
        listEl.innerHTML = `
          <div class="text-center py-16 bg-white rounded-3xl border border-[#EAE2D6]">
            <div class="w-16 h-16 mx-auto mb-4 rounded-full bg-[#F4EEE4] flex items-center justify-center text-2xl">🍲</div>
            <h2 class="font-display text-2xl font-bold text-[#14110F] mb-2">No orders yet</h2>
            <p class="text-sm text-[#6E635A] mb-6">Your previous orders, live status, and one-click reorder buttons will appear here.</p>
            <a href="/menu" class="inline-block px-6 py-3 rounded-full bg-[#C84B24] hover:bg-[#A63A19] text-white font-bold text-sm transition">Explore Menu</a>
          </div>`;
        return;
      }

      listEl.innerHTML = currentOrders
        .map((order) => {
          const badge = STATUS_BADGE[order.status] || 'bg-stone-100 text-stone-700 border-stone-200';
          const stepIdx = Math.max(0, STEPS.indexOf(order.status));
          const pct = order.status === 'Cancelled' ? 0 : ((stepIdx + 1) / STEPS.length) * 100;

          return `
          <article class="bg-white rounded-3xl border border-[#EAE2D6] p-5 sm:p-7 shadow-sm hover:border-[#D99A26]/50 transition">
            <div class="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#F0E8DC]">
              <div>
                <div class="flex items-center gap-2.5 flex-wrap">
                  <span class="font-mono-code text-sm font-bold text-[#14110F]">${window.SY.escapeHtml(order.order_code)}</span>
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-bold border ${badge}">${window.SY.escapeHtml(order.status)}</span>
                </div>
                <p class="text-xs text-[#8C7E71] mt-1">${window.SY.formatDate(order.created_at)} · ${window.SY.escapeHtml(order.payment_method)} (${window.SY.escapeHtml(order.payment_status)})</p>
              </div>
              <div class="text-right">
                <span class="block text-xs text-[#8C7E71]">Total Bill</span>
                <span class="font-display text-2xl font-bold text-[#C84B24]">${window.SY.formatINR(order.total_amount)}</span>
              </div>
            </div>

            ${
              order.status !== 'Cancelled'
                ? `
            <div class="py-4">
              <div class="w-full h-2 bg-[#EFE6DA] rounded-full overflow-hidden mb-1.5">
                <div class="status-bar-fill h-full bg-gradient-to-r from-[#C84B24] to-[#1B7F46] rounded-full" style="width:${pct}%"></div>
              </div>
              <div class="flex justify-between text-[11px] font-semibold text-[#8C7E71]">
                ${STEPS.map((s, i) => `<span class="${i <= stepIdx ? 'text-[#C84B24]' : ''}">${s}</span>`).join('')}
              </div>
            </div>`
                : ''
            }

            <ul class="space-y-2.5 py-3">
              ${order.items
                .map(
                  (it) => `
                <li class="flex items-center gap-3 text-sm">
                  <img src="${window.SY.escapeHtml(it.item_image)}" alt="${window.SY.escapeHtml(it.item_name)}" class="w-11 h-11 rounded-xl object-cover border border-[#EAE2D6] shrink-0" />
                  <span class="flex-1 font-medium text-[#1A1512]">${window.SY.escapeHtml(it.item_name)} <span class="text-[#8C7E71]">× ${it.quantity}</span></span>
                  <span class="font-semibold text-[#14110F]">${window.SY.formatINR(it.line_total)}</span>
                </li>`
                )
                .join('')}
            </ul>

            <div class="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#F0E8DC]">
              <p class="text-xs text-[#6E635A] max-w-md truncate">📍 ${window.SY.escapeHtml(order.delivery_address)}</p>
              <div class="flex items-center gap-2">
                <a href="/order-confirmation?code=${encodeURIComponent(order.order_code)}" class="px-4 py-2 rounded-full border border-[#E5DBCE] hover:border-[#14110F] text-xs font-bold text-[#1A1512] transition">Details</a>
                <button type="button" data-reorder="${window.SY.escapeHtml(order.order_code)}" class="px-5 py-2 rounded-full bg-[#C84B24] hover:bg-[#A63A19] text-white text-xs font-bold shadow-sm transition cursor-pointer">
                  ↻ Reorder
                </button>
              </div>
            </div>
          </article>`;
        })
        .join('');

      listEl.querySelectorAll('[data-reorder]').forEach((btn) =>
        btn.addEventListener('click', () => {
          const code = btn.dataset.reorder;
          const order = currentOrders.find((o) => o.order_code === code);
          if (!order) return;
          const items = order.items
            .filter((it) => it.menu_item_id)
            .map((it) => ({
              id: Number(it.menu_item_id),
              slug: '',
              name: it.item_name,
              price: Number(it.unit_price),
              image_url: it.item_image,
              is_veg: 1,
              quantity: Number(it.quantity)
            }));
          if (!items.length) {
            window.SY.toast('Could not reorder these items.', 'error');
            return;
          }
          window.SY.saveCart(items);
          window.SY.toast(`Loaded order ${code} into cart!`, 'success');
          setTimeout(() => { window.location.href = '/cart'; }, 350);
        })
      );
    }

    async function loadOrders() {
      const user = await window.SY.fetchCurrentUser();
      if (user) {
        authHint?.classList.add('hidden');
        try {
          const { orders } = await window.SY.api('/api/orders/mine');
          // Also merge any guest orders placed before signing in
          const guestCodes = window.SY.getGuestOrders();
          const mineCodes = new Set(orders.map((o) => o.order_code));
          const missingCodes = guestCodes.filter((c) => !mineCodes.has(c));
          if (missingCodes.length) {
            const extra = await window.SY.api(`/api/orders/lookup?codes=${encodeURIComponent(missingCodes.join(','))}`);
            renderOrders([...orders, ...(extra.orders || [])]);
          } else {
            renderOrders(orders);
          }
          return;
        } catch {}
      } else {
        authHint?.classList.remove('hidden');
      }

      const guestCodes = window.SY.getGuestOrders();
      if (guestCodes.length) {
        try {
          const { orders } = await window.SY.api(`/api/orders/lookup?codes=${encodeURIComponent(guestCodes.join(','))}`);
          renderOrders(orders);
        } catch {
          renderOrders([]);
        }
      } else {
        renderOrders([]);
      }
    }

    lookupForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('lookup-code-input');
      const code = input.value.trim().toUpperCase();
      if (!code) return;
      try {
        const { order } = await window.SY.api(`/api/orders/lookup?code=${encodeURIComponent(code)}`);
        window.SY.rememberGuestOrder(order.order_code);
        window.SY.toast(`Found order ${order.order_code}`, 'success');
        loadOrders();
      } catch (err) {
        window.SY.toast(err.message, 'error');
      }
    });

    loadOrders();
  });
})();
