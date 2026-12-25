import fs from "fs";import {OUT,put,save,done,k,text,body,P,PD,DK,LT,S,SL,GOLD,INK,WHITE,PAPER,BLACK,cr} from "./lib.mjs";
const N=[["Purple",P,"brand-purple"],["Purple on dark",PD,"brand-purple-on-dark"],["Pattern purple, deep",DK,"brand-pattern-deep"],["Pattern purple, light",LT,"brand-pattern-light"],...Object.entries(GOLD).map(([n,v])=>["Gold "+n,v,"gold-"+n]),["Ink",INK,"brand-ink"],["Paper",PAPER,"brand-paper"],["White",WHITE,"brand-white"],["Black",BLACK,"brand-black"]];
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),hsl=h=>{const[r,g,b]=rgb(h).map(v=>v/255),M=Math.max(r,g,b),m=Math.min(r,g,b),d=M-m,l=(M+m)/2,s=d?d/(1-Math.abs(2*l-1)):0;let H=d?(M==r?((g-b)/d+6)%6:M==g?(b-r)/d+2:(r-g)/d+4)*60:0;return[Math.round(H),Math.round(s*100),Math.round(l*100)]};
put("colour/colours.css",`/* PlayRates brand colours. */\n:root {\n${N.map(([n,v,c])=>`    --${c}: ${v};`).join("\n")}\n}\n`);
const pair=[["White on purple",WHITE,P],["Gold 500 on purple",S,P],["Ink on gold 500",INK,S],["Purple on gold 500",P,S],["White on ink",WHITE,INK],["Gold 500 on ink",S,INK],["Purple on dark, on ink",PD,INK],["Ink on paper",INK,PAPER],["Purple on paper",P,PAPER],["Gold 800 on paper",GOLD[800],PAPER],["White on gold 500",WHITE,S]];
put("colour/colours.json",JSON.stringify({colours:Object.fromEntries(N.map(([n,v,c])=>[c,{name:n,hex:v.toUpperCase(),rgb:rgb(v),hsl:hsl(v)}])),contrast:Object.fromEntries(pair.map(([n,a,b])=>[n,cr(a,b)]))},null,2)+"\n");
put("colour/playrates.gpl",`GIMP Palette\nName: PlayRates\nColumns: 4\n#\n${N.map(([n,v])=>rgb(v).map(x=>String(x).padStart(3)).join(" ")+"\t"+n).join("\n")}\n`);
// Adobe swatch file: a block for each colour.
{const bl=N.map(([n,v])=>{const s=Buffer.alloc((n.length+1)*2);[...n].forEach((c,i)=>s.writeUInt16BE(c.charCodeAt(0),i*2));const d=Buffer.alloc(2+s.length+4+12+2);d.writeUInt16BE(n.length+1,0);s.copy(d,2);let o=2+s.length;d.write("RGB ",o);rgb(v).forEach((x,i)=>d.writeFloatBE(x/255,o+4+i*4));d.writeUInt16BE(0,o+16);const h=Buffer.alloc(6);h.writeUInt16BE(1,0);h.writeUInt32BE(d.length,2);return Buffer.concat([h,d])});const h=Buffer.alloc(12);h.write("ASEF",0);h.writeUInt16BE(1,4);h.writeUInt32BE(bl.length,8);put("colour/playrates.ase",Buffer.concat([h,...bl]))}
// Swatch sheet
{let o="";const w=2000,H=1330;const sw=(x,y,W,h,n,v,z=30)=>{const f=cr(WHITE,v)>4?WHITE:INK,[r,g,b]=rgb(v);o+=`<path fill="${v}" d="M${x} ${y}h${W}v${h}h${-W}Z"/>`+text(k,n,x+30,y+58,z*1.15,f)+body(v.toUpperCase(),x+30,y+h-68,z,f)+body(`${r}, ${g}, ${b}`,x+30,y+h-30,z*.85,f)};
 sw(0,0,900,560,"Purple",P,38);sw(900,0,500,560,"Gold 500",S,38);sw(1400,0,300,560,"Ink",INK);sw(1700,0,300,560,"Paper",PAPER);
 sw(0,560,680,250,"Purple on dark",PD);sw(680,560,660,250,"Pattern, deep",DK);sw(1340,560,660,250,"Pattern, light",LT);
 Object.entries(GOLD).forEach(([n,v],i)=>sw(i*2000/6,810,2000/6,250,"Gold "+n,v));sw(0,1060,1000,270,"White",WHITE);sw(1000,1060,1000,270,"Black",BLACK);
 save("colour/swatches",w,H,o)}
await done();
