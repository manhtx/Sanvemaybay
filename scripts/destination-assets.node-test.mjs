import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const EXPECTED_CODES = [
  "HAN", "SGN", "DAD", "PQC", "CXR", "HUI", "DLI", "HPH",
  "BKK", "DMK", "HKT", "SIN", "KUL", "DPS", "MNL",
  "ICN", "PUS", "TPE", "HKG", "NRT", "HND", "KIX",
  "SYD", "MEL", "DXB",
];

test("Phase 3.4: 25 self-hosted destination WebP images exist in public/destinations/, valid RIFF/WEBP, each <= 60KB", () => {
  const dir = resolve("public/destinations");
  assert.equal(existsSync(dir), true, "public/destinations directory must exist");

  const files = readdirSync(dir).filter((f) => f.endsWith(".webp"));
  assert.ok(files.length >= 25, `Expected at least 25 destination WebP files, found ${files.length}`);

  for (const code of EXPECTED_CODES) {
    const filePath = join(dir, `${code}.webp`);
    assert.equal(existsSync(filePath), true, `Missing destination image: ${code}.webp`);
    const stat = statSync(filePath);
    assert.ok(stat.size > 500, `${code}.webp is unexpectedly tiny (${stat.size} bytes)`);
    assert.ok(
      stat.size <= 60 * 1024,
      `${code}.webp exceeds 60KB budget: ${stat.size} bytes`,
    );

    const buf = readFileSync(filePath);
    assert.equal(buf.subarray(0, 4).toString("ascii"), "RIFF", `${code}.webp missing RIFF header`);
    assert.equal(buf.subarray(8, 12).toString("ascii"), "WEBP", `${code}.webp missing WEBP signature`);
  }
});

test("Phase 3.1–3.3 & 3.8: unified DealCard removes fake stars, Unsplash beach fallback, font-mono, MUI/Emotion, and unused components/ui", () => {
  const pkg = JSON.parse(readFileSync(resolve("package.json"), "utf8"));
  const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
  for (const forbidden of ["@mui/material", "@mui/icons-material", "@emotion/react", "@emotion/styled"]) {
    assert.equal(forbidden in deps, false, `${forbidden} must be removed from package.json`);
  }
  assert.equal(existsSync(resolve("src/app/components/ui")), false, "Unused src/app/components/ui directory must be removed");

  const dealCard = readFileSync(resolve("src/app/components/DealCard.tsx"), "utf8");
  assert.doesNotMatch(dealCard, /unsplash\.com/i, "DealCard must not fallback to Unsplash URLs");
  assert.doesNotMatch(dealCard, /Khách yêu thích/, "DealCard must not render fake 'Khách yêu thích' badge");
  assert.doesNotMatch(dealCard, /dealRating/, "DealCard must not compute synthetic star ratings");
  assert.doesNotMatch(dealCard, /font-mono/, "DealCard must not use monospace font");

  for (const pagePath of [
    "src/app/pages/HomePage.tsx",
    "src/app/pages/DealsPage.tsx",
    "src/app/pages/SavedDealsPage.tsx",
    "src/app/pages/SearchPage.tsx",
  ]) {
    const content = readFileSync(resolve(pagePath), "utf8");
    assert.match(content, /DealCard/, `${pagePath} must use the unified DealCard component`);
    assert.doesNotMatch(content, /font-mono/, `${pagePath} must not use font-mono`);
  }
});
