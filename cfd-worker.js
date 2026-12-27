/* BRUNO AERO FLOW worker — creator attribution: Bruno / BRUNO AERO. */
import {runSimulation} from './cfd-engine.js';
self.onmessage=async event=>{if(event.data?.type!=='run')return;try{
 const result=await runSimulation(event.data.options,p=>self.postMessage({type:'progress',...p}));
 self.postMessage({type:'result',result},[result.ux.buffer,result.uy.buffer,result.speed.buffer,result.pressure.buffer,result.solid.buffer]);
}catch(error){self.postMessage({type:'error',message:error?.message||'Solver failed.'});}};
