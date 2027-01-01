// Run each scenario with new application state. No provider or browser needed.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { setImmediate as tick } from 'node:timers/promises';
const baseline = process.argv.includes('--baseline');
const src = await readFile(new URL(baseline ? '../baseline.js' : '../src/app.js', import.meta.url), 'utf8');
const core = new URL('../src/fx-core.mjs', import.meta.url).href;
let serial = 0;
async function setup(mode = 'normal') {
  const elements = new Map(), calls = [];
  function el(id) {
    if (!elements.has(id)) elements.set(id, {
      dataset: {}, classList: {toggle() {}}, replaceChildren(){this.innerHTML='';},
      addEventListener(event, callback){this[event]=callback;}
    });
    return elements.get(id);
  }
  globalThis.document = {createElement:()=>({}), querySelector:id=>el(id.slice(1))};
  globalThis.window = {setInterval(fn){this.refresh=fn;}};
  globalThis.localStorage = {
    getItem(){return mode==='badStorage' ? '{broken' : null;},
    setItem(){if(mode==='full') throw Error('Storage quota reached');}
  };
  let release;
  globalThis.fetch = async url=>{
    calls.push(url);
    const u=new URL(url), base=u.searchParams.get('from'), quote=u.searchParams.get('to');
    const reply = json=>({ok:true,json:async()=>json});
    if (u.pathname==='/currencies') return reply({EUR:'Euro',CNY:'Yuan',USD:'Dollar'});
    if (mode==='offline') throw Error('Offline');
    if (mode==='503') return {ok:false,status:503};
    const rate = base==='EUR'?8:base==='USD'?7:0.125;
    if (u.pathname==='/latest'){
      if(mode==='slow') await new Promise(resolve=>{release=resolve;});
      return reply({date:'2026-11-02',base:mode==='wrongBase'?'GBP':base,
        rates:{[quote]:mode==='zeroRate'?0:rate}});
    }
    return reply({base:mode==='wrongHistory'?'GBP':base,rates:mode==='empty'?{}:{
      '2026-11-02':{[quote]:rate+0.1},'2026-11-01':{[quote]:rate-0.1}}});
  };
  // Only rewrite the relative import for Node. Each data URL gets an independent module.
  const source=src.replace('./fx-core.mjs',core)+'\n// isolated run '+(++serial);
  await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
  return {el,calls,setMode:m=>mode=m,release:()=>release(),
    input:value=>{el('amountInput').value=value;el('amountInput').input();},
    change:(id,value)=>{el(id).value=value;el(id).change();},
    text:id=>el(id).textContent};
}
const tests = [
 ['01 Converts 10000 CNY at 8',async({text})=>assert.equal(text('baseReceived'),'1,250 EUR')],
 ['02 Orders unsorted daily rates',async({text})=>{assert.equal(text('lowDate'),'2026-11-01');assert.equal(text('highDate'),'2026-11-02');}],
 ['03 Recalculates locally on amount edit',async({calls,input,text})=>{const n=calls.length;input('80');assert.equal(text('baseReceived'),'10 EUR');assert.equal(calls.length,n);}],
 ['04 Rejects identical currencies before fetching',async({change,text,calls})=>{const n=calls.length;change('baseCurrency','CNY'); assert.equal(text('currentRate'),'--');assert.equal(calls.length,n);}],
 ['05 Swap changes direction and rate',async({el,text})=>{el('swapButton').click();await tick();assert.equal(text('pairLabel'),'CNY/EUR');assert.equal(text('currentRate'),'0.1250');}],
 ['06 Failed refresh clears old values',async({setMode,text,el})=>{setMode('offline');await window.refresh();assert.equal(text('baseReceived'),'--');assert.equal(el('chart').innerHTML,'');}],
 ['07 Retry after HTTP 503 restores quote',async({setMode,text})=>{assert.equal(text('lastUpdated'),'HTTP 503');setMode('normal');await window.refresh();assert.equal(text('currentRate'),'8.0000');},'503'],
 ['08 Ignores a late response after switching to USD',async({change,text,setMode,release})=>{
    setMode('slow');const pending=window.refresh();setMode('normal');change('baseCurrency','USD');await tick();
    assert.equal(text('currentRate'),'7.0000');release();await pending;assert.equal(text('currentRate'),'7.0000');assert.equal(text('pairLabel'),'USD/CNY');
 }],
 ['09 Handles malformed saved JSON',async({text})=>assert.equal(text('currentRate'),'8.0000'),'badStorage'],
 ['10 Works when storage writes fail',async({text})=>assert.equal(text('currentRate'),'8.0000'),'full'],
 ['11 Rejects zero exchange rate',async({text})=>assert.equal(text('currentRate'),'--'),'zeroRate'],
 ['12 Rejects incorrect base in latest response',async({text})=>assert.equal(text('currentRate'),'--'),'wrongBase'],
 ['13 Rejects missing historical rates',async({text})=>assert.equal(text('lowRate'),'--'),'empty'],
 ['14 FX-01 Blank amount hides conversion until corrected',async({input,text})=>{input('');assert.equal(text('baseReceived'),'--');input('80');assert.equal(text('baseReceived'),'10 EUR');}],
 ['15 FX-01 Zero amount must not price a different amount',async({input,text})=>{input('0');await window.refresh();assert.equal(text('baseReceived'),'--');}],
 ['16 FX-02 Rejects historical data labelled with another base',async({text})=>assert.equal(text('currentRate'),'--'),'wrongHistory'],
 ['17 FX-03 Fractional year count becomes a whole year on change',async({el,change})=>{change('yearsInput','2.7');await tick();assert.equal(Number(el('yearsInput').value),2);}],
 ['18 Caps the lookback at 30 years',async({el,change})=>{change('yearsInput','45');await tick();assert.equal(Number(el('yearsInput').value),30);}]
];
let failed=0;
console.log(baseline?'Original snapshot':'Patched snapshot');
for (const [name,run,mode] of tests){
  try{await run(await setup(mode)); console.log('PASS', name);}
  catch(e){failed++;console.log('FAIL',name,'|',e.message.slice(0,200));}
}
console.log(tests.length-failed,'passed,',failed,'failed');
process.exitCode=failed?1:0;
