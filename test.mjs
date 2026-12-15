import {createTracker} from './src/core.js';
import fs from 'fs';
const T=JSON.parse(fs.readFileSync('./test_angles.json'));
const mk=()=>createTracker(T.angles,T.spokes);
const dt=1/60;
function run(name,tr,seq){ // seq: list of [ticks, angleDeg|null, dist]
  console.log('\n== '+name);
  let prev=null,maxStep=0,out=[];
  for(const [n,ang,dist,extra] of seq) for(let k=0;k<n;k++){
    const a=ang*Math.PI/180;
    const r=tr.tick(dt,{dx:Math.cos(a)*dist,dy:Math.sin(a)*dist,dist,zonePx:173,scrolling:false,idle:false,time:0,...extra});
    const id=r.kind==='frame'?'f'+T.src[r.i]:r.kind==='spoke'?'s'+r.i:'C';
    if(prev&&prev.kind==='frame'&&r.kind==='frame'){let d=Math.abs(r.i-prev.i);d=Math.min(d,T.angles.length-d);maxStep=Math.max(maxStep,d)}
    out.push(id);prev=r;
  }
  console.log(out.join(' '));console.log('max frames per tick:',maxStep);
}
let tr=mk();
run('big turn: cursor below (90) -> above (270), 30 ticks each',tr,[[20,90,500],[40,270,500]]);
tr=mk();
run('big turn: cursor right (0) -> left (180)',tr,[[20,0,500],[40,180,500]]);
tr=mk();
run('cursor above -> into centre zone (upper) -> back out upper (reversal mid-move)',tr,[[30,270,500],[14,270,60],[5,300,500],[30,300,500]]);
tr=mk();
run('cursor below -> centre (lower half = cut) -> out',tr,[[30,90,500],[5,90,60],[5,90,500]]);
// idle: must stay on the centre still
tr=mk();const o=[];for(let i=0;i<120;i++)o.push(tr.tick(dt,{dx:0,dy:0,dist:1e3,zonePx:173,idle:true,time:i/60}).kind[0]);console.log('\n== idle (no pointer yet):',[...new Set(o)].join(','),'(c = centre still only)');
tr=mk();const o2=[];for(let i=0;i<60;i++){const r=tr.tick(dt,{dx:0,dy:-400,dist:400,zonePx:173,scrolling:i>0,idle:false,time:0});if(i%10==0)o2.push('f'+T.src[r.i]+'@'+tr.state.ang.toFixed(0))}console.log('== scrolling in hero (look down=90):',o2.join(' '));
tr=mk();
run('settle up (100 ticks) -> centre zone (spoke plays back to C) -> leave mid-move (reverse)',tr,[[100,270,500],[25,270,60],[3,270,500],[25,300,500]]);
