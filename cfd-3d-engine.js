/*
 * BRUNO AERO FLOW — D3Q19 3D lattice-Boltzmann educational solver.
 * Single-relaxation-time BGK, low-Mach incompressible approximation.
 * Voxelised closed mesh, bounce-back no-slip obstacle, fixed-velocity inlet.
 * Research/learning prototype only: no turbulence closure or engineering validation.
 */
const V = [
 [0,0,0],
 [1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1],
 [1,1,0],[-1,-1,0],[1,-1,0],[-1,1,0],
 [1,0,1],[-1,0,-1],[1,0,-1],[-1,0,1],
 [0,1,1],[0,-1,-1],[0,1,-1],[0,-1,1]
];
const OPP = [0,2,1,4,3,6,5,8,7,10,9,12,11,14,13,16,15,18,17];
const W = [1/3,...Array(6).fill(1/18),...Array(12).fill(1/36)];
const Q=19, CS2=1/3;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function equilibrium(q,rho,ux,uy,uz){
 const c=V[q],cu=c[0]*ux+c[1]*uy+c[2]*uz,u2=ux*ux+uy*uy+uz*uz;
 return W[q]*rho*(1+3*cu+4.5*cu*cu-1.5*u2);
}
function rayTriangleZ(px,py,a,b,c){
 const e1x=b[0]-a[0],e1y=b[1]-a[1],e1z=b[2]-a[2];
 const e2x=c[0]-a[0],e2y=c[1]-a[1],e2z=c[2]-a[2];
 const dx=0,dy=0,dz=1;
 const hx=dy*e2z-dz*e2y,hy=dz*e2x-dx*e2z,hz=dx*e2y-dy*e2x;
 const det=e1x*hx+e1y*hy+e1z*hz;
 if(Math.abs(det)<1e-10)return null;
 const inv=1/det,sx=px-a[0],sy=py-a[1],sz=-a[2];
 const u=(sx*hx+sy*hy+sz*hz)*inv;
 if(u<0||u>1)return null;
 const qx=sy*e1z-sz*e1y,qy=sz*e1x-sx*e1z,qz=sx*e1y-sy*e1x;
 const v=(dx*qx+dy*qy+dz*qz)*inv;
 if(v<0||u+v>1)return null;
 const t=(e2x*qx+e2y*qy+e2z*qz)*inv;
 return t>=0?t:null;
}
function voxeliseMesh(nx,ny,nz,triangles,bounds){
 const solid=new Uint8Array(nx*ny*nz);
 if(!triangles?.length)return solid;
 const maxTriangles=12000, stride=Math.max(1,Math.ceil(triangles.length/maxTriangles));
 const tris=[];
 for(let i=0;i<triangles.length;i+=stride)tris.push(triangles[i]);
 // The model is voxelised by ray parity along Z. A bounded triangle sample
 // protects the browser worker from pathological uploads.
 for(let y=1;y<ny-1;y++)for(let x=1;x<nx-1;x++){
  const px=bounds.min[0]+(x+.5)/nx*(bounds.max[0]-bounds.min[0]);
  const py=bounds.min[1]+(y+.5)/ny*(bounds.max[1]-bounds.min[1]);
  const hits=[];
  for(const tri of tris){const z=rayTriangleZ(px,py,tri[0],tri[1],tri[2]);if(z!==null)hits.push(z);}
  hits.sort((a,b)=>a-b);
  for(let k=0;k+1<hits.length;k+=2){
   const z0=hits[k],z1=hits[k+1];
   const iz0=clamp(Math.floor((z0-bounds.min[2])/(bounds.max[2]-bounds.min[2])*nz),1,nz-2);
   const iz1=clamp(Math.ceil((z1-bounds.min[2])/(bounds.max[2]-bounds.min[2])*nz),1,nz-2);
   for(let z=iz0;z<=iz1;z++)solid[(z*ny+y)*nx+x]=1;
  }
 }
 return solid;
}
export async function run3DSimulation(options={},onProgress=()=>{}){
 const nx=clamp(Math.round(options.nx||72),32,112);
 const ny=clamp(Math.round(options.ny||40),24,72);
 const nz=clamp(Math.round(options.nz||40),24,72);
 const steps=clamp(Math.round(options.steps||400),20,2000);
 const reynolds=clamp(Number(options.reynolds)||100,20,300);
 const inlet=clamp(Number(options.inletSpeed)||20,1,100);
 const n=nx*ny*nz,total=Q*n;
 if(total>10_000_000)throw new Error('Grid exceeds the browser prototype memory limit. Reduce resolution.');
 const solid=options.triangles?.length
  ? voxeliseMesh(nx,ny,nz,options.triangles,options.bounds)
  : new Uint8Array(n);
 // Close top/bottom and spanwise sides; inlet and outlet remain open.
 for(let z=0;z<nz;z++)for(let y=0;y<ny;y++){solid[(z*ny+y)*nx]=0;solid[(z*ny+y)*nx+nx-1]=0;}
 for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){solid[(z*ny)*nx+x]=1;solid[(z*ny+ny-1)*nx+x]=1;}
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){solid[y*nx+x]=1;solid[((nz-1)*ny+y)*nx+x]=1;}
 const inletU=.025+(inlet/100)*.025;
 const characteristic=Math.max(8,Math.min(ny,nz)*.45);
 const viscosity=inletU*characteristic/reynolds;
 const tau=clamp(.5+3*viscosity,.65,1.25),omega=1/tau;
 const f=new Float32Array(total),next=new Float32Array(total);
 const index=(x,y,z)=>(z*ny+y)*nx+x;
 for(let z=1;z<nz-1;z++)for(let y=1;y<ny-1;y++)for(let x=1;x<nx-1;x++){
  const i=index(x,y,z);if(solid[i])continue;
  for(let q=0;q<Q;q++)f[q*n+i]=equilibrium(q,1,inletU,0,0);
 }
 const applyInlet=a=>{
  for(let z=1;z<nz-1;z++)for(let y=1;y<ny-1;y++){const i=index(0,y,z);if(!solid[i])for(let q=0;q<Q;q++)a[q*n+i]=equilibrium(q,1,inletU,0,0);}
 };
 const applyOutlet=a=>{
  for(let z=1;z<nz-1;z++)for(let y=1;y<ny-1;y++){const i=index(nx-1,y,z);for(let q=0;q<Q;q++)a[q*n+i]=equilibrium(q,1,inletU,0,0);}
 };
 applyInlet(f);
 for(let step=0;step<steps;step++){
  next.fill(0);
  for(let z=1;z<nz-1;z++)for(let y=1;y<ny-1;y++)for(let x=0;x<nx;x++){
   const i=index(x,y,z);if(solid[i]||x===0||x===nx-1)continue;
   let rho=0,mx=0,my=0,mz=0;
   for(let q=0;q<Q;q++){const v=f[q*n+i],c=V[q];rho+=v;mx+=v*c[0];my+=v*c[1];mz+=v*c[2];}
   if(!Number.isFinite(rho)||rho<.2){rho=1;mx=inletU;my=0;mz=0;}
   const ux=mx/rho,uy=my/rho,uz=mz/rho;
   for(let q=0;q<Q;q++){
    const c=V[q],post=f[q*n+i]-omega*(f[q*n+i]-equilibrium(q,rho,ux,uy,uz));
    const tx=x+c[0],ty=y+c[1],tz=z+c[2];
    if(tx<0||tx>=nx)continue;
    if(ty<=0||ty>=ny-1||tz<=0||tz>=nz-1){next[OPP[q]*n+i]+=post;continue;}
    const target=index(tx,ty,tz);
    if(solid[target])next[OPP[q]*n+i]+=post;
    else next[q*n+target]+=post;
   }
  }
  f.set(next);applyInlet(f);applyOutlet(f);
  if(step%20===0||step===steps-1){onProgress({step:step+1,total:steps,percent:Math.round((step+1)/steps*100)});await new Promise(resolve=>setTimeout(resolve,0));}
 }
 const uxField=new Float32Array(n),uyField=new Float32Array(n),uzField=new Float32Array(n),speedField=new Float32Array(n),pressure=new Float32Array(n);
 let maxSpeed=0,meanSpeed=0,pressureSum=0,count=0,invalid=0;
 for(let z=1;z<nz-1;z++)for(let y=1;y<ny-1;y++)for(let x=0;x<nx;x++){
  const i=index(x,y,z);if(solid[i])continue;
  let rho=0,mx=0,my=0,mz=0;
  for(let q=0;q<Q;q++){const v=f[q*n+i],c=V[q];rho+=v;mx+=v*c[0];my+=v*c[1];mz+=v*c[2];}
  if(!Number.isFinite(rho)||rho<=0){invalid++;continue;}
  const ux=mx/rho,uy=my/rho,uz=mz/rho,s=Math.hypot(ux,uy,uz);
  if(!Number.isFinite(s)){invalid++;continue;}
  uxField[i]=ux;uyField[i]=uy;uzField[i]=uz;speedField[i]=s;pressure[i]=(rho-1)*CS2;
  maxSpeed=Math.max(maxSpeed,s);meanSpeed+=s;pressureSum+=pressure[i];count++;
 }
 return {nx,ny,nz,steps,reynolds,inletSpeed:inlet,tau,maxSpeed,meanSpeed:count?meanSpeed/count:0,meanPressure:count?pressureSum/count:0,invalidCells:invalid,ux:uxField,uy:uyField,uz:uzField,speed:speedField,pressure,solid};
}
