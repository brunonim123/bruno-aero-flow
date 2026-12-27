import test from 'node:test';
import assert from 'node:assert/strict';
import {runSimulation} from '../cfd-engine.js';
test('D2Q9 cylinder case returns finite fields',async()=>{
 const r=await runSimulation({nx:100,ny:48,steps:80,reynolds:100,obstacle:'cylinder'});
 assert.equal(r.nx,100);assert.equal(r.ny,48);assert.ok(r.maxSpeed>0&&Number.isFinite(r.maxSpeed));
 assert.ok(Number.isFinite(r.meanPressure));assert.ok(r.solid.some(Boolean));assert.equal(r.speed.length,4800);
 for(const v of r.speed)assert.ok(Number.isFinite(v));
});
test('airfoil and empty-channel presets execute',async()=>{
 for(const obstacle of ['airfoil','none']){const r=await runSimulation({nx:96,ny:48,steps:40,reynolds:80,obstacle});assert.ok(r.maxSpeed>0);}
});
