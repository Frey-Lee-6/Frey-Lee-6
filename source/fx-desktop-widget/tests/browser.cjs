const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const {fixture}=require('./fixture.mjs');

async function run(){
  const browser=await chromium.launch();
  const {db,handle}=fixture();
  try {
    const page=await browser.newPage({serviceWorkers:'block'});
    page.setDefaultTimeout(7000);
    await page.clock.setFixedTime(new Date('2027-01-01T12:00:00Z'));
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    let outage=false;
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.hostname==='widget.test' && ['/index.html','/src/styles.css','/src/app.js','/src/fx-core.mjs'].includes(url.pathname)){
        return route.fulfill({path:resolve(__dirname,'..','.'+url.pathname),
          contentType:url.pathname.endsWith('js')?'text/javascript':url.pathname.endsWith('css')?'text/css':'text/html'});
      }
      if(url.hostname!=='api.frankfurter.app') return route.abort();
      const response=outage && url.pathname==='/latest'?new Response('{}',{status:503}):handle(new Request(url));
      await route.fulfill({status:response.status,body:await response.text(),contentType:'application/json',
        headers:{'Access-Control-Allow-Origin':'*'}});
    });
    const check=async(id,value)=>{
      await page.waitForFunction(([id,v])=>document.getElementById(id)?.textContent===v,[id,value]);
    };
    await page.goto('https://widget.test/index.html');
    await check('currentRate','8.0000');
    const amount=page.locator('#amountInput');
    await amount.fill('80');
    await check('baseReceived','10 EUR');
    assert.equal(await amount.evaluate(el=>el.checkValidity()),true);
    console.log('PASS valid amount and conversion');
    await amount.fill('');
    await check('baseReceived','--');
    await amount.fill('80');
    await check('baseReceived','10 EUR');
    console.log('PASS empty input and recovery');
    await page.reload();
    assert.equal(await amount.inputValue(),'80');
    await check('baseReceived','10 EUR');
    console.log('PASS persisted budget after reload');
    outage=true;
    await page.selectOption('#baseCurrency','USD');
    await check('lastUpdated','HTTP 503');
    await check('baseReceived','--');
    outage=false;
    await page.click('#refreshButton');
    await check('currentRate','7.0000');
    await check('pairLabel','USD/CNY');
    assert.deepEqual(errors,[]);
    console.log('PASS outage and retry after switching currencies');
  } finally {db.close();await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
