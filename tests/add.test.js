import assert from "node:assert/strict";
import test from "node:test";

import { add } from "../src/add.js";

test("两个正数相加", () => {
  assert.equal(add(2, 3), 5);
});

test("包含负数的加法", () => {
  assert.equal(add(-4, 1), -3);
});
