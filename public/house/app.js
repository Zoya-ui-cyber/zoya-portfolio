import { openMailbox } from './mailbox.js';
import { renderProfile, loadPortrait } from "./profile-content.js";
import { categoryBySlug, profile } from './integration-config.js';
import { language, setLanguage } from './language.js';
const detail=document.querySelector('#detail'),motionButton=document.querySelector('#motion');
const data={about:{n:'01 / 关于我',title:'About me',body:'<p>我是 Zoya，一名从空间出发、探索设计与数字体验的设计者。</p><p>中国美术学院 · 环境艺术<br>University of Edinburgh · Advanced Sustainable Design</p><p class="muted">这个房间将继续放入个人介绍与生活片段。</p>'},portfolio:{n:'02 / 空间设计',title:'Spatial Design',body:'<p>空间、公共性与日常生活。</p><ul><li>01 &nbsp; 传习学院改造<small>CRAFT ACADEMY RENOVATION · 2025</small></li><li>02 &nbsp; 新华路城市更新<small>XINHUA ROAD URBAN STUDY · 2025</small></li><li>03 &nbsp; 观鲸码头<small>WHALE WATCHING PIER · 2023</small></li><li>04 &nbsp; 浙江博物馆扩建<small>MUSEUM EXTENSION · 2022</small></li><li>05 &nbsp; 竹结构搭建<small>BAMBOO STRUCTURE · 2024</small></li><li>06 &nbsp; 所见之光<small>THE SEEN LIGHT · 2025</small></li></ul><p class="muted">项目详情页正在另行设计，完成后从这里进入。</p>'},other:{n:'03 / 数字与视觉',title:'Digital & Visual',body:'<p>界面、游戏与视觉作品。</p>'},awards:{n:'04 / 荣誉与证书',title:'Awards & credentials',body:'<h2>竞赛获奖</h2><ul><li>林风眠创作奖 · 银奖<small>中国美术学院毕业创作 · 2025</small></li><li>全国竹创赛 · 三等奖<small>2023</small></li><li>晶麒麟奖<small>证书待补充</small></li></ul><h2>资格证书</h2><ul><li>陈设设计师证书</li><li>雅思成绩证明</li></ul><p class="muted">证书原件尚未上传，之后可在这里查看大图或 PDF。</p>'}};
const toolbar=document.querySelector('#room-toolbar'),roomControls=document.querySelector('#room-controls'),toggle=document.querySelector('#directory-toggle'),photoDialog=document.querySelector('#photo-dialog');
let focusRoom=()=>{},setHover=()=>{},returnView=()=>{},adjustView=()=>{},resetCamera=()=>{},interact=()=>{},applyPortrait=()=>{},motion=!matchMedia('(prefers-reduced-motion: reduce)').matches,active=null;
data.atrium={n:'05 / 树下留言',title:'Leave a note',body:'<p>在树下，留下一句话。</p>'};
const objects={atrium:[['guestbook','树下留言簿'],['cat','和小猫打招呼']],about:[['aboutArt','墙上挂画 · 关于我'],['photo','床头相框'],['lamp','床头灯'],['contact','露台椅 · 社交媒体'],['chime','拨动风铃']],portfolio:[['mailbox','打开邮箱'],['model','建筑模型'],['computer','电脑 · 空间作品'],['books','作品书架']],other:[['game','游戏机 · 米利'],['screen','影院屏幕'],['cinemaLamp','右墙壁灯']],awards:[['trophy','奖杯'],['certificates','证书']]};
function safeHistory(url){try{history.replaceState(null,'',url)}catch{}}
function setDirectory(open){detail.hidden=!open;window.dispatchEvent(new CustomEvent('house-directory'));toggle.setAttribute('aria-expanded',String(open));toggle.textContent=open?'收起目录 −':'展开目录 +';document.body.classList.toggle('directory-open',open)}
data.about.body+='<button class=resume-download disabled>下载简历 PDF · 待上传</button>';
function fillDirectory(){document.querySelector('#detail-number').textContent=data[active].n;document.querySelector('#detail-title').textContent=data[active].title;document.querySelector('#detail-body').innerHTML=data[active].body}
function selectRoom(id){if(!data[id])return;active=id;document.body.classList.add('exploring');toolbar.hidden=false;roomControls.hidden=false;fillDirectory();setDirectory(id!=='atrium');document.querySelector('#room-caption').textContent=data[id].n;document.querySelector('#object-actions').replaceChildren(...objects[id].map(([key,label])=>{const b=document.createElement('button');b.textContent=label;b.dataset.object=key;b.onclick=()=>interact(key);return b}));focusRoom(id);document.querySelector('#reset').hidden=false;document.querySelector('#interaction-hint').textContent='拖动调整视角 · 滚轮缩放 · 点击家具探索';safeHistory('#'+id);document.querySelector('#canvas').focus({preventScroll:true})}
function reset(){active=null;setDirectory(false);returnView();document.body.classList.remove('exploring');toolbar.hidden=true;roomControls.hidden=true;document.querySelector('#reset').hidden=true;safeHistory(location.pathname)}
document.querySelectorAll('[data-room]').forEach(b=>{b.addEventListener('click',()=>selectRoom(b.dataset.room));b.addEventListener('mouseenter',()=>{if(!active)setHover(b.dataset.room)});b.addEventListener('mouseleave',()=>setHover(null));b.addEventListener('focus',()=>{if(!active)setHover(b.dataset.room)});b.addEventListener('blur',()=>setHover(null))});
document.querySelectorAll('.close,.return').forEach(b=>b.onclick=()=>{setDirectory(false);toggle.focus()});toggle.onclick=()=>setDirectory(detail.hidden);document.querySelector('.wordmark').onclick=e=>{e.preventDefault();reset()};document.querySelector('#reset').onclick=reset;document.querySelector('#back-room').onclick=reset;
document.querySelector('#turn-left').onclick=()=>adjustView(-.12,0,0);document.querySelector('#turn-right').onclick=()=>adjustView(.12,0,0);document.querySelector('#zoom-in').onclick=()=>adjustView(0,0,.13);document.querySelector('#zoom-out').onclick=()=>adjustView(0,0,-.13);document.querySelector('#view-reset').onclick=()=>resetCamera();
function updateMotion(){motionButton.textContent='动态视角：'+(motion?'开':'关');motionButton.setAttribute('aria-pressed',String(motion))}motionButton.onclick=()=>{motion=!motion;updateMotion()};updateMotion();
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('#certificate-dialog')?.open&&!photoDialog.open&&!document.querySelector('#guestbook-dialog').open&&!document.querySelector('#contact-dialog').open&&!document.querySelector('#mailbox-dialog').open){if(!detail.hidden){setDirectory(false);toggle.focus()}else if(active)reset()}});
document.querySelector('#photo-close').onclick=()=>photoDialog.close();
photoDialog.addEventListener('click',e=>{if(e.target===photoDialog){const r=photoDialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)photoDialog.close()}});
let portraitURL=null;
document.querySelector('#portrait-file').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;const note=document.querySelector('#photo-note');if(!['image/jpeg','image/png','image/webp'].includes(file.type)){note.textContent='请选择 JPG、PNG 或 WebP 图片。';return}if(file.size>20*1024*1024){note.textContent='请选择小于 20 MB 的照片。';return}const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();await applyPortrait(img);if(portraitURL)URL.revokeObjectURL(portraitURL);portraitURL=url;const preview=document.querySelector('#portrait-preview');preview.src=url;preview.hidden=false;document.querySelector('#photo-empty').hidden=true;note.textContent='已放入床头相框。照片仅留在当前预览中，重新打开文件后需重新选择。'}catch{URL.revokeObjectURL(url);note.textContent='这张图片没有成功打开，请换一张试试。'}});

document.querySelector('#contact-close').onclick=()=>document.querySelector('#contact-dialog').close();
// Persistent guestbook connected to the Next.js API.
const guestDialog = document.querySelector('#guestbook-dialog');
const guestList = document.querySelector('#guest-list');
const guestForm = document.querySelector('#guest-form');
const guestStatus = document.querySelector('#guest-status');

let notes = [];

async function loadGuestbook() {
  try {
    const response = await fetch('/api/guestbook', {
      method: 'GET',
      cache: 'no-store',
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || '无法读取留言');
    }

    notes = Array.isArray(result.notes)
      ? result.notes.map(note => ({
          id: note.id,
          name: note.name,
          body: note.message,
          createdAt: note.created_at,
        }))
      : [];

    renderNotes();
  } catch (error) {
    console.error('Guestbook load error:', error);

    guestList.replaceChildren();

    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = '暂时无法读取留言，请稍后再试。';
    guestList.append(p);
  }
}

function renderNotes() {
  guestList.replaceChildren();

  if (!notes.length) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = '这里还很安静，留下第一句话吧。';
    guestList.append(p);
    return;
  }

  for (const note of notes) {
    const article = document.createElement('article');
    const name = document.createElement('strong');
    const body = document.createElement('p');

    name.dataset.noTranslate = '';
    body.dataset.noTranslate = '';

    name.textContent = note.name;
    body.textContent = note.body;

    article.append(name, body);
    guestList.append(article);
  }
}

async function openGuestbook() {
  guestStatus.textContent = '';
  guestDialog.showModal();

  await loadGuestbook();
}

document.querySelector('#guest-close').onclick = () => {
  guestDialog.close();
};

document.querySelector('#nav-guest').onclick = () => {
  selectRoom('atrium');
  openGuestbook();
};

document.querySelector('#guest-open').onclick = () => {
  selectRoom('atrium');
  openGuestbook();
};

guestForm.onsubmit = async event => {
  event.preventDefault();

  const name = guestForm.elements.visitor.value.trim();
  const body = guestForm.elements.message.value.trim();

  if (!name || !body) {
    guestStatus.textContent = '请填写姓名和留言内容。';
    return;
  }

  const submitButton = guestForm.querySelector(
    'button[type="submit"]'
  );

  if (submitButton) {
    submitButton.disabled = true;
  }

  guestStatus.textContent = '正在保存…';

  try {
    const response = await fetch('/api/guestbook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name,
        message: body,
        website: guestForm.elements.website ? guestForm.elements.website.value : '',
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || '留言保存失败');
    }

    guestForm.reset();

    guestStatus.textContent =
      '谢谢你，留言已经留下。';

    await loadGuestbook();
  } catch (error) {
    console.error('Guestbook submit error:', error);

    guestStatus.textContent =
      error instanceof Error
        ? error.message
        : '留言保存失败，请稍后再试。';
  } finally {
    if (submitButton) {
      submitButton.disabled = false;
    }
  }
};

// Load existing messages when the house page starts.
loadGuestbook();

try{
const T=await import('./three.module.js');
const host=document.querySelector('#canvas'),scene=new T.Scene();scene.background=new T.Color('#2f55d4');
const renderer=new T.WebGLRenderer({antialias:false,alpha:false});const pixelBase=()=>Math.min(devicePixelRatio,2)*(innerWidth<700?.62:.5);let pixelBoost=1;renderer.setPixelRatio(pixelBase());renderer.domElement.style.imageRendering='pixelated';renderer.setSize(host.clientWidth,host.clientHeight);renderer.outputColorSpace=T.SRGBColorSpace;host.appendChild(renderer.domElement);function setPix(){renderer.setPixelRatio(pixelBase()*pixelBoost);renderer.setSize(host.clientWidth,host.clientHeight)}
const camera=new T.PerspectiveCamera(27,host.clientWidth/host.clientHeight,.1,150);camera.position.set(0,4,29);camera.lookAt(0,4,0);
const hemi=new T.HemisphereLight(0xffffff,0xc9cfe6,2.6);scene.add(hemi);const amb=new T.AmbientLight(0xffffff,.24);scene.add(amb);const sun=new T.DirectionalLight(0xfff2dc,1.7);sun.position.set(-5,12,10);scene.add(sun);
const colors={ivory:0xebe5da,paper:0xf6f2ea,wood:0xc9a984,ink:0x373d57,blue:0x6f81b3,dark:0x2b3049,soft:0xc6cad4,soil:0xd8cfbe,orange:0xe0703f,red:0xc94a3a,cat:0xf2a65a,white:0xffffff,leaf:0x8a9a52,rug:0xb7745a,sage:0x97a28a,gray:0xa9adb7,concrete:0xd3d0ca,mustard:0xd2a441};const mats={};Object.entries(colors).forEach(([k,c])=>mats[k]=new T.MeshStandardMaterial({color:c,roughness:1,metalness:0,flatShading:true}));const cut=new T.MeshBasicMaterial({color:0x2c3148});const lineMat=new T.LineBasicMaterial({color:0x373d57,transparent:true,opacity:.22});
function box(x,y,z,w,h,d,mat='ivory',parent=scene,edge=true){let m=new T.Mesh(new T.BoxGeometry(w,h,d),typeof mat==='string'?mats[mat]:mat);m.position.set(x,y,z);parent.add(m);if(edge){const l=new T.LineSegments(new T.EdgesGeometry(m.geometry),lineMat);m.add(l)}return m}
const sectionRects=[];
function section(x,y,z,w,h,d){sectionRects.push([x-w/2,y-h/2,x+w/2,y+h/2]);return box(x,y,z,w,h,d,[mats.ivory,mats.ivory,mats.paper,mats.ivory,cut,mats.ivory],scene,false)}
function unifiedSection(){
 const xs=[...new Set(sectionRects.flatMap(r=>[r[0],r[2]]))].sort((a,b)=>a-b),ys=[...new Set(sectionRects.flatMap(r=>[r[1],r[3]]))].sort((a,b)=>a-b),vertices=[];
 for(let i=0;i<xs.length-1;i++)for(let j=0;j<ys.length-1;j++){const x=(xs[i]+xs[i+1])/2,y=(ys[j]+ys[j+1])/2;if(sectionRects.some(r=>x>=r[0]&&x<=r[2]&&y>=r[1]&&y<=r[3])){const a=xs[i],b=xs[i+1],c=ys[j],d=ys[j+1],z=1.94;vertices.push(a,c,z,b,c,z,b,d,z,a,c,z,b,d,z,a,d,z)}}
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();const cap=new T.Mesh(geometry,cut);scene.add(cap);return cap;
}
function cylinder(x,y,z,r,h,mat='wood',parent=scene,r2=r){const m=new T.Mesh(new T.CylinderGeometry(r2,r,h,32),mats[mat]);m.position.set(x,y,z);parent.add(m);return m}
function sphere(x,y,z,r,mat='ivory',parent=scene){const m=new T.Mesh(new T.SphereGeometry(r,20,12),mats[mat]);m.position.set(x,y,z);parent.add(m);return m}
function stroke(points,color=0x707679,parent=scene){const g=new T.BufferGeometry().setFromPoints(points.map(p=>new T.Vector3(...p)));const l=new T.Line(g,new T.LineBasicMaterial({color}));parent.add(l);return l}
function room(){const g=new T.Group();scene.add(g);return g}
const groups={about:room(),portfolio:room(),awards:room(),other:room()};
// Refined envelope: section faces are all on z=1.9, openings behind remain real voids.
section(-4.14,.02,0,6.22,.26,3.8);section(.255,.02,0,2.57,.26,3.8);
section(4.42,-.14,0,5.5,.3,3.8);section(-4.1975,4.02,0,6.335,.36,3.8);section(4.42,3.72,0,5.5,.36,3.8);
section(-4.2125,7.46,0,6.345,.38,3.8);
// One rectangular roof aperture directly over the gallery; the passage roof is closed.
section(2.86,7.46,0,2.28,.38,3.8);
section(6.58,7.46,0,.96,.38,3.8);
section(5.05,7.46,1.425,2.10,.38,.95);
box(5.05,7.46,-1.425,2.10,.38,.95,'ivory',scene,false);
const skylightShape=new T.Shape();skylightShape.moveTo(4,-.95);skylightShape.lineTo(6.1,-.95);skylightShape.lineTo(6.1,.95);skylightShape.lineTo(4,.95);skylightShape.closePath();

section(1.67,1.77,1.72,.26,4.24,.36);section(2.88,5.585,1.72,.22,3.37,.36);section(-1.05,7.81,0,.3,1.05,3.8);
// Front jambs are cut, rather than covering glazed side walls with solid blocks.
section(-6.08,2.0,1.74,.29,3.7,.32);section(-7.23,5.735,1.74,.29,3.07,.32);
section(6.88,1.7,0,.27,3.7,3.8);section(6.88,5.585,1.74,.27,3.37,.32);
const glassMaterial=new T.MeshBasicMaterial({color:0xd5deef,transparent:true,opacity:.34,depthWrite:false,side:T.DoubleSide});
// Rectangular sloped skylight with four continuous frames and sealed curbs.
const roofOutline=[[4,-.95],[6.1,-.95],[6.1,.95],[4,.95]];
const roofHeight=z=>7.78+(.95-z)*.25;
const roofGeo=new T.ShapeGeometry(skylightShape),rp=roofGeo.attributes.position;
for(let i=0;i<rp.count;i++){const x=rp.getX(i),z=rp.getY(i);rp.setXYZ(i,x,roofHeight(z),z);}roofGeo.computeVertexNormals();
scene.add(new T.Mesh(roofGeo,glassMaterial));
function roofBeam(a,b){const av=new T.Vector3(...a),bv=new T.Vector3(...b),delta=bv.clone().sub(av);const m=new T.Mesh(new T.BoxGeometry(.09,delta.length()+.09,.09),mats.ink);m.position.copy(av).add(bv).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());scene.add(m);}
const curbMaterial=mats.ivory.clone();curbMaterial.side=T.DoubleSide;
for(let i=0;i<roofOutline.length;i++){
 const [x1,z1]=roofOutline[i],[x2,z2]=roofOutline[(i+1)%roofOutline.length],y1=roofHeight(z1),y2=roofHeight(z2);
 roofBeam([x1,y1,z1],[x2,y2,z2]);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([x1,7.65,z1,x2,7.65,z2,x2,y2-.045,z2,x1,7.65,z1,x2,y2-.045,z2,x1,y1-.045,z1],3));g.computeVertexNormals();scene.add(new T.Mesh(g,curbMaterial));
 roofBeam([x1,7.67,z1],[x2,7.67,z2]);roofBeam([x1,7.67,z1],[x1,y1,z1]);
}
roofBeam([5.05,roofHeight(-.95),-.95],[5.05,roofHeight(.95),.95]);
const windowRecords=[];
function windowFrame(parent,name,x,y,z,w,h,side=false){
 const win=new T.Group();win.name=name;win.position.set(x,y,z);if(side)win.rotation.y=Math.PI/2;parent.add(win);windowRecords.push({name,width:w,height:h});
 for(const xx of [-w/2,w/2])box(xx,0,0,.075,h+.075,.30,'ink',win,false);
 for(const yy of [-h/2,h/2])box(0,yy,0,w+.075,.075,.30,'ink',win,false);
 box(0,0,-.014,w-.06,h-.06,.015,glassMaterial,win,false);
 box(w*.15,0,.016,.033,h-.06,.06,'blue',win,false);
 box(0,-h/2-.065,.02,w+.17,.09,.26,'paper',win,false);
 box(w*.15+.045,-.1,.065,.025,.13,.035,'ink',win,false);
 return win;
}
// Solid wall pieces surround side openings. They never occupy the glazing aperture.
function sideOpening(parent,x,y0,y1,right=false){
 const h=y1-y0,cy=(y0+y1)/2;
 box(x,cy,-1.67,.27,h,.30,'ivory',parent,false);
 if(right)box(x,y0+.18,-.04,.27,.36,3.28,'ivory',parent,false);
 box(x,y1-.105,-.04,.27,.21,3.28,'ivory',parent,false);
 const openingBottom=y0+(right?.38:.045),openingTop=y1-.235;
 windowFrame(parent,'side-window',x,(openingBottom+openingTop)/2,-.04,2.96,openingTop-openingBottom,true);
}
sideOpening(groups.about,-7.23,4.2,7.27);sideOpening(groups.portfolio,-6.08,.15,3.84);sideOpening(groups.awards,6.88,3.9,7.27,true);
// Rear walls are split around actual windows; furniture does not mask their openings.
function rearWall(parent,x0,x1,y0,y1,wx,wy,ww,wh){
 const left=wx-ww/2,right=wx+ww/2,bottom=wy-wh/2,top=wy+wh/2;
 box((x0+left)/2,(y0+y1)/2,-1.84,left-x0,y1-y0,.12,'ivory',parent,false);
 box((right+x1)/2,(y0+y1)/2,-1.84,x1-right,y1-y0,.12,'ivory',parent,false);
 if(bottom>y0)box(wx,(y0+bottom)/2,-1.84,ww,bottom-y0,.12,'ivory',parent,false);
 if(y1>top)box(wx,(y1+top)/2,-1.84,ww,y1-top,.12,'ivory',parent,false);
 windowFrame(parent,'rear-window',wx,wy,-1.81,ww,wh);
}
rearWall(groups.about,-7.08,-1.1,4.2,7.27,-5.75,5.79,1.15,2.65);
rearWall(groups.portfolio,-5.93,-1.1,.15,3.84,-5.18,2.0,1.25,3.15);
rearWall(groups.awards,3.0,6.74,3.9,7.27,6.25,5.77,.75,2.54);
box(4.26,1.82,-1.84,5.3,3.6,.12,'dark',groups.other,false);
// Ground doorway and upper gallery wall with a full-height passage opening.
box(1.67,1.82,-1.74,.26,3.84,.30,'ivory',scene,false);
box(1.67,3.50,-.15,.26,.68,3.0,'ivory',scene,false);
box(2.88,5.585,-1.60,.22,3.37,.48,'ivory',scene,false);
box(2.88,7.08,0,.22,.38,3.0,'ivory',scene,false);
// Upper passage floor: 1.08 m clear between atrium and gallery.
box(2.25,4.14,0,1.04,.12,3.35,'paper',scene,false);
// Thin internal skirtings and a quiet vertical reveal give the rooms finished edges.
for(const [g,x,w,y] of [[groups.about,-4.105,5.9,4.27],[groups.portfolio,-3.53,4.75,.23],[groups.awards,4.26,4.9,3.97],[groups.other,4.26,4.9,.08]])box(x,y,-1.755,w,.09,.035,g===groups.other?'ink':'paper',g,false);
// Glazed double-height atrium and skylight: a generous clear opening above the stairs.
windowFrame(scene,'atrium-window',.29,4.23,-2.84,2.40,7.64);
section(-1.05,8.13,0,.34,.42,3.8);section(1.67,8.13,0,.34,.42,3.8);
// Atrium roof: a cut front lintel ties the two upstands together; the skylight sits flush
// on top of the upstands and runs back to meet the stair-hall roof, leaving no open slot.
section(.31,8.13,1.72,2.47,.42,.36);
box(.31,8.31,-.15,2.47,.025,3.38,glassMaterial,scene,false);
for(const z of [-1.8,1.52])box(.31,8.335,z,2.5,.05,.07,'ink',scene,false);
for(const x of [-.91,1.53])box(x,8.32,-.15,.065,.06,3.4,'ink',scene,false);
box(.31,8.325,-.15,.035,.05,3.36,'blue',scene,false);
// Two flights: 1.10 m clear width, 0.26 m going, 0.184 m rise.
// The 1.20 m deep turning landing is behind the room envelope.
const stairGroup=new T.Group();stairGroup.name='switchback-stair';scene.add(stairGroup);
function rod(a,b,r=.021,mat='blue',parent=stairGroup){const av=new T.Vector3(...a),bv=new T.Vector3(...b),delta=bv.clone().sub(av);const m=new T.Mesh(new T.CylinderGeometry(r,r,delta.length(),10),mats[mat]);m.position.copy(av).add(bv).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());parent.add(m);return m}
const riser=4.05/22,run=.26,midY=.15+11*riser;
function flight(x,z0,dir,y0){
 for(let i=0;i<11;i++){const z=z0+dir*run*(i+.5),y=y0+riser*(i+1);
 box(x,y-.04,z,1.16,.08,run,'wood',stairGroup,false);
 box(x,y-riser/2-.025,z-dir*run/2,1.12,riser-.025,.025,'ivory',stairGroup,false);
 for(const xx of [x-.56,x+.56])if(i%2===0)rod([xx,y,z],[xx,y+.9,z],.014,'blue');}
 for(const xx of [x-.56,x+.56]){rod([xx,y0+.93,z0],[xx,y0+11*riser+.93,z0+dir*2.86],.024,'wood');rod([xx,y0-.04,z0],[xx,y0+11*riser-.04,z0+dir*2.86],.04,'blue');}
}
flight(.91,1.30,-1,.15);flight(-.38,-1.56,1,midY);
box(.265,midY-.06,-2.16,2.45,.12,1.20,'wood',stairGroup,false);
for(const x of [-.93,-.33,.27,.87,1.47])rod([x,midY,-2.75],[x,midY+.92,-2.75],.015,'blue');
rod([-.94,midY+.92,-2.75],[1.48,midY+.92,-2.75],.024,'wood');
box(.79,4.14,1.86,3.70,.12,1.12,'wood',stairGroup,false);
for(const x of [-.94,-.34,.26,.86,1.46,2.06,2.63])rod([x,4.2,2.39],[x,5.25,2.39],.015,'blue');
rod([-.94,5.25,2.39],[2.65,5.25,2.39],.024,'wood');

// The gallery corridor has a continuous guard along its open west edge.
// Stop at the upper landing connection so the route remains unobstructed.
function guardSegment(x1,z1,x2,z2){
 const length=Math.hypot(x2-x1,z2-z1),count=Math.ceil(length/.28);
 for(let i=0;i<=count;i++){const t=i/count,x=x1+(x2-x1)*t,z=z1+(z2-z1)*t;rod([x,4.20,z],[x,5.25,z],.017,'blue',scene);}
 rod([x1,5.25,z1],[x2,5.25,z2],.027,'wood',scene);
 rod([x1,4.27,z1],[x2,4.27,z2],.018,'blue',scene);
}
guardSegment(1.76,-1.61,1.76,1.29);
guardSegment(1.76,-1.61,2.75,-1.61);
guardSegment(2.65,1.69,2.65,2.39);
// Two full-width, equal-height steps link the upper passage to the lower gallery.
box(2.96,4.125,.60,.36,.15,1.16,'wood',scene,false);
box(3.31,3.975,.60,.34,.15,1.16,'wood',scene,false);

// Extend the atrium back to keep the turning landing inside its envelope.
box(.28,midY-.14,-2.20,2.55,.16,1.28,'ivory',scene,false);
// Enclose the stair-hall extension behind the atrium: side walls, roof, floor and plinth.
for(const x of [-1.05,1.67])box(x,4.11,-2.41,.26,8.46,1.14,'ivory',scene,false);
box(.31,8.13,-2.41,2.98,.42,1.14,'ivory',scene,false);box(.31,.02,-2.41,2.98,.26,1.14,'ivory',scene,false);box(.31,-.56,-2.41,2.98,.9,1.14,'soil',scene,false);
// Close the slit above the gallery passage and its open back wall.
section(1.67,7.6,0,.3,.7,3.8);box(2.25,5.6,-1.84,1.2,3.5,.12,'ivory',scene,false);
// Exterior skin behind the cinema's dark wall.
box(4.26,1.82,-1.93,5.3,3.6,.06,'ivory',scene,false);
// Small repeating slats, limited to one wall in each upper room.
for(let i=0;i<10;i++){box(-1.65+i*.038,5.76,-1.59,.017,3.02,.11,'wood',groups.about,false);box(3.25+i*.038,5.6,-1.59,.018,3.24,.1,'wood',groups.awards,false)}
function softBox(x,y,z,w,h,d,mat='ivory',parent=scene,r=.045){
 r=Math.min(r,w/3,h/3,d/3);const geo=new T.BoxGeometry(w,h,d,6,6,6),p=geo.attributes.position,n=geo.attributes.normal;
 for(let i=0;i<p.count;i++){const v=new T.Vector3().fromBufferAttribute(p,i),q=new T.Vector3(T.MathUtils.clamp(v.x,-w/2+r,w/2-r),T.MathUtils.clamp(v.y,-h/2+r,h/2-r),T.MathUtils.clamp(v.z,-d/2+r,d/2-r)),normal=v.clone().sub(q).normalize();v.copy(q).addScaledVector(normal,r);p.setXYZ(i,v.x,v.y,v.z);n.setXYZ(i,normal.x,normal.y,normal.z)}p.needsUpdate=true;n.needsUpdate=true;const mesh=new T.Mesh(geo,mats[mat]);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}
// Bedroom: simplified bed, pillows, artwork, lamp.
const a=groups.about;box(-3.64,4.33,-.18,2.95,.28,2.4,'wood',a);softBox(-3.64,4.54,-.18,2.89,.27,2.34,'paper',a,.10);softBox(-3.64,4.83,-1.43,3.18,1.22,.16,'wood',a,.045);softBox(-3.64,4.735,.25,2.91,.15,1.5,'ivory',a,.065);softBox(-3.27,4.821,.3,.67,.025,1.53,'blue',a,.009);softBox(-3.27,4.68,1.055,.67,.30,.024,'blue',a,.009);softBox(-4.27,4.82,-.96,.93,.22,.56,'paper',a,.095);softBox(-3.15,4.82,-.96,.93,.22,.56,'paper',a,.095);softBox(-5.6,4.54,-.76,1.0,.7,.71,'wood',a,.025);box(-5.6,4.52,-.392,.86,.012,.012,'soft',a,false);box(-5.6,4.66,-.388,.14,.019,.026,'ink',a,false);cylinder(-5.91,5,-.76,.045,.25,'ink',a);const bedsideBulb=sphere(-5.91,5.23,-.76,.19,'paper',a);
function picture(x,y,z,w,h,parent,abstract=false){box(x,y,z,w,h,.08,'ink',parent);box(x,y,z+.048,w-.075,h-.075,.021,'paper',parent);if(abstract){box(x-.1,y+.11,z+.07,w*.27,h*.54,.015,'blue',parent);box(x+.19,y-.15,z+.073,w*.28,h*.37,.015,'wood',parent);}else for(let j=0;j<6;j++)box(x,y+.22-j*.09,z+.065,w*.55,.009,.006,'soft',parent,false)}
picture(-4.05,6.25,-1.68,1.16,1.45,a,true);
// Study: one desk, architectural model and a bookshelf.
const p=groups.portfolio;box(-3.66,.18,.04,4.26,.025,2.9,'soft',p);softBox(-3.95,1.2,.58,3.7,.14,1.24,'wood',p,.065);cylinder(-5.05,.65,.58,.24,1.06,'wood',p);cylinder(-2.85,.65,.58,.24,1.06,'wood',p);// Chair on the near side, facing the computer, with the back toward the viewer.
softBox(-3.16,.83,1.47,.87,.15,.78,'blue',p,.06);
softBox(-3.16,1.28,1.79,.87,.9,.15,'blue',p,.065);
cylinder(-3.16,.48,1.47,.06,.55,'ink',p);
box(-3.16,.2,1.47,.82,.06,.09,'ink',p);box(-3.16,.2,1.47,.09,.06,.72,'ink',p);
// The lamp base rests directly on the 1.27 m desktop surface.
cylinder(-5.57,1.295,.43,.13,.05,'ink',p);
cylinder(-5.57,1.69,.43,.022,.74,'ink',p);box(-5.28,2.06,.43,.63,.04,.09,'ink',p);
// Desktop computer: screen, stand, keyboard and mouse all have physical support.
box(-3.16,1.285,.20,.48,.03,.32,'ink',p,false);box(-3.16,1.46,.20,.07,.34,.08,'blue',p,false);
softBox(-3.16,1.88,.16,1.15,.72,.075,'ink',p,.025);box(-3.16,1.88,.202,1.06,.63,.012,'blue',p,false);
box(-3.30,1.88,.212,.39,.32,.009,'paper',p,false);box(-2.99,1.78,.214,.27,.13,.009,'wood',p,false);
box(-3.16,1.29,.71,.84,.035,.29,'ivory',p,false);for(let i=0;i<3;i++)box(-3.16,1.312,.63+i*.07,.72,.006,.012,'soft',p,false);
softBox(-2.56,1.30,.73,.12,.05,.19,'paper',p,.02);
// A working architectural maquette, on a cutting mat rather than a row of books.
box(-4.65,1.279,.65,1.55,.014,.92,'blue',p,false);
const miniature=new T.Group();miniature.position.set(-4.65,1.295,.65);p.add(miniature);
box(0,.015,0,1.21,.03,.72,'paper',miniature,false);
box(-.34,.15,-.12,.35,.27,.39,'ivory',miniature,false);box(.29,.10,-.16,.32,.17,.30,'wood',miniature,false);
for(const x of [-.11,.10,.31]){box(x,.23,.15,.025,.43,.025,'paper',miniature,false);box(x,.23,-.15,.025,.43,.025,'paper',miniature,false);}
box(.10,.45,0,.53,.035,.39,'paper',miniature,false);box(.10,.24,0,.53,.025,.39,'paper',miniature,false);
// A ruler and spare model strips beside the maquette.
box(-4.30,1.30,1.08,.62,.018,.055,'wood',p,false);for(let i=0;i<3;i++)box(-5.27+i*.05,1.30,.67,.026,.022,.48-i*.07,'paper',p,false);
// Asymmetric open shelving: alternating spans, two closed volumes and open bays.
const shelf=new T.Group();shelf.name='study-bookcase';p.add(shelf);
for(const [x,y,w] of [[-2.85,.71,2.85],[-3.15,1.39,2.25],[-2.65,2.09,2.65],[-2.91,2.79,2.85]])box(x,y,-1.47,w,.065,.50,'wood',shelf,false);
for(const [x,y,h] of [[-4.24,1.75,2.15],[-1.52,1.76,2.12],[-3.40,1.05,.61],[-2.60,1.74,.64],[-3.10,2.44,.64]])box(x,y,-1.47,.06,h,.50,'wood',shelf,false);
box(-3.68,.39,-1.46,1.14,.56,.58,'wood',shelf,false);box(-1.96,1.04,-1.46,.84,.59,.51,'blue',shelf,false);
for(let i=0;i<5;i++)box(-3.9+i*.13,1.58+(i%2)*.045,-1.44,.08,.31+(i%2)*.09,.24,i%2?'paper':'blue',shelf,false);
for(let i=0;i<4;i++)box(-2.72+i*.14,2.29+(i%3)*.03,-1.44,.09,.33+(i%3)*.06,.24,i%2?'wood':'paper',shelf,false);
box(-3.73,2.16,-1.44,.62,.065,.28,'paper',shelf,false);box(-3.77,2.22,-1.44,.49,.055,.25,'blue',shelf,false);
// Awards: two sculptural trophies and three framed documents.
const aw=groups.awards,awStart=aw.children.length;box(4.1,4.12,-1.25,3.55,.59,.78,'wood',aw);box(4.1,3.91,-1.25,3.36,.14,.67,'ink',aw,false);for(let j=1;j<4;j++)box(2.325+j*.8875,4.18,-.849,.011,.43,.016,'soft',aw,false);box(4.08,5.26,-1.41,3.55,.06,.6,'paper',aw);box(4.08,6.53,-1.41,3.55,.06,.6,'paper',aw);for(let i=0;i<3;i++)picture(3.06+i*1.08,5.9,-1.62,.8,1.04,aw);
box(3.23,6.61,-1.32,.48,.11,.34,'ink',aw);const trophy=new T.Mesh(new T.ConeGeometry(.2,.69,4),mats.wood);trophy.position.set(3.23,7,-1.32);trophy.rotation.z=-.15;aw.add(trophy);box(4.99,6.61,-1.32,.46,.11,.33,'ink',aw);cylinder(4.99,6.87,-1.32,.041,.43,'wood',aw);const hoop=new T.Mesh(new T.TorusGeometry(.2,.04,10,40),mats.wood);hoop.position.set(4.99,7.14,-1.32);aw.add(hoop);
// Keep display objects inside the recessed gallery and below the ceiling.
for(const m of aw.children.slice(awStart)){if(m.name.includes('window'))continue;if(m.position.z> -1.75){m.position.x=3.44+(m.position.x-2.30)*.70;m.scale.x*=.70;if(m.position.y>5)m.position.y-=.36;}}
// Cinema: screen, planar image, low lounge seating.
const o=groups.other;box(4.15,2.13,-1.59,3.66,2.13,.13,'ink',o);box(4.15,2.13,-1.51,3.44,1.92,.026,'blue',o);const screenShape=box(4.03,2.18,-1.48,1.7,.63,.02,'soft',o);const screenShape2=box(4.71,1.79,-1.45,1.27,.61,.02,'dark',o);box(4.21,.56,-1.34,4.57,.42,.65,'ink',o);box(4.32,.1,.26,4.35,.02,2.55,'soft',o);softBox(4.73,.33,1,2.8,.24,.82,'ivory',o,.055);for(let k=0;k<3;k++)softBox(3.82+k*.9,.53,.96,.86,.20,.69,'paper',o,.065);softBox(4.73,.79,1.34,2.83,.60,.19,'paper',o,.07);softBox(6.19,.56,.58,.24,.7,1.65,'paper',o,.055);softBox(5.84,.39,.07,.66,.37,.92,'ivory',o,.055);softBox(5.84,.61,.07,.66,.13,.92,'paper',o,.055);softBox(3.24,.57,1.0,.23,.71,.96,'paper',o,.065);cylinder(4.35,.48,-.08,.6,.09,'ink',o);cylinder(4.35,.28,-.08,.19,.32,'ink',o);cylinder(4.51,.57,-.08,.092,.1,'paper',o);// Wall sconce: backplate meets the inner face of the right wall.
box(6.72,2.15,.18,.06,.50,.28,'ink',o,false);
box(6.62,2.15,.18,.18,.07,.09,'wood',o,false);
const cinemaBulb=softBox(6.51,2.15,.18,.18,.38,.24,'paper',o,.035);
// One sparse linework plant; no photoreal vegetation.
function plant(x,y,z,s=1){
 cylinder(x,y+.18*s,z,.20*s,.35*s,'ivory',scene,.23*s);
 rod([x,y+.34*s,z],[x+.05*s,y+1.62*s,z],.012*s,'wood',scene);
 for(let i=0;i<7;i++){const dir=i%2?1:-1,h=.61+i*.145,dx=dir*(.15+(i%3)*.055)*s;
 rod([x+.02*s,y+h*s,z],[x+dx,y+(h+.19)*s,z+(i%2?.07:-.06)*s],.007*s,'wood',scene);
 for(let j=0;j<3;j++){const leaf=new T.Mesh(new T.SphereGeometry(.045*s,8,6),mats.leaf);leaf.scale.set(1.6,.60,.48);leaf.rotation.z=dir*.6;leaf.position.set(x+dx+dir*j*.031*s,y+(h+.19+j*.029)*s,z+(i%2?.07:-.06)*s);scene.add(leaf)}}
}
plant(-1.42,4.2,-.92,.72);plant(7.34,-.11,-.85,1.35);
// Terraces step out of the regular silhouette with restrained planters.
section(-8.05,4.08,0,1.65,.24,3.8);section(-7.995,.035,0,2.85,.17,3.8);
for(const z of [-1.75,1.76]){rod([-8.85,4.2,z],[-8.85,5.2,z],.018,'blue',scene);rod([-8.85,5.2,z],[-7.42,5.2,z],.022,'wood',scene);}
for(const z of [-1.75,-.9,0,.9,1.76])rod([-8.85,4.2,z],[-8.85,5.2,z],.015,'blue',scene);
rod([-8.85,5.2,-1.75],[-8.85,5.2,1.76],.022,'wood',scene);
plant(-8.37,4.2,-1.30,.65);plant(-8.53,4.2,-.53,.43);plant(-8.24,.15,-1.26,.74);
box(-8.66,-.055,.10,.38,.11,1.30,'wood',scene,false);
// A tree under the upper landing; foliage stays out of the lower flight.
cylinder(-.54,.26,.50,.34,.22,'ivory',scene,.38);
rod([-.54,.37,.50],[-.61,2.70,.48],.038,'wood',scene);
for(let i=0;i<6;i++){const dx=(i%2?1:-1)*(.21+(i%3)*.07),y=1.5+i*.20;
rod([-.58,y-.28,.49],[-.58+dx,y,.45],.014,'wood',scene);
const leaf=sphere(-.58+dx,y,.45,.26,'leaf');leaf.scale.set(.88,.68,.65);}
// A small guest book beside the tree, clear of the stair approach.
box(-.63,.65,1.38,.44,.07,.40,'wood',scene,false);box(-.63,.35,1.38,.08,.60,.08,'ink',scene,false);
box(-.63,.70,1.38,.35,.035,.27,'paper',scene,false);box(-.63,.723,1.38,.012,.008,.24,'blue',scene,false);
// Outdoor chair, facing the section; all four legs reach the terrace deck.
const chair=new T.Group();chair.name='terrace-contact-chair';a.add(chair);chair.position.set(-8.10,4.20,.62);
for(const x of [-.27,.27])for(const z of [-.27,.27])cylinder(x,.22,z,.023,.44,'ink',chair);
for(let i=0;i<5;i++)box(-.26+i*.13,.46,0,.105,.055,.64,'wood',chair,false);
for(const x of [-.30,.30]){box(x,.68,-.25,.035,.47,.035,'ink',chair,false);box(x,.68,0,.055,.05,.66,'wood',chair,false);}
for(let i=0;i<4;i++)box(0,.62+i*.10,-.30,.64,.072,.04,'wood',chair,false);
// Three aligned posts carry the outer terrace edge down to the lower platform.
for(const z of [-1.50,0,1.50]){
 box(-8.75,2.04,z,.14,3.84,.14,'ink',scene,false);
 box(-8.75,.15,z,.23,.06,.23,'ink',scene,false);
 box(-8.75,3.93,z,.23,.06,.23,'ink',scene,false);
}
// Earth band and foundations, not a floating platform.
box(-.725,-.56,-.02,17.45,.90,3.8,'soil',scene,false);
box(-7.64,-.11,-.02,.72,.015,3.8,'ink',scene,false);box(7.59,-.11,-.02,.82,.015,3.8,'ink',scene,false);
for(const x of [-6.08,1.67,6.87]){section(x,-.47,0,.26,.72,3.8);section(x,-.87,0,.66,.2,3.8)}
unifiedSection();
// ---- Summer House world: sky, snow mountains, lake, road, poles, trees, clouds, stars ----
const swayers=[];function sway(o,amp,sp,ph){swayers.push({o,amp,sp,ph})}
function flatMat(c){return new T.MeshLambertMaterial({color:c,flatShading:true})}
function skyTexture(night){const c=document.createElement('canvas');c.width=8;c.height=160;const g=c.getContext('2d');
 const bands=night?['#0b1654','#0f1d64','#142673','#1a3084','#223b96','#2b47a6']:['#1c3abf','#2546cb','#2f55d4','#3b65de','#5280e8','#7aa0f0'];
 bands.forEach((b,i)=>{g.fillStyle=b;g.fillRect(0,Math.floor(i*160/bands.length),8,Math.ceil(160/bands.length)+1)});
 const tex=new T.CanvasTexture(c);tex.magFilter=T.NearestFilter;tex.minFilter=T.NearestFilter;tex.colorSpace=T.SRGBColorSpace;return tex}
const skyDay=new T.Mesh(new T.PlaneGeometry(440,130),new T.MeshBasicMaterial({map:skyTexture(false),depthWrite:false,fog:false}));skyDay.position.set(0,22,-104);scene.add(skyDay);
const skyNightMat=new T.MeshBasicMaterial({map:skyTexture(true),transparent:true,opacity:0,depthWrite:false});const skyNight=new T.Mesh(new T.PlaneGeometry(440,130),skyNightMat);skyNight.position.set(0,22,-103.9);scene.add(skyNight);
const mountMat=new T.MeshBasicMaterial({color:0x4a68cc}),snowMat=new T.MeshBasicMaterial({color:0xf4f7ff}),farMat=new T.MeshBasicMaterial({color:0x8ba6ee}),shadeFront=new T.MeshBasicMaterial({color:0x3a56b8}),shadeBack=new T.MeshBasicMaterial({color:0x7592e2}),snowShade=new T.MeshBasicMaterial({color:0xc9d6fb});
function poly(pts,mat,z){const sh=new T.Shape();sh.moveTo(pts[0][0],pts[0][1]);for(const q of pts.slice(1))sh.lineTo(q[0],q[1]);const m=new T.Mesh(new T.ShapeGeometry(sh),mat);m.position.z=z;scene.add(m);return m}
function range(z,peaks,body,shade,snowLine){
 const base=-.3,ridge=[];let k=0;
 for(let i=0;i<peaks.length;i++){const [x,h]=peaks[i];ridge.push([x,h]);if(i<peaks.length-1){const [x2,h2]=peaks[i+1];const vx=x+(x2-x)*(.45+.1*((i*37)%3)),vh=Math.min(h,h2)*(.42+.08*((i*13)%3));ridge.push([(x+vx)/2+.8,(h+vh)/2+.9]);ridge.push([vx,vh]);ridge.push([(vx+x2)/2-.6,(vh+h2)/2+.6])}}
 poly([[ridge[0][0]-40,base],[ridge[0][0]-40,ridge[0][1]*.4],...ridge,[ridge.at(-1)[0]+40,ridge.at(-1)[1]*.4],[ridge.at(-1)[0]+40,base]],body,z);
 for(let i=0;i<ridge.length;i++){const [x,h]=ridge[i];if(!peaks.some(p=>p[0]===x))continue;const r=ridge[i+1]||[x+8,h*.4];
  poly([[x,h],[r[0],r[1]],[r[0]+(r[0]-x)*.2,base],[x+1.5,base]],shade,z+.01);
  if(h>snowLine){const d=Math.min(h-snowLine+1.2,h*.42),l=ridge[i-1]||[x-8,h*.4],t1=d/Math.max(h-l[1],.1),t2=d/Math.max(h-r[1],.1);
   const L=[x+(l[0]-x)*t1,h-d],R=[x+(r[0]-x)*t2,h-d];
   poly([[x,h],L,[L[0]+(x-L[0])*.3,h-d-.9],[x-(x-L[0])*.15,h-d*.55],[x+.2,h-d-.6],[x+(R[0]-x)*.4,h-d*.6],[R[0]-(R[0]-x)*.25,h-d-.8],R],snowMat,z+.02);
   poly([[x,h],[x+.2,h-d-.6],[x+(R[0]-x)*.4,h-d*.6],[R[0]-(R[0]-x)*.25,h-d-.8],R],snowShade,z+.03)}}
}
range(-98,[[-92,20],[-70,17],[-52,22],[-34,18],[-20,12.5],[-6,13],[8,11.5],[22,13],[36,20],[54,25],[74,19],[96,22]],farMat,shadeBack,10);
range(-88,[[-80,13],[-58,16],[-40,12],[-26,8.5],[-12,9.5],[4,7.5],[18,9],[32,14],[50,17],[72,12],[92,14]],mountMat,shadeFront,10.5);
function plane(x,z,w,d,mat,y=-.12){const m=new T.Mesh(new T.PlaneGeometry(w,d),mat);m.rotation.x=-Math.PI/2;m.position.set(x,y,z);scene.add(m);return m}
const lakeMat=new T.MeshLambertMaterial({color:0x5b86e8}),grassMat=flatMat(0x8a9a3e),walkMat=flatMat(0xf1e9d8),roadMat=flatMat(0x8b93ad),dashMat=new T.MeshBasicMaterial({color:0xf6f1e6}),waterMat=new T.MeshLambertMaterial({color:0x4a74de});
plane(0,-58,440,92,lakeMat,-.2);plane(0,-5.2,340,14.2,grassMat,-.13);plane(0,2.63,340,1.36,walkMat,-.11);plane(0,5.3,340,4,roadMat,-.21);plane(0,64,440,113.4,waterMat,-.36);const streakMat=new T.MeshBasicMaterial({color:0x9dbbf5}),reflMat=new T.MeshBasicMaterial({color:0x3f63d2});for(let i=0;i<7;i++)plane(-.7+(i%2?.4:-.3),8+i*.62,15.5-i*1.7,.26,reflMat,-.355);for(const [x,z,w] of [[-11,8.6,5],[-15,10.4,3],[11,9.2,6],[14,11,3],[-9,12.4,4],[7,13,5],[0,14.2,9]])plane(x,z,w,.1,streakMat,-.35);const reedMat=flatMat(0x55682a);for(const x of [-13,-12.6,-12.1,-7.8,-7.4,8.2,8.6,12.9,13.3,13.8])for(let k=0;k<3;k++){const r=new T.Mesh(new T.BoxGeometry(.05,.5+((x*7+k)%3)*.18,.05),reedMat);r.position.set(x+k*.09,-.1,7.45+k*.05);r.rotation.z=(k-1)*.18;r.geometry.translate(0,r.geometry.parameters.height/2,0);r.position.y=-.36;scene.add(r);sway(r,.18,2.4,x*3+k)}
const curb=new T.Mesh(new T.BoxGeometry(340,.12,.06),walkMat);curb.position.set(0,-.16,3.31);scene.add(curb);
for(let x=-60;x<=60;x+=3.2)plane(x,5.3,1.5,.12,dashMat,-.2);
const poleMat=flatMat(0x5a4632);
function pole(x,z){const p=new T.Mesh(new T.BoxGeometry(.16,8,.16),poleMat);p.position.set(x,3.88,z);scene.add(p);const bar=new T.Mesh(new T.BoxGeometry(1.5,.1,.1),poleMat);bar.position.set(x,7.3,z);scene.add(bar);return [x,7.35,z]}
const poles=[pole(-11.5,-4),pole(12.5,-4.6)];const wireMat=new T.LineBasicMaterial({color:0x1a2456});
function wire(a,b,sag,off){const pts=[];for(let i=0;i<=28;i++){const t=i/28;pts.push(new T.Vector3(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-sag*4*t*(1-t)+off,a[2]+(b[2]-a[2])*t))}scene.add(new T.Line(new T.BufferGeometry().setFromPoints(pts),wireMat))}
for(const off of [0,-.2]){wire([-44,7.5,-6],poles[0],.7,off);wire(poles[0],poles[1],1.2,off);wire(poles[1],[44,7.3,-7],.7,off)}
const leafA=flatMat(0x7c8f3a),leafB=flatMat(0x55682a),trunkMat=flatMat(0x6b4f35);
function cypress(x,z,h){const g=new T.Group();g.position.set(x,-.12,z);scene.add(g);const tr=new T.Mesh(new T.BoxGeometry(.18,.6,.18),trunkMat);tr.position.y=.3;g.add(tr);const parts=[[0,h*.55,h*.17,h*.62],[0,h*.82,h*.12,h*.42]];for(const [dx,y,r,hh] of parts){const c=new T.Mesh(new T.ConeGeometry(r,hh,6),leafB);c.position.set(dx,y,0);c.rotation.y=y;g.add(c)}sway(g,.03,1.3,x*.7)}
function roundTree(x,z,s){const g=new T.Group();g.position.set(x,-.12,z);scene.add(g);const tr=new T.Mesh(new T.BoxGeometry(.22*s,1.7*s,.22*s),trunkMat);tr.position.y=.85*s;g.add(tr);for(const [dx,dy,r,m] of [[0,2.2,1,leafA],[-.55,1.75,.75,leafA],[.6,1.85,.7,leafB],[.15,2.75,.6,leafA],[-.3,2.55,.5,leafB]]){const b=new T.Mesh(new T.IcosahedronGeometry(r*s,0),m);b.position.set(dx*s,dy*s,(dx>0?.15:-.1)*s);g.add(b);sway(b,.08,2.1,dx*5+x)}sway(g,.035,1.5,x)}
cypress(10.8,-1.6,7.6);cypress(12.1,-3.3,9.2);cypress(13.9,-2.1,6.4);roundTree(9.4,.4,1.25);roundTree(-10.7,-1.3,1.5);cypress(-12.6,-3.1,7.2);
const cloudMat=new T.MeshBasicMaterial({color:0xf3f6ff});const clouds=[];
for(const [x,y,w] of [[-38,15,20],[-10,18.5,11],[18,13.6,26],[46,17.6,13],[-60,12.4,15],[70,14,18]]){for(const [k,dy,f] of [[0,0,1],[1,.55,.55],[2,-.45,.3]]){const c=new T.Mesh(new T.PlaneGeometry(w*f,k?.3:.5),cloudMat);c.position.set(x+w*.18*k,y+dy,-62+k*.01);scene.add(c);clouds.push(c)}}
const starPts=[];for(let i=0;i<260;i++)starPts.push((Math.random()-.5)*300,6+Math.random()*60,-100);const starGeo=new T.BufferGeometry();starGeo.setAttribute('position',new T.Float32BufferAttribute(starPts,3));const starMat=new T.PointsMaterial({color:0xffffff,size:.35,transparent:true,opacity:0,depthWrite:false});scene.add(new T.Points(starGeo,starMat));
const roomLights={};for(const [id,[x,y]] of Object.entries({about:[-4.6,5.9],portfolio:[-4.2,2.2],awards:[4.8,5.8],other:[4.3,1.9],atrium:[.4,3]})){const l=new T.PointLight(0xffc27a,0,9,1.6);l.position.set(x,y,1.2);scene.add(l);roomLights[id]=l}
function signTex(text,bg,fg){const c=document.createElement('canvas');c.width=192;c.height=48;const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,192,48);g.fillStyle=fg;g.font='bold 26px monospace';g.textAlign='center';g.textBaseline='middle';g.fillText(text,96,26);const t=new T.CanvasTexture(c);t.magFilter=T.NearestFilter;t.minFilter=T.NearestFilter;t.colorSpace=T.SRGBColorSpace;return t}
// Roof: sign board, AC unit, water tank, antenna, parapet caps
for(const x of [-6.6,-4.4])box(x,8.05,.95,.07,.8,.07,'ink',scene,false);
box(-5.5,8.7,.95,3.0,.82,.1,'ink',scene,false);const roofSign=new T.Mesh(new T.PlaneGeometry(2.86,.7),new T.MeshBasicMaterial({map:signTex('ZOYA YIN','#e0703f','#fff3df')}));roofSign.position.set(-5.5,8.7,1.01);scene.add(roofSign);
box(-2.4,7.93,-.8,.95,.55,.62,'gray',scene,false);box(-2.4,7.93,-.48,.62,.4,.02,'concrete',scene,false);cylinder(-2.4,7.93,-.465,.16,.02,'ink').rotation.x=Math.PI/2;
cylinder(6.62,8.12,-1.05,.3,.9,'concrete');box(6.62,7.69,-1.05,.5,.08,.5,'ink',scene,false);
rod([-7.0,7.65,-1.2],[-7.0,9.15,-1.2],.02,'ink',scene);rod([-7.35,8.8,-1.2],[-6.65,8.8,-1.2],.015,'ink',scene);rod([-7.25,8.5,-1.2],[-6.75,8.5,-1.2],.015,'ink',scene);
// Continuous roof parapets so both roofs read as closed volumes.
for(const [x,w] of [[-4.21,6.35],[4.39,5.34]])for(const z of [1.84,-1.84])box(x,7.78,z,w,.26,.14,'concrete',scene,false);
for(const x of [-7.32,7.0])box(x,7.78,0,.14,.26,3.82,'concrete',scene,false);
// Rain-water downpipes at the rear corners.
for(const x of [-7.25,6.95])rod([x,7.62,-1.97],[x,-.1,-1.97],.045,'gray',scene);
// Street: vending machine, bin, street lamp, bench, planters
const vend=new T.Group();vend.position.set(-9.9,-.11,2.35);scene.add(vend);box(0,.88,0,.95,1.76,.72,'red',vend,false);box(0,1.08,.37,.8,.9,.02,'paper',vend,false);for(let r=0;r<3;r++)for(let c=0;c<4;c++)box(-.27+c*.18,1.38-r*.28,.39,.1,.16,.02,['blue','mustard','sage','orange'][(r+c)%4],vend,false);box(0,.36,.37,.6,.16,.03,'ink',vend,false);
const vendGlow=new T.Mesh(new T.PlaneGeometry(.76,.86),new T.MeshBasicMaterial({color:0xfff3d6,transparent:true,opacity:0}));vendGlow.position.set(-9.9,.97,2.735);scene.add(vendGlow);
box(-10.75,.33,2.45,.5,.66,.5,'sage',scene,false);box(-10.75,.68,2.45,.54,.05,.54,'ink',scene,false);
const lampHead=new T.MeshBasicMaterial({color:0xe9e4da});rod([8.3,-.11,3.0],[8.3,4.4,3.0],.05,'ink',scene);rod([8.3,4.4,3.0],[7.6,4.55,3.0],.035,'ink',scene);const lampBox=new T.Mesh(new T.BoxGeometry(.42,.14,.24),lampHead);lampBox.position.set(7.5,4.47,3.0);scene.add(lampBox);const streetLight=new T.PointLight(0xffc27a,0,7,1.5);streetLight.position.set(7.5,4.2,3.2);scene.add(streetLight);
box(10.9,.22,2.85,1.5,.07,.42,'wood',scene,false);for(const x of [10.3,11.5])box(x,.06,2.85,.07,.34,.36,'ink',scene,false);
for(const x of [-9.0,-8.42]){box(x,.08,2.7,.4,.38,.4,'concrete',scene,false);const sh=new T.Mesh(new T.IcosahedronGeometry(.27,0),leafA);sh.position.set(x,.45,2.7);scene.add(sh);sway(sh,.07,2.2,x)}
// Grass tufts beside the house
for(let i=0;i<46;i++){const side=i%2?1:-1,x=side*(8.6+((i*29)%57)/10),z=-1.2+((i*17)%30)/10;const g=new T.Group();g.position.set(x,-.13,z);scene.add(g);for(let k=0;k<3;k++){const b=new T.Mesh(new T.BoxGeometry(.05,.32+k*.08,.05),k%2?leafB:leafA);b.geometry.translate(0,(.32+k*.08)/2,0);b.position.x=(k-1)*.07;b.rotation.z=(k-1)*.3;g.add(b)}sway(g,.2,2.6,x+z)}
// Bedroom: rug, pendant, floor plant, reading bench
box(-3.64,4.215,.35,4.1,.02,3.0,'rug',a,false);box(-3.64,4.225,.35,3.7,.02,2.6,'paper',a,false);box(-3.64,4.232,.35,3.5,.02,2.4,'rug',a,false);
cylinder(-3.4,6.95,.45,.012,.62,'ink',a);const shadeB=new T.Mesh(new T.ConeGeometry(.3,.26,12,1,true),mats.mustard);shadeB.position.set(-3.4,6.55,.45);a.add(shadeB);
plant(-1.65,4.2,1.15,.8);box(-3.64,4.42,1.55,1.6,.08,.4,'wood',a,false);for(const x of [-4.3,-2.98])box(x,4.31,1.55,.06,.2,.34,'ink',a,false);
// Study: floor plant, drawing-tube bin, pinboard over the bookcase
plant(-1.6,.15,1.25,.95);cylinder(-5.45,.47,1.35,.17,.62,'gray',p);for(const [dx,h] of [[-.06,.9],[.05,1.0],[0,.82]])cylinder(-5.45+dx,.62+h/2-.2,1.35,.03,h,'paper',p);
box(-2.6,3.3,-1.76,1.6,.62,.04,'concrete',p,false);for(const [x,y,m] of [[-3.1,3.35,'paper'],[-2.7,3.25,'blue'],[-2.3,3.36,'orange'],[-2.0,3.22,'paper']])box(x,y,-1.73,.24,.3,.01,m,p,false);
// Cinema: rug, speakers, popcorn, record shelf
box(4.45,.115,.55,4.0,.02,2.3,'rug',o,false);box(4.45,.122,.55,3.6,.02,1.9,'sage',o,false);
for(const x of [2.12,6.18]){box(x,.62,-1.22,.34,1.0,.36,'dark',o,false);cylinder(x,.82,-1.03,.09,.02,'gray',o).rotation.x=Math.PI/2;cylinder(x,.45,-1.03,.12,.02,'gray',o).rotation.x=Math.PI/2}
cylinder(4.2,.65,-.08,.08,.15,'red',o);for(let i=0;i<5;i++)box(2.05+i*.07,1.6,-1.3,.05,.32,.3,['orange','blue','paper','mustard','sage'][i],o,false);box(2.2,1.42,-1.3,.5,.04,.34,'wood',o,false);
// Awards: bench and plant
box(4.55,4.2,1.05,1.5,.08,.42,'wood',aw,false);for(const x of [3.95,5.15])box(x,4.06,1.05,.06,.24,.36,'ink',aw,false);plant(6.35,3.9,1.1,.7);
// Atrium: pendant lights
for(const [y,z] of [[6.4,.1],[5.9,.9]]){cylinder(.35,(8.0+y)/2,z,.01,8.0-y,'ink');sphere(.35,y-.12,z,.16,'paper')}
let night=false;try{const saved=localStorage.getItem('zoya-house-time');const hr=new Date().getHours();night=saved?saved==='night':(hr>=19||hr<6)}catch{}
let nightMix=night?1:0;const C=a=>new T.Color(a);
const palette=[[mountMat,0x4a68cc,0x1c2b78],[snowMat,0xf4f7ff,0x8ea2e6],[farMat,0x8ba6ee,0x2a3a8c],[shadeFront,0x3a56b8,0x16226a],[shadeBack,0x7592e2,0x223280],[snowShade,0xc9d6fb,0x6c80cc],[lakeMat,0x5b86e8,0x1d2f86],[waterMat,0x4a74de,0x18287a],[grassMat,0x8a9a3e,0x2c3a40],[walkMat,0xf1e9d8,0x5a6292],[roadMat,0x8b93ad,0x2f3766],[leafA,0x7c8f3a,0x24383a],[leafB,0x55682a,0x1a2a30],[trunkMat,0x6b4f35,0x2a2438],[poleMat,0x5a4632,0x24203a],[cloudMat,0xf3f6ff,0x3c4c9e],[streakMat,0x9dbbf5,0x2a3e9a],[reflMat,0x3f63d2,0x2a2f78],[reedMat,0x55682a,0x1a2a30],[glassMaterial,0xd5deef,0xffc46e],[lampHead,0xe9e4da,0xffd27a]].map(([m,d,n])=>[m,C(d),C(n)]);
const bgDay=C(0x2f55d4),bgNight=C(0x101c62),hemiNight=C(0x8d9cff),white=C(0xffffff);
function applyTime(k){for(const [m,d,n] of palette)m.color.copy(d).lerp(n,k);glassMaterial.opacity=.34+k*.52;hemi.intensity=2.6-k*1.85;hemi.color.copy(white).lerp(hemiNight,k);sun.intensity=1.7-k*1.55;amb.intensity=.24+k*.08;skyNightMat.opacity=k;starMat.opacity=k;vendGlow.material.opacity=k*.55;streetLight.intensity=k*3;scene.background.copy(bgDay).lerp(bgNight,k)}
const timeButton=document.querySelector('#time-toggle');
function setNight(n,save=true){night=n;document.body.classList.toggle('night',night);if(timeButton){timeButton.textContent=night?'☾ 夜晚':'☀ 白天';timeButton.setAttribute('aria-pressed',String(night))}if(save)try{localStorage.setItem('zoya-house-time',night?'night':'day')}catch{}}
setNight(night,false);applyTime(nightMix);if(timeButton)timeButton.onclick=()=>setNight(!night);
const bubble=document.createElement('div');bubble.id='milli-bubble';bubble.hidden=true;bubble.dataset.noTranslate='';document.body.append(bubble);let bubbleTime=0;
function milliSay(zh,en,secs=3){bubble.textContent=language==='en'?en:zh;bubbleTime=secs}
let catTargetX=.3,catWalkT=0;const catSpot={about:-6.9,portfolio:-6.9,awards:7.3,other:7.3,atrium:.3};

let seed=43;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}const pts=[];for(let i=0;i<600;i++)pts.push((rand()-.5)*16,-.16-rand()*.81,1.895);const pg=new T.BufferGeometry();pg.setAttribute('position',new T.Float32BufferAttribute(pts,3));scene.add(new T.Points(pg,new T.PointsMaterial({size:.014,color:0xa9aaa3,sizeAttenuation:true})));
// Small bedside frame: real photos can be selected locally without uploading.
box(-5.35,5.16,-.56,.41,.54,.055,'ink',a);box(-5.35,5.16,-.526,.35,.48,.015,'paper',a);
const portraitMaterial=new T.MeshBasicMaterial({color:0xc4c9ca});
const portrait=new T.Mesh(new T.PlaneGeometry(.31,.44),portraitMaterial);portrait.position.set(-5.35,5.16,-.512);a.add(portrait);
applyPortrait=async img=>{const texture=new T.Texture(img);texture.colorSpace=T.SRGBColorSpace;texture.needsUpdate=true;if(portraitMaterial.map)portraitMaterial.map.dispose();portraitMaterial.map=texture;portraitMaterial.color.set(0xffffff);portraitMaterial.needsUpdate=true;const aspect=img.naturalWidth/img.naturalHeight,frameAspect=.31/.44;portrait.scale.set(aspect<frameAspect?aspect/frameAspect:1,aspect>frameAspect?frameAspect/aspect:1,1)};
loadPortrait(applyPortrait);
const rooms={atrium:{center:[.45,3.25,0],w:4.5,h:6.4},about:{center:[-4.875,5.7,0],w:8.05,h:3.12},portfolio:{center:[-4.55,2,0],w:7.4,h:3.5},awards:{center:[4.9,5.6,0],w:4.3,h:3.22},other:{center:[4.18,1.69,0],w:5.19,h:3.35}};
const targets=[],furniture=[];const hitMaterial=new T.MeshBasicMaterial({visible:false});
Object.entries(rooms).forEach(([id,r])=>{const m=box(r.center[0],r.center[1],1.95,r.w,r.h,.04,hitMaterial,scene,false);m.userData.room=id;if(id!=='atrium')targets.push(m)});
function hotspot(room,key,x,y,z,w,h,d){const m=box(x,y,z,w,h,d,hitMaterial,scene,false);m.userData={room,key};furniture.push(m)}
hotspot('about','aboutArt',-4.05,6.25,-1.58,1.20,1.50,.20);hotspot('about','contact',-8.10,4.72,.62,.77,1.10,.80);hotspot('portfolio','computer',-3.16,1.88,.20,1.18,.76,.18);
hotspot('about','photo',-5.35,5.16,-.50,.49,.62,.14);hotspot('about','lamp',-5.91,5.13,-.76,.45,.65,.45);
hotspot('portfolio','model',-4.65,1.55,.65,1.3,.60,.78);hotspot('portfolio','books',-2.84,1.8,-1.3,2.85,2.35,.6);
box(3.15,.81,-1.22,.42,.07,.28,'paper',o,false);box(3.15,.855,-1.12,.3,.02,.06,'ink',o,false);softBox(3.55,.8,-1.0,.24,.05,.14,'orange',o,.02);hotspot('other','game',3.3,.85,-1.15,.9,.3,.55);hotspot('other','screen',4.15,2.13,-1.48,3.5,1.94,.15);hotspot('other','cinemaLamp',6.50,2.15,.18,.36,.54,.40);
hotspot('awards','trophy',4.72,6.59,-1.27,2.1,.94,.6);hotspot('awards','certificates',4.8,5.54,-1.53,2.6,1.08,.25);hotspot('atrium','guestbook',-.63,.76,1.38,.65,.55,.60);

// Small tactile details, with their own pivots and grounded supports.
const mailbox=new T.Group();mailbox.position.set(-7.85,.13,1.04);scene.add(mailbox);
cylinder(0,.45,0,.045,.9,'ink',mailbox);box(0,.015,0,.38,.03,.32,'ink',mailbox,false);
softBox(0,1.01,0,.62,.40,.39,'blue',mailbox,.07);
const mailDoor=new T.Group();mailDoor.position.set(0,.81,.205);mailbox.add(mailDoor);
softBox(0,.20,0,.60,.38,.035,'blue',mailDoor,.025);box(0,.23,.026,.30,.025,.015,'ink',mailDoor,false);
box(0,.09,.028,.22,.07,.015,'paper',mailDoor,false);
let mailboxOpen=false;
const cat=new T.Group();cat.position.set(.3,.15,1.65);cat.scale.setScalar(1.35);scene.add(cat);
const furMat=new T.MeshStandardMaterial({color:0xfbf8f2,roughness:.95}),pinkMat=new T.MeshStandardMaterial({color:0xf3aebd,roughness:.9}),eyeMat=new T.MeshBasicMaterial({color:0x23263b}),shineMat=new T.MeshBasicMaterial({color:0xffffff});
function ball(x,y,z,r,m,parent){const b=new T.Mesh(new T.SphereGeometry(r,20,14),m);b.position.set(x,y,z);parent.add(b);return b}
const catBody=ball(0,.19,-.03,.19,furMat,cat);catBody.scale.set(1,.92,1.18);
for(const [x,z] of [[-.085,.13],[.085,.13],[-.1,-.16],[.1,-.16]])ball(x,.045,z,.058,furMat,cat).scale.set(1,.72,1.25);
const catHead=new T.Group();catHead.position.set(0,.44,.09);cat.add(catHead);
ball(0,0,0,.215,furMat,catHead).scale.set(1.14,.96,1);
for(const sd of [-1,1]){const ear=new T.Mesh(new T.ConeGeometry(.08,.16,14),furMat);ear.position.set(sd*.135,.18,-.01);ear.rotation.z=-sd*.36;catHead.add(ear);const inner=new T.Mesh(new T.ConeGeometry(.045,.095,14),pinkMat);inner.position.set(sd*.13,.165,.035);inner.rotation.z=-sd*.36;catHead.add(inner);
 const eye=ball(sd*.088,.012,.19,.038,eyeMat,catHead);eye.scale.set(1,1.18,.55);ball(sd*.088+.013,.03,.214,.012,shineMat,catHead);
 const blush=ball(sd*.145,-.06,.162,.034,pinkMat,catHead);blush.scale.set(1.25,.6,.35);
 for(const k of [-1,1]){const w=new T.Mesh(new T.BoxGeometry(.11,.006,.006),eyeMat);w.position.set(sd*.2,-.03+k*.018,.15);w.rotation.z=sd*k*.12;catHead.add(w)}}
ball(0,-.038,.21,.017,pinkMat,catHead).scale.set(1.3,.8,.8);
const tailPivot=new T.Group();tailPivot.position.set(0,.2,-.24);cat.add(tailPivot);
const tail=new T.Mesh(new T.TorusGeometry(.12,.034,10,22,Math.PI*1.15),furMat);tail.rotation.set(0,Math.PI/2,-.35);tail.position.set(0,.1,-.06);tailPivot.add(tail);ball(0,.24,-.05,.04,furMat,tailPivot);
// ---- Milli: the rigged cat from the game, walking real routes through the house ----
const P={S:[.3,-.11,2.6],D:[.3,.15,1.65],AT:[-.1,.15,1.75],P1:[-1.0,.15,1.65],PS:[-2.3,.15,1.65],C1:[1.2,.15,.9],C2:[2.2,.12,.9],CS:[2.6,.12,.25],CS2:[3.55,.12,.45],
 F1b:[.91,.15,1.45],F1t:[.91,2.17,-1.45],L1:[.91,2.17,-2.15],L2:[-.38,2.17,-2.15],F2b:[-.38,2.17,-1.45],F2t:[-.38,4.2,1.3],U:[-.38,4.2,1.8],
 B1:[-1.6,4.2,1.75],BS:[-2.3,4.2,1.7],G1:[1.2,4.2,1.9],G2:[2.25,4.2,1.3],G3:[3.0,4.12,.75],G4:[3.4,3.97,.75],AS:[3.7,3.9,1.3]};
const stairs=['D','F1b','F1t','L1','L2','F2b','F2t','U'];
const routes={home:['D'],atrium:['D','AT'],portfolio:['D','P1','PS'],other:['D','C1','C2','CS','CS2'],about:[...stairs,'B1','BS'],awards:[...stairs,'G1','G2','G3','G4','AS']};
let catRoute=routes.home,catQueue=[],catMixer=null,catWalk=null,catIdleT=0,catModel=null,lieQ=[],lieY=0;
// A comfortable resting place in each room: she jumps up and lies down there.
const rests={portfolio:{p:[-2.42,1.27,1.03],r:Math.PI/2},awards:{p:[4.55,4.24,1.05],r:Math.PI/2},other:{p:[4.6,1.09,1.34],r:Math.PI/2},about:{p:[-2.9,4.81,.55],r:Math.PI/2}};
let catDest='home',catState='idle',jump=null;
function enterRest(){catState='rest';if(!catMixer)return;catMixer.setTime(1.0);for(const [b,q] of lieQ)b.quaternion.copy(q);catModel.position.y=lieY}
function exitRest(){catState='idle';if(catModel)catModel.position.y=0;if(catMixer)catMixer.setTime(catIdleT)}
function sendCat(id){const next=routes[id]||routes.home;let k=0;while(k<catRoute.length&&k<next.length&&catRoute[k]===next[k])k++;
 const floor=P[catRoute.at(-1)];
 catQueue=[...catRoute.slice(k-1,catRoute.length-1).reverse(),...next.slice(k)].map(n=>P[n]);
 if(catState==='rest'){exitRest();catQueue.unshift({jump:floor})}
 else if(jump&&jump.rest){jump.rest=false;catQueue.unshift({jump:floor})}
 catRoute=next;catDest=id}
(async()=>{try{
 const {FBXLoader}=await import('./addons/loaders/FBXLoader.js');
 const model=await new FBXLoader().loadAsync('cat_rigged.fbx');
 const fur=new T.MeshStandardMaterial({color:0xfbf8f2,roughness:.92,flatShading:true});
 model.traverse(m=>{if(m.isMesh){m.material=fur;m.castShadow=false;m.frustumCulled=false}});
 const s=1/70/1.35;model.scale.setScalar(s);model.rotation.y=-Math.PI/2;
 const clip=model.animations.find(a=>a.name==='Armature|ArmatureAction')||model.animations[0];
 catMixer=new T.AnimationMixer(model);catWalk=catMixer.clipAction(clip);catWalk.play();
 // Find the frame where all four paws are lowest, and use it as the standing pose.
 const feet=[];model.traverse(m=>{if(m.isBone&&/leg_.*_4_end/.test(m.name))feet.push(m)});let best=1e9;const v=new T.Vector3();
 for(let t=0;t<clip.duration;t+=.05){catMixer.setTime(t);model.updateMatrixWorld(true);let hi=-1e9;for(const f of feet){f.getWorldPosition(v);hi=Math.max(hi,v.y)}if(hi<best){best=hi;catIdleT=t}}
 // Lying pose: front paws stretched forward, hind legs stretched back, tail curled to the side.
 const B={};model.traverse(m=>{if(m.isBone)B[m.name]=m});
 for(const c of [...cat.children])c.visible=false;cat.add(model);catModel=model;
 catMixer.setTime(1.0);model.updateMatrixWorld(true);const mq=model.getWorldQuaternion(new T.Quaternion()),wp=n=>B[n].getWorldPosition(new T.Vector3());
 const lieSpec=[['leg_front_left_1','leg_front_left_4_end',[1,-.35,.1]],['leg_front_right_1','leg_front_right_4_end',[1,-.35,-.1]],['leg_back_left_1','leg_back_left_4_end',[-1,-.3,.3]],['leg_back_right_1','leg_back_right_4_end',[-1,-.3,-.3]],['tail_1','tail_4_end',[-.35,-.35,1]],['neck','head',[1,.15,0]]];
 for(const [r,e,t] of lieSpec){if(!B[r]||!B[e])continue;model.updateMatrixWorld(true);const d=wp(e).sub(wp(r)).normalize(),tw=new T.Vector3(...t).normalize().applyQuaternion(mq),q=new T.Quaternion().setFromUnitVectors(d,tw),wq=B[r].getWorldQuaternion(new T.Quaternion()),pq=B[r].parent.getWorldQuaternion(new T.Quaternion());B[r].quaternion.copy(pq.invert().multiply(q.multiply(wq)))}
 model.updateMatrixWorld(true);lieQ=lieSpec.filter(([r])=>B[r]).map(([r])=>[B[r],B[r].quaternion.clone()]);
 let low=1e9;for(const b of Object.values(B)){const y=model.worldToLocal(b.getWorldPosition(new T.Vector3())).y-(/body|pelvis/.test(b.name)?5.5:0);low=Math.min(low,y)}lieY=-low*s;
 catMixer.setTime(catIdleT);
}catch(e){console.warn('Milli model unavailable, keeping the simple cat',e)}})();
rod([-7.23,7.20,.25],[-8.03,7.20,.25],.018,'ink',scene);rod([-7.23,6.98,.25],[-7.65,7.20,.25],.013,'ink',scene);
const chime=new T.Group();chime.position.set(-8.03,7.20,.25);a.add(chime);
cylinder(0,-.18,0,.009,.36,'ink',chime);cylinder(0,-.38,0,.17,.035,'wood',chime);
const chimeSwing=new T.Group();chimeSwing.position.y=-.40;chime.add(chimeSwing);
for(const [i,x] of [-.11,0,.11].entries()){cylinder(x,-.12,0,.006,.24,'ink',chimeSwing);cylinder(x,-.34-i*.03,0,.025,.31+i*.06,'blue',chimeSwing);}
let catTime=0,chimeTime=0;
hotspot('portfolio','mailbox',-7.85,1.09,1.04,.72,.68,.55);
hotspot('atrium','cat',.3,.5,2.6,.9,1.2,.9);const catHit=furniture[furniture.length-1];
hotspot('about','chime',-8.03,6.65,.25,.62,1.15,.50);
// Allow these small discoveries directly from the overview too.
const discoveries=furniture.filter(m=>['mailbox','cat','chime'].includes(m.userData.key));
const tooltip=document.createElement('div');tooltip.id='object-tooltip';tooltip.hidden=true;tooltip.dataset.noTranslate='';document.body.append(tooltip);
const actionLabels={mailbox:['打开邮箱','Open mailbox'],cat:['和小猫打招呼','Say hello to the cat'],chime:['拨动风铃','Nudge the wind chime'],model:['转动建筑模型','Rotate the model'],photo:['查看照片','View photo'],aboutArt:['了解我','About me'],contact:['查看社交媒体','Social media'],lamp:['开关床头灯','Toggle bedside lamp'],cinemaLamp:['开关壁灯','Toggle wall light'],computer:['查看空间设计作品','Explore spatial design'],game:['玩《米利》','Play Millie'],books:['浏览作品书架','Browse projects'],screen:['切换屏幕画面','Change the screen'],trophy:['查看奖项','View awards'],certificates:['查看证书','View certificates'],guestbook:['留下留言','Leave a note']};
const roomLabels={about:['进入卧室 · 关于我','Enter bedroom · About me'],portfolio:['进入书房 · 空间设计','Enter study · Spatial design'],other:['进入影院 · 数字与视觉','Enter cinema · Digital and visual'],awards:['进入荣誉室','Enter awards gallery'],atrium:['走近树下留言簿','Explore the guestbook']};
let litMeshes=[],edgeObjects=[];
function clearFeedback(){for(const [mesh,material] of litMeshes){mesh.material.dispose();mesh.material=material;}litMeshes=[];for(const line of edgeObjects){line.parent.remove(line);line.geometry.dispose();line.material.dispose();}edgeObjects=[];tooltip.hidden=true;}
function showFeedback(hit){clearFeedback();if(!hit)return;
 const key=hit.userData.key;const selected=[];
 if(key){const bounds=new T.Box3().setFromObject(hit);scene.traverse(m=>{if(!m.isMesh||m.material===hitMaterial||!m.material.emissive)return;const pos=new T.Vector3();m.getWorldPosition(pos);if(bounds.containsPoint(pos))selected.push(m);});}
 else groups[hit.userData.room]?.traverse(m=>{if(m.isMesh&&m.material.emissive)selected.push(m)});
 for(const mesh of selected){const original=mesh.material;mesh.material=original.clone();mesh.material.emissive.set(0xffcf94);mesh.material.emissiveIntensity=key?.20:.08;litMeshes.push([mesh,original]);
 if(key){const edge=new T.LineSegments(new T.EdgesGeometry(mesh.geometry,32),new T.LineBasicMaterial({color:0x8ca9bb,transparent:true,opacity:.65,depthWrite:false}));mesh.add(edge);edgeObjects.push(edge);}}
}
let feedbackHit=null;
function clearHover(){clearFeedback();feedbackHit=null;hoverObject=null;setHover(null);document.querySelectorAll('[data-object]').forEach(b=>b.classList.remove('active'));}

const bedsideLight=new T.PointLight(0xffdeb0,0,3,2);bedsideLight.position.set(-5.91,5.27,-.6);scene.add(bedsideLight);
const cinemaLight=new T.PointLight(0xffdeb0,0,4,2);cinemaLight.position.set(6.28,2.15,.18);scene.add(cinemaLight);
bedsideBulb.material=bedsideBulb.material.clone();cinemaBulb.material=cinemaBulb.material.clone();
let screenIndex=0;const states={lamp:false,cinemaLamp:false};
interact=key=>{
 const hint=document.querySelector('#interaction-hint');
 clearHover();
 if(key==='mailbox'){mailboxOpen=true;openMailbox();return}
 if(key==='cat'){catTime=2.4;hint.textContent='小猫向你打了个招呼';milliSay('喵～欢迎来玩','Meow! Welcome in.',2.6);return}
 if(key==='chime'){chimeTime=3;hint.textContent='风铃轻轻摇摆';return}
 if(key==='contact'){document.querySelector('#contact-dialog').showModal();return}
 if(key==='aboutArt'){fillDirectory();setDirectory(true);return}
 if(key==='guestbook'){openGuestbook();return}
 if(key==='photo'){photoDialog.showModal();return}
 if(key==='lamp'||key==='cinemaLamp'){states[key]=!states[key];const on=states[key],bulb=key==='lamp'?bedsideBulb:cinemaBulb,light=key==='lamp'?bedsideLight:cinemaLight;bulb.material.emissive.set(on?0xffc785:0x000000);bulb.material.emissiveIntensity=on?.5:0;light.intensity=on?3:0;hint.textContent=(key==='lamp'?'床头灯':'右墙壁灯')+(on?'已打开':'已关闭');return}
 if(key==='screen'){screenIndex=(screenIndex+1)%3;screenShape.position.x=4.03+[0,.4,-.4][screenIndex];screenShape2.position.y=1.79+[0,.4,.2][screenIndex];hint.textContent='空间构成 '+(screenIndex+1)+' / 3 · 再次点击屏幕切换';return}
 if(key==='game'){milliSay('一起玩吧！','Let\'s play!',2);setTimeout(()=>{try{window.top.location.href='/cat-game/'}catch{location.href='/cat-game/'}},700);return}
 if(key==='trophy'){trophy.rotation.y+=Math.PI/4;hoop.rotation.y+=Math.PI/6}
 if(key==='model'){modelTurn();hint.textContent='模型已转动 · 再次点击换个方向';return}
 fillDirectory();setDirectory(true);
};
let modelTarget=0;function modelTurn(){modelTarget+=Math.PI/4}
let hover=null,hoverObject=null,mouse=new T.Vector2(),pointer=new T.Vector2(0,0),view={x:-.725,y:4.4,yaw:0,pitch:0,distance:29},desired={...view},baseDistance=29,roomDistance=14,zoomFactor=1;
setHover=id=>{hover=id;document.querySelectorAll('.room-label').forEach(el=>el.classList.toggle('active',el.id==='label-'+id));host.style.cursor=id?'pointer':active?'grab':'default'};
const atriumEntry=box(.1,1.0,2.01,1.35,1.60,.04,hitMaterial,scene,false);atriumEntry.userData.room='atrium';targets.push(atriumEntry);
const ray=new T.Raycaster();
function hitAt(e){const rect=host.getBoundingClientRect();mouse.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);pointer.copy(mouse);ray.setFromCamera(mouse,camera);if(!active){const discovery=ray.intersectObjects(discoveries)[0]?.object;if(discovery)return discovery;}return ray.intersectObjects(active?furniture.filter(m=>m.userData.room===active):targets)[0]?.object}
function hoverAt(e){if(document.querySelector('dialog[open]')){clearHover();return;}const hit=hitAt(e);hoverObject=hit?.userData.key||null;setHover(!active&&!hoverObject?hit?.userData.room||null:null);host.style.cursor=hit?'pointer':active?'grab':'default';
 if(hit!==feedbackHit){feedbackHit=hit;showFeedback(hit);}
 if(hit){const labels=hoverObject?actionLabels[hoverObject]:roomLabels[hit.userData.room];const label=labels?.[language==='en'?1:0]||'';if(tooltip.textContent!==label)tooltip.textContent=label;tooltip.hidden=false;const w=tooltip.offsetWidth,h=tooltip.offsetHeight;tooltip.style.left=Math.max(8,Math.min(e.clientX+16,innerWidth-w-8))+'px';tooltip.style.top=Math.max(8,Math.min(e.clientY+18,innerHeight-h-8))+'px';}else tooltip.hidden=true;
 document.querySelectorAll('[data-object]').forEach(b=>b.classList.toggle('active',b.dataset.object===hoverObject));}

let drag=null;
host.addEventListener('pointerdown',e=>{if(e.button!==0)return;host.focus({preventScroll:true});drag={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false};host.setPointerCapture(e.pointerId)});
host.addEventListener('pointermove',e=>{if(drag&&drag.id===e.pointerId){const dx=e.clientX-drag.lastX,dy=e.clientY-drag.lastY;drag.lastX=e.clientX;drag.lastY=e.clientY;if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5)drag.moved=true;if(active&&drag.moved){clearHover();adjustView(-dx*.004,dy*.003,0);host.style.cursor='grabbing';return}}hoverAt(e)});
host.addEventListener('pointerup',e=>{if(!drag||drag.id!==e.pointerId)return;const click=!drag.moved;drag=null;if(host.hasPointerCapture(e.pointerId))host.releasePointerCapture(e.pointerId);if(click){const hit=hitAt(e);if(hit?.userData.key)interact(hit.userData.key);else if(hit)selectRoom(hit.userData.room)}hoverAt(e)});
host.addEventListener('pointercancel',()=>{drag=null});host.addEventListener('lostpointercapture',()=>{drag=null});host.addEventListener('pointerleave',()=>{if(!drag){pointer.set(0,0);clearHover()}});
host.addEventListener('wheel',e=>{if(!active)return;e.preventDefault();adjustView(0,0,-Math.sign(e.deltaY)*.055)},{passive:false});
host.addEventListener('keydown',e=>{if(!active)return;const keys={ArrowLeft:[-.07,0,0],ArrowRight:[.07,0,0],ArrowUp:[0,.04,0],ArrowDown:[0,-.04,0],'+':[0,0,.1],'=':[0,0,.1],'-':[0,0,-.1]};if(keys[e.key]){e.preventDefault();adjustView(...keys[e.key])}});
function fitDistance(id){const r=rooms[id],tangent=Math.tan(T.MathUtils.degToRad(camera.fov/2));return Math.max((r.h/2+.9)/tangent,(r.w/2+.5)/(tangent*camera.aspect))+1.9}
focusRoom=id=>{setTimeout(applyDirShift);clearHover();sendCat(id);if(id!=='atrium')milliSay('这边走～','This way!',2.6);pixelBoost=1.4;setPix();zoomFactor=1;roomDistance=fitDistance(id);const r=rooms[id];desired={x:r.center[0],y:r.center[1],yaw:0,pitch:0,distance:roomDistance}};
// Keep the room centred in the space left beside the directory panel.
function applyDirShift(){if(!active||!rooms[active])return;const w=host.clientWidth,panel=(!detail.hidden&&w>700)?Math.min(390,w*.9):0,r=rooms[active],tg=Math.tan(T.MathUtils.degToRad(camera.fov/2)),eff=(w-panel)/w;roomDistance=Math.max((r.h/2+.9)/tg,(r.w/2+.5)/(tg*camera.aspect*eff))+1.9;desired.distance=roomDistance/zoomFactor;const visW=2*desired.distance*Math.tan(T.MathUtils.degToRad(camera.fov/2))*camera.aspect;desired.x=rooms[active].center[0]+panel/2/w*visW}
window.addEventListener('house-directory',applyDirShift);
returnView=()=>{clearHover();sendCat('home');pixelBoost=1;setPix();milliSay('还想去哪间？','Where to next?',2.4);desired={x:-.725,y:4.4,yaw:0,pitch:0,distance:baseDistance};setHover(null)};
adjustView=(yaw,pitch,zoom)=>{if(!active)return;desired.yaw=T.MathUtils.clamp(desired.yaw+yaw,-.32,.32);desired.pitch=T.MathUtils.clamp(desired.pitch+pitch,-.12,.23);zoomFactor=T.MathUtils.clamp(zoomFactor+zoom,.82,1.42);desired.distance=roomDistance/zoomFactor};resetCamera=()=>{if(active)focusRoom(active)};
let firstFit=true;
function resize(){
 const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
 renderer.setPixelRatio(pixelBase()*pixelBoost);renderer.setSize(w,h);camera.aspect=w/h;
 const tangent=Math.tan(T.MathUtils.degToRad(camera.fov/2));
 // Reserve equal text gutters; include the terrace and foundation in the centre.
 let gutter=20;
 if(w>700){const bounds=host.getBoundingClientRect();gutter=w*.16;
 document.querySelectorAll('.room-label.left').forEach(el=>{gutter=Math.max(gutter,el.getBoundingClientRect().right-bounds.left+30)});
 document.querySelectorAll('.room-label.right').forEach(el=>{gutter=Math.max(gutter,bounds.right-el.getBoundingClientRect().left+30)});}
 const usable=Math.max(w*.25,w-2*gutter);
 baseDistance=Math.max(6.7/tangent,(w<700?7.4:8.95)/(tangent*camera.aspect*(usable/w)))+2.45;
 camera.updateProjectionMatrix();
 if(active){roomDistance=fitDistance(active);desired.distance=roomDistance/zoomFactor;applyDirShift();}
 else{desired.x=-.725;desired.distance=baseDistance;if(firstFit){view.x=desired.x;view.distance=baseDistance;}}
 firstFit=false;
}
new ResizeObserver(resize).observe(host);window.addEventListener('resize',resize);resize();
// ---- Performance: bake static geometry into a few merged meshes per material ----
// Everything that moves, changes at run time, is transparent, carries a texture or is used for
// picking stays a separate object. Merged meshes keep the original material objects (no clones),
// so applyTime() and the hover highlight keep working on them.
const perf={merged:0,removed:0};
{
 const keep=new Set([cat,miniature,mailDoor,chimeSwing,trophy,hoop,screenShape,screenShape2,bedsideBulb,cinemaBulb,portrait,vendGlow,roofSign,skyDay,skyNight,...clouds,...swayers.map(w=>w.o)]);
 const kept=o=>{for(let q=o;q;q=q.parent)if(keep.has(q))return true;return false};
 const hasMap=m=>m&&(m.map||m.alphaMap||m.envMap);
 const roomGroups=Object.values(groups);
 const roomOf=o=>{for(let q=o;q;q=q.parent)if(roomGroups.includes(q))return q;return scene};
 const hot=furniture.filter(h=>h!==catHit).map(h=>({h,box:new T.Box3().setFromObject(h),center:new T.Box3().setFromObject(h).getCenter(new T.Vector3())}));
 scene.updateMatrixWorld(true);
 const buckets=new Map(),lineBuckets=new Map(),drop=[];const v=new T.Vector3(),n=new T.Vector3(),wp=new T.Vector3();
 function bucket(map,key,make){let b=map.get(key);if(!b){b=make();map.set(key,b)}return b}
 function bakeMesh(mesh,matrix,into,parent,center,tag){
  let g=mesh.geometry;if(g.index)g=g.toNonIndexed();if(!g.attributes.normal)g.computeVertexNormals();
  const pos=g.attributes.position,nor=g.attributes.normal,nm=new T.Matrix3().getNormalMatrix(matrix);
  const groupsList=g.groups.length?g.groups:[{start:0,count:pos.count,materialIndex:0}];
  for(const gr of groupsList){const mat=Array.isArray(mesh.material)?mesh.material[gr.materialIndex]:mesh.material;if(!mat)continue;
   const b=bucket(into,tag+'|'+mat.uuid,()=>({mat,parent,center,pos:[],nor:[]}));
   for(let i=gr.start;i<gr.start+gr.count&&i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(matrix);if(center)v.sub(center);n.fromBufferAttribute(nor,i).applyMatrix3(nm).normalize();b.pos.push(v.x,v.y,v.z);b.nor.push(n.x,n.y,n.z)}}
  if(g!==mesh.geometry)g.dispose();
 }
 function bakeLine(line,matrix,into,parent){
  const g=line.geometry,pos=g.attributes.position,idx=g.index,b=bucket(into,line.material.uuid+'|'+parent.uuid,()=>({mat:line.material,parent,pos:[]}));
  const push=i=>{v.fromBufferAttribute(pos,i).applyMatrix4(matrix);b.pos.push(v.x,v.y,v.z)};
  if(line.isLineSegments){if(idx)for(let i=0;i<idx.count;i++)push(idx.getX(i));else for(let i=0;i<pos.count;i++)push(i)}
  else{const c=idx?idx.count:pos.count,at=i=>idx?idx.getX(i):i;for(let i=0;i+1<c;i++){push(at(i));push(at(i+1))}}
 }
 scene.traverse(o=>{
  if(kept(o)||!o.visible)return;
  if(o.isMesh&&!o.isInstancedMesh&&!o.isSkinnedMesh){const ms=[].concat(o.material);
   if(ms.some(m=>!m||m.visible===false||m.transparent||hasMap(m)))return;
   o.getWorldPosition(wp);const hit=hot.find(x=>x.box.containsPoint(wp));const parent=roomOf(o);
   bakeMesh(o,o.matrixWorld,buckets,parent,hit?hit.center:null,(hit?'h'+hot.indexOf(hit):'r')+parent.uuid);drop.push(o)}
  else if(o.isLine&&(o.material===lineMat||o.material===wireMat||!o.material.transparent)){bakeLine(o,o.matrixWorld,lineBuckets,scene);drop.push(o)}
 });
 // Moving pieces: merge only inside each piece, so the piece itself still turns or swings as one object.
 for(const piece of [miniature,mailDoor,chimeSwing]){const inv=new T.Matrix4().copy(piece.matrixWorld).invert(),local=new Map();
  piece.traverse(o=>{if(o===piece||!o.isMesh||[].concat(o.material).some(m=>m.transparent||hasMap(m)))return;bakeMesh(o,new T.Matrix4().multiplyMatrices(inv,o.matrixWorld),local,piece,null,'p');drop.push(o)});
  for(const b of local.values()){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.nor,3));piece.add(new T.Mesh(g,b.mat));perf.merged++}}
 for(const o of drop){o.parent?.remove(o);if(!o.isMesh||!keep.has(o))o.geometry?.dispose();perf.removed++}
 for(const b of buckets.values()){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.nor,3));const m=new T.Mesh(g,b.mat);if(b.center)m.position.copy(b.center);b.parent.add(m);perf.merged++}
 for(const b of lineBuckets.values()){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.pos,3));b.parent.add(new T.LineSegments(g,b.mat));perf.merged++}
}
// Grass blades and reeds: one instanced mesh per material. Each blade keeps its own object, which
// still sways; its world matrix is copied into the instance every frame.
const bladeSets=[];
{
 const unit=new T.BoxGeometry(1,1,1).translate(0,.5,0),byMat=new Map();
 for(const w of swayers){const list=w.o.isGroup?w.o.children:[w.o];for(const m of list){if(!m.isMesh||m.geometry?.type!=='BoxGeometry')continue;const pr=m.geometry.parameters;if(pr.width>.06)continue;
  const arr=byMat.get(m.material)||[];arr.push({m,s:new T.Matrix4().makeScale(pr.width,pr.height,pr.depth)});byMat.set(m.material,arr)}}
 for(const [mat,list] of byMat){const im=new T.InstancedMesh(unit,mat,list.length);im.frustumCulled=false;scene.add(im);for(const x of list){x.m.visible=false;x.m.geometry.dispose()}bladeSets.push({im,list})}
}
const bladeM=new T.Matrix4();
function updateBlades(){for(const {im,list} of bladeSets){for(let i=0;i<list.length;i++){const x=list[i];x.m.updateWorldMatrix(true,false);im.setMatrixAt(i,bladeM.multiplyMatrices(x.m.matrixWorld,x.s))}im.instanceMatrix.needsUpdate=true}}
updateBlades();
// ---- Redraw only as often as needed ----
let lastInput=performance.now(),lastDraw=0,lastBusy=true,rafId=0,paused=false;
for(const ev of ['pointermove','pointerdown','pointerup','wheel','keydown','click','resize'])window.addEventListener(ev,()=>{lastInput=performance.now()},{passive:true,capture:true});
function schedule(){if(!paused&&!rafId)rafId=requestAnimationFrame(t=>{rafId=0;render(t)})}
function pause(p){if(p===paused)return;paused=p;if(p){cancelAnimationFrame(rafId);rafId=0}else{previous=performance.now();lastInput=previous;schedule()}}
let pageHidden=document.hidden,offscreen=false;
document.addEventListener('visibilitychange',()=>{pageHidden=document.hidden;pause(pageHidden||offscreen)});
new IntersectionObserver(es=>{offscreen=!es[0].isIntersecting;pause(pageHidden||offscreen)}).observe(host);
let previous=performance.now();function render(now){
 if(!lastBusy&&!drag&&now-lastInput>150&&now-lastDraw<32){schedule();return}
 lastDraw=now;const dt=Math.min((now-previous)/1000,.05);previous=now;const t=motion?1-Math.exp(-dt*7):1;for(const k of Object.keys(view))view[k]+=(desired[k]-view[k])*t;const dx=motion&&!active?pointer.x*.10:0;const horizontal=view.distance*Math.cos(view.pitch);camera.position.set(view.x+Math.sin(view.yaw)*horizontal+dx,view.y+Math.sin(view.pitch)*view.distance,Math.cos(view.yaw)*horizontal);camera.lookAt(view.x,view.y,0);const ease=1-Math.exp(-dt*9),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 miniature.rotation.y+=(modelTarget-miniature.rotation.y)*(reduce?1:ease);
 if(!document.querySelector('#mailbox-dialog').open)mailboxOpen=false;
 mailDoor.rotation.x+=((mailboxOpen?1.25:0)-mailDoor.rotation.x)*(reduce?1:ease);
 catTime=Math.max(0,catTime-dt);chimeTime=Math.max(0,chimeTime-dt);
 catHead.rotation.y=catTime&&!reduce?Math.sin((2.4-catTime)*3)*.38* Math.min(1,catTime):0;
 tailPivot.rotation.z=catTime&&!reduce?Math.sin((2.4-catTime)*10)*.35*Math.min(1,catTime):0;
 chimeSwing.rotation.z=chimeTime&&!reduce?Math.sin((3-chimeTime)*8)*.22*chimeTime/3:0;
 nightMix+=((night?1:0)-nightMix)*(reduce?1:1-Math.exp(-dt*3));applyTime(nightMix);
 for(const [id,l] of Object.entries(roomLights)){const want=nightMix*2.2+((hover===id||active===id)?3.2:0);l.intensity+=(want-l.intensity)*(reduce?1:ease)}
 {const tt=now/1000;for(const w of swayers)w.o.rotation.z=reduce||!motion?0:Math.sin(tt*w.sp+w.ph)*w.amp+Math.sin(tt*w.sp*2.3+w.ph)*w.amp*.3;updateBlades()}
 if(motion&&!reduce)for(const c of clouds){c.position.x+=dt*.35;if(c.position.x>80)c.position.x=-80}
 if(!jump&&catQueue.length&&catQueue[0].jump){const j=catQueue.shift();jump={from:cat.position.toArray(),to:j.jump,t:0,rest:false};if(catMixer)catMixer.setTime(0)}
 if(!jump&&!catQueue.length&&rests[catDest]&&catState==='idle'){const r=rests[catDest];jump={from:cat.position.toArray(),to:r.p,t:0,rest:true,rot:r.r};catState='jump';if(catMixer)catMixer.setTime(0)}
 if(jump){jump.t=Math.min(1,jump.t+dt/(reduce?.01:.6));const k=jump.t,e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2,f=jump.from,g=jump.to,dx=g[0]-f[0],dz=g[2]-f[2];
  cat.position.set(f[0]+dx*e,f[1]+(g[1]-f[1])*e+Math.sin(Math.PI*k)*.45,f[2]+dz*e);
  const want=jump.rot??Math.atan2(dx,dz);let d=want-cat.rotation.y;d=Math.atan2(Math.sin(d),Math.cos(d));cat.rotation.y+=d*Math.min(1,dt*12);
  if(k>=1){const wasRest=jump.rest;jump=null;if(wasRest)enterRest();else{catState='idle';if(catMixer)catMixer.setTime(catIdleT)}}}
 else if(catQueue.length){const tg=catQueue[0],dx=tg[0]-cat.position.x,dy=tg[1]-cat.position.y,dz=tg[2]-cat.position.z,dist=Math.hypot(dx,dy,dz),step=dt*(reduce?99:2.1);
  if(dist<=step){cat.position.set(tg[0],tg[1],tg[2]);catQueue.shift()}else{cat.position.x+=dx/dist*step;cat.position.y+=dy/dist*step;cat.position.z+=dz/dist*step}
  if(Math.hypot(dx,dz)>.02){let d=Math.atan2(dx,dz)-cat.rotation.y;d=Math.atan2(Math.sin(d),Math.cos(d));cat.rotation.y+=d*Math.min(1,dt*9)}
  if(catMixer)catMixer.update(reduce?0:dt*1.25)}
 else if(catState==='idle'){let d=.95-cat.rotation.y;d=Math.atan2(Math.sin(d),Math.cos(d));cat.rotation.y+=d*Math.min(1,dt*4);if(catMixer){catWalk.time+=(catIdleT-catWalk.time)*Math.min(1,dt*8);catMixer.update(0)}}
 catHit.position.set(cat.position.x,cat.position.y+.6,cat.position.z);
 if(bubbleTime>0){bubbleTime-=dt;const below=innerWidth<700;bubble.classList.toggle('below',below);const v=new T.Vector3(cat.position.x,cat.position.y+(below?0:1.25),cat.position.z).project(camera),r=host.getBoundingClientRect(),on=v.z<1&&Math.abs(v.x)<.98&&v.y<.95&&v.y>-1;bubble.hidden=!on;if(on){bubble.style.left=(r.left+(v.x+1)/2*r.width)+'px';bubble.style.top=(r.top+(1-v.y)/2*r.height)+'px'}}else bubble.hidden=true;
 const settling=Object.keys(view).some(k=>Math.abs(desired[k]-view[k])>1e-3)||Math.abs(modelTarget-miniature.rotation.y)>1e-3||Math.abs((mailboxOpen?1.25:0)-mailDoor.rotation.x)>1e-3||Math.abs((night?1:0)-nightMix)>1e-3||Object.entries(roomLights).some(([id,l])=>Math.abs(nightMix*2.2+((hover===id||active===id)?3.2:0)-l.intensity)>.01);
 lastBusy=settling||catTime>0||chimeTime>0||bubbleTime>0||catQueue.length>0||!!jump||!!drag;
 renderer.render(scene,camera);schedule()}schedule();document.querySelector('#loading').hidden=true;setTimeout(()=>milliSay('我是米利，点一个房间，我带你去～',"I'm Millie. Pick a room and I'll show you around!",5),900);
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();document.querySelector('#fallback').hidden=false;host.hidden=true});
}catch(error){console.error('3D scene unavailable',error);document.querySelector('#canvas').hidden=true;document.querySelector('#fallback').hidden=false;document.querySelector('#loading').hidden=true;motionButton.hidden=true;document.querySelector('#time-toggle')?.remove();}

// Same-origin bridge: existing project slugs are supplied by the Next page.
let linkedProjects=[];
const originalFillDirectory=fillDirectory;
function kind(project){return categoryBySlug[project.slug] || (project.category.some(c=>/graphic|visual|平面|视觉/i.test(c))?'graphic':'spatial');}
fillDirectory=function(){
 originalFillDirectory();
 if(active==='portfolio'||active==='other'){
 const container=document.querySelector('#detail-body');container.replaceChildren();
 const items=linkedProjects.filter(p=>kind(p)===(active==='portfolio'?'spatial':'graphic')).sort((a,b)=>a.order-b.order);
 if(!items.length){const text=document.createElement('p');text.textContent=language==='en'?'No projects in this category yet.':'此分类暂未添加项目。';text.dataset.noTranslate='';container.append(text);return;}
 const list=document.createElement('ul');list.dataset.noTranslate='';
 const isUI=p=>p.category.some(c=>/^(ui|ux|uiux)$/i.test(c));
 const orderedItems=active==='other'?[...items.filter(p=>!isUI(p)),...items.filter(isUI)]:items;
 let uiHeadingAdded=false;
 for(const project of orderedItems){if(active==='other'&&isUI(project)&&!uiHeadingAdded){const heading=document.createElement('li');heading.className='uiux-section-heading';const label=document.createElement('h2');label.textContent=language==='en'?'UI / UX Projects':'UI / UX 作品';label.style.cssText='font-size:18px;margin:22px 0 8px';heading.append(label);list.append(heading);uiHeadingAdded=true;}const li=document.createElement('li'),link=document.createElement('a'),meta=document.createElement('small');link.textContent=project.title[language]||project.title.zh;link.href='/projects/'+encodeURIComponent(project.slug)+'?lang='+language;link.target='_top';link.onclick=e=>{if(parent!==window){e.preventDefault();parent.postMessage({type:'house-project',slug:project.slug,language},location.origin);}};meta.textContent=project.year;li.append(link,meta);list.append(li);}container.append(list);
 }
 renderProfile(active, document.querySelector('#detail-body'), language);
 if(active==='about'&&profile.resumeUrl){const old=document.querySelector('.resume-download');if(old){const a=document.createElement('a');a.className='resume-download';a.textContent=language==='en'?'Download CV PDF':'下载简历 PDF';a.href=profile.resumeUrl;a.download='Zoya-Yin-CV.pdf';old.replaceWith(a);}}
};
const fillLinked=fillDirectory;
fillDirectory=function(){
 fillLinked();if(active!=='portfolio'&&active!=='other')return;
 const en=language==='en',container=document.querySelector('#detail-body');container.replaceChildren();container.dataset.noTranslate='';
 const intro=document.createElement('p');intro.textContent=active==='portfolio'?(en?'Space, public life and everyday rituals.':'空间、公共性与日常生活。'):(en?'Interfaces, games and visual work made for screens.':'为屏幕而做的界面、游戏与视觉作品。');container.append(intro);
 const clean=p=>(p.title[language]||p.title.zh).replace(/^UI ?设计 · |^UI Design · /,'');
 const asItem=p=>({title:clean(p),meta:p.year,slug:p.slug});
 const items=linkedProjects.filter(p=>kind(p)===(active==='portfolio'?'spatial':'graphic')).sort((a,b)=>a.order-b.order);
 const has=(p,re)=>p.category.some(c=>re.test(c));
 const groups=active==='portfolio'
  ?[[en?'Architecture and urban':'建筑与城市',items.filter(p=>has(p,/architecture|urban/i)).map(asItem)],[en?'Installations and builds':'装置与搭建',items.filter(p=>!has(p,/architecture|urban/i)).map(asItem)]]
  :[[en?'UI / UX product design':'UI / UX 产品设计',items.filter(p=>has(p,/^(ui|ux|uiux)$/i)).map(asItem)],[en?'Game':'游戏',[{title:en?'Millie · playable demo':'《米利》试玩版',meta:en?'Unity game · 2026':'Unity 小游戏 · 2026',href:'/cat-game/'},{title:en?'Crispy Squishies · play':'《脆皮捏捏》',meta:en?'Web game · 2026':'网页小游戏 · 2026',href:'/squishy'}]],[en?'Visual work and internship tools':'视觉与实习作品',items.filter(p=>!has(p,/^(ui|ux|uiux)$/i)).map(asItem)]];
 let n=0;
 for(const [label,list] of groups){if(!list.length)continue;const h=document.createElement('h2');h.textContent=label;container.append(h);const ul=document.createElement('ul');
  for(const it of list){n++;const li=document.createElement('li'),link=document.createElement('a'),meta=document.createElement('small'),num=document.createElement('span');num.className='dir-num';num.textContent=String(n).padStart(2,'0');link.textContent=it.title;link.target='_top';
   if(it.slug){link.href='/projects/'+encodeURIComponent(it.slug)+'?lang='+language;link.onclick=e=>{if(parent!==window){e.preventDefault();parent.postMessage({type:'house-project',slug:it.slug,language},location.origin)}}}else link.href=it.href;
   meta.textContent=it.meta;li.append(num,link,meta);ul.append(li)}
  container.append(ul)}
 if(!n){const p=document.createElement('p');p.className='muted';p.textContent=en?'Projects are loading…':'作品加载中…';container.append(p)}
};
window.addEventListener('house-language-change',()=>{if(active)fillDirectory();requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));});
window.addEventListener('message',event=>{
 if(event.origin!==location.origin||event.source!==parent||!event.data)return;
 if(event.data.type==='house-ping'){parent.postMessage({type:'house-ready'},location.origin);return;}
 if(event.data.type!=='house-init'||!Array.isArray(event.data.projects))return;
 linkedProjects=event.data.projects.filter(p=>typeof p.slug==='string'&&p.title&&Array.isArray(p.category));setLanguage(event.data.language);if(active)fillDirectory();
});
if(parent!==window)parent.postMessage({type:'house-ready'},location.origin);
if(profile.socials.length){const dl=document.querySelector('#contact-dialog dl');dl.replaceChildren();
 const add=(label,text,href)=>{const dt=document.createElement('dt'),dd=document.createElement('dd'),a=document.createElement('a');dt.textContent=label;a.textContent=text;a.href=href;a.target='_blank';a.rel='noopener noreferrer';dd.append(a);dl.append(dt,dd);};

 for(const social of profile.socials)if(/^https?:\/\//.test(social.url))add(social.label,social.account,social.url);
}
