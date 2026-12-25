/* SY — Kitchen & Spice | Order Confirmation Page */
(function () {
  const STEPS = ['Confirmed', 'Preparing', 'Out for Delivery', 'Delivered'];

  document.addEventListener('DOMContentLoaded', async () => {
    const mount = document.getElementById('confirmation-container');
    const code = new URLSearchParams(window.location.search).get('code');

    if (!code) {
      mount.innerHTML = `
        <div class="text-center py-16 bg-white rounded-3xl border border-[#EAE2D6]">
          <h1 class="font-display text-3xl font-bold mb-3">No Order ID Provided</h1>
          <a href="/orders" class="inline-block px-6 py-3 rounded-full bg-[#C84B24] text-white font-bold">View My Orders</a>
        </div>`;
      return;
    }

    try {
      const { order } = await window.SY.api(`/api/orders/lookup?code=${encodeURIComponent(code)}`);
      const stepIdx = Math.max(0, STEPS.indexOf(order.status));
      const pct = order.status === 'Cancelled' ? 0 : ((stepIdx + 1) / STEPS.length) * 100;

      mount.innerHTML = `
        <div class="bg-white rounded-[32px] border border-[#EAE2D6] shadow-xl overflow-hidden">
          <div class="bg-[#14110F] text-[#FAF6F0] px-6 sm:px-10 py-10 text-center relative overflow-hidden">
            <div class="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(232,122,53,0.28),transparent_65%)]"></div>
            <div class="relative z-10">
              <div class="w-16 h-16 mx-auto mb-4 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center">
                <svg class="w-8 h-8 text-emerald-400" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/>
                </svg>
              </div>
              <p class="text-xs uppercase tracking-[0.22em] text-[#F8D27A] font-bold mb-2">Order Confirmed</p>
              <h1 class="font-display text-3xl sm:text-4xl font-bold mb-2">Thank you, ${window.SY.escapeHtml(order.customer_name.split(' ')[0])}!</h1>
              <p class="text-sm text-[#C6BBAE]">Your freshly cooked meal from <strong class="text-white">SY Kitchen &amp; Spice</strong> is now in our kitchen queue.</p>
            </div>
          </div>

          <div class="p-6 sm:p-10 space-y-8">
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div class="p-4 rounded-2xl bg-[#FBF8F3] border border-[#EAE2D6]">
                <span class="block text-xs uppercase tracking-wider text-[#8C7E71] font-semibold">Order ID</span>
                <span class="font-mono-code text-base font-bold text-[#14110F]">${window.SY.escapeHtml(order.order_code)}</span>
              </div>
              <div class="p-4 rounded-2xl bg-[#FBF8F3] border border-[#EAE2D6]">
                <span class="block text-xs uppercase tracking-wider text-[#8C7E71] font-semibold">Estimated Delivery</span>
                <span class="text-base font-bold text-[#C84B24]">${window.SY.escapeHtml(order.estimated_delivery)}</span>
              </div>
              <div class="p-4 rounded-2xl bg-[#FBF8F3] border border-[#EAE2D6]">
                <span class="block text-xs uppercase tracking-wider text-[#8C7E71] font-semibold">Payment</span>
                <span class="text-base font-bold text-[#14110F]">${window.SY.escapeHtml(order.payment_method)} · <span class="text-emerald-700">${window.SY.escapeHtml(order.payment_status)}</span></span>
              </div>
            </div>

            <!-- Live Status Tracker -->
            <div>
              <div class="flex items-center justify-between mb-2">
                <h2 class="font-display text-lg font-bold">Order Status</h2>
                <span class="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold">${window.SY.escapeHtml(order.status)}</span>
              </div>
              <div class="w-full h-2.5 bg-[#EFE6DA] rounded-full overflow-hidden mb-3">
                <div class="status-bar-fill h-full bg-gradient-to-r from-[#C84B24] via-[#E87A35] to-[#1B7F46] rounded-full" style="width:${pct}%"></div>
              </div>
              <div class="grid grid-cols-4 text-[11px] sm:text-xs font-semibold">
                ${STEPS.map((s, i) => `<span class="${i <= stepIdx ? 'text-[#C84B24]' : 'text-[#A09487]'} ${i === 3 ? 'text-right' : i > 0 ? 'text-center' : ''}">${s}</span>`).join('')}
              </div>
            </div>

            <!-- Ordered Items -->
            <div>
              <h2 class="font-display text-xl font-bold mb-4">Ordered Items</h2>
              <ul class="divide-y divide-[#F0E8DC] border border-[#EAE2D6] rounded-2xl overflow-hidden">
                ${order.items
                  .map(
                    (it) => `
                  <li class="flex items-center gap-4 p-4 bg-white">
                    <img src="${window.SY.escapeHtml(it.item_image)}" alt="${window.SY.escapeHtml(it.item_name)}" class="w-14 h-14 rounded-xl object-cover shrink-0" />
                    <div class="flex-1 min-w-0">
                      <p class="font-bold text-[#1A1512]">${window.SY.escapeHtml(it.item_name)}</p>
                      <p class="text-xs text-[#6E635A]">Qty: ${it.quantity} × ${window.SY.formatINR(it.unit_price)}</p>
                    </div>
                    <span class="font-display font-bold text-[#14110F]">${window.SY.formatINR(it.line_total)}</span>
                  </li>`
                  )
                  .join('')}
              </ul>
            </div>

            <!-- Bill & Address -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <div class="p-5 rounded-2xl bg-[#FBF8F3] border border-[#EAE2D6]">
                <h3 class="text-xs uppercase tracking-wider font-bold text-[#8C7E71] mb-2">Delivery Address</h3>
                <p class="font-bold text-[#1A1512]">${window.SY.escapeHtml(order.customer_name)}</p>
                <p class="text-sm text-[#5C5148]">${window.SY.escapeHtml(order.delivery_address)}</p>
                <p class="text-sm text-[#5C5148] mt-1">📞 ${window.SY.escapeHtml(order.customer_phone)}</p>
                ${order.notes ? `<p class="text-xs text-[#8C7E71] mt-2 italic">Note: "${window.SY.escapeHtml(order.notes)}"</p>` : ''}
              </div>

              <div class="p-5 rounded-2xl bg-[#FBF8F3] border border-[#EAE2D6]">
                <h3 class="text-xs uppercase tracking-wider font-bold text-[#8C7E71] mb-2">Total Bill</h3>
                <dl class="space-y-1.5 text-sm">
                  <div class="flex justify-between"><dt class="text-[#5C5148]">Subtotal</dt><dd class="font-semibold">${window.SY.formatINR(order.subtotal)}</dd></div>
                  ${order.discount > 0 ? `<div class="flex justify-between text-emerald-700"><dt>Discount</dt><dd class="font-semibold">−${window.SY.formatINR(order.discount)}</dd></div>` : ''}
                  <div class="flex justify-between"><dt class="text-[#5C5148]">Delivery</dt><dd class="font-semibold">${order.delivery_fee === 0 ? 'FREE' : window.SY.formatINR(order.delivery_fee)}</dd></div>
                  <div class="flex justify-between"><dt class="text-[#5C5148]">GST (5%)</dt><dd class="font-semibold">${window.SY.formatINR(order.tax)}</dd></div>
                  <div class="flex justify-between pt-2 border-t border-[#E5DBCE] items-baseline">
                    <dt class="font-display text-lg font-bold">Total Paid</dt>
                    <dd class="font-display text-2xl font-bold text-[#C84B24]">${window.SY.formatINR(order.total_amount)}</dd>
                  </div>
                </dl>
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-center gap-3 pt-2 no-print">
              <a href="/orders" class="px-6 py-3 rounded-full bg-[#14110F] hover:bg-[#C84B24] text-white font-bold text-sm transition">Track in My Orders</a>
              <button type="button" onclick="window.print()" class="px-6 py-3 rounded-full bg-white border border-[#E5DBCE] hover:border-[#14110F] text-[#1A1512] font-bold text-sm transition cursor-pointer">Print Receipt</button>
              <a href="/menu" class="px-6 py-3 rounded-full bg-[#F4EEE4] hover:bg-[#E5DBCE] text-[#1A1512] font-bold text-sm transition">Order More</a>
            </div>
          </div>
        </div>
      `;
    } catch (err) {
      mount.innerHTML = `
        <div class="text-center py-16 bg-white rounded-3xl border border-[#EAE2D6]">
          <h1 class="font-display text-3xl font-bold mb-2">Order Not Found</h1>
          <p class="text-[#6E635A] mb-6">${window.SY.escapeHtml(err.message)}</p>
          <a href="/orders" class="inline-block px-6 py-3 rounded-full bg-[#C84B24] text-white font-bold">Go to My Orders</a>
        </div>`;
    }
  });
})();
