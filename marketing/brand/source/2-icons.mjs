import {OUT,save,put,done,job,k,mark,mw,sharp,ring,S,SL,P,PD,INK,WHITE,PAPER,BLACK,doc} from "./lib.mjs";import fs from "fs";
export const IC={purple:[P,WHITE,S],ink:[INK,PD,S],gold:[S,P,WHITE],white:[WHITE,P,SL],paper:[PAPER,P,SL],"one-colour-black":[BLACK,WHITE,WHITE],"one-colour-white":[WHITE,BLACK,BLACK]};
const m=(w,h,z,b,d)=>{const H=Math.min(w,h)*z;return mark(k,w/2-mw(k,H)/2+H*.012,h/2-H/2,H,b,d)};
const sq=(sz,r,bg)=>r?r==.5?`<circle cx="${sz/2}" cy="${sz/2}" r="${sz/2}" fill="${bg}"/>`:`<rect width="${sz}" height="${sz}" rx="${sz*r}" fill="${bg}"/>`:`<path fill="${bg}" d="M0 0H${sz}V${sz}H0Z"/>`;
const ic=(r,z,[bg,b,d])=>sq(512,r,bg)+m(512,512,z,b,d);
for(const[n,c]of Object.entries(IC))for(const[s,r,z]of[["square",0,.6],["rounded",.225,.6],["circle",.5,.54]])save(`icons/app-icon/${n}/playrates-icon-${n}-${s}`,512,512,ic(r,z,c),{px:1024});
// iOS rounds the corners itself and refuses transparency.
for(const s of[1024,180,167,152,120])save(`icons/ios/ios-${s}`,512,512,ic(0,.6,IC.purple),{px:s,vec:false,flat:1});
save("icons/ios/ios-dark-1024",512,512,ic(0,.6,IC.ink),{px:1024,vec:false,flat:1});
save("icons/ios/ios-tinted-1024",512,512,ic(0,.6,[BLACK,WHITE,"#c4c4c4"]),{px:1024,vec:false,flat:1});
// Android: adaptive layers are 108dp with the middle 66dp always visible, so the mark's corners stay inside that circle.
for(const s of[192,512])save(`icons/android/maskable-${s}`,512,512,ic(0,.48,IC.purple),{px:s,vec:false,flat:1});
save("icons/android/adaptive-foreground",432,432,m(432,432,.46,WHITE,S));save("icons/android/adaptive-background",432,432,"",{bg:P});
save("icons/android/monochrome",432,432,m(432,432,.46,BLACK,BLACK));save("icons/android/notification-white-96",96,96,m(96,96,.86,WHITE,WHITE));
save("icons/android/play-store-512",512,512,ic(0,.6,IC.purple),{vec:false,flat:1});for(const s of[192,512])save(`icons/android/icon-${s}`,512,512,ic(.21,.62,IC.purple),{px:s,vec:false});
for(const[w,h]of[[70,70],[150,150],[310,310],[310,150]])save(`icons/windows/tile-${w}x${h}`,w*2,h*2,m(w*2,h*2,.56,WHITE,S),{bg:P,vec:false});
save("icons/windows/tile-transparent-white",300,300,m(300,300,.62,WHITE,WHITE));
// Browser tabs: 16px has its own drawing, on the pixel grid.
const F16=(bg,b,d)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><title>PlayRates</title><rect width="16" height="16" rx="3.5" fill="${bg}"/><path fill="${b}" d="M4 14V6A4 4 0 1 1 8 10V8A2 2 0 1 0 6 6V14Z"/><rect x="7" y="5" width="2" height="2" fill="${d}"/></svg>`;
const F32=(bg,b,d)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><title>PlayRates</title><rect width="32" height="32" rx="7.5" fill="${bg}"/><path fill="${b}" d="M6 28V14A10 10 0 1 1 16 24V19A5 5 0 1 0 11 14V28Z"/><circle cx="16" cy="14" r="2.5" fill="${d}"/></svg>`;
for(const n of["purple","ink","gold"]){const d=n=="purple"?"icons/favicon/":`icons/favicon/${n}/`,c=IC[n];put(d+"favicon-16.svg",F16(...c));put(d+"favicon.svg",F32(...c));
 job(async()=>{const im=await Promise.all([[F16(...c),16],[F32(...c),32],[F32(...c),48]].map(([s,z])=>sharp(Buffer.from(s.replace("<svg ",`<svg width="${z}" height="${z}" `))).png().toBuffer()));let off=54;const h=Buffer.alloc(6);h.writeUInt16LE(1,2);h.writeUInt16LE(3,4);const e=im.map((b,i)=>{const x=Buffer.alloc(16);x[0]=x[1]=[16,32,48][i];x.writeUInt16LE(1,4);x.writeUInt16LE(32,6);x.writeUInt32LE(b.length,8);x.writeUInt32LE(off,12);off+=b.length;return x});put(d+"favicon.ico",Buffer.concat([h,...e,...im]));im.forEach((b,i)=>put(d+`favicon-${[16,32,48][i]}.png`,b))})}
save("icons/favicon/apple-touch-icon",512,512,ic(0,.6,IC.purple),{px:180,vec:false,flat:1});
await done();
