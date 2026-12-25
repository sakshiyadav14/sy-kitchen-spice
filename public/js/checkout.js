/* SY — Kitchen & Spice | Checkout Page */
(function () {
  document.addEventListener('DOMContentLoaded', async () => {
    const form = document.getElementById('checkout-form');
    const summaryEl = document.getElementById('checkout-summary');
    const nameEl = document.getElementById('customer-name');
    const phoneEl = document.getElementById('customer-phone');
    const addrEl = document.getElementById('delivery-address');
    const notesEl = document.getElementById('order-notes');
    const errorBox = document.getElementById('checkout-error');

    const cart = window.SY.getCart();
    if (!cart.length) {
      window.location.href = '/cart';
      return;
    }

    window.SY.bindPhoneInput(phoneEl);

    // Prefill from draft or authenticated user profile
    const draft = window.SY.getCheckoutDraft();
    const user = await window.SY.fetchCurrentUser();
    if (draft) {
      nameEl.value = draft.customerName || '';
      phoneEl.value = draft.customerPhone || '';
      addrEl.value = draft.deliveryAddress || '';
      notesEl.value = draft.notes || '';
    } else if (user) {
      nameEl.value = user.name || '';
      phoneEl.value = user.phone || '';
      addrEl.value = user.address || '';
    }

    try {
      const quote = await window.SY.api('/api/cart/quote', {
        method: 'POST',
        body: { items: cart.map((i) => ({ id: i.id, quantity: i.quantity })), promoCode: window.SY.getPromo() }
      });

      summaryEl.innerHTML = `
        <h2 class="font-display text-2xl font-bold text-[#14110F] mb-4">Order Summary</h2>
        <ul class="space-y-3 mb-5 max-h-72 overflow-y-auto pr-1">
          ${quote.items
            .map(
              (i) => `
            <li class="flex items-center gap-3 text-sm">
              <img src="${window.SY.escapeHtml(i.image_url)}" alt="${window.SY.escapeHtml(i.name)}" class="w-12 h-12 rounded-xl object-cover shrink-0 border border-[#EAE2D6]" />
              <div class="flex-1 min-w-0">
                <p class="font-semibold text-[#1A1512] truncate">${window.SY.escapeHtml(i.name)}</p>
                <p class="text-xs text-[#8C7E71]">Qty: ${i.quantity} × ${window.SY.formatINR(i.price)}</p>
              </div>
              <span class="font-bold text-[#14110F]">${window.SY.formatINR(i.lineTotal)}</span>
            </li>`
            )
            .join('')}
        </ul>
        <dl class="space-y-2.5 text-sm border-t border-[#F0E8DC] pt-4">
          <div class="flex justify-between text-[#5C5148]"><dt>Subtotal</dt><dd class="font-semibold">${window.SY.formatINR(quote.subtotal)}</dd></div>
          ${quote.discount > 0 ? `<div class="flex justify-between text-emerald-700"><dt>Discount (${quote.appliedPromo})</dt><dd class="font-semibold">−${window.SY.formatINR(quote.discount)}</dd></div>` : ''}
          <div class="flex justify-between text-[#5C5148]"><dt>Delivery</dt><dd class="font-semibold ${quote.deliveryFee === 0 ? 'text-emerald-700' : ''}">${quote.deliveryFee === 0 ? 'FREE' : window.SY.formatINR(quote.deliveryFee)}</dd></div>
          <div class="flex justify-between text-[#5C5148]"><dt>GST (5%)</dt><dd class="font-semibold">${window.SY.formatINR(quote.tax)}</dd></div>
          <div class="flex justify-between items-baseline pt-3 border-t border-[#EAE2D6]">
            <dt class="font-display text-lg font-bold">Total</dt>
            <dd class="font-display text-2xl font-bold text-[#C84B24]">${window.SY.formatINR(quote.totalAmount)}</dd>
          </div>
        </dl>
        <a href="/cart" class="inline-block mt-4 text-xs font-semibold text-[#6E635A] hover:text-[#C84B24]">← Edit cart items</a>
      `;
    } catch (err) {
      summaryEl.innerHTML = `<p class="text-sm text-red-600">${window.SY.escapeHtml(err.message)}</p>`;
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      errorBox.classList.add('hidden');

      const customerName = nameEl.value.trim();
      const customerPhone = phoneEl.value.replace(/\D/g, '').slice(0, 10);
      const deliveryAddress = addrEl.value.trim();
      const notes = notesEl.value.trim();

      if (customerName.length < 2) {
        errorBox.textContent = 'Please enter your full name.';
        errorBox.classList.remove('hidden');
        return;
      }
      if (!/^\d{10}$/.test(customerPhone)) {
        errorBox.textContent = 'Phone number must be exactly 10 digits.';
        errorBox.classList.remove('hidden');
        return;
      }
      if (deliveryAddress.length < 8) {
        errorBox.textContent = 'Please enter a complete delivery address (house/flat, street, landmark).';
        errorBox.classList.remove('hidden');
        return;
      }

      window.SY.saveCheckoutDraft({ customerName, customerPhone, deliveryAddress, notes });
      window.location.href = '/payment';
    });
  });
})();
