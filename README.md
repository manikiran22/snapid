# SnapID – passport & visa photo maker

Static site (dist/) + two Cloudflare Pages Functions (functions/api) for Stripe checkout.
All photo processing runs in the visitor's browser (MediaPipe face landmarker + selfie segmenter); photos are never uploaded.

## Build
    npm install
    BRAND=SnapID ORIGIN=https://yourdomain.com SUPPORT_EMAIL=you@yourdomain.com node build.mjs

## Deploy (Cloudflare Pages)
    npx wrangler pages deploy dist --project-name snapid
Environment variables (Pages > Settings > Variables, mark as secret):
- RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET – Razorpay API keys (Settings > API Keys)
- PRICE_INR_PAISE=14900, PRICE_USD_CENTS=699 (USD needs international payments enabled)
- STRIPE_SECRET_KEY – optional fallback, restricted key
- PRICE_USD, PRICE_INR – Stripe price ids (only if using Stripe)
- UNLOCK_SECRET – optional, defaults to the payment secret
- STRIPE_TAX=1 – optional, turns on Stripe Tax

## Add a document
Add an entry to site/assets/specs.js, rebuild. A new SEO page is generated automatically.
