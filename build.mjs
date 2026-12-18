// Generates the static site into dist/. Run: node build.mjs
import fs from "fs";
import path from "path";
import { SPECS } from "./site/assets/specs.js";

const BRAND = process.env.BRAND || "SnapID";
const ORIGIN = (process.env.ORIGIN || "https://snapid-4h8.pages.dev").replace(/\/$/, "");
const SUPPORT = process.env.SUPPORT_EMAIL || "support@example.com";
const OUT = "dist";
const year = new Date().getFullYear();

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync("site", OUT, { recursive: true, filter: (p) => !/test(-portrait\.jpg|\.html)$/.test(p) });

function layout({ title, desc, canonical, body, jsonld }) {
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${ORIGIN}${canonical}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website"><meta property="og:url" content="${ORIGIN}${canonical}">
<meta name="theme-color" content="#1f6feb">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/app.css">
<link rel="modulepreload" href="/assets/engine.js">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, "\\u003c")}</script>` : ""}
</head><body>
<header class="top"><div class="wrap"><a class="logo" href="/">${esc(BRAND)}<span>.</span></a><a href="/#documents">All countries</a></div></header>
${body}
<footer><div class="wrap">
<p>${esc(BRAND)} is an independent photo tool. We are not affiliated with any government. Requirements change: always check your official application guidance.</p>
<p><a href="/privacy/">Privacy</a> · <a href="/terms/">Terms &amp; refunds</a> · <a href="/delivery/">Delivery</a> · <a href="/contact/">Contact</a> · © ${year} ${esc(BRAND)}</p>
</div></footer>
</body></html>`;
}

const tool = (slug) => `
<main class="wrap" id="app" data-doc="${esc(slug || "")}">
  <div class="card"><h2>1. Choose your document</h2><div id="picker"></div><div id="spec"></div></div>
  <div class="card"><h2>2. Add your photo</h2>
    <div class="drop" id="drop">
      <div class="row">
        <label class="btn">Take a photo<input id="camera" type="file" accept="image/*" capture="user" hidden></label>
        <label class="btn alt">Upload a photo<input id="file" type="file" accept="image/*" hidden></label>
      </div>
      <p class="hint">Stand facing a window, about 1 m from the camera, against any wall. Remove glasses and hats. Ask someone else to take it if you can.</p>
      <p class="hint">🔒 Your photo is processed on your device and never uploaded to our servers.</p>
    </div>
  </div>
  <div class="card center" id="busy" hidden><div class="spinner"></div><p id="busy-msg"></p></div>
  <div class="card" id="error" hidden><p id="error-msg"></p><button class="btn" id="retry">Try another photo</button></div>
  <div class="card" id="result" hidden><h2>3. Your photo</h2>
    <div class="grid">
      <div><img id="preview" alt="Your passport photo preview"></div>
      <div>
        <p id="verdict" class="verdict"></p>
        <ul class="checks" id="checks"></ul>
        <details class="adjust"><summary>Adjust crop or brightness</summary>
          <label for="zoom">Size</label><input id="zoom" type="range" min="0.85" max="1.15" step="0.01" value="1">
          <label for="dy">Up / down</label><input id="dy" type="range" min="-0.08" max="0.08" step="0.005" value="0">
          <label for="dx">Left / right</label><input id="dx" type="range" min="-0.08" max="0.08" step="0.005" value="0">
          <label for="bright">Brightness</label><input id="bright" type="range" min="-0.5" max="0.5" step="0.05" value="0">
          <p><button class="btn alt" id="reset" type="button">Reset</button></p>
        </details>
        <div id="buy"><button class="btn big" id="buy-btn">Get my photos</button>
          <p class="price-note">Includes the digital photo for online forms plus printable 4×6 in and A4 sheets. Secure payment by Razorpay (UPI, cards, net banking). Rejected by officials? Email us for a full refund.</p></div>
        <div id="downloads" hidden><h3>Download</h3><div class="row left">
          <button class="btn" id="dl-digital">Digital photo (for online forms)</button>
          <button class="btn alt" id="dl-4x6">Print sheet 4×6 in</button>
          <button class="btn alt" id="dl-a4">Print sheet A4</button></div>
          <p class="hint">Print the 4×6 sheet at any photo kiosk (Walgreens, CVS, local studio) for under $1, or ₹10–20 in India. Choose "actual size", not "fit to page".</p></div>
      </div>
    </div>
  </div>
  <div class="notice" id="notice" hidden></div>
</main>
<script type="module" src="/assets/app.js"></script>`;

const docList = () => `<section class="wrap" id="documents"><h2>Photos for every country</h2><ul class="links">${SPECS.map(
  (s) => `<li><a href="/photo/${s.slug}/">${s.flag} ${esc(s.country)} ${esc(s.doc)}</a></li>`).join("")}</ul></section>`;

const how = `<section class="wrap"><h2>How it works</h2><ol class="steps">
<li>Pick your country and document.</li><li>Take a selfie or upload a photo. We crop it to the exact size and make the background white.</li>
<li>We check the photo against the official rules, so you can fix problems before you apply.</li><li>Download the digital file and a print sheet. Print it for under a dollar.</li></ol></section>`;

const write = (p, html) => { const f = path.join(OUT, p, "index.html"); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); };

// Home
write("", layout({
  title: `Passport & Visa Photo Online in 1 Minute · ${BRAND}`,
  desc: "Make a compliant passport or visa photo on your phone. White background, exact size for the US, India, UK, Canada, Schengen and more. Your photo never leaves your device.",
  canonical: "/",
  body: `<section class="wrap hero"><h1>Passport & visa photos from your phone, in one minute</h1>
<p>Exact size and white background for ${SPECS.length} documents. Checked against the official rules. A fraction of the price of a photo studio.</p>
<ul class="badges"><li>🔒 Never uploaded</li><li>✓ Official sizes</li><li>🖨 Print for under $1</li><li>↩ Refund if rejected</li></ul></section>
${tool("")}${how}${docList()}`,
  jsonld: { "@context": "https://schema.org", "@type": "WebApplication", name: BRAND, applicationCategory: "PhotographyApplication", operatingSystem: "Any",
    offers: { "@type": "Offer", price: "6.99", priceCurrency: "USD" } },
}));

// One page per document, aimed at searches like "india passport photo online".
for (const s of SPECS) {
  const name = `${s.country} ${s.doc}`.replace(/\s*\(.*\)/, "");
  const faq = [
    [`What size is a ${name}?`, `${s.mm[0]} × ${s.mm[1]} mm for print. For online forms, ${s.px[0]} × ${s.px[1]} pixels works.`],
    [`What background does a ${name} need?`, s.rules.find((r) => /background/i.test(r)) || "A plain, light background."],
    [`Can I take my ${name} at home?`, "Yes. Stand against any wall, face a window, and take a straight-on photo. We replace the background and crop it to the right size."],
    ["Is my photo private?", "Yes. All processing runs on your own phone or computer. We never receive your photo."],
  ];
  write(`photo/${s.slug}`, layout({
    title: `${name} Online: ${s.mm[0]}×${s.mm[1]} mm, White Background · ${BRAND}`,
    desc: `Make a ${name} that meets the official rules: ${s.mm[0]}×${s.mm[1]} mm, ${s.px[0]}×${s.px[1]} px. Take it on your phone, we crop it and fix the background. Print for under $1.`,
    canonical: `/photo/${s.slug}/`,
    body: `<section class="wrap hero"><h1>${s.flag} ${esc(name)} online</h1>
<p>Exact ${s.mm[0]} × ${s.mm[1]} mm size, correct head position and background, checked automatically. Ready in about a minute.</p></section>
${tool(s.slug)}
<section class="wrap prose"><h2>${esc(name)} requirements</h2><ul>${s.rules.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>
<p class="hint">Based on ${esc(s.source)}. Rules can change, so check the official site before you apply.</p>
<h2>Questions</h2>${faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join("")}</section>
${docList()}`,
    jsonld: { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  }));
}

// Legal
const legal = (title, html) => layout({ title: `${title} · ${BRAND}`, desc: `${title} for ${BRAND}.`, canonical: `/${title.toLowerCase().split(" ")[0]}/`, body: `<main class="wrap prose"><h1>${title}</h1>${html}</main>` });
write("privacy", legal("Privacy policy", `
<p>Last updated ${new Date().toISOString().slice(0, 10)}.</p>
<h2>Your photos</h2><p>Your photos are processed entirely on your device, in your browser. They are never sent to our servers. If you pay, your photo is kept in your browser's own storage until checkout finishes, so it isn't lost, and is then deleted.</p>
<h2>Payments</h2><p>Payments are handled by Razorpay (and Stripe where offered). We receive your email address, the amount and the payment status, which we use to deliver your purchase, answer support requests and meet tax and accounting rules. We never see your card details. See their privacy policies.</p>
<h2>Analytics</h2><p>We use privacy-friendly, cookie-free page statistics (pages visited, country, device type). No advertising trackers. No data is sold.</p>
<h2>Your rights</h2><p>You can ask us to access or delete the payment records we hold about you by emailing <a href="mailto:${esc(SUPPORT)}">${esc(SUPPORT)}</a>. This applies under GDPR (EU/UK), CCPA (California) and India's Digital Personal Data Protection Act, 2023.</p>
<h2>Children</h2><p>Parents may make photos of their children. We don't knowingly collect personal data from children, and photos never leave the device.</p>`));
write("terms", legal("Terms and refunds", `
<p>${esc(BRAND)} crops and edits photos to match published passport and visa photo rules. We are not a government agency and are not affiliated with one.</p>
<h2>What you get</h2><p>One payment unlocks downloads of your photo, without a watermark, in digital and print formats for 24 hours on the device you paid on.</p>
<h2>Refund guarantee</h2><p>If your photo is rejected by the issuing authority, or you're unhappy for any reason within 30 days, email <a href="mailto:${esc(SUPPORT)}">${esc(SUPPORT)}</a> and we'll refund you in full.</p>
<h2>Your responsibility</h2><p>You confirm the photo is of you, or of someone who has given you permission (or your child). Acceptance is decided by the authority. Our automatic checks help but cannot guarantee acceptance.</p>`));

write("contact", legal("Contact us", `
<p>Questions, refunds or problems with a photo? Email <a href="mailto:${esc(SUPPORT)}">${esc(SUPPORT)}</a>. We reply within 24 hours, Monday to Saturday.</p>
<p>Operated by ${esc(process.env.OPERATOR || BRAND)}${process.env.ADDRESS ? ", " + esc(process.env.ADDRESS) : ""}.</p>`));
write("delivery", legal("Delivery policy", `
<p>${esc(BRAND)} sells digital photo files only. Nothing is shipped. Your files are available to download on screen right after payment, and for 24 hours on the same device.</p>
<p>If a download doesn't work, email <a href="mailto:${esc(SUPPORT)}">${esc(SUPPORT)}</a> with your payment ID and we'll fix it or refund you.</p>`));

// SEO + PWA files
fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${ORIGIN}/sitemap.xml\n`);
const urls = ["/", ...SPECS.map((s) => `/photo/${s.slug}/`), "/privacy/", "/terms/", "/contact/", "/delivery/"];
fs.writeFileSync(path.join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${ORIGIN}${u}</loc></url>`).join("")}</urlset>\n`);
fs.writeFileSync(path.join(OUT, "manifest.webmanifest"), JSON.stringify({
  name: `${BRAND} Passport Photo`, short_name: BRAND, start_url: "/", display: "standalone", background_color: "#f7f9fc", theme_color: "#1f6feb",
  icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
}));
fs.writeFileSync(path.join(OUT, "icon.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#1f6feb"/><rect x="16" y="12" width="32" height="40" rx="3" fill="#fff"/><circle cx="32" cy="28" r="7" fill="#1f6feb"/><path d="M20 48c2-8 8-11 12-11s10 3 12 11z" fill="#1f6feb"/></svg>`);

// Security headers (Cloudflare Pages format). No third-party scripts at all.
fs.writeFileSync(path.join(OUT, "_headers"), `/*
  Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'; upgrade-insecure-requests
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(self), microphone=(), geolocation=(), payment=()
  Cross-Origin-Opener-Policy: same-origin
/models/*
  Cache-Control: public, max-age=31536000, immutable
/wasm/*
  Cache-Control: public, max-age=31536000, immutable
/lib/*
  Cache-Control: public, max-age=31536000, immutable
`);
console.log(`Built ${urls.length} pages into ${OUT}/`);
