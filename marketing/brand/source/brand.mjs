import {poly} from "./r2.mjs";import {shape} from "./text.mjs";
export const SCHEMES={coral:{n:"Coral",s:"#ff6553",l:"#ff6553"},lime:{n:"Lime",s:"#c6f432",l:"#8fcc00"},gold:{n:"Gold",s:"#ffc933",l:"#f7ab00"},mint:{n:"Mint",s:"#45ecb5",l:"#00bd85"},pink:{n:"Pink",s:"#ff86cb",l:"#f2419f"},sky:{n:"Sky",s:"#63d8ff",l:"#0aa2e2"},grey:{n:"Silver",s:"#c4c4c4",l:"#8a8a8a",grey:1}};
const X=SCHEMES[process.env.SCH||"gold"],G=X.grey;
export const DK=G?"#2b2b2b":"#5a35dc",LT=G?"#444444":"#8465f7";
export const P=G?"#1d1d1d":"#6a44f0",PD=G?"#ffffff":"#7c5cff",INK=G?"#0f0f0f":"#0f0e12",PAPER=G?"#f4f4f4":"#f4f2f8",WHITE="#ffffff",TINT="#8a6bff",DEEP=G?"#3a3a3a":"#4a2bc4";
const c=(x,y,r)=>`M${x-r} ${y}A${r} ${r} 0 1 1 ${x+r} ${y}A${r} ${r} 0 1 1 ${x-r} ${y}Z`;
const bar=(x,y,w,h,r)=>poly([[x,y,r],[x+w,y,r],[x+w,y+h,r],[x,y+h,r]]);
const pth=(d,f)=>`<path fill="${f}" fill-rule="evenodd" d="${d}"/>`;
const RD=new URL("../fonts/",import.meta.url).pathname;
const bubble="M46 104A90 90 0 1 1 136 194C108 194 88 206 78 232C74 242 68 246 60 246C51 246 46 240 46 231Z",b1=bar(116,75,22,58,8),t1=poly([[156,72,8],[156,136,8],[211.43,104,8]]),bS=bar(104,68,28,70,8),tS=poly([[150,66,8],[150,142,8],[215.82,104,8]]);
const R="M44 88C44 50 66 28 104 28H142A64 64 0 0 1 178.7 144.4L220.6 217C224 223 220 229 213 229H173C166 229 161.500 227 158 221L132 176C126 164 98 166 98 182V215C98 224 94 229 85 229H57C48 229 44 224 44 215Z",rE=bar(114,66,18,48,7)+bar(154,66,18,48,7),rS=bar(104,60,24,60,7)+bar(152,60,24,60,7);
const ring="M37 246V106A98 98 0 1 1 135 204V154A48 48 0 1 0 87 106V246Z";
// draw(body, second, bar): second or bar null = a real hole
export const K={
wink:{name:"The Wink",sec:"#c6f432",secP:"#c6f432",box:[46,14,180,232],font:"Google Sans Flex",vars:{wght:900,ROND:100},body:{wght:600,ROND:100},
 draw:(b,s,l,small)=>pth(bubble+(l?"":small?bS:b1)+(s?"":small?tS:t1),b)+(l?pth(small?bS:b1,l):"")+(s?pth(small?tS:t1,s):""),sig:["","layRates",1.32,.05],
 faces:{wink:b1+t1,watch:bar(122,76,21,54,8)+bar(168,76,21,54,8),wow:c(126,102,17)+c(180,102,17),sleep:bar(108,98,38,13,6)+bar(162,98,38,13,6),skip:poly([[110,72,8],[110,136,8],[156,104,8]])+poly([[164,72,8],[164,136,8],[210,104,8]])},shapeD:bubble},
stride:{name:"Little R",sec:"#ffc933",secP:"#ffc933",box:[44,28,178,201],font:"Rubik",vars:{wght:800},body:{wght:500},
 draw:(b,s,l,small)=>pth(R+(s?"":small?rS:rE),b)+(s?pth(small?rS:rE,s):""),sig:["Play","ates",1.06,0],shapeD:R,eyes:rE},
orbit:{name:"The Ring",sec:"#ff6553",secP:"#ff6553",box:[37,8,196,238],font:RD+"ReadexPro-bold.ttf",vars:null,bodyFont:RD+"ReadexPro-Regular.ttf",
 draw:(b,s,l)=>pth(ring,b)+pth(c(135,106,25),s||b),sig:["","layRates",1.04,.03],shapeD:ring},
};
delete K.wink;delete K.stride;K.orbit.id="orbit";Object.assign(K.orbit,{sec:X.s,secP:X.s,secL:X.l,scheme:process.env.SCH||"gold",label:X.n,grey:G});
export const mark=(k,x,y,h,b,s,l,small)=>{const[bx,by,bw,bh]=k.box,z=h/bh;return `<g transform="translate(${(x-bx*z).toFixed(2)} ${(y-by*z).toFixed(2)}) scale(${z.toFixed(4)})">${k.draw(b,s,l,small)}</g>`};
export const mw=(k,h)=>k.box[2]*h/k.box[3];
export const text=(k,s,x,y,size,fill,{body,anchor=0,track}={})=>{const t=shape(body&&k.bodyFont||k.font,body?k.body:k.vars,s,size,track??(body?-.005:-.025));return `<path transform="translate(${(x-t.w*anchor).toFixed(2)} ${y})" fill="${fill}" d="${t.d}"/>`};
export const tw=(k,s,size,body)=>shape(body&&k.bodyFont||k.font,body?k.body:k.vars,s,size,body?-.005:-.025).w;
const cap={wink:.716,stride:.7,orbit:.7};
export const capH=k=>cap[k.id];
// Name with the symbol as one of its letters. y = baseline.
export const sig=(k,x,y,size,ink,b,s,l)=>{const[a,z,f,dr]=k.sig,H=cap[k.id]*size*f,g=size*.045;let o="",X=x;if(a){o+=text(k,a,X,y,size,ink);X+=tw(k,a,size)+g*.6}
 const top=k.id=="wink"?y-cap.wink*size*1.03:y-cap[k.id]*size-(H-cap[k.id]*size)/2;o+=mark(k,X,top,H,b,s,l);X+=mw(k,H)+(k.id=="orbit"?g*.8:k.id=="stride"?-g*.1:g*.9);o+=text(k,z,X,y,size,ink);return {s:o,w:X+tw(k,z,size)-x}};
export const svg=(w,h,inner,bg)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${+w.toFixed(1)} ${+h.toFixed(1)}" width="${+w.toFixed(1)}" height="${+h.toFixed(1)}" role="img"><title>PlayRates</title>${bg?`<rect width="${w}" height="${h}" fill="${bg}"/>`:""}${inner}</svg>`;
