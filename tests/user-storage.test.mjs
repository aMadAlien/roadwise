import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import {
  acknowledgeSyncChanges,
  clearSyncPending,
  getPendingSyncChanges,
  hasPendingSync,
  removeUserStorageItem,
  setSyncAccount,
  setUserStorageItem
} from "../user-storage.js";

const values = new Map();
const dispatched = [];
globalThis.localStorage = {
  get length() { return values.size; },
  key: (index) => [...values.keys()][index] ?? null,
  getItem: (key) => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, String(value)),
  removeItem: (key) => values.delete(key)
};
globalThis.CustomEvent = class {
  constructor(type, options) {
    this.type = type;
    this.detail = options.detail;
  }
};
globalThis.window = { dispatchEvent: (event) => dispatched.push(event) };

beforeEach(() => {
  values.clear();
  dispatched.length = 0;
});

test("records changed and deleted app data for retry after an offline session", () => {
  setSyncAccount("account-1");
  setUserStorageItem("roadwise-history", "[]");
  setUserStorageItem("roadwise-history", '[{"date":"2026-01-01"}]');
  localStorage.setItem("roadwise-errors", '["wrong"]');
  removeUserStorageItem("roadwise-errors");

  assert.deepEqual(getPendingSyncChanges(), [
    { key: "roadwise-history", value: '[{"date":"2026-01-01"}]', deleted: false },
    { key: "roadwise-errors", value: null, deleted: true }
  ]);
  assert.equal(hasPendingSync(), true);
  assert.equal(dispatched.length, 3);
});

test("acknowledges only the exact values that were uploaded", () => {
  setSyncAccount("account-1");
  setUserStorageItem("roadwise-answer-mode", "instant");
  const uploaded = getPendingSyncChanges();
  setUserStorageItem("roadwise-answer-mode", "check");
  acknowledgeSyncChanges(uploaded);
  clearSyncPending();

  assert.deepEqual(getPendingSyncChanges(), [
    { key: "roadwise-answer-mode", value: "check", deleted: false }
  ]);
  assert.equal(hasPendingSync(), true);
});
