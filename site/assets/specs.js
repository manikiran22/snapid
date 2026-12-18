// Photo specifications per document.
// headFrac: chin-to-crown height as a fraction of photo height (target, centre of the allowed range).
// topFrac:  gap between the top of the head and the top edge, as a fraction of photo height.
// px:       digital export size in pixels [w, h]. mm: print size [w, h].
// Sources are listed per entry; re-check them before each major release.
export const SPECS = [
  {
    slug: "us-passport", country: "United States", flag: "🇺🇸", doc: "Passport photo",
    mm: [51, 51], px: [600, 600], headFrac: 0.60, topFrac: 0.11, bg: "#ffffff",
    rules: ["2 × 2 inches (51 × 51 mm)", "Head 1 to 1⅜ in (25–35 mm) from chin to top of hair",
      "Plain white or off-white background", "Neutral expression or natural smile, both eyes open",
      "No glasses (not allowed since 2016)", "Taken in the last 6 months"],
    smileOk: true, source: "travel.state.gov",
  },
  {
    slug: "us-visa", country: "United States", flag: "🇺🇸", doc: "Visa photo (DS-160)",
    mm: [51, 51], px: [600, 600], headFrac: 0.60, topFrac: 0.11, bg: "#ffffff",
    rules: ["Square, at least 600 × 600 px for upload", "Head 50–69% of the image height",
      "Plain white or off-white background", "No glasses", "JPEG, under 240 KB"],
    smileOk: true, maxKB: 240, source: "travel.state.gov",
  },
  {
    slug: "india-passport", country: "India", flag: "🇮🇳", doc: "Passport photo (ICAO, 2025 rules)",
    mm: [35, 45], px: [630, 810], headFrac: 0.80, topFrac: 0.06, bg: "#ffffff",
    rules: ["630 × 810 pixels for upload, 35 × 45 mm for print", "Close-up of head and top of shoulders; face fills 80–85% of the photo",
      "Plain white background", "Neutral expression, mouth closed, eyes open", "No glasses glare, no shadows, no red-eye"],
    smileOk: false, source: "Indian missions' ICAO photo guidelines (2025)",
  },
  {
    slug: "india-visa", country: "India", flag: "🇮🇳", doc: "e-Visa photo",
    mm: [51, 51], px: [600, 600], headFrac: 0.62, topFrac: 0.10, bg: "#ffffff",
    rules: ["Square JPEG, at least 350 × 350 px", "Plain white background", "Full face, front view, eyes open",
      "File between 10 KB and 1 MB"], smileOk: false, maxKB: 1000, source: "indianvisaonline.gov.in",
  },
  {
    slug: "oci-card", country: "India", flag: "🇮🇳", doc: "OCI card photo",
    mm: [51, 51], px: [600, 600], headFrac: 0.62, topFrac: 0.10, bg: "#ffffff",
    rules: ["Square, 200–1500 px", "Plain white or light background", "Face 50–60% of the photo", "JPEG, 10–200 KB"],
    smileOk: false, maxKB: 200, source: "ociservices.gov.in",
  },
  {
    slug: "uk-passport", country: "United Kingdom", flag: "🇬🇧", doc: "Passport photo",
    mm: [35, 45], px: [600, 750], headFrac: 0.70, topFrac: 0.09, bg: "#ececec",
    rules: ["35 × 45 mm print, at least 600 × 750 px digital", "Head 29–34 mm from chin to crown",
      "Plain light grey or cream background", "Neutral expression, mouth closed", "No glasses"],
    smileOk: false, source: "gov.uk/photos-for-passports",
  },
  {
    slug: "canada-passport", country: "Canada", flag: "🇨🇦", doc: "Passport photo",
    mm: [50, 70], px: [590, 826], headFrac: 0.48, topFrac: 0.17, bg: "#ffffff",
    rules: ["50 × 70 mm", "Head 31–36 mm from chin to crown", "Plain white or light background",
      "Neutral expression, mouth closed", "Photographer's details needed on the back for paper applications"],
    smileOk: false, source: "canada.ca",
  },
  {
    slug: "australia-passport", country: "Australia", flag: "🇦🇺", doc: "Passport photo",
    mm: [35, 45], px: [413, 531], headFrac: 0.76, topFrac: 0.07, bg: "#ffffff",
    rules: ["35 × 45 mm", "Head 32–36 mm from chin to crown", "Plain white or light grey background",
      "Neutral expression, mouth closed"], smileOk: false, source: "passports.gov.au",
  },
  {
    slug: "schengen-visa", country: "Schengen / EU", flag: "🇪🇺", doc: "Visa photo",
    mm: [35, 45], px: [413, 531], headFrac: 0.75, topFrac: 0.07, bg: "#f2f2f2",
    rules: ["35 × 45 mm", "Face 70–80% of the photo height", "Plain light background (white or light grey)",
      "Neutral expression, mouth closed"], smileOk: false, source: "ICAO 9303 / EU visa code",
  },
  {
    slug: "germany-passport", country: "Germany", flag: "🇩🇪", doc: "Passport / ID photo",
    mm: [35, 45], px: [413, 531], headFrac: 0.75, topFrac: 0.07, bg: "#e9e9e9",
    rules: ["35 × 45 mm", "Face 32–36 mm from chin to crown", "Plain light grey background",
      "Neutral expression, mouth closed"], smileOk: false, source: "bundesdruckerei.de",
  },
  {
    slug: "china-visa", country: "China", flag: "🇨🇳", doc: "Visa photo",
    mm: [33, 48], px: [354, 472], headFrac: 0.63, topFrac: 0.07, bg: "#ffffff",
    rules: ["33 × 48 mm, 354 × 472 px digital", "Head 28–33 mm from chin to crown", "Plain white background",
      "Neutral expression, ears visible if possible"], smileOk: false, source: "visaforchina.cn",
  },
  {
    slug: "japan-visa", country: "Japan", flag: "🇯🇵", doc: "Visa / passport photo",
    mm: [35, 45], px: [413, 531], headFrac: 0.75, topFrac: 0.07, bg: "#ffffff",
    rules: ["35 × 45 mm", "Face 70–80% of photo height", "Plain white or light background",
      "Neutral expression"], smileOk: false, source: "mofa.go.jp",
  },
  {
    slug: "generic-35x45", country: "Any country", flag: "🌍", doc: "Standard 35 × 45 mm photo",
    mm: [35, 45], px: [413, 531], headFrac: 0.75, topFrac: 0.07, bg: "#ffffff",
    rules: ["35 × 45 mm, the most common ID size worldwide", "Head 70–80% of the photo height",
      "Plain white background"], smileOk: false, source: "ICAO 9303",
  },
];

export const bySlug = (s) => SPECS.find((x) => x.slug === s);
