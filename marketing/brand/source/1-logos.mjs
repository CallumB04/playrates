import {execFileSync} from "child_process";import fs from "fs";
import {OUT,WAYS,waysOf,save,done,k,mark,mw,text,tw,sig,cr,S,WHITE,P,PD,INK,PAPER} from "./lib.mjs";
const p=24;const LOCK={
 symbol:{px:1024,d:([i,b,d])=>[244,286,`<path fill="${b}" d="M24 262V122A98 98 0 1 1 122 220V170A48 48 0 1 0 74 122V262Z"/><circle cx="122" cy="122" r="25" fill="${d}"/>`]},
 wordmark:{px:2400,d:([i,b,d])=>{const g=sig(k,p,p+176,240,i,b,d);return[g.w+2*p,p+176+62+p-6,g.s]}},
 horizontal:{px:2400,d:([i,b,d])=>{const h=220,x=p+mw(k,h)+50,sz=205;return[x+tw(k,"PlayRates",sz)+p,h+2*p,mark(k,p,p,h,b,d)+text(k,"PlayRates",x,p+h/2+.35*sz,sz,i)]}},
 stacked:{px:1400,d:([i,b,d])=>{const w=tw(k,"PlayRates",130)+2*p;return[w,540,mark(k,w/2-mw(k,300)/2,p,300,b,d)+text(k,"PlayRates",w/2,480,130,i,{anchor:.5})]}}};
for(const[l,{px,d}]of Object.entries(LOCK))for(const[w,{c}]of Object.entries(waysOf(l))){const[a,b,s]=d(c);save(`logos/${l}/${w}/playrates-${l}-${w}`,a,b,s,{px})}
await done();
for(const l of Object.keys(LOCK))for(const[w,v]of Object.entries(waysOf(l)))if(v.main){const f=OUT+`logos/${l}/${w}/playrates-${l}-${w}`;execFileSync("rsvg-convert",["-f","pdf","-o",f+".pdf",f+".svg"])}
for(const[w,v]of Object.entries(WAYS))for(const[g,h]of v.on)console.log(w,"on",g,"ring",cr(v.c[1],h),"words",cr(v.c[0],h),"dot",cr(v.c[2],h));
console.log("rejected: gold on white",cr(S,WHITE),"gold on paper",cr(S,PAPER),"purple on ink",cr(P,INK),"white on gold",cr(WHITE,S),"dark purple on purple",cr(PD,P));
