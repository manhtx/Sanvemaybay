import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { INDEXABLE_ROUTES } from "./generate-seo-assets.mjs";

test("the sitemap lists only real pages, never redirects", () => {
  const router = readFileSync("src/app/routes.tsx", "utf8");
  const redirects = [...router.matchAll(/moved\("([^"]+)"/g)].map((match) => `/${match[1]}`);
  assert.ok(redirects.length > 5);
  for (const route of INDEXABLE_ROUTES) {
    assert.ok(!redirects.includes(route), `${route} is a redirect`);
    const known = route === "/" || /^\/route\/[A-Z]{3}-[A-Z]{3}$/.test(route) || router.includes(`path: "${route.slice(1)}"`);
    assert.ok(known, `${route} has no page`);
  }
});
