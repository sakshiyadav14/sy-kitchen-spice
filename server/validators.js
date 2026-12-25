'use strict';

const ALLOWED_CATEGORIES = new Set(['veg', 'non-veg', 'roti', 'starters']);
const ALLOWED_PAYMENT_METHODS = new Set(['UPI', 'COD', 'CARD']);
const ALLOWED_ORDER_STATUSES = new Set([
  'Confirmed',
  'Preparing',
  'Out for Delivery',
  'Delivered',
  'Cancelled'
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_DIGITS_RE = /^\d{10}$/;
const UPI_RE = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;

function cleanText(value, maxLen = 250) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function normalizePhone(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return String(value).replace(/\D/g, '');
}

function validateRegister(payload) {
  const name = cleanText(payload.name, 80);
  const email = cleanText(payload.email, 120).toLowerCase();
  const phone = normalizePhone(payload.phone);
  const address = cleanText(payload.address, 400);
  const password = typeof payload.password === 'string' ? payload.password : '';

  const errors = [];
  if (name.length < 2) errors.push('Full name must be at least 2 characters.');
  if (!EMAIL_RE.test(email)) errors.push('Please enter a valid email address.');
  if (!PHONE_DIGITS_RE.test(phone)) {
    errors.push('Contact number must be exactly 10 digits.');
  }
  if (address.length < 6) errors.push('Please enter a complete delivery address.');
  if (password.length < 6) errors.push('Password must be at least 6 characters long.');

  return { errors, data: { name, email, phone, address, password } };
}

function validateLogin(payload) {
  const email = cleanText(payload.email, 120).toLowerCase();
  const password = typeof payload.password === 'string' ? payload.password : '';
  const errors = [];
  if (!EMAIL_RE.test(email)) errors.push('Please enter a valid email address.');
  if (!password) errors.push('Password is required.');
  return { errors, data: { email, password } };
}

function validateProfileUpdate(payload) {
  const name = cleanText(payload.name, 80);
  const phone = normalizePhone(payload.phone);
  const address = cleanText(payload.address, 400);
  const errors = [];
  if (name.length < 2) errors.push('Name must be at least 2 characters.');
  if (!PHONE_DIGITS_RE.test(phone)) errors.push('Contact number must be exactly 10 digits.');
  if (address.length < 6) errors.push('Please enter a complete delivery address.');
  return { errors, data: { name, phone, address } };
}

function validateOrder(payload) {
  const customerName = cleanText(payload.customerName, 80);
  const customerPhone = normalizePhone(payload.customerPhone);
  const deliveryAddress = cleanText(payload.deliveryAddress, 500);
  const notes = cleanText(payload.notes || '', 300);
  const paymentMethod = cleanText(payload.paymentMethod || '', 10).toUpperCase();
  const promoCode = cleanText(payload.promoCode || '', 30).toUpperCase();
  const paymentDetails = payload.paymentDetails || {};
  const items = Array.isArray(payload.items) ? payload.items : [];

  const errors = [];
  if (customerName.length < 2) errors.push('Customer name is required.');
  if (!PHONE_DIGITS_RE.test(customerPhone)) {
    errors.push('Phone number must be exactly 10 digits.');
  }
  if (deliveryAddress.length < 8) errors.push('Please enter a valid delivery address.');
  if (!ALLOWED_PAYMENT_METHODS.has(paymentMethod)) {
    errors.push('Please choose a valid payment method (UPI, COD, or Card).');
  }
  if (items.length === 0) {
    errors.push('Your cart is empty. Add at least one dish to place an order.');
  }
  if (items.length > 50) {
    errors.push('Too many distinct items in one order.');
  }

  const normalizedItems = [];
  for (const raw of items) {
    const id = Number(raw.id);
    const quantity = Number(raw.quantity);
    if (!Number.isInteger(id) || id <= 0) {
      errors.push('Invalid menu item detected in cart.');
      break;
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 30) {
      errors.push('Item quantity must be between 1 and 30.');
      break;
    }
    normalizedItems.push({ id, quantity });
  }

  let paymentRef = '';
  let paymentStatus = 'Cash on Delivery';

  if (paymentMethod === 'UPI') {
    const upiId = cleanText(paymentDetails.upiId || '', 120);
    if (!UPI_RE.test(upiId)) {
      errors.push('Please enter a valid UPI ID (example: name@upi).');
    } else {
      paymentRef = `UPI-${upiId}`;
      paymentStatus = 'Paid';
    }
  } else if (paymentMethod === 'CARD') {
    const cardNumber = normalizePhone(paymentDetails.cardNumber || '');
    const cardName = cleanText(paymentDetails.cardName || '', 80);
    const expiry = cleanText(paymentDetails.expiry || '', 7);
    const cvv = normalizePhone(paymentDetails.cvv || '');
    if (cardNumber.length < 13 || cardNumber.length > 19) {
      errors.push('Please enter a valid card number.');
    }
    if (cardName.length < 2) {
      errors.push('Cardholder name is required.');
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) {
      errors.push('Card expiry must be in MM/YY format.');
    }
    if (cvv.length < 3 || cvv.length > 4) {
      errors.push('CVV must be 3 or 4 digits.');
    }
    if (errors.length === 0) {
      // Never store raw card number or CVV — only masked last 4 digits
      paymentRef = `CARD-XXXX-${cardNumber.slice(-4)}`;
      paymentStatus = 'Paid';
    }
  }

  return {
    errors,
    data: {
      customerName,
      customerPhone,
      deliveryAddress,
      notes,
      paymentMethod,
      paymentStatus,
      paymentRef,
      promoCode,
      items: normalizedItems
    }
  };
}

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function validateMenuItem(payload, isUpdate = false) {
  const name = cleanText(payload.name, 90);
  const category = cleanText(payload.category, 20).toLowerCase();
  const description = cleanText(payload.description, 260);
  const longDescription = cleanText(payload.long_description || description, 1200);
  const price = Number(payload.price);
  const imageUrl = cleanText(payload.image_url || '/images/paneer-butter-masala.png', 250);
  const isVeg = payload.is_veg === true || payload.is_veg === 1 || payload.is_veg === '1' || payload.is_veg === 'true';
  const isSpecial = payload.is_special === true || payload.is_special === 1 || payload.is_special === '1' || payload.is_special === 'true';
  const isPopular = payload.is_popular === true || payload.is_popular === 1 || payload.is_popular === '1' || payload.is_popular === 'true';
  const inStock = payload.in_stock === undefined
    ? true
    : (payload.in_stock === true || payload.in_stock === 1 || payload.in_stock === '1' || payload.in_stock === 'true');
  const prepTime = cleanText(payload.prep_time || '20-25 min', 30);
  const spiceLevel = cleanText(payload.spice_level || 'Medium', 20);
  const rating = Math.min(5, Math.max(1, Number(payload.rating) || 4.7));
  const calories = Math.min(3000, Math.max(20, Math.round(Number(payload.calories) || 320)));

  const errors = [];
  if (!isUpdate || payload.name !== undefined) {
    if (name.length < 2) errors.push('Dish name must be at least 2 characters.');
  }
  if (!isUpdate || payload.category !== undefined) {
    if (!ALLOWED_CATEGORIES.has(category)) {
      errors.push('Category must be veg, non-veg, roti, or starters.');
    }
  }
  if (!isUpdate || payload.description !== undefined) {
    if (description.length < 5) errors.push('Short description is required.');
  }
  if (!isUpdate || payload.price !== undefined) {
    if (!Number.isFinite(price) || price <= 0 || price > 10000) {
      errors.push('Price must be between 1 and 10000.');
    }
  }
  if (!imageUrl.startsWith('/') && !imageUrl.startsWith('https://') && !imageUrl.startsWith('http://')) {
    errors.push('Image URL must be a valid relative or HTTP(S) path.');
  }

  return {
    errors,
    data: {
      name,
      slug: slugify(payload.slug || name),
      category,
      is_veg: isVeg ? 1 : 0,
      description,
      long_description: longDescription,
      price: Math.round(price * 100) / 100,
      image_url: imageUrl,
      rating: Math.round(rating * 10) / 10,
      prep_time: prepTime,
      spice_level: spiceLevel,
      calories,
      is_special: isSpecial ? 1 : 0,
      is_popular: isPopular ? 1 : 0,
      in_stock: inStock ? 1 : 0
    }
  };
}

module.exports = {
  ALLOWED_CATEGORIES,
  ALLOWED_PAYMENT_METHODS,
  ALLOWED_ORDER_STATUSES,
  cleanText,
  normalizePhone,
  slugify,
  validateRegister,
  validateLogin,
  validateProfileUpdate,
  validateOrder,
  validateMenuItem
};
