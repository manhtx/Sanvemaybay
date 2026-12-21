import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";

const photos = [...readFileSync("src/app/data/photos.ts", "utf8").matchAll(/^ {2}([A-Z]{3}): \{ file: "([a-z]{3})", author: "([^"]+)", source: "([^"]+)", license: "([^"]+)"/gm)];

test("every destination photo is hosted here, light, credited and openly licensed", () => {
  assert.ok(photos.length >= 25, `only ${photos.length} photos`);
  for (const [, code, file, author, source, license] of photos) {
    for (const [width, limit] of [[600, 60], [1200, 200]]) {
      const path = `public/photos/${file}-${width}.webp`;
      assert.ok(existsSync(path), `${path} is missing`);
      assert.ok(statSync(path).size <= limit * 1024, `${path} is over ${limit} KB`);
      assert.equal(readFileSync(path).subarray(8, 12).toString("ascii"), "WEBP", path);
    }
    assert.ok(author.trim(), `${code} has no author`);
    assert.match(source, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/, code);
    assert.match(license, /^(CC0|Public domain|CC BY(-SA)? \d\.\d)/i, code);
  }
  assert.equal(readdirSync("public/photos").length, photos.length * 2, "unused photo files");
});

test("pages never invent ratings or load third-party images", () => {
  for (const dir of ["src/app/pages", "src/app/components"]) {
    for (const file of readdirSync(dir).filter((name) => name.endsWith(".tsx") && !name.includes(".test."))) {
      const source = readFileSync(`${dir}/${file}`, "utf8");
      assert.doesNotMatch(source, /unsplash\.com|Khách yêu thích|dealRating/i, file);
      assert.doesNotMatch(source, /src="https?:/, file);
    }
  }
});
