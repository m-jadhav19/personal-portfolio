import assert from "node:assert/strict";
import test from "node:test";

import { loaderCountColor } from "./loaderCountColor.ts";

test("loader count color starts muted blue and ends cobalt", () => {
  assert.equal(loaderCountColor(0), "rgb(107 130 176)");
  assert.equal(loaderCountColor(100), "rgb(59 111 255)");
});

test("loader count color interpolates mid progress", () => {
  assert.equal(loaderCountColor(50), "rgb(83 121 216)");
});
