#!/usr/bin/env node
/*
 * Harbor & Pine demo store — static site generator.
 *   node build.js                      → production build (GitHub Pages URL)
 *   BASE_PATH=/ SITE_URL=http://localhost:8080 node build.js   → local preview
 * Output goes to ./dist
 */
const fs = require('fs');
const path = require('path');
const { store, categories, products } = require('./src/data/catalog');
const content = require('./src/data/content');

const SITE_URL = (process.env.SITE_URL || 'https://lamstack.github.io/demo-store').replace(/\/$/, '').replace(/^(https?:\/\/[^/]+)/, (m) => m.toLowerCase());
const BASE = process.env.BASE_PATH ?? '/demo-store/';
const OUT = path.join(__dirname, 'dist');
const SRC = path.join(__dirname, 'src');
const NOW = new Date();
const TODAY = NOW.toISOString().slice(0, 10);
const IMAGES = fs.existsSync(path.join(SRC, 'data/images.json')) ? require('./src/data/images.json') : {};
const EMBED = fs.existsSync(path.join(SRC, 'embed.html')) ? fs.readFileSync(path.join(SRC, 'embed.html'), 'utf8') : '';

// ───────────────────────── helpers ─────────────────────────
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const url = (p = '') => BASE + p.replace(/^\//, '');
const abs = (p = '') => SITE_URL + '/' + p.replace(/^\//, '');
const money = (n) => '$' + Number(n).toFixed(2);
const moneyEl = (n, cls = '') => `<span class="money ${cls}" data-usd="${n}">${money(n)}</span>`;
const fmtDate = (d) => new Date(d + (d.length === 10 ? 'T12:00:00Z' : '')).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
const jsonLd = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`;
function hash(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let s = hash(seed); return () => { s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) >>> 0; return ((s ^ (s >>> 14)) >>> 0) / 4294967296; }; }
function write(rel, data) { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); }
function addDays(d, n) { const x = new Date(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }

// Images
function imgSet(key) { return IMAGES[key] && IMAGES[key].length ? IMAGES[key] : null; }
function imgUrl(raw, w, h) { return `${raw}?w=${w}${h ? `&h=${h}` : ''}&fit=crop&auto=format&q=75`; }
function placeholder(label, hue = 30) { return url(`assets/img/placeholder.svg#${encodeURIComponent(label)}`); }
function picture(key, { w = 800, h = 800, alt = '', cls = '', eager = false, sizes = '(max-width: 640px) 50vw, 25vw', index = 0 } = {}) {
  const set = imgSet(key);
  if (key === 'gift-card') {
    return `<img class="${cls}" src="${url('assets/img/gift-card.svg')}" alt="${esc(alt)}" width="${w}" height="${h}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
  }
  if (!set) return `<img class="${cls}" src="${url('assets/img/placeholder.svg')}" alt="${esc(alt)}" width="${w}" height="${h}" loading="lazy">`;
  const im = set[index % set.length];
  const ratio = h / w;
  const srcset = [400, 800, 1200, 1600].filter((x) => x <= w * 2).map((x) => `${imgUrl(im.raw, x, Math.round(x * ratio))} ${x}w`).join(', ');
  return `<img class="${cls}" src="${imgUrl(im.raw, w, h)}" srcset="${srcset}" sizes="${sizes}" alt="${esc(alt || im.alt)}" width="${w}" height="${h}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
}
function ogImage(key) {
  const set = imgSet(key);
  return set ? imgUrl(set[0].raw, 1200, 630) : abs('assets/img/logo.png');
}

// Colors → filter families
function family(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) { if (max === r) h = 60 * (((g - b) / d) % 6); else if (max === g) h = 60 * ((b - r) / d + 2); else h = 60 * ((r - g) / d + 4); }
  if (h < 0) h += 360;
  if (l > 0.9) return 'White';
  if (l < 0.2) return 'Black';
  if (s < 0.12) return l < 0.3 ? 'Black' : 'Grey';
  if (l > 0.7 && h >= 20 && h <= 70) return 'Natural';
  if (h < 15 || h >= 340) return 'Red';
  if (h < 45) return s > 0.5 && l > 0.45 ? 'Orange' : 'Brown';
  if (h < 70) return s < 0.4 ? 'Natural' : 'Gold';
  if (h < 170) return 'Green';
  if (h < 260) return 'Blue';
  return 'Purple';
}

// ───────────────────────── data prep ─────────────────────────
const catBy = Object.fromEntries(categories.map((c) => [c.slug, c]));
for (const p of products) {
  const opts = p.options || [];
  const combos = opts.reduce((acc, o) => acc.flatMap((a) => o.values.map((v) => [...a, v])), [[]]);
  p.variants = combos.map((vals) => {
    const key = vals.map((v) => v.v).join('|');
    const extra = vals.reduce((s, v) => s + (v.price || 0), 0);
    let stock = p.stock;
    const ov = p.stockOverrides || {};
    if (key in ov) stock = ov[key];
    else for (const v of vals) if (v.v in ov) stock = ov[v.v];
    const abbr = vals.map((v) => v.v.replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase()).join('-');
    return {
      key,
      title: vals.map((v) => v.v).join(' / ') || 'Default',
      options: Object.fromEntries(vals.map((v, i) => [opts[i].name, v.v])),
      price: p.price + extra,
      compareAt: p.compareAt ? p.compareAt + extra : null,
      sku: p.id + (abbr ? '-' + abbr : ''),
      stock,
      available: stock > 0 || !!p.backorder,
    };
  });
  p.inStock = p.variants.some((v) => v.stock > 0);
  p.minPrice = Math.min(...p.variants.map((v) => v.price));
  p.maxPrice = Math.max(...p.variants.map((v) => v.price));
  const colorOpt = opts.find((o) => o.values.some((v) => v.swatch));
  p.colors = colorOpt ? colorOpt.values.map((v) => ({ name: v.v, hex: v.swatch, family: family(v.swatch) })) : [];
  p.families = [...new Set(p.colors.map((c) => c.family))];
  p.onSale = !!p.compareAt;
  p.cat = catBy[p.category];
  p.url = url(`products/${p.slug}/`);
  p.image = imgSet(p.slug) ? imgUrl(imgSet(p.slug)[0].raw, 800, 800) : abs('assets/img/gift-card.png');
  p.reviews = makeReviews(p);
  p.distribution = distribution(p.rating, p.reviewCount);
}
const bySlug = Object.fromEntries(products.map((p) => [p.slug, p]));
const physical = products.filter((p) => !p.giftCard);

function makeReviews(p) {
  const pool = content.reviewPools[p.category] || content.reviewPools['kitchen-dining'];
  const r = rng(p.id);
  const out = [];
  const used = new Set();
  for (let i = 0; i < Math.min(8, p.reviewCount); i++) {
    let idx; do { idx = Math.floor(r() * pool.length); } while (used.has(idx) && used.size < pool.length); used.add(idx);
    const [rating, title, body] = pool[idx];
    const [name, loc] = content.reviewers[Math.floor(r() * content.reviewers.length)];
    const v = p.variants[Math.floor(r() * p.variants.length)];
    out.push({
      id: `${p.id}-R${i + 1}`,
      rating: p.rating >= 4.8 && rating < 4 ? 5 : rating,
      title, body, name, loc,
      date: addDays(TODAY, -Math.floor(r() * 420) - 3),
      verified: r() > 0.12,
      helpful: Math.floor(r() * 40),
      variant: v.key ? v.title : '',
    });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}
function distribution(avg, n) {
  let lo = 0, hi = 6, w;
  for (let it = 0; it < 40; it++) {
    const k = (lo + hi) / 2; w = [5, 4, 3, 2, 1].map((s) => Math.exp(-k * (5 - s)));
    const sum = w.reduce((a, b) => a + b); const mean = w.reduce((a, x, i) => a + x * (5 - i), 0) / sum;
    if (mean > avg) lo = k; else hi = k;
  }
  const sum = w.reduce((a, b) => a + b);
  const counts = w.map((x) => Math.round((x / sum) * n));
  counts[0] += n - counts.reduce((a, b) => a + b);
  return counts; // [5★,4★,3★,2★,1★]
}

// ───────────────────────── structured data ─────────────────────────
const ORG_ID = abs('#organization');
const organization = {
  '@context': 'https://schema.org',
  '@type': 'OnlineStore',
  '@id': ORG_ID,
  name: store.name,
  legalName: store.legalName,
  url: abs(''),
  logo: abs('assets/img/logo.png'),
  description: store.description,
  email: store.email,
  telephone: store.phone,
  foundingDate: store.founded,
  address: { '@type': 'PostalAddress', streetAddress: store.address.street, addressLocality: store.address.city, addressRegion: store.address.region, postalCode: store.address.postal, addressCountry: store.address.country },
  sameAs: Object.values(store.social),
  contactPoint: [{ '@type': 'ContactPoint', contactType: 'customer service', telephone: store.phone, email: store.email, availableLanguage: ['English'], areaServed: ['US', 'CA', 'GB'] }],
  hasMerchantReturnPolicy: returnPolicy(),
};
function returnPolicy() {
  return { '@type': 'MerchantReturnPolicy', applicableCountry: 'US', returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow', merchantReturnDays: store.returnDays, returnMethod: 'https://schema.org/ReturnByMail', returnFees: 'https://schema.org/FreeReturn' };
}
function shippingDetails() {
  return {
    '@type': 'OfferShippingDetails',
    shippingRate: { '@type': 'MonetaryAmount', value: 6.95, currency: 'USD' },
    shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'US' },
    deliveryTime: {
      '@type': 'ShippingDeliveryTime',
      handlingTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 1, unitCode: 'DAY' },
      transitTime: { '@type': 'QuantitativeValue', minValue: 4, maxValue: 7, unitCode: 'DAY' },
    },
  };
}
function breadcrumbLd(items) {
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(href) })) };
}
function availabilityUrl(v, p) {
  if (v.stock > 5) return 'https://schema.org/InStock';
  if (v.stock > 0) return 'https://schema.org/LimitedAvailability';
  if (p.backorder) return 'https://schema.org/BackOrder';
  return 'https://schema.org/OutOfStock';
}
function productLd(p) {
  const priceValidUntil = addDays(TODAY, 365);
  const imgs = (imgSet(p.slug) || []).map((i) => imgUrl(i.raw, 1200, 1200));
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': abs(`products/${p.slug}/#product`),
    name: p.name,
    description: [p.short, ...p.description].join(' '),
    sku: p.id,
    mpn: p.id,
    url: abs(`products/${p.slug}/`),
    image: imgs.length ? imgs : [abs('assets/img/gift-card.png')],
    brand: { '@type': 'Brand', name: store.name },
    category: p.cat.name,
    material: p.specs.Material,
    countryOfOrigin: p.specs.Origin,
    aggregateRating: { '@type': 'AggregateRating', ratingValue: p.rating, reviewCount: p.reviewCount, bestRating: 5, worstRating: 1 },
    review: p.reviews.slice(0, 5).map((r) => ({
      '@type': 'Review', name: r.title, reviewBody: r.body, datePublished: r.date,
      author: { '@type': 'Person', name: r.name },
      reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5 },
    })),
    offers: p.variants.map((v) => ({
      '@type': 'Offer',
      url: abs(`products/${p.slug}/`) + (v.key ? `?variant=${encodeURIComponent(v.sku)}` : ''),
      sku: v.sku,
      name: v.key ? `${p.name} — ${v.title}` : p.name,
      price: v.price.toFixed(2),
      priceCurrency: 'USD',
      priceValidUntil,
      itemCondition: 'https://schema.org/NewCondition',
      availability: availabilityUrl(v, p),
      seller: { '@id': ORG_ID },
      ...(p.digital ? {} : { shippingDetails: shippingDetails(), hasMerchantReturnPolicy: returnPolicy() }),
    })),
  };
}

// ───────────────────────── layout ─────────────────────────
const navCats = categories.map((c) => [c.name, `collections/${c.slug}/`]);
const SPRITE = fs.readFileSync(path.join(SRC, 'assets/img/icons.svg'), 'utf8');

function layout({ title, description, path: pagePath, body, ld = [], og = {}, noindex = false, bodyClass = '', breadcrumbs = null, head = '' }) {
  const canonical = abs(pagePath);
  const fullTitle = pagePath === '' ? title : `${title} | ${store.name}`;
  const ogImg = og.image || ogImage('_hero');
  const crumbsHtml = breadcrumbs ? breadcrumbNav(breadcrumbs) : '';
  const lds = [...ld, ...(breadcrumbs ? [breadcrumbLd(breadcrumbs)] : [])];
  const clientCfg = {
    base: BASE, siteUrl: SITE_URL, currency: store.currency, currencies: store.currencies,
    freeShippingThreshold: store.freeShippingThreshold, taxRate: store.taxRate, promoCodes: store.promoCodes,
    shippingMethods: store.shippingMethods, storeName: store.name,
  };
  return `<!DOCTYPE html>
<html lang="en-US" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
<meta name="robots" content="${noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'}">
<meta name="theme-color" content="#1f3a34">
<meta name="format-detection" content="telephone=no">
<meta property="og:site_name" content="${esc(store.name)}">
<meta property="og:locale" content="en_US">
<meta property="og:type" content="${og.type || 'website'}">
<meta property="og:title" content="${esc(og.title || title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${esc(ogImg)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(og.imageAlt || title)}">
${og.extra || ''}<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(og.title || title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(ogImg)}">
<link rel="icon" href="${url('favicon.svg')}" type="image/svg+xml">
<link rel="icon" href="${url('favicon.ico')}" sizes="32x32">
<link rel="apple-touch-icon" href="${url('assets/img/apple-touch-icon.png')}">
<link rel="manifest" href="${url('site.webmanifest')}">
<link rel="alternate" type="application/rss+xml" title="${esc(store.name)} Journal" href="${url('blog/feed.xml')}">
<link rel="preconnect" href="https://images.unsplash.com" crossorigin>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600&family=Inter:wght@400;500;600&display=swap">
<link rel="stylesheet" href="${url('assets/css/style.css')}">
${head}${lds.map(jsonLd).join('\n')}
<script>window.STORE_CONFIG=${JSON.stringify(clientCfg)};window.dataLayer=window.dataLayer||[];</script>
<script src="${url('assets/js/app.js')}" defer></script>
</head>
<body class="${bodyClass}">
${SPRITE}
<a class="skip-link" href="#main">Skip to content</a>
${header()}
<main id="main" tabindex="-1">
${crumbsHtml}
${body}
</main>
${footer()}
${overlays()}
${EMBED}
</body>
</html>`;
}

function header() {
  const msgs = [
    `Free US shipping on orders over $${store.freeShippingThreshold}`,
    `${store.returnDays}-day free returns · 5-year repair promise`,
    'Use code WELCOME10 for 10% off your first order',
  ];
  return `<div class="topbar" role="region" aria-label="Announcements">
  <div class="container topbar__inner">
    <p class="topbar__demo"><strong>Demo store</strong> — no real orders or payments</p>
    <div class="announce" data-rotator>${msgs.map((m, i) => `<p class="announce__msg${i ? '' : ' is-active'}">${esc(m)}</p>`).join('')}</div>
    <div class="topbar__links">
      <a href="${url('stores/')}">${icon('pin')} Stores</a>
      <a href="${url('track-order/')}">Track order</a>
      <label class="visually-hidden" for="currency">Currency</label>
      <select id="currency" class="currency-select" data-currency-select>
        ${Object.keys(store.currencies).map((c) => `<option value="${c}">${c}</option>`).join('')}
      </select>
    </div>
  </div>
</div>
<header class="site-header" data-header>
  <div class="container site-header__inner">
    <button class="icon-btn menu-toggle" type="button" aria-label="Open menu" aria-controls="mobile-nav" aria-expanded="false" data-open="mobile-nav">${icon('menu')}</button>
    <a class="logo" href="${url('')}" aria-label="${esc(store.name)} home">
      <svg class="logo__mark" viewBox="0 0 40 40" aria-hidden="true"><use href="#i-logo"/></svg>
      <span class="logo__text">Harbor <em>&amp;</em> Pine</span>
    </a>
    <nav class="main-nav" aria-label="Main">
      <ul>
        <li class="has-mega">
          <a href="${url('shop/')}" aria-haspopup="true">Shop ${icon('chevron-down', 'icon--sm')}</a>
          <div class="mega">
            <div class="mega__cols">
              <div><p class="mega__title">Categories</p><ul>${navCats.map(([n, h]) => `<li><a href="${url(h)}">${esc(n)}</a></li>`).join('')}<li><a href="${url('shop/')}"><strong>Shop all</strong></a></li></ul></div>
              <div><p class="mega__title">Featured</p><ul>
                <li><a href="${url('collections/new-arrivals/')}">New arrivals</a></li>
                <li><a href="${url('collections/best-sellers/')}">Best sellers</a></li>
                <li><a href="${url('collections/gifts/')}">Gift guide</a></li>
                <li><a href="${url('collections/sale/')}">Sale</a></li>
                <li><a href="${url('products/gift-card/')}">Gift cards</a></li>
              </ul></div>
              <a class="mega__promo" href="${url('collections/sale/')}">
                ${picture('stonewashed-linen-duvet-cover', { w: 480, h: 320, alt: 'Stonewashed linen bedding on sale', sizes: '240px' })}
                <span><strong>Winter sale</strong> Up to 25% off linen, cast iron &amp; lighting</span>
              </a>
            </div>
          </div>
        </li>
        <li><a href="${url('collections/new-arrivals/')}">New</a></li>
        <li><a href="${url('collections/best-sellers/')}">Best Sellers</a></li>
        <li><a href="${url('collections/sale/')}" class="nav-sale">Sale</a></li>
        <li><a href="${url('blog/')}">Journal</a></li>
        <li><a href="${url('about/')}">About</a></li>
      </ul>
    </nav>
    <div class="header-actions">
      <button class="icon-btn" type="button" aria-label="Search" data-open="search">${icon('search')}</button>
      <a class="icon-btn hide-sm" href="${url('account/')}" aria-label="Account">${icon('user')}</a>
      <a class="icon-btn" href="${url('wishlist/')}" aria-label="Wishlist">${icon('heart')}<span class="badge-count" data-wishlist-count hidden>0</span></a>
      <button class="icon-btn" type="button" aria-label="Cart" data-open="cart-drawer">${icon('bag')}<span class="badge-count" data-cart-count hidden>0</span></button>
    </div>
  </div>
</header>`;
}

function breadcrumbNav(items) {
  return `<nav class="breadcrumbs container" aria-label="Breadcrumb"><ol>${items
    .map(([n, h], i) => (i === items.length - 1 ? `<li><span aria-current="page">${esc(n)}</span></li>` : `<li><a href="${url(h)}">${esc(n)}</a></li>`))
    .join('')}</ol></nav>`;
}

function footer() {
  const pay = ['Visa', 'Mastercard', 'Amex', 'Discover', 'PayPal', 'Apple Pay', 'Google Pay'];
  return `<section class="newsletter" aria-labelledby="nl-title">
  <div class="container newsletter__inner">
    <div>
      <h2 id="nl-title">Join the Harbor &amp; Pine letter</h2>
      <p>New arrivals, care guides and members-only sales. One or two emails a month, unsubscribe anytime.</p>
    </div>
    <form class="newsletter__form" data-newsletter novalidate>
      <label class="visually-hidden" for="nl-email">Email address</label>
      <input id="nl-email" type="email" name="email" placeholder="you@example.com" autocomplete="email" required>
      <button class="btn btn--accent" type="submit">Subscribe</button>
      <p class="form-msg" role="status" aria-live="polite"></p>
    </form>
  </div>
</section>
<footer class="site-footer">
  <div class="container footer-grid">
    <div class="footer-brand">
      <a class="logo logo--light" href="${url('')}"><svg class="logo__mark" viewBox="0 0 40 40" aria-hidden="true"><use href="#i-logo"/></svg><span class="logo__text">Harbor <em>&amp;</em> Pine</span></a>
      <p>${esc(store.tagline)}. Small-batch goods, made to be used for years.</p>
      <address>
        ${esc(store.address.street)}<br>${esc(store.address.city)}, ${store.address.region} ${store.address.postal}<br>
        <a href="tel:${store.phone}">${store.phoneDisplay}</a> · <a href="mailto:${store.email}">${store.email}</a>
      </address>
      <ul class="social" aria-label="Social media">
        ${Object.entries(store.social).map(([k, v]) => `<li><a href="${v}" rel="noopener" target="_blank" aria-label="${k}">${icon(k)}</a></li>`).join('')}
      </ul>
    </div>
    <nav aria-label="Shop"><h2>Shop</h2><ul>${navCats.map(([n, h]) => `<li><a href="${url(h)}">${esc(n)}</a></li>`).join('')}<li><a href="${url('products/gift-card/')}">Gift cards</a></li></ul></nav>
    <nav aria-label="Help"><h2>Help</h2><ul>
      <li><a href="${url('faq/')}">FAQ</a></li>
      <li><a href="${url('shipping-returns/')}">Shipping &amp; returns</a></li>
      <li><a href="${url('track-order/')}">Track your order</a></li>
      <li><a href="${url('contact/')}">Contact us</a></li>
      <li><a href="${url('account/')}">My account</a></li>
    </ul></nav>
    <nav aria-label="Company"><h2>Company</h2><ul>
      <li><a href="${url('about/')}">Our story</a></li>
      <li><a href="${url('stores/')}">Store locations</a></li>
      <li><a href="${url('blog/')}">Journal</a></li>
      <li><a href="${url('widget-test/')}">Widget test page</a></li>
    </ul></nav>
  </div>
  <div class="container footer-bottom">
    <ul class="payments" aria-label="Accepted payment methods">${pay.map((p) => `<li>${p}</li>`).join('')}</ul>
    <p>© ${NOW.getUTCFullYear()} ${esc(store.legalName)}. This is a demonstration storefront: no products are sold and no payments are processed.</p>
    <ul class="legal-links">
      <li><a href="${url('privacy-policy/')}">Privacy</a></li>
      <li><a href="${url('terms/')}">Terms</a></li>
      <li><a href="${url('accessibility/')}">Accessibility</a></li>
      <li><a href="${url('sitemap.xml')}">Sitemap</a></li>
      <li><button type="button" class="link-btn" data-cookie-settings>Cookie settings</button></li>
    </ul>
  </div>
</footer>`;
}

function overlays() {
  return `<div class="drawer" id="mobile-nav" data-drawer="left" hidden>
  <div class="drawer__panel" role="dialog" aria-modal="true" aria-label="Menu">
    <div class="drawer__head"><span class="drawer__title">Menu</span><button class="icon-btn" type="button" data-close aria-label="Close menu">${icon('close')}</button></div>
    <nav class="mobile-nav" aria-label="Mobile">
      <ul>
        <li><a href="${url('shop/')}">Shop all</a></li>
        ${navCats.map(([n, h]) => `<li><a href="${url(h)}">${esc(n)}</a></li>`).join('')}
        <li><a href="${url('collections/new-arrivals/')}">New arrivals</a></li>
        <li><a href="${url('collections/best-sellers/')}">Best sellers</a></li>
        <li><a href="${url('collections/sale/')}" class="nav-sale">Sale</a></li>
        <li><a href="${url('blog/')}">Journal</a></li>
        <li><a href="${url('about/')}">About</a></li>
        <li><a href="${url('stores/')}">Stores</a></li>
        <li><a href="${url('account/')}">Account</a></li>
        <li><a href="${url('contact/')}">Contact</a></li>
      </ul>
    </nav>
  </div>
</div>
<div class="drawer" id="cart-drawer" data-drawer="right" hidden>
  <div class="drawer__panel" role="dialog" aria-modal="true" aria-labelledby="cart-drawer-title">
    <div class="drawer__head"><h2 class="drawer__title" id="cart-drawer-title">Your cart <span data-cart-count-text></span></h2><button class="icon-btn" type="button" data-close aria-label="Close cart">${icon('close')}</button></div>
    <div class="ship-progress" data-ship-progress></div>
    <div class="drawer__body" data-cart-items></div>
    <div class="drawer__foot" data-cart-foot>
      <div class="summary-row"><span>Subtotal</span><strong data-cart-subtotal>$0.00</strong></div>
      <p class="muted small">Taxes and shipping calculated at checkout.</p>
      <a class="btn btn--primary btn--block" href="${url('checkout/')}" data-checkout-link>Checkout</a>
      <a class="btn btn--ghost btn--block" href="${url('cart/')}">View cart</a>
    </div>
  </div>
</div>
<div class="search-overlay" id="search" hidden>
  <div class="search-overlay__panel" role="dialog" aria-modal="true" aria-label="Search products">
    <form class="search-form container" action="${url('search/')}" method="get" role="search">
      ${icon('search')}
      <label class="visually-hidden" for="search-input">Search products</label>
      <input id="search-input" type="search" name="q" placeholder="Search mugs, linen, cast iron…" autocomplete="off" data-search-input>
      <button class="icon-btn" type="button" data-close aria-label="Close search">${icon('close')}</button>
    </form>
    <div class="container search-results" data-search-results>
      <p class="muted small">Popular: <a href="${url('search/?q=mug')}">mug</a> · <a href="${url('search/?q=linen')}">linen</a> · <a href="${url('search/?q=coffee')}">coffee</a> · <a href="${url('search/?q=wool')}">wool</a> · <a href="${url('search/?q=gift')}">gift</a></p>
    </div>
  </div>
</div>
<div class="modal" id="quick-view" hidden><div class="modal__panel modal__panel--wide" role="dialog" aria-modal="true" aria-label="Quick view"><button class="icon-btn modal__close" type="button" data-close aria-label="Close">${icon('close')}</button><div data-quick-view-body></div></div></div>
<div class="modal" id="generic-modal" hidden><div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="generic-modal-title"><button class="icon-btn modal__close" type="button" data-close aria-label="Close">${icon('close')}</button><div data-modal-body></div></div></div>
<div class="cookie-banner" data-cookie-banner hidden role="region" aria-label="Cookie consent">
  <p>We use cookies for cart, preferences and (optional) analytics. <a href="${url('privacy-policy/#cookies')}">Learn more</a>.</p>
  <div class="cookie-banner__actions">
    <button class="btn btn--ghost btn--sm" type="button" data-cookie="reject">Reject optional</button>
    <button class="btn btn--ghost btn--sm" type="button" data-cookie="manage">Manage</button>
    <button class="btn btn--primary btn--sm" type="button" data-cookie="accept">Accept all</button>
  </div>
</div>
<div class="toasts" aria-live="polite" aria-atomic="false" data-toasts></div>
<script id="products-data" type="application/json">${JSON.stringify(clientProducts()).replace(/</g, '\\u003c')}</script>`;
}

let _cp;
function clientProducts() {
  if (_cp) return _cp;
  _cp = products.map((p) => ({
    id: p.id, slug: p.slug, name: p.name, url: p.url, category: p.cat.name, categorySlug: p.category,
    price: p.minPrice, compareAt: p.compareAt || null, rating: p.rating, reviewCount: p.reviewCount,
    image: imgSet(p.slug) ? imgUrl(imgSet(p.slug)[0].raw, 300, 300) : url('assets/img/gift-card.svg'),
    tags: p.tags, badges: p.badges, inStock: p.inStock || !!p.backorder, digital: !!p.digital,
    options: (p.options || []).map((o) => ({ name: o.name, values: o.values.map((v) => ({ v: v.v, swatch: v.swatch || null })) })),
    variants: p.variants.map((v) => ({ key: v.key, title: v.title, sku: v.sku, price: v.price, compareAt: v.compareAt, stock: v.stock, available: v.available, options: v.options })),
    short: p.short,
  }));
  return _cp;
}

// ───────────────────────── components ─────────────────────────
function stars(rating, label = true) {
  const pct = Math.round((rating / 5) * 100);
  return `<span class="stars" style="--pct:${pct}%" ${label ? `role="img" aria-label="Rated ${rating} out of 5"` : 'aria-hidden="true"'}><span class="stars__fill"></span></span>`;
}
function priceBlock(p, v) {
  const price = v ? v.price : p.minPrice;
  const cmp = v ? v.compareAt : p.compareAt;
  const from = !v && p.minPrice !== p.maxPrice ? '<span class="price__from">From</span> ' : '';
  return `<span class="price${cmp ? ' price--sale' : ''}">${from}${moneyEl(price, 'price__now')}${cmp ? ` <s class="price__was">${moneyEl(cmp)}</s>` : ''}</span>`;
}
function badgeHtml(p) {
  const out = [];
  if (!p.inStock && !p.backorder) out.push('<span class="tag tag--muted">Sold out</span>');
  else if (p.backorder && !p.inStock) out.push('<span class="tag tag--muted">Pre-order</span>');
  if (p.onSale) out.push(`<span class="tag tag--sale">-${Math.round((1 - p.price / p.compareAt) * 100)}%</span>`);
  if (p.badges.includes('new')) out.push('<span class="tag tag--new">New</span>');
  if (p.badges.includes('bestseller')) out.push('<span class="tag">Best seller</span>');
  return out.length ? `<div class="card__tags">${out.join('')}</div>` : '';
}
function productCard(p, { eager = false, listName = '' } = {}) {
  const set = imgSet(p.slug);
  return `<article class="card" data-product-card data-id="${p.id}" data-slug="${p.slug}" data-name="${esc(p.name)}" data-price="${p.minPrice}" data-rating="${p.rating}" data-reviews="${p.reviewCount}" data-category="${p.category}" data-families="${p.families.join(',')}" data-instock="${p.inStock || p.backorder ? 1 : 0}" data-sale="${p.onSale ? 1 : 0}" data-date="${p.dateAdded}" data-list="${esc(listName)}">
  <div class="card__media">
    <a href="${p.url}" tabindex="-1" aria-hidden="true">
      ${picture(p.slug, { w: 600, h: 600, alt: p.name, eager, cls: 'card__img' })}
      ${set && set[1] ? picture(p.slug, { w: 600, h: 600, alt: '', index: 1, cls: 'card__img card__img--alt' }) : ''}
    </a>
    ${badgeHtml(p)}
    <button class="icon-btn card__wish" type="button" aria-label="Add ${esc(p.name)} to wishlist" aria-pressed="false" data-wishlist-toggle="${p.id}">${icon('heart')}</button>
    <button class="card__quick" type="button" data-quick-view="${p.id}">Quick view</button>
  </div>
  <div class="card__body">
    <p class="card__cat">${esc(p.cat.name)}</p>
    <h3 class="card__title"><a href="${p.url}">${esc(p.name)}</a></h3>
    <div class="card__rating">${stars(p.rating)} <span class="muted small">${p.rating} (${p.reviewCount})</span></div>
    ${priceBlock(p)}
    ${p.colors.length ? `<ul class="swatches swatches--sm" aria-label="Available colors">${p.colors.slice(0, 5).map((c) => `<li><span class="swatch" style="--c:${c.hex}" title="${esc(c.name)}"></span><span class="visually-hidden">${esc(c.name)}</span></li>`).join('')}${p.colors.length > 5 ? `<li class="small muted">+${p.colors.length - 5}</li>` : ''}</ul>` : ''}
  </div>
</article>`;
}
function productGrid(list, opts = {}) { return `<div class="grid grid--products" data-product-grid>${list.map((p, i) => productCard(p, { ...opts, eager: opts.eager && i < 4 })).join('')}</div>`; }
function section(title, inner, { link, linkText = 'View all', id, intro } = {}) {
  return `<section class="section container"${id ? ` id="${id}"` : ''}>
  <div class="section__head"><div><h2>${title}</h2>${intro ? `<p class="muted">${intro}</p>` : ''}</div>${link ? `<a class="link-arrow" href="${url(link)}">${linkText} ${icon('arrow-right', 'icon--sm')}</a>` : ''}</div>
  ${inner}
</section>`;
}
function uspBar() {
  const items = [
    ['truck', 'Free shipping over $75', 'Fast, carbon-neutral delivery'],
    ['return', '30-day free returns', 'Changed your mind? No problem'],
    ['shield', '5-year repair promise', 'On bags & leather goods'],
    ['leaf', 'Plastic-free packaging', 'Recycled & compostable'],
  ];
  return `<ul class="usp container">${items.map(([i, t, s]) => `<li>${icon(i, 'icon--lg')}<div><strong>${t}</strong><span>${s}</span></div></li>`).join('')}</ul>`;
}
function accordion(items, name = 'acc') {
  return `<div class="accordion">${items.map(([q, a], i) => `<details class="accordion__item" ${i === 0 && name === 'pdp' ? 'open' : ''}><summary>${esc(q)}${icon('plus', 'icon--sm')}</summary><div class="accordion__body">${a}</div></details>`).join('')}</div>`;
}
function renderBody(blocks) {
  return blocks.map(([t, c]) => {
    if (t === 'p') return `<p>${esc(c)}</p>`;
    if (t === 'h2') return `<h2 id="${c.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}">${esc(c)}</h2>`;
    if (t === 'ul' || t === 'ol') return `<${t}>${c.map((x) => `<li>${esc(x)}</li>`).join('')}</${t}>`;
    return '';
  }).join('\n');
}

// ───────────────────────── pages ─────────────────────────
const pages = []; // {path, file, html, sitemap:{priority, changefreq, lastmod, images}}
function addPage(p, html, sm = {}) {
  const file = p === '' ? 'index.html' : p.endsWith('.html') ? p : p + 'index.html';
  write(file, html);
  if (sm !== false) pages.push({ path: p, ...sm });
}

const bestSellers = physical.filter((p) => p.badges.includes('bestseller')).sort((a, b) => b.reviewCount - a.reviewCount);
const newArrivals = [...physical].sort((a, b) => b.dateAdded.localeCompare(a.dateAdded));
const onSale = physical.filter((p) => p.onSale);
const gifts = products.filter((p) => p.tags.some((t) => t.startsWith('gift')));

// Home
(function home() {
  const ld = [
    organization,
    {
      '@context': 'https://schema.org', '@type': 'WebSite', '@id': abs('#website'), url: abs(''), name: store.name, publisher: { '@id': ORG_ID }, inLanguage: 'en-US',
      potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: abs('search/') + '?q={search_term_string}' }, 'query-input': 'required name=search_term_string' },
    },
  ];
  const body = `
<section class="hero">
  <div class="hero__media">${picture('_hero', { w: 1600, h: 900, alt: 'A warm, sunlit living room styled with linen, wool and ceramics', eager: true, sizes: '100vw' })}</div>
  <div class="container hero__content">
    <p class="eyebrow">Winter collection 2026</p>
    <h1>Well-made goods for home, kitchen &amp; the outdoors</h1>
    <p class="hero__lead">Stoneware, linen, cast iron and waxed canvas from independent workshops — designed to be used every day and kept for years.</p>
    <div class="hero__ctas"><a class="btn btn--primary btn--lg" href="${url('shop/')}">Shop the collection</a><a class="btn btn--light btn--lg" href="${url('collections/sale/')}">Winter sale — up to 25% off</a></div>
  </div>
</section>
${uspBar()}
<section class="section container" aria-labelledby="cats-title">
  <div class="section__head"><h2 id="cats-title">Shop by category</h2><a class="link-arrow" href="${url('shop/')}">Shop all ${icon('arrow-right', 'icon--sm')}</a></div>
  <ul class="cat-grid">${categories.map((c) => `<li><a class="cat-tile" href="${url(`collections/${c.slug}/`)}">${picture(c.image, { w: 600, h: 750, alt: c.name, sizes: '(max-width:640px) 50vw, 16vw', index: c.slug === 'outdoor' ? 1 : 0 })}<span class="cat-tile__label">${esc(c.name)}<small>${physical.filter((p) => p.category === c.slug).length} products</small></span></a></li>`).join('')}</ul>
</section>
${section('Best sellers', productGrid(bestSellers.slice(0, 8), { listName: 'Home – Best sellers' }), { link: 'collections/best-sellers/', intro: 'The pieces our customers reorder, gift and recommend most.' })}
<section class="promo container">
  <div class="promo__media">${picture('cast-iron-skillet', { w: 900, h: 700, alt: 'Pre-seasoned cast iron skillet on a stovetop', sizes: '(max-width: 800px) 100vw, 50vw' })}</div>
  <div class="promo__body">
    <p class="eyebrow">Limited time</p>
    <h2>The winter sale is on</h2>
    <p>Save up to 25% on our stonewashed linen duvet covers, smooth-milled cast iron, solid brass lighting and waxed canvas picnic blankets. While stocks last.</p>
    <div class="countdown" data-countdown="${addDays(TODAY, 9)}T23:59:59" aria-live="off"><span><b data-d>0</b>days</span><span><b data-h>0</b>hrs</span><span><b data-m>0</b>min</span><span><b data-s>0</b>sec</span></div>
    <a class="btn btn--primary" href="${url('collections/sale/')}">Shop the sale</a>
  </div>
</section>
${section('New arrivals', productGrid(newArrivals.slice(0, 4), { listName: 'Home – New arrivals' }), { link: 'collections/new-arrivals/', intro: 'Fresh from our partner workshops this season.' })}
<section class="story container">
  <div class="story__body">
    <p class="eyebrow">Our story</p>
    <h2>Fewer, better things</h2>
    <p>We started Harbor &amp; Pine in a Portland garage in ${store.founded} with one idea: the objects you use every day should be honest, beautiful and built to last. Today we work with 30+ independent workshops in 12 countries, paying fair prices and visiting every one of them.</p>
    <ul class="stats"><li><strong>30+</strong> partner workshops</li><li><strong>48k</strong> happy customers</li><li><strong>4.8★</strong> average rating</li></ul>
    <a class="btn btn--ghost" href="${url('about/')}">Read our story</a>
  </div>
  <div class="story__media">${picture('_about', { w: 900, h: 1000, alt: 'A craftsperson working in a small workshop', sizes: '(max-width: 800px) 100vw, 50vw' })}</div>
</section>
<section class="section container testimonials" aria-labelledby="t-title">
  <h2 id="t-title" class="center">What customers say</h2>
  <div class="t-grid">${content.testimonials.map(([q, w]) => `<figure>${stars(5)}<blockquote><p>${esc(q)}</p></blockquote><figcaption>— ${esc(w)}</figcaption></figure>`).join('')}</div>
</section>
${section('From the journal', `<div class="grid grid--3">${content.posts.slice(0, 3).map(postCard).join('')}</div>`, { link: 'blog/', linkText: 'All articles' })}
`;
  addPage('', layout({ title: `${store.name} — ${store.tagline}`, description: 'Shop durable stoneware, cast iron, linen bedding, coffee gear, wool throws and waxed canvas bags. Free US shipping over $75 and 30-day free returns.', path: '', body, ld, og: { image: ogImage('_hero') }, bodyClass: 'page-home' }), { priority: 1.0, changefreq: 'daily' });
})();

function postCard(post) {
  return `<article class="post-card">
  <a href="${url(`blog/${post.slug}/`)}" class="post-card__media" tabindex="-1" aria-hidden="true">${picture(post.image, { w: 800, h: 520, alt: post.title, sizes: '(max-width:640px) 100vw, 33vw' })}</a>
  <p class="post-card__meta"><time datetime="${post.date}">${fmtDate(post.date)}</time> · ${esc(post.tags[0])}</p>
  <h3><a href="${url(`blog/${post.slug}/`)}">${esc(post.title)}</a></h3>
  <p class="muted">${esc(post.description)}</p>
</article>`;
}

// Collections
function collectionPage({ slug, pathRel, name, h1, description, intro, list, crumbs, seoText = '', showCatFilter = false }) {
  const priceRanges = [['0-25', 'Under $25'], ['25-50', '$25 – $50'], ['50-100', '$50 – $100'], ['100-200', '$100 – $200'], ['200-99999', '$200+']];
  const fams = [...new Set(list.flatMap((p) => p.families))].sort();
  const famHex = {}; list.forEach((p) => p.colors.forEach((c) => { famHex[c.family] ||= c.hex; }));
  const cats = [...new Set(list.map((p) => p.category))];
  const ld = [{
    '@context': 'https://schema.org', '@type': 'CollectionPage', name: h1, description, url: abs(pathRel), isPartOf: { '@id': abs('#website') },
    mainEntity: { '@type': 'ItemList', numberOfItems: list.length, itemListElement: list.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(`products/${p.slug}/`), name: p.name })) },
  }];
  const body = `
<header class="collection-hero container">
  <h1>${esc(h1)}</h1>
  <p class="lead">${esc(intro)}</p>
  ${slug !== 'shop' ? '' : `<ul class="chips">${categories.map((c) => `<li><a class="chip" href="${url(`collections/${c.slug}/`)}">${esc(c.name)}</a></li>`).join('')}</ul>`}
</header>
<div class="container collection" data-collection="${slug}" data-list-name="${esc(name)}">
  <aside class="filters" id="filters" aria-label="Product filters" data-filters>
    <div class="filters__head"><h2>Filter</h2><button class="icon-btn filters__close" type="button" data-filters-close aria-label="Close filters">${icon('close')}</button></div>
    ${showCatFilter ? `<fieldset><legend>Category</legend>${cats.map((c) => `<label class="check"><input type="checkbox" name="category" value="${c}"> ${esc(catBy[c].name)} <span class="muted">(${list.filter((p) => p.category === c).length})</span></label>`).join('')}</fieldset>` : ''}
    <fieldset><legend>Price</legend>${priceRanges.map(([v, l]) => `<label class="check"><input type="checkbox" name="price" value="${v}"> ${l}</label>`).join('')}</fieldset>
    ${fams.length ? `<fieldset><legend>Color</legend><div class="color-filters">${fams.map((f) => `<label class="color-check" title="${f}"><input type="checkbox" name="color" value="${f}"><span class="swatch" style="--c:${famHex[f]}"></span><span>${f}</span></label>`).join('')}</div></fieldset>` : ''}
    <fieldset><legend>Availability</legend><label class="check"><input type="checkbox" name="instock" value="1"> In stock only</label><label class="check"><input type="checkbox" name="sale" value="1"> On sale</label></fieldset>
    <fieldset><legend>Rating</legend><label class="check"><input type="radio" name="rating" value="0" checked> Any</label><label class="check"><input type="radio" name="rating" value="4.5"> ${stars(4.5, false)} 4.5 &amp; up</label><label class="check"><input type="radio" name="rating" value="4.7"> ${stars(4.7, false)} 4.7 &amp; up</label></fieldset>
    <button class="btn btn--ghost btn--block" type="button" data-filters-reset>Clear all filters</button>
  </aside>
  <div class="collection__main">
    <div class="toolbar">
      <button class="btn btn--ghost btn--sm filters-open" type="button" data-filters-open>${icon('filter', 'icon--sm')} Filter</button>
      <p class="toolbar__count" aria-live="polite"><span data-result-count>${list.length}</span> products</p>
      <div class="toolbar__right">
        <label for="sort-${slug}" class="small muted">Sort by</label>
        <select id="sort-${slug}" data-sort>
          <option value="featured">Featured</option>
          <option value="best">Best selling</option>
          <option value="rating">Top rated</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
          <option value="new">Newest</option>
          <option value="az">Alphabetical A–Z</option>
        </select>
        <div class="view-toggle" role="group" aria-label="Layout"><button class="icon-btn is-active" type="button" data-view="grid" aria-label="Grid view" aria-pressed="true">${icon('grid')}</button><button class="icon-btn" type="button" data-view="list" aria-label="List view" aria-pressed="false">${icon('list')}</button></div>
      </div>
    </div>
    <div class="active-filters" data-active-filters></div>
    ${productGrid(list, { eager: true, listName: name })}
    <p class="empty-state" data-empty hidden>No products match those filters. <button type="button" class="link-btn" data-filters-reset>Clear filters</button></p>
    <div class="load-more" data-load-more hidden><p class="small muted" data-load-more-text></p><div class="progress"><span data-load-more-bar></span></div><button class="btn btn--ghost" type="button" data-load-more-btn>Load more</button></div>
  </div>
</div>
${seoText ? `<section class="container seo-text"><h2>About ${esc(name)}</h2><p>${esc(seoText)}</p></section>` : ''}`;
  addPage(pathRel, layout({ title: h1, description, path: pathRel, body, ld, breadcrumbs: crumbs, og: { image: ogImage(list[0]?.slug) }, bodyClass: 'page-collection' }), { priority: 0.8, changefreq: 'weekly', images: list.slice(0, 10).map((p) => p.slug) });
}

collectionPage({ slug: 'shop', pathRel: 'shop/', name: 'All products', h1: 'Shop all products', description: `Browse all ${products.length} Harbor & Pine products: kitchen, coffee & tea, home decor, bedding & bath, outdoor gear and bags. Free shipping over $75.`, intro: 'Everything we make and stock, from hand-thrown mugs to waxed canvas backpacks.', list: products, crumbs: [['Home', ''], ['Shop', 'shop/']], showCatFilter: true, seoText: store.description });
for (const c of categories) {
  const list = physical.filter((p) => p.category === c.slug);
  collectionPage({ slug: c.slug, pathRel: `collections/${c.slug}/`, name: c.name, h1: c.name, description: `${c.short} Shop ${list.length} ${c.name.toLowerCase()} products with free US shipping over $75 and 30-day returns.`, intro: c.short, list, crumbs: [['Home', ''], ['Shop', 'shop/'], [c.name, `collections/${c.slug}/`]], seoText: c.description });
}
collectionPage({ slug: 'new-arrivals', pathRel: 'collections/new-arrivals/', name: 'New arrivals', h1: 'New arrivals', description: 'The newest Harbor & Pine products: just-landed linen, wool, ceramics and outdoor gear from our partner workshops.', intro: 'Just landed from our partner workshops.', list: newArrivals.slice(0, 12), crumbs: [['Home', ''], ['Shop', 'shop/'], ['New arrivals', 'collections/new-arrivals/']], showCatFilter: true });
collectionPage({ slug: 'best-sellers', pathRel: 'collections/best-sellers/', name: 'Best sellers', h1: 'Best sellers', description: 'Our most-loved products, ranked by thousands of customer reviews: cast iron, hand-thrown mugs, linen bedding and more.', intro: 'Ranked by what customers buy, gift and rave about most.', list: bestSellers, crumbs: [['Home', ''], ['Shop', 'shop/'], ['Best sellers', 'collections/best-sellers/']], showCatFilter: true });
collectionPage({ slug: 'sale', pathRel: 'collections/sale/', name: 'Sale', h1: 'Winter sale', description: 'Save up to 25% on linen duvet covers, cast iron skillets, brass lamps and waxed canvas picnic blankets. Limited time only.', intro: 'Up to 25% off selected favorites — while stocks last.', list: onSale, crumbs: [['Home', ''], ['Shop', 'shop/'], ['Sale', 'collections/sale/']], showCatFilter: true });
collectionPage({ slug: 'gifts', pathRel: 'collections/gifts/', name: 'Gift guide', h1: 'Gift guide', description: 'Thoughtful, well-made gift ideas for every budget: gifts under $25, under $50, and digital gift cards delivered instantly.', intro: 'Thoughtful gifts for every budget — plus digital gift cards delivered in minutes.', list: gifts, crumbs: [['Home', ''], ['Shop', 'shop/'], ['Gift guide', 'collections/gifts/']], showCatFilter: true });

// Product pages
for (const p of products) {
  const set = imgSet(p.slug) || [];
  const first = p.variants.find((v) => v.available) || p.variants[0];
  const related = physical.filter((x) => x.category === p.category && x.id !== p.id).slice(0, 4);
  const fbt = physical.filter((x) => x.id !== p.id && x.category !== p.category).sort((a, b) => hash(p.id + a.id) - hash(p.id + b.id)).slice(0, 2);
  const crumbs = [['Home', ''], ['Shop', 'shop/'], [p.cat.name, `collections/${p.category}/`], [p.name, `products/${p.slug}/`]];
  const dist = p.distribution;
  const qa = p.qa || [
    { q: `What is the ${p.name.toLowerCase()} made of?`, a: `${p.specs.Material || 'Details are listed in the Specifications section'}. ${p.specs.Origin ? p.specs.Origin + '.' : ''}`, by: 'Harbor & Pine Support' },
    { q: 'Does it come gift-wrapped?', a: 'You can add gift wrapping and a free handwritten note at checkout for $5 per order.', by: 'Harbor & Pine Support' },
  ];
  const gallery = set.length
    ? set.map((im, i) => `<figure class="gallery__slide${i ? '' : ' is-active'}" data-slide="${i}"><button type="button" class="gallery__zoom" data-lightbox="${i}" aria-label="Enlarge image ${i + 1}">${picture(p.slug, { w: 1000, h: 1000, alt: `${p.name} — image ${i + 1}`, eager: i === 0, index: i, sizes: '(max-width: 900px) 100vw, 50vw' })}</button></figure>`).join('')
    : `<figure class="gallery__slide is-active">${picture(p.slug, { w: 1000, h: 1000, alt: p.name, eager: true })}</figure>`;
  const thumbs = set.length > 1 ? `<div class="gallery__thumbs" role="tablist" aria-label="Product images">${set.map((im, i) => `<button type="button" role="tab" class="gallery__thumb${i ? '' : ' is-active'}" aria-selected="${i ? 'false' : 'true'}" data-thumb="${i}" aria-label="Show image ${i + 1}">${picture(p.slug, { w: 160, h: 160, alt: '', index: i, sizes: '80px' })}</button>`).join('')}</div>` : '';
  const optionHtml = (p.options || []).map((o, oi) => {
    const isColor = o.values.some((v) => v.swatch);
    return `<fieldset class="option" data-option="${esc(o.name)}" data-option-index="${oi}">
      <legend>${esc(o.name)}: <strong data-option-label>${esc(first.options[o.name])}</strong>${p.sizeGuide && o.name === 'Size' ? ` <button type="button" class="link-btn small" data-size-guide="${p.sizeGuide}">Size guide</button>` : ''}</legend>
      <div class="option__values${isColor ? ' option__values--swatch' : ''}">
        ${o.values.map((v) => `<label class="${isColor ? 'swatch-opt' : 'pill-opt'}" title="${esc(v.v)}"><input type="radio" name="opt-${oi}" value="${esc(v.v)}" ${first.options[o.name] === v.v ? 'checked' : ''}>${isColor ? `<span class="swatch swatch--lg" style="--c:${v.swatch}"></span><span class="visually-hidden">${esc(v.v)}</span>` : `<span>${esc(v.v)}${v.price ? ` <small>+$${v.price}</small>` : ''}</span>`}</label>`).join('')}
      </div>
    </fieldset>`;
  }).join('');
  const specRows = Object.entries(p.specs).map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('') + `<tr><th scope="row">SKU</th><td data-sku>${first.sku}</td></tr><tr><th scope="row">Category</th><td><a href="${url(`collections/${p.category}/`)}">${esc(p.cat.name)}</a></td></tr>`;
  const body = `
<div class="container pdp" data-product-page data-id="${p.id}">
  <div class="pdp__gallery gallery" data-gallery>
    <div class="gallery__main">${gallery}${badgeHtml(p)}</div>
    ${thumbs}
  </div>
  <div class="pdp__info">
    <p class="eyebrow"><a href="${url(`collections/${p.category}/`)}">${esc(p.cat.name)}</a></p>
    <h1 class="pdp__title">${esc(p.name)}</h1>
    <a class="pdp__rating" href="#reviews">${stars(p.rating)} <span>${p.rating} · ${p.reviewCount} reviews</span></a>
    <div class="pdp__price" data-price-block>${priceBlock(p, first)}${first.compareAt ? ` <span class="tag tag--sale" data-save>Save ${money(first.compareAt - first.price)}</span>` : ''}</div>
    <p class="small muted bnpl">or 4 interest-free payments of <span data-bnpl>${moneyEl((first.price / 4).toFixed(2))}</span> · <button type="button" class="link-btn" data-bnpl-info>Learn more</button></p>
    <p class="pdp__short">${esc(p.short)}</p>
    <form class="pdp__form" data-add-to-cart-form novalidate>
      ${optionHtml}
      ${p.subscription ? `<fieldset class="purchase-type"><legend class="visually-hidden">Purchase option</legend>
        <label class="radio-card"><input type="radio" name="purchase" value="once" checked><span><strong>One-time purchase</strong></span><span>${moneyEl(first.price)}</span></label>
        <label class="radio-card"><input type="radio" name="purchase" value="subscribe"><span><strong>Subscribe &amp; save 10%</strong><small>Delivered every <select name="interval" aria-label="Delivery frequency"><option value="2">2 weeks</option><option value="4" selected>4 weeks</option><option value="6">6 weeks</option></select>. Skip or cancel anytime.</small></span><span>${moneyEl((first.price * 0.9).toFixed(2))}</span></label>
      </fieldset>` : ''}
      ${p.personalization ? `<div class="field"><label for="monogram">Free monogram (optional, up to 3 letters)</label><input id="monogram" name="monogram" maxlength="3" pattern="[A-Za-z]{0,3}" autocomplete="off" placeholder="e.g. JMR" style="text-transform:uppercase"></div>` : ''}
      ${p.giftCard ? `<div class="gift-fields">
        <div class="field"><label for="gc-to">Recipient name</label><input id="gc-to" name="recipient" autocomplete="off"></div>
        <div class="field"><label for="gc-email">Recipient email</label><input id="gc-email" name="recipientEmail" type="email" autocomplete="off"></div>
        <div class="field"><label for="gc-msg">Message (optional)</label><textarea id="gc-msg" name="message" rows="2" maxlength="200"></textarea></div>
        <div class="field"><label for="gc-date">Delivery date</label><input id="gc-date" name="sendDate" type="date" min="${TODAY}"></div>
      </div>` : ''}
      <p class="stock" data-stock aria-live="polite"></p>
      <div class="pdp__buy">
        <div class="qty" data-qty><button type="button" class="qty__btn" data-qty-minus aria-label="Decrease quantity">${icon('minus', 'icon--sm')}</button><label class="visually-hidden" for="qty">Quantity</label><input id="qty" name="quantity" type="number" inputmode="numeric" min="1" max="20" value="1"><button type="button" class="qty__btn" data-qty-plus aria-label="Increase quantity">${icon('plus', 'icon--sm')}</button></div>
        <button class="btn btn--primary btn--lg btn--grow" type="submit" data-add-btn>Add to cart</button>
        <button class="icon-btn icon-btn--bordered" type="button" aria-label="Add to wishlist" aria-pressed="false" data-wishlist-toggle="${p.id}">${icon('heart')}</button>
      </div>
      <button class="btn btn--dark btn--block" type="button" data-buy-now>Buy it now</button>
      <div class="notify" data-notify hidden>
        <p><strong>This option is sold out.</strong> Get an email when it is back in stock.</p>
        <div class="inline-form"><label class="visually-hidden" for="notify-email">Email</label><input id="notify-email" type="email" placeholder="you@example.com" autocomplete="email"><button class="btn btn--ghost" type="button" data-notify-btn>Notify me</button></div>
      </div>
    </form>
    ${p.digital ? '' : `<div class="delivery" data-delivery>
      <p>${icon('truck', 'icon--sm')} <span data-delivery-text>Order today for fast delivery.</span></p>
      <p>${icon('pin', 'icon--sm')} Pickup available at <a href="${url('stores/')}">Pearl District, Portland</a> · usually ready in 2 hours</p>
      <details class="zip-check"><summary>Check delivery to your ZIP</summary><div class="inline-form"><label class="visually-hidden" for="zip">ZIP code</label><input id="zip" inputmode="numeric" maxlength="5" placeholder="ZIP code" autocomplete="postal-code"><button class="btn btn--ghost btn--sm" type="button" data-zip-btn>Check</button></div><p class="small" data-zip-result role="status"></p></details>
    </div>`}
    <ul class="trust">
      <li>${icon('return', 'icon--sm')} Free 30-day returns</li>
      <li>${icon('shield', 'icon--sm')} Secure checkout</li>
      <li>${icon('leaf', 'icon--sm')} Plastic-free shipping</li>
    </ul>
    ${accordion([
      ['Description', p.description.map((d) => `<p>${esc(d)}</p>`).join('')],
      ['Features', `<ul class="ticks">${p.features.map((f) => `<li>${icon('check', 'icon--sm')} ${esc(f)}</li>`).join('')}</ul>`],
      ['Specifications', `<table class="spec-table"><tbody>${specRows}</tbody></table>`],
      ['Shipping & returns', `<p>${p.digital ? 'Delivered by email, usually within 5 minutes. Gift cards are non-refundable.' : `Free standard shipping on orders over $${store.freeShippingThreshold} (otherwise $6.95). Express and next-day options at checkout. Orders before 1pm PT ship same day.`}</p><p>${p.digital ? '' : `Return unused items within ${store.returnDays} days for a full refund. <a href="${url('shipping-returns/')}">Full policy</a>.`}</p>`],
    ], 'pdp')}
    <div class="share"><span class="small muted">Share:</span>
      <a href="https://www.pinterest.com/pin/create/button/?url=${encodeURIComponent(abs(`products/${p.slug}/`))}" target="_blank" rel="noopener" aria-label="Share on Pinterest">${icon('pinterest', 'icon--sm')}</a>
      <a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(abs(`products/${p.slug}/`))}" target="_blank" rel="noopener" aria-label="Share on Facebook">${icon('facebook', 'icon--sm')}</a>
      <a href="mailto:?subject=${encodeURIComponent(p.name)}&body=${encodeURIComponent(abs(`products/${p.slug}/`))}" aria-label="Share by email">${icon('mail', 'icon--sm')}</a>
      <button type="button" class="link-btn small" data-copy-link>${icon('link', 'icon--sm')} Copy link</button>
    </div>
  </div>
</div>

${p.giftCard ? '' : `<section class="section container fbt" aria-labelledby="fbt-title" data-fbt>
  <h2 id="fbt-title">Frequently bought together</h2>
  <div class="fbt__row">
    ${[p, ...fbt].map((x, i) => `<label class="fbt__item"><input type="checkbox" checked data-fbt-item="${x.id}" data-price="${x.minPrice}"> <span class="fbt__img">${picture(x.slug, { w: 200, h: 200, alt: x.name, sizes: '100px' })}</span><span><span class="fbt__name">${i === 0 ? '<strong>This item:</strong> ' : ''}${esc(x.name)}</span>${moneyEl(x.minPrice)}</span></label>${i < fbt.length ? '<span class="fbt__plus" aria-hidden="true">+</span>' : ''}`).join('')}
  </div>
  <p class="fbt__total">Total: <strong data-fbt-total>${moneyEl([p, ...fbt].reduce((s, x) => s + x.minPrice, 0))}</strong> <button class="btn btn--primary btn--sm" type="button" data-fbt-add>Add selected to cart</button></p>
</section>`}

<section class="section container reviews" id="reviews" aria-labelledby="reviews-title" data-reviews>
  <div class="section__head"><h2 id="reviews-title">Customer reviews</h2><button class="btn btn--ghost" type="button" data-write-review>Write a review</button></div>
  <div class="reviews__layout">
    <div class="reviews__summary">
      <p class="reviews__avg">${p.rating}<span>/5</span></p>
      ${stars(p.rating)}
      <p class="muted">Based on ${p.reviewCount} reviews</p>
      <ul class="dist">${dist.map((n, i) => `<li><button type="button" class="dist__row" data-star-filter="${5 - i}"><span>${5 - i}★</span><span class="dist__bar"><span style="width:${Math.round((n / p.reviewCount) * 100)}%"></span></span><span class="muted">${n}</span></button></li>`).join('')}</ul>
      <p class="small muted">${Math.round(((dist[0] + dist[1]) / p.reviewCount) * 100)}% of reviewers recommend this product</p>
    </div>
    <div class="reviews__list">
      <div class="reviews__tools"><span class="small" data-review-filter-label></span><label class="small muted" for="review-sort">Sort</label><select id="review-sort" data-review-sort><option value="recent">Most recent</option><option value="helpful">Most helpful</option><option value="high">Highest rating</option><option value="low">Lowest rating</option></select></div>
      <form class="review-form" data-review-form hidden>
        <h3>Write a review</h3>
        <fieldset class="star-input"><legend>Your rating</legend>${[5, 4, 3, 2, 1].map((s) => `<input type="radio" id="rs${s}" name="rating" value="${s}" ${s === 5 ? 'checked' : ''}><label for="rs${s}" title="${s} stars">★</label>`).join('')}</fieldset>
        <div class="field"><label for="rv-title">Title</label><input id="rv-title" name="title" required maxlength="80"></div>
        <div class="field"><label for="rv-body">Review</label><textarea id="rv-body" name="body" rows="4" required minlength="10"></textarea></div>
        <div class="field-row"><div class="field"><label for="rv-name">Name</label><input id="rv-name" name="name" required autocomplete="given-name"></div><div class="field"><label for="rv-loc">Location (optional)</label><input id="rv-loc" name="loc"></div></div>
        <button class="btn btn--primary" type="submit">Submit review</button> <span class="small muted">Demo: reviews are saved only in your browser.</span>
      </form>
      <ol class="review-list" data-review-list>
        ${p.reviews.map((r) => `<li class="review" data-rating="${r.rating}" data-date="${r.date}" data-helpful="${r.helpful}">
          <div class="review__head">${stars(r.rating)}<strong>${esc(r.title)}</strong></div>
          <p class="review__meta small muted">${esc(r.name)} · ${esc(r.loc)} · <time datetime="${r.date}">${fmtDate(r.date)}</time>${r.verified ? ' · <span class="verified">' + icon('check', 'icon--xs') + ' Verified buyer</span>' : ''}${r.variant ? ` · ${esc(r.variant)}` : ''}</p>
          <p>${esc(r.body)}</p>
          <p class="small muted">Was this helpful? <button type="button" class="link-btn" data-helpful>Yes (<span>${r.helpful}</span>)</button></p>
        </li>`).join('')}
      </ol>
    </div>
  </div>
</section>

<section class="section container qa" aria-labelledby="qa-title">
  <h2 id="qa-title">Questions &amp; answers</h2>
  ${accordion(qa.map((x) => [x.q, `<p>${esc(x.a)}</p><p class="small muted">Answered by ${esc(x.by)}</p>`]))}
  <p class="small"><a href="${url('contact/')}">Ask a question</a></p>
</section>

${related.length ? section('You may also like', productGrid(related, { listName: 'Related products' })) : ''}
<section class="section container" data-recently-viewed hidden><div class="section__head"><h2>Recently viewed</h2></div><div class="grid grid--products grid--compact" data-recently-viewed-grid></div></section>

<div class="sticky-atc" data-sticky-atc hidden>
  <div class="container sticky-atc__inner">
    <div class="sticky-atc__info">${picture(p.slug, { w: 96, h: 96, alt: '', sizes: '48px' })}<div><strong>${esc(p.name)}</strong><span class="small" data-sticky-variant>${esc(first.key ? first.title : '')}</span></div></div>
    <span data-sticky-price>${moneyEl(first.price)}</span>
    <button class="btn btn--primary" type="button" data-sticky-add>Add to cart</button>
  </div>
</div>
<script type="application/json" id="product-json">${JSON.stringify({ id: p.id, slug: p.slug, name: p.name, category: p.cat.name, digital: !!p.digital, backorder: !!p.backorder, restockDate: p.restockDate || null, subscription: !!p.subscription, images: set.map((i) => imgUrl(i.raw, 1600, 1600)), options: (p.options || []).map((o) => o.name), variants: clientProducts().find((x) => x.id === p.id).variants }).replace(/</g, '\\u003c')}</script>`;
  const desc = `${p.short} ${p.specs.Origin ? p.specs.Origin + '.' : ''} ${p.rating}★ from ${p.reviewCount} reviews. Free shipping over $75.`.replace(/\s+/g, ' ').slice(0, 300);
  const ogExtra = `<meta property="product:price:amount" content="${first.price.toFixed(2)}">\n<meta property="product:price:currency" content="USD">\n<meta property="product:availability" content="${p.inStock ? 'in stock' : p.backorder ? 'preorder' : 'out of stock'}">\n<meta property="product:brand" content="${esc(store.name)}">\n<meta property="product:condition" content="new">\n<meta property="product:retailer_item_id" content="${p.id}">\n`;
  addPage(`products/${p.slug}/`, layout({ title: `${p.name} — ${p.cat.name}`, description: desc, path: `products/${p.slug}/`, body, ld: [productLd(p)], breadcrumbs: crumbs, og: { type: 'product', title: p.name, image: ogImage(p.slug), imageAlt: p.name, extra: ogExtra }, bodyClass: 'page-product' }), { priority: 0.9, changefreq: 'weekly', images: [p.slug], imageCount: set.length });
}

// Search
addPage('search/', layout({
  title: 'Search', description: `Search the ${store.name} catalog.`, path: 'search/', noindex: true, breadcrumbs: [['Home', ''], ['Search', 'search/']],
  body: `<div class="container page-narrow">
  <h1>Search</h1>
  <form class="search-page-form" action="${url('search/')}" method="get" role="search"><label class="visually-hidden" for="sp-q">Search</label><input id="sp-q" type="search" name="q" placeholder="Search products" data-search-page-input><button class="btn btn--primary" type="submit">Search</button></form>
  <p class="muted" data-search-summary></p>
</div>
<div class="container"><div class="grid grid--products" data-search-page-results></div>
<div data-search-empty hidden class="empty-state"><p>No products found. Try a different term, or browse our categories:</p><ul class="chips">${categories.map((c) => `<li><a class="chip" href="${url(`collections/${c.slug}/`)}">${esc(c.name)}</a></li>`).join('')}</ul></div></div>`,
}), false);

// Cart
addPage('cart/', layout({
  title: 'Your cart', description: 'Review the items in your cart.', path: 'cart/', noindex: true, breadcrumbs: [['Home', ''], ['Cart', 'cart/']], bodyClass: 'page-cart',
  body: `<div class="container cart-page" data-cart-page>
  <h1>Your cart</h1>
  <div class="ship-progress ship-progress--page" data-ship-progress></div>
  <div class="cart-layout">
    <div>
      <div class="cart-table" data-cart-page-items></div>
      <div class="cart-extras" data-cart-extras>
        <label class="check"><input type="checkbox" data-gift-wrap> Add gift wrap and a handwritten note (+$5.00)</label>
        <div class="field"><label for="order-note">Order note</label><textarea id="order-note" rows="2" placeholder="Special instructions for your order" data-order-note></textarea></div>
      </div>
    </div>
    <aside class="summary" aria-label="Order summary" data-cart-summary>
      <h2>Order summary</h2>
      <div class="summary-row"><span>Subtotal</span><span data-sum-subtotal>$0.00</span></div>
      <div class="summary-row" data-sum-discount-row hidden><span>Discount <span class="tag" data-sum-code></span></span><span data-sum-discount></span></div>
      <div class="summary-row" data-sum-gift-row hidden><span>Gift wrap</span><span>${moneyEl(5)}</span></div>
      <div class="summary-row"><span>Estimated shipping</span><span data-sum-shipping>—</span></div>
      <div class="summary-row"><span>Estimated tax</span><span data-sum-tax>—</span></div>
      <div class="summary-row summary-row--total"><span>Total</span><strong data-sum-total>$0.00</strong></div>
      <form class="inline-form promo" data-promo-form><label class="visually-hidden" for="promo">Promo code</label><input id="promo" placeholder="Promo code" autocomplete="off"><button class="btn btn--ghost" type="submit">Apply</button></form>
      <p class="small" data-promo-msg role="status"></p>
      <a class="btn btn--primary btn--block btn--lg" href="${url('checkout/')}" data-checkout-link>Proceed to checkout</a>
      <div class="express"><p class="small muted center">Express checkout</p><div class="express__btns"><button type="button" class="pay-btn pay-btn--apple" data-express>Apple Pay</button><button type="button" class="pay-btn pay-btn--paypal" data-express>PayPal</button><button type="button" class="pay-btn pay-btn--gpay" data-express>Google Pay</button></div></div>
      <ul class="trust trust--col small"><li>${icon('shield', 'icon--sm')} Secure SSL checkout</li><li>${icon('return', 'icon--sm')} 30-day free returns</li></ul>
    </aside>
  </div>
  <div class="empty-state empty-state--big" data-cart-empty hidden>${icon('bag', 'icon--xl')}<h2>Your cart is empty</h2><p>Looks like you have not added anything yet.</p><a class="btn btn--primary" href="${url('shop/')}">Start shopping</a></div>
</div>
${section('You might also like', productGrid(bestSellers.slice(0, 4), { listName: 'Cart upsell' }))}`,
}), false);

// Checkout
const states = ['AL','AK','AZ','AR','CA','CO','CT','DE','DC','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];
addPage('checkout/', layout({
  title: 'Checkout', description: 'Secure checkout.', path: 'checkout/', noindex: true, bodyClass: 'page-checkout',
  body: `<div class="container checkout" data-checkout>
  <div class="demo-notice">${icon('info', 'icon--sm')} <span><strong>Demo checkout.</strong> No payment details are collected and no order is fulfilled. Your information stays in this browser.</span></div>
  <ol class="steps" aria-label="Checkout progress"><li class="is-done"><a href="${url('cart/')}">Cart</a></li><li class="is-current" aria-current="step">Information &amp; shipping</li><li>Payment</li><li>Confirmation</li></ol>
  <div class="checkout-layout">
    <form class="checkout-form" data-checkout-form novalidate>
      <div class="express"><p class="small muted center">Express checkout</p><div class="express__btns"><button type="button" class="pay-btn pay-btn--apple" data-express>Apple Pay</button><button type="button" class="pay-btn pay-btn--paypal" data-express>PayPal</button><button type="button" class="pay-btn pay-btn--gpay" data-express>Google Pay</button></div><p class="divider"><span>or</span></p></div>
      <section class="co-section"><h2>Contact</h2>
        <div class="field"><label for="co-email">Email</label><input id="co-email" name="email" type="email" autocomplete="email" required></div>
        <label class="check"><input type="checkbox" name="marketing"> Email me with news and offers</label>
        <p class="small muted">Have an account? <a href="${url('account/')}">Sign in</a></p>
      </section>
      <section class="co-section"><h2>Delivery</h2>
        <div class="field"><label for="co-country">Country/Region</label><select id="co-country" name="country" autocomplete="country"><option value="US">United States</option><option value="CA">Canada</option><option value="GB">United Kingdom</option><option value="DE">Germany</option><option value="FR">France</option><option value="AU">Australia</option><option value="JP">Japan</option></select></div>
        <div class="field-row"><div class="field"><label for="co-first">First name</label><input id="co-first" name="firstName" autocomplete="given-name" required></div><div class="field"><label for="co-last">Last name</label><input id="co-last" name="lastName" autocomplete="family-name" required></div></div>
        <div class="field"><label for="co-company">Company (optional)</label><input id="co-company" name="company" autocomplete="organization"></div>
        <div class="field"><label for="co-address">Address</label><input id="co-address" name="address1" autocomplete="address-line1" required></div>
        <div class="field"><label for="co-address2">Apartment, suite, etc. (optional)</label><input id="co-address2" name="address2" autocomplete="address-line2"></div>
        <div class="field-row field-row--3"><div class="field"><label for="co-city">City</label><input id="co-city" name="city" autocomplete="address-level2" required></div><div class="field"><label for="co-state">State</label><select id="co-state" name="state" autocomplete="address-level1">${states.map((s) => `<option${s === 'OR' ? ' selected' : ''}>${s}</option>`).join('')}</select></div><div class="field"><label for="co-zip">ZIP code</label><input id="co-zip" name="zip" autocomplete="postal-code" inputmode="numeric" required pattern="[0-9A-Za-z \\-]{3,10}"></div></div>
        <div class="field"><label for="co-phone">Phone (for delivery updates)</label><input id="co-phone" name="phone" type="tel" autocomplete="tel"></div>
      </section>
      <section class="co-section"><h2>Shipping method</h2><div class="radio-list" data-shipping-methods></div></section>
      <section class="co-section"><h2>Payment</h2>
        <p class="small muted">All transactions are secure and encrypted. <strong>In this demo, choose any method — nothing is charged.</strong></p>
        <div class="radio-list">
          <label class="radio-card"><input type="radio" name="payment" value="card" checked><span><strong>Credit or debit card</strong><small>Demo: card fields are disabled in this store.</small></span><span class="card-logos small">Visa · MC · Amex</span></label>
          <label class="radio-card"><input type="radio" name="payment" value="paypal"><span><strong>PayPal</strong><small>You would be redirected to PayPal.</small></span></label>
          <label class="radio-card"><input type="radio" name="payment" value="bnpl"><span><strong>Pay in 4</strong><small>4 interest-free payments.</small></span></label>
          <label class="radio-card"><input type="radio" name="payment" value="giftcard"><span><strong>Gift card</strong><small>Redeem a Harbor &amp; Pine gift card.</small></span></label>
        </div>
        <label class="check"><input type="checkbox" name="billingSame" checked> Billing address same as delivery</label>
      </section>
      <label class="check"><input type="checkbox" name="terms" required> I agree to the <a href="${url('terms/')}" target="_blank">Terms of Service</a> and <a href="${url('privacy-policy/')}" target="_blank">Privacy Policy</a>.</label>
      <p class="form-error" data-checkout-error role="alert"></p>
      <button class="btn btn--primary btn--lg btn--block" type="submit" data-place-order>Place demo order</button>
      <p class="small muted center"><a href="${url('cart/')}">← Return to cart</a></p>
    </form>
    <aside class="summary summary--checkout" aria-label="Order summary">
      <h2>Order summary</h2>
      <ul class="mini-items" data-co-items></ul>
      <form class="inline-form promo" data-promo-form><label class="visually-hidden" for="co-promo">Discount code</label><input id="co-promo" placeholder="Discount code or gift card" autocomplete="off"><button class="btn btn--ghost" type="submit">Apply</button></form>
      <p class="small" data-promo-msg role="status"></p>
      <div class="summary-row"><span>Subtotal</span><span data-sum-subtotal></span></div>
      <div class="summary-row" data-sum-discount-row hidden><span>Discount <span class="tag" data-sum-code></span></span><span data-sum-discount></span></div>
      <div class="summary-row" data-sum-gift-row hidden><span>Gift wrap</span><span>${moneyEl(5)}</span></div>
      <div class="summary-row"><span>Shipping</span><span data-sum-shipping></span></div>
      <div class="summary-row"><span>Tax (est.)</span><span data-sum-tax></span></div>
      <div class="summary-row summary-row--total"><span>Total</span><strong data-sum-total></strong></div>
    </aside>
  </div>
</div>`,
}), false);

addPage('order-confirmation/', layout({
  title: 'Order confirmed', description: 'Thank you for your order.', path: 'order-confirmation/', noindex: true,
  body: `<div class="container page-narrow confirmation" data-confirmation>
  <div class="confirmation__icon">${icon('check', 'icon--xl')}</div>
  <h1>Thank you for your order!</h1>
  <p class="lead" data-conf-lead>Your demo order has been placed.</p>
  <div class="conf-card" data-conf-details></div>
  <ol class="timeline"><li class="is-done"><strong>Order placed</strong><span>We have received your order.</span></li><li><strong>Processing</strong><span>Your items are being packed.</span></li><li><strong>Shipped</strong><span>You will get a tracking link by email.</span></li><li><strong>Delivered</strong></li></ol>
  <p><a class="btn btn--primary" href="${url('shop/')}">Continue shopping</a> <a class="btn btn--ghost" href="${url('account/')}">View my orders</a></p>
</div>`,
}), false);

// Account
addPage('account/', layout({
  title: 'My account', description: 'Sign in or create a Harbor & Pine account.', path: 'account/', noindex: true, breadcrumbs: [['Home', ''], ['Account', 'account/']],
  body: `<div class="container account" data-account>
  <div class="account-auth" data-auth>
    <div class="tabs" role="tablist"><button role="tab" aria-selected="true" class="tab is-active" data-tab="signin">Sign in</button><button role="tab" aria-selected="false" class="tab" data-tab="register">Create account</button></div>
    <form class="auth-form" data-auth-form="signin">
      <h1>Sign in</h1>
      <div class="field"><label for="si-email">Email</label><input id="si-email" type="email" name="email" autocomplete="username" required></div>
      <div class="field"><label for="si-pass">Password</label><input id="si-pass" type="password" name="password" autocomplete="current-password" required minlength="6"></div>
      <p class="small"><button type="button" class="link-btn" data-forgot>Forgot your password?</button></p>
      <button class="btn btn--primary btn--block" type="submit">Sign in</button>
      <p class="small muted">Demo only: accounts are simulated in your browser and passwords are never stored or sent.</p>
    </form>
    <form class="auth-form" data-auth-form="register" hidden>
      <h1>Create account</h1>
      <div class="field-row"><div class="field"><label for="rg-first">First name</label><input id="rg-first" name="firstName" autocomplete="given-name" required></div><div class="field"><label for="rg-last">Last name</label><input id="rg-last" name="lastName" autocomplete="family-name"></div></div>
      <div class="field"><label for="rg-email">Email</label><input id="rg-email" type="email" name="email" autocomplete="email" required></div>
      <div class="field"><label for="rg-pass">Password</label><input id="rg-pass" type="password" name="password" autocomplete="new-password" required minlength="6"></div>
      <label class="check"><input type="checkbox" name="marketing" checked> Send me the Harbor &amp; Pine letter</label>
      <button class="btn btn--primary btn--block" type="submit">Create account</button>
    </form>
  </div>
  <div class="account-dash" data-dash hidden>
    <div class="account-dash__head"><h1>Hello, <span data-user-name></span></h1><button class="btn btn--ghost btn--sm" type="button" data-signout>Sign out</button></div>
    <div class="dash-grid">
      <section class="dash-card"><h2>Order history</h2><div data-orders></div></section>
      <section class="dash-card"><h2>Account details</h2><p data-user-email></p><p class="small muted">Member since <span data-user-since></span></p><h3>Loyalty</h3><p><strong data-points>0</strong> Pine Points · <span class="small muted">Earn 1 point per $1</span></p></section>
      <section class="dash-card"><h2>Saved addresses</h2><div data-addresses><p class="muted">Addresses from your orders will appear here.</p></div></section>
      <section class="dash-card"><h2>Wishlist</h2><p><a href="${url('wishlist/')}">View your saved items</a></p></section>
    </div>
  </div>
</div>`,
}), false);

addPage('wishlist/', layout({
  title: 'Wishlist', description: 'Your saved items.', path: 'wishlist/', noindex: true, breadcrumbs: [['Home', ''], ['Wishlist', 'wishlist/']],
  body: `<div class="container"><h1>Your wishlist</h1><p class="muted">Saved items stay in this browser. <button type="button" class="link-btn" data-share-wishlist>Share wishlist</button></p><div class="grid grid--products" data-wishlist-grid></div><div class="empty-state empty-state--big" data-wishlist-empty hidden>${icon('heart', 'icon--xl')}<h2>No saved items yet</h2><p>Tap the heart on any product to save it for later.</p><a class="btn btn--primary" href="${url('shop/')}">Browse products</a></div></div>`,
}), false);

addPage('track-order/', layout({
  title: 'Track your order', description: 'Track your Harbor & Pine order with your order number and email address.', path: 'track-order/', breadcrumbs: [['Home', ''], ['Track order', 'track-order/']],
  body: `<div class="container page-narrow"><h1>Track your order</h1><p class="lead">Enter your order number and the email address used at checkout.</p>
  <form class="track-form" data-track-form novalidate><div class="field"><label for="tr-order">Order number</label><input id="tr-order" name="order" placeholder="e.g. HP-104233" required></div><div class="field"><label for="tr-email">Email</label><input id="tr-email" name="email" type="email" required autocomplete="email"></div><button class="btn btn--primary" type="submit">Track order</button></form>
  <div data-track-result></div></div>`,
}), { priority: 0.3, changefreq: 'yearly' });

// Static content pages
function contentPage(p, title, description, inner, { ld = [], priority = 0.5, h1 = title } = {}) {
  addPage(p, layout({ title, description, path: p, breadcrumbs: [['Home', ''], [title, p]], ld, body: `<article class="container prose-page"><h1>${h1}</h1>${inner}</article>` }), { priority, changefreq: 'monthly' });
}

contentPage('about/', 'Our story', `Founded in Portland in ${store.founded}, ${store.name} works with 30+ independent workshops to make durable, beautiful everyday goods.`, `
<p class="lead">We believe the things you use every day should be honest, beautiful and built to last.</p>
<figure class="wide-figure">${picture('_about', { w: 1400, h: 700, alt: 'Inside one of our partner workshops', sizes: '100vw', index: 1 })}<figcaption>One of our partner workshops.</figcaption></figure>
<div class="prose">
<h2>How we started</h2>
<p>${store.name} began in ${store.founded} in a Portland garage, where our founders were restoring old cast iron and selling it at weekend markets. Customers kept asking where they could find new things made with the same care. We started visiting small makers — potters on the Oregon coast, a linen mill in Portugal, a family wool mill in New Zealand — and the store grew from there.</p>
<h2>What we stand for</h2>
<ul><li><strong>Made to last.</strong> We test every product for a minimum of six months before it goes on sale.</li><li><strong>Fair partnerships.</strong> We pay workshops in full upfront and visit every partner in person.</li><li><strong>Natural materials.</strong> Linen, wool, cotton, wood, clay, cast iron and leather — certified wherever possible.</li><li><strong>Repair over replace.</strong> Our 5-year repair promise covers bags and leather goods.</li><li><strong>Low-waste shipping.</strong> 100% plastic-free, recycled and compostable packaging.</li></ul>
<h2>Milestones</h2>
<ol class="timeline timeline--plain"><li><strong>2016</strong><span>First market stall in Portland selling restored cast iron.</span></li><li><strong>2018</strong><span>Online store launches with 12 products.</span></li><li><strong>2020</strong><span>Pearl District flagship opens.</span></li><li><strong>2023</strong><span>Seattle and San Francisco stores open; certified carbon-neutral shipping.</span></li><li><strong>2026</strong><span>30+ partner workshops in 12 countries.</span></li></ol>
<h2>Meet the team</h2>
<ul class="team"><li><strong>Jules Moreno</strong><span>Head Roaster</span></li><li><strong>Ana Ferreira</strong><span>Textiles Buyer</span></li><li><strong>Ben Okafor</strong><span>Outdoor Gear Lead</span></li><li><strong>Iris Chen</strong><span>Home Editor</span></li></ul>
<p><a class="btn btn--primary" href="${url('shop/')}">Shop the collection</a></p>
</div>`, { ld: [{ '@context': 'https://schema.org', '@type': 'AboutPage', name: 'Our story', url: abs('about/'), about: { '@id': ORG_ID } }], priority: 0.6 });

contentPage('contact/', 'Contact us', `Questions about an order, a product or a return? Contact ${store.name} by phone, email or our contact form. We reply within one business day.`, `
<p class="lead">We are real people and we reply within one business day.</p>
<div class="contact-grid">
  <form class="contact-form" data-contact-form novalidate>
    <div class="field-row"><div class="field"><label for="ct-name">Name</label><input id="ct-name" name="name" autocomplete="name" required></div><div class="field"><label for="ct-email">Email</label><input id="ct-email" name="email" type="email" autocomplete="email" required></div></div>
    <div class="field-row"><div class="field"><label for="ct-topic">Topic</label><select id="ct-topic" name="topic"><option>Order status</option><option>Returns &amp; exchanges</option><option>Product question</option><option>Wholesale</option><option>Press</option><option>Other</option></select></div><div class="field"><label for="ct-order">Order number (optional)</label><input id="ct-order" name="order"></div></div>
    <div class="field"><label for="ct-msg">Message</label><textarea id="ct-msg" name="message" rows="6" required minlength="10"></textarea></div>
    <button class="btn btn--primary" type="submit">Send message</button>
    <p class="form-msg" role="status" aria-live="polite"></p>
  </form>
  <aside class="contact-info">
    <h2>Customer care</h2>
    <p>${icon('phone', 'icon--sm')} <a href="tel:${store.phone}">${store.phoneDisplay}</a></p>
    <p>${icon('mail', 'icon--sm')} <a href="mailto:${store.email}">${store.email}</a></p>
    <p>${icon('clock', 'icon--sm')} ${store.hours}</p>
    <h2>Head office</h2>
    <address>${store.address.street}<br>${store.address.city}, ${store.address.region} ${store.address.postal}</address>
    <p><a href="${url('faq/')}">Browse the FAQ →</a></p>
  </aside>
</div>`, { ld: [{ '@context': 'https://schema.org', '@type': 'ContactPage', name: 'Contact us', url: abs('contact/'), mainEntity: { '@id': ORG_ID } }] });

contentPage('faq/', 'Frequently asked questions', `Answers about orders, payment, shipping, returns, product care and the ${store.name} repair promise.`, `
<p class="lead">Can’t find what you’re looking for? <a href="${url('contact/')}">Contact us</a>.</p>
<nav class="toc" aria-label="FAQ sections"><ul>${content.faqs.map((g) => `<li><a href="#${g.group.toLowerCase().replace(/[^a-z]+/g, '-')}">${esc(g.group)}</a></li>`).join('')}</ul></nav>
${content.faqs.map((g) => `<section id="${g.group.toLowerCase().replace(/[^a-z]+/g, '-')}"><h2>${esc(g.group)}</h2>${accordion(g.items.map(([q, a]) => [q, `<p>${esc(a)}</p>`]))}</section>`).join('')}`,
{ ld: [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: content.faqs.flatMap((g) => g.items.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } }))) }], h1: 'Frequently asked questions', priority: 0.6 });

contentPage('shipping-returns/', 'Shipping & returns', `Shipping rates, delivery times and our ${store.returnDays}-day free returns policy at ${store.name}.`, `
<div class="prose">
<h2 id="shipping">Shipping rates</h2>
<table class="data-table"><thead><tr><th>Method</th><th>Delivery time</th><th>Cost</th></tr></thead><tbody>${store.shippingMethods.map((m) => `<tr><td>${m.name}</td><td>${m.id === 'pickup' ? 'Ready in 2 hours' : `${m.days[0]}–${m.days[1]} business days`}</td><td>${m.price ? money(m.price) : 'Free'}${m.freeOver ? ` (free over $${m.freeOver})` : ''}</td></tr>`).join('')}</tbody></table>
<p>Orders placed before 1pm PT on business days ship the same day. You will receive a tracking link by email once your order ships.</p>
<h2 id="international">International shipping</h2>
<table class="data-table"><thead><tr><th>Destination</th><th>Delivery time</th><th>Cost</th></tr></thead><tbody><tr><td>Canada</td><td>5–9 business days</td><td>$14.95 (free over $150)</td></tr><tr><td>United Kingdom &amp; EU</td><td>6–10 business days</td><td>$19.95 (free over $200)</td></tr><tr><td>Australia &amp; Japan</td><td>7–12 business days</td><td>$24.95</td></tr></tbody></table>
<p>Duties and taxes are calculated and collected at checkout, so there are no surprise fees on delivery.</p>
<h2 id="returns">Returns &amp; exchanges</h2>
<p>We accept returns of unused items in their original condition within ${store.returnDays} days of delivery. Return shipping is free within the US.</p>
<ol><li>Contact us with your order number to receive a prepaid return label.</li><li>Pack your items securely in the original packaging if possible.</li><li>Drop the parcel at any USPS location or return it in store.</li><li>Refunds are issued to your original payment method within 5 business days of receipt.</li></ol>
<h3>Non-returnable items</h3>
<ul><li>Gift cards</li><li>Personalized or monogrammed items</li><li>Opened coffee and tea</li></ul>
<h2 id="damaged">Damaged or defective items</h2>
<p>If something arrives damaged, email a photo to <a href="mailto:${store.email}">${store.email}</a> within 7 days and we will send a replacement right away.</p>
</div>`);

contentPage('stores/', 'Store locations', `Visit ${store.name} stores in Portland, Seattle and San Francisco for in-store pickup, returns, monogramming and gift wrapping.`, `
<p class="lead">Shop in person, pick up online orders and make returns at any of our stores.</p>
<ul class="store-list">${content.stores.map((s) => `<li class="store-card">
  <h2>${esc(s.name)}</h2>
  <address>${s.street}<br>${s.city}, ${s.region} ${s.postal}</address>
  <p>${icon('phone', 'icon--sm')} <a href="tel:${s.phoneIntl}">${s.phone}</a></p>
  <p>${icon('clock', 'icon--sm')} ${s.hoursText} <span class="open-status" data-open-hours='${JSON.stringify(s.hours)}'></span></p>
  <ul class="chips">${s.services.map((x) => `<li class="chip chip--static">${x}</li>`).join('')}</ul>
  <p><a href="https://www.openstreetmap.org/?mlat=${s.lat}&mlon=${s.lng}#map=17/${s.lat}/${s.lng}" target="_blank" rel="noopener">Get directions →</a></p>
</li>`).join('')}</ul>`, {
  ld: content.stores.map((s) => ({
    '@context': 'https://schema.org', '@type': 'Store', name: s.name, parentOrganization: { '@id': ORG_ID }, telephone: s.phoneIntl, url: abs('stores/'), image: ogImage('_about'), priceRange: '$$',
    address: { '@type': 'PostalAddress', streetAddress: s.street, addressLocality: s.city, addressRegion: s.region, postalCode: s.postal, addressCountry: 'US' },
    geo: { '@type': 'GeoCoordinates', latitude: s.lat, longitude: s.lng },
    openingHoursSpecification: s.hours.map(([d, o, c]) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: d === 'Su' ? ['Sunday'] : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], opens: o, closes: c })),
  })), priority: 0.6,
});

contentPage('privacy-policy/', 'Privacy policy', `How ${store.name} (a demo store) handles personal data, cookies and analytics.`, `
<div class="prose"><p><em>Last updated ${fmtDate(TODAY)}.</em> This is a demonstration store. It has no server: everything you enter (cart, wishlist, demo account, demo orders, reviews) is stored only in your own browser’s localStorage and is never transmitted to us.</p>
<h2>Information we collect</h2><p>In a live store we would collect the information you provide when placing an order (name, email, shipping address, phone), payment information processed by our payment provider, and basic usage data.</p>
<h2>How we use information</h2><ul><li>To process and deliver orders</li><li>To provide customer support</li><li>To send marketing emails if you opt in</li><li>To improve our website and products</li></ul>
<h2 id="cookies">Cookies &amp; local storage</h2><p>We use strictly necessary storage for your cart and preferences. Optional analytics and marketing storage is only enabled if you accept it in the cookie banner. You can change your choice at any time using “Cookie settings” in the footer.</p>
<table class="data-table"><thead><tr><th>Key</th><th>Purpose</th><th>Type</th></tr></thead><tbody><tr><td>hp_cart</td><td>Shopping cart contents</td><td>Necessary</td></tr><tr><td>hp_wishlist</td><td>Saved items</td><td>Necessary</td></tr><tr><td>hp_consent</td><td>Your cookie choices</td><td>Necessary</td></tr><tr><td>hp_currency</td><td>Display currency</td><td>Preference</td></tr><tr><td>hp_recent</td><td>Recently viewed products</td><td>Preference</td></tr></tbody></table>
<h2>Your rights</h2><p>Depending on where you live (for example under GDPR or CCPA), you may have the right to access, correct, delete or port your data and to opt out of its sale or sharing. Contact <a href="mailto:${store.email}">${store.email}</a>.</p>
<h2>Contact</h2><p>${store.legalName}, ${store.address.street}, ${store.address.city}, ${store.address.region} ${store.address.postal}.</p></div>`, { priority: 0.2 });

contentPage('terms/', 'Terms of service', `Terms of service for the ${store.name} demo storefront.`, `
<div class="prose"><p><em>Last updated ${fmtDate(TODAY)}.</em></p>
<h2>1. Demo store</h2><p>This website is a demonstration storefront used for testing software integrations. No products are for sale, no payments are processed and no orders will be fulfilled. Product names, prices, reviews and stock levels are illustrative.</p>
<h2>2. Use of the site</h2><p>You may browse and interact with the site for testing and evaluation. You agree not to misuse the site or attempt to disrupt its operation.</p>
<h2>3. Pricing &amp; availability</h2><p>In a live store, prices and availability would be subject to change without notice, and we would reserve the right to cancel orders affected by pricing errors.</p>
<h2>4. Intellectual property</h2><p>Product photography is provided by photographers on Unsplash under the Unsplash License. Site code is provided under the MIT License.</p>
<h2>5. Limitation of liability</h2><p>The site is provided “as is” without warranties of any kind.</p>
<h2>6. Contact</h2><p>Questions? <a href="${url('contact/')}">Contact us</a>.</p></div>`, { priority: 0.2 });

contentPage('accessibility/', 'Accessibility statement', `${store.name} is committed to an accessible shopping experience that meets WCAG 2.2 AA.`, `
<div class="prose"><p>We want everyone to be able to shop with us. This site aims to conform to the Web Content Accessibility Guidelines (WCAG) 2.2 level AA.</p>
<h2>What we do</h2><ul><li>Semantic HTML with landmarks and a skip-to-content link</li><li>Keyboard-accessible menus, dialogs, filters and forms</li><li>Descriptive alternative text for product images</li><li>Color contrast that meets AA ratios</li><li>Respect for reduced-motion preferences</li></ul>
<h2>Feedback</h2><p>If you run into a barrier, email <a href="mailto:${store.email}">${store.email}</a> or call ${store.phoneDisplay}. We aim to respond within two business days.</p></div>`, { priority: 0.2 });

// Blog
addPage('blog/', layout({
  title: 'The Journal — guides, care tips & stories', description: `Brewing guides, care tips for linen and cast iron, camping checklists and stories from the ${store.name} workshop.`, path: 'blog/', breadcrumbs: [['Home', ''], ['Journal', 'blog/']],
  ld: [{ '@context': 'https://schema.org', '@type': 'Blog', name: `${store.name} Journal`, url: abs('blog/'), publisher: { '@id': ORG_ID }, blogPost: content.posts.map((p) => ({ '@type': 'BlogPosting', headline: p.title, url: abs(`blog/${p.slug}/`), datePublished: p.date })) }],
  body: `<div class="container"><header class="collection-hero"><h1>The Journal</h1><p class="lead">Guides, care tips and stories from our workshops.</p></header><div class="grid grid--3">${content.posts.map(postCard).join('')}</div></div>`,
}), { priority: 0.6, changefreq: 'weekly' });

content.posts.forEach((post, i) => {
  const words = post.body.map(([, c]) => (Array.isArray(c) ? c.join(' ') : c)).join(' ').split(/\s+/).length;
  const mins = Math.max(2, Math.round(words / 220));
  const prev = content.posts[i + 1], next = content.posts[i - 1];
  const rel = post.related.map((s) => bySlug[s]).filter(Boolean);
  const toc = post.body.filter(([t]) => t === 'h2').map(([, c]) => c);
  const body = `<article class="container article" itemscope itemtype="https://schema.org/BlogPosting">
  <header class="article__head">
    <p class="eyebrow">${post.tags.map(esc).join(' · ')}</p>
    <h1 itemprop="headline">${esc(post.title)}</h1>
    <p class="article__meta">By <span itemprop="author">${esc(post.author)}</span>, ${esc(post.authorRole)} · <time itemprop="datePublished" datetime="${post.date}">${fmtDate(post.date)}</time> · ${mins} min read</p>
  </header>
  <figure class="article__hero">${picture(post.image, { w: 1400, h: 750, alt: post.title, eager: true, sizes: '(max-width: 1100px) 100vw, 1100px' })}</figure>
  <div class="article__layout">
    <aside class="article__toc"><p class="mega__title">In this article</p><ol>${toc.map((t) => `<li><a href="#${t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}">${esc(t)}</a></li>`).join('')}</ol></aside>
    <div class="prose" itemprop="articleBody">${renderBody(post.body)}
      <div class="share"><span class="small muted">Share this article:</span> <a href="https://www.pinterest.com/pin/create/button/?url=${encodeURIComponent(abs(`blog/${post.slug}/`))}" target="_blank" rel="noopener" aria-label="Pinterest">${icon('pinterest', 'icon--sm')}</a> <a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(abs(`blog/${post.slug}/`))}" target="_blank" rel="noopener" aria-label="Facebook">${icon('facebook', 'icon--sm')}</a> <button type="button" class="link-btn small" data-copy-link>Copy link</button></div>
    </div>
  </div>
  <nav class="post-nav" aria-label="More articles">${prev ? `<a href="${url(`blog/${prev.slug}/`)}"><small>← Previous</small>${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a href="${url(`blog/${next.slug}/`)}" class="post-nav__next"><small>Next →</small>${esc(next.title)}</a>` : ''}</nav>
</article>
${rel.length ? section('Shop this story', productGrid(rel.slice(0, 4), { listName: `Blog – ${post.slug}` })) : ''}`;
  addPage(`blog/${post.slug}/`, layout({
    title: post.title, description: post.description, path: `blog/${post.slug}/`, body,
    breadcrumbs: [['Home', ''], ['Journal', 'blog/'], [post.title, `blog/${post.slug}/`]],
    og: { type: 'article', image: ogImage(post.image), extra: `<meta property="article:published_time" content="${post.date}T09:00:00Z">\n<meta property="article:author" content="${esc(post.author)}">\n${post.tags.map((t) => `<meta property="article:tag" content="${esc(t)}">`).join('\n')}\n` },
    ld: [{ '@context': 'https://schema.org', '@type': 'BlogPosting', headline: post.title, description: post.description, image: [ogImage(post.image)], datePublished: `${post.date}T09:00:00Z`, dateModified: `${post.date}T09:00:00Z`, author: { '@type': 'Person', name: post.author, jobTitle: post.authorRole }, publisher: { '@id': ORG_ID }, mainEntityOfPage: abs(`blog/${post.slug}/`), wordCount: words, keywords: post.tags.join(', ') }],
  }), { priority: 0.6, changefreq: 'monthly', lastmod: post.date, images: [post.image] });
});

// Widget test page
addPage('widget-test/', layout({
  title: 'Widget test page', description: 'Integration test page for embedding third-party widgets in the demo store.', path: 'widget-test/', noindex: true, breadcrumbs: [['Home', ''], ['Widget test', 'widget-test/']],
  body: `<div class="container prose-page"><h1>Widget test page</h1>
<p class="lead">Use this page to check that your widget loads, reads store data and reacts to shopping events.</p>
<div class="dash-grid">
  <section class="dash-card"><h2>Embed container</h2><p class="small muted">Inline widgets can mount into <code>#widget-root</code> (present on this page) or any element you choose.</p><div id="widget-root" class="widget-root" data-widget-root>Widget mount point (#widget-root)</div></section>
  <section class="dash-card"><h2>Fire test events</h2><div class="btn-stack">
    <button class="btn btn--ghost btn--sm" type="button" data-test-event="add">Add random product to cart</button>
    <button class="btn btn--ghost btn--sm" type="button" data-test-event="wish">Toggle wishlist item</button>
    <button class="btn btn--ghost btn--sm" type="button" data-test-event="search">Run a search event</button>
    <button class="btn btn--ghost btn--sm" type="button" data-test-event="clear">Clear cart</button>
  </div></section>
</div>
<section class="dash-card"><h2>Live event log</h2><p class="small muted">Shows every <code>dataLayer.push()</code> and <code>store:*</code> DOM event as it happens.</p><ol class="event-log" data-event-log></ol></section>
<section class="prose"><h2>Integration points</h2>
<ul>
<li><code>window.HarborStore</code> — API: <code>getCart()</code>, <code>addToCart(sku, qty)</code>, <code>removeFromCart(sku)</code>, <code>getProducts()</code>, <code>getProduct(idOrSlug)</code>, <code>getCustomer()</code>, <code>openCart()</code>.</li>
<li><code>window.dataLayer</code> — GA4-style ecommerce events: <code>view_item_list</code>, <code>select_item</code>, <code>view_item</code>, <code>add_to_cart</code>, <code>remove_from_cart</code>, <code>view_cart</code>, <code>begin_checkout</code>, <code>add_shipping_info</code>, <code>add_payment_info</code>, <code>purchase</code>, <code>search</code>, <code>add_to_wishlist</code>, <code>sign_up</code>, <code>login</code>, <code>generate_lead</code>.</li>
<li>DOM events on <code>document</code>: <code>store:ready</code>, <code>store:cart-updated</code>, <code>store:wishlist-updated</code>, <code>store:variant-changed</code>, <code>store:purchase</code>, <code>store:consent-updated</code>.</li>
<li>Page context: <code>&lt;body class="page-product"&gt;</code> etc., <code>[data-product-page][data-id]</code>, <code>[data-product-card][data-id]</code>, JSON-LD on every page, and <code>#products-data</code> with the full catalog.</li>
<li>Static feeds: <a href="${url('products.json')}">products.json</a>, <a href="${url('feeds/google-merchant.xml')}">Google Merchant XML feed</a>, <a href="${url('sitemap.xml')}">sitemap.xml</a>, <a href="${url('blog/feed.xml')}">RSS</a>.</li>
</ul></section></div>`,
}), false);

// 404
write('404.html', layout({
  title: 'Page not found', description: 'The page you are looking for does not exist.', path: '404.html', noindex: true,
  body: `<div class="container page-narrow center notfound"><p class="eyebrow">Error 404</p><h1>We couldn’t find that page</h1><p class="lead">It may have moved, or the link might be broken. Try searching, or start from one of these:</p>
<form class="search-page-form" action="${url('search/')}" method="get" role="search"><label class="visually-hidden" for="nf-q">Search</label><input id="nf-q" type="search" name="q" placeholder="Search products"><button class="btn btn--primary" type="submit">Search</button></form>
<ul class="chips center">${[['Shop all', 'shop/'], ...navCats, ['Journal', 'blog/'], ['Contact', 'contact/']].map(([n, h]) => `<li><a class="chip" href="${url(h)}">${esc(n)}</a></li>`).join('')}</ul></div>
${section('Popular right now', productGrid(bestSellers.slice(0, 4)))}`,
}));

// ───────────────────────── feeds & meta files ─────────────────────────
const imgTag = (key, title) => (imgSet(key) || []).map((im) => `<image:image><image:loc>${esc(imgUrl(im.raw, 1200, 1200))}</image:loc><image:title>${esc(title || im.alt)}</image:title></image:image>`).join('');
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${pages.map((p) => `<url><loc>${abs(p.path)}</loc><lastmod>${p.lastmod || TODAY}</lastmod><changefreq>${p.changefreq || 'monthly'}</changefreq><priority>${(p.priority ?? 0.5).toFixed(1)}</priority>${(p.images || []).map((k) => imgTag(k, bySlug[k]?.name)).join('')}</url>`).join('\n')}
</urlset>`);

write('robots.txt', `# ${store.name} demo store
User-agent: *
Allow: /
Disallow: ${BASE}cart/
Disallow: ${BASE}checkout/
Disallow: ${BASE}order-confirmation/
Disallow: ${BASE}account/
Disallow: ${BASE}wishlist/
Disallow: ${BASE}search/
Disallow: ${BASE}widget-test/

Sitemap: ${abs('sitemap.xml')}
`);

write('site.webmanifest', JSON.stringify({
  name: store.name, short_name: 'Harbor&Pine', description: store.tagline, start_url: BASE, scope: BASE, display: 'standalone',
  background_color: '#f7f4ee', theme_color: '#1f3a34', icons: [{ src: url('favicon.svg'), sizes: 'any', type: 'image/svg+xml' }, { src: url('assets/img/apple-touch-icon.png'), sizes: '180x180', type: 'image/png' }],
}, null, 2));

write('products.json', JSON.stringify({ store: { name: store.name, url: abs(''), currency: 'USD' }, generated: NOW.toISOString(), products: products.map((p) => ({ id: p.id, title: p.name, handle: p.slug, url: abs(`products/${p.slug}/`), category: p.cat.name, description: p.description.join(' '), tags: p.tags, rating: p.rating, review_count: p.reviewCount, images: (imgSet(p.slug) || []).map((i) => imgUrl(i.raw, 1200, 1200)), options: (p.options || []).map((o) => ({ name: o.name, values: o.values.map((v) => v.v) })), variants: p.variants.map((v) => ({ sku: v.sku, title: v.title, price: v.price, compare_at_price: v.compareAt, inventory_quantity: v.stock, available: v.available, options: v.options })) })) }, null, 2));

write('feeds/google-merchant.xml', `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>
<title>${esc(store.name)} product feed</title><link>${abs('')}</link><description>${esc(store.description)}</description>
${products.flatMap((p) => p.variants.map((v) => `<item><g:id>${v.sku}</g:id><g:item_group_id>${p.id}</g:item_group_id><title>${esc(v.key ? `${p.name} - ${v.title}` : p.name)}</title><description>${esc(p.description.join(' '))}</description><link>${abs(`products/${p.slug}/`)}?variant=${encodeURIComponent(v.sku)}</link><g:image_link>${esc(p.image)}</g:image_link><g:availability>${v.stock > 0 ? 'in_stock' : p.backorder ? 'backorder' : 'out_of_stock'}</g:availability>${v.compareAt ? `<g:price>${v.compareAt.toFixed(2)} USD</g:price><g:sale_price>${v.price.toFixed(2)} USD</g:sale_price>` : `<g:price>${v.price.toFixed(2)} USD</g:price>`}<g:brand>${esc(store.name)}</g:brand><g:condition>new</g:condition><g:identifier_exists>no</g:identifier_exists><g:product_type>${esc(p.cat.name)}</g:product_type>${Object.entries(v.options).map(([k, val]) => (k === 'Color' ? `<g:color>${esc(val)}</g:color>` : k === 'Size' ? `<g:size>${esc(val)}</g:size>` : '')).join('')}<g:shipping><g:country>US</g:country><g:service>Standard</g:service><g:price>${v.price >= 75 ? '0.00' : '6.95'} USD</g:price></g:shipping></item>`)).join('\n')}
</channel></rss>`);

write('blog/feed.xml', `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${esc(store.name)} Journal</title><link>${abs('blog/')}</link><description>Guides, care tips and stories.</description><language>en-us</language>
<atom:link href="${abs('blog/feed.xml')}" rel="self" type="application/rss+xml"/>
${content.posts.map((p) => `<item><title>${esc(p.title)}</title><link>${abs(`blog/${p.slug}/`)}</link><guid>${abs(`blog/${p.slug}/`)}</guid><pubDate>${new Date(p.date + 'T09:00:00Z').toUTCString()}</pubDate><description>${esc(p.description)}</description></item>`).join('\n')}
</channel></rss>`);

write('.nojekyll', '');

// Static assets
function copyDir(from, to) {
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const s = path.join(from, e.name), d = path.join(to, e.name);
    if (e.isDirectory()) { fs.mkdirSync(d, { recursive: true }); copyDir(s, d); } else fs.copyFileSync(s, d);
  }
}
copyDir(path.join(SRC, 'assets'), path.join(OUT, 'assets'));
for (const f of ['favicon.svg', 'favicon.ico']) if (fs.existsSync(path.join(SRC, f))) fs.copyFileSync(path.join(SRC, f), path.join(OUT, f));

console.log(`Built ${pages.length} indexable pages (+ utility pages) → ${path.relative(process.cwd(), OUT)}/  base=${BASE}  site=${SITE_URL}`);
