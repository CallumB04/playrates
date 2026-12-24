import {createRequire} from "module";import fs from "fs";import path from "path";import {fileURLToPath} from "url";
import {K,sig,mark,mw,text,tw,P,PD,INK,WHITE,PAPER,DK,LT} from "./brand.mjs";
export const req=createRequire(import.meta.url);
export const sharp=req("sharp");sharp.concurrency(2);
export const HERE=path.dirname(fileURLToPath(import.meta.url))+"/";
export const OUT=(process.env.OUT||path.join(HERE,".."))+"/";
export const k=K.orbit,S=k.sec,SL=k.secL,BLACK="#000000";
export const GOLD={300:"#ffe08a",400:"#ffd35c",500:S,600:SL,700:"#b87400",800:"#8a5600"};
export {K,sig,mark,mw,text,tw,P,PD,INK,WHITE,PAPER,DK,LT};
export const URL_="playrates.app",MOTTO="A single home for all your games",LRR=["Log it.","Rate it.","Review it."];
// A ground and what sits on it. a, b: the two quiet tones for patterns.
export const T={
 purple:{bg:P,a:DK,b:LT,ring:WHITE,dot:S,ink:WHITE,wm:[WHITE,WHITE,S]},
 gold:{bg:S,a:GOLD[600],b:GOLD[400],ring:P,dot:WHITE,ink:INK,wm:[INK,P,WHITE]},
 ink:{bg:INK,a:DK,b:P,ring:WHITE,dot:S,ink:WHITE,wm:[WHITE,PD,S]},
 paper:{bg:PAPER,a:WHITE,b:WHITE,ring:P,dot:SL,ink:INK,wm:[INK,P,SL]}};
const n=v=>+(+v).toFixed(3);
export const doc=(w,h,inner,bg,ow=w,oh=h,u="")=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(w)} ${n(h)}" width="${n(ow)}${u}" height="${n(oh)}${u}" role="img"><title>PlayRates</title>${bg?`<path fill="${bg}" d="M0 0H${n(w)}V${n(h)}H0Z"/>`:""}${inner}</svg>`;
const q=[];let run=0;const err=[];
const next=()=>{while(run<7&&q.length){run++;q.shift()().catch(e=>err.push(e)).finally(()=>{run--;next()})}};
export const job=f=>{q.push(f);next()};
export const done=async()=>{while(run||q.length)await new Promise(r=>setTimeout(r,40));if(err.length)throw err[0]};
export const put=(f,s)=>{fs.mkdirSync(path.dirname(OUT+f),{recursive:true});fs.writeFileSync(OUT+f,s)};
// Save one drawing. px = output width; the SVG is rasterised at that size, never scaled up.
export const save=(f,w,h,inner,{bg,px=w,vec=true,png=true,flat}={})=>{if(vec)put(f+".svg",doc(w,h,inner,bg));if(png){fs.mkdirSync(path.dirname(OUT+f),{recursive:true});
 job(()=>{let i=sharp(Buffer.from(doc(w,h,inner,bg,px,Math.round(px*h/w))),{limitInputPixels:false});if(flat)i=i.flatten().removeAlpha();return i.png({compressionLevel:9}).toFile(OUT+f+".png")})}};
// The ring placed by the middle of its dot. R = outer radius. The dot is .255R across its radius; the stem ends 1.43R below.
export const ring=(cx,cy,R,b,d,turn=0)=>{const z=n(R/98);return `<g transform="translate(${n(cx)} ${n(cy)})${turn?` rotate(${turn*90})`:""} scale(${z})"><path fill="${b}" d="M-98 140V0A98 98 0 1 1 0 98V48A48 48 0 1 0-48 0V140Z"/>${d?`<circle r="25" fill="${d}"/>`:""}</g>`};
// The same, centred in a square cell, for patterns.
export const cell=(x,y,c,z,b,d,turn)=>{const H=c*z,R=H*98/238;const o=[[0,-1],[1,0],[0,1],[-1,0]][turn%4],s=H/2-R;return ring(x+c/2+o[0]*s,y+c/2+o[1]*s,R,b,d||b,turn%4)};
// Quarter-turn pattern. Repeats every 4 by 4. keep(x0,y0,x1,y1) = false leaves a cell empty.
export const pattern=(t,w,h,c,{ox=0,oy=0,z=.8,hero=true,r0=0,heroOk=()=>true,keep=()=>true}={})=>{let o="";for(let r=0;r*c+oy<h;r++)for(let i=0;i*c+ox<w;i++){const x=ox+i*c,y=oy+r*c;if(!keep(x,y,x+c,y+c))continue;const q=r+r0,up=hero&&heroOk(y,y+c,x,x+c)&&((i%4==1&&q%4==3)||(i%4==3&&q%4==1));o+=cell(x,y,c,z,up?t.ring:(i+q)%2?t.b:t.a,up?t.dot:null,(i+q)%4)}return o};
// One row of the pattern along an edge, with the one at `pick` lit.
export const strip=(t,w,y,c,pick)=>{const n=Math.ceil(w/c)+1;let o="";for(let i=0;i<n;i++)o+=cell(i*c+(w-n*c)/2,y,c,.84,i==pick?t.ring:(i-pick+40)%2?t.b:t.a,i==pick?t.dot:null,(i-pick+40)%4);return o};
const U=sig(k,0,0,100,INK,P,S).w/100;export const wmW=s=>U*s,wmFor=w=>w/U;
// Wordmark by its left edge or centre, y = baseline. Capitals are .7 of the size.
// The P is the letters' colour whatever the ring's is: purple is for the ring by itself.
export const wm=(x,y,s,[i,,d],anchor=0)=>`<g transform="translate(${n(x-U*s*anchor)} ${n(y)})">${sig(k,0,0,s,i,i,d).s}</g>`;
export const lines=(a,x,y,s,f,o,lh=1.1)=>a.map((t,i)=>text(k,t,x,y+i*s*lh,s,f,o)).join("");
export const body=(t,x,y,s,f,a=0)=>text(k,t,x,y,s,f,{body:1,anchor:a});
export const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
export const cr=(a,b)=>{const[x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return +((x+.05)/(y+.05)).toFixed(2)};
export const WAYS={
 "purple-gold-on-light":{n:"Purple and gold, for light",c:[INK,P,SL],on:[["White",WHITE],["Paper",PAPER]],main:1},
 "purple-gold-on-dark":{n:"Purple and gold, for dark",c:[WHITE,PD,S],on:[["Ink",INK],["Black",BLACK]],main:1},
 "white-gold":{n:"White and gold",c:[WHITE,WHITE,S],on:[["Purple",P],["Ink",INK]],main:1},
 "purple-white-on-gold":{n:"Purple and white, for gold",c:[INK,P,WHITE],on:[["Gold",S]],main:1},
 "ink":{n:"All ink",c:[INK,INK,INK],on:[["Gold",S],["Paper",PAPER]]},
 "purple":{n:"All purple",c:[P,P,P],on:[["White",WHITE],["Paper",PAPER]]},
 "purple-on-dark":{n:"All purple, for dark",c:[PD,PD,PD],on:[["Ink",INK]]},
 "gold":{n:"All gold",c:[S,S,S],on:[["Ink",INK],["Purple",P]]},
 "white":{n:"All white",c:[WHITE,WHITE,WHITE],on:[["Purple",P],["Black",BLACK]],main:1},
 "black":{n:"All black",c:[BLACK,BLACK,BLACK],on:[["White",WHITE],["Gold",S]],main:1},
 "greyscale-on-light":{n:"Greyscale, for light",c:["#1d1d1d","#1d1d1d","#8a8a8a"],on:[["White",WHITE]]},
 "greyscale-on-dark":{n:"Greyscale, for dark",c:[WHITE,WHITE,"#c4c4c4"],on:[["Black",BLACK]]}};
// The name's own colourways: one colour all through, and the dot.
const one=(w,o={})=>({...WAYS[w],...o});
export const NAMES={
 "ink-gold-on-light":{n:"Ink and gold, for light",c:[INK,INK,SL],on:[["White",WHITE],["Paper",PAPER]],main:1},
 "white-gold":one("white-gold",{on:[["Ink",INK],["Purple",P],["Black",BLACK]]}),
 "ink-white-on-gold":{n:"Ink and white, for gold",c:[INK,INK,WHITE],on:[["Gold",S]],main:1},
 "ink":one("ink"),"gold":one("gold"),"white":one("white"),"black":one("black"),
 "greyscale-on-light":one("greyscale-on-light"),"greyscale-on-dark":one("greyscale-on-dark")};
export const waysOf=l=>l=="wordmark"?NAMES:WAYS;
