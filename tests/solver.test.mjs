import test from 'node:test';
import assert from 'node:assert/strict';
import {runSimulation} from '../cfd-engine.js';
function maxDifference(a,b){let d=0;for(let i=0;i<a.length;i++)d=Math.max(d,Math.abs(a[i]-b[i]));return d;}
test('D2Q9 cylinder case returns finite fields',async()=>{
 const r=await runSimulation({nx:100,ny:48,steps:160,reynolds:100,obstacle:'cylinder'});
 assert.equal(r.nx,100);assert.equal(r.ny,48);assert.ok(r.maxSpeed>0&&Number.isFinite(r.maxSpeed));
 assert.ok(Number.isFinite(r.meanPressure));assert.ok(r.solid.some(Boolean));assert.equal(r.speed.length,4800);
 for(const v of r.speed)assert.ok(Number.isFinite(v));
});
test('airfoil and empty-channel presets execute',async()=>{
 for(const obstacle of ['airfoil','none']){
  const r=await runSimulation({nx:96,ny:48,steps:100,reynolds:80,obstacle});
  assert.ok(r.maxSpeed>0&&Number.isFinite(r.maxSpeed));
  for(const v of r.speed)assert.ok(Number.isFinite(v));
 }
});
test('obstacle benchmarks produce a different field from an empty channel',async()=>{
 const base={nx:120,ny:60,steps:160,reynolds:80,flowSpeed:20};
 const empty=await runSimulation({...base,obstacle:'none'});
 for(const obstacle of ['cylinder','airfoil']){
  const result=await runSimulation({...base,obstacle});
  assert.ok(maxDifference(result.speed,empty.speed)>1e-5,obstacle+' must change the computed velocity field');
 }
});
test('imported silhouette mask is accepted and preserved',async()=>{
 const nx=100,ny=48,mask=new Uint8Array(nx*ny);
 for(let y=18;y<=29;y++)for(let x=35;x<=48;x++)mask[y*nx+x]=1;
 const r=await runSimulation({nx,ny,steps:100,reynolds:100,obstacle:'cylinder',mask:Array.from(mask)});
 assert.equal(r.obstacle,'imported-model-silhouette');
 assert.ok(r.solid[20*nx+40]);
 assert.ok(r.maxSpeed>0&&Number.isFinite(r.maxSpeed));
 for(const v of r.speed)assert.ok(Number.isFinite(v));
});
test('inlet speed setting changes the computed velocity field',async()=>{
 const slow=await runSimulation({nx:96,ny:48,steps:100,reynolds:100,flowSpeed:10,obstacle:'cylinder'});
 const fast=await runSimulation({nx:96,ny:48,steps:100,reynolds:100,flowSpeed:80,obstacle:'cylinder'});
 assert.equal(slow.flowSpeed,10);assert.equal(fast.flowSpeed,80);
 assert.ok(fast.maxSpeed>slow.maxSpeed,'higher inlet speed should produce a higher computed maximum speed');
});
