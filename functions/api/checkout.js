import { json, stripe, sameOrigin } from "./_lib.js";
import { createLink } from "./_razorpay.js";

const SLUG = /^[a-z0-9-]{2,40}$/;

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  const provider = env.RAZORPAY_KEY_ID ? "razorpay" : env.STRIPE_SECRET_KEY ? "stripe" : null;
  if (!provider) return json({ error: "not configured" }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: "bad request" }, 400); }
  const slug = SLUG.test(body?.slug || "") ? body.slug : "photo";

  // Price by visitor country (Cloudflare geo header), falling back to the browser time zone.
  const country = request.cf?.country || "";
  const tz = typeof body?.tz === "string" ? body.tz.slice(0, 40) : "";
  const india = country === "IN" || (!country && /^Asia\/(Kolkata|Calcutta)$/.test(tz));
  const price = india && env.PRICE_INR ? env.PRICE_INR : env.PRICE_USD;

  const origin = new URL(request.url).origin;
  if (provider === "razorpay") {
    try { return json({ url: await createLink(env, { slug, india, origin }) }); }
    catch (e) { console.error(e.message); return json({ error: "checkout failed" }, 502); }
  }
  try {
    const form = {
      mode: "payment",
      "line_items[0][price]": price,
      "line_items[0][quantity]": "1",
      success_url: `${origin}/photo/${slug}/?paid={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/photo/${slug}/`,
      "payment_intent_data[description]": `Passport photo (${slug})`,
      "metadata[slug]": slug,
      allow_promotion_codes: "true",
    };
    if (env.STRIPE_TAX === "1") form["automatic_tax[enabled]"] = "true";
    const s = await stripe(env, "POST", "checkout/sessions", form);
    return json({ url: s.url });
  } catch (e) {
    console.error(e.message);
    return json({ error: "checkout failed" }, 502);
  }
}
