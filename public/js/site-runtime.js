(function siteRuntime() {
  const CART_KEY = 'grapjs_cart_v1';

  const getCurrency = () => document.body.getAttribute('data-currency') || 'USD';
  const getCartBehavior = () => document.body.getAttribute('data-cart-behavior') || 'persistent';
  const getCheckoutMode = () => document.body.getAttribute('data-checkout-mode') || 'auto';
  const getStorage = () => (getCartBehavior() === 'session' ? window.sessionStorage : window.localStorage);

  const money = (value) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: getCurrency() }).format(Number(value || 0));

  const readCart = () => {
    try {
      const parsed = JSON.parse(getStorage().getItem(CART_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  };

  const writeCart = (items) => {
    getStorage().setItem(CART_KEY, JSON.stringify(items));
  };

  const cartCount = (items) => items.reduce((sum, item) => sum + Number(item.qty || 0), 0);

  const cartSubtotal = (items) =>
    items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0), 0);

  const updateCartBadges = () => {
    const items = readCart();
    const count = cartCount(items);
    document.querySelectorAll('.js-cart-count').forEach((el) => {
      el.textContent = String(count);
    });
  };

  const renderCartAreas = () => {
    const items = readCart();
    const subtotal = cartSubtotal(items);

    document.querySelectorAll('.js-cart').forEach((cartRoot) => {
      const listEl = cartRoot.querySelector('.js-cart-items');
      const subtotalEl = cartRoot.querySelector('.js-cart-subtotal');
      const totalEl = cartRoot.querySelector('.js-cart-total');

      if (listEl) {
        if (!items.length) {
          listEl.innerHTML = '<p style="margin:0;color:#6b7280;">Your cart is empty.</p>';
        } else {
          listEl.innerHTML = items
            .map(
              (item) => `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #e5e7eb;">
                <div>
                  <strong>${item.name}</strong>
                  <p style="margin:0;color:#6b7280;">${money(item.price)} x ${item.qty}</p>
                </div>
                <div style="display:flex;gap:6px;align-items:center;">
                  <button type="button" data-cart-decrease="${item.id}" style="padding:5px 8px;">-</button>
                  <button type="button" data-cart-increase="${item.id}" style="padding:5px 8px;">+</button>
                  <button type="button" data-cart-remove="${item.id}" style="padding:5px 8px;">Remove</button>
                </div>
              </div>`
            )
            .join('');
        }
      }

      if (subtotalEl) subtotalEl.textContent = money(subtotal);
      if (totalEl) totalEl.textContent = money(subtotal);
    });
  };

  const addToCart = (product) => {
    const items = readCart();
    const existing = items.find((item) => item.id === product.id);
    if (existing) {
      existing.qty += 1;
    } else {
      items.push({ ...product, qty: 1 });
    }
    writeCart(items);
    updateCartBadges();
    renderCartAreas();
  };

  const updateCartItem = (id, nextQty) => {
    const items = readCart();
    const target = items.find((item) => item.id === id);
    if (!target) return;
    if (nextQty <= 0) {
      const filtered = items.filter((item) => item.id !== id);
      writeCart(filtered);
    } else {
      target.qty = nextQty;
      writeCart(items);
    }
    updateCartBadges();
    renderCartAreas();
  };

  const removeCartItem = (id) => {
    writeCart(readCart().filter((item) => item.id !== id));
    updateCartBadges();
    renderCartAreas();
  };

  const setFormStatus = (form, text, isError) => {
    const statusEl = form.querySelector('.js-form-status');
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.style.color = isError ? '#b42318' : '#047857';
  };

  const bindContactForms = () => {
    document.querySelectorAll('form.js-contact-form').forEach((form) => {
      if (form.dataset.bound === '1') return;
      form.dataset.bound = '1';

      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        setFormStatus(form, 'Sending...', false);

        const formData = new FormData(form);
        const payload = {
          name: String(formData.get('name') || ''),
          email: String(formData.get('email') || ''),
          subject: String(formData.get('subject') || ''),
          message: String(formData.get('message') || ''),
          pageUrl: window.location.href,
        };

        try {
          const res = await fetch('/api/public/forms/contact', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const body = await res.json().catch(() => ({}));
          if (!res.ok) {
            throw new Error(body.error || 'Submission failed');
          }
          form.reset();
          setFormStatus(form, body.message || 'Message sent.', false);
        } catch (err) {
          setFormStatus(form, err.message || 'Unable to submit form', true);
        }
      });
    });
  };

  const bindCheckoutForms = () => {
    document.querySelectorAll('form.js-checkout-form').forEach((form) => {
      if (form.dataset.bound === '1') return;
      form.dataset.bound = '1';

      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const items = readCart();
        if (!items.length) {
          setFormStatus(form, 'Your cart is empty.', true);
          return;
        }

        const formData = new FormData(form);
        const submitter = event.submitter;
        let checkoutMode =
          (submitter && submitter.getAttribute('data-checkout-mode')) ||
          form.getAttribute('data-payment-mode') ||
          'capture';
        const pageCheckoutMode = getCheckoutMode();
        if (pageCheckoutMode === 'manual') checkoutMode = 'capture';
        if (pageCheckoutMode === 'stripe') checkoutMode = 'stripe';
        const payload = {
          customerName: String(formData.get('customerName') || ''),
          customerEmail: String(formData.get('customerEmail') || ''),
          notes: String(formData.get('notes') || ''),
          items,
        };

        try {
          if (checkoutMode === 'stripe') {
            setFormStatus(form, 'Redirecting to secure card checkout...', false);
            const stripeRes = await fetch('/api/public/checkout/session', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            });
            const stripeBody = await stripeRes.json().catch(() => ({}));
            if (!stripeRes.ok) {
              throw new Error(stripeBody.error || 'Stripe checkout failed');
            }
            if (!stripeBody.checkoutUrl) {
              throw new Error('Stripe did not return a checkout URL');
            }
            window.location.href = stripeBody.checkoutUrl;
            return;
          }

          setFormStatus(form, 'Placing order...', false);
          const res = await fetch('/api/public/checkout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const body = await res.json().catch(() => ({}));
          if (!res.ok) {
            throw new Error(body.error || 'Checkout failed');
          }

          writeCart([]);
          updateCartBadges();
          renderCartAreas();
          form.reset();
          setFormStatus(form, body.message || 'Order placed.', false);
        } catch (err) {
          setFormStatus(form, err.message || 'Unable to place order', true);
        }
      });
    });
  };

  const initTabs = () => {
    document.querySelectorAll('[data-tabs]').forEach((tabsRoot) => {
      if (tabsRoot.dataset.bound === '1') return;
      tabsRoot.dataset.bound = '1';

      const buttons = Array.from(tabsRoot.querySelectorAll('[data-tab-target]'));
      const panels = Array.from(tabsRoot.querySelectorAll('[data-tab-panel]'));
      if (!buttons.length || !panels.length) return;

      const activate = (target) => {
        buttons.forEach((button) => {
          const active = button.getAttribute('data-tab-target') === target;
          button.setAttribute('aria-selected', active ? 'true' : 'false');
          button.style.background = active ? '#dbeafe' : '#ffffff';
          button.style.borderColor = active ? '#2563eb' : '#d1d5db';
          button.style.color = active ? '#1e3a8a' : '#111827';
        });

        panels.forEach((panel) => {
          const active = panel.getAttribute('data-tab-panel') === target;
          panel.style.display = active ? 'block' : 'none';
        });
      };

      buttons.forEach((button) => {
        button.addEventListener('click', () => activate(button.getAttribute('data-tab-target')));
      });

      activate(buttons[0].getAttribute('data-tab-target'));
    });
  };

  const initAddToCartButtons = () => {
    document.querySelectorAll('[data-add-to-cart]').forEach((button) => {
      if (button.dataset.bound === '1') return;
      button.dataset.bound = '1';
      button.addEventListener('click', () => {
        const id = button.getAttribute('data-product-id') || '';
        const name = button.getAttribute('data-product-name') || 'Product';
        const price = Number(button.getAttribute('data-product-price') || 0);
        if (!id || !price) return;
        addToCart({ id, name, price });
      });
    });
  };

  const initCartControls = () => {
    if (document.body.dataset.cartControlsBound === '1') return;
    document.body.dataset.cartControlsBound = '1';

    document.addEventListener('click', (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;

      const removeId = target.getAttribute('data-cart-remove');
      if (removeId) {
        removeCartItem(removeId);
        return;
      }

      const increaseId = target.getAttribute('data-cart-increase');
      if (increaseId) {
        const item = readCart().find((it) => it.id === increaseId);
        if (item) updateCartItem(increaseId, Number(item.qty || 0) + 1);
        return;
      }

      const decreaseId = target.getAttribute('data-cart-decrease');
      if (decreaseId) {
        const item = readCart().find((it) => it.id === decreaseId);
        if (item) updateCartItem(decreaseId, Number(item.qty || 0) - 1);
      }
    });
  };

  const init = () => {
    initTabs();
    initAddToCartButtons();
    initCartControls();
    bindContactForms();
    bindCheckoutForms();
    updateCartBadges();
    renderCartAreas();
    const pageCheckoutMode = getCheckoutMode();
    if (pageCheckoutMode === 'manual' || pageCheckoutMode === 'stripe') {
      document.querySelectorAll('form.js-checkout-form').forEach((form) => {
        form.setAttribute('data-payment-mode', pageCheckoutMode === 'manual' ? 'capture' : 'stripe');
        form.querySelectorAll('[data-checkout-mode]').forEach((btn) => {
          const mode = btn.getAttribute('data-checkout-mode');
          btn.style.display = mode === (pageCheckoutMode === 'manual' ? 'capture' : 'stripe') ? '' : 'none';
        });
      });
    }

    const observer = new MutationObserver(() => {
      initTabs();
      initAddToCartButtons();
      bindContactForms();
      bindCheckoutForms();
      updateCartBadges();
      renderCartAreas();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
