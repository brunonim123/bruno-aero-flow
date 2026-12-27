import {run3DSimulation} from './cfd-3d-engine.js';
self.onmessage=async event=>{
 if(event.data?.type!=='run3d')return;
 try{
  const result=await run3DSimulation(event.data.options,p=>self.postMessage({type:'progress',...p}));
  self.postMessage({type:'result',result},[result.ux.buffer,result.uy.buffer,result.uz.buffer,result.speed.buffer,result.pressure.buffer,result.solid.buffer]);
 }catch(error){self.postMessage({type:'error',message:error?.message||'3D solver failed.'});}
};
