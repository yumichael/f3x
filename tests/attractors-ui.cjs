const {chromium}=require(process.env.F3X_PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({...(process.env.F3X_BROWSER?{executablePath:process.env.F3X_BROWSER}:{}),headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:1400,height:1000}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    const info=await page.evaluate(()=>{
      const base=BUILT_IN_CURATIONS.find(c=>c.name==='fourway galactic leaves'),alternatives=BUILT_IN_CURATIONS.filter(c=>c.controls.pathSource==='attractors');
      return {base:base.controls,alternatives:alternatives.map(c=>c.controls)};
    });
    assert.equal(info.alternatives.length,6);
    for(const c of info.alternatives){
      assert.equal(c.matrixAlphabet,info.base.matrixAlphabet);assert.equal(c.degree,info.base.degree);
    }
    await page.evaluate(()=>{
      $('curationList').selectedIndex=BUILT_IN_CURATIONS.findIndex(c=>c.controls.attractorModel==='field'&&c.controls.pathSource==='attractors');$('loadCuration').click();
      $('renderAmount').value='10000';masterLimitChanged();
    });
    assert.equal(await page.locator('#pathSource').inputValue(),'attractors');
    assert(await page.locator('#attractorPathControls').isVisible());
    assert.match(await page.locator('#attractorStats').textContent(),/6\/6 visited/);
    const initial=await page.evaluate(()=>({first:pathZFor(0),last:pathZFor(1799),z:getZ()}));
    assert.deepEqual(initial.first,initial.z);
    assert.notDeepEqual(initial.first,initial.last);
    await page.evaluate(()=>$('nextFrame').click());
    assert.deepEqual(await page.evaluate(()=>getZ()),await page.evaluate(()=>pathZFor(1)));
    await page.evaluate(()=>{window.saved=stateForBookmark();window.savedPoints=pathPoints.map(p=>[p.re,p.im]);$('nextAttractorSeed').click()});
    assert.notDeepEqual(await page.evaluate(()=>pathPoints.map(p=>[p.re,p.im])),await page.evaluate(()=>window.savedPoints));
    await page.evaluate(()=>applyBookmark(window.saved));
    assert.deepEqual(await page.evaluate(()=>pathPoints.map(p=>[p.re,p.im])),await page.evaluate(()=>window.savedPoints));
    await page.evaluate(()=>{$('attractorRegions').value='0,0,-1,1';$('buildAttractor').click()});
    assert.match(await page.locator('#pathError').textContent(),/radii/);
    assert.equal(await page.evaluate(()=>pathPoints.length),0);
    await page.evaluate(()=>{$('buildAttractor').click();applyBookmark(window.saved);$('curationList').selectedIndex=BUILT_IN_CURATIONS.findIndex(c=>c.name==='fourway galactic leaves');$('loadCuration').click()});
    assert.equal(await page.locator('#pathSource').inputValue(),'expression');
    assert.match(await page.locator('#pathExpr').inputValue(),/2\.4/);
    assert.equal(await page.locator('#pathError').textContent(),'');
    assert.deepEqual(errors,[]);
    console.log('Attractor UI tests passed.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
