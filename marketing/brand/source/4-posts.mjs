import {T,save,done,k,ring,cell,pattern,wm,wmW,wmFor,lines,body,tw,mark,mw,URL_,MOTTO,LRR,P,PD,DK,LT,S,SL,WHITE,INK,PAPER,WAYS,NAMES,BLACK} from "./lib.mjs";
const SZ={"square-1080x1080":[1080,1080],"portrait-1080x1350":[1080,1350],"story-1080x1920":[1080,1920],"link-1200x675":[1200,675],"thumbnail-1280x720":[1280,720]};
const frieze=(t,w,y,c,pick)=>{const n=Math.ceil(w/c)+1;let o="";for(let i=0;i<n;i++)o+=cell(i*c+(w-n*c)/2,y,c,.84,i==pick?WHITE:(i<pick?i-pick:i-pick+1)%2?P:DK,i==pick?S:null,(i-pick+40)%4);return o};
// Each art returns the drawing and the box left free for words: [svg, x, y, w, h]
const ART={
 purple:(w,h,L)=>{if(L){const R=h*.52,cx=w-R*.72,cy=h*.14+R;return[ring(cx,cy,R,WHITE,S),w*.06,h*.12,cx-R-w*.09,h*.76]}const R=w*(w==h?.46:.56),cx=w-R*.66,cy=h-R*.42;return[ring(cx,cy,R,WHITE,S),80,h>1700?260:90,w-160,cy-R-(h>1700?300:130)]},
 gold:(w,h,L)=>{if(L){const R=h*.62,cx=R*.62,cy=h*.46;return[ring(cx,cy,R,P,WHITE),cx+R+w*.045,h*.12,w*.95-cx-R-w*.045,h*.76]}const R=w*(w==h?.42:h>1700?.62:.52),cx=R*.85,cy=h-R*.42;return[ring(cx,cy,R,P,WHITE),80,h>1700?260:84,w-160,cy-R-(h>1700?300:120)]},
 ink:(w,h,L)=>{const c=L?w/5:w/3.5,b=h>1700?h-c-330:h-c*1.05;return[frieze(T.ink,w,b,c,L?3:2),L?w*.06:80,h>1700?260:L?h*.1:90,L?w*.88:w-160,b-(h>1700?320:L?h*.16:150)]},
 paper:(w,h,L)=>{const R=L?h*.8:w*.86,cx=L?w*.8:w*.72,cy=L?h*.62:h*.58;const m=L?84:110;return[ring(cx,cy,R,WHITE,SL),L?w*.06:80,h>1700?260:L?h*.12:90,L?w*.5:w-160,L?h*.6:h*.3]}};
const fit=(a,x,y,w,h,f,max,lh=1.12)=>{const z=Math.min(max,w/Math.max(...a.map(t=>tw(k,t,1))),h/(a.length*lh-.2));return[lines(a,x-z*.04,y+z*.74,z,f,{},lh),z*(a.length*lh)]};
for(const[n,[w,h]]of Object.entries(SZ)){const L=w>h,st=h>1700,cut=n.replace(/-.*/,"");
 for(const g of["purple","gold","ink","paper"]){const t=T[g],[a,x,y,bw,bh]=ART[g](w,h,L);save(`posts/blank/${g}/${g}-${n}`,w,h,a,{bg:t.bg});
  let o=a;const foot=L?h*.06:0;
  if(g=="purple"){const[s,q]=fit(L?["A single","home for all","your games"]:["A single home","for all your games"],x,y,bw,L?h*.42:bh,t.ink,L?h*.15:140);o+=s+(L?wm(x,h*.88,h*.085,t.wm):body(URL_,x,y+q+(w==h?26:44),w==h?36:44,t.ink))}
  if(g=="gold"){const[s]=fit(LRR,x,L?h*.25:y,bw,L?h*.5:bh,t.ink,L?h*.15:170);o+=s+(L?wm(x,h*.88,h*.075,t.wm):"")}
  if(g=="ink"){const z=Math.min(wmFor(bw*.92),bh*.34);const cy=y+bh*.5;o+=wm(w/2,cy+z*.1,z,t.wm,.5)+body(URL_,w/2,cy+z*.1+z*.72,z*.3,t.ink,.5)}
  if(g=="paper"){const[s]=fit(L?["Log it.","Rate it.","Review it."]:LRR,x,y,bw,L?h*.56:bh,t.ink,L?h*.17:165);o+=s+wm(x,L?h*.88:h-(st?330:90),L?h*.085:78,t.wm)}
  save(`posts/sample/${g}/${g}-${n}-sample`,w,h,o,{bg:t.bg})}
 // A picture frame: drop a screenshot into the window, words go underneath.
 for(const g of["paper","ink"]){const t=T[g],m=L?h*.07:st?80:64,fh=L?h-2*m:st?1000:h*.6,fw=L?w*.6:w-2*m,y=st?250:m,H=L?h*.13:st?110:92;
  const win=`M${m+32} ${y}H${m+fw-32}A32 32 0 0 1 ${m+fw} ${y+32}V${y+fh-32}A32 32 0 0 1 ${m+fw-32} ${y+fh}H${m+32}A32 32 0 0 1 ${m} ${y+fh-32}V${y+32}A32 32 0 0 1 ${m+32} ${y}Z`;
  save(`posts/blank/picture-frame-${g}/picture-frame-${g}-${n}`,w,h,`<path fill="${t.bg}" fill-rule="evenodd" d="M0 0H${w}V${h}H0Z${win}"/>`+mark(k,w-m-mw(k,H),L?h-m-H:st?y+fh+90:h-m-H,H,...t.wm.slice(1)))}}
// End card, for the last slide or the last seconds of a video.
for(const g of["purple","gold"])for(const[n,w,h]of[["story-1080x1920",1080,1920],["wide-1920x1080",1920,1080]]){const z=w<h?165:200,t=T[g];save(`posts/end-card/end-card-${g}-${n}`,w,h,wm(w/2,h/2,z,t.wm,.5)+body(URL_,w/2,h/2+z*.78,z*.33,t.ink,.5),{bg:t.bg})}
// Corner marks: a full-size clear picture to lay on top, and the mark alone.
for(const c of["white-gold","white","black","ink-gold-on-light","ink-white-on-gold","gold"])save(`posts/corner-marks/mark-only/corner-wordmark-${c}`,wmW(120)+8,130,wm(4,94,120,NAMES[c].c));
const CM=["white-gold","white","black","purple-gold-on-light","purple-gold-on-dark","gold"];
for(const c of CM){const[i,b,d]=WAYS[c].c;save(`posts/corner-marks/mark-only/corner-symbol-${c}`,mw(k,240)+8,248,mark(k,4,4,240,b,d));
 for(const[n,w,h,H,r,bt]of[["1080x1080",1080,1080,92,56,56],["1080x1350",1080,1350,96,56,56],["1080x1920",1080,1920,110,80,340],["1920x1080",1920,1080,96,64,60]])save(`posts/corner-marks/${n}/corner-${n}-${c}`,w,h,mark(k,w-r-mw(k,H),h-bt-H,H,b,d),{vec:false})}
await done();
