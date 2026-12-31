/* Harbor & Pine demo store — client app (no dependencies). */
(function () {
  'use strict';
  const CFG = window.STORE_CONFIG;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const url = (p) => CFG.base + p.replace(/^\//, '');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  const PRODUCTS = JSON.parse($('#products-data').textContent);
  const byId = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));
  const bySku = {};
  PRODUCTS.forEach((p) => p.variants.forEach((v) => (bySku[v.sku] = { p, v })));

  // ── Currency ──
  let currency = store.get('hp_currency', 'USD');
  if (!CFG.currencies[currency]) currency = 'USD';
  const fmt = (usd) => {
    const c = CFG.currencies[currency];
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(usd * c.rate);
  };
  const moneyHtml = (usd) => `<span class="money" data-usd="${usd}">${fmt(usd)}</span>`;
  function renderMoney(root = document) { $$('.money[data-usd]', root).forEach((el) => (el.textContent = fmt(+el.dataset.usd))); }

  // ── Analytics / events ──
  function track(event, ecommerce, extra) {
    window.dataLayer.push({ ecommerce: null });
    window.dataLayer.push({ event, ...(ecommerce ? { ecommerce } : {}), ...(extra || {}) });
    logEvent('dataLayer', event, ecommerce || extra);
  }
  function emit(name, detail) { document.dispatchEvent(new CustomEvent('store:' + name, { detail })); logEvent('DOM', 'store:' + name, detail); }
  const item = (p, v, qty = 1, extra = {}) => ({ item_id: v ? v.sku : p.id, item_name: p.name, item_brand: CFG.storeName, item_category: p.category, item_variant: v && v.key ? v.title : undefined, price: v ? v.price : p.price, quantity: qty, currency: 'USD', ...extra });
  function logEvent(src, name, data) {
    const log = $('[data-event-log]'); if (!log) return;
    const li = document.createElement('li');
    li.textContent = `${new Date().toLocaleTimeString()} [${src}] ${name} ${data ? JSON.stringify(data).slice(0, 300) : ''}`;
    log.prepend(li);
  }

  // ── Toast ──
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = msg;
    $('[data-toasts]').append(t); setTimeout(() => t.remove(), 3200);
  }

  // ── Cart ──
  let cart = store.get('hp_cart', { items: [], code: null, giftWrap: false, note: '' });
  const saveCart = () => { store.set('hp_cart', cart); renderCart(); emit('cart-updated', getCart()); };
  function lines() {
    return cart.items.map((it) => { const f = bySku[it.sku]; return f ? { ...it, p: f.p, v: f.v, price: it.sub ? +(f.v.price * 0.9).toFixed(2) : f.v.price } : null; }).filter(Boolean);
  }
  function totals(shipId) {
    const ls = lines();
    const subtotal = ls.reduce((s, l) => s + l.price * l.qty, 0);
    const promo = cart.code && CFG.promoCodes[cart.code];
    let discount = 0, freeShip = false;
    if (promo && (!promo.min || subtotal >= promo.min)) {
      if (promo.type === 'percent') discount = subtotal * promo.value / 100;
      if (promo.type === 'fixed') discount = Math.min(promo.value, subtotal);
      if (promo.type === 'shipping') freeShip = true;
    }
    const allDigital = ls.length && ls.every((l) => l.p.digital);
    const m = CFG.shippingMethods.find((x) => x.id === (shipId || 'standard'));
    let shipping = !ls.length || allDigital ? 0 : m.price;
    if (m.freeOver && subtotal - discount >= m.freeOver) shipping = 0;
    if (freeShip && m.id === 'standard') shipping = 0;
    const gift = cart.giftWrap && ls.length ? 5 : 0;
    const tax = (subtotal - discount + gift) * CFG.taxRate;
    return { subtotal, discount, shipping, gift, tax, total: subtotal - discount + shipping + gift + tax, count: ls.reduce((s, l) => s + l.qty, 0), lines: ls, promo };
  }
  function getCart() { const t = totals(); return { items: t.lines.map((l) => ({ sku: l.sku, productId: l.p.id, name: l.p.name, variant: l.v.title, price: l.price, quantity: l.qty, subscription: l.sub || null, properties: l.props || {} })), subtotal: +t.subtotal.toFixed(2), discount: +t.discount.toFixed(2), code: cart.code, count: t.count, currency: 'USD' }; }
  function addToCart(sku, qty = 1, opts = {}) {
    const f = bySku[sku]; if (!f) return false;
    if (!f.v.available) { toast('Sorry, that option is sold out.'); return false; }
    const key = sku + (opts.sub ? '|sub' + opts.sub : '') + (opts.props ? '|' + JSON.stringify(opts.props) : '');
    const ex = cart.items.find((i) => i.key === key);
    if (ex) ex.qty = Math.min(20, ex.qty + qty); else cart.items.push({ key, sku, qty, sub: opts.sub || null, props: opts.props || null });
    saveCart();
    track('add_to_cart', { currency: 'USD', value: f.v.price * qty, items: [item(f.p, f.v, qty)] });
    if (!opts.silent) { toast(`Added <strong>${esc(f.p.name)}</strong> to your cart`); openDrawer('cart-drawer'); }
    return true;
  }
  function setQty(key, qty) {
    const it = cart.items.find((i) => i.key === key); if (!it) return;
    if (qty <= 0) return removeLine(key);
    it.qty = Math.min(20, qty); saveCart();
  }
  function removeLine(key) {
    const it = cart.items.find((i) => i.key === key); if (!it) return;
    const f = bySku[it.sku];
    cart.items = cart.items.filter((i) => i.key !== key); saveCart();
    if (f) track('remove_from_cart', { currency: 'USD', value: f.v.price * it.qty, items: [item(f.p, f.v, it.qty)] });
  }
  function shipProgressHtml(t) {
    const left = CFG.freeShippingThreshold - (t.subtotal - t.discount);
    const pct = Math.min(100, ((t.subtotal - t.discount) / CFG.freeShippingThreshold) * 100);
    return (left > 0 ? `You are <strong>${fmt(left)}</strong> away from free shipping` : '🎉 You have unlocked <strong>free standard shipping</strong>') + `<div class="progress"><span style="width:${pct}%"></span></div>`;
  }
  function lineMeta(l) { return [l.v.key ? esc(l.v.title) : '', l.sub ? `Subscription · every ${l.sub} weeks (−10%)` : '', l.props ? Object.entries(l.props).filter(([, v]) => v).map(([k, v]) => `${esc(k)}: ${esc(v)}`).join(' · ') : ''].filter(Boolean).join('<br>'); }
  function renderCart() {
    const t = totals();
    $$('[data-cart-count]').forEach((el) => { el.textContent = t.count; el.hidden = !t.count; });
    $$('[data-cart-count-text]').forEach((el) => (el.textContent = t.count ? `(${t.count})` : ''));
    $$('[data-ship-progress]').forEach((el) => { el.innerHTML = shipProgressHtml(t); el.hidden = !t.count; });
    const box = $('[data-cart-items]');
    if (box) box.innerHTML = t.lines.length ? t.lines.map((l) => `<div class="line-item"><a href="${l.p.url}"><img src="${l.p.image}" alt="" width="76" height="76" loading="lazy"></a><div><a class="line-item__title" href="${l.p.url}">${esc(l.p.name)}</a><div class="line-item__meta">${lineMeta(l)}</div><div class="line-item__actions"><div class="qty qty--sm"><button class="qty__btn" type="button" data-line-dec="${esc(l.key)}" aria-label="Decrease">−</button><input value="${l.qty}" aria-label="Quantity" data-line-qty="${esc(l.key)}" inputmode="numeric"><button class="qty__btn" type="button" data-line-inc="${esc(l.key)}" aria-label="Increase">+</button></div><button class="link-btn small" type="button" data-line-remove="${esc(l.key)}">Remove</button></div></div><strong>${moneyHtml(l.price * l.qty)}</strong></div>`).join('') : `<div class="empty-state"><p>Your cart is empty.</p><a class="btn btn--primary" href="${url('shop/')}">Start shopping</a></div>`;
    const foot = $('[data-cart-foot]'); if (foot) foot.hidden = !t.lines.length;
    $$('[data-cart-subtotal]').forEach((el) => (el.innerHTML = moneyHtml(t.subtotal)));
    renderCartPage(t); renderSummary(); renderCheckoutItems();
  }
  function renderCartPage(t) {
    const page = $('[data-cart-page]'); if (!page) return;
    const empty = !t.lines.length;
    $('[data-cart-empty]').hidden = !empty; $('.cart-layout', page).hidden = empty;
    $('[data-cart-page-items]').innerHTML = t.lines.map((l) => `<div class="cart-row"><a href="${l.p.url}"><img src="${l.p.image}" alt="${esc(l.p.name)}" width="96" height="96" loading="lazy"></a><div><a class="line-item__title" href="${l.p.url}">${esc(l.p.name)}</a><div class="line-item__meta">${lineMeta(l)}<br>SKU ${esc(l.sku)} · ${moneyHtml(l.price)} each</div><div class="line-item__actions"><button class="link-btn small" type="button" data-line-remove="${esc(l.key)}">Remove</button><button class="link-btn small" type="button" data-save-later="${esc(l.key)}">Save for later</button></div></div><div class="qty qty--sm"><button class="qty__btn" type="button" data-line-dec="${esc(l.key)}" aria-label="Decrease">−</button><input value="${l.qty}" aria-label="Quantity" data-line-qty="${esc(l.key)}" inputmode="numeric"><button class="qty__btn" type="button" data-line-inc="${esc(l.key)}" aria-label="Increase">+</button></div><strong>${moneyHtml(l.price * l.qty)}</strong></div>`).join('');
    const gw = $('[data-gift-wrap]'); if (gw) gw.checked = cart.giftWrap;
    const note = $('[data-order-note]'); if (note && document.activeElement !== note) note.value = cart.note || '';
  }
  let checkoutShip = 'standard';
  function renderSummary() {
    const t = totals(checkoutShip);
    $$('[data-sum-subtotal]').forEach((el) => (el.innerHTML = moneyHtml(t.subtotal)));
    $$('[data-sum-discount-row]').forEach((el) => (el.hidden = !t.discount));
    $$('[data-sum-discount]').forEach((el) => (el.innerHTML = '−' + moneyHtml(t.discount)));
    $$('[data-sum-code]').forEach((el) => (el.textContent = cart.code || ''));
    $$('[data-sum-gift-row]').forEach((el) => (el.hidden = !t.gift));
    $$('[data-sum-shipping]').forEach((el) => (el.innerHTML = t.shipping ? moneyHtml(t.shipping) : 'Free'));
    $$('[data-sum-tax]').forEach((el) => (el.innerHTML = moneyHtml(t.tax)));
    $$('[data-sum-total]').forEach((el) => (el.innerHTML = moneyHtml(t.total)));
  }
  function renderCheckoutItems() {
    const ul = $('[data-co-items]'); if (!ul) return;
    const t = totals(checkoutShip);
    ul.innerHTML = t.lines.map((l) => `<li><span class="thumb"><img src="${l.p.image}" alt="" width="56" height="56"><span class="q">${l.qty}</span></span><span><strong class="small">${esc(l.p.name)}</strong><br><span class="small muted">${lineMeta(l)}</span></span>${moneyHtml(l.price * l.qty)}</li>`).join('') || `<li class="muted">Your cart is empty. <a href="${url('shop/')}">Shop now</a></li>`;
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-line-inc],[data-line-dec],[data-line-remove],[data-save-later]'); if (!t) return;
    const k = t.dataset.lineInc || t.dataset.lineDec || t.dataset.lineRemove || t.dataset.saveLater;
    const it = cart.items.find((i) => i.key === k); if (!it) return;
    if ('lineInc' in t.dataset) setQty(k, it.qty + 1);
    else if ('lineDec' in t.dataset) setQty(k, it.qty - 1);
    else if ('saveLater' in t.dataset) { const f = bySku[it.sku]; if (f && !wish.includes(f.p.id)) toggleWish(f.p.id); removeLine(k); toast('Moved to your wishlist'); }
    else removeLine(k);
  });
  document.addEventListener('change', (e) => {
    const q = e.target.closest('[data-line-qty]'); if (q) setQty(q.dataset.lineQty, parseInt(q.value, 10) || 0);
    if (e.target.matches('[data-gift-wrap]')) { cart.giftWrap = e.target.checked; saveCart(); }
    if (e.target.matches('[data-order-note]')) { cart.note = e.target.value; store.set('hp_cart', cart); }
  });
  $$('[data-promo-form]').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('input', f); const code = input.value.trim().toUpperCase(); const msg = f.nextElementSibling;
    const p = CFG.promoCodes[code];
    if (!p) { msg.textContent = 'That code is not valid. Try WELCOME10, PINE20, TAKE15 or FREESHIP.'; msg.style.color = 'var(--sale)'; return; }
    const sub = totals().subtotal;
    if (p.min && sub < p.min) { msg.textContent = `${code} requires a subtotal of ${fmt(p.min)}.`; msg.style.color = 'var(--sale)'; return; }
    cart.code = code; saveCart(); msg.textContent = `✓ ${code} applied: ${p.label}`; msg.style.color = 'var(--pine)'; input.value = '';
  }));

  // ── Wishlist ──
  let wish = store.get('hp_wishlist', []);
  function toggleWish(id) {
    const on = !wish.includes(id);
    wish = on ? [...wish, id] : wish.filter((x) => x !== id);
    store.set('hp_wishlist', wish); renderWish();
    const p = byId[id];
    if (on && p) { track('add_to_wishlist', { currency: 'USD', value: p.price, items: [item(p)] }); toast(`Saved <strong>${esc(p.name)}</strong> to your wishlist`); }
    emit('wishlist-updated', { items: wish.slice() });
  }
  function renderWish() {
    $$('[data-wishlist-count]').forEach((el) => { el.textContent = wish.length; el.hidden = !wish.length; });
    $$('[data-wishlist-toggle]').forEach((b) => b.setAttribute('aria-pressed', wish.includes(b.dataset.wishlistToggle)));
    const grid = $('[data-wishlist-grid]');
    if (grid) { grid.innerHTML = wish.map((id) => byId[id]).filter(Boolean).map(miniCard).join(''); $('[data-wishlist-empty]').hidden = !!wish.length; renderMoney(grid); }
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-wishlist-toggle]'); if (b) { e.preventDefault(); toggleWish(b.dataset.wishlistToggle); } });
  function miniCard(p) {
    return `<article class="card" data-product-card data-id="${p.id}"><div class="card__media"><a href="${p.url}"><img class="card__img" src="${p.image}" alt="${esc(p.name)}" width="300" height="300" loading="lazy"></a><button class="icon-btn card__wish" type="button" aria-label="Toggle wishlist" aria-pressed="${wish.includes(p.id)}" data-wishlist-toggle="${p.id}"><svg class="icon"><use href="#i-heart"/></svg></button><button class="card__quick" type="button" data-quick-view="${p.id}">Quick view</button></div><div class="card__body"><p class="card__cat">${esc(p.category)}</p><h3 class="card__title"><a href="${p.url}">${esc(p.name)}</a></h3><span class="price${p.compareAt ? ' price--sale' : ''}">${moneyHtml(p.price)}${p.compareAt ? ` <s class="price__was">${moneyHtml(p.compareAt)}</s>` : ''}</span></div></article>`;
  }

  // ── Drawers & modals ──
  let lastFocus;
  function openDrawer(id) {
    const el = document.getElementById(id); if (!el) return;
    lastFocus = document.activeElement; el.hidden = false; document.body.style.overflow = 'hidden';
    const f = $('input,button,a', el); setTimeout(() => f && f.focus(), 30);
    if (id === 'cart-drawer') { const t = totals(); track('view_cart', { currency: 'USD', value: t.subtotal, items: t.lines.map((l) => item(l.p, l.v, l.qty)) }); }
    $$(`[data-open="${id}"]`).forEach((b) => b.setAttribute('aria-expanded', 'true'));
  }
  function closeAll() {
    $$('.drawer,.modal,.search-overlay').forEach((el) => (el.hidden = true));
    $$('[aria-expanded="true"]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    document.body.style.overflow = ''; $('.filters.is-open')?.classList.remove('is-open');
    if (lastFocus) lastFocus.focus();
  }
  function modal(html) { $('[data-modal-body]').innerHTML = html; renderMoney($('#generic-modal')); openDrawer('generic-modal'); }
  document.addEventListener('click', (e) => {
    const o = e.target.closest('[data-open]'); if (o) { e.preventDefault(); openDrawer(o.dataset.open); return; }
    if (e.target.closest('[data-close]') || e.target.matches('.drawer,.modal,.search-overlay')) closeAll();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAll();
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); openDrawer('search'); }
  });

  // ── Search ──
  function searchProducts(q) {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean); if (!terms.length) return [];
    return PRODUCTS.map((p) => {
      const hay = [p.name, p.category, p.short, ...(p.tags || []), ...p.variants.map((v) => v.title)].join(' ').toLowerCase();
      const score = terms.reduce((s, t) => s + (hay.includes(t) ? 1 + (p.name.toLowerCase().includes(t) ? 2 : 0) : -10), 0);
      return { p, score };
    }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score || b.p.reviewCount - a.p.reviewCount).map((x) => x.p);
  }
  const sInput = $('[data-search-input]'); let sTimer;
  if (sInput) sInput.addEventListener('input', () => {
    clearTimeout(sTimer);
    sTimer = setTimeout(() => {
      const q = sInput.value.trim(); const box = $('[data-search-results]');
      if (q.length < 2) return;
      const res = searchProducts(q);
      box.innerHTML = res.length ? res.slice(0, 6).map((p) => `<a class="search-hit" href="${p.url}"><img src="${p.image}" alt="" width="56" height="56"><span><strong>${esc(p.name)}</strong><br><span class="small muted">${esc(p.category)} · ${moneyHtml(p.price)}</span></span></a>`).join('') + `<p><a class="link-arrow" href="${url('search/?q=' + encodeURIComponent(q))}">See all ${res.length} results →</a></p>` : `<p class="muted">No results for “${esc(q)}”.</p>`;
      track('search', null, { search_term: q });
    }, 180);
  });
  function initSearchPage() {
    const grid = $('[data-search-page-results]'); if (!grid) return;
    const q = new URLSearchParams(location.search).get('q') || '';
    $('[data-search-page-input]').value = q;
    const res = q ? searchProducts(q) : [];
    grid.innerHTML = res.map(miniCard).join('');
    $('[data-search-summary]').textContent = q ? `${res.length} result${res.length === 1 ? '' : 's'} for “${q}”` : 'Type to search the catalog.';
    $('[data-search-empty]').hidden = !(q && !res.length);
    document.title = q ? `Search: ${q} | ${CFG.storeName}` : document.title;
    if (q) track('search', null, { search_term: q });
    renderMoney(grid);
  }

  // ── Quick view ──
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-quick-view]'); if (!b) return;
    const p = byId[b.dataset.quickView]; if (!p) return;
    track('select_item', { item_list_name: b.closest('[data-list]')?.dataset.list || '', items: [item(p)] });
    const first = p.variants.find((v) => v.available) || p.variants[0];
    $('[data-quick-view-body]').innerHTML = `<div class="qv"><img src="${p.image.replace('w=300&h=300', 'w=800&h=800')}" alt="${esc(p.name)}"><div><p class="eyebrow">${esc(p.category)}</p><h2>${esc(p.name)}</h2><p class="pdp__price">${moneyHtml(first.price)}${first.compareAt ? ` <s class="price__was">${moneyHtml(first.compareAt)}</s>` : ''}</p><p>${esc(p.short)}</p>${p.variants.length > 1 ? `<div class="field"><label for="qv-var">Option</label><select id="qv-var">${p.variants.map((v) => `<option value="${v.sku}" ${v.available ? '' : 'disabled'} ${v === first ? 'selected' : ''}>${esc(v.title)} — ${fmt(v.price)}${v.available ? '' : ' (sold out)'}</option>`).join('')}</select></div>` : ''}<button class="btn btn--primary btn--block" type="button" data-qv-add ${first.available ? '' : 'disabled'}>${first.available ? 'Add to cart' : 'Sold out'}</button><p class="small"><a href="${p.url}">View full details →</a></p></div></div>`;
    $('[data-qv-add]').onclick = () => { const sku = $('#qv-var')?.value || first.sku; closeAll(); addToCart(sku, 1); };
    openDrawer('quick-view');
    track('view_item', { currency: 'USD', value: p.price, items: [item(p, first)] });
  });

  // ── Collections: filter / sort / paginate ──
  function initCollection() {
    const root = $('[data-collection]'); if (!root) return;
    const grid = $('[data-product-grid]', root); const cards = $$('[data-product-card]', grid);
    const PAGE = 12; let shown = PAGE;
    cards.forEach((c, i) => (c.dataset.order = i));
    const form = $('[data-filters]');
    const params = new URLSearchParams(location.search);
    // restore filters from URL
    $$('input', form).forEach((inp) => { const vals = params.getAll(inp.name); if (vals.includes(inp.value)) inp.checked = true; });
    if (params.get('sort')) $('[data-sort]', root).value = params.get('sort');
    function state() {
      const s = {}; $$('input:checked', form).forEach((i) => { if (i.type === 'radio' && i.value === '0') return; (s[i.name] ||= []).push(i.value); }); return s;
    }
    function apply(push = true) {
      const s = state(); const sort = $('[data-sort]', root).value;
      const vis = cards.filter((c) => {
        const d = c.dataset, price = +d.price;
        if (s.category && !s.category.includes(d.category)) return false;
        if (s.price && !s.price.some((r) => { const [a, b] = r.split('-').map(Number); return price >= a && price < b; })) return false;
        if (s.color && !s.color.some((f) => d.families.split(',').includes(f))) return false;
        if (s.instock && d.instock !== '1') return false;
        if (s.sale && d.sale !== '1') return false;
        if (s.rating && +d.rating < +s.rating[0]) return false;
        return true;
      });
      const cmp = { featured: (a, b) => a.dataset.order - b.dataset.order, best: (a, b) => b.dataset.reviews - a.dataset.reviews, rating: (a, b) => b.dataset.rating - a.dataset.rating, 'price-asc': (a, b) => a.dataset.price - b.dataset.price, 'price-desc': (a, b) => b.dataset.price - a.dataset.price, new: (a, b) => b.dataset.date.localeCompare(a.dataset.date), az: (a, b) => a.dataset.name.localeCompare(b.dataset.name) }[sort];
      vis.sort(cmp);
      cards.forEach((c) => (c.hidden = true));
      vis.forEach((c, i) => { grid.append(c); c.hidden = i >= shown; });
      $('[data-result-count]', root).textContent = vis.length;
      $('[data-empty]', root).hidden = !!vis.length;
      const lm = $('[data-load-more]', root); lm.hidden = vis.length <= shown;
      $('[data-load-more-text]', root).textContent = `Showing ${Math.min(shown, vis.length)} of ${vis.length} products`;
      $('[data-load-more-bar]', root).style.width = (Math.min(shown, vis.length) / vis.length) * 100 + '%';
      $('[data-active-filters]', root).innerHTML = Object.entries(s).flatMap(([k, vs]) => vs.map((v) => `<button type="button" data-remove-filter="${k}:${v}">${esc(labelFor(k, v))} ×</button>`)).join('');
      if (push) {
        const u = new URLSearchParams(); Object.entries(s).forEach(([k, vs]) => vs.forEach((v) => u.append(k, v))); if (sort !== 'featured') u.set('sort', sort);
        history.replaceState(null, '', location.pathname + (u.toString() ? '?' + u : ''));
      }
    }
    function labelFor(k, v) { const inp = $(`input[name="${k}"][value="${v}"]`, form); return inp ? inp.closest('label').textContent.replace(/\(\d+\)/, '').trim() : v; }
    form.addEventListener('change', () => { shown = PAGE; apply(); });
    $('[data-sort]', root).addEventListener('change', () => apply());
    $$('[data-filters-reset]').forEach((b) => b.addEventListener('click', () => { $$('input', form).forEach((i) => (i.checked = i.type === 'radio' && i.value === '0')); apply(); }));
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-remove-filter]'); if (!b) return; const [k, v] = b.dataset.removeFilter.split(':'); const inp = $(`input[name="${k}"][value="${v}"]`, form); if (inp) { inp.checked = false; if (inp.type === 'radio') $(`input[name="${k}"][value="0"]`, form).checked = true; } apply(); });
    $('[data-load-more-btn]', root).addEventListener('click', () => { shown += PAGE; apply(false); });
    $('[data-filters-open]', root).addEventListener('click', () => form.classList.add('is-open'));
    $('[data-filters-close]', root).addEventListener('click', () => form.classList.remove('is-open'));
    $$('[data-view]', root).forEach((b) => b.addEventListener('click', () => { $$('[data-view]', root).forEach((x) => { x.classList.toggle('is-active', x === b); x.setAttribute('aria-pressed', x === b); }); grid.classList.toggle('grid--list', b.dataset.view === 'list'); }));
    apply(false);
    track('view_item_list', { item_list_name: root.dataset.listName, items: cards.slice(0, 20).map((c, i) => ({ ...item(byId[c.dataset.id]), index: i })) });
  }

  // ── Product page ──
  function initProduct() {
    const root = $('[data-product-page]'); if (!root) return;
    const P = JSON.parse($('#product-json').textContent);
    const p = byId[P.id];
    const form = $('[data-add-to-cart-form]');
    const groups = $$('[data-option]', form);
    let current;
    const selected = () => groups.map((g) => $('input:checked', g)?.value);
    const find = (vals) => P.variants.find((v) => P.options.every((o, i) => v.options[o] === vals[i]));
    // restore ?variant=
    const qs = new URLSearchParams(location.search).get('variant');
    if (qs) { const v = P.variants.find((x) => x.sku === qs); if (v) groups.forEach((g, i) => { const inp = $(`input[value="${CSS.escape(v.options[P.options[i]])}"]`, g); if (inp) inp.checked = true; }); }
    function update(pushUrl) {
      const vals = selected(); current = P.variants.length === 1 ? P.variants[0] : find(vals) || P.variants[0];
      groups.forEach((g, gi) => {
        $('[data-option-label]', g).textContent = vals[gi];
        $$('label', g).forEach((lab) => { const inp = $('input', lab); const test = vals.slice(); test[gi] = inp.value; const v = find(test); lab.classList.toggle('is-unavailable', !v || !v.available); });
      });
      const sub = $('input[name=purchase]:checked', form)?.value === 'subscribe';
      const price = sub ? +(current.price * 0.9).toFixed(2) : current.price;
      $('[data-price-block]').innerHTML = `<span class="price${current.compareAt ? ' price--sale' : ''}">${moneyHtml(price)}${current.compareAt ? ` <s class="price__was">${moneyHtml(current.compareAt)}</s>` : ''}</span>${current.compareAt ? ` <span class="tag tag--sale">Save ${fmt(current.compareAt - current.price)}</span>` : ''}`;
      $('[data-bnpl]').innerHTML = moneyHtml((price / 4).toFixed(2));
      $$('[data-sku]').forEach((el) => (el.textContent = current.sku));
      const st = $('[data-stock]'); const btn = $('[data-add-btn]'); const notify = $('[data-notify]');
      if (current.stock > 5) { st.className = 'stock stock--in'; st.textContent = P.digital ? 'Delivered instantly by email' : 'In stock, ready to ship'; }
      else if (current.stock > 0) { st.className = 'stock stock--low'; st.textContent = `Low stock — only ${current.stock} left`; }
      else if (P.backorder) { st.className = 'stock stock--back'; st.textContent = `Pre-order — ships by ${new Date(P.restockDate + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`; }
      else { st.className = 'stock stock--out'; st.textContent = 'Sold out'; }
      btn.disabled = !current.available; btn.textContent = current.available ? (P.backorder && current.stock <= 0 ? 'Pre-order' : 'Add to cart') : 'Sold out';
      $('[data-buy-now]').hidden = !current.available; notify.hidden = current.available;
      $('[data-sticky-price]').innerHTML = moneyHtml(price); $('[data-sticky-variant]').textContent = current.key ? current.title : '';
      $('[data-sticky-add]').disabled = !current.available;
      if (pushUrl && current.key) history.replaceState(null, '', location.pathname + '?variant=' + encodeURIComponent(current.sku));
      // switch image for color option index
      const ci = groups.findIndex((g) => $('.swatch-opt', g));
      if (ci > -1) { const idx = $$('input', groups[ci]).findIndex((i) => i.checked); showSlide(idx % Math.max(1, $$('[data-slide]').length)); }
      emit('variant-changed', { productId: P.id, sku: current.sku, price: current.price, available: current.available });
    }
    form.addEventListener('change', (e) => { if (e.target.closest('[data-option]') || e.target.name === 'purchase') update(true); });
    // qty
    const qty = $('#qty');
    $('[data-qty-minus]').onclick = () => (qty.value = Math.max(1, +qty.value - 1));
    $('[data-qty-plus]').onclick = () => (qty.value = Math.min(20, +qty.value + 1));
    function doAdd(silent) {
      const opts = {}; const fd = new FormData(form);
      if (fd.get('purchase') === 'subscribe') opts.sub = fd.get('interval');
      const props = {};
      if (fd.get('monogram')) props.Monogram = String(fd.get('monogram')).toUpperCase();
      if (P.slug === 'gift-card') { if (fd.get('recipient')) props.To = fd.get('recipient'); if (fd.get('recipientEmail')) props['Send to'] = fd.get('recipientEmail'); if (fd.get('message')) props.Message = fd.get('message'); if (fd.get('sendDate')) props['Delivery date'] = fd.get('sendDate'); }
      if (Object.keys(props).length) opts.props = props;
      opts.silent = silent;
      return addToCart(current.sku, Math.max(1, parseInt(qty.value, 10) || 1), opts);
    }
    form.addEventListener('submit', (e) => { e.preventDefault(); doAdd(false); });
    $('[data-buy-now]').onclick = () => { if (doAdd(true)) location.href = url('checkout/'); };
    $('[data-sticky-add]').onclick = () => doAdd(false);
    $('[data-notify-btn]').onclick = () => { const em = $('#notify-email'); if (!em.checkValidity() || !em.value) { em.classList.add('is-invalid'); return; } em.classList.remove('is-invalid'); toast('We will email you when it is back.'); track('generate_lead', null, { lead_type: 'back_in_stock', sku: current.sku }); };
    // gallery
    function showSlide(i) { $$('[data-slide]').forEach((s) => s.classList.toggle('is-active', +s.dataset.slide === i)); $$('[data-thumb]').forEach((t) => { t.classList.toggle('is-active', +t.dataset.thumb === i); t.setAttribute('aria-selected', +t.dataset.thumb === i); }); }
    $$('[data-thumb]').forEach((t) => t.addEventListener('click', () => showSlide(+t.dataset.thumb)));
    $$('[data-lightbox]').forEach((b) => b.addEventListener('click', () => modal(`<div class="lightbox"><h2 id="generic-modal-title" class="visually-hidden">${esc(P.name)}</h2><img src="${P.images[+b.dataset.lightbox]}" alt="${esc(P.name)}"></div>`)));
    // delivery estimate
    const dt = $('[data-delivery-text]');
    if (dt) {
      const tick = () => {
        const now = new Date(); const cutoff = new Date(now); cutoff.setHours(13, 0, 0, 0);
        let d = new Date(now); let biz = 0; const add = now < cutoff ? 4 : 5;
        while (biz < add) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) biz++; }
        const left = cutoff - now; const h = Math.floor(left / 36e5), m = Math.floor((left % 36e5) / 6e4);
        dt.innerHTML = (left > 0 ? `Order within <strong>${h}h ${m}m</strong> to ship today. ` : '') + `Estimated delivery <strong>${d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</strong>`;
      };
      tick(); setInterval(tick, 60000);
    }
    const zb = $('[data-zip-btn]');
    if (zb) zb.onclick = () => { const z = $('#zip').value.trim(); const r = $('[data-zip-result]'); if (!/^\d{5}$/.test(z)) { r.textContent = 'Please enter a 5-digit ZIP code.'; return; } const days = z[0] < '5' ? '5–7' : z[0] < '8' ? '3–5' : '1–3'; r.textContent = `Delivers to ${z} in ${days} business days with standard shipping.`; };
    $('[data-bnpl-info]').onclick = () => modal(`<h2 id="generic-modal-title">Pay in 4</h2><p>Split your purchase into 4 interest-free payments, every 2 weeks. No fees when you pay on time. (Demo only.)</p>`);
    $$('[data-size-guide]').forEach((b) => b.addEventListener('click', () => modal($('#size-guide-tpl')?.innerHTML || '<p>Size guide unavailable.</p>')));
    // sticky ATC
    const buy = $('[data-add-btn]'); const sticky = $('[data-sticky-atc]');
    new IntersectionObserver(([en]) => (sticky.hidden = en.isIntersecting || en.boundingClientRect.top > 0)).observe(buy);
    // FBT
    const fbt = $('[data-fbt]');
    if (fbt) {
      const upd = () => { const sum = $$('[data-fbt-item]:checked', fbt).reduce((s, i) => s + +i.dataset.price, 0); $('[data-fbt-total]').innerHTML = moneyHtml(sum); };
      fbt.addEventListener('change', upd);
      $('[data-fbt-add]', fbt).onclick = () => { $$('[data-fbt-item]:checked', fbt).forEach((i) => { const x = byId[i.dataset.fbtItem]; const v = x.variants.find((v) => v.available); if (v) addToCart(v.sku, 1, { silent: true }); }); toast('Added selected items to cart'); openDrawer('cart-drawer'); };
    }
    // reviews
    initReviews(P);
    // recently viewed
    let recent = store.get('hp_recent', []).filter((id) => id !== P.id);
    const rv = recent.map((id) => byId[id]).filter(Boolean).slice(0, 6);
    if (rv.length) { $('[data-recently-viewed]').hidden = false; $('[data-recently-viewed-grid]').innerHTML = rv.map(miniCard).join(''); }
    store.set('hp_recent', [P.id, ...recent].slice(0, 12));
    update(false);
    track('view_item', { currency: 'USD', value: current.price, items: [item(p, current)] });
  }
  function initReviews(P) {
    const sec = $('[data-reviews]'); if (!sec) return;
    const list = $('[data-review-list]', sec);
    const saved = store.get('hp_reviews_' + P.id, []);
    saved.forEach((r) => list.insertAdjacentHTML('afterbegin', reviewHtml(r)));
    let starFilter = 0;
    function apply() {
      const items = $$('.review', list); const s = $('[data-review-sort]', sec).value;
      items.sort((a, b) => s === 'helpful' ? b.dataset.helpful - a.dataset.helpful : s === 'high' ? b.dataset.rating - a.dataset.rating : s === 'low' ? a.dataset.rating - b.dataset.rating : b.dataset.date.localeCompare(a.dataset.date));
      items.forEach((i) => { list.append(i); i.hidden = starFilter && +i.dataset.rating !== starFilter; });
      $('[data-review-filter-label]', sec).innerHTML = starFilter ? `Showing ${starFilter}★ reviews · <button class="link-btn" type="button" data-clear-star>Clear</button>` : '';
    }
    $('[data-review-sort]', sec).addEventListener('change', apply);
    sec.addEventListener('click', (e) => {
      const f = e.target.closest('[data-star-filter]'); if (f) { starFilter = +f.dataset.starFilter === starFilter ? 0 : +f.dataset.starFilter; apply(); }
      if (e.target.closest('[data-clear-star]')) { starFilter = 0; apply(); }
      const h = e.target.closest('[data-helpful]'); if (h && !h.disabled) { const sp = $('span', h); sp.textContent = +sp.textContent + 1; h.disabled = true; }
    });
    const form = $('[data-review-form]', sec);
    $('[data-write-review]', sec).onclick = () => { form.hidden = !form.hidden; if (!form.hidden) $('#rv-title').focus(); };
    form.addEventListener('submit', (e) => {
      e.preventDefault(); if (!form.checkValidity()) { form.reportValidity(); return; }
      const fd = new FormData(form);
      const r = { rating: +fd.get('rating'), title: fd.get('title'), body: fd.get('body'), name: fd.get('name'), loc: fd.get('loc') || '', date: new Date().toISOString().slice(0, 10) };
      saved.push(r); store.set('hp_reviews_' + P.id, saved);
      list.insertAdjacentHTML('afterbegin', reviewHtml(r)); form.reset(); form.hidden = true; toast('Thanks! Your review was posted.');
    });
  }
  function reviewHtml(r) { return `<li class="review" data-rating="${r.rating}" data-date="${r.date}" data-helpful="0"><div class="review__head"><span class="stars" style="--pct:${r.rating * 20}%" role="img" aria-label="Rated ${r.rating} out of 5"><span class="stars__fill"></span></span><strong>${esc(r.title)}</strong></div><p class="review__meta small muted">${esc(r.name)}${r.loc ? ' · ' + esc(r.loc) : ''} · ${r.date} · Your review</p><p>${esc(r.body)}</p></li>`; }

  // ── Checkout ──
  function initCheckout() {
    const form = $('[data-checkout-form]'); if (!form) return;
    const t0 = totals();
    if (!t0.lines.length) { $('[data-checkout-error]').innerHTML = `Your cart is empty. <a href="${url('shop/')}">Continue shopping</a>`; }
    track('begin_checkout', { currency: 'USD', value: t0.subtotal, coupon: cart.code || undefined, items: t0.lines.map((l) => item(l.p, l.v, l.qty)) });
    const user = store.get('hp_user', null);
    if (user) { form.email.value = user.email; form.firstName.value = user.firstName || ''; form.lastName.value = user.lastName || ''; }
    const box = $('[data-shipping-methods]');
    const allDigital = t0.lines.length && t0.lines.every((l) => l.p.digital);
    const renderMethods = () => {
      const sub = totals().subtotal;
      box.innerHTML = allDigital ? '<p class="muted">Digital items are delivered by email — no shipping needed.</p>' : CFG.shippingMethods.map((m) => { const free = m.price === 0 || (m.freeOver && sub >= m.freeOver) || (cart.code === 'FREESHIP' && m.id === 'standard'); return `<label class="radio-card"><input type="radio" name="shipping" value="${m.id}" ${m.id === checkoutShip ? 'checked' : ''}><span><strong>${m.name}</strong><small>${m.id === 'pickup' ? 'Ready in 2 hours at 1120 NW Couch St' : `${m.days[0]}–${m.days[1]} business days`}</small></span><span>${free ? 'Free' : moneyHtml(m.price)}</span></label>`; }).join('');
    };
    renderMethods(); renderSummary(); renderCheckoutItems();
    form.addEventListener('change', (e) => {
      if (e.target.name === 'shipping') { checkoutShip = e.target.value; renderSummary(); track('add_shipping_info', { currency: 'USD', value: totals(checkoutShip).subtotal, shipping_tier: checkoutShip, items: totals().lines.map((l) => item(l.p, l.v, l.qty)) }); }
      if (e.target.name === 'payment') track('add_payment_info', { currency: 'USD', value: totals(checkoutShip).total, payment_type: e.target.value, items: totals().lines.map((l) => item(l.p, l.v, l.qty)) });
      if (e.target.matches('.is-invalid') && e.target.checkValidity()) e.target.classList.remove('is-invalid');
    });
    document.addEventListener('store:cart-updated', renderMethods);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const err = $('[data-checkout-error]');
      const t = totals(checkoutShip);
      if (!t.lines.length) { err.textContent = 'Your cart is empty.'; return; }
      let ok = true;
      $$('input[required]', form).forEach((i) => { const v = i.type === 'checkbox' ? i.checked : i.checkValidity() && i.value.trim(); i.classList.toggle('is-invalid', !v); if (!v) ok = false; });
      if (!ok) { err.textContent = 'Please complete the highlighted fields and accept the terms.'; $('.is-invalid', form)?.focus(); return; }
      err.textContent = '';
      const fd = Object.fromEntries(new FormData(form));
      const order = {
        id: 'HP-' + (100000 + Math.floor(Math.random() * 900000)), date: new Date().toISOString(), email: fd.email,
        name: `${fd.firstName} ${fd.lastName}`, address: { line1: fd.address1, line2: fd.address2, city: fd.city, state: fd.state, zip: fd.zip, country: fd.country },
        shipping: checkoutShip, payment: fd.payment, code: cart.code, note: cart.note, giftWrap: cart.giftWrap,
        items: t.lines.map((l) => ({ sku: l.sku, name: l.p.name, variant: l.v.title, qty: l.qty, price: l.price, image: l.p.image })),
        subtotal: t.subtotal, discount: t.discount, shippingCost: t.shipping, tax: t.tax, total: t.total,
      };
      const orders = store.get('hp_orders', []); orders.unshift(order); store.set('hp_orders', orders);
      track('purchase', { transaction_id: order.id, currency: 'USD', value: +t.total.toFixed(2), tax: +t.tax.toFixed(2), shipping: t.shipping, coupon: cart.code || undefined, items: t.lines.map((l) => item(l.p, l.v, l.qty)) });
      emit('purchase', order);
      cart = { items: [], code: null, giftWrap: false, note: '' }; store.set('hp_cart', cart);
      $('[data-place-order]').disabled = true; $('[data-place-order]').textContent = 'Placing order…';
      setTimeout(() => (location.href = url('order-confirmation/?order=' + order.id)), 600);
    });
    $$('[data-express]').forEach((b) => b.addEventListener('click', () => toast(`${b.textContent} is simulated in this demo store.`)));
  }
  $$('.page-cart [data-express]').forEach((b) => b.addEventListener('click', () => toast(`${b.textContent} is simulated in this demo store.`)));
  function initConfirmation() {
    const root = $('[data-confirmation]'); if (!root) return;
    const id = new URLSearchParams(location.search).get('order');
    const o = store.get('hp_orders', []).find((x) => x.id === id);
    if (!o) { $('[data-conf-lead]').textContent = 'We could not find that order in this browser.'; return; }
    $('[data-conf-lead]').innerHTML = `Order <strong>${esc(o.id)}</strong> — a confirmation would be sent to <strong>${esc(o.email)}</strong>.`;
    $('[data-conf-details]').innerHTML = `<ul class="mini-items">${o.items.map((i) => `<li><span class="thumb"><img src="${i.image}" alt="" width="56" height="56"><span class="q">${i.qty}</span></span><span class="small"><strong>${esc(i.name)}</strong><br>${esc(i.variant)}</span>${moneyHtml(i.price * i.qty)}</li>`).join('')}</ul><div class="summary-row"><span>Subtotal</span>${moneyHtml(o.subtotal)}</div>${o.discount ? `<div class="summary-row"><span>Discount (${esc(o.code)})</span><span>−${moneyHtml(o.discount)}</span></div>` : ''}<div class="summary-row"><span>Shipping</span><span>${o.shippingCost ? moneyHtml(o.shippingCost) : 'Free'}</span></div><div class="summary-row"><span>Tax</span>${moneyHtml(o.tax)}</div><div class="summary-row summary-row--total"><span>Total</span><strong>${moneyHtml(o.total)}</strong></div><p class="small muted">Ship to: ${esc(o.name)}, ${esc(o.address.line1)}, ${esc(o.address.city)}, ${esc(o.address.state)} ${esc(o.address.zip)}</p>`;
  }

  // ── Account ──
  function initAccount() {
    const root = $('[data-account]'); if (!root) return;
    const render = () => {
      const u = store.get('hp_user', null);
      $('[data-auth]').hidden = !!u; $('[data-dash]').hidden = !u;
      if (!u) return;
      $('[data-user-name]').textContent = u.firstName || u.email.split('@')[0];
      $('[data-user-email]').textContent = u.email; $('[data-user-since]').textContent = new Date(u.since).toLocaleDateString();
      const orders = store.get('hp_orders', []);
      $('[data-orders]').innerHTML = orders.length ? orders.map((o) => `<div class="order-row"><span><a href="${url('order-confirmation/?order=' + o.id)}"><strong>${o.id}</strong></a><br><span class="muted">${new Date(o.date).toLocaleDateString()} · ${o.items.reduce((s, i) => s + i.qty, 0)} items</span></span><span>${moneyHtml(o.total)}<br><span class="tag">Processing</span></span></div>`).join('') : '<p class="muted">No orders yet.</p>';
      $('[data-points]').textContent = Math.floor(orders.reduce((s, o) => s + o.total, 0));
      const addrs = [...new Map(orders.map((o) => [o.address.line1, o])).values()];
      if (addrs.length) $('[data-addresses]').innerHTML = addrs.map((o) => `<p>${esc(o.name)}<br>${esc(o.address.line1)}<br>${esc(o.address.city)}, ${esc(o.address.state)} ${esc(o.address.zip)}</p>`).join('');
    };
    $$('[data-tab]', root).forEach((t) => t.addEventListener('click', () => { $$('[data-tab]', root).forEach((x) => { x.classList.toggle('is-active', x === t); x.setAttribute('aria-selected', x === t); }); $$('[data-auth-form]', root).forEach((f) => (f.hidden = f.dataset.authForm !== t.dataset.tab)); }));
    $$('[data-auth-form]', root).forEach((f) => f.addEventListener('submit', (e) => {
      e.preventDefault(); if (!f.checkValidity()) { f.reportValidity(); return; }
      const fd = new FormData(f);
      store.set('hp_user', { email: fd.get('email'), firstName: fd.get('firstName') || '', lastName: fd.get('lastName') || '', since: new Date().toISOString() });
      track(f.dataset.authForm === 'register' ? 'sign_up' : 'login', null, { method: 'email' });
      f.reset(); render(); toast(f.dataset.authForm === 'register' ? 'Account created (demo)' : 'Signed in (demo)');
    }));
    $('[data-forgot]').onclick = () => toast('Demo: a reset link would be emailed to you.');
    $('[data-signout]').onclick = () => { localStorage.removeItem('hp_user'); render(); };
    render();
  }

  // ── Track order ──
  function initTrack() {
    const f = $('[data-track-form]'); if (!f) return;
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const id = f.order.value.trim().toUpperCase(); const out = $('[data-track-result]');
      if (!id || !f.email.checkValidity() || !f.email.value) { out.innerHTML = '<p class="form-error">Please enter your order number and a valid email.</p>'; return; }
      const local = store.get('hp_orders', []).find((o) => o.id === id);
      const h = [...id].reduce((s, c) => s + c.charCodeAt(0), 0); const stage = local ? 1 : (h % 4) + 1;
      const steps = ['Order placed', 'Processing', 'Shipped', 'Out for delivery', 'Delivered'];
      out.innerHTML = `<div class="conf-card"><h2>Order ${esc(id)}</h2><p class="muted">${stage >= 2 ? 'Carrier: USPS · Tracking 9400 1000 0000 ' + (h * 7919 % 1e8) : 'Not yet shipped'}</p><ol class="timeline">${steps.map((s, i) => `<li class="${i <= stage ? 'is-done' : ''}"><strong>${s}</strong></li>`).join('')}</ol></div>`;
    });
  }

  // ── Forms: newsletter / contact ──
  $$('[data-newsletter]').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault(); const em = $('input[type=email]', f); const msg = $('.form-msg', f);
    if (!em.value || !em.checkValidity()) { msg.textContent = 'Please enter a valid email address.'; msg.style.color = 'var(--sale)'; return; }
    msg.style.color = ''; msg.textContent = 'Thanks for subscribing! Use code WELCOME10 for 10% off.'; em.value = '';
    track('generate_lead', null, { lead_type: 'newsletter' });
  }));
  $$('[data-contact-form]').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault(); const msg = $('.form-msg', f);
    let ok = true; $$('[required]', f).forEach((i) => { i.classList.toggle('is-invalid', !i.checkValidity()); if (!i.checkValidity()) ok = false; });
    if (!ok) { msg.textContent = 'Please fill in the highlighted fields.'; msg.style.color = 'var(--sale)'; return; }
    msg.style.color = ''; msg.textContent = 'Thanks! Your message was received (demo). We reply within one business day.'; f.reset();
    track('generate_lead', null, { lead_type: 'contact' });
  }));

  // ── Cookie consent ──
  function initConsent() {
    const b = $('[data-cookie-banner]'); const c = store.get('hp_consent', null);
    if (!c) b.hidden = false;
    const set = (v) => { store.set('hp_consent', v); b.hidden = true; emit('consent-updated', v); window.dataLayer.push({ event: 'consent_update', consent: v }); };
    b.addEventListener('click', (e) => {
      const k = e.target.closest('[data-cookie]')?.dataset.cookie; if (!k) return;
      if (k === 'accept') set({ necessary: true, analytics: true, marketing: true });
      if (k === 'reject') set({ necessary: true, analytics: false, marketing: false });
      if (k === 'manage') {
        const cur = store.get('hp_consent', { analytics: false, marketing: false });
        modal(`<h2 id="generic-modal-title">Cookie preferences</h2><form data-consent-form><label class="check"><input type="checkbox" checked disabled> Strictly necessary (cart, preferences)</label><label class="check"><input type="checkbox" name="analytics" ${cur.analytics ? 'checked' : ''}> Analytics</label><label class="check"><input type="checkbox" name="marketing" ${cur.marketing ? 'checked' : ''}> Marketing</label><p></p><button class="btn btn--primary" type="submit">Save preferences</button></form>`);
        $('[data-consent-form]').onsubmit = (ev) => { ev.preventDefault(); const f = ev.target; set({ necessary: true, analytics: f.analytics.checked, marketing: f.marketing.checked }); closeAll(); toast('Preferences saved'); };
      }
    });
    $$('[data-cookie-settings]').forEach((x) => x.addEventListener('click', () => { b.hidden = false; }));
  }

  // ── Misc UI ──
  function initMisc() {
    const msgs = $$('.announce__msg'); let i = 0;
    if (msgs.length > 1) setInterval(() => { msgs[i].classList.remove('is-active'); i = (i + 1) % msgs.length; msgs[i].classList.add('is-active'); }, 4500);
    const sel = $('[data-currency-select]');
    if (sel) { sel.value = currency; sel.addEventListener('change', () => { currency = sel.value; store.set('hp_currency', currency); renderMoney(); toast(`Prices shown in ${currency}. Checkout is charged in USD.`); }); }
    $$('[data-countdown]').forEach((el) => {
      const end = new Date(el.dataset.countdown).getTime();
      const tick = () => { let s = Math.max(0, (end - Date.now()) / 1000); const d = Math.floor(s / 86400); s -= d * 86400; const h = Math.floor(s / 3600); s -= h * 3600; const m = Math.floor(s / 60); s = Math.floor(s - m * 60); $('[data-d]', el).textContent = d; $('[data-h]', el).textContent = h; $('[data-m]', el).textContent = m; $('[data-s]', el).textContent = s; };
      tick(); setInterval(tick, 1000);
    });
    $$('[data-copy-link]').forEach((b) => b.addEventListener('click', () => { navigator.clipboard?.writeText(location.href.split('?')[0]); toast('Link copied'); }));
    $$('[data-share-wishlist]').forEach((b) => b.addEventListener('click', () => { navigator.clipboard?.writeText(location.origin + url('wishlist/') + '?items=' + wish.join(',')); toast('Wishlist link copied'); }));
    const shared = new URLSearchParams(location.search).get('items');
    if (shared && $('[data-wishlist-grid]')) { shared.split(',').forEach((id) => { if (byId[id] && !wish.includes(id)) wish.push(id); }); store.set('hp_wishlist', wish); }
    $$('[data-open-hours]').forEach((el) => {
      const hrs = JSON.parse(el.dataset.openHours); const now = new Date(); const day = now.getDay();
      const row = hrs.find(([d]) => (d === 'Su' ? day === 0 : day > 0)); if (!row) return;
      const [oh, om] = row[1].split(':').map(Number), [ch, cm] = row[2].split(':').map(Number); const mins = now.getHours() * 60 + now.getMinutes();
      const open = mins >= oh * 60 + om && mins < ch * 60 + cm; el.textContent = open ? '· Open now' : '· Closed now'; el.classList.add(open ? 'is-open' : 'is-closed');
    });
    document.addEventListener('click', (e) => { const a = e.target.closest('[data-product-card] a[href]'); if (a) { const c = a.closest('[data-product-card]'); const p = byId[c.dataset.id]; if (p) track('select_item', { item_list_name: c.dataset.list || '', items: [item(p)] }); } });
    // widget test page
    $$('[data-test-event]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.testEvent;
      if (k === 'add') { const avail = PRODUCTS.flatMap((p) => p.variants.filter((v) => v.available)); addToCart(avail[Math.floor(Math.random() * avail.length)].sku, 1); }
      if (k === 'wish') toggleWish(PRODUCTS[Math.floor(Math.random() * PRODUCTS.length)].id);
      if (k === 'search') track('search', null, { search_term: 'linen' });
      if (k === 'clear') { cart.items = []; saveCart(); }
    }));
  }
  // Size guide template (robe)
  if ($('[data-size-guide]')) document.body.insertAdjacentHTML('beforeend', `<template id="size-guide-tpl"><h2 id="generic-modal-title">Bathrobe size guide</h2><table class="data-table"><thead><tr><th>Size</th><th>Chest (in)</th><th>Length (in)</th><th>Fits US</th></tr></thead><tbody><tr><td>XS/S</td><td>34–38</td><td>45</td><td>0–8</td></tr><tr><td>M/L</td><td>39–44</td><td>47</td><td>10–16</td></tr><tr><td>XL/XXL</td><td>45–52</td><td>49</td><td>18+</td></tr></tbody></table><p class="small muted">Measure around the fullest part of your chest. Between sizes? Size up.</p></template>`);

  // ── Public API for widgets ──
  window.HarborStore = {
    version: '1.0.0', config: CFG,
    getProducts: () => PRODUCTS.slice(), getProduct: (k) => byId[k] || PRODUCTS.find((p) => p.slug === k) || null,
    getCart, addToCart: (sku, qty = 1) => addToCart(sku, qty, { silent: true }), removeFromCart: (sku) => cart.items.filter((i) => i.sku === sku).forEach((i) => removeLine(i.key)),
    clearCart: () => { cart.items = []; saveCart(); }, openCart: () => openDrawer('cart-drawer'),
    getWishlist: () => wish.slice(), getCustomer: () => store.get('hp_user', null), getOrders: () => store.get('hp_orders', []),
    getCurrency: () => currency, getConsent: () => store.get('hp_consent', null),
    pageType: document.body.className.replace('page-', '') || 'page',
  };

  // ── Boot ──
  renderCart(); renderWish(); renderMoney();
  initCollection(); initProduct(); initSearchPage(); initCheckout(); initConfirmation(); initAccount(); initTrack(); initConsent(); initMisc();
  renderMoney();
  emit('ready', { pageType: window.HarborStore.pageType, cart: getCart() });
})();
