import assert from 'node:assert/strict';
import test from 'node:test';
import {fixture} from './fixture.mjs';
import {normalizeHistory, minMax, calculateComparison} from '../src/fx-core.mjs';

const {db,handle}=fixture();
const call=(path,method='GET')=>handle(new Request('https://rates.test/'+path,{method}));
const pair='?from=EUR&to=CNY';

for(const [path,status,method] of [
  ['latest',400],['latest?from=EUR&to=EUR',400],['latest?from=EUR&to=GBP',404],
  ['2026-11-03..2026-11-01'+pair,400],['latest'+pair,405,'POST']
]) test((method||'GET')+' '+path+' returns '+status,async()=>{
  const response=call(path,method);
  assert.equal(response.status,status);
  assert.ok((await response.json()).message);
});
test('date bounds include both endpoints and exclude older observations',async()=>{
  const response=call('2026-11-02..2026-11-03'+pair);
  assert.equal(response.status,200);
  assert.deepEqual((await response.json()).rates,{'2026-11-02':{CNY:8.5},'2026-11-03':{CNY:8}});
});
test('SQL reconciliation by currency pair, with a deliberately incorrect result',async()=>{
  const expected=db.prepare(`
    WITH ranked AS (
      SELECT *, row_number() OVER (PARTITION BY base,quote ORDER BY day DESC) AS position
      FROM rates
    )
    SELECT base,quote,MIN(rate) AS low, MAX(rate) AS high,
           80.0 / MAX(CASE WHEN position=1 THEN rate END) AS amount
    FROM ranked GROUP BY base,quote ORDER BY base
  `).all();
  assert.equal(expected.length,2);
  for(const row of expected){
    const params='?from='+row.base+'&to='+row.quote;
    const latest=await call('latest'+params).json();
    const history=await call('2026-11-01..2026-11-04'+params).json();
    assert.equal(latest.base,row.base);
    const {low,high}=minMax(normalizeHistory(history.rates,row.quote));
    const amountAt=rate=>calculateComparison({amount:80,currentRate:rate,lowRate:low.rate,highRate:high.rate}).receivedNow;
    assert.deepEqual([low.rate,high.rate],[row.low,row.high]);
    const agrees=rate=>Math.abs(amountAt(rate)-row.amount)<1e-9;
    assert.ok(agrees(latest.rates[row.quote]));
    assert.equal(agrees(latest.rates[row.quote]+1),false);
  }
});
test('database rejects duplicate observations and non-positive rates',()=>{
  const insert=db.prepare('INSERT INTO rates VALUES (?,?,?,?)');
  assert.throws(()=>insert.run('EUR','CNY','2026-11-03',8),/UNIQUE/);
  assert.throws(()=>insert.run('EUR','CNY','2026-11-05',0),/CHECK/);
});
test.after(()=>db.close());
