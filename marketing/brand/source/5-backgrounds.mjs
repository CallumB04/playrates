import {T,save,done,ring,pattern,k,P,PD,DK,LT,S,SL,WHITE,INK,PAPER,GOLD,sharp,OUT} from "./lib.mjs";
// Icons and folders sit on the left of a desktop, and the clock at the top of a phone, so the ring keeps to the other side.
const desk={};
desk.purple=[1900,830,700,WHITE,S];desk.ink=[1560,760,1750,DK,S];desk.gold=[1280,1045,860,P,WHITE];desk.paper=[1780,905,1205,WHITE,SL];
const ph={purple:[760,1560,700,WHITE,S],ink:[585,1500,980,DK,S],gold:[460,1420,560,P,WHITE],paper:[700,1700,820,WHITE,SL]};
for(const g of["purple","ink","gold","paper"]){const t=T[g];
 const a=ring(...desk[g]),b=ring(...ph[g]);
 for(const px of[2560,3840])save(`backgrounds/desktop/${g}-ring-${px}x${px*9/16}`,2560,1440,a,{bg:t.bg,px,vec:px==3840});
 save(`backgrounds/phone/${g}-ring-1170x2532`,1170,2532,b,{bg:t.bg});
 const c=160;for(const px of[2560,3840])save(`backgrounds/desktop/${g}-pattern-${px}x${px*9/16}`,2560,1440,pattern(t,2560,1440,c,{z:.78}),{bg:t.bg,px,vec:px==3840});
 save(`backgrounds/phone/${g}-pattern-1170x2532`,1170,2532,pattern(t,1170,2532,195,{z:.78,oy:-4}),{bg:t.bg});
 save(`backgrounds/tiles/tile-${g}`,960,960,pattern(t,960,960,240,{z:.78}),{bg:t.bg});
 save(`backgrounds/tiles/tile-${g}-quiet`,960,960,pattern(t,960,960,240,{z:.78,hero:false}),{bg:t.bg})}
save("backgrounds/tiles/tile-transparent-white",960,960,pattern({a:WHITE,b:WHITE},960,960,240,{z:.78,hero:false}));
save("backgrounds/tiles/tile-transparent-black",960,960,pattern({a:"#000000",b:"#000000"},960,960,240,{z:.78,hero:false}));
await done();
// A tile repeats properly if a render of 2x2 tiles, cut anywhere, matches the pattern drawn straight through.
for(const g of["purple","ink","gold","paper"]){const f=OUT+`backgrounds/tiles/tile-${g}.png`;const four=await sharp({create:{width:1920,height:1920,channels:3,background:"#000"}}).composite([[0,0],[960,0],[0,960],[960,960]].map(([left,top])=>({input:f,left,top}))).removeAlpha().raw().toBuffer();
 const {doc}=await import("./lib.mjs");const one=await sharp(Buffer.from(doc(1920,1920,pattern(T[g],1920,1920,240,{z:.78}),T[g].bg))).flatten().removeAlpha().raw().toBuffer();let m=0;for(let i=0;i<one.length;i++)m=Math.max(m,Math.abs(one[i]-four[i]));console.log("tile",g,"largest difference from one continuous drawing:",m)}
