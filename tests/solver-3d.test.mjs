import test from 'node:test';
import assert from 'node:assert/strict';
import {run3DSimulation} from '../cfd-3d-engine.js';

function cubeTriangles(lo=.32,hi=.68){
 const p=[[lo,lo,lo],[hi,lo,lo],[hi,hi,lo],[lo,hi,lo],[lo,lo,hi],[hi,lo,hi],[hi,hi,hi],[lo,hi,hi]];
 const faces=[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]];
 return faces.map(f=>f.map(i=>p[i]));
}
function countInteriorSolid(r){
 let count=0;
 for(let z=1;z<r.nz-1;z++)for(let y=1;y<r.ny-1;y++)for(let x=1;x<r.nx-1;x++)
  if(r.solid[(z*r.ny+y)*r.nx+x])count++;
 return count;
}
test('D3Q19 empty-channel solver returns finite 3D fields',async()=>{
 const r=await run3DSimulation({nx:36,ny:26,nz:26,steps:80,reynolds:60,inletSpeed:20});
 assert.equal(r.speed.length,36*26*26);
 assert.ok(r.maxSpeed>0&&Number.isFinite(r.maxSpeed));
 assert.ok(Number.isFinite(r.meanSpeed));
 assert.equal(r.invalidCells,0,'the solver must not silently discard invalid-density cells');
 for(const v of r.speed)assert.ok(Number.isFinite(v));
});
test('D3Q19 voxelises the imported closed mesh inside the fluid domain',async()=>{
 const r=await run3DSimulation({
  nx:36,ny:26,nz:26,steps:80,reynolds:60,inletSpeed:20,
  triangles:cubeTriangles(),bounds:{min:[0,0,0],max:[1,1,1]}
 });
 assert.ok(countInteriorSolid(r)>0,'the imported object, not just the outer walls, must occupy interior solid cells');
 assert.ok(r.maxSpeed>0&&Number.isFinite(r.maxSpeed));
 assert.equal(r.invalidCells,0,'the mesh case must remain numerically finite');
});
test('D3Q19 obstacle changes the computed flow compared with an empty channel',async()=>{
 const options={nx:36,ny:26,nz:26,steps:100,reynolds:60,inletSpeed:20};
 const empty=await run3DSimulation(options);
 const obstacle=await run3DSimulation({...options,triangles:cubeTriangles(),bounds:{min:[0,0,0],max:[1,1,1]}});
 let difference=0;
 for(let i=0;i<empty.speed.length;i++)difference=Math.max(difference,Math.abs(empty.speed[i]-obstacle.speed[i]));
 assert.ok(difference>1e-5,'an obstacle must measurably alter the velocity field');
});
test('D3Q19 rejects grids beyond configured memory budget',async()=>{
 await assert.rejects(()=>run3DSimulation({nx:112,ny:72,nz:72,steps:20}),/memory limit/);
});
