// Shared helpers for the payment endpoints (Cloudflare Pages Functions).
// Secrets come from environment variables set in the Cloudflare dashboard, never from code:
//   STRIPE_SECRET_KEY   restricted key with Checkout Sessions read+write only
//   PRICE_USD, PRICE_INR  Stripe Price ids
//   UNLOCK_SECRET       optional; defaults to the payment provider secret

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

export async function stripe(env, method, path, form) {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: {
      authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
      ...(form ? { "content-type": "application/x-www-form-urlencoded" } : {}),
    },
    body: form ? new URLSearchParams(form).toString() : undefined,
  });
  const body = await r.json();
  if (!r.ok) throw new Error(`stripe ${r.status}: ${body?.error?.type || "error"}`);
  return body;
}

export async function sign(env, payload) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode("snapid-unlock:" + unlockSecret(env)),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export const sameOrigin = (request) => {
  const o = request.headers.get("origin");
  return !o || o === new URL(request.url).origin;
};

export const unlockSecret = (env) => env.UNLOCK_SECRET || env.RAZORPAY_KEY_SECRET || env.STRIPE_SECRET_KEY || "";
