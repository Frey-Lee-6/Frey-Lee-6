import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// Exercise the browser entry point without contacting the provider.
const elements = new Map();
globalThis.document = {
  createElement: () => ({}),
  querySelector(id) {
    if (!elements.has(id)) elements.set(id, {
      dataset: {}, classList: { toggle() {} }, replaceChildren() {},
      addEventListener(event, callback) { this[event] = callback; }
    });
    return elements.get(id);
  }
};
globalThis.window = { setInterval(fn) { this.refresh = fn; } };
globalThis.localStorage = { getItem() { return null; }, setItem() { throw Error("Full"); } };
let mode = "ok";
let release;
globalThis.fetch = async url => {
  if (url.endsWith("/currencies")) return {ok: true, json: () => ({EUR: "", CNY: ""})};
  if (mode === "fail") throw Error("Offline");
  if (mode === "slow" && url.includes("latest")) await new Promise(resolve => { release = resolve; });
  const base = new URL(url).searchParams.get("from");
  const rates = {CNY: 8};
  return { ok: true, json: () => url.includes("latest")
    ? { base, date: "2026-01-01", rates } : {rates: {"2026-01-01": rates}} };
};
const source = await readFile(new URL("../src/app.js", import.meta.url), "utf8");
const core = new URL("../src/fx-core.mjs", import.meta.url).href;
await import("data:text/javascript;base64," +
  Buffer.from(source.replace("./fx-core.mjs", core)).toString("base64"));
const rate = elements.get("#currentRate");
const base = elements.get("#baseCurrency");
assert.equal(Number(rate.textContent), 8);
mode = "fail";
base.value = "USD";
base.change();
await window.refresh();
elements.get("#amountInput").input();
assert.equal(rate.textContent, "--");
mode = "slow";
const pending = window.refresh();
base.value = "CNY";
base.change();
release();
await pending;
assert.equal(rate.textContent, "--");
assert.equal(elements.get("#refreshButton").disabled, false);
console.log("refresh tests passed");
