import {chromium,webkit,firefox} from 'playwright';
import assert from 'node:assert/strict';
const url=process.env.ACTIEF_TEST_URL||'http://127.0.0.1:4187/';
for(const engine of (process.env.ENGINE?[{chromium,webkit,firefox}[process.env.ENGINE]]:[chromium,webkit,firefox])){
 const browser=await engine.launch();
 try{
  for(const [width,city] of [[390,'rotterdam'],[1440,'zwolle']]){
   const mobile=width===390;
   const page=await browser.newPage({viewport:{width,height:mobile?844:900},isMobile:mobile&&engine!==firefox,deviceScaleFactor:mobile?2:1,locale:'nl-NL'});
   const urls=[],errors=[];
   page.on('request',r=>urls.push(new URL(r.url()).pathname));
   page.on('pageerror',e=>errors.push(e.message));
   page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])});
   await page.goto(url);
   const main=page.locator('.gamecard[data-category=boards]');
   await main.waitFor();
   await page.waitForLoadState('networkidle');
   assert.equal(urls.filter(u=>u.includes('/landing/web/speelborden.')).length,1);
   const below=/landing\/web\/(kaartspellen|woorden-zinnen|nieuwe-activiteiten|live)\./;
   assert.equal(urls.filter(u=>below.test(u)).length,mobile?0:4);
   assert(!urls.some(u=>u.endsWith('.json')&&u.includes('/data/play/')));
   if(mobile){
    for(const sel of ['[data-category=cards]','[data-category=words]','[data-category=workforms]','.gamecard-live']){
     const target=page.locator('.gamecard'+sel);
     await target.scrollIntoViewIfNeeded();
     await target.locator('.photo:not([data-offscreen])').waitFor();
    }
    await page.waitForLoadState('networkidle');
    assert.equal(urls.filter(u=>below.test(u)).length,4);
   }
   await main.click();
   const board=page.locator('#screen-boards.active [data-board='+city+']');
   await board.waitFor();
   await page.waitForFunction(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('assets/boards/web/')).length>=2);
   assert(!urls.some(u=>u.includes('/boards/')&&u.endsWith('.png')));
   await page.evaluate(()=>{
    window.builds=0;
    const obs=new MutationObserver(records=>{for(const r of records)for(const e of r.addedNodes)if(e.id==='practiceForm')window.builds++});
    obs.observe(document.querySelector('#screen-practice'),{childList:true,subtree:true});
   });
   await board.click();
   await page.waitForSelector('#screen-practice.active [data-browse-family=quick]');
   assert.equal(await page.evaluate(()=>window.builds),1,'single practice form');
   assert.equal(await page.evaluate(()=>ContentUI.state().variant),city);
   assert.equal(await page.locator('[data-startmix]').count(),0);
   const options=page.locator('.practice-more');
   if(await options.count()&&!await options.evaluate(e=>e.open))await options.locator(':scope > summary').click();
   await page.locator('.practice-startmixes>summary').click();
   await page.locator('[data-startmix]').first().waitFor();
   const count=await page.locator('[data-startmix]').count();
   assert.equal(count,await page.evaluate(()=>DigiRoutes.routes.filter(r=>ContentOverview.startMix(r.id)).length));
   await page.locator('.practice-startmixes>summary').click();
   await page.locator('.practice-startmixes>summary').click();
   assert.equal(await page.locator('[data-startmix]').count(),count);
   await page.locator('[data-startmix]').first().click();
   await page.locator('.practice-scope, #practiceStart').first().waitFor();
   assert.deepEqual(errors,[]);
   console.log(engine.name(),width,city,'photos, thumbnails, single form and lazy mixes OK',count);
   await page.close();
  }
 }finally{await browser.close()}
}
