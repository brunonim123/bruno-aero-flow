import test from 'node:test';
import assert from 'node:assert/strict';
import {run3DSimulation} from '../cfd-3d-engine.js';

function cubeTriangles(lo=.32,hi=.68){
 const p=[[lo,lo,lo],[hi,lo,lo],[hi,hi,lo],[lo,hi,lo],[lo,lo,hi],[hi,lo,hi],[hi,hi,hi],[lo,hi,hi]];
 const faces=[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]];
 return faces.map(f=>f.map(i=>p[i]));
}
test('D3Q19 empty-channel solver returns finite 3D fields',async()=>{
 const r=await run3DSimulation({nx:36,ny:26,nz:26,steps:40,reynolds:60,inletSpeed:20});
 assert.equal(r.speed.length,36*26*26);
 assert.ok(r.maxSpeed>0&&Number.isFinite(r.maxSpeed));
 assert.ok(Number.isFinite(r.meanSpeed));
 assert.ok(r.invalidCells<r.speed.length*.01,'invalid-density cells must remain below 1% of the grid');
 for(const v of r.speed)assert.ok(Number.isFinite(v));
});
test('D3Q19 voxelises a closed imported mesh into a 3D obstacle',async()=>{
 const r=await run3DSimulation({
  nx:36,ny:26,nz:26,steps:40,reynolds:60,inletSpeed:20,
  triangles:cubeTriangles(),bounds:{min:[0,0,0],max:[1,1,1]}
 });
 assert.ok(r.solid.some(Boolean));
 assert.ok(r.solid.some((v,i)=>v&&i>36*26*4&&i<36*26*22));
 assert.ok(r.maxSpeed>0&&Number.isFinite(r.maxSpeed));
 assert.ok(r.invalidCells<r.speed.length*.01,'invalid-density cells must remain below 1% of the grid');
});
test('D3Q19 rejects grids beyond configured memory budget',async()=>{
 await assert.rejects(()=>run3DSimulation({nx:112,ny:72,nz:72,steps:20}),/memory limit/);
});
