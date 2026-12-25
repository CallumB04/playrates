import {T,save,done,k,strip,cell,pattern,wm,wmW,wmFor,lines,body,tw,mark,mw,URL_,MOTTO,LRR,P,PD,DK,LT,S,SL,WHITE,INK,PAPER,GOLD,WAYS,HERE} from "./lib.mjs";
import {IC} from "./2-icons.mjs";
import {shape} from "./text.mjs";
// ---- avatars: the platform cuts the circle, so the art is square and the mark sits well inside it
for(const[n,[bg,b,d]]of Object.entries(IC)){const H=1080*.52;save(`social/avatars/avatar-${n}`,1080,1080,mark(k,540-mw(k,H)/2+H*.012,540-H/2,H,b,d),{bg})}
save("social/steam/steam-group-avatar-184",184,184,mark(k,92-mw(k,100)/2+1,42,100,WHITE,S),{bg:P});
save("social/youtube/youtube-watermark-150",150,150,mark(k,75-mw(k,118)/2,16,118,WHITE,S));
// ---- banners. w,h: file. v: the strip everyone sees. s: where words must stay. left: words start here.
const PL={
 x:{w:1500,h:500,s:[90,60,1410,440]},
 youtube:{w:2560,h:1440,v:[508,932],s:[610,540,1950,900]},
 "discord-server-banner":{w:960,h:540,s:[60,140,900,500]},
 "discord-invite-splash":{w:1920,h:1080,s:[120,120,1800,960]},
 "twitch-banner":{w:1200,h:480,s:[80,60,1120,420]},
 "twitch-offline":{w:1920,h:1080,s:[140,120,1780,960]},
 bluesky:{w:3000,h:1000,s:[180,120,2820,880]},
 reddit:{w:1920,h:384,s:[400,40,1520,344]},
 linkedin:{w:1128,h:191,s:[230,16,1090,175]},
 facebook:{w:1640,h:624,s:[270,60,1370,564]}};
const D={
 // Quarter turns, with the middle rows cleared for the name.
 pattern(p){const{w,h,s}=p,[v0,v1]=p.v||[0,h],vh=v1-v0,t=T.purple,rows=vh/w<.24?2:w/vh>2.2?3:4,c=vh/rows,cols=Math.ceil(w/c)+1,odd=(Math.ceil(wmW(vh*.2)/c)+1);
  const mid=w/2,z=Math.min(vh*(rows==2?.3:.24),(s[2]-s[0])/6.2),half=wmW(z)/2+c*.18,ox=-((cols*c-w)/2),oy=p.v?v0-Math.ceil(v0/c)*c:0;
  const y0=v0+(rows==3?c:rows==4?c:0),y1=v0+(rows==3?2*c:rows==4?3*c:vh);const cy=(v0+v1)/2;
  return[t.bg,pattern(t,w,h,c,{ox,oy,r0:rows==3?1:0,heroOk:(b,e,a,d)=>(rows==2&&(d<mid-half-c||a>mid+half+c))||(rows>2&&(e<=y0+1||b>=y1-1)),keep:(a,b,d,e)=>d<=mid-half+c*.1||a>=mid+half-c*.1||e<=y0+1||b>=y1-1})+wm(mid,cy+z*.3,z,t.wm,.5)]},
 // Only the name.
 wordmark(p){const{w,s}=p,[v0,v1]=p.v||[0,p.h],vh=v1-v0,t=T.paper,z=Math.min(vh*.36,(s[2]-s[0])*.62/wmW(1));return[t.bg,wm((s[0]+s[2])/2,(v0+v1)/2+z*.29,z,t.wm,.5)]},
 // The three-part line over a row of the pattern.
 gold(p){const{w,s}=p,[v0,v1]=p.v||[0,p.h],vh=v1-v0,t=T.gold,wide=w/vh>4,c=Math.min(vh*(wide?.5:.44),w/5.5),y=v1-c*(p.v?1:1.04),n=Math.ceil(w/c)+1,pick=Math.round(n*(p.v?.58:.68));
  const top=p.v?v0:Math.min(s[1],vh*.12),str=LRR.join(" "),z=Math.min((s[2]-s[0])*.86/tw(k,str,1),(y-top)*.5),x=wide&&s[0]>200?(s[0]+s[2])/2:w/2;
  return[t.bg,strip(t,w,y,c,pick)+lines([str],x-tw(k,str,z)/2,(top+y)/2+z*.35,z,t.ink)]},
 // A line of rings, each a quarter turn on from the last, with one picked out.
 ink(p){const{w,s}=p,[v0,v1]=p.v||[0,p.h],vh=v1-v0,t=T.ink,wide=w/vh>4,c=Math.min(vh*(wide?.5:.44),w/5.5),n=Math.ceil(w/c)+2-(Math.ceil(w/c)%2),ox=(w-n*c)/2,y=v1-c*(p.v?1:1.04),pick=Math.round(n*(p.v?.58:.68));let o="";
  for(let i=0;i<n;i++)o+=cell(ox+i*c,y,c,.84,i==pick?WHITE:i%2?P:DK,i==pick?S:null,(i+4*n-pick)%4);
  const top=p.v?v0:Math.min(s[1],vh*.12),z=Math.min((y-top)*.5,wmFor((s[2]-s[0])*.6)),x=wide&&s[0]>200?(s[0]+s[2])/2:w/2;
  return[t.bg,o+wm(x,(top+y)/2+z*.3,z,t.wm,.5)]}};
const dir={x:"x",youtube:"youtube","discord-server-banner":"discord","discord-invite-splash":"discord","twitch-banner":"twitch","twitch-offline":"twitch"};
const all=Object.keys(D),pick={x:all,youtube:all,"discord-server-banner":all,"twitch-banner":["pattern","gold","ink"],"twitch-offline":["pattern","wordmark","gold"],bluesky:["pattern","ink"],reddit:["pattern","ink"],linkedin:["pattern","wordmark","gold"],facebook:["pattern","wordmark","gold"]};
for(const[pl,ds]of Object.entries(pick))for(const d of ds){const p=PL[pl],[bg,o]=D[d](p);save(`social/${dir[pl]||pl}/${pl}-${d}-${p.w}x${p.h}`,p.w,p.h,o,{bg})}
// Discord puts the invite box over the middle, so the art keeps to the edges.
{const w=1920,h=1080,n="social/discord/discord-invite-splash-";
 const c=216;save(n+"pattern-1920x1080",w,h,pattern(T.ink,w,h,c,{ox:-(9*c-w)/2,z:.8,keep:(a,b,d,e)=>a<2*c-20||d>w-2*c+20}),{bg:INK});}
// Instagram shows a circle from the middle of the picture.
{const w=1080,h=1920,H=430;for(const n of["purple","gold","ink","paper"]){const t=T[n];save(`social/instagram/highlight-symbol-${n}`,w,h,mark(k,540-mw(k,H)/2+5,960-H/2,H,...t.wm.slice(1)),{bg:t.bg})}}
// The portfolio's own layout: name at the left, one line in Geist Mono at the right, 200 in from each end.
{const w=2800,h=400,z=172,mono=(str,y,s,f,wght)=>{const t=shape(HERE+"inputs/GeistMono-latin.ttf",{wght},str,s);return `<path transform="translate(${(2600-t.w).toFixed(2)} ${y})" fill="${f}" d="${t.d}"/>`};
 for(const[n,quiet]of[["purple","#d6ccff"],["ink","#8f8a9e"]]){const t=T[n],name=wm(200,h/2+z*.35,z,t.wm);
  save(`social/portfolio/portfolio-project-${n}-2800x400`,w,h,name+mono("playrates.app",213,44,quiet,400),{bg:t.bg});}}
await done();
