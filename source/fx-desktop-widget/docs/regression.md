# FX widget regression tests

Clearing the amount field still produced a currency conversion. JavaScript converted the empty string to zero and the widget raised it to the minimum of one. The fix clears the result until the user enters a valid amount.

[Tests](../tests/scenarios.mjs) · [Application](../src/app.js) · [Original code](https://github.com/Frey-Lee-6/Frey-Lee-6/blob/53ac8316714475cbd0be16bcd3cc16aec333c5e8/source/fx-desktop-widget/src/app.js)

## Reproduce the comparison

From `source/fx-desktop-widget` in a full Git clone, using Node.js 24 and a POSIX shell:

```sh
npm test
git show 53ac8316714475cbd0be16bcd3cc16aec333c5e8:source/fx-desktop-widget/src/app.js > baseline.js
node tests/scenarios.mjs --baseline
rm baseline.js
```

The current version passes all 18 scenarios plus the separate core and refresh suites. The original exits with status 1 (14 pass, 4 fail). Cases 14 and 15 cover the same input issue. Case 08 already passed before the changes. It delays an older response until a new currency is selected and checks that the new rate stays on screen.

Tests simulate the DOM, storage and API responses. They do not launch Electron, exercise the Windows client or call a real provider. AI assisted with the new regression suite, fixes and documentation.

## Findings
Environment: Node.js 24, simulated UI controls, deterministic provider responses. The expected behaviours are proposed acceptance criteria for this case study. Each report refers to the same original snapshot and patched copy.

### FX-01 · Invalid amount silently becomes one unit
**Priority: high.** A user may rely on a conversion for an amount they never entered.

1. Load EUR/CNY with a fixture rate of 8 CNY per EUR.
2. Clear the amount. Repeat with zero and refresh.
3. Enter 80 to check recovery.

**Observed:** Blank and zero both showed 0.125 EUR. **Expected:** Suppress converted amounts while input is invalid. The restored value should yield 10 EUR.

**Cause and fix:** Number('') is zero. Clamping to a minimum of one priced a different amount. Keep invalid input separate from valid amounts, clear dependent outputs and avoid persisting invalid settings. Tests 14 and 15 now pass.

### FX-02 · Inconsistent currencies accepted across sources
**Priority: high, simulated upstream fault.** A user may compare rates based on two different currencies.

1. Request EUR/CNY. Return a valid EUR latest response.
2. Label the historical response GBP with otherwise valid CNY values.

**Observed:** The widget displayed 8.0000 and history together. **Expected:** Reject the inconsistent pair and suppress the comparison.

**Cause and fix:** Only the latest response carried a base check. Validate the historical base when supplied, before normalisation, and invalidate legacy cached history. Missing metadata is still accepted for compatibility. Test 16 now passes.

### FX-03 · Fractional lookback displayed for an integer-year control
**Priority: low.** The chosen period may be ambiguous.

1. Enter 2.7 in the lookback field, then trigger change.

**Observed:** The control kept 2.7 despite a step of one. **Proposed rule:** Clamp to 1–30 and truncate fractional years, so 2.7 becomes 2. Rejecting fractions with an explanation would also be a viable product decision.

**Fix:** Apply the same rule to saved settings and to edits. Test 17 checks the edit. Test 18 protects the existing upper bound.
