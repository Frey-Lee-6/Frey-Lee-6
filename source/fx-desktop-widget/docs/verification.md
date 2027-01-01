# Can the widget show a plausible but incorrect quote?

[Browser checks](../tests/browser.cjs) · [API and SQL tests](../tests/api.test.mjs) · [Fixture data](../tests/rates.sql) · [Earlier regression findings](regression.md) · [CI runs](https://github.com/Frey-Lee-6/Frey-Lee-6/actions/workflows/fx-checks.yml)

## One transaction, three checks

With a budget of 80 CNY and a rate of 8 CNY per euro, the expected result is 10 EUR.

1. **Browser.** Playwright fills the amount field, checks native form validity and reads the rendered result. It clears and restores the amount, reloads the page to check storage, then changes currency during a simulated service outage and retries.
2. **API.** A small test double handles web Request and Response objects in memory. Cases cover missing, identical and unsupported currencies, date boundaries, reversed dates and a disallowed method. These status codes describe the test double, not a guarantee about Frankfurter.
3. **SQL.** The fixture contains two currency pairs with different latest dates, inserted out of order. An independent SQLite query ranks observations within each pair, calculates the expected conversion and checks the JavaScript calculation and historical extremes. A negative control changes the rate by one and must fail reconciliation.

## A discrepancy in the amount field

The old HTML set a minimum of 1 and a step of 100. That made 1 and 101 valid, but 80 failed the native step rule despite producing a valid quote in JavaScript. The new field accepts fractional values and uses the same range as the application. The browser check tests both the displayed result and the validity flag.

## Run locally

From the widget folder, using Node.js 24:

```sh
npm test
# Optional Chromium suite, with Playwright installed outside the app:
pw=$(mktemp -d)
npm install --prefix "$pw" playwright@1.56.1
"$pw/node_modules/.bin/playwright" install chromium
NODE_PATH="$pw/node_modules" npm run test:browser
```

The browser loads the real HTML and JavaScript through Playwright routing. The clock and provider responses are fixed. SQLite is test infrastructure only. No live exchange rates, Electron packaging or Windows installation are covered. AI assisted with the test code and documentation.
