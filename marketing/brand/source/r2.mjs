const f1=n=>+n.toFixed(2);
// Polygon with eased (continuous-curvature) corners: [x,y,r]
export const poly=(P,open)=>{const n=P.length,L=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);let o="";
 P.forEach((p,i)=>{if(open&&(i==0||i==n-1)){o+=(i?"L":"M")+f1(p[0])+" "+f1(p[1]);return}
 const a=P[(i-1+n)%n],b=P[(i+1)%n],la=L(p,a),lb=L(p,b),r=p[2]||0;
 const ang=Math.acos(Math.max(-1,Math.min(1,((a[0]-p[0])*(b[0]-p[0])+(a[1]-p[1])*(b[1]-p[1]))/(la*lb))));
 const t=r/Math.tan(ang/2),k=1.22;const share=(q,l,qr,qa)=>l*(t/(t+qa||1));
 const tn=(j)=>{const q=P[(j+n)%n],u=P[(j-1+n)%n],v=P[(j+1)%n];if(!q[2])return 0;const A=Math.acos(((u[0]-q[0])*(v[0]-q[0])+(u[1]-q[1])*(v[1]-q[1]))/(L(q,u)*L(q,v)));return q[2]/Math.tan(A/2)};
 const da=Math.min(k*t,t?la*t/(t+tn(i-1)):0),db=Math.min(k*t,t?lb*t/(t+tn(i+1)):0);
 const s=[p[0]+(a[0]-p[0])*da/la,p[1]+(a[1]-p[1])*da/la],e=[p[0]+(b[0]-p[0])*db/lb,p[1]+(b[1]-p[1])*db/lb];
 const h=.5523+.13*(Math.max(0,Math.min(da,db)/t-1)/.22||0);
 const c1=[s[0]+(p[0]-s[0])*h,s[1]+(p[1]-s[1])*h],c2=[e[0]+(p[0]-e[0])*h,e[1]+(p[1]-e[1])*h];
 o+=(i?"L":"M")+s.map(f1).join(" ")+(t?"C"+[...c1,...c2,...e].map(f1).join(" "):"")});return o+(open?"":"Z")};
const cut=(k,body,holes,f)=>`<mask id="${k}" maskUnits="userSpaceOnUse" x="0" y="0" width="256" height="256"><rect width="256" height="256" fill="#fff"/><g fill="#000">${holes}</g></mask><g mask="url(#${k})" fill="${f}">${body}</g>`;
const P=(d,x="")=>`<path d="${d}" ${x}/>`;
const eyes=(x,y,w=18,h=46,g=22)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w*.38}"/><rect x="${x+w+g}" y="${y}" width="${w}" height="${h}" rx="${w*.38}"/>`;
const pol=(cx,cy,r,d)=>[cx+r*Math.cos(d*Math.PI/180),cy+r*Math.sin(d*Math.PI/180)].map(f1);
const arc=(cx,cy,r,a,b)=>`M${pol(cx,cy,r,a).join(" ")}A${r} ${r} 0 ${b-a>180?1:0} 1 ${pol(cx,cy,r,b).join(" ")}`;
const play=(cx,cy,R,r)=>poly([0,120,240].map(a=>[...pol(cx,cy,R,a),r]));
const littleR="M44 88C44 50 66 28 104 28H142A64 64 0 0 1 178.7 144.4L218 217C221 223 217 229 210 229H171C164 229 160 227 157 221L133 176C126 164 98 166 98 182V215C98 224 94 229 85 229H57C48 229 44 224 44 215Z";
const quote="M52 100A88 88 0 1 1 140 188C100 188 74 204 60 238C57 244 52 243 52 236Z";
export const M={
// Little R
a1:{n:"Little R, redrawn",t:"Even weight, an exact 28° stride, and eyes that are the pause symbol.",d:(f,a,k)=>cut(k,P(littleR),eyes(114,66),f)},
a2:{n:"Block R",t:"The character is the app icon. One square, two notches and a pause.",d:(f,a,k)=>cut(k,P(poly([[24,24,68],[232,24,68],[232,140,34],[207,154,5],[232,174,12],[232,232,20],[150,232,10],[150,186,16],[114,186,16],[114,232,10],[24,232,20]])),eyes(126,74,20,50,24),f)},
a3:{n:"Player one, player two",t:"P and R as a pair, looking at each other.",d:(f,a,k)=>cut(k+"p",P(poly([[12,36,46],[120,36,50],[120,140,46],[60,140,12],[60,228,10],[12,228,10]])),eyes(66,68,13,36,14),f)+cut(k+"r",P(poly([[134,36,46],[238,36,50],[238,140,44],[214,146,3],[246,228,10],[202,228,10],[185,178,8],[176,178,8],[176,228,10],[134,228,10]])),eyes(148,68,13,36,14),a)},
a4:{n:"One-eyed R",t:"The hole in the R is an eye, and it’s looking at what’s next.",d:(f,a,k)=>cut(k,P(littleR),`<circle cx="138" cy="92" r="36"/>`,f)+`<circle cx="150" cy="92" r="18" fill="${f}"/>`},
// Progress P
b1:{n:"Progress P, redrawn",t:"The dot is exactly as wide as the line, and the ring stops at three quarters.",d:(f,a)=>`<path fill="none" stroke="${f}" stroke-width="50" d="M62 246V106A73 73 0 1 1 135 179"/><circle cx="135" cy="106" r="25" fill="${a}"/>`},
b2:{n:"Thumbstick P",t:"Close the ring, push the dot up and right. A P, a stick and an eye.",d:(f,a)=>`<path fill="none" stroke="${f}" stroke-width="42" d="M58 246V108A77 77 0 1 1 135 185A77 77 0 0 1 58 108"/><circle cx="147" cy="96" r="31" fill="${a}"/>`},
b3:{n:"Ring R",t:"The ring runs on into a leg, so the P carries its R.",d:(f,a)=>`<path fill="none" stroke="${f}" stroke-width="46" d="M58 240V96A70 70 0 1 1 128 166"/><path fill="${f}" d="M128 166V189L162 240H218L168 165Z"/><circle cx="128" cy="96" r="23" fill="${a}"/>`},
b4:{n:"Five parts",t:"Four pieces and a dot. A P built like a rating out of five.",d:(f,a,k)=>cut(k,`<path fill="none" stroke="${f}" stroke-width="50" d="M62 246V106A73 73 0 1 1 135 179"/>`,`<rect x="129" y="0" width="12" height="100"/><rect x="0" y="100" width="256" height="12"/>`,f)+`<circle cx="135" cy="106" r="25" fill="${a}"/>`},
// r8
c1:{n:"Locked r8",t:"The arm of the r is cut to the curve of the 8, so they lock together.",d:(f,a,k)=>`<mask id="${k}" maskUnits="userSpaceOnUse" x="0" y="0" width="256" height="256"><rect width="256" height="256" fill="#fff"/><circle cx="174" cy="160" r="79"/><circle cx="174" cy="71" r="67"/></mask><path mask="url(#${k})" fill="none" stroke="${f}" stroke-width="44" d="M36 227V190A56 56 0 0 1 92 134H140"/><g fill="none" stroke="${f}" stroke-width="42"><circle cx="174" cy="71" r="34"/><circle cx="174" cy="160" r="46"/></g>`},
c2:{n:"Talking 8",t:"An 8 with a speech tail and play inside. A score, said out loud.",d:(f,a,k)=>cut(k,`<circle cx="138" cy="68" r="56"/><circle cx="138" cy="152" r="74"/>`+P("M64 152V238C64 245 69 246 73 240C84 226 104 226 138 226Z"),`<circle cx="138" cy="68" r="20"/>`+P(play(134,152,37,8)),f)},
c3:{n:"Little 8",t:"The 8 from r8, given eyes and a pair of legs.",d:(f,a,k)=>cut(k,`<circle cx="128" cy="78" r="62"/>`+P("M100 118H156L170 126A74 74 0 0 1 202 187V216C202 227 197 232 187 232H69C59 232 54 227 54 216V187A74 74 0 0 1 86 126Z"),eyes(116,56,16,42,20)+P(poly([[107,260,0],[107,178,21],[149,178,21],[149,260,0]])),f)},
c4:{n:"Hidden player",t:"The space inside the R is an open 8, and a player.",d:(f,a,k)=>cut(k,P(poly([[24,24,30],[232,24,72],[232,140,34],[210,154,5],[232,174,12],[232,232,20],[24,232,20]])),`<circle cx="130" cy="88" r="32"/><path d="M84 260V174A46 46 0 0 1 176 174V260Z"/>`,f)},
// Speech P
d1:{n:"Bubble P",t:"A speech bubble whose tail is the stem of the P, with play cut out of it.",d:(f,a,k)=>cut(k,P(quote),P(play(134,100,44,9)),f)},
d2:{n:"Replay P",t:"The open ring from 16 around a play button.",d:(f,a)=>`<path fill="none" stroke="${f}" stroke-width="42" d="M58 246V108A77 77 0 1 1 135 185"/>`+P(play(131,108,46,8),`fill="${a}"`)},
d3:{n:"The reviewer",t:"The same bubble with Little R’s eyes, so the P does the talking.",d:(f,a,k)=>cut(k,P(quote),eyes(128,72,20,52,24),f)},
d4:{n:"Play P",t:"A play button whose left side carries on down.",d:(f,a)=>P(poly([[34,10,40],[62,10,34],[238,100,34],[238,128,34],[82,208,4],[82,246,3],[34,246,3]])+poly([[82,64,9],[180,114,9],[82,164,9]]),`fill="${f}" fill-rule="evenodd"`)},
};
