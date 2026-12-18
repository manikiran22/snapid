import { json, stripe, sign, unlockSecret } from "./_lib.js";
import { verifyCallback } from "./_razorpay.js";

const SID = /^cs_(live|test)_[A-Za-z0-9]{10,200}$/;
const TTL = 24 * 60 * 60 * 1000;

export async function onRequestGet({ request, env }) {
  if (!unlockSecret(env)) return json({ error: "not configured" }, 503);
  const params = new URL(request.url).searchParams;
  if (params.has("razorpay_payment_link_id")) {
    if (!env.RAZORPAY_KEY_SECRET) return json({ error: "not configured" }, 503);
    try {
      const ok = await verifyCallback(env, params);
      if (!ok) return json({ error: "not paid" }, 402);
      const exp = Math.min(Date.now() + TTL, ok.created * 1000 + 2 * TTL);
      if (exp < Date.now()) return json({ error: "expired" }, 410);
      return json({ token: await sign(env, `${ok.id}.${exp}`), exp });
    } catch (e) { console.error(e.message); return json({ error: "verify failed" }, 502); }
  }
  if (!env.STRIPE_SECRET_KEY) return json({ error: "not configured" }, 503);
  const sid = new URL(request.url).searchParams.get("session_id") || "";
  if (!SID.test(sid)) return json({ error: "bad request" }, 400);
  try {
    const s = await stripe(env, "GET", `checkout/sessions/${sid}`);
    if (s.payment_status !== "paid") return json({ error: "not paid" }, 402);
    // A session unlocks for 24h from when it was created, so an old link can't be reused forever.
    const exp = Math.min(Date.now() + TTL, s.created * 1000 + 2 * TTL);
    if (exp < Date.now()) return json({ error: "expired" }, 410);
    return json({ token: await sign(env, `${sid}.${exp}`), exp });
  } catch (e) {
    console.error(e.message);
    return json({ error: "verify failed" }, 502);
  }
}
