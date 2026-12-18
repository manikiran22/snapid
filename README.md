# SnapID – passport & visa photo maker

Static site (dist/) + two Cloudflare Pages Functions (functions/api) for Stripe checkout.
All photo processing runs in the visitor's browser (MediaPipe face landmarker + selfie segmenter); photos are never uploaded.

## Build
    npm install
    BRAND=SnapID ORIGIN=https://yourdomain.com SUPPORT_EMAIL=you@yourdomain.com node build.mjs

## Deploy (Cloudflare Pages)
    npx wrangler pages deploy dist --project-name snapid
Environment variables (Pages > Settings > Variables, mark as secret):
- STRIPE_SECRET_KEY – restricted key, Checkout Sessions: write
- PRICE_USD, PRICE_INR – Stripe price ids (one-time, e.g. $6.99 and ₹149)
- UNLOCK_SECRET – random 64+ chars
- STRIPE_TAX=1 – optional, turns on Stripe Tax

## Add a document
Add an entry to site/assets/specs.js, rebuild. A new SEO page is generated automatically.
