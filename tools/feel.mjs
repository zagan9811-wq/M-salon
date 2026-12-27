// Bare measurements of the hammer, on flat ground and on one ledge.
import { Sim, TUNE, DT } from '../src/sim/world.js';
const box=(x,y,w,h)=>({mat:'rock',pts:[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]});
const mk=(extra=[])=>new Sim({start:{x:0,y:.55},space:{from:1e4,to:2e4,least:1},solids:[box(-50,-5,100,5),...extra]});
const run=(s,t,f)=>{for(let i=0;i<t/DT;i++){f?.(i*DT);s.step()}};
const P=s=>{const p=s.jar.getPosition(),h=s.hammer.getPosition();return `jar ${p.x.toFixed(2)},${p.y.toFixed(2)} tip ${h.x.toFixed(2)},${h.y.toFixed(2)}`};
{const s=mk();run(s,1);console.log('rest',P(s));let mx=0;
 s.setHand(.3,-.9);run(s,.4);console.log('plant',P(s));
 s.setHand(.3,-2.5);run(s,1.5,()=>mx=Math.max(mx,s.jar.getPosition().y));console.log('hop height',(mx-.5).toFixed(2),P(s));}
{const s=mk();s.setHand(1.2,-1.0);run(s,.5);const a=0;let t0=s.time;run(s,.5,t=>s.setHand(1.2-6*t,-1.35));console.log('drag',P(s));}
{const s=mk([box(1.2,0,4,3)]);s.setHand(.2,2.4);run(s,.6);s.setHand(1.5,2.4);run(s,.5);console.log('hook',P(s));
 run(s,.6,t=>s.setHand(1.2-0*t,2.4-3.4*t));console.log('pull',P(s));run(s,.8,t=>s.setHand(.9-1*t,.4-3.5*t));console.log('push over',P(s));run(s,1);console.log('end',P(s),'F',s.force|0);}
{const s=mk();s.setHand(2.4,.2);run(s,.6);let err=0;const t=s.time;s.setHand(-2.4,.2);let done=0;run(s,.6,k=>{const h=s.hammer.getPosition(),j=s.jar.getPosition();if(!done&&h.x-j.x<-2.2){done=k}});console.log('swing over 180deg takes',done.toFixed(3));}
{const s=mk();const n=process.hrtime.bigint();run(s,20);console.log('us/step',Number(process.hrtime.bigint()-n)/1e3/(20/DT))}
