/* SY — Kitchen & Spice | Technical Blogs Hub & Detail Page */
(function () {
  document.addEventListener('DOMContentLoaded', async () => {
    const listGrid = document.getElementById('blogs-grid');
    const detailMount = document.getElementById('blog-detail-container');
    const moreGrid = document.getElementById('more-blogs-grid');

    if (listGrid) {
      try {
        const { blogs } = await window.SY.api('/api/blogs');
        listGrid.innerHTML = (blogs || [])
          .map(
            (b, i) => `
          <article class="dish-card reveal bg-white rounded-3xl border border-[#EAE2D6] overflow-hidden flex flex-col h-full shadow-sm" style="transition-delay:${i * 75}ms">
            <a href="/blog/${encodeURIComponent(b.slug)}" class="block aspect-[16/9] overflow-hidden bg-[#14110F]">
              <img src="${window.SY.escapeHtml(b.image_url)}" alt="${window.SY.escapeHtml(b.title)}" loading="lazy" class="w-full h-full object-cover" />
            </a>
            <div class="p-6 sm:p-7 flex-1 flex flex-col">
              <div class="flex items-center justify-between gap-2 text-xs mb-3">
                <span class="px-3 py-1 rounded-full bg-[#FDF2EB] text-[#C84B24] font-bold">${window.SY.escapeHtml(b.category)}</span>
                <span class="text-[#8C7E71] font-medium">${window.SY.escapeHtml(b.read_time)} · ${window.SY.escapeHtml(b.published_at)}</span>
              </div>
              <a href="/blog/${encodeURIComponent(b.slug)}" class="font-display text-2xl font-bold text-[#14110F] hover:text-[#C84B24] transition leading-snug mb-3">${window.SY.escapeHtml(b.title)}</a>
              <p class="text-sm text-[#6E635A] leading-relaxed mb-5 flex-1">${window.SY.escapeHtml(b.excerpt)}</p>
              <div class="flex flex-wrap gap-1.5 mb-5">
                ${(b.tags || '')
                  .split(',')
                  .filter(Boolean)
                  .slice(0, 4)
                  .map((t) => `<span class="px-2.5 py-0.5 rounded-full bg-[#F4EEE4] text-[#5C5148] text-[11px] font-medium">#${window.SY.escapeHtml(t.trim())}</span>`)
                  .join('')}
              </div>
              <a href="/blog/${encodeURIComponent(b.slug)}" class="inline-flex items-center gap-2 text-sm font-bold text-[#C84B24] hover:gap-3 transition-all">Read Full Guide <span aria-hidden="true">→</span></a>
            </div>
          </article>`
          )
          .join('');
        window.SY.initReveal();
      } catch (err) {
        listGrid.innerHTML = `<p class="col-span-full text-center text-red-600 py-8">${window.SY.escapeHtml(err.message)}</p>`;
      }
    }

    if (detailMount) {
      const slug = window.SY.getSlugOrId('blog');
      if (!slug) {
        window.location.href = '/blogs';
        return;
      }
      try {
        const { blog, more } = await window.SY.api(`/api/blogs/${encodeURIComponent(slug)}`);
        document.title = `${blog.title} | SY Tech Blog`;
        const metaDesc = document.querySelector('meta[name="description"]');
        if (metaDesc) metaDesc.setAttribute('content', blog.excerpt);

        // Dynamic BlogPosting JSON-LD for SEO
        const ld = document.createElement('script');
        ld.type = 'application/ld+json';
        ld.textContent = JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: blog.title,
          description: blog.excerpt,
          image: window.location.origin + blog.image_url,
          datePublished: blog.published_at,
          author: { '@type': 'Organization', name: blog.author },
          publisher: { '@type': 'Organization', name: 'SY Kitchen & Spice' }
        });
        document.head.appendChild(ld);

        detailMount.innerHTML = `
          <div class="mb-6 flex flex-wrap items-center gap-3 text-xs font-semibold">
            <a href="/blogs" class="text-[#C84B24] hover:underline">← All Technical Blogs</a>
            <span class="text-[#C9BCB0]">•</span>
            <span class="px-3 py-1 rounded-full bg-[#FDF2EB] text-[#C84B24]">${window.SY.escapeHtml(blog.category)}</span>
            <span class="text-[#8C7E71]">${window.SY.escapeHtml(blog.read_time)}</span>
            <span class="text-[#8C7E71]">${window.SY.escapeHtml(blog.published_at)}</span>
          </div>

          <h1 class="font-display text-3xl sm:text-5xl font-bold text-[#14110F] leading-[1.15] mb-5">${window.SY.escapeHtml(blog.title)}</h1>
          <p class="text-base sm:text-lg text-[#6E635A] mb-7">By <strong class="text-[#1A1512]">${window.SY.escapeHtml(blog.author)}</strong> · Engineering Notes from SY Kitchen &amp; Spice</p>

          <figure class="rounded-3xl overflow-hidden bg-[#14110F] border border-[#EAE2D6] shadow-xl mb-10 aspect-[16/9]">
            <img src="${window.SY.escapeHtml(blog.image_url)}" alt="${window.SY.escapeHtml(blog.title)}" fetchpriority="high" class="w-full h-full object-cover" />
          </figure>

          <div class="blog-prose">${blog.content_html}</div>

          <div class="mt-10 pt-6 border-t border-[#EAE2D6] flex flex-wrap items-center justify-between gap-4">
            <div class="flex flex-wrap gap-2">
              ${(blog.tags || '')
                .split(',')
                .filter(Boolean)
                .map((t) => `<span class="px-3 py-1 rounded-full bg-[#F4EEE4] text-[#5C5148] text-xs font-semibold">#${window.SY.escapeHtml(t.trim())}</span>`)
                .join('')}
            </div>
            <a href="/menu" class="px-5 py-2.5 rounded-full bg-[#C84B24] hover:bg-[#A63A19] text-white text-sm font-bold transition">Order Dinner from SY →</a>
          </div>
        `;

        if (moreGrid && more && more.length) {
          moreGrid.innerHTML = more
            .map(
              (b) => `
            <a href="/blog/${encodeURIComponent(b.slug)}" class="dish-card bg-white rounded-3xl border border-[#EAE2D6] overflow-hidden flex flex-col sm:flex-row items-stretch shadow-sm">
              <div class="sm:w-44 aspect-[16/9] sm:aspect-auto bg-[#14110F] shrink-0">
                <img src="${window.SY.escapeHtml(b.image_url)}" alt="${window.SY.escapeHtml(b.title)}" loading="lazy" class="w-full h-full object-cover" />
              </div>
              <div class="p-5 flex flex-col justify-center">
                <span class="text-[11px] font-bold uppercase tracking-wider text-[#C84B24] mb-1">${window.SY.escapeHtml(b.category)}</span>
                <h3 class="font-display text-lg font-bold text-[#14110F] leading-snug mb-1">${window.SY.escapeHtml(b.title)}</h3>
                <span class="text-xs text-[#8C7E71]">${window.SY.escapeHtml(b.read_time)}</span>
              </div>
            </a>`
            )
            .join('');
        }
      } catch (err) {
        detailMount.innerHTML = `<div class="text-center py-12"><h1 class="font-display text-3xl font-bold mb-3">Article Not Found</h1><a href="/blogs" class="text-[#C84B24] font-bold">Back to Blogs</a></div>`;
      }
    }
  });
})();
