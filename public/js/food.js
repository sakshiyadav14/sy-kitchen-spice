/* SY — Kitchen & Spice | Food Details Page */
(function () {
  document.addEventListener('DOMContentLoaded', async () => {
    const container = document.getElementById('food-detail-container');
    const relatedGrid = document.getElementById('related-dishes-grid');
    const key = window.SY.getSlugOrId('food');

    if (!key) {
      container.innerHTML = `
        <div class="text-center py-16 bg-white rounded-3xl border border-[#EAE2D6]">
          <h1 class="font-display text-3xl font-bold mb-3">Select a Dish</h1>
          <p class="text-[#6E635A] mb-6">Browse our full menu to inspect ingredients, spice level, and pricing.</p>
          <a href="/menu" class="inline-block px-6 py-3 rounded-full bg-[#C84B24] text-white font-bold">Explore Menu</a>
        </div>`;
      return;
    }

    try {
      const { item, related } = await window.SY.api(`/api/menu/${encodeURIComponent(key)}`);
      document.title = `${item.name} — Order Online | SY Kitchen & Spice`;
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) metaDesc.setAttribute('content', `${item.description} Order fresh ${item.name} at ₹${item.price} from SY Kitchen & Spice.`);

      // Inject Dish JSON-LD schema dynamically
      const ld = document.createElement('script');
      ld.type = 'application/ld+json';
      ld.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'MenuItem',
        name: item.name,
        description: item.long_description || item.description,
        image: window.location.origin + item.image_url,
        offers: {
          '@type': 'Offer',
          price: item.price,
          priceCurrency: 'INR',
          availability: item.in_stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock'
        },
        nutrition: {
          '@type': 'NutritionInformation',
          calories: `${item.calories} calories`
        }
      });
      document.head.appendChild(ld);

      const breadcrumbName = document.getElementById('breadcrumb-dish');
      if (breadcrumbName) breadcrumbName.textContent = item.name;

      let qty = 1;
      container.innerHTML = `
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-start">
          <div class="relative rounded-3xl overflow-hidden bg-[#EFE6DA] border border-[#EAE2D6] shadow-xl aspect-square">
            <img src="${window.SY.escapeHtml(item.image_url)}" alt="${window.SY.escapeHtml(item.name)}" fetchpriority="high" class="w-full h-full object-cover" />
            <div class="absolute top-5 left-5 flex items-center gap-2">
              <span class="diet-mark ${item.is_veg ? 'veg' : 'non-veg'}"></span>
              ${item.is_special ? `<span class="px-3 py-1 rounded-full bg-[#D99A26] text-[#14110F] text-xs font-bold uppercase tracking-wider shadow">Today's Special</span>` : ''}
            </div>
            <div class="absolute bottom-5 left-5 px-3.5 py-1.5 rounded-full bg-[#14110F]/85 backdrop-blur text-[#F8D27A] text-sm font-bold flex items-center gap-1.5">
              <span>★</span> ${Number(item.rating).toFixed(1)} · Chef Rated
            </div>
          </div>

          <div class="flex flex-col">
            <div class="flex items-center gap-2 mb-3">
              <span class="px-3 py-1 rounded-full bg-[#F4EEE4] text-[#C84B24] text-xs font-bold uppercase tracking-wider">${window.SY.escapeHtml(item.category)}</span>
              <span class="px-3 py-1 rounded-full bg-white border border-[#E5DBCE] text-[#5C5148] text-xs font-semibold">${window.SY.escapeHtml(item.is_veg ? 'Vegetarian' : 'Non-Vegetarian')}</span>
            </div>

            <h1 class="font-display text-3xl sm:text-5xl font-bold text-[#14110F] leading-tight mb-4">${window.SY.escapeHtml(item.name)}</h1>
            <p class="text-base sm:text-lg text-[#5C5148] leading-relaxed mb-6">${window.SY.escapeHtml(item.long_description || item.description)}</p>

            <div class="grid grid-cols-3 gap-3 mb-7">
              <div class="bg-white rounded-2xl border border-[#EAE2D6] p-3.5 text-center">
                <span class="block text-xs text-[#8C7E71] mb-0.5">Prep Time</span>
                <span class="text-sm font-bold text-[#1A1512]">${window.SY.escapeHtml(item.prep_time)}</span>
              </div>
              <div class="bg-white rounded-2xl border border-[#EAE2D6] p-3.5 text-center">
                <span class="block text-xs text-[#8C7E71] mb-0.5">Spice Level</span>
                <span class="text-sm font-bold text-[#C84B24]">${window.SY.escapeHtml(item.spice_level)}</span>
              </div>
              <div class="bg-white rounded-2xl border border-[#EAE2D6] p-3.5 text-center">
                <span class="block text-xs text-[#8C7E71] mb-0.5">Calories</span>
                <span class="text-sm font-bold text-[#1A1512]">${Number(item.calories)} kcal</span>
              </div>
            </div>

            <div class="bg-white rounded-3xl border border-[#EAE2D6] p-6 shadow-sm">
              <div class="flex items-end justify-between gap-4 mb-5">
                <div>
                  <span class="block text-xs uppercase tracking-wider text-[#8C7E71] font-semibold">Price per serving</span>
                  <span class="font-display text-4xl font-bold text-[#14110F]">${window.SY.formatINR(item.price)}</span>
                </div>
                <div class="text-right">
                  <span class="block text-xs text-[#8C7E71]">Total</span>
                  <span id="detail-line-total" class="font-display text-2xl font-bold text-[#C84B24]">${window.SY.formatINR(item.price)}</span>
                </div>
              </div>

              <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div class="inline-flex items-center justify-between bg-[#F4EEE4] border border-[#E5DBCE] rounded-full p-1.5 sm:w-36 shrink-0">
                  <button type="button" id="qty-dec" class="w-10 h-10 rounded-full bg-white hover:bg-[#14110F] hover:text-white font-bold text-lg shadow-sm transition cursor-pointer" aria-label="Decrease quantity">−</button>
                  <span id="qty-val" class="font-bold text-lg text-[#14110F] px-3">1</span>
                  <button type="button" id="qty-inc" class="w-10 h-10 rounded-full bg-white hover:bg-[#14110F] hover:text-white font-bold text-lg shadow-sm transition cursor-pointer" aria-label="Increase quantity">+</button>
                </div>

                <button type="button" id="detail-add-btn" class="flex-1 py-4 px-6 rounded-full bg-[#C84B24] hover:bg-[#A63A19] active:scale-[0.98] text-white font-bold text-base shadow-lg shadow-[#C84B24]/25 transition cursor-pointer">
                  Add to Cart · <span id="detail-btn-price">${window.SY.formatINR(item.price)}</span>
                </button>
              </div>
              <p class="text-xs text-[#8C7E71] mt-4 text-center">Free delivery on orders above ₹499 · Freshly cooked on order</p>
            </div>
          </div>
        </div>
      `;

      const qtyVal = document.getElementById('qty-val');
      const lineTotal = document.getElementById('detail-line-total');
      const btnPrice = document.getElementById('detail-btn-price');
      const syncQty = () => {
        qtyVal.textContent = qty;
        const formatted = window.SY.formatINR(item.price * qty);
        lineTotal.textContent = formatted;
        btnPrice.textContent = formatted;
      };

      document.getElementById('qty-dec').addEventListener('click', () => {
        if (qty > 1) { qty -= 1; syncQty(); }
      });
      document.getElementById('qty-inc').addEventListener('click', () => {
        if (qty < 30) { qty += 1; syncQty(); }
      });
      document.getElementById('detail-add-btn').addEventListener('click', () => {
        window.SY.addToCart(item, qty);
      });

      if (relatedGrid && related && related.length) {
        relatedGrid.innerHTML = related.map((d, i) => window.SYUI.renderDishCard(d, i)).join('');
        window.SY.initReveal();
      }
    } catch (err) {
      container.innerHTML = `
        <div class="text-center py-16 bg-white rounded-3xl border border-[#EAE2D6]">
          <h1 class="font-display text-3xl font-bold mb-2">Dish Not Found</h1>
          <p class="text-[#6E635A] mb-6">${window.SY.escapeHtml(err.message)}</p>
          <a href="/menu" class="inline-block px-6 py-3 rounded-full bg-[#C84B24] text-white font-bold">Back to Menu</a>
        </div>`;
    }
  });
})();
