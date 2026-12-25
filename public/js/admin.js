/* SY — Kitchen & Spice | Admin Dashboard */
(function () {
  const STATUSES = ['Confirmed', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled'];
  const IMAGE_PRESETS = [
    { label: 'Paneer Butter Masala', val: '/images/paneer-butter-masala.jpg' },
    { label: 'Malai Paneer', val: '/images/malai-paneer.jpg' },
    { label: 'Palak Paneer', val: '/images/palak-paneer.jpg' },
    { label: 'Butter Chicken', val: '/images/butter-chicken.jpg' },
    { label: 'Chicken Handi', val: '/images/chicken-handi.jpg' },
    { label: 'Chicken Biryani', val: '/images/biryani.jpg' },
    { label: 'Butter Naan Basket', val: '/images/butter-naan.jpg' },
    { label: 'Garlic Naan', val: '/images/garlic-naan.jpg' }
  ];

  document.addEventListener('DOMContentLoaded', async () => {
    const gateEl = document.getElementById('admin-gate');
    const appEl = document.getElementById('admin-app');

    const user = await window.SY.fetchCurrentUser();
    if (!user || user.role !== 'admin') {
      gateEl.classList.remove('hidden');
      appEl.classList.add('hidden');
      return;
    }

    gateEl.classList.add('hidden');
    appEl.classList.remove('hidden');

    const tabBtns = document.querySelectorAll('[data-admin-tab]');
    const panels = document.querySelectorAll('[data-admin-panel]');

    function switchTab(tab) {
      tabBtns.forEach((b) => {
        const active = b.dataset.adminTab === tab;
        b.className = active
          ? 'px-5 py-2.5 rounded-full text-sm font-bold bg-[#14110F] text-[#F8D27A] transition cursor-pointer'
          : 'px-5 py-2.5 rounded-full text-sm font-semibold bg-white border border-[#E5DBCE] text-[#5C5148] hover:border-[#C84B24] transition cursor-pointer';
      });
      panels.forEach((p) => p.classList.toggle('hidden', p.dataset.adminPanel !== tab));
    }

    tabBtns.forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.adminTab)));

    async function loadStats() {
      const { stats, topDishes } = await window.SY.api('/api/admin/stats');
      document.getElementById('kpi-revenue').textContent = window.SY.formatINR(stats.revenue);
      document.getElementById('kpi-orders').textContent = stats.totalOrders;
      document.getElementById('kpi-active').textContent = stats.activeOrders;
      document.getElementById('kpi-users').textContent = stats.totalUsers;
      document.getElementById('kpi-dishes').textContent = stats.totalDishes;

      const topEl = document.getElementById('top-dishes-list');
      if (topEl) {
        topEl.innerHTML = topDishes.length
          ? topDishes
              .map(
                (d, i) => `
              <li class="flex items-center justify-between py-2.5 border-b border-[#F0E8DC] last:border-0 text-sm">
                <span class="font-semibold text-[#1A1512]">${i + 1}. ${window.SY.escapeHtml(d.item_name)}</span>
                <span class="text-[#6E635A]">${d.qty} sold · <strong class="text-[#C84B24]">${window.SY.formatINR(d.sales)}</strong></span>
              </li>`
              )
              .join('')
          : `<p class="text-sm text-[#8C7E71] py-4">Orders placed will populate top-selling dishes here.</p>`;
      }
    }

    async function loadOrders() {
      const tbody = document.getElementById('admin-orders-body');
      const { orders } = await window.SY.api('/api/admin/orders');
      if (!orders.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="py-10 text-center text-[#8C7E71]">No orders yet. Place a test order from the menu to see it here live!</td></tr>`;
        return;
      }
      tbody.innerHTML = orders
        .map(
          (o) => `
        <tr class="border-b border-[#F0E8DC] hover:bg-[#FBF8F3] transition">
          <td class="px-4 py-3.5 font-mono-code text-xs font-bold text-[#14110F] whitespace-nowrap">${window.SY.escapeHtml(o.order_code)}</td>
          <td class="px-4 py-3.5">
            <p class="font-semibold text-sm text-[#1A1512]">${window.SY.escapeHtml(o.customer_name)}</p>
            <p class="text-xs text-[#8C7E71]">${window.SY.escapeHtml(o.customer_phone)}</p>
          </td>
          <td class="px-4 py-3.5 text-xs text-[#5C5148] max-w-xs">${window.SY.escapeHtml(o.items.map((i) => `${i.item_name} ×${i.quantity}`).join(', '))}</td>
          <td class="px-4 py-3.5 font-bold text-sm text-[#C84B24] whitespace-nowrap">${window.SY.formatINR(o.total_amount)}<span class="block text-[11px] font-normal text-[#8C7E71]">${window.SY.escapeHtml(o.payment_method)}</span></td>
          <td class="px-4 py-3.5 whitespace-nowrap">
            <select data-order-status="${o.id}" class="px-3 py-1.5 rounded-xl border border-[#E5DBCE] bg-white text-xs font-bold">
              ${STATUSES.map((s) => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </td>
          <td class="px-4 py-3.5 text-xs text-[#8C7E71] whitespace-nowrap">${window.SY.formatDate(o.created_at)}</td>
        </tr>`
        )
        .join('');

      tbody.querySelectorAll('[data-order-status]').forEach((sel) =>
        sel.addEventListener('change', async () => {
          try {
            await window.SY.api(`/api/admin/orders/${sel.dataset.orderStatus}/status`, {
              method: 'PATCH',
              body: { status: sel.value }
            });
            window.SY.toast(`Order updated to ${sel.value}`, 'success');
            loadStats();
          } catch (err) {
            window.SY.toast(err.message, 'error');
          }
        })
      );
    }

    async function loadMenu() {
      const tbody = document.getElementById('admin-menu-body');
      const { items } = await window.SY.api('/api/admin/menu');
      tbody.innerHTML = items
        .map(
          (d) => `
        <tr class="border-b border-[#F0E8DC] hover:bg-[#FBF8F3] transition">
          <td class="px-4 py-3 flex items-center gap-3">
            <img src="${window.SY.escapeHtml(d.image_url)}" alt="${window.SY.escapeHtml(d.name)}" class="w-11 h-11 rounded-xl object-cover shrink-0 border border-[#EAE2D6]" />
            <div>
              <p class="font-bold text-sm text-[#1A1512]">${window.SY.escapeHtml(d.name)}</p>
              <p class="text-[11px] uppercase tracking-wider text-[#8C7E71]">${window.SY.escapeHtml(d.category)} · ${d.is_veg ? 'Veg' : 'Non-Veg'}</p>
            </div>
          </td>
          <td class="px-4 py-3 font-bold text-sm">${window.SY.formatINR(d.price)}</td>
          <td class="px-4 py-3 text-xs">
            ${d.is_special ? '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold mr-1">Special</span>' : ''}
            ${d.is_popular ? '<span class="px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 font-bold">Popular</span>' : ''}
          </td>
          <td class="px-4 py-3">
            <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${d.in_stock ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}">${d.in_stock ? 'In Stock' : 'Sold Out'}</span>
          </td>
          <td class="px-4 py-3 text-right whitespace-nowrap">
            <button type="button" data-toggle-stock="${d.id}" data-val="${d.in_stock ? 0 : 1}" class="px-3 py-1 rounded-full border border-[#E5DBCE] hover:border-[#14110F] text-xs font-semibold mr-1 cursor-pointer">${d.in_stock ? 'Hide' : 'Show'}</button>
            <button type="button" data-del-dish="${d.id}" class="px-3 py-1 rounded-full bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold cursor-pointer">Delete</button>
          </td>
        </tr>`
        )
        .join('');

      tbody.querySelectorAll('[data-toggle-stock]').forEach((btn) =>
        btn.addEventListener('click', async () => {
          try {
            await window.SY.api(`/api/admin/menu/${btn.dataset.toggleStock}`, {
              method: 'PUT',
              body: { in_stock: Number(btn.dataset.val) }
            });
            window.SY.toast('Availability updated', 'success');
            loadMenu();
          } catch (err) {
            window.SY.toast(err.message, 'error');
          }
        })
      );

      tbody.querySelectorAll('[data-del-dish]').forEach((btn) =>
        btn.addEventListener('click', async () => {
          if (!confirm('Delete this dish from the menu?')) return;
          try {
            await window.SY.api(`/api/admin/menu/${btn.dataset.delDish}`, { method: 'DELETE' });
            window.SY.toast('Dish deleted', 'info');
            loadMenu();
            loadStats();
          } catch (err) {
            window.SY.toast(err.message, 'error');
          }
        })
      );
    }

    async function loadUsers() {
      const tbody = document.getElementById('admin-users-body');
      const { users } = await window.SY.api('/api/admin/users');
      tbody.innerHTML = users
        .map(
          (u) => `
        <tr class="border-b border-[#F0E8DC] hover:bg-[#FBF8F3] transition">
          <td class="px-4 py-3 font-bold text-sm text-[#1A1512]">${window.SY.escapeHtml(u.name)}</td>
          <td class="px-4 py-3 text-sm text-[#5C5148]">${window.SY.escapeHtml(u.email)}</td>
          <td class="px-4 py-3 font-mono-code text-xs">${window.SY.escapeHtml(u.phone)}</td>
          <td class="px-4 py-3 text-xs text-[#6E635A] max-w-xs truncate">${window.SY.escapeHtml(u.address)}</td>
          <td class="px-4 py-3"><span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${u.role === 'admin' ? 'bg-[#14110F] text-[#F8D27A]' : 'bg-[#F4EEE4] text-[#5C5148]'}">${window.SY.escapeHtml(u.role)}</span></td>
          <td class="px-4 py-3 font-bold text-sm text-center">${u.order_count}</td>
        </tr>`
        )
        .join('');
    }

    // Populate image preset dropdown
    const imgSelect = document.getElementById('dish-image');
    if (imgSelect) {
      imgSelect.innerHTML = IMAGE_PRESETS.map((p) => `<option value="${p.val}">${p.label}</option>`).join('');
    }

    // Add dish form
    document.getElementById('add-dish-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await window.SY.api('/api/admin/menu', {
          method: 'POST',
          body: {
            name: document.getElementById('dish-name').value.trim(),
            category: document.getElementById('dish-category').value,
            is_veg: document.getElementById('dish-veg').value === '1',
            price: Number(document.getElementById('dish-price').value),
            spice_level: document.getElementById('dish-spice').value,
            image_url: document.getElementById('dish-image').value,
            description: document.getElementById('dish-desc').value.trim(),
            is_special: document.getElementById('dish-special').checked,
            is_popular: document.getElementById('dish-popular').checked
          }
        });
        e.target.reset();
        window.SY.toast('New dish published to menu!', 'success');
        loadMenu();
        loadStats();
      } catch (err) {
        window.SY.toast(err.message, 'error');
      }
    });

    switchTab('orders');
    await Promise.all([loadStats(), loadOrders(), loadMenu(), loadUsers()]);
  });
})();
