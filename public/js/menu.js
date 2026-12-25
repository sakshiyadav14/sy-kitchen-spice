/* SY — Kitchen & Spice | Menu Page Filtering & Search */
(function () {
  document.addEventListener('DOMContentLoaded', async () => {
    const grid = document.getElementById('menu-grid');
    const countLabel = document.getElementById('menu-count');
    const searchInput = document.getElementById('menu-search');
    const tabs = document.querySelectorAll('[data-category-tab]');
    const dietBtns = document.querySelectorAll('[data-diet-filter]');

    const params = new URLSearchParams(window.location.search);
    let activeCategory = (params.get('category') || 'all').toLowerCase();
    let activeDiet = 'all';
    let searchTerm = params.get('q') || '';
    if (searchInput && searchTerm) searchInput.value = searchTerm;

    let allDishes = [];

    function setActiveTabUI() {
      tabs.forEach((btn) => {
        const isMatch = btn.dataset.categoryTab === activeCategory;
        btn.className = isMatch
          ? 'px-5 py-2.5 rounded-full text-sm font-bold bg-[#14110F] text-[#F8D27A] shadow-md transition cursor-pointer whitespace-nowrap'
          : 'px-5 py-2.5 rounded-full text-sm font-semibold bg-white text-[#5C5148] border border-[#E5DBCE] hover:border-[#C84B24] hover:text-[#C84B24] transition cursor-pointer whitespace-nowrap';
      });
      dietBtns.forEach((btn) => {
        const isMatch = btn.dataset.dietFilter === activeDiet;
        btn.className = isMatch
          ? 'px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#C84B24] text-white transition cursor-pointer'
          : 'px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white text-[#5C5148] border border-[#E5DBCE] hover:border-[#C84B24] transition cursor-pointer';
      });
    }

    function renderFiltered() {
      const q = searchTerm.trim().toLowerCase();
      const filtered = allDishes.filter((d) => {
        if (activeCategory !== 'all' && d.category !== activeCategory) return false;
        if (activeDiet === 'veg' && !d.is_veg) return false;
        if (activeDiet === 'non-veg' && d.is_veg) return false;
        if (activeDiet === 'special' && !d.is_special) return false;
        if (
          q &&
          !d.name.toLowerCase().includes(q) &&
          !d.description.toLowerCase().includes(q) &&
          !d.category.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });

      if (countLabel) {
        countLabel.textContent = `${filtered.length} ${filtered.length === 1 ? 'dish' : 'dishes'} available`;
      }

      if (!filtered.length) {
        grid.innerHTML = `
          <div class="col-span-full text-center py-16 bg-white rounded-3xl border border-[#EAE2D6]">
            <p class="font-display text-2xl font-bold text-[#1A1512] mb-2">No dishes matched</p>
            <p class="text-sm text-[#6E635A] mb-5">Try clearing your search or switching categories.</p>
            <button type="button" id="reset-menu-btn" class="px-5 py-2.5 rounded-full bg-[#C84B24] text-white text-sm font-bold">Reset Filters</button>
          </div>`;
        document.getElementById('reset-menu-btn')?.addEventListener('click', () => {
          activeCategory = 'all';
          activeDiet = 'all';
          searchTerm = '';
          if (searchInput) searchInput.value = '';
          setActiveTabUI();
          renderFiltered();
        });
        return;
      }

      grid.innerHTML = filtered.map((d, i) => window.SYUI.renderDishCard(d, i)).join('');
      window.SY.initReveal();
    }

    tabs.forEach((btn) =>
      btn.addEventListener('click', () => {
        activeCategory = btn.dataset.categoryTab;
        const url = new URL(window.location.href);
        if (activeCategory === 'all') url.searchParams.delete('category');
        else url.searchParams.set('category', activeCategory);
        window.history.replaceState({}, '', url);
        setActiveTabUI();
        renderFiltered();
      })
    );

    dietBtns.forEach((btn) =>
      btn.addEventListener('click', () => {
        activeDiet = btn.dataset.dietFilter;
        setActiveTabUI();
        renderFiltered();
      })
    );

    searchInput?.addEventListener('input', (e) => {
      searchTerm = e.target.value;
      renderFiltered();
    });

    setActiveTabUI();
    try {
      const { items } = await window.SY.api('/api/menu');
      allDishes = items || [];
      renderFiltered();
    } catch (err) {
      grid.innerHTML = `<div class="col-span-full text-center py-12 text-red-600">${window.SY.escapeHtml(err.message)}</div>`;
    }
  });
})();
