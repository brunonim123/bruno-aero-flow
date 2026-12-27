/* BRUNO AERO FLOW — educational CFD engine.
 * Creator: Bruno | Project: BRUNO AERO
 * Method: D2Q9 lattice-Boltzmann BGK, 2D incompressible-flow approximation.
 * Learning and benchmark use only; not validated engineering software.
 */
const C=[[0,0],[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1]];
const OPP=[0,3,4,1,2,7,8,5,6],W=[4/9,1/9,1/9,1/9,1/9,1/36,1/36,1/36,1/36];
function eq(q,rho,ux,uy){const cu=3*(C[q][0]*ux+C[q][1]*uy),u2=ux*ux+uy*uy;return W[q]*rho*(1+cu+.5*cu*cu-1.5*u2);}
function obstacleMask(nx,ny,kind){
 const mask=new Uint8Array(nx*ny),cx=Math.round(nx*.31),cy=Math.floor(ny/2);
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const i=y*nx+x;if(y===0||y===ny-1){mask[i]=1;continue;}
  if(kind==='cylinder'){const dx=x-cx,dy=y-cy;if(dx*dx+dy*dy<=7.5*7.5)mask[i]=1;}
  else if(kind==='airfoil'){const chord=27,lx=x-(cx-9);if(lx>=0&&lx<=chord){const t=lx/chord;const thick=5*.12*chord*(.2969*Math.sqrt(Math.max(t,0))-.126*t-.3516*t*t+.2843*t*t*t-.1015*t*t*t*t);if(Math.abs(y-cy)<=Math.max(.8,thick))mask[i]=1;}}
 }return mask;
}
export async function runSimulation(options={},onProgress=()=>{}){
 const nx=Math.max(80,Math.min(240,Math.round(options.nx||180))),ny=Math.max(40,Math.min(120,Math.round(options.ny||80)));
 const steps=Math.max(20,Math.min(1600,Math.round(options.steps||500))),re=Math.max(40,Math.min(250,Number(options.reynolds)||100));
 const obstacle=['cylinder','airfoil','none'].includes(options.obstacle)?options.obstacle:'cylinder',n=nx*ny,flowSpeed=Math.max(1,Math.min(100,Number(options.flowSpeed)||20)),uIn=.018+(flowSpeed-1)/99*.052,cl=obstacle==='airfoil'?27:15;
 const tau=.5+3*(uIn*cl/re),omega=1/tau;if(!(tau>.5001&&tau<1))throw new Error('Solver parameters are outside the supported stable range.');
 const solid=options.mask&&options.mask.length===n?Uint8Array.from(options.mask):obstacleMask(nx,ny,obstacle);for(let x=0;x<nx;x++){solid[x]=1;solid[(ny-1)*nx+x]=1;}const f=new Float32Array(9*n),next=new Float32Array(9*n);
 for(let y=1;y<ny-1;y++)for(let x=0;x<nx;x++){const i=y*nx+x;if(!solid[i])for(let q=0;q<9;q++)f[q*n+i]=eq(q,1,uIn,0);}
 const boundaries=a=>{for(let y=1;y<ny-1;y++){const left=y*nx,right=left+nx-1,near=right-1;for(let q=0;q<9;q++){a[q*n+left]=eq(q,1,uIn,0);a[q*n+right]=a[q*n+near];}}};
 boundaries(f);
 for(let step=0;step<steps;step++){
  next.fill(0);
  for(let y=1;y<ny-1;y++)for(let x=0;x<nx;x++){const i=y*nx+x;if(solid[i])continue;let rho=0,mx=0,my=0;
   for(let q=0;q<9;q++){const v=f[q*n+i];rho+=v;mx+=v*C[q][0];my+=v*C[q][1];}
   if(!Number.isFinite(rho)||rho<.2){rho=1;mx=uIn;my=0;}
   const ux=mx/rho,uy=my/rho;
   for(let q=0;q<9;q++){const post=f[q*n+i]-omega*(f[q*n+i]-eq(q,rho,ux,uy)),tx=x+C[q][0],ty=y+C[q][1];if(tx<0||tx>=nx||ty<0||ty>=ny)continue;const target=ty*nx+tx;
    if(solid[target])next[OPP[q]*n+i]+=post;else next[q*n+target]+=post;
   }
  }
  f.set(next);boundaries(f);
  if(step%40===0||step===steps-1){onProgress({step:step+1,total:steps,percent:Math.round((step+1)/steps*100)});await new Promise(resolve=>setTimeout(resolve,0));}
 }
 const uxField=new Float32Array(n),uyField=new Float32Array(n),speed=new Float32Array(n),pressure=new Float32Array(n);
 let maxSpeed=0,pSum=0,count=0;
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const i=y*nx+x;if(solid[i])continue;let rho=0,mx=0,my=0;
  for(let q=0;q<9;q++){const v=f[q*n+i];rho+=v;mx+=v*C[q][0];my+=v*C[q][1];}
  if(!Number.isFinite(rho)||rho<=0)continue;const ux=mx/rho,uy=my/rho,s=Math.hypot(ux,uy),p=(rho-1)/3;
  uxField[i]=ux;uyField[i]=uy;speed[i]=s;pressure[i]=p;maxSpeed=Math.max(maxSpeed,s);pSum+=p;count++;
 }
 return {nx,ny,steps,reynolds:re,flowSpeed,obstacle:options.mask?'imported-model-silhouette':obstacle,maxSpeed,meanPressure:count?pSum/count:0,ux:uxField,uy:uyField,speed,pressure,solid};
}
