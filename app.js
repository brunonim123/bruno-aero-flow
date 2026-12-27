import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';

const $ = id => document.getElementById(id);
$('year').textContent = new Date().getFullYear();
const nav = document.querySelector('.topbar nav');
$('mobileMenu').addEventListener('click',()=>nav.classList.toggle('open'));
nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>nav.classList.remove('open')));

const viewer = $('viewer');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a1118);
const camera = new THREE.PerspectiveCamera(42,1,.01,10000);
camera.position.set(3,2.2,3.4);
const renderer = new THREE.WebGLRenderer({antialias:true,alpha:false});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
viewer.prepend(renderer.domElement);
const controls = new OrbitControls(camera,renderer.domElement);
controls.enableDamping = true;
scene.add(new THREE.HemisphereLight(0xd8edff,0x23303b,2.1));
const key = new THREE.DirectionalLight(0xffffff,2.4); key.position.set(4,6,5); scene.add(key);
const grid = new THREE.GridHelper(8,32,0x385366,0x1b2b38); grid.position.y=-1.2; scene.add(grid);
const axes = new THREE.AxesHelper(1.4); scene.add(axes);
let model = null, wire = false;
function resize(){const w=viewer.clientWidth,h=viewer.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
new ResizeObserver(resize).observe(viewer); resize();
function frame(){requestAnimationFrame(frame);controls.update();renderer.render(scene,camera)} frame();
function clearModel(){if(model){scene.remove(model);model.traverse(o=>{o.geometry?.dispose();if(o.material){if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose()}});model=null} $('viewerPlaceholder').style.display='flex';$('modelStatus').textContent='NO MODEL LOADED';$('vertexInfo').textContent='GEOMETRY: —'}
function fitObject(object){
 const box=new THREE.Box3().setFromObject(object),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
 object.position.sub(center);
 const max=Math.max(size.x,size.y,size.z)||1; object.scale.setScalar(2.5/max);
 scene.add(object);model=object;controls.target.set(0,0,0);camera.position.set(3.5,2.5,4);controls.update();
 $('viewerPlaceholder').style.display='none';$('modelStatus').textContent='MODEL LOADED';
 const meshes=[];object.traverse(o=>{if(o.isMesh)meshes.push(o)});
 const triangles=meshes.reduce((n,m)=>n+(m.geometry.index?m.geometry.index.count/3:m.geometry.attributes.position.count/3),0);
 $('vertexInfo').textContent='MESHES: '+meshes.length+' · TRIANGLES: '+Math.round(triangles).toLocaleString();
}
$('modelFile').addEventListener('change',async e=>{
 const file=e.target.files?.[0];if(!file)return;
 try{
  clearModel();const ext=file.name.split('.').pop().toLowerCase();const url=URL.createObjectURL(file);let object;
  if(ext==='stl'){const geometry=await new STLLoader().loadAsync(url);geometry.computeVertexNormals();object=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:0x83b8d4,metalness:.25,roughness:.55,wireframe:wire}));}
  else if(ext==='obj'){object=await new OBJLoader().loadAsync(url);object.traverse(o=>{if(o.isMesh)o.material=new THREE.MeshStandardMaterial({color:0x83b8d4,metalness:.2,roughness:.6,wireframe:wire})});}
  else throw new Error('Please choose an STL or OBJ file.');
  URL.revokeObjectURL(url);fitObject(object);
 }catch(err){alert('Could not load model: '+err.message);clearModel()}
 e.target.value='';
});
$('resetView').addEventListener('click',()=>{camera.position.set(3.5,2.5,4);controls.target.set(0,0,0);controls.update()});
$('clearModel').addEventListener('click',clearModel);
$('wireframe').addEventListener('click',()=>{wire=!wire;$('wireframe').textContent='WIREFRAME: '+(wire?'ON':'OFF');model?.traverse(o=>{if(o.isMesh){if(Array.isArray(o.material))o.material.forEach(m=>m.wireframe=wire);else o.material.wireframe=wire}})});
$('speed').addEventListener('input',e=>$('speedValue').textContent=e.target.value+' m/s');
$('temperature').addEventListener('input',e=>$('tempValue').textContent=e.target.value+' °C');
document.querySelectorAll('.direction').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.direction').forEach(x=>x.classList.remove('active'));b.classList.add('active')}));
function calculate(){
 const fluid=$('fluid').value,v=Number($('speed').value),L=Number($('length').value),T=Number($('temperature').value),valid=Number.isFinite(L)&&L>0&&L<=100;
 if(!valid){$('length').focus();alert('Enter a reference length greater than 0 and no more than 100 metres.');return}
 // Rounded reference-property approximations near ordinary conditions; not a full thermophysical-property database.
 let rho,mu;
 if(fluid==='air'){const kelvin=T+273.15;rho=1.204*(293.15/kelvin);mu=1.81e-5*Math.pow(kelvin/293.15,1.5)*(293.15+110.4)/(kelvin+110.4)}
 else {rho=998.2-0.25*(T-20);mu=1.002e-3*Math.exp(-.025*(T-20))}
 const nu=mu/rho,re=rho*v*L/mu,q=.5*rho*v*v;
 $('reynolds').textContent=re.toExponential(3);$('dynamicPressure').textContent=q.toFixed(2)+' Pa';$('density').textContent=rho.toFixed(3);$('viscosity').textContent=mu.toExponential(3);
 const regime=v===0?'With zero flow speed, the Reynolds number and dynamic pressure are zero.':re<2300?'For this reference length, the Reynolds number is in a range often associated with laminar pipe flow; that threshold does not directly classify flow around an arbitrary 3D object.':re<4000?'This Reynolds number lies in a transitional range for pipe flow. Flow around a 3D object depends on geometry and boundary conditions.':'This Reynolds number is above the familiar pipe-flow transition range. It is not, by itself, a prediction of the flow regime around your uploaded model.';
 $('interpretation').textContent=regime+' Direction: '+document.querySelector('.direction.active').dataset.direction.toUpperCase()+'. Reference properties are approximate. No CFD, lift, drag or surface-pressure calculation is performed.';
 $('resultStatus').textContent='CALCULATED · APPROXIMATE PROPERTIES';
}
$('calculate').addEventListener('click',calculate);
calculate();

/* BRUNO AERO FLOW creator signature: authored by Bruno.
 * The numerical solver is an educational D2Q9 lattice-Boltzmann implementation.
 */
let solverWorker=null,solverStartedAt=0;
const solverCanvas=$('solverCanvas');
function drawSolverField(result){
  if(!solverCanvas)return;
  const {nx,ny,speed,ux,uy,solid,maxSpeed}=result;
  solverCanvas.width=nx;solverCanvas.height=ny;
  const ctx=solverCanvas.getContext('2d'),image=ctx.createImageData(nx,ny);
  const low=[10,31,52],mid=[32,143,174],high=[235,218,145];
  const mix=(a,b,t)=>a+(b-a)*t;
  for(let i=0;i<nx*ny;i++){
    const p=i*4;
    if(solid[i]){image.data[p]=205;image.data[p+1]=222;image.data[p+2]=232;image.data[p+3]=255;continue;}
    const t=Math.max(0,Math.min(1,speed[i]/Math.max(maxSpeed,.00001)));
    const a=t<.58?low:mid,b=t<.58?mid:high,k=t<.58?t/.58:(t-.58)/.42;
    image.data[p]=mix(a[0],b[0],k);image.data[p+1]=mix(a[1],b[1],k);image.data[p+2]=mix(a[2],b[2],k);image.data[p+3]=255;
  }
  ctx.putImageData(image,0,0);
  ctx.strokeStyle='rgba(240,248,252,.68)';ctx.fillStyle='rgba(240,248,252,.68)';ctx.lineWidth=.65;
  for(let y=8;y<ny-5;y+=12)for(let x=12;x<nx-8;x+=13){
    const i=y*nx+x;if(solid[i])continue;
    const dx=ux[i]/Math.max(maxSpeed,.00001)*4,dy=uy[i]/Math.max(maxSpeed,.00001)*4;
    if(Math.hypot(dx,dy)<.5)continue;
    const ex=x+dx,ey=y+dy;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(ex,ey);ctx.stroke();
    const angle=Math.atan2(dy,dx),head=1.7;ctx.beginPath();ctx.moveTo(ex,ey);ctx.lineTo(ex-head*Math.cos(angle-.55),ey-head*Math.sin(angle-.55));ctx.lineTo(ex-head*Math.cos(angle+.55),ey-head*Math.sin(angle+.55));ctx.closePath();ctx.fill();
  }
}
$('solverRe')?.addEventListener('input',e=>$('solverReValue').textContent=e.target.value);
$('runSolver')?.addEventListener('click',()=>{
  if(!window.Worker){$('solverStatus').textContent='WORKERS NOT SUPPORTED';return;}
  solverWorker?.terminate();
  solverWorker=new Worker(new URL('./cfd-worker.js',import.meta.url),{type:'module'});
  solverStartedAt=performance.now();
  $('runSolver').disabled=true;$('cancelSolver').hidden=false;
  $('solverStatus').textContent='INITIALISING';$('solverProgressBar').style.width='0%';
  $('solverProgressText').textContent='Preparing numerical grid';$('solverProgressPct').textContent='0%';
  $('solverInfo').textContent='Calculating a 2D D2Q9 lattice-Boltzmann flow field…';
  solverWorker.onmessage=event=>{
    const message=event.data;
    if(message.type==='progress'){
      $('solverStatus').textContent='RUNNING · '+message.step+'/'+message.total;
      $('solverProgressText').textContent='Collision and streaming steps';
      $('solverProgressPct').textContent=message.percent+'%';
      $('solverProgressBar').style.width=message.percent+'%';
    }else if(message.type==='result'){
      const r=message.result,elapsed=((performance.now()-solverStartedAt)/1000).toFixed(2);
      drawSolverField(r);
      $('solverMaxVelocity').textContent=r.maxSpeed.toFixed(4);
      $('solverMeanPressure').textContent=r.meanPressure.toExponential(3);
      $('solverRuntime').textContent=elapsed+' s';
      $('solverStatus').textContent='COMPLETE · FIELD COMPUTED';
      $('solverProgressText').textContent='Simulation complete';
      $('solverProgressPct').textContent='100%';$('solverProgressBar').style.width='100%';
      $('solverInfo').textContent='Completed '+r.steps.toLocaleString()+' iterations at Re = '+r.reynolds+' using the '+r.obstacle+' benchmark. Results are a 2D lattice-unit approximation; inspect the methodology and limitations before interpreting them.';
      $('runSolver').disabled=false;$('cancelSolver').hidden=true;
      solverWorker.terminate();solverWorker=null;
    }else if(message.type==='error'){
      $('solverStatus').textContent='SOLVER ERROR';$('solverInfo').textContent=message.message;
      $('runSolver').disabled=false;$('cancelSolver').hidden=true;
      solverWorker.terminate();solverWorker=null;
    }
  };
  solverWorker.onerror=()=>{
    $('solverStatus').textContent='SOLVER ERROR';$('solverInfo').textContent='The browser worker could not start. Reload the page and try again.';
    $('runSolver').disabled=false;$('cancelSolver').hidden=true;
    solverWorker?.terminate();solverWorker=null;
  };
  solverWorker.postMessage({type:'run',options:{obstacle:$('solverObstacle').value,reynolds:Number($('solverRe').value),steps:Number($('solverSteps').value),nx:180,ny:80}});
});
$('cancelSolver')?.addEventListener('click',()=>{
  solverWorker?.terminate();solverWorker=null;
  $('solverStatus').textContent='STOPPED';$('solverInfo').textContent='Simulation stopped by user.';
  $('runSolver').disabled=false;$('cancelSolver').hidden=true;
});
