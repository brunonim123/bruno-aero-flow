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