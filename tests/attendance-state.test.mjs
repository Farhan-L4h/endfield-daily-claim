import test from "node:test";
import assert from "node:assert/strict";
import { extractAttendance } from "../src/attendance-state.ts";

test("honors explicit hasToday true even when counts suggest another reward index", () => {
  const state = extractAttendance({ hasToday: true, signInCount: 2, records: [{ day: 11, rewardIndex: 3 }] });
  assert.equal(state.claimability, "claimed");
  assert.equal(state.hasToday, true);
});

test("only explicit hasToday false marks today's reward claimable", () => {
  const state = extractAttendance({ hasToday: false, signInCount: 7, records: [{ day: 8, rewardIndex: 1 }] });
  assert.equal(state.claimability, "claimable");
  assert.equal(state.hasToday, false);
});

test("does not infer today's state from a record day matching calendar day", () => {
  const state = extractAttendance({ records: [{ day: new Date().getDate(), rewardIndex: 5 }] });
  assert.equal(state.claimability, "unknown");
  assert.equal(state.hasToday, null);
});

test("does not coerce string booleans or count fields into a claim decision", () => {
  const state = extractAttendance({ hasToday: "false", todaySigned: false, totalSignInDays: "3" });
  assert.equal(state.claimability, "unknown");
  assert.equal(state.hasToday, null);
  assert.equal(state.signInCount, null);
});

test("handles missing or malformed attendance payloads as unknown", () => {
  for (const value of [undefined, null, [], "not an object", { records: [] }]) {
    assert.equal(extractAttendance(value).claimability, "unknown");
  }
});

test("accepts an explicit zero sign-in count", () => {
  const state = extractAttendance({ hasToday: false, signInCount: 0 });
  assert.equal(state.signInCount, 0);
});

