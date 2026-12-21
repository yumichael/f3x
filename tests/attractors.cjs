// Pure numerical tests: no browser or extra packages required.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const section=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end));
const run=new Function(section('// ---------- Utility ----------','// ---------- Safe math expression parser ----------')+
  section('// ---------- Experimental attractor paths ----------','function applyPathPreset(name)')+
  'return {C,ATTRACTOR_REGIONS,ATTRACTOR_MODELS,parseAttractorRegions,regionPoint,regionLocal,regionContains,generateAttractorPath,scoreAttractorPath,attractorItinerary,rng32};');
const {C,ATTRACTOR_REGIONS,ATTRACTOR_MODELS,parseAttractorRegions,regionPoint,regionLocal,regionContains,generateAttractorPath,scoreAttractorPath,attractorItinerary,rng32}=run();
const regions=parseAttractorRegions(ATTRACTOR_REGIONS);
assert.equal(regions.length,6);
const rotated=parseAttractorRegions('1, 2, .5, .1, 2, 90, .4')[0];
const p=regionPoint(rotated,1,0);
assert(Math.abs(p.re-1)<1e-12&&Math.abs(p.im-2.5)<1e-12);
assert(Math.abs(regionLocal(rotated,p)[0]-1)<1e-12);
assert(!regionContains(rotated,new C(1,2)));
assert(regionContains(rotated,regionPoint(rotated,.7,0)));
assert(regionContains(regions[5],new C(2.5,0)));
assert(!regionContains(regions[5],new C(1.5,0)));
for(const bad of ['', '0,0,0,1','0,0,1,1,-1','0,0,1,1,1,0,1','0,0,1,NaN','0,,1,1','0,0,1,1,1,0,0,9'])assert.throws(()=>parseAttractorRegions(bad));
const cfg={seed:2049,visits:12,travel:.28,chaos:.65,swirl:.75};
const itinerary=attractorItinerary(regions,12,rng32(1));
assert.equal(new Set(itinerary.slice(0,6)).size,6);
assert(itinerary.every((n,i)=>i===0||n!==itinerary[i-1]));
const comparison=[];
for(const model of Object.keys(ATTRACTOR_MODELS)){
  const config={...cfg,model},r=generateAttractorPath(regions,config,1800),again=generateAttractorPath(regions,config,1800);
  assert.equal(r.points.length,1800);
  assert.deepEqual(r,again,model+' deterministic');
  assert.notDeepEqual(r.points,generateAttractorPath(regions,{...config,seed:cfg.seed+1},1800).points,model+' seed');
  assert(r.points.every(p=>Number.isFinite(p.re)&&Number.isFinite(p.im)),model+' finite');
  assert.deepEqual(r.stats,scoreAttractorPath(regions,r.points));
  assert(r.stats.coverage>=0&&r.stats.coverage<=1);
  if(model!=='freeGravity'){
    assert(r.stats.hits.every(n=>n>0),model+' visits all example regions');
    assert(r.stats.coverage>.6,model+' spends majority of samples in regions');
  }
  const one=generateAttractorPath([regions[1]],{...config,visits:1},120);
  assert.equal(one.points.length,120);
  assert(one.points.every(p=>Number.isFinite(p.re)&&Number.isFinite(p.im)));
  comparison.push({model,coverage:Math.round(r.stats.coverage*100),visited:r.stats.hits.filter(n=>n>0).length});
}
console.table(comparison);
console.log('Attractor numerical tests passed.');
