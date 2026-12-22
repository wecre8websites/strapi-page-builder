import assert from "node:assert/strict";
import test from "node:test";
import { addSizes, withoutSizes } from "../.test-build/mediaSizes.mjs";

const hero = { url: "https://cdn.example.com/hero.webp", width: 4000, formats: { large: { url: "https://cdn.example.com/large.webp", width: 1000 }, small: { url: "https://cdn.example.com/small.webp", width: 500 } } };
const icon = { url: "/uploads/icon.svg", width: 24, formats: null };
const json = { root: {}, content: [{ type: "Grid", props: { items: [{ item: [{ type: "Hero", props: { image: { source: hero.url }, title: "/not a url", href: "/contact" } }] }], icon: icon.url } }] };

test("adds the versions of every image, however deep, smallest first and the original last", async () => {
  const asked = [];
  const [template, empty] = await addSizes([{ json }, { json: { content: [] } }], async (urls) => { asked.push(urls); return [hero, icon]; });
  assert.deepEqual(asked, [[hero.url, "/contact", icon.url]]);
  assert.deepEqual(template.json.sizes, { [hero.url]: [{ url: "https://cdn.example.com/small.webp", width: 500 }, { url: "https://cdn.example.com/large.webp", width: 1000 }, { url: hero.url, width: 4000 }], [icon.url]: [{ url: icon.url, width: 24 }] });
  assert.equal("sizes" in empty.json, false);
  assert.equal("sizes" in json, false, "the stored template is not modified");
});

test("sizes are removed before a template is written, and nothing else is", () => {
  assert.deepEqual(withoutSizes({ ...json, sizes: {} }), json);
  assert.equal(withoutSizes(json), json);
  assert.equal(withoutSizes(undefined), undefined);
});

test("looks up many addresses in groups", async () => {
  let calls = 0;
  await addSizes([{ json: { content: Array.from({ length: 1100 }, (_, i) => `/uploads/${i}.png`) } }], async (urls) => { calls++; assert.ok(urls.length <= 500); return []; });
  assert.equal(calls, 3);
});
