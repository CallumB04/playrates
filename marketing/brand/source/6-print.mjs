import {execFileSync} from "child_process";import fs from "fs";
import {OUT,T,put,doc,job,done,sharp,k,ring,strip,cell,pattern,wm,wmW,lines,body,text,tw,mark,mw,URL_,MOTTO,LRR,P,DK,S,SL,WHITE,INK,PAPER} from "./lib.mjs";
// Drawn in tenths of a millimetre.
const pdf=(f,w,h,o,bg,prev=1400)=>{put(f+".svg",doc(w,h,o,bg,w/10,h/10,"mm"));execFileSync("rsvg-convert",["-f","pdf","-o",OUT+f+".pdf",OUT+f+".svg"]);
 job(()=>sharp(Buffer.from(doc(w,h,o,bg,prev,Math.round(prev*h/w)))).png().toFile(OUT+f+".png"))};
const B=30,CW=910,CH=610; // 85 x 55 mm and 3 mm bleed
const card=(n,o,bg)=>pdf("print/business-card/"+n,CW,CH,o,bg);
card("purple-front",mark(k,CW/2-mw(k,330)/2+4,CH/2-165,330,WHITE,S),P);
card("purple-back",wm(110,290,104,T.paper.wm)+body(MOTTO,114,372,33,INK)+body(URL_,114,500,33,INK),PAPER);
{let o="";const c=152;for(let r=0;r<4;r++)for(let i=0;i<6;i++){const h=i==4&&r==2;o+=cell(-1+i*c,1+r*c,c,.78,h?WHITE:(i+r)%2?P:DK,h?S:null,(i+r+2)%4)}card("ink-front",o,INK)}
card("ink-back",wm(CW/2,315,104,T.gold.wm,.5)+body(URL_,CW/2,408,35,INK,.5),S);
// A4 posters with 3 mm bleed
{const w=2160,h=3030,c5=w/4.5,foot=t=>[1,0,3].map((p,i)=>strip(i?{...t,ring:t.a,dot:t.a}:t,w,h-c5*(3.1-i),c5,p)).join("");pdf("print/poster/poster-a4-purple",w,h,foot(T.purple)+lines(["A single home","for all your games"],190,470,1780/tw(k,"for all your games",1),WHITE,{},1.12),P,1600);
 pdf("print/poster/poster-a4-gold",w,h,foot(T.gold)+lines(LRR,190,560,330,INK,{},1.14),S,1600);
 const c=270;pdf("print/poster/poster-a4-ink",w,h,pattern(T.ink,w,h,c,{ox:0,oy:-105,z:.78,keep:(a,b,d,e)=>e<1230||b>1780})+wm(w/2,1600,290,T.ink.wm,.5),INK,1600)}
// Sticker sheet, A4. Every sticker has its own closed cut path 3 mm outside the art.
{const W=2100,H=2970;let art="",cut="";const add=(a,c)=>{art+=a;cut+=c};
 const cir=(x,y,r)=>`M${x-r} ${y}A${r} ${r} 0 1 1 ${x+r} ${y}A${r} ${r} 0 1 1 ${x-r} ${y}Z`,rr=(x,y,w,h,r)=>`M${x+r} ${y}H${x+w-r}A${r} ${r} 0 0 1 ${x+w} ${y+r}V${y+h-r}A${r} ${r} 0 0 1 ${x+w-r} ${y+h}H${x+r}A${r} ${r} 0 0 1 ${x} ${y+h-r}V${y+r}A${r} ${r} 0 0 1 ${x+r} ${y}Z`;
 const p=(d,f)=>`<path fill="${f}" d="${d}"/>`,line=d=>`<path fill="none" stroke="${INK}" stroke-width="2.500" d="${d}"/>`,o=30;
 const circle=(x,y,r,bg,a)=>add(p(cir(x,y,r+o),WHITE)+p(cir(x,y,r),bg)+a,line(cir(x,y,r+o)));
 const rect=(x,y,w,h,r,bg,a)=>add(p(rr(x-o,y-o,w+2*o,h+2*o,r+o),WHITE)+p(rr(x,y,w,h,r),bg)+a,line(rr(x-o,y-o,w+2*o,h+2*o,r+o)));
 // The ring's own outline, pushed out by the same border.
 const die=(x,y,R)=>{const z=R/98,oo=o+8,a=R+oo,sx=-48*z+oo,b=140*z+oo,m=Math.sqrt(a*a-sx*sx),q=oo*.8;const d=`M${x-a} ${y}A${a} ${a} 0 1 1 ${x+sx} ${(y+m).toFixed(2)}V${y+b-q}A${q} ${q} 0 0 1 ${x+sx-q} ${y+b}H${x-a+q}A${q} ${q} 0 0 1 ${x-a} ${y+b-q}Z`;add(p(d,WHITE)+ring(x,y,R,P,SL),line(d))};
 die(480,450,300);
 const sym=(x,y,h,b,d)=>mark(k,x-mw(k,h)/2+h*.012,y-h/2,h,b,d);
 circle(1420,520,370,P,sym(1420,520,430,WHITE,S));
 rect(150,1080,1100,330,165,INK,wm(700,1288,190,T.ink.wm,.5));
 circle(1640,1245,235,S,sym(1640,1245,275,P,WHITE));
 rect(150,1560,560,560,120,S,lines(LRR,216,1748,92,INK,{},1.3));
 rect(860,1560,1080,560,120,P,lines(["A single home","for all your games"],940,1800,102,WHITE,{},1.22)+wm(940,2036,62,T.purple.wm));
 [[P,WHITE,S],[INK,T.ink.wm[1],S],[S,P,WHITE],[PAPER,P,SL]].forEach(([bg,b,d],i)=>circle(330+i*480,2430,165,bg,sym(330+i*480,2430,195,b,d)));
 art=`<g transform="translate(0 100)">${art}</g>`;cut=`<g transform="translate(0 100)">${cut}</g>`;pdf("print/stickers/sticker-sheet-a4",W,H,art+cut,PAPER,1600);pdf("print/stickers/sticker-sheet-a4-art-only",W,H,art,null,1600);pdf("print/stickers/sticker-sheet-a4-cut-lines",W,H,cut,null,1600)}
await done();
