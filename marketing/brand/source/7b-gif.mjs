// The logo drawing itself, as GIFs that loop. 50 frames a second is as fast as a GIF goes.
import fs from "fs";import path from "path";import {execFile} from "child_process";import {promisify} from "util";
import {OUT,req,P,PD,INK,WHITE,PAPER,S,SL,HERE} from "./lib.mjs";const {chromium}=req("playwright");const X=promisify(execFile);
const O=OUT+"motion/",svg=fs.readFileSync(HERE+"inputs/logo-intro.svg","utf8"),SIDE=800,STEP=20,MS=1200;
const b=await chromium.launch();
await Promise.all([["purple",P,WHITE,S],["ink",INK,PD,S],["white",WHITE,P,SL]].map(async([n,bg,ring,dot])=>{
 const d=path.resolve(`frames/gif-${n}`);fs.rmSync(d,{recursive:true,force:true});fs.mkdirSync(d,{recursive:true});
 const p=await b.newPage({viewport:{width:SIDE,height:SIDE}});
 await p.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:${bg}">${svg.replace("<svg ",'<svg height="480" ').replace(PD,ring).replace(new RegExp(S,"i"),dot)}`);
 const f=[];for(let t=0;t<=MS;t+=STEP){await p.evaluate(t=>document.getAnimations().forEach(a=>{a.pause();a.currentTime=t}),t);const x=`${d}/${String(t).padStart(4,"0")}.png`;await p.screenshot({path:x});f.push(x)}
 // Held on the finished logo for two seconds before it starts again.
 fs.writeFileSync(d+"/list.txt",f.map(x=>`file '${x}'\nduration ${STEP/1000}`).join("\n")+"\n");
 await X("ffmpeg",["-y","-loglevel","error","-f","concat","-safe","0","-i",d+"/list.txt","-fps_mode","passthrough","-filter_complex","split[a][b];[a]palettegen=max_colors=64:stats_mode=full[p];[b][p]paletteuse=dither=none","-loop","0","-final_delay","200",O+`logo-intro-${n}.gif`]);
}));await b.close();
