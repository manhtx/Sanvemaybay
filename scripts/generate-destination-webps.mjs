import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const DESTINATIONS = [
  { code: "HAN", name: "HÀ NỘI", sub: "VIỆT NAM", motif: "pagoda", sky: ["#0c4a6e", "#0284c7", "#bae6fd"], accent: "#fde047", land: ["#0f172a", "#1e3a8a"] },
  { code: "SGN", name: "TP. HỒ CHÍ MINH", sub: "VIỆT NAM", motif: "skyline", sky: ["#1e1b4b", "#1d4ed8", "#93c5fd"], accent: "#fbbf24", land: ["#0f172a", "#1e293b"] },
  { code: "DAD", name: "ĐÀ NẴNG", sub: "VIỆT NAM", motif: "bridge", sky: ["#075985", "#0ea5e9", "#e0f2fe"], accent: "#fde047", land: ["#0c4a6e", "#0369a1"] },
  { code: "PQC", name: "PHÚ QUỐC", sub: "VIỆT NAM", motif: "island", sky: ["#115e59", "#14b8a6", "#ccfbf1"], accent: "#fef08a", land: ["#042f2e", "#0f766e"] },
  { code: "CXR", name: "NHA TRANG", sub: "VIỆT NAM", motif: "bay", sky: ["#164e63", "#06b6d4", "#cffafe"], accent: "#fde047", land: ["#083344", "#155e75"] },
  { code: "HUI", name: "HUẾ", sub: "VIỆT NAM", motif: "pagoda", sky: ["#312e81", "#4f46e5", "#c7d2fe"], accent: "#fcd34d", land: ["#1e1b4b", "#312e81"] },
  { code: "DLI", name: "ĐÀ LẠT", sub: "VIỆT NAM", motif: "mountains", sky: ["#064e3b", "#10b981", "#d1fae5"], accent: "#fef3c7", land: ["#022c22", "#065f46"] },
  { code: "HPH", name: "HẢI PHÒNG", sub: "VIỆT NAM", motif: "bay", sky: ["#1e3a8a", "#3b82f6", "#dbeafe"], accent: "#fde68a", land: ["#172554", "#1e40af"] },
  { code: "BKK", name: "BANGKOK", sub: "THÁI LAN", motif: "temple", sky: ["#7c2d12", "#ea580c", "#fed7aa"], accent: "#fef08a", land: ["#431407", "#7c2d12"] },
  { code: "DMK", name: "DON MUEANG", sub: "THÁI LAN", motif: "temple", sky: ["#9a3412", "#f97316", "#ffedd5"], accent: "#fde047", land: ["#431407", "#9a3412"] },
  { code: "HKT", name: "PHUKET", sub: "THÁI LAN", motif: "island", sky: ["#134e4a", "#0d9488", "#99f6e4"], accent: "#fde047", land: ["#042f2e", "#115e59"] },
  { code: "SIN", name: "SINGAPORE", sub: "SINGAPORE", motif: "marina", sky: ["#0f172a", "#0369a1", "#7dd3fc"], accent: "#38bdf8", land: ["#020617", "#0f172a"] },
  { code: "KUL", name: "KUALA LUMPUR", sub: "MALAYSIA", motif: "twintowers", sky: ["#172554", "#0284c7", "#bae6fd"], accent: "#7dd3fc", land: ["#0f172a", "#1e3a8a"] },
  { code: "DPS", name: "BALI", sub: "INDONESIA", motif: "island", sky: ["#065f46", "#059669", "#a7f3d0"], accent: "#fde047", land: ["#022c22", "#064e3b"] },
  { code: "MNL", name: "MANILA", sub: "PHILIPPINES", motif: "bay", sky: ["#1e40af", "#0284c7", "#bae6fd"], accent: "#fde047", land: ["#172554", "#1e3a8a"] },
  { code: "ICN", name: "SEOUL", sub: "HÀN QUỐC", motif: "tower", sky: ["#1e293b", "#2563eb", "#bfdbfe"], accent: "#f8fafc", land: ["#0f172a", "#1e293b"] },
  { code: "PUS", name: "BUSAN", sub: "HÀN QUỐC", motif: "bridge", sky: ["#0c4a6e", "#0284c7", "#bae6fd"], accent: "#fef08a", land: ["#082f49", "#0c4a6e"] },
  { code: "TPE", name: "ĐÀI BẮC", sub: "ĐÀI LOAN", motif: "spire101", sky: ["#134e4a", "#0284c7", "#bae6fd"], accent: "#a7f3d0", land: ["#042f2e", "#0f172a"] },
  { code: "HKG", name: "HỒNG KÔNG", sub: "HỒNG KÔNG", motif: "skyline", sky: ["#1e1b4b", "#1d4ed8", "#93c5fd"], accent: "#38bdf8", land: ["#090d16", "#1e1b4b"] },
  { code: "NRT", name: "TOKYO NARITA", sub: "NHẬT BẢN", motif: "fuji", sky: ["#0f172a", "#0369a1", "#e0f2fe"], accent: "#fecdd3", land: ["#0f172a", "#1e293b"] },
  { code: "HND", name: "TOKYO HANEDA", sub: "NHẬT BẢN", motif: "fuji", sky: ["#1e293b", "#0284c7", "#bae6fd"], accent: "#fde68a", land: ["#0f172a", "#334155"] },
  { code: "KIX", name: "OSAKA", sub: "NHẬT BẢN", motif: "pagoda", sky: ["#312e81", "#0284c7", "#bae6fd"], accent: "#fde047", land: ["#1e1b4b", "#1e293b"] },
  { code: "SYD", name: "SYDNEY", sub: "ÚC", motif: "sails", sky: ["#075985", "#0284c7", "#e0f2fe"], accent: "#f8fafc", land: ["#082f49", "#0c4a6e"] },
  { code: "MEL", name: "MELBOURNE", sub: "ÚC", motif: "skyline", sky: ["#1e293b", "#0369a1", "#bae6fd"], accent: "#fde68a", land: ["#0f172a", "#1e293b"] },
  { code: "DXB", name: "DUBAI", sub: "UAE", motif: "burj", sky: ["#78350f", "#d97706", "#fef3c7"], accent: "#fef08a", land: ["#451a03", "#78350f"] },
];

function motifSvg(motif, landColor, accent) {
  switch (motif) {
    case "fuji":
      return `
        <polygon points="100,370 320,175 540,370" fill="${landColor}" />
        <polygon points="262,226 320,175 378,226 352,238 320,224 288,238" fill="#ffffff" opacity="0.92" />
        <rect x="450" y="295" width="10" height="75" fill="${accent}" opacity="0.85" />
        <rect x="498" y="295" width="10" height="75" fill="${accent}" opacity="0.85" />
        <rect x="436" y="286" width="86" height="10" rx="3" fill="${accent}" />
        <rect x="444" y="308" width="70" height="7" rx="2" fill="${accent}" />
      `;
    case "twintowers":
      return `
        <rect x="242" y="175" width="44" height="195" fill="${landColor}" />
        <rect x="354" y="175" width="44" height="195" fill="${landColor}" />
        <polygon points="242,175 264,120 286,175" fill="${landColor}" />
        <polygon points="354,175 376,120 398,175" fill="${landColor}" />
        <rect x="286" y="248" width="68" height="10" fill="${landColor}" />
        <rect x="170" y="250" width="52" height="120" fill="${landColor}" opacity="0.82" />
        <rect x="420" y="235" width="60" height="135" fill="${landColor}" opacity="0.82" />
      `;
    case "marina":
      return `
        <rect x="205" y="205" width="38" height="165" fill="${landColor}" />
        <rect x="301" y="205" width="38" height="165" fill="${landColor}" />
        <rect x="397" y="205" width="38" height="165" fill="${landColor}" />
        <path d="M180,205 Q320,182 465,205 L448,222 L195,222 Z" fill="${landColor}" />
        <circle cx="130" cy="300" r="46" stroke="${accent}" stroke-width="5" fill="none" opacity="0.7" />
      `;
    case "temple":
      return `
        <polygon points="320,130 352,240 288,240" fill="${landColor}" />
        <polygon points="320,195 385,370 255,370" fill="${landColor}" />
        <polygon points="215,215 250,370 180,370" fill="${landColor}" opacity="0.88" />
        <polygon points="425,215 460,370 390,370" fill="${landColor}" opacity="0.88" />
      `;
    case "pagoda":
      return `
        <rect x="282" y="295" width="76" height="75" fill="${landColor}" />
        <polygon points="256,295 320,262 384,295" fill="${landColor}" />
        <rect x="290" y="242" width="60" height="32" fill="${landColor}" />
        <polygon points="266,242 320,212 374,242" fill="${landColor}" />
        <polygon points="282,202 320,166 358,202" fill="${landColor}" />
      `;
    case "bridge":
      return `
        <path d="M40,340 Q180,235 320,340 T600,340" stroke="${accent}" stroke-width="10" fill="none" />
        <rect x="30" y="338" width="580" height="12" fill="${landColor}" />
        <rect x="174" y="250" width="14" height="120" fill="${landColor}" />
        <rect x="454" y="250" width="14" height="120" fill="${landColor}" />
      `;
    case "sails":
      return `
        <path d="M180,365 Q215,245 290,265 L265,365 Z" fill="#ffffff" opacity="0.92" />
        <path d="M250,365 Q295,225 375,250 L345,365 Z" fill="#ffffff" opacity="0.96" />
        <path d="M335,365 Q375,260 440,285 L415,365 Z" fill="#e2e8f0" opacity="0.9" />
        <rect x="150" y="358" width="330" height="16" fill="${landColor}" />
      `;
    case "spire101":
      return `
        <rect x="296" y="130" width="8" height="45" fill="${landColor}" />
        <polygon points="284,175 316,175 322,215 278,215" fill="${landColor}" />
        <polygon points="280,215 320,215 326,255 274,255" fill="${landColor}" />
        <polygon points="276,255 324,255 330,295 270,295" fill="${landColor}" />
        <rect x="274" y="295" width="52" height="75" fill="${landColor}" />
        <rect x="195" y="265" width="52" height="105" fill="${landColor}" opacity="0.8" />
        <rect x="355" y="245" width="58" height="125" fill="${landColor}" opacity="0.8" />
      `;
    case "burj":
      return `
        <polygon points="318,98 323,98 338,370 302,370" fill="${landColor}" />
        <rect x="292" y="235" width="56" height="135" fill="${landColor}" opacity="0.9" />
        <rect x="210" y="265" width="46" height="105" fill="${landColor}" opacity="0.78" />
        <rect x="385" y="250" width="52" height="120" fill="${landColor}" opacity="0.78" />
      `;
    case "tower":
      return `
        <path d="M60,370 Q210,265 320,280 Q440,295 590,370 Z" fill="${landColor}" opacity="0.85" />
        <rect x="314" y="155" width="12" height="135" fill="${landColor}" />
        <rect x="298" y="185" width="44" height="18" rx="6" fill="${landColor}" />
        <rect x="318" y="118" width="4" height="40" fill="${landColor}" />
      `;
    case "island":
    case "bay":
      return `
        <path d="M40,360 Q145,250 255,360 Z" fill="${landColor}" opacity="0.9" />
        <path d="M295,360 Q415,220 545,360 Z" fill="${landColor}" />
        <path d="M195,365 Q275,285 360,365 Z" fill="${landColor}" opacity="0.75" />
      `;
    case "mountains":
      return `
        <polygon points="0,370 165,210 340,370" fill="${landColor}" opacity="0.8" />
        <polygon points="180,370 375,185 560,370" fill="${landColor}" />
        <polygon points="370,370 520,235 640,370" fill="${landColor}" opacity="0.88" />
      `;
    default:
      return `
        <rect x="120" y="245" width="54" height="125" fill="${landColor}" opacity="0.82" />
        <rect x="190" y="195" width="62" height="175" fill="${landColor}" />
        <rect x="270" y="155" width="68" height="215" fill="${landColor}" />
        <rect x="354" y="210" width="58" height="160" fill="${landColor}" opacity="0.9" />
        <rect x="428" y="240" width="64" height="130" fill="${landColor}" opacity="0.8" />
      `;
  }
}

function buildHtml(dest) {
  const [skyTop, skyMid, skyBot] = dest.sky;
  const [landDark, landLight] = dest.land;
  return `<!doctype html>
<html>
<head><meta charset="utf-8"><style>html,body{margin:0;padding:0;width:640px;height:480px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;}</style></head>
<body>
<svg width="640" height="480" viewBox="0 0 640 480" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${skyTop}" />
      <stop offset="58%" stop-color="${skyMid}" />
      <stop offset="100%" stop-color="${skyBot}" />
    </linearGradient>
    <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${landLight}" />
      <stop offset="100%" stop-color="${landDark}" />
    </linearGradient>
  </defs>
  <rect width="640" height="480" fill="url(#sky)" />
  <circle cx="488" cy="138" r="56" fill="${dest.accent}" opacity="0.88" />
  <circle cx="488" cy="138" r="82" fill="${dest.accent}" opacity="0.18" />
  <path d="M0,335 Q160,305 320,332 T640,325 L640,380 L0,380 Z" fill="${landLight}" opacity="0.55" />
  ${motifSvg(dest.motif, landDark, dest.accent)}
  <rect x="0" y="365" width="640" height="115" fill="url(#water)" />
  <line x1="60" y1="392" x2="580" y2="392" stroke="#ffffff" stroke-opacity="0.16" stroke-width="2" />
  <line x1="120" y1="414" x2="520" y2="414" stroke="#ffffff" stroke-opacity="0.10" stroke-width="2" />
  <text x="36" y="438" fill="#ffffff" fill-opacity="0.92" font-size="28" font-weight="800" letter-spacing="2">${dest.code}</text>
  <text x="36" y="460" fill="#ffffff" fill-opacity="0.72" font-size="13" font-weight="600" letter-spacing="1.5">${dest.name} · ${dest.sub}</text>
</svg>
</body>
</html>`;
}

async function main() {
  const outDir = resolve("public/destinations");
  mkdirSync(outDir, { recursive: true });
  const tempDir = mkdtempSync(join(tmpdir(), "farely-webps-"));

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 640, height: 480 }, deviceScaleFactor: 1 });
    for (const dest of DESTINATIONS) {
      await page.setContent(buildHtml(dest), { waitUntil: "load" });
      const pngPath = join(tempDir, `${dest.code}.png`);
      const webpPath = join(outDir, `${dest.code}.webp`);
      await page.screenshot({ path: pngPath, type: "png" });
      execFileSync("cwebp", ["-quiet", "-q", "80", pngPath, "-o", webpPath]);
      const sizeKb = (statSync(webpPath).size / 1024).toFixed(1);
      if (statSync(webpPath).size > 60 * 1024) {
        throw new Error(`${dest.code}.webp exceeded 60KB budget: ${sizeKb}KB`);
      }
      console.log(`Generated ${dest.code}.webp (${sizeKb} KB)`);
    }
  } finally {
    await browser.close();
    rmSync(tempDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
