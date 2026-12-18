import { SPECS, bySlug } from "/assets/specs.js";
import { loadModels, fileToCanvas, analyse, checks, render, watermark, printSheet, toJpeg } from "/assets/engine.js";

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  for (const k of kids) n.append(k);
  return n;
};

const state = { spec: null, analysis: null, adj: { zoom: 1, dx: 0, dy: 0, bright: 0 }, file: null };
const root = $("#app");
const preset = root.dataset.doc;

// ---------- Storage (local only) ----------
const DB = "pp", STORE = "kv";
const idb = () => new Promise((res, rej) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE);
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const kv = {
  async set(k, v) { const d = await idb(); return new Promise((res) => { const t = d.transaction(STORE, "readwrite"); t.objectStore(STORE).put(v, k); t.oncomplete = res; }); },
  async get(k) { const d = await idb(); return new Promise((res) => { const r = d.transaction(STORE).objectStore(STORE).get(k); r.onsuccess = () => res(r.result); r.onerror = () => res(undefined); }); },
  async del(k) { const d = await idb(); d.transaction(STORE, "readwrite").objectStore(STORE).delete(k); },
};

const unlocked = () => {
  try {
    const t = JSON.parse(localStorage.getItem("pp_unlock") || "null");
    return t && t.exp > Date.now() ? t : null;
  } catch { return null; }
};

// ---------- Step 1: document ----------
function renderPicker() {
  const sel = el("select", { id: "doc", className: "select", ariaLabel: "Document" });
  let group = null, lastCountry = null;
  for (const s of SPECS) {
    if (s.country !== lastCountry) { group = el("optgroup", { label: `${s.flag} ${s.country}` }); sel.append(group); lastCountry = s.country; }
    group.append(el("option", { value: s.slug, textContent: `${s.country} · ${s.doc}` }));
  }
  sel.value = preset || guessDefault();
  sel.addEventListener("change", () => { setSpec(sel.value); if (state.analysis) showResult(); });
  setSpec(sel.value);
  return sel;
}
function guessDefault() {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  if (tz.startsWith("Asia/Kolkata") || tz.startsWith("Asia/Calcutta")) return "india-passport";
  if (tz.startsWith("Europe/London")) return "uk-passport";
  if (tz.startsWith("Australia/")) return "australia-passport";
  if (tz.startsWith("America/Toronto") || tz.startsWith("America/Vancouver")) return "canada-passport";
  return "us-passport";
}
function setSpec(slug) {
  state.spec = bySlug(slug);
  const s = state.spec;
  $("#spec").replaceChildren(
    el("p", { className: "spec-size", textContent: `${s.mm[0]} × ${s.mm[1]} mm · ${s.px[0]} × ${s.px[1]} px` }),
    el("ul", {}, ...s.rules.map((r) => el("li", { textContent: r }))),
  );
}

// ---------- Step 2: photo ----------
async function onFile(file) {
  if (!file) return;
  if (!/^image\//.test(file.type) && !/\.(jpe?g|png|heic|webp)$/i.test(file.name)) return showError("Please choose a photo (JPG, PNG or HEIC).");
  if (file.size > 25 * 1024 * 1024) return showError("That file is over 25 MB. Please use a smaller photo.");
  state.file = file;
  state.adj = { zoom: 1, dx: 0, dy: 0, bright: 0 };
  await process(file);
}

async function process(file) {
  setBusy("Finding your face and removing the background…");
  try {
    const canvas = await fileToCanvas(file);
    state.analysis = await analyse(canvas);
    showResult();
  } catch (e) {
    console.error(e);
    showError(e.message && e.message.length < 140 ? e.message : "We couldn't read that photo. Try a different one.");
  }
}

function setBusy(msg) {
  $("#result").hidden = true; $("#error").hidden = true;
  $("#busy").hidden = false; $("#busy-msg").textContent = msg;
}
function showError(msg) {
  $("#busy").hidden = true; $("#result").hidden = true;
  $("#error").hidden = false; $("#error-msg").textContent = msg;
}

// ---------- Step 3: result ----------
function currentPhoto() { return render(state.analysis, state.spec, state.adj); }

function showResult() {
  $("#busy").hidden = true; $("#error").hidden = true; $("#result").hidden = false;
  const photo = currentPhoto();
  const shown = unlocked() ? photo : watermark(photo);
  const img = $("#preview");
  img.src = shown.toDataURL("image/jpeg", 0.9);
  img.style.aspectRatio = `${state.spec.mm[0]} / ${state.spec.mm[1]}`;

  const list = checks(state.analysis, state.spec);
  $("#checks").replaceChildren(...list.map((c) => el("li", { className: c.ok ? "ok" : c.warnOnly ? "warn" : "bad" },
    el("strong", { textContent: (c.ok ? "✓ " : c.warnOnly ? "! " : "✗ ") + c.label }),
    c.ok ? "" : el("span", { textContent: " " + c.tip }))));
  const bad = list.filter((c) => !c.ok && !c.warnOnly).length;
  $("#verdict").textContent = bad
    ? `${bad} problem${bad > 1 ? "s" : ""} found. Officials may reject this photo, so we suggest retaking it.`
    : "Looks good. Check that you're not wearing glasses or a hat, and that your hair doesn't cover your face.";
  $("#verdict").className = bad ? "verdict bad" : "verdict ok";

  const paid = !!unlocked();
  $("#buy").hidden = paid; $("#downloads").hidden = !paid;
}

function bindAdjusters() {
  const bind = (id, key) => $(id).addEventListener("input", (e) => { state.adj[key] = Number(e.target.value); showResult(); });
  bind("#zoom", "zoom"); bind("#dx", "dx"); bind("#dy", "dy"); bind("#bright", "bright");
  $("#reset").addEventListener("click", () => {
    state.adj = { zoom: 1, dx: 0, dy: 0, bright: 0 };
    for (const [id, v] of [["#zoom", 1], ["#dx", 0], ["#dy", 0], ["#bright", 0]]) $(id).value = v;
    showResult();
  });
}

// ---------- Payment ----------
async function buy() {
  const btn = $("#buy-btn");
  btn.disabled = true; btn.textContent = "Opening secure checkout…";
  try {
    // Keep the photo on this device so it survives the checkout redirect.
    await kv.set("pending", { file: state.file, adj: state.adj, slug: state.spec.slug, at: Date.now() });
    const r = await fetch("/api/checkout", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ slug: state.spec.slug, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }),
    });
    if (!r.ok) throw new Error("checkout unavailable");
    const { url } = await r.json();
    if (!/^https:\/\/(checkout\.stripe\.com|rzp\.io|(pages\.)?razorpay\.com)\//.test(url)) throw new Error("bad checkout url");
    location.assign(url);
  } catch (e) {
    if (["localhost", "127.0.0.1"].includes(location.hostname)) { // local preview only
      localStorage.setItem("pp_unlock", JSON.stringify({ token: "dev", exp: Date.now() + 864e5 }));
      showResult(); return;
    }
    alertBox("Checkout isn't available right now. Please try again in a minute.");
  } finally { btn.disabled = false; btn.textContent = btnLabel(); }
}

async function handleReturn() {
  const p = new URLSearchParams(location.search);
  let q = null;
  if (p.get("razorpay_payment_link_id")) {
    q = new URLSearchParams();
    for (const k of ["razorpay_payment_id", "razorpay_payment_link_id", "razorpay_payment_link_reference_id", "razorpay_payment_link_status", "razorpay_signature"]) q.set(k, p.get(k) || "");
  } else if (/^cs_[A-Za-z0-9_]{10,200}$/.test(p.get("paid") || "")) {
    q = new URLSearchParams({ session_id: p.get("paid") });
  }
  if (p.toString()) history.replaceState(null, "", location.pathname);
  if (!q) return false;
  setBusy("Confirming your payment…");
  try {
    const r = await fetch(`/api/verify?${q}`);
    if (!r.ok) throw new Error();
    const t = await r.json();
    localStorage.setItem("pp_unlock", JSON.stringify({ token: t.token, exp: t.exp }));
  } catch {
    showError("We couldn't confirm your payment yet. If you were charged, refresh this page in a minute or email support.");
    return true;
  }
  const pending = await kv.get("pending");
  if (pending?.file) {
    state.adj = pending.adj; $("#doc").value = pending.slug; setSpec(pending.slug);
    state.file = pending.file;
    for (const k of ["zoom", "dx", "dy", "bright"]) $("#" + k).value = state.adj[k];
    await process(pending.file);
    kv.del("pending");
  } else {
    showError("Payment confirmed. Your photo wasn't saved on this device, so please upload it again. It will download without the watermark.");
  }
  return true;
}

function alertBox(msg) { const a = $("#notice"); a.textContent = msg; a.hidden = false; setTimeout(() => (a.hidden = true), 6000); }

function btnLabel() {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  const india = tz.startsWith("Asia/Kolkata") || tz.startsWith("Asia/Calcutta");
  return `Get my photos · ${india ? "₹149" : "$6.99"}`;
}

// ---------- Downloads ----------
async function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = el("a", { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
async function dlDigital() {
  const s = state.spec;
  await download(await toJpeg(currentPhoto(), s.maxKB), `${s.slug}-photo-${s.px[0]}x${s.px[1]}.jpg`);
}
async function dlSheet(paper) {
  const s = state.spec;
  const hi = render(state.analysis, s, state.adj, Math.round((s.mm[0] / 25.4) * 300), Math.round((s.mm[1] / 25.4) * 300));
  const { canvas } = printSheet(hi, s, paper);
  await download(await toJpeg(canvas), `${s.slug}-print-${paper}.jpg`);
}

// ---------- Init ----------
async function init() {
  $("#picker").append(renderPicker());
  bindAdjusters();
  $("#buy-btn").textContent = btnLabel();
  $("#buy-btn").addEventListener("click", buy);
  $("#dl-digital").addEventListener("click", dlDigital);
  $("#dl-4x6").addEventListener("click", () => dlSheet("4x6"));
  $("#dl-a4").addEventListener("click", () => dlSheet("a4"));
  const inputs = [$("#file"), $("#camera")];
  for (const i of inputs) i.addEventListener("change", (e) => { onFile(e.target.files[0]); e.target.value = ""; });
  $("#retry").addEventListener("click", () => { $("#error").hidden = true; $("#file").click(); });
  const drop = $("#drop");
  drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("over"); onFile(e.dataTransfer.files[0]); });
  const returned = await handleReturn();
  if (!returned) loadModels().catch(() => {}); // warm up in the background
}
init();
