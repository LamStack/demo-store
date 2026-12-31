# Harbor & Pine — demo store for widget testing

A full-featured, SEO-ready **static** online store (no backend) built to test embeddable widgets on realistic store pages.

**Live:** https://lamstack.github.io/demo-store/ · **Widget test page:** https://lamstack.github.io/demo-store/widget-test/

> This is a demo storefront. No products are sold, no payment details are collected and nothing is shipped. Cart, account and orders live in the browser's localStorage.

## Embed your widget
Paste your snippet into **[`src/embed.html`](src/embed.html)** and push to `main`. It is injected before `</body>` on every page, and GitHub Actions rebuilds and redeploys automatically (~1 min).

Inline widgets can mount into `#widget-root` on `/widget-test/`, which also shows a live log of every store event.

### Hooks your widget can use
- `window.HarborStore`: `getCart()`, `addToCart(sku, qty)`, `removeFromCart(sku)`, `clearCart()`, `openCart()`, `getProducts()`, `getProduct(idOrSlug)`, `getWishlist()`, `getCustomer()`, `getOrders()`, `getCurrency()`, `getConsent()`, `pageType`
- `window.dataLayer` GA4 ecommerce events: `view_item_list`, `select_item`, `view_item`, `add_to_cart`, `remove_from_cart`, `view_cart`, `begin_checkout`, `add_shipping_info`, `add_payment_info`, `purchase`, `search`, `add_to_wishlist`, `sign_up`, `login`, `generate_lead`
- DOM events on `document`: `store:ready`, `store:cart-updated`, `store:wishlist-updated`, `store:variant-changed`, `store:purchase`, `store:consent-updated`
- Markup: `body.page-home|page-collection|page-product|page-cart|page-checkout`, `[data-product-page][data-id]`, `[data-product-card][data-id]`, `#products-data` (full catalog JSON)
- Feeds: `/products.json`, `/feeds/google-merchant.xml`, `/sitemap.xml`, `/blog/feed.xml`

## What's in the store
- 25 products in 6 categories with variants (color/size/scent/grind/amount), per-variant SKU, price and stock, sale prices, low-stock, sold-out and pre-order states, subscriptions, monograms and a digital gift card
- Home page: hero, USPs, categories, best sellers, sale countdown, new arrivals, story, testimonials, journal
- Collection pages with filters (category, price, color, stock, sale, rating), sorting, grid/list view, load more and shareable filter URLs
- Product pages with gallery and lightbox, variant picker, quantity, add to cart, buy now, wishlist, back-in-stock alerts, delivery estimate, ZIP check, pay-in-4, size guide, specs, frequently bought together, reviews (filter, sort, write), Q&A, related and recently viewed products, sticky add-to-cart
- Cart drawer and cart page (promo codes `WELCOME10`, `PINE20`, `TAKE15`, `FREESHIP`; gift wrap; order note; free-shipping bar), multi-step demo checkout, order confirmation, account with order history, wishlist, order tracking, instant search, currency switcher, cookie consent, newsletter
- Content: about, contact, FAQ, shipping & returns, store locations, privacy, terms, accessibility, a blog with 4 articles, 404

## SEO
Unique titles and descriptions, canonical URLs, Open Graph and Twitter cards, product OG tags, and JSON-LD (`OnlineStore`, `WebSite` + `SearchAction`, `Product` with per-variant `Offer`, shipping details, return policy, `AggregateRating` and `Review`, `BreadcrumbList`, `CollectionPage`/`ItemList`, `FAQPage`, `BlogPosting`, `Store` with opening hours). Also an image sitemap, robots.txt, RSS, web manifest, semantic HTML, alt text, responsive `srcset` images and `noindex` on cart, checkout and account pages.

## Develop
```bash
npm run dev   # builds with BASE_PATH=/ and serves on http://localhost:8080
```
Catalog: `src/data/catalog.js` · Content: `src/data/content.js` · Templates: `build.js` · Styles: `src/assets/css/style.css` · Behaviour: `src/assets/js/app.js`

If you fork or rename the repo, the workflow picks the new URL up automatically. For a custom domain, set `SITE_URL` and `BASE_PATH=/` in the workflow.

Product photos from [Unsplash](https://unsplash.com) (Unsplash License). Code: MIT.
