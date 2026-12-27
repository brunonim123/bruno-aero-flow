import * as THREE from 'three';
import { createFlowPreview } from './flow-3d.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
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
camera.position.set(4.5,3.4,5.5);
const renderer = new THREE.WebGLRenderer({antialias:true,alpha:false});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
viewer.prepend(renderer.domElement);
const controls = new OrbitControls(camera,renderer.domElement);
controls.enableDamping = true;
controls.enablePan = true;
controls.screenSpacePanning = true;
controls.rotateSpeed = .8;
controls.zoomSpeed = 1.05;
const transform = new TransformControls(camera,renderer.domElement);
scene.add(transform.getHelper());
transform.addEventListener('dragging-changed',event=>{controls.enabled=!event.value;});
transform.addEventListener('change',()=>{if(model){model.updateMatrixWorld(true);const p=model.position;$('modelPosition').textContent=`X ${p.x.toFixed(2)} · Y ${p.y.toFixed(2)} · Z ${p.z.toFixed(2)}`;}});
scene.add(new THREE.HemisphereLight(0xd8edff,0x23303b,2.1));
const key = new THREE.DirectionalLight(0xffffff,2.4); key.position.set(4,6,5); scene.add(key);
const grid = new THREE.GridHelper(10,50,0x52748a,0x263c4c); grid.position.y=0; scene.add(grid);
const axes = new THREE.AxesHelper(2.2); axes.position.set(0,.015,0); scene.add(axes);
function axisLabel(letter,color,position){const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;const ctx=canvas.getContext('2d');ctx.clearRect(0,0,128,128);ctx.fillStyle=color;ctx.font='bold 76px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(letter,64,66);const texture=new THREE.CanvasTexture(canvas);const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:false}));sprite.position.copy(position);sprite.scale.set(.48,.48,1);scene.add(sprite);return sprite;}
let axisLabelSprites = [];
let model = null, wire = false, initialModelTransform = null, surfaceHeatmapGroup = null;
axisLabelSprites=[axisLabel('X','#ff7777',new THREE.Vector3(2.55,.04,0)),axisLabel('Y','#8ee0a6',new THREE.Vector3(0,2.55,0)),axisLabel('Z','#78baff',new THREE.Vector3(0,.04,2.55))];
const flow3D = createFlowPreview(scene, () => model);
function resize(){const w=viewer.clientWidth,h=viewer.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
new ResizeObserver(resize).observe(viewer); resize();
function frame(){requestAnimationFrame(frame);controls.update();flow3D.update(1/60);renderer.render(scene,camera)} frame();
function clearModel(){cfd3dWorker?.terminate();cfd3dWorker=null;flow3D.clear();clear3DField();if($('runSolver3D')){last3DResult=null;last3DDomain=null;$('runSolver3D').disabled=false;$('cancelSolver3D').hidden=true;$('solver3dStatus').textContent='MODEL CLEARED';$('solver3dProgressBar').style.width='0%';$('solver3dProgressText').textContent='Awaiting imported geometry';}if(model){transform.detach();scene.remove(model);model.traverse(o=>{o.geometry?.dispose();if(o.material){if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose()}});model=null;initialModelTransform=null} $('viewerPlaceholder').style.display='flex';$('modelStatus').textContent='NO MODEL LOADED';$('vertexInfo').textContent='GEOMETRY: —';$('modelPosition').textContent='NO MODEL';}
function fitObject(object){
 const rawBox=new THREE.Box3().setFromObject(object),rawSize=rawBox.getSize(new THREE.Vector3());
 const max=Math.max(rawSize.x,rawSize.y,rawSize.z)||1;object.scale.setScalar(3/max);object.updateMatrixWorld(true);
 const box=new THREE.Box3().setFromObject(object),center=box.getCenter(new THREE.Vector3());
 object.position.x-=center.x;object.position.z-=center.z;object.position.y-=box.min.y;object.updateMatrixWorld(true);
 const fitted=new THREE.Box3().setFromObject(object),size=fitted.getSize(new THREE.Vector3()),target=new THREE.Vector3(0,size.y*.5,0);
 scene.add(object);model=object;transform.attach(model);transform.setMode('translate');controls.target.copy(target);
 const distance=Math.max(4,size.length()*1.8);camera.position.set(distance*.72,distance*.55,distance);camera.near=Math.max(.001,distance/1000);camera.far=Math.max(100,distance*100);camera.updateProjectionMatrix();controls.update();
 initialModelTransform={position:object.position.clone(),rotation:object.rotation.clone(),scale:object.scale.clone()};
 $('viewerPlaceholder').style.display='none';$('modelStatus').textContent='MODEL LOADED · GROUNDED';$('modelPosition').textContent=`X ${object.position.x.toFixed(2)} · Y ${object.position.y.toFixed(2)} · Z ${object.position.z.toFixed(2)}`;
 const meshes=[];object.traverse(o=>{if(o.isMesh)meshes.push(o)});
 const triangles=meshes.reduce((n,m)=>n+(m.geometry.index?m.geometry.index.count/3:m.geometry.attributes.position.count/3),0);
 $('vertexInfo').textContent='MESHES: '+meshes.length+' · TRIANGLES: '+Math.round(triangles).toLocaleString();
 if($('showModelEdges')?.checked){model.traverse(o=>{if(o.isMesh){const edge=new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry,28),new THREE.LineBasicMaterial({color:0x14232d,transparent:true,opacity:.75}));edge.userData.edgeOverlay=true;o.add(edge);}})}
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
$('resetView').addEventListener('click',()=>{if(model&&initialModelTransform){model.position.copy(initialModelTransform.position);model.rotation.copy(initialModelTransform.rotation);model.scale.copy(initialModelTransform.scale);model.updateMatrixWorld(true);transform.setMode('translate');}const target=model?new THREE.Box3().setFromObject(model).getCenter(new THREE.Vector3()):new THREE.Vector3(0,0,0);controls.target.copy(target);camera.position.set(target.x+5,target.y+3.5,target.z+6);controls.update()});
$('moveModel').addEventListener('click',()=>{if(model)transform.setMode('translate')});
$('rotateModel').addEventListener('click',()=>{if(model)transform.setMode('rotate')});
$('scaleModel').addEventListener('click',()=>{if(model)transform.setMode('scale')});
$('resetModel').addEventListener('click',()=>{if(model&&initialModelTransform){model.position.copy(initialModelTransform.position);model.rotation.copy(initialModelTransform.rotation);model.scale.copy(initialModelTransform.scale);model.updateMatrixWorld(true);transform.setMode('translate');}});
$('clearModel').addEventListener('click',clearModel);
$('wireframe').addEventListener('click',()=>{wire=!wire;$('wireframe').textContent='WIREFRAME: '+(wire?'ON':'OFF');model?.traverse(o=>{if(o.isMesh){if(Array.isArray(o.material))o.material.forEach(m=>m.wireframe=wire);else o.material.wireframe=wire}})});
function setToggle(id,objects){const el=$(id);if(!el)return;el.addEventListener('change',()=>objects().forEach(o=>{if(o)o.visible=el.checked;}));}
setToggle('showGrid',()=>[grid]);
setToggle('showAxes',()=>[axes]);
setToggle('showAxisLabels',()=>axisLabelSprites);
setToggle('showVolumeField',()=>cfd3dGroup?.children.filter(o=>o.name==='volume-samples')||[]);
setToggle('showStreamlines',()=>cfd3dGroup?.children.filter(o=>o.name==='streamline-paths')||[]);
setToggle('showFlowParticles',()=>cfd3dGroup?.children.filter(o=>o.name==='flow-particles')||[]);
setToggle('showSurfaceMarkers',()=>cfd3dGroup?.children.filter(o=>o.name==='surface-markers')||[]);
setToggle('showSurfaceHeatmap',()=>[surfaceHeatmapGroup]);
setToggle('showModelEdges',()=>model?[...(()=>{const a=[];model.traverse(o=>{if(o.userData.edgeOverlay)a.push(o)});return a;})()]:[]);
$('showModelEdges')?.addEventListener('change',e=>model?.traverse(o=>{if(o.userData.edgeOverlay)o.visible=e.target.checked;}));
$('showSurfaceHeatmap')?.addEventListener('change',e=>{if(surfaceHeatmapGroup)surfaceHeatmapGroup.visible=e.target.checked;});
$('solver3dField')?.addEventListener('change',()=>{if(last3DResult&&last3DDomain){const d=render3DField(last3DResult,last3DDomain);$('heatmapReadout').textContent=d.heatmapCoverage+'% surface samples · '+(d.fieldMode==='pressure'?'relative pressure':'velocity magnitude');}});
$('speed').addEventListener('input',e=>$('speedValue').textContent=e.target.value+' m/s');
$('flow3dSpeed')?.addEventListener('input',e=>{ $('flow3dSpeedValue').textContent=e.target.value+' m/s'; flow3D.setSpeed(e.target.value); });
$('start3DFlow')?.addEventListener('click',()=>{ try { const result=flow3D.start(); flow3D.setSpeed($('flow3dSpeed').value); $('flow3dStatus').textContent='RUNNING · 3D FIELD ACTIVE'; $('flow3dInfo').textContent='Generated '+result.lines+' three-dimensional streamlines around the imported model envelope, with animated tracer particles. Equivalent-sphere approximation; not mesh-resolved CFD.'; $('start3DFlow').disabled=true; $('stop3DFlow').disabled=false; } catch(error) { $('flow3dStatus').textContent='CANNOT START'; $('flow3dInfo').textContent=error.message; } });
$('stop3DFlow')?.addEventListener('click',()=>{ flow3D.clear(); $('flow3dStatus').textContent='STOPPED'; $('flow3dInfo').textContent='3D flow preview stopped. Import or adjust a model, then start a new preview.'; $('start3DFlow').disabled=false; $('stop3DFlow').disabled=true; });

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

let cfd3dWorker=null,cfd3dStartedAt=0,cfd3dGroup=null,last3DResult=null,last3DDomain=null;
function disposeVisualGroup(group){if(!group)return;scene.remove(group);group.traverse(o=>{o.geometry?.dispose();if(o.material){if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose();}});}
function clearSurfaceHeatmap(){disposeVisualGroup(surfaceHeatmapGroup);surfaceHeatmapGroup=null;}
function clear3DField(){
 last3DResult=null;last3DDomain=null;
 disposeVisualGroup(cfd3dGroup);cfd3dGroup=null;clearSurfaceHeatmap();
}
function build3DMeshInput(nx,ny,nz){
 if(!model)throw new Error('Import an STL or OBJ model before running the 3D CFD prototype.');
 model.updateMatrixWorld(true);
 const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3());
 const span=Math.max(size.x,size.y,size.z,.5);
 const domain={min:[box.min.x-span*1.25,box.min.y-span*.85,box.min.z-span*.85],max:[box.max.x+span*2.5,box.max.y+span*.85,box.max.z+span*.85]};
 const extent=domain.max.map((v,i)=>v-domain.min[i]);
 const triangles=[],v=new THREE.Vector3();
 let triangleCount=0;
 model.traverse(obj=>{if(obj.isMesh){const g=obj.geometry;if(!g.attributes.position)return;triangleCount+=g.index?g.index.count/3:g.attributes.position.count/3;}});
 const stride=1;
 model.traverse(obj=>{
  if(!obj.isMesh||!obj.geometry.attributes.position)return;
  const g=obj.geometry,pos=g.attributes.position,index=g.index,triCount=index?index.count/3:pos.count/3;
  for(let t=0;t<triCount;t+=stride){
   const tri=[];
   for(let k=0;k<3;k++){
    const vi=index?index.getX(t*3+k):t*3+k;
    v.fromBufferAttribute(pos,vi).applyMatrix4(obj.matrixWorld);
    tri.push([
     (v.x-domain.min[0])/extent[0],
     (v.y-domain.min[1])/extent[1],
     (v.z-domain.min[2])/extent[2]
    ]);
   }
   triangles.push(tri);
  }
 });
 if(triangles.length<4)throw new Error('The imported mesh has too few triangles for voxelisation.');
 return {triangles,bounds:{min:[0,0,0],max:[1,1,1]},domain};
}
function heatColour(value,min,max){const t=THREE.MathUtils.clamp((value-min)/Math.max(max-min,1e-9),0,1);const c=new THREE.Color();c.setHSL(.66*(1-t),.98,.5);return c;}
function fieldRange(values,solid){let min=Infinity,max=-Infinity;for(let i=0;i<values.length;i++)if(!solid[i]&&Number.isFinite(values[i])){min=Math.min(min,values[i]);max=Math.max(max,values[i]);}if(!Number.isFinite(min)){min=0;max=1;}if(max-min<1e-9)max=min+1e-9;return {min,max};}
function nearestFluidSample(px,py,pz,r,domain,values){const {nx,ny,nz,solid}=r,ex=domain.max.map((v,i)=>v-domain.min[i]),at=(x,y,z)=>(z*ny+y)*nx+x,gx=Math.round((px-domain.min[0])/ex[0]*nx-.5),gy=Math.round((py-domain.min[1])/ex[1]*ny-.5),gz=Math.round((pz-domain.min[2])/ex[2]*nz-.5);for(let radius=1;radius<=7;radius++){let sum=0,wSum=0;for(let dz=-radius;dz<=radius;dz++)for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){if(Math.max(Math.abs(dx),Math.abs(dy),Math.abs(dz))!==radius)continue;const x=gx+dx,y=gy+dy,z=gz+dz;if(x<1||x>=nx-1||y<1||y>=ny-1||z<1||z>=nz-1)continue;const i=at(x,y,z);if(solid[i]||!Number.isFinite(values[i]))continue;const w=1/(.25+dx*dx+dy*dy+dz*dz);sum+=values[i]*w;wSum+=w;}if(wSum)return {value:sum/wSum};}return null;}
function renderSurfaceHeatmap(r,domain,mode){clearSurfaceHeatmap();if(!model)return {vertices:0,covered:0};const values=mode==='pressure'?r.pressure:r.speed,range=fieldRange(values,r.solid),group=new THREE.Group();group.name='surface-heatmap';surfaceHeatmapGroup=group;const color=new THREE.Color(),p=new THREE.Vector3(),normal=new THREE.Vector3();let vertices=0,covered=0;model.updateMatrixWorld(true);model.traverse(obj=>{if(!obj.isMesh||!obj.geometry?.attributes?.position)return;const geo=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone(),pos=geo.attributes.position,norm=geo.attributes.normal,cols=new Float32Array(pos.count*3),arr=pos.array;for(let v=0;v<pos.count;v++){p.fromBufferAttribute(pos,v).applyMatrix4(obj.matrixWorld);const sm=nearestFluidSample(p.x,p.y,p.z,r,domain,values),val=sm?sm.value:range.min;color.copy(heatColour(val,range.min,range.max));cols[v*3]=color.r;cols[v*3+1]=color.g;cols[v*3+2]=color.b;vertices++;if(sm)covered++;if(norm){normal.fromBufferAttribute(norm,v);arr[v*3]+=normal.x*.0015;arr[v*3+1]+=normal.y*.0015;arr[v*3+2]+=normal.z*.0015;}}geo.setAttribute('color',new THREE.BufferAttribute(cols,3));geo.computeVertexNormals();const overlay=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,depthWrite:true,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));overlay.matrixAutoUpdate=false;overlay.matrix.copy(obj.matrixWorld);overlay.matrixWorldNeedsUpdate=true;overlay.renderOrder=4;overlay.frustumCulled=false;group.add(overlay);});scene.add(group);group.visible=$('showSurfaceHeatmap')?.checked!==false;return {vertices,covered};}
function render3DField(r,domain){disposeVisualGroup(cfd3dGroup);const mode=$('solver3dField')?.value||'speed',group=new THREE.Group();group.name='D3Q19 3D visualisation';cfd3dGroup=group;const {nx,ny,nz,speed,ux,uy,uz,solid}=r,ex=domain.max.map((v,i)=>v-domain.min[i]),at=(x,y,z)=>(z*ny+y)*nx+x,values=mode==='pressure'?r.pressure:speed,range=fieldRange(values,solid),radius=Math.min(ex[0]/nx,ex[1]/ny,ex[2]/nz)*.19;
const total=solid.reduce((n,v)=>n+(v?0:1),0),dots=new THREE.InstancedMesh(new THREE.SphereGeometry(radius,8,6),new THREE.MeshStandardMaterial({vertexColors:true}),Math.max(1,total)),dummy=new THREE.Object3D();dots.name='volume-samples';let count=0;
for(let z=1;z<nz-1;z++)for(let y=1;y<ny-1;y++)for(let x=1;x<nx-1;x++){const i=at(x,y,z);if(solid[i])continue;dummy.position.set(domain.min[0]+(x+.5)/nx*ex[0],domain.min[1]+(y+.5)/ny*ex[1],domain.min[2]+(z+.5)/nz*ex[2]);dummy.updateMatrix();dots.setMatrixAt(count,dummy.matrix);dots.setColorAt(count,heatColour(values[i],range.min,range.max));count++;}dots.count=count;dots.instanceMatrix.needsUpdate=true;if(dots.instanceColor)dots.instanceColor.needsUpdate=true;group.add(dots);dots.visible=$('showVolumeField')?.checked!==false;
const lines=new THREE.Group();lines.name='streamline-paths';group.add(lines);const particleP=[],particleC=[];const sample=(gx,gy,gz)=>{const x=Math.round(gx),y=Math.round(gy),z=Math.round(gz);if(x<1||x>=nx-1||y<1||y>=ny-1||z<1||z>=nz-1)return null;const i=at(x,y,z);return solid[i]?null:{u:ux[i],v:uy[i],w:uz[i],s:speed[i],value:values[i]};},world=(x,y,z)=>new THREE.Vector3(domain.min[0]+(x+.5)/nx*ex[0],domain.min[1]+(y+.5)/ny*ex[1],domain.min[2]+(z+.5)/nz*ex[2]);let lineCount=0;
for(let sy=2;sy<ny-2;sy+=2)for(let sz=2;sz<nz-2;sz+=2){let x=1.25,y=sy,z=sz;const pts=[],cols=[];for(let step=0;step<nx*3;step++){const a=sample(x,y,z);if(!a||a.s<1e-5)break;const m=Math.max(a.s,1e-6),b=sample(x+a.u/m*.22,y+a.v/m*.22,z+a.w/m*.22)||a,mb=Math.max(b.s,1e-6),p=world(x,y,z),c=heatColour(b.value,range.min,range.max);pts.push(p.x,p.y,p.z);cols.push(c.r,c.g,c.b);if(step%5===0){particleP.push(p.x,p.y,p.z);particleC.push(c.r,c.g,c.b);}x+=b.u/mb*.45;y+=b.v/mb*.45;z+=b.w/mb*.45;if(x>=nx-2||y<=1||y>=ny-2||z<=1||z>=nz-2)break;}if(pts.length>=6){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));const line=new THREE.Line(g,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.95}));line.frustumCulled=false;lines.add(line);lineCount++;}}lines.visible=$('showStreamlines')?.checked!==false;
const balls=new THREE.InstancedMesh(new THREE.SphereGeometry(radius*1.4,8,6),new THREE.MeshBasicMaterial({vertexColors:true}),Math.max(1,particleP.length/3)),bd=new THREE.Object3D();for(let i=0;i<particleP.length/3;i++){bd.position.set(particleP[i*3],particleP[i*3+1],particleP[i*3+2]);bd.updateMatrix();balls.setMatrixAt(i,bd.matrix);balls.setColorAt(i,new THREE.Color(particleC[i*3],particleC[i*3+1],particleC[i*3+2]));}balls.count=particleP.length/3;balls.instanceMatrix.needsUpdate=true;if(balls.instanceColor)balls.instanceColor.needsUpdate=true;balls.name='flow-particles';balls.visible=$('showFlowParticles')?.checked!==false;group.add(balls);
const sp=[],sc=[],sd=new THREE.Object3D();model?.updateMatrixWorld(true);model?.traverse(o=>{if(!o.isMesh||!o.geometry?.attributes?.position)return;const pos=o.geometry.attributes.position,step=Math.max(1,Math.floor(pos.count/1800)),v=new THREE.Vector3();for(let j=0;j<pos.count;j+=step){v.fromBufferAttribute(pos,j).applyMatrix4(o.matrixWorld);const q=nearestFluidSample(v.x,v.y,v.z,r,domain,values);if(q){const c=heatColour(q.value,range.min,range.max);sp.push(v.x,v.y,v.z);sc.push(c.r,c.g,c.b);}}});const markers=new THREE.InstancedMesh(new THREE.SphereGeometry(radius*1.9,8,6),new THREE.MeshBasicMaterial({vertexColors:true}),Math.max(1,sp.length/3));for(let i=0;i<sp.length/3;i++){sd.position.set(sp[i*3],sp[i*3+1],sp[i*3+2]);sd.updateMatrix();markers.setMatrixAt(i,sd.matrix);markers.setColorAt(i,new THREE.Color(sc[i*3],sc[i*3+1],sc[i*3+2]));}markers.count=sp.length/3;markers.instanceMatrix.needsUpdate=true;if(markers.instanceColor)markers.instanceColor.needsUpdate=true;markers.name='surface-markers';markers.visible=$('showSurfaceMarkers')?.checked!==false;group.add(markers);
scene.add(group);const heat=renderSurfaceHeatmap(r,domain,mode);return {points:count,streamlines:lineCount,flowParticles:particleP.length/3,surfaceMarkers:sp.length/3,heatmapVertices:heat.vertices,heatmapCoverage:heat.vertices?Math.round(heat.covered/heat.vertices*100):0,fieldMode:mode};}

const solverCanvas=$('solverCanvas');
let solverAnimationFrame=0,solverVisual=null;
function drawSolverField(result){
  if(!solverCanvas)return;
  const {nx,ny,speed,ux,uy,solid,maxSpeed}=result;
  solverCanvas.width=nx;solverCanvas.height=ny;
  const ctx=solverCanvas.getContext('2d'),image=ctx.createImageData(nx,ny);
  const stops=[[9,30,54],[38,190,126],[255,75,67]];
  const mix=(a,b,t)=>a+(b-a)*t;
  for(let i=0;i<nx*ny;i++){
    const p=i*4;
    if(solid[i]){image.data[p]=196;image.data[p+1]=211;image.data[p+2]=222;image.data[p+3]=255;continue;}
    const t=Math.max(0,Math.min(1,speed[i]/Math.max(maxSpeed,.00001)));
    const seg=t<.5?0:1,k=t<.5?t*2:(t-.5)*2,a=stops[seg],b=stops[seg+1];
    image.data[p]=mix(a[0],b[0],k);image.data[p+1]=mix(a[1],b[1],k);image.data[p+2]=mix(a[2],b[2],k);image.data[p+3]=255;
  }
  const particles=Array.from({length:150},(_,i)=>({x:2+(i%3),y:2+(i*37%(ny-4))}));
  solverVisual={result,image,particles};
  if(solverAnimationFrame)cancelAnimationFrame(solverAnimationFrame);
  const draw=()=>{
    if(!solverVisual)return;
    ctx.putImageData(solverVisual.image,0,0);
    ctx.strokeStyle='rgba(245,250,255,.82)';ctx.fillStyle='rgba(245,250,255,.82)';ctx.lineWidth=.75;
    for(let y=7;y<ny-5;y+=9)for(let x=9;x<nx-8;x+=10){
      const i=y*nx+x;if(solid[i])continue;
      const dx=ux[i]/Math.max(maxSpeed,.00001)*4,dy=uy[i]/Math.max(maxSpeed,.00001)*4;
      if(Math.hypot(dx,dy)<.5)continue;
      const ex=x+dx,ey=y-dy;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(ex,ey);ctx.stroke();
      const angle=Math.atan2(-dy,dx),head=1.7;ctx.beginPath();ctx.moveTo(ex,ey);ctx.lineTo(ex-head*Math.cos(angle-.55),ey-head*Math.sin(angle-.55));ctx.lineTo(ex-head*Math.cos(angle+.55),ey-head*Math.sin(angle+.55));ctx.closePath();ctx.fill();
    }
    ctx.fillStyle='rgba(255,255,255,.96)';
    for(const p of particles){
      const x=Math.max(1,Math.min(nx-2,Math.round(p.x))),y=Math.max(1,Math.min(ny-2,Math.round(p.y))),i=y*nx+x;
      if(solid[i]){p.x=2;p.y=2+Math.random()*(ny-4);continue;}
      ctx.beginPath();ctx.arc(p.x,p.y,1.05,0,Math.PI*2);ctx.fill();
      p.x+=Math.max(.12,ux[i]*15);p.y-=uy[i]*15;
      if(p.x>nx-2){p.x=2;p.y=2+Math.random()*(ny-4);}
    }
    solverAnimationFrame=requestAnimationFrame(draw);
  };
  draw();
}
function buildModelMask(nx,ny){
 if(!model)throw new Error('Import an STL or OBJ model before running the imported-model test.');
 const points=[];
 model.updateMatrixWorld(true);
 const plane=$('projectionPlane')?.value||'xz';
 // Large STL files can contain hundreds of thousands of triangle vertices.
 // Sampling bounds the work done synchronously on the UI thread.
 const MAX_POINTS=16000;
 let remaining=MAX_POINTS;
 model.traverse(obj=>{
  if(!obj.isMesh||remaining<=0)return;
  const pos=obj.geometry?.attributes?.position;if(!pos)return;
  const stride=Math.max(1,Math.ceil(pos.count/remaining));
  const v=new THREE.Vector3();
  for(let i=0;i<pos.count&&remaining>0;i+=stride){
   v.fromBufferAttribute(pos,i).applyMatrix4(obj.matrixWorld);
   points.push(plane==='xy'?[v.x,v.y]:plane==='zy'?[v.z,v.y]:[v.x,v.z]);
   remaining--;
  }
 });
 if(points.length<3)throw new Error('The imported model does not contain enough mesh vertices for a 2D projection.');
 points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
 const lower=[];for(const p of points){while(lower.length>=2&&cross(lower.at(-2),lower.at(-1),p)<=0)lower.pop();lower.push(p);}
 const upper=[];for(let i=points.length-1;i>=0;i--){const p=points[i];while(upper.length>=2&&cross(upper.at(-2),upper.at(-1),p)<=0)upper.pop();upper.push(p);}
 let hull=lower.slice(0,-1).concat(upper.slice(0,-1));
 if(hull.length<3)throw new Error('The selected projection is too flat to create a 2D obstacle. Try a different projection plane.');
 // Cap polygon complexity so rasterising the silhouette stays quick.
 if(hull.length>256){const sampled=[];for(let i=0;i<256;i++)sampled.push(hull[Math.floor(i*hull.length/256)]);hull=sampled;}
 let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
 for(const p of hull){minX=Math.min(minX,p[0]);maxX=Math.max(maxX,p[0]);minZ=Math.min(minZ,p[1]);maxZ=Math.max(maxZ,p[1]);}
 const spanX=Math.max(maxX-minX,1e-6),spanZ=Math.max(maxZ-minZ,1e-6);
 const poly=hull.map(([x,z])=>[Math.round(nx*(.5+(x-(minX+maxX)/2)/spanX*.24)),Math.round(ny*(.5+(z-(minZ+maxZ)/2)/spanZ*.24))]);
 const mask=new Uint8Array(nx*ny);
 for(let y=1;y<ny-1;y++)for(let x=0;x<nx;x++){
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
   const [xi,yi]=poly[i],[xj,yj]=poly[j];
   if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))inside=!inside;
  }
  if(inside)mask[y*nx+x]=1;
 }
 if(!mask.some(Boolean))throw new Error('The selected projection produced an empty obstacle. Try another projection plane.');
 return Array.from(mask);
}
$('solverRe')?.addEventListener('input',e=>$('solverReValue').textContent=e.target.value);
$('solverSpeed')?.addEventListener('input',e=>$('solverSpeedValue').textContent=e.target.value+' m/s');
$('solverObstacle')?.addEventListener('change',()=>{const isModel=$('solverObstacle').value==='model';$('runSolver').textContent=isModel?'RUN IMPORTED MODEL TEST ↗':'RUN 2D SIMULATION ↗';});
$('runSolver')?.addEventListener('click',()=>{
  const obstacle=$('solverObstacle').value;
  if(!window.Worker){$('solverStatus').textContent='WORKERS NOT SUPPORTED';$('solverInfo').textContent='This browser does not support background workers. Try a current version of Chrome, Edge or Firefox.';return;}
  if(obstacle==='model'&&!model){$('solverStatus').textContent='LOAD A MODEL FIRST';$('solverInfo').textContent='Import an STL or OBJ model in the 3D inspector before selecting its projected silhouette.';return;}
  // Prepare the mask before disabling controls, and surface any projection errors.
  let mask=null;
  try{if(obstacle==='model'){ $('solverStatus').textContent='PREPARING MODEL';$('solverInfo').textContent='Projecting the imported mesh into a bounded 2D silhouette…';mask=buildModelMask(220,100);}}
  catch(error){$('solverStatus').textContent='MODEL PROJECTION ERROR';$('solverInfo').textContent=error?.message||'Could not create a 2D projection from this model.';return;}
  solverWorker?.terminate();solverWorker=null;
  try{solverWorker=new Worker(new URL('./cfd-worker.js',import.meta.url),{type:'module'});}
  catch(error){$('solverStatus').textContent='WORKER START ERROR';$('solverInfo').textContent='Could not start the numerical worker: '+(error?.message||'unknown browser error');return;}
  const worker=solverWorker;
  solverStartedAt=performance.now();
  $('runSolver').disabled=true;$('cancelSolver').hidden=false;
  $('solverStatus').textContent='INITIALISING';$('solverProgressBar').style.width='0%';
  $('solverProgressText').textContent='Preparing numerical grid';$('solverProgressPct').textContent='0%';
  $('solverInfo').textContent='Calculating a 2D D2Q9 lattice-Boltzmann flow field…';
  const finish=()=>{if(solverWorker===worker){worker.terminate();solverWorker=null;}$('runSolver').disabled=false;$('cancelSolver').hidden=true;};
  worker.onmessage=event=>{
    const message=event.data;
    if(message.type==='progress'){
      $('solverStatus').textContent='RUNNING · '+message.step+'/'+message.total;
      $('solverProgressText').textContent='Collision and streaming steps';
      $('solverProgressPct').textContent=message.percent+'%';
      $('solverProgressBar').style.width=message.percent+'%';
    }else if(message.type==='result'){
      try{
       const r=message.result,elapsed=((performance.now()-solverStartedAt)/1000).toFixed(2);
       drawSolverField(r);
       $('solverMaxVelocity').textContent=r.maxSpeed.toFixed(4);
       $('solverInletSpeed').textContent=r.flowSpeed+' m/s';
       $('solverMeanPressure').textContent=r.meanPressure.toExponential(3);
       $('solverRuntime').textContent=elapsed+' s';
       $('solverStatus').textContent='COMPLETE · FIELD COMPUTED';
       $('solverProgressText').textContent='Simulation complete';
       $('solverProgressPct').textContent='100%';$('solverProgressBar').style.width='100%';
       $('solverInfo').textContent='Completed '+r.steps.toLocaleString()+' iterations at Re = '+r.reynolds+' with '+r.flowSpeed+' m/s inlet speed using '+r.obstacle+'. Animated tracers and arrows show the computed 2D velocity field. This is a simplified projection, not 3D CFD.';
      }catch(error){$('solverStatus').textContent='DISPLAY ERROR';$('solverInfo').textContent=error?.message||'Could not display the computed field.';}
      finish();
    }else if(message.type==='error'){
      $('solverStatus').textContent='SOLVER ERROR';$('solverInfo').textContent=message.message||'The solver reported an unknown error.';finish();
    }
  };
  worker.onerror=event=>{
    $('solverStatus').textContent='WORKER ERROR';$('solverInfo').textContent='The numerical worker failed: '+(event.message||'check browser console for details.');
    finish();
  };
  worker.onmessageerror=()=>{$('solverStatus').textContent='WORKER MESSAGE ERROR';$('solverInfo').textContent='The worker returned data the page could not read.';finish();};
  try{worker.postMessage({type:'run',options:{obstacle,reynolds:Number($('solverRe').value),flowSpeed:Number($('solverSpeed')?.value||$('speed').value),steps:Number($('solverSteps').value),nx:220,ny:100,mask}});}
  catch(error){$('solverStatus').textContent='START ERROR';$('solverInfo').textContent=error?.message||'Could not send the simulation to the worker.';finish();}
});
$('cancelSolver')?.addEventListener('click',()=>{
  solverWorker?.terminate();solverWorker=null;
  $('solverStatus').textContent='STOPPED';$('solverInfo').textContent='Simulation stopped by user.';
  $('runSolver').disabled=false;$('cancelSolver').hidden=true;
});

$('solver3dRe')?.addEventListener('input',e=>$('solver3dReValue').textContent=e.target.value);
$('solver3dField')?.addEventListener('change',()=>{if(last3DResult&&last3DDomain){const d=render3DField(last3DResult,last3DDomain);$('heatmapReadout').textContent=d.heatmapCoverage+'% surface samples · '+(d.fieldMode==='pressure'?'relative pressure':'velocity magnitude');}});
$('solver3dSpeed')?.addEventListener('input',e=>$('solver3dSpeedValue').textContent=e.target.value+' m/s');
function selectSolverTab(mode){const is3D=mode==='3d';$('tab2D').classList.toggle('active',!is3D);$('tab3D').classList.toggle('active',is3D);$('tab2D').setAttribute('aria-selected',String(!is3D));$('tab3D').setAttribute('aria-selected',String(is3D));$('workspace2D').classList.toggle('active',!is3D);$('workspace3D').classList.toggle('active',is3D);$('workspace2D').hidden=is3D;$('workspace3D').hidden=!is3D;}
$('tab2D')?.addEventListener('click',()=>selectSolverTab('2d'));
$('tab3D')?.addEventListener('click',()=>selectSolverTab('3d'));
$('runSolver3D')?.addEventListener('click',()=>{
 if(!window.Worker){$('solver3dStatus').textContent='WORKERS NOT SUPPORTED';$('solver3dInfo').textContent='This browser does not support module workers. Use a current Chrome, Edge or Firefox browser.';return;}
 if(!model){$('solver3dStatus').textContent='IMPORT A MODEL FIRST';$('solver3dInfo').textContent='Import a closed STL or OBJ mesh in the 3D inspector before starting the 3D mesh simulation.';return;}
 const res=Number($('solver3dResolution').value);
 const dims=res===48?{nx:48,ny:32,nz:32}:res===80?{nx:80,ny:48,nz:48}:res===96?{nx:96,ny:56,nz:56}:{nx:64,ny:40,nz:40};
 let input;
 try{input=build3DMeshInput(dims.nx,dims.ny,dims.nz);}
 catch(error){$('solver3dStatus').textContent='GEOMETRY PREPARATION ERROR';$('solver3dInfo').textContent=error?.message||'Could not prepare imported mesh.';return;}
 cfd3dWorker?.terminate();cfd3dWorker=null;
 try{cfd3dWorker=new Worker(new URL('./cfd-3d-worker.js',import.meta.url),{type:'module'});}
 catch(error){$('solver3dStatus').textContent='WORKER START ERROR';$('solver3dInfo').textContent=error?.message||'Could not start 3D solver worker.';return;}
 const worker=cfd3dWorker,domain=input.domain;
 cfd3dStartedAt=performance.now();
 $('runSolver3D').disabled=true;$('cancelSolver3D').hidden=false;
 $('solver3dStatus').textContent='INITIALISING D3Q19';
 $('solver3dProgressText').textContent='Voxelising imported surface and preparing 3D grid';
 $('solver3dProgressBar').style.width='0%';
 $('solver3dInfo').textContent='Preparing '+input.triangles.length.toLocaleString()+' sampled mesh triangles for 3D voxelisation. Flow direction is +X.';
 const finish=()=>{if(cfd3dWorker===worker){worker.terminate();cfd3dWorker=null;}$('runSolver3D').disabled=false;$('cancelSolver3D').hidden=true;};
 worker.onmessage=event=>{
  const message=event.data;
  if(message.type==='progress'){
   $('solver3dStatus').textContent='SOLVING · '+message.step+'/'+message.total;
   $('solver3dProgressText').textContent='D3Q19 collision and streaming · '+message.percent+'%';
   $('solver3dProgressBar').style.width=message.percent+'%';
  }else if(message.type==='result'){
   try{
    const r=message.result,elapsed=((performance.now()-cfd3dStartedAt)/1000).toFixed(2);
    last3DResult=r;last3DDomain=domain;const display=render3DField(r,domain);
    let modelCells=0;
    for(let z=1;z<r.nz-1;z++)for(let y=1;y<r.ny-1;y++)for(let x=1;x<r.nx-1;x++)if(r.solid[(z*r.ny+y)*r.nx+x])modelCells++;
    $('solver3dPeak').textContent=r.maxSpeed.toFixed(4);
    $('solver3dMean').textContent=r.meanSpeed.toFixed(4);
    $('solver3dPressure').textContent=r.meanPressure.toExponential(3);
    $('solver3dCells').textContent=modelCells.toLocaleString();
    $('solver3dRuntime').textContent=elapsed+' s';
    $('solver3dStatus').textContent='COMPLETE · 3D FIELD COMPUTED';
    $('solver3dProgressText').textContent='Simulation complete · '+display.points.toLocaleString()+' field spheres · '+display.streamlines.toLocaleString()+' streamlines · '+display.surfaceMarkers.toLocaleString()+' model markers';
    $('heatmapReadout').textContent=display.heatmapCoverage+'% surface samples · '+(display.fieldMode==='pressure'?'relative pressure':'velocity magnitude');
    $('solver3dProgressBar').style.width='100%';
    $('solver3dInfo').textContent='D3Q19 BGK completed '+r.steps.toLocaleString()+' iterations on '+r.nx+' × '+r.ny+' × '+r.nz+' cells at Re '+r.reynolds+'. Rendered '+display.points.toLocaleString()+' field spheres, '+display.streamlines.toLocaleString()+' streamlines, '+display.flowParticles.toLocaleString()+' tracer balls and '+display.surfaceMarkers.toLocaleString()+' model surface markers. Heatmap coverage: '+display.heatmapCoverage+'% of mesh vertices. Peak/mean velocities are lattice units, not calibrated m/s. '+(modelCells?'The imported surface produced '+modelCells.toLocaleString()+' solid voxels.':'WARNING: no interior solid voxels were detected; this mesh may be open or non-watertight, so the run behaved like an empty channel.')+' This prototype has no turbulence closure or validated aerodynamic force coefficients. '+(r.invalidCells?'The solver skipped '+r.invalidCells+' cells with invalid density.':'No invalid-density cells were reported.');
   }catch(error){$('solver3dStatus').textContent='DISPLAY ERROR';$('solver3dInfo').textContent=error?.message||'Could not display the computed 3D field.';}
   finish();
  }else if(message.type==='error'){
   $('solver3dStatus').textContent='SOLVER ERROR';$('solver3dInfo').textContent=message.message||'The 3D solver failed.';finish();
  }
 };
 worker.onerror=event=>{$('solver3dStatus').textContent='WORKER ERROR';$('solver3dInfo').textContent='The 3D worker failed: '+(event.message||'check browser console.');finish();};
 worker.onmessageerror=()=>{$('solver3dStatus').textContent='WORKER MESSAGE ERROR';$('solver3dInfo').textContent='The browser could not read the 3D solver result.';finish();};
 try{
  worker.postMessage({type:'run3d',options:{...dims,steps:Number($('solver3dSteps').value),reynolds:Number($('solver3dRe').value),inletSpeed:Number($('solver3dSpeed').value),triangles:input.triangles,bounds:input.bounds}});
 }catch(error){$('solver3dStatus').textContent='START ERROR';$('solver3dInfo').textContent=error?.message||'Could not send the mesh to the 3D solver.';finish();}
});
$('cancelSolver3D')?.addEventListener('click',()=>{
 cfd3dWorker?.terminate();cfd3dWorker=null;
 $('solver3dStatus').textContent='STOPPED';$('solver3dInfo').textContent='3D simulation stopped by user.';
 $('runSolver3D').disabled=false;$('cancelSolver3D').hidden=true;
});
