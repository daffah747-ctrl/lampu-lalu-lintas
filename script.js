(function(){
var cv=document.getElementById('c'),ctx=cv.getContext('2d'),W=640,SC=cv.width/W;
var STOP=236,DEC=150,ACC=70,YEL=3,ALLRED=2;
// arah: sudut rotasi + titik asal di kanvas. Koordinat lokal: x = arah jalan, y = kanan pengemudi.
var DIR={
 E:{a:0,ox:0,oy:320,grp:'ew',name:'Dari barat'},
 W:{a:Math.PI,ox:640,oy:320,grp:'ew',name:'Dari timur'},
 S:{a:Math.PI/2,ox:320,oy:0,grp:'ns',name:'Dari utara'},
 N:{a:-Math.PI/2,ox:320,oy:640,grp:'ns',name:'Dari selatan'}
};
var KEYS=['S','N','E','W'];
var green=10,phases;
function mk(){phases=[
 {d:green,ns:'g',ew:'r',t:'Utara–Selatan hijau'},{d:YEL,ns:'y',ew:'r',t:'Utara–Selatan kuning'},{d:ALLRED,ns:'r',ew:'r',t:'Semua merah'},
 {d:green,ns:'r',ew:'g',t:'Timur–Barat hijau'},{d:YEL,ns:'r',ew:'y',t:'Timur–Barat kuning'},{d:ALLRED,ns:'r',ew:'r',t:'Semua merah'}];}
mk();
var pi=0,pt=0,paused=false,speed=1,density=3,passed=0;
function state(k){return phases[pi][DIR[k].grp];}
// panel
var heads=document.getElementById('heads');
KEYS.forEach(function(k){
 var d=document.createElement('div');d.className='head';
 d.innerHTML='<div class="box" id="b'+k+'"><i class="lamp r"></i><i class="lamp y"></i><i class="lamp g"></i></div>'+DIR[k].name;
 heads.appendChild(d);});
function paint(){
 KEYS.forEach(function(k){var s=state(k),ls=document.querySelectorAll('#b'+k+' .lamp');
  ls[0].classList.toggle('on',s==='r');ls[1].classList.toggle('on',s==='y');ls[2].classList.toggle('on',s==='g');});
 document.getElementById('ph').textContent=phases[pi].t;}
// kendaraan
var cars={S:[],N:[],E:[],W:[]},nextSpawn={S:1,N:2,E:.5,W:1.5};
var COL=['#c93a3a','#2f6db5','#e3e3e0','#2c2e33','#d9a21b','#3f8f5a','#8c8f96','#7a3fa0'];
function spawn(k){
 var g=cars[k],moto=Math.random()<.2,len=moto?22:34;
 for(var i=0;i<g.length;i++)if(g[i].s-g[i].len<16+len*0)return;
 g.push({s:0,v:70,len:len,w:moto?7:18,moto:moto,vmax:(moto?125:105)+Math.random()*10,col:COL[Math.floor(Math.random()*COL.length)],br:false,counted:false});
}
function step(dt){
 pt+=dt;
 if(pt>=phases[pi].d){pt=0;pi=(pi+1)%phases.length;paint();}
 KEYS.forEach(function(k){
  nextSpawn[k]-=dt;
  if(nextSpawn[k]<=0){spawn(k);nextSpawn[k]=(1.6+Math.random()*3)/density*1.4;}
  var g=cars[k],sig=state(k);
  g.sort(function(a,b){return b.s-a.s;});
  for(var i=0;i<g.length;i++){
   var c=g[i],L=g[i-1],lim=1e9,dist=STOP-c.s;
   if(L)lim=L.s-L.len-c.s-(c.moto?7:10);
   var must=c.s<=STOP+3&&(sig==='r'||(sig==='y'&&c.v*c.v/(2*DEC)<=dist+2));
   if(must)lim=Math.min(lim,Math.max(0,dist));
   var vt=Math.min(c.vmax,Math.sqrt(2*DEC*.9*Math.max(0,lim)));
   if(c.v>vt){c.v=Math.max(vt,c.v-DEC*1.2*dt);}else{c.v=Math.min(vt,c.v+ACC*dt);}
   c.br=c.v<c.vmax-25&&(c.v>vt-1||c.v<6);
   c.s+=c.v*dt;
   if(L&&c.s>L.s-L.len-2){c.s=L.s-L.len-2;c.v=Math.min(c.v,L.v);}
   if(!c.counted&&c.s>380){c.counted=true;passed++;}
  }
  cars[k]=g.filter(function(c){return c.s-c.len<660;});
 });
 document.getElementById('ct').textContent=passed;
 document.getElementById('cd').textContent=Math.max(0,Math.ceil(phases[pi].d-pt));
}
// gambar
function rr(x,y,w,h,r){ctx.beginPath();ctx.roundRect?ctx.roundRect(x,y,w,h,r):ctx.rect(x,y,w,h);}
function arm(k,fn){var d=DIR[k];ctx.save();ctx.translate(d.ox,d.oy);ctx.rotate(d.a);fn();ctx.restore();}
function scene(){
 ctx.fillStyle='#4a6b45';ctx.fillRect(0,0,W,W);
 var blocks=[[0,0],[392,0],[0,392],[392,392]],tint=['#6d7178','#5d6f5a','#7a6c62','#6d7178'];
 blocks.forEach(function(b,i){
  ctx.fillStyle='#b5b2a8';ctx.fillRect(b[0],b[1],248,248);
  ctx.fillStyle=tint[i];ctx.fillRect(b[0]+16,b[1]+16,216,216);
  if(i===1){ctx.fillStyle='#3e5e3b';[[60,70],[150,50],[110,150],[180,170],[50,180]].forEach(function(t){ctx.beginPath();ctx.arc(b[0]+t[0],b[1]+t[1],20,0,7);ctx.fill();});}
  else{ctx.fillStyle='rgba(255,255,255,.1)';ctx.fillRect(b[0]+30,b[1]+30,80,80);ctx.fillRect(b[0]+130,b[1]+120,80,80);ctx.fillStyle='rgba(0,0,0,.18)';ctx.fillRect(b[0]+110,b[1]+30,6,170);}
 });
 ctx.fillStyle='#b5b2a8';ctx.fillRect(248,0,144,W);ctx.fillRect(0,248,W,144);
 ctx.fillStyle='#34373c';ctx.fillRect(260,0,120,W);ctx.fillRect(0,260,W,120);
 ctx.fillStyle='#3a3d43';ctx.fillRect(260,260,120,120);
 KEYS.forEach(function(k){arm(k,function(){
  // garis tengah ganda kuning
  ctx.fillStyle='#e0b400';ctx.fillRect(0,-2.5,STOP+20,1.6);ctx.fillRect(0,.9,STOP+20,1.6);
  // garis tepi
  ctx.fillStyle='rgba(255,255,255,.7)';ctx.fillRect(0,-60,STOP+22,1.5);
  // garis lajur putus-putus tidak perlu (1 lajur); garis stop
  ctx.fillStyle='#f2f2f2';ctx.fillRect(STOP,-58,5,56);
  // zebra cross
  for(var y=-54;y<56;y+=14)ctx.fillRect(STOP+10,y,14,8);
 });});
}
function carDraw(k,c){
 var y=-30;
 arm(k,function(){
  ctx.translate(c.s,y);
  ctx.fillStyle='rgba(0,0,0,.28)';rr(-c.len+2,-c.w/2+3,c.len,c.w,4);ctx.fill();
  if(c.moto){
   ctx.fillStyle=c.col;rr(-c.len,-3.5,c.len,7,3);ctx.fill();
   ctx.fillStyle='#222';ctx.beginPath();ctx.arc(-9,0,5.5,0,7);ctx.fill();
   ctx.fillStyle='#e8c9a0';ctx.beginPath();ctx.arc(-9,0,3.4,0,7);ctx.fill();
  }else{
   ctx.fillStyle=c.col;rr(-c.len,-c.w/2,c.len,c.w,5);ctx.fill();
   ctx.fillStyle='rgba(20,30,40,.75)';rr(-26,-c.w/2+2.5,9,c.w-5,2);ctx.fill();rr(-12,-c.w/2+2.5,5,c.w-5,2);ctx.fill();
   ctx.fillStyle='rgba(255,255,255,.18)';rr(-22,-c.w/2+3,14,c.w-6,3);ctx.fill();
   ctx.fillStyle='#fff6c8';ctx.fillRect(-2.5,-c.w/2+1.5,2.5,3.5);ctx.fillRect(-2.5,c.w/2-5,2.5,3.5);
  }
  ctx.fillStyle=c.br?'#ff2a1f':'#7a1612';
  if(c.br){ctx.shadowColor='#ff2a1f';ctx.shadowBlur=8;}
  if(c.moto)ctx.fillRect(-c.len,-1.5,2,3);else{ctx.fillRect(-c.len,-c.w/2+1.5,2.5,3.5);ctx.fillRect(-c.len,c.w/2-5,2.5,3.5);}
  ctx.shadowBlur=0;
 });
}
function lights(){
 KEYS.forEach(function(k){var s=state(k);arm(k,function(){
  ctx.fillStyle='#4a4d52';ctx.fillRect(160,-82,50,3);ctx.fillRect(160,-82,3,14);
  ctx.fillStyle='#17181b';rr(196,-92,52,18,6);ctx.fill();
  var cols=[['r','#ff3b30'],['y','#ffc400'],['g','#2fd16b']];
  cols.forEach(function(cl,i){var on=s===cl[0],x=208+i*16;
   ctx.beginPath();ctx.arc(x,-83,5.5,0,7);
   if(on){ctx.fillStyle=cl[1];ctx.shadowColor=cl[1];ctx.shadowBlur=16;}else ctx.fillStyle='#2e3035';
   ctx.fill();ctx.shadowBlur=0;});
 });});
}
function draw(){
 ctx.setTransform(SC,0,0,SC,0,0);
 scene();
 KEYS.forEach(function(k){cars[k].forEach(function(c){carDraw(k,c);});});
 lights();
}
var last=performance.now();
function loop(now){
 var dt=Math.min(.05,(now-last)/1000);last=now;
 if(!paused)for(var i=0;i<speed;i++)step(dt);
 draw();requestAnimationFrame(loop);
}
// kontrol
function bind(id,fn){var e=document.getElementById(id);e.addEventListener('input',function(){fn(+e.value);});}
bind('gr',function(v){green=v;phases[0].d=v;phases[3].d=v;document.getElementById('grv').textContent=v+' dtk';});
bind('dn',function(v){density=v;document.getElementById('dnv').textContent=v;});
bind('sp',function(v){speed=v;document.getElementById('spv').textContent=v+'x';});
var pz=document.getElementById('pz');
pz.addEventListener('click',function(){paused=!paused;pz.textContent=paused?'Lanjut':'Jeda';});
// isi awal supaya jalan tidak kosong
for(var n=0;n<60;n++)step(.1);
paint();requestAnimationFrame(loop);
})();
