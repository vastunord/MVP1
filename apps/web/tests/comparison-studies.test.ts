import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import test from "node:test";
import sharp from "sharp";
import { homeComparisons } from "../src/lib/home-comparisons.ts";
import { comparisonExamples } from "../src/lib/tool-example.ts";

test("the owner collection contains fourteen distinct original/concept pairs in Studio and on the homepage", async () => {
  assert.equal(homeComparisons.length, 14);
  assert.equal(new Set(homeComparisons.flatMap(study => [study.before, study.after])).size, 28);
  for (const study of homeComparisons) {
    const images = await Promise.all([study.before, study.after].map(file =>
      sharp(fileURLToPath(new URL("../public" + file, import.meta.url))).metadata()));
    const [original, concept] = images.map(image => image.width / image.height);
    // Resampling to integer pixel dimensions can introduce a subpixel ratio difference.
    if (Math.abs(original / concept - 1) > .015) assert.equal(study.presentation, "paired", study.id);
    for (const english of [true, false]) {
      const examples = comparisonExamples("room-reimagination", english, "hero-" + study.id);
      const first = examples[0];
      assert.equal(first.before, study.before);
      assert.equal(first.after, study.after);
      assert.equal(first.title, study.title[english ? 1 : 0]);
      assert.equal(first.presentation, study.presentation);
      assert.equal(examples.filter(item => item.before === first.before).length, 1);
    }
  }
});
