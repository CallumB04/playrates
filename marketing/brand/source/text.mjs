import {createRequire} from "module";import fs from "fs";import {execSync} from "child_process";
const req=createRequire(import.meta.url);
const hb=await req("harfbuzzjs");
const file=q=>execSync(`fc-match -f '%{file}' '${q}' 2>/dev/null`).toString();
const cache={};
export function shape(q,vars,str,size,track=0){const k=q+JSON.stringify(vars);if(!cache[k]){const f=q.startsWith("/")?q:file(q);const face=hb.createFace(hb.createBlob(fs.readFileSync(f)),0);const font=hb.createFont(face);if(vars)font.setVariations(vars);cache[k]={font,upem:face.upem,f}}
 const {font,upem}=cache[k],s=size/upem,b=hb.createBuffer();b.addText(str);b.guessSegmentProperties();hb.shape(font,b);let x=0,d="";const n=v=>+(v).toFixed(2);
 for(const g of b.json()){const gx=x;for(const c of font.glyphToJson(g.g)){const v=c.values.map((p,i)=>i%2?n(-(p+g.dy)*s):n(gx+(p+g.dx)*s));d+=c.type+v.join(" ")}x+=g.ax*s+track*size}
 return {d,w:x-track*size}}
export const fontFile=file;
