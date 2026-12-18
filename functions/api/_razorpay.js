// Razorpay Payment Links: a redirect flow, so no third-party script runs on our pages.
// Env: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, PRICE_INR_PAISE (e.g. 14900), PRICE_USD_CENTS (e.g. 699, needs international enabled)

const auth = (env) => "Basic " + btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`);

export async function rzp(env, method, path, body) {
  const r = await fetch(`https://api.razorpay.com/v1/${path}`, {
    method,
    headers: { authorization: auth(env), ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const out = await r.json();
  if (!r.ok) throw new Error(`razorpay ${r.status}: ${out?.error?.code || "error"}`);
  return out;
}

export async function createLink(env, { slug, india, origin }) {
  const usd = !india && env.PRICE_USD_CENTS;
  const ref = `pp_${Date.now().toString(36)}_${crypto.randomUUID().slice(0, 8)}`;
  const link = await rzp(env, "POST", "payment_links", {
    amount: Number(usd ? env.PRICE_USD_CENTS : env.PRICE_INR_PAISE),
    currency: usd ? "USD" : "INR",
    description: "Passport photo (digital + print sheet)",
    reference_id: ref,
    expire_by: Math.floor(Date.now() / 1000) + 60 * 60, // 1 hour
    callback_url: `${origin}/photo/${slug}/`,
    callback_method: "get",
    notes: { slug },
  });
  return link.short_url;
}

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const safeEq = (a, b) => {
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};

/** Verify the callback signature, then confirm with Razorpay's API that the link is paid. */
export async function verifyCallback(env, p) {
  const id = p.get("razorpay_payment_link_id") || "", ref = p.get("razorpay_payment_link_reference_id") || "";
  const status = p.get("razorpay_payment_link_status") || "", pay = p.get("razorpay_payment_id") || "";
  const sig = p.get("razorpay_signature") || "";
  if (!/^plink_[A-Za-z0-9]{6,40}$/.test(id) || !/^pay_[A-Za-z0-9]{6,40}$/.test(pay) || !/^[a-f0-9]{64}$/.test(sig)) return null;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.RAZORPAY_KEY_SECRET),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const expect = hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}|${ref}|${status}|${pay}`)));
  if (!safeEq(expect, sig) || status !== "paid") return null;
  const link = await rzp(env, "GET", `payment_links/${id}`);
  if (link.status !== "paid") return null;
  return { id, created: link.created_at };
}
