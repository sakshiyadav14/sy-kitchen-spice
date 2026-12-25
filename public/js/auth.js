/* SY — Kitchen & Spice | Login, Register & Profile Pages */
(function () {
  document.addEventListener('DOMContentLoaded', async () => {
    // Login Page
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
      const errBox = document.getElementById('login-error');
      const submitBtn = loginForm.querySelector('button[type="submit"]');
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        errBox.classList.add('hidden');
        submitBtn.disabled = true;
        try {
          const { user, message } = await window.SY.api('/api/auth/login', {
            method: 'POST',
            body: {
              email: document.getElementById('login-email').value.trim(),
              password: document.getElementById('login-password').value
            }
          });
          window.SY.user = user;
          window.SY.toast(message || 'Signed in!', 'success');
          const next = new URLSearchParams(window.location.search).get('next');
          setTimeout(() => {
            if (next && next.startsWith('/')) window.location.href = next;
            else if (user.role === 'admin') window.location.href = '/admin';
            else window.location.href = '/';
          }, 400);
        } catch (err) {
          errBox.textContent = err.message;
          errBox.classList.remove('hidden');
          submitBtn.disabled = false;
        }
      });
    }

    // Register Page
    const regForm = document.getElementById('register-form');
    if (regForm) {
      const phoneInput = document.getElementById('reg-phone');
      const errBox = document.getElementById('register-error');
      const submitBtn = regForm.querySelector('button[type="submit"]');
      window.SY.bindPhoneInput(phoneInput);

      regForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        errBox.classList.add('hidden');
        const phone = phoneInput.value.replace(/\D/g, '').slice(0, 10);
        if (!/^\d{10}$/.test(phone)) {
          errBox.textContent = 'Contact number must be exactly 10 digits.';
          errBox.classList.remove('hidden');
          return;
        }

        submitBtn.disabled = true;
        try {
          const { user, message } = await window.SY.api('/api/auth/register', {
            method: 'POST',
            body: {
              name: document.getElementById('reg-name').value.trim(),
              email: document.getElementById('reg-email').value.trim(),
              phone,
              address: document.getElementById('reg-address').value.trim(),
              password: document.getElementById('reg-password').value
            }
          });
          window.SY.user = user;
          window.SY.toast(message || 'Account created!', 'success');
          setTimeout(() => { window.location.href = '/'; }, 450);
        } catch (err) {
          errBox.textContent = err.message;
          errBox.classList.remove('hidden');
          submitBtn.disabled = false;
        }
      });
    }

    // Profile Page
    const profileForm = document.getElementById('profile-form');
    if (profileForm) {
      const user = await window.SY.fetchCurrentUser();
      if (!user) {
        window.location.href = '/login?next=/profile';
        return;
      }
      const nameInput = document.getElementById('prof-name');
      const emailInput = document.getElementById('prof-email');
      const phoneInput = document.getElementById('prof-phone');
      const addrInput = document.getElementById('prof-address');
      const roleBadge = document.getElementById('prof-role');

      window.SY.bindPhoneInput(phoneInput);
      nameInput.value = user.name;
      emailInput.value = user.email;
      phoneInput.value = user.phone;
      addrInput.value = user.address;
      if (roleBadge) roleBadge.textContent = user.role === 'admin' ? 'Administrator' : 'Member';

      profileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const res = await window.SY.api('/api/auth/profile', {
            method: 'PUT',
            body: {
              name: nameInput.value.trim(),
              phone: phoneInput.value.replace(/\D/g, '').slice(0, 10),
              address: addrInput.value.trim()
            }
          });
          window.SY.user = res.user;
          window.dispatchEvent(new CustomEvent('sy:auth-change', { detail: res.user }));
          window.SY.toast('Profile saved!', 'success');
        } catch (err) {
          window.SY.toast(err.message, 'error');
        }
      });
    }
  });
})();
