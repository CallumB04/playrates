import fs from "fs";import {execFileSync,execFile} from "child_process";import {promisify} from "util";
import {OUT,HERE,req,P,PD,INK,WHITE,S,SL} from "./lib.mjs";const {chromium}=req("playwright");const X=promisify(execFile);
const src=HERE+"inputs/",O=OUT+"motion/";fs.mkdirSync(O,{recursive:true});for(const f of["logo-intro","logo-loading"])fs.copyFileSync(src+f+".svg",O+f+".svg");
const FPS=60,b=await chromium.launch();
const shoot=async(name,file,[ringC,dotC],bg,w,h,H,ms)=>{const d=`frames/${name}`;fs.rmSync(d,{recursive:true,force:true});fs.mkdirSync(d,{recursive:true});const p=await b.newPage({viewport:{width:w,height:h}});
 const s=fs.readFileSync(src+file+".svg","utf8").replace("<svg ",`<svg height="${H}" `).replace(PD,ringC).replace(new RegExp(S,"i"),dotC);
 await p.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:${bg||"transparent"}">${s}`);
 const n=Math.round(ms/1000*FPS);for(let i=0;i<n;i++){await p.evaluate(t=>document.getAnimations().forEach(a=>{a.pause();a.currentTime=t}),i*1000/FPS);await p.screenshot({path:`${d}/${String(i).padStart(3,"0")}.png`,omitBackground:!bg})}await p.close();return d};
const ff=a=>X("ffmpeg",["-y","-loglevel","error","-framerate",String(FPS),...a]);
const hold="tpad=stop_mode=clone:stop_duration=1.8",mp4=["-c:v","libx264","-crf","14","-preset","slow","-pix_fmt","yuv420p","-colorspace","bt709","-color_primaries","bt709","-color_trc","bt709","-movflags","+faststart","-threads","4"];
await Promise.all([
 ...[["ink",INK,[PD,S]],["purple",P,[WHITE,S]]].map(async([n,bg,c])=>{const d=await shoot("mp4-"+n,"logo-intro",c,bg,1920,1080,560,1200);await ff(["-i",d+"/%03d.png","-vf",hold+",scale=out_color_matrix=bt709:out_range=tv",...mp4,O+`logo-intro-${n}-1920x1080.mp4`]);
  const v=await shoot("tall-"+n,"logo-intro",c,bg,1080,1920,600,1200);await ff(["-i",v+"/%03d.png","-vf",hold+",scale=out_color_matrix=bt709:out_range=tv",...mp4,O+`logo-intro-${n}-1080x1920.mp4`])}),
 ...[["purple-gold",[PD,S]],["white-gold",[WHITE,S]]].map(async([n,c])=>{const d=await shoot("clear-"+n,"logo-intro",c,null,1080,1080,760,1200);const vp=["-c:v","libvpx-vp9","-pix_fmt","yuva420p","-crf","18","-b:v","0","-threads","4"];
  await ff(["-i",d+"/%03d.png","-vf",hold,...vp,O+`logo-intro-transparent-${n}.webm`]);await ff(["-i",d+"/%03d.png","-vf",hold,"-r","30","-t","2","-c:v","prores_ks","-profile:v","4444","-qscale:v","14","-alpha_bits","8","-pix_fmt","yuva444p10le",O+`logo-intro-transparent-${n}.mov`]);
  const l=await shoot("load-"+n,"logo-loading",c,null,360,360,250,1800);await ff(["-i",l+"/%03d.png",...vp,O+`logo-loading-transparent-${n}.webm`]);await ff(["-i",l+"/%03d.png","-vf","fps=30","-plays","0","-f","apng",O+`logo-loading-transparent-${n}.png`])})]);
await b.close();
