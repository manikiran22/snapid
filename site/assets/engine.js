// All image processing runs on the user's device. Nothing is uploaded.
import { FilesetResolver, FaceLandmarker, ImageSegmenter } from "/lib/vision_bundle.mjs";

let ready = null;
let faceLm, segmenter;

export function loadModels() {
  if (!ready) {
    ready = (async () => {
      const files = await FilesetResolver.forVisionTasks("/wasm");
      const delegate = "CPU"; // GPU path is flaky on some Android browsers
      [faceLm, segmenter] = await Promise.all([
        FaceLandmarker.createFromOptions(files, {
          baseOptions: { modelAssetPath: "/models/face_landmarker.task", delegate },
          runningMode: "IMAGE", numFaces: 2, outputFaceBlendshapes: true,
        }),
        ImageSegmenter.createFromOptions(files, {
          baseOptions: { modelAssetPath: "/models/selfie_multiclass_256x256.tflite", delegate },
          runningMode: "IMAGE", outputConfidenceMasks: true, outputCategoryMask: false,
        }),
      ]);
    })();
    ready.catch(() => { ready = null; });
  }
  return ready;
}

const MAX_SIDE = 1600;

/** Decode a File into a canvas, respecting EXIF orientation, capped at MAX_SIDE. */
export async function fileToCanvas(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const s = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  return c;
}

/**
 * Analyse a photo: find the face, measure the head, cut out the person.
 * Returns { src, alpha, face, checks } or throws Error with a user-facing message.
 */
export async function analyse(srcCanvas) {
  await loadModels();
  const W = srcCanvas.width, H = srcCanvas.height;

  const fr = faceLm.detect(srcCanvas);
  if (!fr.faceLandmarks.length) throw new Error("We couldn't find a face. Use a clear, well-lit photo facing the camera.");
  if (fr.faceLandmarks.length > 1) throw new Error("We found more than one face. Use a photo with only you in it.");
  const lm = fr.faceLandmarks[0].map((p) => ({ x: p.x * W, y: p.y * H }));
  const bs = Object.fromEntries((fr.faceBlendshapes[0]?.categories || []).map((c) => [c.categoryName, c.score]));

  // Person mask (1 - background confidence), upscaled with smoothing.
  const sr = segmenter.segment(srcCanvas);
  const bgMask = sr.confidenceMasks[0];
  const mw = bgMask.width, mh = bgMask.height;
  const bgData = bgMask.getAsFloat32Array();
  const hairData = sr.confidenceMasks[1].getAsFloat32Array();
  const small = new ImageData(mw, mh);
  for (let i = 0; i < mw * mh; i++) {
    // Soft threshold to sharpen edges a little.
    const a = Math.min(1, Math.max(0, (1 - bgData[i] - 0.25) / 0.5));
    small.data[i * 4 + 3] = Math.round(a * 255);
  }
  sr.close?.();
  const sc = document.createElement("canvas"); sc.width = mw; sc.height = mh;
  sc.getContext("2d").putImageData(small, 0, 0);
  const alpha = document.createElement("canvas"); alpha.width = W; alpha.height = H;
  const actx = alpha.getContext("2d");
  actx.imageSmoothingEnabled = true; actx.imageSmoothingQuality = "high";
  actx.filter = `blur(${Math.max(1, Math.round(W / 800))}px)`;
  actx.drawImage(sc, 0, 0, W, H);

  // Key points. 152 = chin, 10 = top of forehead, 234/454 = face sides, 33/263 = eye corners.
  const chin = lm[152], forehead = lm[10];
  const left = lm[234], right = lm[454];
  const eyeL = lm[33], eyeR = lm[263];
  const cx = (left.x + right.x) / 2;
  const faceW = Math.abs(right.x - left.x);

  // Crown: highest hair/person pixel in a band around the face centre, using the mask.
  let crownY = null;
  const x0 = Math.floor(((cx - faceW * 0.3) / W) * mw), x1 = Math.ceil(((cx + faceW * 0.3) / W) * mw);
  const yStop = Math.floor((forehead.y / H) * mh);
  for (let y = 0; y < yStop && crownY === null; y++) {
    let hits = 0;
    for (let x = Math.max(0, x0); x < Math.min(mw, x1); x++) {
      const i = y * mw + x;
      if (1 - bgData[i] > 0.5 || hairData[i] > 0.5) hits++;
    }
    if (hits > (x1 - x0) * 0.25) crownY = (y / mh) * H;
  }
  // Fallback: typical crown is ~0.35 face heights above the forehead landmark.
  const fallback = forehead.y - (chin.y - forehead.y) * 0.35;
  if (crownY === null || forehead.y - crownY > (chin.y - forehead.y) * 0.9) crownY = fallback;

  const roll = (Math.atan2(eyeR.y - eyeL.y, eyeR.x - eyeL.x) * 180) / Math.PI;
  const nose = lm[1];
  const yaw = ((nose.x - cx) / faceW) * 100; // % off-centre
  const blink = Math.max(bs.eyeBlinkLeft || 0, bs.eyeBlinkRight || 0);
  const smile = Math.max(bs.mouthSmileLeft || 0, bs.mouthSmileRight || 0);
  const jaw = bs.jawOpen || 0;

  // Lighting: compare average brightness of left and right cheek areas.
  const lum = (x, y, r) => {
    const d = srcCanvas.getContext("2d").getImageData(Math.max(0, x - r), Math.max(0, y - r), r * 2, r * 2).data;
    let s = 0; for (let i = 0; i < d.length; i += 4) s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    return s / (d.length / 4);
  };
  const r = Math.max(4, Math.round(faceW * 0.08));
  const lumL = lum(Math.round(lm[50].x), Math.round(lm[50].y), r);
  const lumR = lum(Math.round(lm[280].x), Math.round(lm[280].y), r);
  const shadow = Math.abs(lumL - lumR) / Math.max(1, Math.max(lumL, lumR));
  const bright = (lumL + lumR) / 2;

  const headPx = chin.y - crownY;
  return {
    src: srcCanvas, alpha,
    face: { cx, chinY: chin.y, crownY, headPx, eyeY: (eyeL.y + eyeR.y) / 2, roll },
    metrics: { roll, yaw, blink, smile, jaw, shadow, bright, headPx },
  };
}

/** Quality checks for a given spec. Each: { ok, label, tip }. */
export function checks(a, spec) {
  const m = a.metrics;
  const out = [];
  const add = (ok, label, tip, warnOnly = false) => out.push({ ok, label, tip, warnOnly });
  add(Math.abs(m.roll) < 4, "Head is straight", "Tilt your head less. Keep both eyes level.");
  add(Math.abs(m.yaw) < 7, "Facing the camera", "Look straight at the camera, not to the side.");
  add(m.blink < 0.45, "Eyes open", "Keep both eyes fully open.");
  if (!spec.smileOk) add(m.smile < 0.45 && m.jaw < 0.25, "Neutral expression", "This document needs a neutral face with your mouth closed.");
  else add(m.jaw < 0.35, "Mouth closed", "Close your mouth. A small natural smile is fine.");
  add(m.shadow < 0.22, "Even lighting", "One side of your face is darker. Face a window or light source.", true);
  add(m.bright > 70 && m.bright < 235, "Good exposure", "The photo is too dark or too bright.", true);
  const needPx = spec.px[1] * spec.headFrac * 0.8;
  add(m.headPx >= needPx, "Sharp enough", "Your face is small in this photo. Move closer or use the back camera.", true);
  return out;
}

/**
 * Render the final photo at the spec's pixel size.
 * adj: { zoom (1 = auto), dx, dy (fractions of photo width/height), bright (−1..1) }
 */
export function render(a, spec, adj = {}, outW = spec.px[0], outH = spec.px[1]) {
  const { zoom = 1, dx = 0, dy = 0, bright = 0 } = adj;
  const f = a.face;
  const photoH = f.headPx / spec.headFrac / zoom; // in source pixels
  const photoW = photoH * (spec.mm[0] / spec.mm[1]);
  const left = f.cx - photoW / 2 - dx * photoW;
  const top = f.crownY - spec.topFrac * photoH - dy * photoH;

  const out = document.createElement("canvas"); out.width = outW; out.height = outH;
  const ctx = out.getContext("2d");
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = spec.bg; ctx.fillRect(0, 0, outW, outH);

  // Person layer = source masked by alpha, straightened by the head roll.
  const layer = document.createElement("canvas"); layer.width = outW; layer.height = outH;
  const lc = layer.getContext("2d");
  lc.imageSmoothingEnabled = true; lc.imageSmoothingQuality = "high";
  const s = outW / photoW;
  const place = (img) => {
    lc.save();
    lc.translate((f.cx - left) * s, (f.eyeY - top) * s);
    lc.rotate((-f.roll * Math.PI) / 180);
    lc.translate(-(f.cx - left) * s, -(f.eyeY - top) * s);
    lc.drawImage(img, -left * s, -top * s, a.src.width * s, a.src.height * s);
    lc.restore();
  };
  place(a.alpha);
  lc.globalCompositeOperation = "source-in";
  if (bright) lc.filter = `brightness(${1 + bright * 0.35})`;
  place(a.src);
  ctx.drawImage(layer, 0, 0);
  return out;
}

export function watermark(canvas) {
  const c = document.createElement("canvas"); c.width = canvas.width; c.height = canvas.height;
  const ctx = c.getContext("2d");
  ctx.drawImage(canvas, 0, 0);
  ctx.save();
  ctx.translate(c.width / 2, c.height / 2); ctx.rotate(-Math.PI / 6);
  ctx.font = `700 ${Math.round(c.width / 9)}px system-ui, sans-serif`;
  ctx.textAlign = "center"; ctx.fillStyle = "rgba(0,0,0,0.22)";
  for (let y = -c.height; y <= c.height; y += c.width / 4.5) ctx.fillText("PREVIEW · PREVIEW", 0, y);
  ctx.restore();
  return c;
}

/** 4×6 inch (or A6/A4) print sheet at 300 dpi with as many copies as fit, plus cut guides. */
export function printSheet(photo, spec, paper = "4x6") {
  const DPI = 300, mm2px = (mm) => Math.round((mm / 25.4) * DPI);
  const papers = { "4x6": [6 * DPI, 4 * DPI], a4: [mm2px(297), mm2px(210)] };
  const [PW, PH] = papers[paper];
  const pw = mm2px(spec.mm[0]), ph = mm2px(spec.mm[1]), gap = mm2px(3);
  const cols = Math.floor((PW - gap) / (pw + gap)), rows = Math.floor((PH - gap) / (ph + gap));
  const c = document.createElement("canvas"); c.width = PW; c.height = PH;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, PW, PH);
  const ox = (PW - cols * pw - (cols - 1) * gap) / 2, oy = (PH - rows * ph - (rows - 1) * gap) / 2;
  ctx.imageSmoothingQuality = "high";
  ctx.strokeStyle = "#bbb"; ctx.lineWidth = 1;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const x = ox + k * (pw + gap), y = oy + r * (ph + gap);
    ctx.drawImage(photo, x, y, pw, ph);
    ctx.strokeRect(x - 0.5, y - 0.5, pw + 1, ph + 1);
  }
  ctx.fillStyle = "#999"; ctx.font = `${mm2px(2.2)}px sans-serif`;
  ctx.fillText(`${spec.country} ${spec.doc} · ${spec.mm[0]}×${spec.mm[1]} mm · print at 100% / actual size`, mm2px(3), PH - mm2px(1.5));
  return { canvas: c, count: rows * cols };
}

/** Export a canvas as JPEG, lowering quality until under maxKB if needed. */
export async function toJpeg(canvas, maxKB) {
  let q = 0.95, blob;
  do {
    blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", q));
    q -= 0.07;
  } while (maxKB && blob.size > maxKB * 1024 && q > 0.3);
  return blob;
}
