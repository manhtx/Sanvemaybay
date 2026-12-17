import test from "node:test";
import assert from "node:assert/strict";
import { INDEXABLE_ROUTES, sitemapXml } from "./generate-seo-assets.mjs";

const EXPECTED_ROUTES = [
  "/",
  "/deals",
  "/tet-2027",
  "/explore",
  "/calendar",
  "/search",
  "/advisor",
  "/privacy",
  "/terms",
];

test("INDEXABLE_ROUTES includes active discovery routes /calendar and /tet-2027 and excludes redirect-only routes", () => {
  assert.equal(INDEXABLE_ROUTES.length, 9);
  assert.deepEqual([...INDEXABLE_ROUTES], EXPECTED_ROUTES);
  assert.ok(INDEXABLE_ROUTES.includes("/calendar"));
  assert.ok(INDEXABLE_ROUTES.includes("/tet-2027"));
  assert.ok(!INDEXABLE_ROUTES.includes("/historical-deals"));
  assert.ok(!INDEXABLE_ROUTES.includes("/alerts"));
});

test("sitemapXml includes /calendar and /tet-2027 and excludes redirect-only /historical-deals and /alerts", () => {
  const origin = "https://flycheap.example";
  const xml = sitemapXml(origin);

  assert.match(xml, /<loc>https:\/\/flycheap\.example\/calendar<\/loc>/);
  assert.match(xml, /<loc>https:\/\/flycheap\.example\/tet-2027<\/loc>/);
  assert.doesNotMatch(xml, /<loc>https:\/\/flycheap\.example\/historical-deals<\/loc>/);
  assert.doesNotMatch(xml, /<loc>https:\/\/flycheap\.example\/alerts<\/loc>/);

  for (const route of EXPECTED_ROUTES) {
    const loc = route === "/" ? `${origin}/` : `${origin}${route}`;
    assert.ok(xml.includes(`<loc>${loc}</loc>`), `Expected sitemapXml to include ${loc}`);
  }
});
