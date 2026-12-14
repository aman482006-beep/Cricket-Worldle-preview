import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.161.0/examples/jsm/controls/OrbitControls.js';

export function createTower3D(container, { onSelectFloor = () => {} } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#07120f');
  scene.fog = new THREE.Fog('#07120f', 22, 58);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(19, 14, 23);

  const renderer = new THREE.WebGLRenderer({ antialias:true, alpha:false, powerPreference:'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.domElement.className = 'tower-3d-canvas';
  renderer.domElement.setAttribute('aria-label','Interactive 3D model of a twenty-level residential tower');
  container.append(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = .075;
  controls.minDistance = 12;
  controls.maxDistance = 39;
  controls.maxPolarAngle = Math.PI * .48;
  controls.target.set(0, 8, 0);
  controls.rotateSpeed = .65;
  controls.zoomSpeed = .8;

  scene.add(new THREE.HemisphereLight(0xddeee5,0x16211d,2.1));
  const key = new THREE.DirectionalLight(0xffd5a1,3.2); key.position.set(-10,22,12); scene.add(key);
  const rim = new THREE.DirectionalLight(0x62dcb0,2.1); rim.position.set(12,13,-12); scene.add(rim);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(100,100),new THREE.MeshStandardMaterial({color:'#0b1713',roughness:.94}));
  ground.rotation.x=-Math.PI/2; ground.position.y=-.08; scene.add(ground);

  const tower = new THREE.Group(); scene.add(tower);
  const glassMat = new THREE.MeshPhysicalMaterial({color:'#233e3b',metalness:.48,roughness:.2,transparent:true,opacity:.82,clearcoat:.7});
  const darkMat = new THREE.MeshStandardMaterial({color:'#172622',metalness:.55,roughness:.3});
  const goldMat = new THREE.MeshStandardMaterial({color:'#b89a69',metalness:.75,roughness:.25});
  const slabMat = new THREE.MeshStandardMaterial({color:'#b7b3a5',metalness:.25,roughness:.42});
  const selectedMat = new THREE.MeshStandardMaterial({color:'#19c99a',emissive:'#075d43',emissiveIntensity:.6,metalness:.3,roughness:.24});
  const floors=[];
  const width=5.5, depth=4.6, floorH=.78, baseY=1.15;
  const slabGeo=new THREE.BoxGeometry(width,.105,depth);
  const shellGeo=new THREE.BoxGeometry(width-.16,floorH-.12,depth-.16);
  const windowGeo=new THREE.BoxGeometry(.055,.5,.018);
  const railGeo=new THREE.BoxGeometry(width+.12,.055,depth+.12);

  for(let level=1;level<=20;level++){
    const group=new THREE.Group();group.userData.floor=level;
    const y=baseY+(level-.5)*floorH;
    const taper=1-(level/20)*.13;
    const slab=new THREE.Mesh(slabGeo,slabMat);slab.position.y=y;group.add(slab);
    const shell=new THREE.Mesh(shellGeo,glassMat.clone());shell.material.color.set(level===6?'#37665c':'#233e3b');
    shell.scale.set(taper,1,taper);shell.position.y=y+.38;group.add(shell);
    const balcony=new THREE.Mesh(railGeo,new THREE.MeshStandardMaterial({color:level===6?'#d2b47c':'#7c958a',metalness:.72,roughness:.28}));
    balcony.scale.set(taper,1,taper);balcony.position.y=y+.69;group.add(balcony);
    for(let k=0;k<8;k++){
      const mullion=new THREE.Mesh(windowGeo,darkMat);
      mullion.position.set(-2.35+k*.67,y+.37,2.31*taper);group.add(mullion);
    }
    const floorPick=new THREE.Mesh(new THREE.BoxGeometry(width*taper,floorH,depth*taper),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));
    floorPick.position.y=y+.35;floorPick.userData.floor=level;group.add(floorPick);
    if(level===6){
      const glow=new THREE.Mesh(new THREE.BoxGeometry(width+.28,.035,depth+.28),selectedMat);
      glow.position.y=y+.76;group.add(glow);
      group.userData.highlight=glow;
    }
    tower.add(group);floors.push(group);
  }

  const podium=new THREE.Mesh(new THREE.BoxGeometry(7.4,1.2,6.5),darkMat);podium.position.y=.6;tower.add(podium);
  const crown=new THREE.Mesh(new THREE.BoxGeometry(4.9,.6,4.1),goldMat);crown.position.y=baseY+20*floorH+.25;tower.add(crown);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(5.2,.12,4.4),slabMat);roof.position.y=baseY+20*floorH+.61;tower.add(roof);
  for(let x=-3;x<=3;x+=.65){const fin=new THREE.Mesh(new THREE.BoxGeometry(.035,15,.035),goldMat);fin.position.set(x,9.5,2.34);tower.add(fin);}
  for(let i=0;i<7;i++){const ring=new THREE.Mesh(new THREE.TorusGeometry(3.2+i*.28,.018,5,80),new THREE.MeshStandardMaterial({color:'#8b9e91',metalness:.6,roughness:.4}));ring.rotation.x=Math.PI/2;ring.position.y=.04+i*.012;scene.add(ring);}

  const raycaster=new THREE.Raycaster(), pointer=new THREE.Vector2();
  let selected=6, disposed=false;
  function selectFloor(level){
    selected=Math.max(1,Math.min(20,Number(level)||6));
    floors.forEach(g=>{
      const active=g.userData.floor===selected;
      g.children.forEach(o=>{if(o.isMesh&&o.userData.floor===selected)o.material.color.set('#ffffff');});
      if(g.userData.highlight)g.userData.highlight.visible=active;
      g.scale.setScalar(active?1.012:1);
    });
    onSelectFloor(selected);
  }
  function click(event){
    const rect=renderer.domElement.getBoundingClientRect();
    pointer.set(((event.clientX-rect.left)/rect.width)*2-1,-((event.clientY-rect.top)/rect.height)*2+1);
    raycaster.setFromCamera(pointer,camera);
    const hits=raycaster.intersectObjects(tower.children,true);
    const hit=hits.find(h=>h.object.userData.floor);
    if(hit)selectFloor(hit.object.userData.floor);
  }
  renderer.domElement.addEventListener('click',click);
  const observer=new ResizeObserver(()=>{
    const w=container.clientWidth,h=container.clientHeight;if(!w||!h)return;
    camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
  });observer.observe(container);
  let frame=0;
  function animate(){if(disposed)return;controls.update();renderer.render(scene,camera);frame=requestAnimationFrame(animate);}
  animate();selectFloor(6);
  return {
    selectFloor,
    get selectedFloor(){ return selected; },
    dispose(){disposed=true;cancelAnimationFrame(frame);observer.disconnect();controls.dispose();renderer.domElement.removeEventListener('click',click);renderer.dispose();container.removeChild(renderer.domElement);}
  };
}
