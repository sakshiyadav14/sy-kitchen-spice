/* SY — Kitchen & Spice | Home Page */
(async function () {
  document.addEventListener('DOMContentLoaded', async () => {
    const specialsGrid = document.getElementById('specials-grid');
    const popularGrid = document.getElementById('popular-grid');
    const blogsGrid = document.getElementById('home-blogs-grid');

    try {
      const [specialRes, popularRes, blogRes] = await Promise.all([
        window.SY.api('/api/menu?special=1'),
        window.SY.api('/api/menu?popular=1'),
        window.SY.api('/api/blogs')
      ]);

      if (specialsGrid) {
        const specials = (specialRes.items || []).slice(0, 4);
        specialsGrid.innerHTML = specials.map((d, i) => window.SYUI.renderDishCard(d, i)).join('');
      }
      if (popularGrid) {
        const popular = (popularRes.items || []).slice(0, 8);
        popularGrid.innerHTML = popular.map((d, i) => window.SYUI.renderDishCard(d, i)).join('');
      }
      if (blogsGrid) {
        const blogs = (blogRes.blogs || []).slice(0, 3);
        blogsGrid.innerHTML = blogs
          .map(
            (b, i) => `
          <article class="dish-card reveal bg-white rounded-3xl border border-[#EAE2D6] overflow-hidden flex flex-col h-full shadow-sm" style="transition-delay:${i * 80}ms">
            <a href="/blog/${encodeURIComponent(b.slug)}" class="block aspect-[16/9] overflow-hidden bg-[#14110F]">
              <img src="${window.SY.escapeHtml(b.image_url)}" alt="${window.SY.escapeHtml(b.title)}" loading="lazy" class="w-full h-full object-cover" />
            </a>
            <div class="p-6 flex-1 flex flex-col">
              <div class="flex items-center justify-between gap-2 text-xs text-[#8C7E71] mb-2.5">
                <span class="px-2.5 py-0.5 rounded-full bg-[#F4EEE4] text-[#C84B24] font-semibold">${window.SY.escapeHtml(b.category)}</span>
                <span>${window.SY.escapeHtml(b.read_time)}</span>
              </div>
              <a href="/blog/${encodeURIComponent(b.slug)}" class="font-display text-xl font-bold text-[#1A1512] hover:text-[#C84B24] transition leading-snug mb-2.5">${window.SY.escapeHtml(b.title)}</a>
              <p class="text-sm text-[#6E635A] leading-relaxed mb-4 flex-1">${window.SY.escapeHtml(b.excerpt)}</p>
              <a href="/blog/${encodeURIComponent(b.slug)}" class="inline-flex items-center gap-1.5 text-sm font-bold text-[#C84B24] hover:gap-2.5 transition-all">Read Article <span aria-hidden="true">→</span></a>
            </div>
          </article>`
          )
          .join('');
      }
      window.SY.initReveal();
    } catch (err) {
      if (specialsGrid) {
        specialsGrid.innerHTML = `<p class="col-span-full text-center text-red-600 py-8">Could not load menu right now. Please refresh.</p>`;
      }
    }
  });
})();
