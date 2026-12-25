/* SY — Kitchen & Spice | Payment Page (UPI, COD, Card) */
(function () {
  document.addEventListener('DOMContentLoaded', async () => {
    const cart = window.SY.getCart();
    const draft = window.SY.getCheckoutDraft();
    if (!cart.length) { window.location.href = '/cart'; return; }
    if (!draft) { window.location.href = '/checkout'; return; }

    const summaryEl = document.getElementById('payment-summary');
    const deliveryEl = document.getElementById('payment-delivery-info');
    const errorBox = document.getElementById('payment-error');
    const payBtn = document.getElementById('place-order-btn');
    const form = document.getElementById('payment-form');

    const upiPanel = document.getElementById('panel-UPI');
    const codPanel = document.getElementById('panel-COD');
    const cardPanel = document.getElementById('panel-CARD');

    const cardNumInput = document.getElementById('card-number');
    const cardExpInput = document.getElementById('card-expiry');
    const cardCvvInput = document.getElementById('card-cvv');

    let selectedMethod = 'UPI';
    let quoteTotal = 0;

    deliveryEl.innerHTML = `
      <div class="flex items-start justify-between gap-3">
        <div>
          <p class="text-xs font-bold uppercase tracking-wider text-[#8C7E71] mb-1">Delivering To</p>
          <p class="font-bold text-[#1A1512]">${window.SY.escapeHtml(draft.customerName)} · ${window.SY.escapeHtml(draft.customerPhone)}</p>
          <p class="text-sm text-[#5C5148] mt-0.5">${window.SY.escapeHtml(draft.deliveryAddress)}</p>
        </div>
        <a href="/checkout" class="text-xs font-bold text-[#C84B24] hover:underline shrink-0">Edit</a>
      </div>
    `;

    try {
      const quote = await window.SY.api('/api/cart/quote', {
        method: 'POST',
        body: { items: cart.map((i) => ({ id: i.id, quantity: i.quantity })), promoCode: window.SY.getPromo() }
      });
      quoteTotal = quote.totalAmount;
      summaryEl.innerHTML = `
        <h2 class="font-display text-xl font-bold mb-4">Bill Details</h2>
        <dl class="space-y-2.5 text-sm">
          <div class="flex justify-between text-[#5C5148]"><dt>Items (${quote.items.reduce((s, i) => s + i.quantity, 0)})</dt><dd class="font-semibold">${window.SY.formatINR(quote.subtotal)}</dd></div>
          ${quote.discount > 0 ? `<div class="flex justify-between text-emerald-700"><dt>Discount</dt><dd class="font-semibold">−${window.SY.formatINR(quote.discount)}</dd></div>` : ''}
          <div class="flex justify-between text-[#5C5148]"><dt>Delivery Fee</dt><dd class="font-semibold">${quote.deliveryFee === 0 ? 'FREE' : window.SY.formatINR(quote.deliveryFee)}</dd></div>
          <div class="flex justify-between text-[#5C5148]"><dt>GST (5%)</dt><dd class="font-semibold">${window.SY.formatINR(quote.tax)}</dd></div>
          <div class="flex justify-between items-baseline pt-3 border-t border-[#EAE2D6]">
            <dt class="font-display text-lg font-bold">Total Payable</dt>
            <dd class="font-display text-2xl font-bold text-[#C84B24]">${window.SY.formatINR(quote.totalAmount)}</dd>
          </div>
        </dl>
      `;
      updatePayButton();
    } catch (err) {
      summaryEl.innerHTML = `<p class="text-sm text-red-600">${window.SY.escapeHtml(err.message)}</p>`;
    }

    function updatePayButton() {
      const label =
        selectedMethod === 'COD'
          ? `Place COD Order · ${window.SY.formatINR(quoteTotal)}`
          : `Pay Securely · ${window.SY.formatINR(quoteTotal)}`;
      payBtn.textContent = label;
    }

    function setMethod(method) {
      selectedMethod = method;
      document.querySelectorAll('[data-method-card]').forEach((card) => {
        const active = card.dataset.methodCard === method;
        card.className = active
          ? 'block p-4 rounded-2xl border-2 border-[#C84B24] bg-[#FDF4EF] cursor-pointer transition shadow-sm'
          : 'block p-4 rounded-2xl border-2 border-[#E5DBCE] bg-white hover:border-[#C84B24]/40 cursor-pointer transition';
        const radio = card.querySelector('input[type="radio"]');
        if (radio) radio.checked = active;
      });
      upiPanel.classList.toggle('hidden', method !== 'UPI');
      codPanel.classList.toggle('hidden', method !== 'COD');
      cardPanel.classList.toggle('hidden', method !== 'CARD');
      updatePayButton();
    }

    document.querySelectorAll('[data-method-card]').forEach((card) =>
      card.addEventListener('click', () => setMethod(card.dataset.methodCard))
    );

    // Format card number XXXX XXXX XXXX XXXX
    cardNumInput?.addEventListener('input', () => {
      const digits = cardNumInput.value.replace(/\D/g, '').slice(0, 16);
      cardNumInput.value = digits.replace(/(\d{4})(?=\d)/g, '$1 ');
    });
    cardExpInput?.addEventListener('input', () => {
      const digits = cardExpInput.value.replace(/\D/g, '').slice(0, 4);
      cardExpInput.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
    });
    cardCvvInput?.addEventListener('input', () => {
      cardCvvInput.value = cardCvvInput.value.replace(/\D/g, '').slice(0, 4);
    });

    // Quick UPI app chips fill sample handle
    document.querySelectorAll('[data-upi-chip]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const suffix = btn.dataset.upiChip;
        const input = document.getElementById('upi-id');
        if (input) input.value = `${(draft.customerName || 'guest').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10)}${suffix}`;
      })
    );

    setMethod('UPI');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errorBox.classList.add('hidden');
      const paymentDetails = {};

      if (selectedMethod === 'UPI') {
        paymentDetails.upiId = document.getElementById('upi-id').value.trim();
        if (!/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/.test(paymentDetails.upiId)) {
          errorBox.textContent = 'Please enter a valid UPI ID (e.g., name@okaxis or 9876543210@ybl).';
          errorBox.classList.remove('hidden');
          return;
        }
      } else if (selectedMethod === 'CARD') {
        paymentDetails.cardNumber = cardNumInput.value.replace(/\s+/g, '');
        paymentDetails.cardName = document.getElementById('card-name').value.trim();
        paymentDetails.expiry = cardExpInput.value.trim();
        paymentDetails.cvv = cardCvvInput.value.trim();
      }

      payBtn.disabled = true;
      payBtn.textContent = selectedMethod === 'COD' ? 'Confirming order...' : 'Processing payment...';

      try {
        const { order } = await window.SY.api('/api/orders', {
          method: 'POST',
          body: {
            customerName: draft.customerName,
            customerPhone: draft.customerPhone,
            deliveryAddress: draft.deliveryAddress,
            notes: draft.notes || '',
            paymentMethod: selectedMethod,
            paymentDetails,
            promoCode: window.SY.getPromo(),
            items: cart.map((i) => ({ id: i.id, quantity: i.quantity }))
          }
        });

        window.SY.rememberGuestOrder(order.order_code);
        window.SY.clearCart();
        window.SY.clearCheckoutDraft();
        window.location.href = `/order-confirmation?code=${encodeURIComponent(order.order_code)}`;
      } catch (err) {
        errorBox.textContent = err.message;
        errorBox.classList.remove('hidden');
        payBtn.disabled = false;
        updatePayButton();
      }
    });
  });
})();
