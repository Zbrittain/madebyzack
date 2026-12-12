/* Pixel characters, XP and badges for signed-in students.
   Draws each character from a few rules (no image files), shows your face and XP
   in the top right, and tells the sign-in API when you earn XP:
   reading a topic page, opening exam mark schemes, finishing a Bug Hunt game. */
(function () {
  "use strict";
  var AVS = null;   // the site's character style, set from the admin switch further down
  const SKIN=["#fbe3d2","#f1cdb1","#e2ad86","#cf9670","#b07a52","#8a5636","#6c4128","#4f2f1f"];
  const HAIRC=["#231c1a","#4a2f22","#7a4a2c","#c4622d","#e1b862","#a3a3a3","#4f78c4","#d97aa6"];
  const TOPC=["#2f7d74","#2c4a7a","#5d9fd0","#4f8f5a","#d9a93a","#e07a5f","#7b5ea7","#5a616b"];
  const BOTC=["#2c3a55","#3a3f47","#4a6fa5","#a8946a"];
  const SHOEC=["#f1eee6","#24262b","#c2443a","#2c4a7a"];
  const OUT="#2b2433", WHITE="#f7f5ef", D="#2a2230";
  const CROP={head:"4 0 24 23",eyes:"8 10 16 7",mouth:"10 14 12 7",body:"5 19 22 17",legs:"8 28 16 8",pet:"29 22 13 14",full:"0 0 42 37"};
  function shade(hex,amt){const n=parseInt(hex.slice(1),16);const c=v=>Math.max(0,Math.min(255,v));return "#"+((1<<24)+(c((n>>16)+amt)<<16)+(c((n>>8&255)+amt)<<8)+c((n&255)+amt)).toString(16).slice(1)}
  function mix(a,b,t){const A=parseInt(a.slice(1),16),B=parseInt(b.slice(1),16);const f=s=>Math.round(((A>>s)&255)*(1-t)+((B>>s)&255)*t);return "#"+((1<<24)+(f(16)<<16)+(f(8)<<8)+f(0)).toString(16).slice(1)}
  
  /* ---------- pixel engine: 42 x 37 grid, chunky head, y offset 3 ---------- */
  const W=42,H=37,OFF=3;let G;
  function px(x,y,c){y+=OFF;if(x>=0&&x<W&&y>=0&&y<H&&c)G[y][x]=c}
  function get(x,y){y+=OFF;return (x>=0&&x<W&&y>=0&&y<H)?G[y][x]:null}
  function rect(x,y,w,h,c){for(let j=0;j<h;j++)for(let i=0;i<w;i++)px(x+i,y+j,c)}
  function rows(spec,c){for(const [y0,y1,x0,x1] of spec)rect(x0,y0,x1-x0+1,y1-y0+1,c)}
  function pts(list,c){for(const [x,y] of list)px(x,y,c)}
  function sprite(lines,x0,y0,pal){lines.forEach((l,j)=>[...l].forEach((ch,i)=>{if(ch!==".")px(x0+i,y0+j,pal[ch])}))}
  const HEAD=[[3,3,11,20],[4,4,9,22],[5,15,8,23],[16,16,9,22],[17,17,11,20]];
  const SHORT=[[1,1,10,21],[2,2,8,23],[3,5,7,24],[6,9,7,8],[6,9,23,24],[6,6,10,13]];
  
  // Clothes and accessories come in set colours. An item id is "base" or "base_colour".
  const CL={teal:"#2f7d74",navy:"#2c4a7a",sky:"#5d9fd0",green:"#4f8f5a",mustard:"#d9a93a",coral:"#e07a5f",purple:"#7b5ea7",grey:"#5a616b",red:"#c2443a",
   black:"#30333a",rose:"#d97aa6",sand:"#c9b28a",khaki:"#8a7f55",denim:"#4a6fa5",brown:"#7a4a2c",white:"#f1eee6",charcoal:"#3a3f47",dark:"#2c3a55",ink:"#24262b"};
  const DEF={top:{tee:"teal",stripy:"sky",hoodie:"teal",jumper:"navy",shirt:"navy",blazer:"navy",jacket:"coral",football:"red",lab:"teal",cape:"navy",goldcape:"navy",
    circuit:"charcoal",gatetee:"navy",polo:"green",rugby:"navy",puffer:"mustard",space:"white"},
   bottom:{trousers:"dark",shorts:"charcoal",skirt:"navy",jeans:"denim",cargo:"khaki",joggers:"grey"},
   shoes:{trainers:"white",school:"ink",boots:"brown",hightops:"red",wellies:"green"},
   hat:{hijab:"navy",beanie:"coral",cap:"navy",wizard:"purple",party:"coral",propeller:"mustard",cowboy:"red",crown:"red",bucket:"sand",beret:"red",headband:"sky"},
   gadget:{visor:"teal",phones:"red"}};
  function part(key,id){const i=String(id||"").indexOf("_"),base=i<0?id:id.slice(0,i),c=i<0?(DEF[key]||{})[base]:id.slice(i+1);return [base,CL[c]||CL.teal]}
  // Creature heads for the game lobby characters (backend/api/crew.mjs): a creature colour instead of skin,
  // no hair, and its own ears, nose and markings. "under" draws before the eyes, "over" after them.
  const SPEC={
   pig:{sk:"#f2a7b8",under:()=>{rect(13,12,6,3,"#e88aa2");pts([[14,13],[17,13]],"#b0506a")},over:()=>{rows([[0,0,8,9],[1,2,8,11]],"#e88aa2");rows([[0,0,22,23],[1,2,20,23]],"#e88aa2");pts([[9,1],[22,1]],"#f7c6d2")},mouth:()=>pts([[14,16],[15,16],[16,16],[17,16]],D)},
   robot:{sk:"#aab4bf",under:()=>{rect(10,9,12,4,"#24313a");rect(13,14,6,2,"#24313a");pts([[14,14],[16,14],[18,15],[13,15],[15,15],[17,14]],"#7fe0d0");pts([[9,5],[22,5],[9,15],[22,15]],"#6f7882")},over:()=>{rect(15,-1,2,4,"#6f7882");rect(14,-3,4,2,"#d9443a");rect(6,9,2,4,"#6f7882");rect(24,9,2,4,"#6f7882")},eyeC:"#7fe0d0",mouth:()=>{}},
   alien:{sk:"#8fd16a",under:()=>{},over:()=>{pts([[11,2],[10,1],[10,0],[21,2],[22,1],[22,0]],"#5f9a4a");rect(9,-2,2,2,"#d97aa6");rect(22,-2,2,2,"#d97aa6")}},
   cat:{sk:"#e39b50",under:()=>{rect(15,13,2,1,"#e0708a");pts([[6,13],[7,13],[6,15],[7,15],[24,13],[25,13],[24,15],[25,15]],"#f7f5ef");rows([[5,5,14,17],[6,6,15,16]],"#c4782e")},over:()=>{rows([[-1,-1,9,9],[0,0,9,10],[1,2,9,11],[-1,-1,22,22],[0,0,21,22],[1,2,20,22]],"#e39b50");pts([[10,1],[21,1]],"#e0708a")}},
   dog:{sk:"#d9b07a",under:()=>{rect(13,12,6,4,"#f3dfc0");rect(15,12,2,1,D)},over:()=>{rows([[3,12,6,8],[3,12,23,25]],"#8a5a32");pts([[7,13],[24,13]],"#8a5a32")}},
   bear:{sk:"#9a6a44",under:()=>{rect(13,12,6,4,"#d9b88f");rect(15,12,2,1,D)},over:()=>{rows([[0,2,8,11],[0,2,20,23]],"#9a6a44");rect(9,1,2,1,"#d9b88f");rect(21,1,2,1,"#d9b88f")}},
   panda:{sk:"#f4f1ea",under:()=>{rect(9,9,5,5,"#2c3440");rect(18,9,5,5,"#2c3440");rect(15,13,2,1,"#2c3440")},over:()=>{rows([[0,2,8,11],[0,2,20,23]],"#2c3440")},eyeC:"#f4f1ea"},
   frog:{sk:"#6fb36a",under:()=>{rect(11,14,10,2,"#b8e0a8")},over:()=>{rows([[1,4,9,13],[1,4,18,22]],"#6fb36a");rect(10,2,3,2,"#ffffff");rect(19,2,3,2,"#ffffff");pts([[11,3],[20,3]],D)},mouth:()=>{rect(12,15,8,1,D);pts([[11,14],[20,14]],D)}},
   fox:{sk:"#e0843a",under:()=>{rows([[13,17,9,14],[13,17,17,22]],"#f7f5ef");rect(15,13,2,1,D)},over:()=>{rows([[-2,-1,8,8],[0,0,8,9],[1,2,8,11],[-2,-1,23,23],[0,0,22,23],[1,2,20,23]],"#e0843a");pts([[8,-2],[23,-2]],D)}},
   bunny:{sk:"#ece6f0",under:()=>{rect(15,13,2,1,"#e0708a");pts([[13,12],[18,12]],"#f4b8c8")},over:()=>{rows([[-3,2,10,12],[-3,2,19,21]],"#ece6f0");rows([[-2,1,11,11],[-2,1,20,20]],"#f4b8c8")}},
   tiger:{sk:"#f0a03a",under:()=>{rect(13,13,6,3,"#f7f5ef");rect(15,13,2,1,"#e0708a");pts([[15,4],[16,4],[15,5],[16,5],[15,6],[9,8],[10,8],[22,8],[21,8],[9,14],[22,14],[10,15],[21,15]],"#2c3440")},over:()=>{rows([[0,2,9,11],[0,2,20,22]],"#f0a03a");pts([[10,1],[21,1]],"#2c3440")}},
   monkey:{sk:"#7a4a2c",under:()=>{rows([[8,8,10,13],[8,8,18,21],[9,12,9,22],[13,16,10,21]],"#e8c39e");pts([[15,13],[16,13]],"#7a4a2c")},over:()=>{rect(6,9,2,4,"#7a4a2c");rect(24,9,2,4,"#7a4a2c");pts([[6,10],[6,11],[25,10],[25,11]],"#e8c39e")}},
   // Brain rot crew (Zack, 2026-12-07): our own pixel takes, not copies of any meme picture
   cup:{sk:"#f1eee6",under:()=>{rect(8,15,16,2,"#d97aa6")},over:()=>{rows([[0,0,11,20],[1,3,9,22]],"#e8d3b0");pts([[13,2],[14,1],[15,1],[16,2],[17,2],[18,1]],"#a8743e");rows([[8,8,24,26],[12,12,24,26],[9,11,26,26]],"#d8d2c4");rows([[-2,-1,14,17]],"#7a4a2c");pts([[13,-1],[18,-1]],"#d97aa6")}},
   ninjacup:{sk:"#e2d6c2",under:()=>{rect(8,9,16,4,"#24262b");rect(22,13,3,1,"#24262b")},over:()=>{rows([[0,0,11,20],[1,3,9,22]],"#8a5a32");pts([[12,2],[15,1],[16,1],[19,2]],"#e8d3b0");rows([[8,8,24,26],[12,12,24,26],[9,11,26,26]],"#c9bca6")},eyeC:"#f7f5ef"},
   log:{sk:"#b5834e",under:()=>{pts([[9,6],[9,7],[22,9],[22,10],[10,15],[21,5],[12,16],[20,16]],"#8a5a32")},over:()=>{rows([[1,1,11,20],[2,3,9,22]],"#e0b77e");rect(12,2,8,1,"#c4925a");rect(14,2,4,1,"#e0b77e");px(15,2,"#c4925a")}},
   shark:{sk:"#7f9fb8",under:()=>{rows([[13,13,9,22],[14,16,8,23],[17,17,11,20]],"#eef2f5")},over:()=>{rows([[-3,-3,15,15],[-2,-1,15,16],[0,0,14,17],[1,2,13,18]],"#6a88a0")},mouth:()=>{rect(11,14,10,2,D);pts([[11,14],[13,14],[15,14],[17,14],[19,14],[12,15],[14,15],[16,15],[18,15],[20,15]],"#f7f5ef")}},
   croc:{sk:"#5f9a4a",under:()=>{pts([[14,12],[17,12]],"#2f5a2a");rect(10,17,12,1,"#b8e0a8")},over:()=>{rows([[1,1,11,20],[2,5,8,23]],"#7a4a2c");rect(9,6,6,3,"#8b95a1");rect(17,6,6,3,"#8b95a1");rect(10,7,4,1,"#7fe0d0");rect(18,7,4,1,"#7fe0d0");rect(15,7,2,1,"#5a616b");pts([[7,6],[7,7],[24,6],[24,7]],"#7a4a2c")},mouth:()=>{rect(11,15,10,1,D);pts([[12,14],[14,14],[17,14],[19,14]],"#f7f5ef")}},
   tree:{sk:"#c49a6c",under:()=>{rect(14,11,4,5,"#e0b98a");rect(14,15,4,1,"#a8743e");pts([[9,14],[22,8]],"#8a5a32")},over:()=>{rows([[-3,-2,12,19],[-1,1,9,22],[2,4,7,24],[5,6,7,9],[5,6,22,24]],"#4f9a5a");pts([[11,-1],[16,-3],[20,0],[9,3],[14,2],[22,3],[18,1],[8,5],[23,6]],"#78c07a")},mouth:()=>rect(14,17,4,1,D)},
   cactus:{sk:"#6fae6a",under:()=>{pts([[10,5],[13,4],[19,5],[22,7],[9,14],[21,15],[11,16]],"#d6efc8");rows([[12,17,15,16]],"#5f9a5a");rect(15,18,2,1,"#5f9a5a")},over:()=>{rows([[6,13,4,8],[6,13,23,27]],"#8fc08a");rows([[8,11,5,7],[8,11,24,26]],"#e8a0b0");rows([[-2,1,14,17]],"#e0708a");pts([[13,0],[18,0]],"#f2cf4a")},mouth:()=>{}},
   banana:{sk:"#7a4a2c",under:()=>{rows([[8,8,10,13],[8,8,18,21],[9,12,9,22],[13,16,10,21]],"#e8c39e");pts([[15,13],[16,13]],"#7a4a2c")},over:()=>{rows([[-3,-1,15,16],[0,0,13,18],[1,2,10,21],[3,4,8,23]],"#f2cf4a");rows([[5,16,6,8],[5,16,23,25]],"#f2cf4a");pts([[15,-3],[16,-3]],"#6a4a2a");pts([[7,8],[7,12],[24,10],[24,14]],"#d9a93a")}},
   goo:{sk:"#4fa3e0",under:()=>{pts([[10,5],[11,5],[10,6],[20,14],[21,13]],"#a8d8f6");pts([[8,16],[8,17],[23,16],[23,17],[23,18],[12,18],[19,18]],"#4fa3e0")},over:()=>{rows([[0,0,13,15],[1,2,11,20],[-2,-1,14,14],[-1,-1,18,18],[0,0,18,19]],"#4fa3e0");pts([[12,1],[13,0]],"#a8d8f6")},mouth:()=>{rect(14,15,4,1,D);pts([[13,14],[18,14]],D);rect(15,16,2,1,"#2f7fc0")}},
  };
  function draw(s0){
   G=Array.from({length:H},()=>Array(W).fill(null));
   const s=Object.assign({},s0);let tc,bc,shc,hatc,gadc;
   [s.top,tc]=part("top",s.top);[s.bottom,bc]=part("bottom",s.bottom);[s.shoes,shc]=part("shoes",s.shoes);[s.hat,hatc]=part("hat",s.hat);[s.gadget,gadc]=part("gadget",s.gadget);
   if(s.top==="boss")tc="#6a3d9a";
   let ac=hatc;
   const sp=SPEC[s.head]||null;if(sp)s.hair="none";
   const sk=sp?sp.sk:SKIN[s.skin], skd=shade(sk,-28), hc=HAIRC[s.hairC];
   const con=s.top==="goldcape"?"#e6b23c":s.top==="cape"?CL.red:(tc===CL.mustard?CL.navy:CL.mustard); // contrast for ties, badges, numbers
   const hij=s.hat==="hijab", t=s.top==="goldcape"?"cape":(s.top==="circuit"||s.top==="gatetee")?"tee":s.top;
   /* back layers */
   if(t==="cape") rows([[19,19,9,22],[20,30,8,23]],shade(con,-25));
   if(s.hair==="long"&&!hij) rows([[3,24,6,25]],hc);
   if(s.hair==="pony"&&!hij) rows([[4,6,24,27],[7,17,26,28]],hc);
   if(hij) rows([[0,0,11,20],[1,1,9,22],[2,2,7,24],[3,17,6,25]],ac);
   /* legs and shoes */
   if(s.bottom==="trousers"){rect(11,27,4,3,bc);rect(17,27,4,3,bc);rect(15,27,2,1,bc)}
   if(s.bottom==="shorts"){rect(11,27,10,2,bc);rect(15,28,2,1,null);rect(11,29,4,1,sk);rect(17,29,4,1,sk);G[28+OFF][15]=null;G[28+OFF][16]=null}
   if(["jeans","cargo","joggers"].includes(s.bottom)){rect(11,27,4,3,bc);rect(17,27,4,3,bc);rect(15,27,2,1,bc)}
   if(s.bottom==="jeans"){pts([[12,28],[19,28],[13,27],[18,27]],shade(bc,40));rect(11,27,10,1,shade(bc,-25))}
   if(s.bottom==="cargo"){rect(11,28,2,1,shade(bc,-30));rect(19,28,2,1,shade(bc,-30))}
   if(s.bottom==="joggers"){for(let y=27;y<=28;y++){px(11,y,WHITE);px(20,y,WHITE)}rect(11,29,4,1,shade(bc,-30));rect(17,29,4,1,shade(bc,-30))}
   if(s.bottom==="skirt"){rows([[27,28,9,22]],bc);rect(11,29,4,1,sk);rect(17,29,4,1,sk)}
   if(s.bottom==="boss"){const P2="#4e2a78";rect(11,27,4,3,P2);rect(17,27,4,3,P2);rect(15,27,2,1,P2);for(let y=27;y<=29;y++){px(11,y,"#e6b23c");px(20,y,"#e6b23c")}}
   const feet=c=>{rect(10,30,5,2,c);rect(17,30,5,2,c)};
   const sole=c=>{rect(10,31,5,1,c);rect(17,31,5,1,c)};
   if(s.shoes==="trainers"){feet(shc);sole(shc===CL.white?"#c9c4b8":WHITE)}
   if(s.shoes==="hightops"){rect(11,29,4,1,shc);rect(17,29,4,1,shc);feet(shc);sole(WHITE);pts([[10,30],[17,30],[12,29],[19,29]],WHITE)}
   if(s.shoes==="wellies"){rect(11,28,4,2,shc);rect(17,28,4,2,shc);feet(shc);sole(shade(shc,-40));pts([[11,28],[17,28]],shade(shc,45))}
   if(s.shoes==="school"){feet(shc);sole(shade(shc,-35));pts([[11,30],[18,30]],shade(shc,70))}
   if(s.shoes==="boots"){rect(11,29,4,1,shc);rect(17,29,4,1,shc);feet(shc);sole(shade(shc,-45))}
   if(s.shoes==="gold"){feet("#e6b23c");sole("#b5841c");pts([[11,30],[18,30]],"#fff3c4")}
   /* arms */
   const shirtC=t==="shirt"?WHITE:t==="lab"?WHITE:tc;
   const longArm=["hoodie","jumper","shirt","blazer","jacket","lab","cape","boss","puffer","space"].includes(t);
   if(longArm){rect(7,20,3,6,shirtC);rect(22,20,3,6,shirtC);if(!["lab","shirt"].includes(t)){rect(7,25,3,1,shade(tc,-30));rect(22,25,3,1,shade(tc,-30))}}
   else{rect(7,20,3,2,tc);rect(22,20,3,2,tc);rect(7,22,3,4,sk);rect(22,22,3,4,sk)}
   rect(7,26,3,1,sk);rect(22,26,3,1,sk);
   /* torso */
   rect(14,18,4,1,skd);
   if(t==="hoodie") rows([[18,18,10,13],[18,18,18,21]],shade(tc,-35));
   rows([[19,19,11,20],[20,26,10,21]],t==="shirt"?WHITE:tc);
   const collar=()=>rows([[19,19,14,17],[20,20,15,16]],sk);
   if(t==="tee"||t==="stripy"||t==="football") collar();
   if(t==="polo"){rect(13,19,6,1,shade(tc,45));pts([[15,20],[16,20]],shade(tc,-35));pts([[15,21],[15,23]],WHITE)}
   if(t==="rugby"){rect(10,21,12,2,con);rect(10,24,12,2,con);rect(14,19,4,1,WHITE);rect(7,21,3,1,con);rect(22,21,3,1,con)}
   if(t==="puffer"){rect(12,18,8,1,tc);for(const y of [21,23,25])rect(10,y,12,1,shade(tc,-28));for(const y of [22,24]){rect(7,y,3,1,shade(tc,-28));rect(22,y,3,1,shade(tc,-28))}for(let y=18;y<=26;y++)px(16,y,shade(tc,-55))}
   if(t==="space"){collar();rect(11,21,3,2,CL.red);px(12,21,CL.sky);rect(16,21,4,3,"#8b95a1");pts([[17,22],[19,22]],"#7fe0d0");rect(10,25,12,1,"#8b95a1")}
   if(s.top==="circuit"){const g="#9be0a6";rect(11,21,4,1,g);rect(14,22,1,2,g);rect(14,23,5,1,g);rect(18,24,1,2,g);rect(12,25,4,1,g);pts([[11,22],[18,21],[20,25],[12,24]],"#e6b23c")}
   if(s.top==="gatetee"){const w=WHITE;rect(13,21,3,1,w);rect(13,25,3,1,w);rect(13,22,1,3,w);pts([[16,21],[17,22],[17,23],[17,24],[16,25]],w);rect(11,22,2,1,w);rect(11,24,2,1,w);rect(18,23,2,1,w)}
   if(t==="stripy") for(const y of [21,23,25]) for(let x=10;x<=21;x++) px(x,y,WHITE);
   if(t==="football"){for(let y=20;y<=26;y++){px(10,y,WHITE);px(21,y,WHITE)}pts([[14,21],[15,21],[16,21],[17,21],[17,22],[16,23],[16,24],[15,25]],WHITE)}
   if(t==="hoodie"){rect(13,23,6,2,shade(tc,-28));pts([[14,20],[14,21],[17,20],[17,21]],WHITE)}
   if(t==="jumper"){rect(13,19,6,1,shade(tc,-30));rect(10,26,12,1,shade(tc,-30))}
   if(t==="shirt"){pts([[13,19],[14,20],[18,19],[17,20]],"#dcd8cc");rows([[19,19,15,16],[20,24,15,16]],tc);px(15,25,tc);px(16,25,tc)}
   if(t==="blazer"){rows([[19,19,13,18],[20,20,14,17],[21,21,15,16]],WHITE);rows([[20,23,15,16]],con);pts([[13,20],[14,21],[18,20],[17,21]],shade(tc,-35));rect(11,22,2,2,con)}
   if(t==="jacket"){collar();for(let y=20;y<=26;y++)px(16,y,shade(tc,-55));pts([[13,19],[18,19]],shade(tc,-35))}
   if(t==="lab"){collar();rows([[19,26,10,14],[19,26,17,21]],WHITE);for(let y=19;y<=26;y++){px(14,y,"#d8d6cf");px(17,y,"#d8d6cf")}rect(18,22,2,2,"#d8d6cf")}
   if(t==="cape"){collar();pts([[15,22],[16,22],[14,23],[15,23],[16,23],[17,23],[15,24],[16,24]],con);rect(10,19,2,2,shade(con,-25));rect(20,19,2,2,shade(con,-25))}
   if(t==="boss"){const GO="#e6b23c",GD="#b5841c";rows([[19,19,13,18],[20,20,14,17],[21,21,15,16]],WHITE);pts([[12,19],[13,20],[14,21],[19,19],[18,20],[17,21]],GO);rect(14,19,4,1,GO);pts([[15,19],[16,19]],GD);pts([[15,23],[16,23],[15,25],[16,25]],GO);rect(18,22,2,1,GO);rect(7,25,3,1,GO);rect(22,25,3,1,GO)}
   /* head */
   if(!hij&&!sp){rect(7,10,1,3,sk);rect(24,10,1,3,sk);px(7,11,skd);px(24,11,skd);
    if(s.feat.includes("aid"))pts([[6,9],[6,10],[6,11],[7,9]],"#6f8597")}
   rows(HEAD,sk);
   if(s.feat.includes("cheeks")){rect(9,13,2,1,mix(sk,"#e86a7a",.4));rect(21,13,2,1,mix(sk,"#e86a7a",.4))}
   if(s.feat.includes("freckles"))pts([[10,14],[12,14],[11,15],[19,14],[21,14],[20,15]],shade(sk,-55));
   // brows follow hair colour, nose is fixed
   const bcol=hij?"#3a2a22":shade(hc,-20);
   if(sp)sp.under();
   else{rect(11,8,2,1,bcol);rect(19,8,2,1,bcol);rect(15,13,2,1,shade(sk,-32))}
   // eyes: left at x11, right mirrored at x20
   const EY={bright:[[0,0,"D"],[1,0,"D"],[0,1,"D"],[1,1,"D"],[0,2,"D"],[1,2,"D"],[0,0,"W"]],
    round:[[0,1,"W"],[1,1,"D"],[0,2,"D"],[1,2,"D"]],
    happy:[[0,1,"D"],[1,1,"D"],[-1,2,"D"],[2,2,"D"]],
    calm:[[-1,1,"D"],[0,2,"D"],[1,2,"D"],[2,1,"D"]]}[s.eyes];
   const E={D:sp&&sp.eyeC||D,W:sp&&sp.eyeC?D:WHITE};
   for(const [dx,dy,c] of EY){px(11+dx,10+dy,E[c]);px(20-dx,10+dy,E[c])}
   // mouth
   if(sp&&sp.mouth)sp.mouth();else{
   if(s.mouth==="smile")pts([[14,14],[15,15],[16,15],[17,14]],D);
   if(s.mouth==="big"){pts([[13,14],[18,14]],D);rect(14,14,4,1,WHITE);rect(14,15,4,1,D)}
   if(s.mouth==="calm")rect(14,15,4,1,D);
   if(s.mouth==="oh")rect(15,14,2,2,D);
   }
   if(sp)sp.over();
   /* front hair */
   const hl=shade(hc,45);
   if(hij){rows([[1,3,8,23],[4,5,7,9],[4,5,22,24],[6,17,6,8],[6,17,23,25]],ac);pts([[10,2],[11,1],[21,3],[7,12],[24,14]],shade(ac,-28))}
   else ({
    short:()=>{rows(SHORT,hc);pts([[12,2],[13,2]],hl)},
    spiky:()=>{rows([[0,0,10,10],[0,0,14,14],[0,0,18,18],[0,0,22,22],[1,1,9,11],[1,1,13,15],[1,1,17,19],[1,1,21,23],[2,5,7,24],[6,8,7,8],[6,8,23,24],[6,6,12,12],[6,6,17,17]],hc);pts([[12,3],[13,3]],hl)},
    curly:()=>{rows([[0,1,10,21],[1,2,8,23],[2,6,6,25],[7,12,6,8],[7,12,23,25],[7,7,11,11],[7,7,15,16],[7,7,20,20]],hc);pts([[9,3],[13,1],[17,4],[21,2],[7,9],[24,11],[11,5],[19,6]],shade(hc,-35))},
    buzz:()=>rows([[2,2,11,20],[3,3,9,22],[4,4,8,23],[5,6,8,8],[5,6,23,23]],mix(hc,sk,.4)),
    long:()=>{rows(SHORT,hc);rows([[6,16,7,8],[6,16,23,24]],hc);pts([[12,2],[13,2]],hl)},
    pony:()=>{rows(SHORT,hc);pts([[25,5],[25,6]],TOPC[5]);pts([[12,2],[13,2]],hl)},
    bun:()=>{rows(SHORT,hc);rows([[-2,-2,14,17],[-1,0,13,18]],hc);pts([[12,2],[13,2]],hl)},
    braids:()=>{rows(SHORT,hc);pts([[15,1],[15,2],[16,2],[15,3]],shade(hc,-40));for(let y=10;y<=22;y++){const c=y%2?hc:shade(hc,-30);px(6,y,c);px(7,y,c);px(24,y,c);px(25,y,c)}rect(6,23,2,1,TOPC[5]);rect(24,23,2,1,TOPC[5])}
   })[s.hair]?.();
   /* glasses (dark frames around the eyes) */
   const frame=(x,round)=>{for(let i=0;i<4;i++)for(let j=0;j<5;j++){const edge=i===0||j===0||i===3||j===4;const corner=(i===0||i===3)&&(j===0||j===4);if(edge&&!(round&&corner))px(x+i,9+j,s.glasses==="gold"?"#e6b23c":D)}};
   if(s.glasses!=="none"){const r=s.glasses!=="square";frame(10,r);frame(18,r);rect(14,10,4,1,s.glasses==="gold"?"#e6b23c":D)}
   /* gadgets and hats */
   ac=gadc;
   if(s.gadget==="scarf"){rows([[18,19,10,21]],CL.red);rect(12,18,1,2,WHITE);rect(17,18,1,2,WHITE);rect(18,20,2,4,CL.red);rect(18,22,2,1,WHITE)}
   if(s.gadget==="bowtie"){pts([[13,19],[14,19],[17,19],[18,19],[13,20],[18,20]],CL.red);rect(15,19,2,1,shade(CL.red,-40))}
   if(s.gadget==="pencil"){px(27,2,"#e07a95");pts([[26,3],[25,4],[24,5]],"#f2cf4a");px(23,6,"#e8c39e")}
   if(s.gadget==="shades"){rect(10,10,4,3,"#30303c");rect(18,10,4,3,"#30303c");rect(14,10,4,1,D);pts([[11,10],[19,10]],"#7a7a92")}
   if(s.gadget==="tache"){rows([[13,13,12,19]],"#3a2a22");pts([[11,12],[20,12]],"#3a2a22")}
   if(s.gadget==="monocle"){for(let i=0;i<4;i++)for(let j=0;j<5;j++){if((i===0||i===3||j===0||j===4)&&!((i===0||i===3)&&(j===0||j===4)))px(18+i,9+j,"#e6b23c")}pts([[21,14],[22,15],[22,16],[22,17]],"#e6b23c")}
   if(s.gadget==="goldshades"){rect(10,10,4,3,"#30303c");rect(18,10,4,3,"#30303c");rect(10,9,4,1,"#e6b23c");rect(18,9,4,1,"#e6b23c");rect(14,10,4,1,"#e6b23c");pts([[11,10],[19,10]],"#8a8aa2")}
   if(s.gadget==="halo"){rows([[-3,-3,11,20],[-1,-1,11,20]],"#e6b23c");pts([[10,-2],[21,-2]],"#e6b23c")}
   if(s.gadget==="visor"){rect(9,9,14,4,ac);pts([[11,10],[13,10],[18,10],[20,10]],shade(ac,95))}
   if(s.gadget==="phone"){rect(24,8,2,7,"#24262b");rect(25,9,1,4,"#7fe0d0");rect(25,15,2,3,sk);rect(24,17,1,4,tc)}
   if(s.gadget==="stick"){rows([[10,16,26,27],[17,26,26,26]],"#c4925a");rect(26,10,2,1,"#e0b77e");rect(25,25,3,2,sk)}
   if(s.gadget==="goo"){rows([[22,22,22,25],[23,25,21,26],[26,26,22,25]],"#3d8fd0");pts([[22,23],[23,23],[23,24]],"#a8d8f6");pts([[22,27],[22,28],[25,27]],"#3d8fd0")}
   if(s.gadget==="phones"){const b=shade(ac,-45);rect(10,0,12,1,b);pts([[8,1],[9,1],[22,1],[23,1]],b);rect(7,2,1,6,b);rect(24,2,1,6,b);rect(5,8,3,6,ac);rect(24,8,3,6,ac)}
   ac=hatc;
   ({bucket:()=>{rows([[0,0,11,20],[1,3,9,22]],ac);rect(9,3,14,1,shade(ac,-40));rect(7,4,18,1,shade(ac,-18))},
    beret:()=>{rows([[0,0,10,19],[1,2,8,22],[3,3,9,23]],ac);px(14,-1,ac);rect(9,3,14,1,shade(ac,-30))},
    headband:()=>{rect(7,4,18,1,ac);pts([[12,4],[19,4]],WHITE)},
    beanie:()=>{rows([[-1,-1,12,19],[0,0,10,21],[1,4,8,23]],ac);rect(7,5,18,1,shade(ac,-35));rect(15,-3,2,2,WHITE);for(let x=10;x<=22;x+=2)px(x,3,shade(ac,-18))},
    cap:()=>{rows([[0,0,11,20],[1,1,9,22],[2,4,8,23]],ac);rect(8,5,21,1,shade(ac,-35));px(15,0,shade(ac,-35))},
    grad:()=>{rect(9,2,14,3,"#2b2f36");rows([[0,0,7,24],[1,1,5,26]],"#3a404a");pts([[16,0],[26,2],[26,3],[26,4],[26,5]],"#e6b23c")},
    wizard:()=>{rows([[-3,-3,17,18],[-2,-2,16,18],[-1,-1,15,19],[0,0,14,20],[1,1,12,21],[2,2,11,22],[3,4,9,23]],ac);rect(6,5,20,1,shade(ac,-35));pts([[16,0],[15,1],[16,1],[17,1],[16,2]],"#e6b23c")},
    flame:()=>{rows([[1,4,8,23]],"#e0843a");rows([[-2,0,10,11],[-3,0,15,16],[-1,0,20,21],[-1,0,13,13],[-2,0,18,18]],"#e0843a");rows([[-1,2,15,16],[0,2,10,11],[1,2,20,21],[2,3,12,19]],"#f2c14e");rect(8,4,16,1,"#c4622d")},
    diamond:()=>{rows([[-1,-1,9,9],[-1,-1,15,16],[-1,-1,22,22],[0,0,9,10],[0,0,14,17],[0,0,21,22],[1,3,9,22]],"#8fdcef");rect(9,3,14,1,"#4fa8c4");rect(15,1,2,2,"#ffffff");pts([[11,2],[20,2]],"#d8f6ff")},
    party:()=>{rows([[-2,-1,14,17],[0,1,13,18],[2,3,12,19],[4,4,11,20]],ac);rect(15,-3,2,1,WHITE);pts([[15,0],[13,3],[18,2],[16,4]],shade(ac,90))},
    cone:()=>{rows([[-3,-3,15,16],[-2,-1,14,17],[0,1,13,18],[2,3,12,19],[4,4,11,20]],"#e0843a");rect(14,-1,4,1,WHITE);rect(12,2,8,1,WHITE);rect(8,5,16,1,"#b5622a")},
    chef:()=>{rows([[-3,-3,11,14],[-3,-3,17,20],[-2,0,9,22],[1,4,10,21]],WHITE);rect(10,4,12,1,"#d8d6cf");pts([[12,-1],[16,-2],[19,0]],"#e4e1d8")},
    cowboy:()=>{rows([[0,0,11,20],[1,3,10,21]],"#8a5a32");rect(10,3,12,1,ac);rows([[4,4,5,26],[5,5,7,24]],"#7a4a2c")},
    viking:()=>{rows([[0,0,11,20],[1,4,9,22]],"#9aa3ad");rect(8,5,16,1,"#6f7882");rect(15,0,2,5,"#b9c0c7");pts([[6,0],[7,1],[7,2],[8,3],[25,0],[24,1],[24,2],[23,3]],"#f1eee6")},
    propeller:()=>{rows([[1,1,11,20],[2,4,9,22]],ac);rows([[1,4,15,16]],shade(ac,-35));pts([[15,0],[16,0]],D);rect(11,-1,5,1,"#d9443a");rect(16,-1,5,1,"#3f7cc0")},
    boss:()=>{rows([[-4,1,11,20]],"#6a3d9a");rect(11,0,10,1,"#e6b23c");px(15,0,"#8fdcef");px(16,0,"#8fdcef");rect(8,2,16,1,"#4e2a78");pts([[12,-3],[12,-2]],"#8a5cc0")},
    crown:()=>{rows([[-1,-1,9,9],[-1,-1,15,16],[-1,-1,22,22],[0,0,9,10],[0,0,14,17],[0,0,21,22],[1,3,9,22]],"#e6b23c");rect(9,3,14,1,"#b5841c");rect(15,1,2,2,ac)}
   })[s.hat]?.();
   const body=paintOut(true);
   G=Array.from({length:H},()=>Array(W).fill(null));
   drawPet(s.pet,CL.teal);
   const pet=paintOut(false);
   return body+(pet?'<g class="pet'+(PET_ANIM[s.pet]?" pa-"+PET_ANIM[s.pet]:"")+'">'+pet+"</g>":"");
  }
  // The dearer pets get a small, slow animation (only on the big character view)
  const PET_ANIM={axo:"bob",raccoon:"bob",sloth:"slow",capy:"bob",goose:"bob",banana:"ring",pork:"ring",penguin:"sway",dino:"hop",hamster:"hop",chicken:"hop",ghost:"float",dragon:"float"};
  function paintOut(shadow){
   /* outline + shadow */
   const out=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(!G[y][x]&&((G[y-1]&&G[y-1][x])||(G[y+1]&&G[y+1][x])||G[y][x-1]||G[y][x+1]))out.push([x,y]);
   for(const [x,y] of out)G[y][x]=OUT;
   if(shadow)for(let x=9;x<=22;x++)if(!G[36][x])G[36][x]="rgba(0,0,0,.13)";
   let o="";for(let y=0;y<H;y++){let x=0;while(x<W){const c=G[y][x];if(!c){x++;continue}let e=x;while(e+1<W&&G[y][e+1]===c)e++;o+=`<rect x="${x}" y="${y}" width="${e-x+1}" height="1" fill="${c}"/>`;x=e+1}}
   return o;
  }
  function drawPet(p,ac){
   const S={
    blob:{pal:{g:"#7fc8a9",w:"#e9fbf2",d:D},m:["............","............","............","....gggg....","...gggggg...","..gwgggggg..","..gggggggg..",".ggdggggdgg.",".gggggggggg.",".ggggddgggg.","gggggggggggg","gggggggggggg"]},
    bug:{pal:{r:"#d9443a",k:D,d:"#3a3340"},m:["............","............","...d....d...","....d..d....","....dddd....","..rrrkrrr...",".rrkrrkrkrr.",".rrrrrkrrrr.",".rkrrrkrrkr.",".rrrrrkrrrr.","..rrrrkrrr..","...d.d.d...."]},
    frog:{pal:{g:"#6fb36a",l:"#b8e0a8",w:"#ffffff",d:D},m:["............","............","..gg....gg..",".gwdg..gwdg.",".gggggggggg.","gggggggggggg","ggdggggggdgg","gggddddddggg","gggggggggggg",".gllllllllg.",".gllllllllg.","gg.gg..gg.gg"]},
    cat:{pal:{o:"#e39b50",d:D,p:"#e0708a",w:"#fbe8d3"},m:["..o....o....","..oo..oo....","..oooooo....","..odoodo....","..ooppoo....","..oooooo...o","...oooo...o.","..oooooo..o.","..oowwoooo..","..oowwooo...","..oooooo....","..o.oo.o...."]},
    owl:{pal:{u:"#8a6f9e",l:"#c9b6d8",w:"#ffffff",d:D,y:"#e6b23c"},m:[".u........u.",".uu......uu.",".uuuuuuuuuu.",".uwwwuuwwwu.",".uwdwuuwdwu.",".uwwwyywwwu.",".uuuuyyuuuu.",".uulllllluu.",".uulllllluu.",".uulllllluu.","..uuuuuuuu..","...yy..yy..."]},
    duck:{pal:{y:"#f2cf4a",o:"#e0843a",d:D},m:["............", "....yyyy....", "...yyyyyy...", "...yydyyy...", "...yyyyyyoo.", "...yyyyyoo..", "....yyyy....", ".yyyyyyyyy..", "yyyyyyyyyyy.", "yyyyyyyyyyy.", ".yyyyyyyyy..", "..yyyyyyy..."]},
    croissant:{pal:{k:"#2a2a33",c:"#d9a05b",b:"#a8692e",w:"#ffffff",d:D},m:["....kkkk....", "....kkkk....", "...kkkkkk...", "..cbccccbc..", ".ccbcwkcbcc.", "cccbcdkcbccc", "ccbccccccbcc", ".cbccddccbc.", "..bcccccb...", "...c....c...", "...d....d...", "............"]},
    pigeon:{pal:{g:"#9aa3ad",p:"#6a8f7a",w:"#e6e9ec",d:D,o:"#e0843a"},m:["............", "....ggg.....", "...gggdg....", "...ggggoo...", "...pppgg....", "..ggggggg...", ".gggggggggg.", "gggggggggggg", "gggwwwwwgggg", ".gggggggggg.", "..gggggggg..", "...oo..oo..."]},
    toaster:{pal:{t:"#d9a05b",s:"#c9ced4",k:"#4a4f57",d:D,r:"#d9443a"},m:["...tt..tt...", "...tt..tt...", ".ssssssssss.", ".sskksskkss.", ".ssssssssss.", ".ssdssssdss.", ".ssssssssss.", ".sssdddddss.", ".ssssssssss.", ".ssssssssrs.", "..s......s..", "..d......d.."]},
    cactus:{pal:{h:"#7a4a2c",g:"#4f9a5a",d:D,p:"#c4622d"},m:["....hhh.....", "...hhhhh....", ".hhhhhhhhh..", "...ggggg....", "...gdggdg...", "g..ggggg..g.", "g..gdddg..g.", "ggggggggggg.", "...ggggg....", "...ggggg....", "..ppppppp...", "...ppppp...."]},
    sloth:{pal:{b:"#8a6a4a",l:"#d9c2a0",k:"#24262b",d:D},m:["............", "...bbbbbb...", "..bbbbbbbb..", ".bblllllbbb.", ".bkkklkkkbb.", ".bbllllllbb.", ".bblldddlbb.", "..bbbbbbbb..", ".bbbbbbbbbb.", "bb.bbbbbb.bb", "b..bbbbbb..b", "...bb..bb..."]},
    banana:{pal:{y:"#e8c84a",g:"#6fae4a",d:D,a:"#8b95a1"},m:[".........a..", ".........a..", "........yy..", ".......yyy..", "......yyyy..", "....yyyyy...", "..yyydyyd...", ".yyyyyyyy...", "gyyyyddyy...", ".yyyyyyy....", "..yyyyy.....", "............"]},
    ghost:{pal:{w:"#eef2f5",c:"#7fe0d0",m:"#e07aa8",d:D},m:["...wwwww....", "..wwwwwwww..", ".wwwwwwwwww.", ".wwdwwwdwww.", ".wwdwwwdwwc.", ".wwwwwwwwwc.", "mwwwwddwwww.", ".wwwwwwwwww.", ".wwwwwwwwwm.", ".wwwwwwwwww.", ".ww.ww.ww.w.", ".w...w..w..."]},
    capy:{pal:{c:"#a87a52",d:D,n:"#6e4a30",o:"#f0a03a",l:"#5f9a4a"},m:[".....ol.....", "....ooo.....", "...cccccc...", "..cccccccc..", "..cdccccdc..", "..cccnnccc..", ".cccccccccc.", "cccccccccccc", "cccccccccccc", "cccccccccccc", ".cc.cc.cc.c.", "............"]},
    hamster:{pal:{o:"#e0a060",w:"#fbeedd",d:D,p:"#e8a0b0",n:"#c0607a"},m:["............", "..o......o..", ".ooo....ooo.", ".oooooooooo.", "oowdowwodwoo", "oowwwwwwwwoo", "ooppwnnwppoo", ".owwwwwwwwo.", ".oooooooooo.", "..oooooooo..", "..pp....pp..", "............"]},
    rock:{pal:{g:"#8b95a1",l:"#b0b8c1",w:"#ffffff",d:D},m:["............", "............", "............", "............", "....gggg....", "..gllggggg..", ".gwwgggwwgg.", ".gwdgggwdgg.", "gggggggggggg", "ggggggdggggg", "gggggggggggg", ".gggggggggg."]},
    snail:{pal:{y:"#d9c27a",b:"#a0522d",s:"#e0843a",d:D},m:["............", "............", "......bbbb..", ".....bsssbb.", "....bsbbbsb.", "d.d.bsbsbsb.", "y.y.bsbbsbb.", "yyy.bssssb..", "ydyy.bbbb...", "yyyyyyyyyyy.", "yyyyyyyyyyyy", "............"]},
    pizza:{pal:{c:"#c98a3e",y:"#f2cf4a",r:"#d9443a",d:D},m:["............", "cccccccccccc", "cyyyyyyyyyyc", ".yyryyyyryy.", ".yrrydyydyy.", "..yyyyyyyy..", "..yyyddyyy..", "...yyyyyy...", "...yyyryy...", "....yyyy....", "....yyy.....", ".....y......"]},
    shroom:{pal:{r:"#d9443a",w:"#f7f5ef",s:"#f1e3c8",d:D},m:["............", "....rrrr....", "..rrwrrrrr..", ".rrrrrrwrrr.", "rwrrrrrrrrwr", "rrrrwrrrrrrr", "..ssssssss..", "..sdssssds..", "..ssssssss..", "..sssddsss..", "...ssssss...", "..ssssssss.."]},
    fish:{pal:{g:"#d8f0f8",w:"#7fc8e0",o:"#e0843a",d:D,s:"#a8946a"},m:["............", "...gggggg...", "..gwwwwgwg..", ".gwwwwwwwwg.", ".gwwooowowg.", ".gwodoooowg.", ".gwwooowowg.", ".gwwwwwwwwg.", ".gwwwwwwwwg.", "..gwwwwwwg..", "...gggggg...", "..ssssssss.."]},
    loaf:{pal:{t:"#c98a3e",l:"#e8b86a",p:"#e0708a",d:D},m:["............", "............", "............", "..t......t..", "..tt....tt..", ".tllllllllt.", "tllllllllllt", "tlldlllldllt", "tllllppllllt", "tllllllllllt", "tttttttttttt", "............"]},
    axo:{pal:{g:"#d9608a",p:"#f4a6c0",d:D},m:["............", "............", "............", "g..pppppp..g", ".gpppppppppg", "ggpdppppdpgg", ".gpppddpppg.", "g.pppppppp.g", "..pppppppp..", ".pppppppppp.", ".pp.pppp.pp.", "............"]},
    raccoon:{pal:{g:"#8b95a1",k:"#3a3f47",w:"#f1eee6",d:D},m:["............", ".g........g.", ".gg......gg.", ".gggggggggg.", ".gkkkggkkkg.", ".gkwkggkwkg.", ".ggggwwgggg.", "..gggddggg..", "...gggggg.gk", "..ggggggggk.", "..gggggggg..", "...kk..kk..."]},
    penguin:{pal:{k:"#2c3440",w:"#f1eee6",o:"#e0a03a",r:"#d9443a",d:D},m:["............", "....kkkk....", "...kkkkkk...", "..kkwdkwdk..", "..kkkookkk..", "..kkwwwwkk..", ".kkwrrrrwkk.", ".kkwwwwwwkk.", "kkkwwwwwwkkk", ".kkwwwwwwkk.", "..kwwwwwwk..", "..oo....oo.."]},
    dino:{pal:{g:"#5fa86a",l:"#b8e0a8",w:"#ffffff",d:D},m:["......gggg..", ".....gggggg.", ".....gwdgggg", ".....ggggggg", ".....gggddd.", "....gggg....", "...gllllggg.", "g.gglllllg..", "gggglllllg..", ".ggglllllg..", "...gg..gg...", "...gg..gg..."]},
    chicken:{pal:{y:"#f2d64a",r:"#d9443a",o:"#e0843a",d:D},m:["...rr.......", "..yyyy......", "..ydyyoo....", "..yyyyooo...", "...yy..o....", "...yy.......", "...yy.......", "..yyyyyyy...", ".yyyyyyyyyy.", "..yyyyyyyy..", "...oo..oo...", "............"]},
    dragon:{pal:{r:"#d9443a",o:"#e0843a",y:"#f2c14e",d:D},m:["............", "o........rr.", "oo......rrrr", "ooo.....rdrr", "oooo...rrrrr", ".oooorrrrr..", "..rrrrrrrr..", ".rrryyyyrr..", "rr.ryyyyr...", "r..rrrrrr...", "r..rr..rr...", ".r.........."]},
    goose:{pal:{g:"#e6b23c",w:"#b5841c",o:"#e0843a",p:"#6a3d9a",d:D},m:["............", ".....gggg...", "....ggdgg...", "....gggggoo.", ".....gggoo..", ".....ppp....", ".....ggg....", "..gggggggg..", ".gggwgggggg.", "gggwwwgggggg", ".gggggggggg.", "...oo..oo..."]},
    pork:{pal:{p:"#f2a7b8",n:"#e07a95",d:D,s:"#2c3440",w:"#f7f5ef",r:"#d9443a",k:"#24262b",c:"#7fe0d0"},m:["..pp....pp..", "..pppppppp..", ".pppppppppkk", ".ppdppppdpkc", ".ppppnnpppkc", ".pppnddnppkk", "..pppppppp..", "..swwrrwws..", ".ssssrrssss.", "sssssrrsssss", ".ssssssssss.", "..kk....kk.."]},
    bot:{pal:{s:"#aab4bf",k:"#24313a",c:"#7fe0d0",a:ac,g:"#8b95a1"},m:[".....a......",".....s......","..ssssssss..","..skkkkkks..","..skckkcks..","..skkkkkks..","..ssssssss..","...gggggg...",".sggggggggs.","...gg..gg...","..kkk..kkk..","............"]}
   }[p];
   if(S)sprite(S.m,29,20,S.pal);
  }
  

  /* ---------- flat characters (Zack, 2026-12-12): style A "soft round" and style B "geometric" ----------
     Drawn as shapes in a 100 x 136 box (viewBox 0 -16 100 136). Style B is style A put through geo(), which turns
     every round shape into an octagon and every curve into straight cuts. The admin switch on /admin/ picks the
     style for the whole site (GET /site). Saved looks and crew numbers are unchanged: vnorm() reads the same look. */
  var VINK="#2a2340";
  function vsh(hex,a){var n=parseInt(hex.slice(1),16),r=n>>16,g=n>>8&255,b=n&255,t=a<0?0:255,p=Math.abs(a);r=Math.round(r+(t-r)*p);g=Math.round(g+(t-g)*p);b=Math.round(b+(t-b)*p);return "#"+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1);}
  var VSKIN=["#fbe3cf","#f2c49b","#e3ad7f","#d9a06b","#b07a4f","#8d5a3b","#704530","#4a2e20"];
  var VHC=["#1d1b26","#3a2a20","#6b4430","#c8553d","#e0b04a","#9a96a6","#3f6fc4","#d66a9e"];
  var VCL={teal:"#0f8a7e",navy:"#2b3a5c",sky:"#4f8fd6",green:"#3c9a4e",mustard:"#f4b740",coral:"#e07a5f",purple:"#6a3fb0",grey:"#8a8fa3",red:"#c8453d",
    black:"#2a2638",rose:"#d6456b",sand:"#d9b98a",khaki:"#9a8a62",denim:"#4a6ea3",brown:"#6b4a2b",white:"#eef0f6",charcoal:"#3b3557",dark:"#2b3a5c",ink:"#2a2340"};
  var VDEF={gadget:{bowtie:"red",scarf:"red",phones:"red",visor:"teal",phone:"black"},hat:{headband:"sky",cap:"navy"}};
  function vpart(key,id){var s=String(id||"none"),i=s.indexOf("_"),base=i<0?s:s.slice(0,i),c=i<0?((VDEF[key]||{})[base]||(DEF[key]||{})[base]):s.slice(i+1);return [base,VCL[c]||VCL.teal];}
  /* Look version 2 (stage 3 maker, 2026-12-12): every choice is free and inclusive. Indexes point into these lists.
     The server checks the same ids (LOOK2 in backend/api/rewards.mjs): keep the two in step. */
  var V2={
    skin:["#fbe3cf","#ffd9b8","#f2c49b","#e3ad7f","#d9a06b","#c48a5a","#b07a4f","#8d5a3b","#704530","#5f3b27","#4a2e20"],
    hc:[["Black","#1d1b26"],["Dark brown","#2a1d18"],["Brown","#4a3426"],["Auburn","#8a3a1e"],["Ginger","#c8553d"],["Blonde","#e0b04a"],["Grey","#9a96a6"],["White","#f1ede4"]],
    ec:[["Dark brown","#2a2340"],["Brown","#5a3a24"],["Hazel","#7a6a2e"],["Green","#3c7a4e"],["Blue","#3d6fb0"],["Grey","#6c7a89"]],
    cc:[["Navy","#2f62a8"],["Rose","#d6456b"],["Teal","#0f8a7e"],["Orange","#e07a3a"],["Purple","#6a3fb0"],["Black","#3b3557"],["Sand","#d9b98a"],["White","#eef0f6"]],
    tc:[["Purple","#6a3fb0"],["Teal","#0f8a7e"],["Blue","#2f62a8"],["Gold","#f4b740"],["Pink","#d6456b"],["Green","#3c9a4e"],["Orange","#e07a3a"],["Grey","#8a8fa3"],["White","#eef0f6"],["Black","#2a2638"],["Navy","#2b3a5c"],["Sky","#a9c8ec"]],
    lc:[["Navy","#2b3a5c"],["Black","#2a2638"],["Grey","#6b6f80"],["Denim","#4a6ea3"],["Khaki","#9a8a62"],["Purple","#4a3a7a"]],
    fc:[["Black","#2a2340"],["White","#eceaf2"],["Red","#c8453d"],["Blue","#2f62a8"],["Brown","#6b4a2b"]],
    hair:[["Afro","afro"],["Afro puffs","puffs"],["Box braids","braids"],["Locs","locs"],["Cornrows","cornrows"],["Bantu knots","bantu"],["Twists","twists"],["Fade","fade"],["Curly","curly"],["Side part","sidepart"],["Long","long"],["Bob","bob"],["Ponytail","pony"],["Top bun","bun"],["Short","short"],["Shaved","bald"]],
    eyes:["round","almond","mono","big","hooded","sleepy","lashes"],brow:["soft","thin","thick","straight","arched"],nose:["none","dot","curve","wide"],mouth:["smile","small","grin","open","flat","braces"],
    marks:[["Freckles","freckles"],["Skin patches","vitiligo"],["Beauty spot","spot"],["Rosy cheeks","rosy"]],
    tops:[["T-shirt","tee"],["Hoodie","hoodie"],["Jumper","jumper"],["Polo","polo"],["Shirt and tie","shirttie"],["Blouse","blouse"],["Cardigan","cardigan"],["Dress","dress"],["Long dress","abaya"]],
    ttops:[["Suit and tie","suit"],["Blazer","blazer"],["Smart dress","smartdress"]],
    legs:[["Trousers","trousers"],["Jeans","jeans"],["Joggers","joggers"],["Shorts","shorts"],["Skirt","skirt"],["Long skirt","longskirt"]],
    feet:[["Trainers","trainers"],["School shoes","school"],["Boots","boots"],["Flats","flats"],["High tops","hightops"],["Wellies","wellies"]],
    cover:[["None",""],["Hijab","hijab"],["Long hijab","longhijab"],["Headwrap","headwrap"],["Turban","turban"],["Patka","patka"],["Kufi","kufi"],["Kippah","kippah"]],
    glasses:[["None",""],["Round glasses","glasses"],["Bold glasses","thick"],["Square glasses","square"],["Eye patch","patch"]],
    ears:[["None",""],["Hearing aid","hearing"],["Cochlear implant","cochlear"],["Ear defenders","defenders"]],
    move:[["None",""],["Wheelchair","wheelchair"],["Crutches","crutches"],["White cane","cane"]],
    health:[["Glucose sensor","cgm"],["Sunflower lanyard","sunflower"],["Arm prosthetic","prosthetic"]]
  };
  function v2i(v,n){v=+v;return v>=0&&v<n?Math.floor(v):0;}
  function v2id(v,list,d){var ids=list.map(function(x){return typeof x==="string"?x:x[1];});return ids.indexOf(v)>=0?v:d;}
  function vnorm2(L){
    var o={add:[]},H=v2id(L.hair,V2.hair,"short"),cv=v2id(L.cover,V2.cover,"");
    o.skin=V2.skin[v2i(L.s,11)];o.hair=H;o.hc=V2.hc[v2i(L.hc,8)][1];
    o.eyes=v2id(L.eyes,V2.eyes,"round");o.eyec=V2.ec[v2i(L.ec,6)][1];o.brow=v2id(L.brow,V2.brow,"soft");o.nose=v2id(L.nose,V2.nose,"none");o.mouth=v2id(L.mouth,V2.mouth,"smile");
    o.bc=H==="bald"?VINK:vsh(o.hc,-.2);
    var ccol=V2.cc[v2i(L.cc,8)][1];
    if(cv==="kufi"||cv==="kippah"){o.cap=cv;o.capc=ccol;}else if(cv){o.hair=cv;o.hc=ccol;}
    (Array.isArray(L.marks)?L.marks:[]).concat(Array.isArray(L.health)?L.health:[]).concat([L.glasses,L.ears,L.move]).forEach(function(a){if(typeof a==="string"&&a&&o.add.indexOf(a)<0)o.add.push(a);});
    var t=String(L.top||"tee");
    if(t.slice(0,2)==="x:"){var x=vpart("top",t.slice(2));o.fit=x[0];o.top=x[1];}
    else{o.fit=v2id(t,V2.tops.concat(V2.ttops),"tee");o.top=V2.tc[v2i(L.tc,12)][1];}
    o.botk=v2id(L.legs,V2.legs,"trousers");o.bot=V2.lc[v2i(L.lc,6)][1];
    o.shoek=v2id(L.feet,V2.feet,"trainers");o.shoe=V2.fc[v2i(L.fc,5)][1];
    var h=vpart("hat",L.hat);if(h[0]!=="none"&&h[0]!=="hijab"&&VHAT[h[0]]){o.hat=h[0];o.hatc=h[1];}
    var gd=vpart("gadget",L.gadget);if(gd[0]!=="none"){o.gad=gd[0];o.gadc=gd[1];}
    return o;
  }
  // A version 2 look in the old pixel style: the nearest old parts
  function v2old(L){
    var hm={afro:"curly",puffs:"curly",braids:"braids",locs:"braids",cornrows:"buzz",bantu:"curly",twists:"curly",fade:"buzz",curly:"curly",sidepart:"short",long:"long",bob:"long",pony:"pony",bun:"bun",short:"short",bald:"none"};
    var tm={tee:"tee",hoodie:"hoodie",jumper:"jumper",polo:"polo",shirttie:"shirt",blouse:"shirt",cardigan:"jumper",dress:"tee",abaya:"tee",suit:"blazer",blazer:"blazer",smartdress:"blazer"};
    var t=String(L.top||"tee"),g=[];if(L.glasses==="glasses"||L.glasses==="thick")g="round";else if(L.glasses==="square")g="square";else g="none";
    return {skin:Math.round(v2i(L.s,11)*7/10),hair:hm[L.hair]||"short",hairC:v2i(L.hc,8),eyes:{big:"round",sleepy:"calm"}[L.eyes]||"bright",mouth:{grin:"big",braces:"big",open:"oh",flat:"calm"}[L.mouth]||"smile",
      feat:[].concat((L.marks||[]).indexOf("freckles")>=0?["freckles"]:[],(L.marks||[]).indexOf("rosy")>=0?["cheeks"]:[],L.ears==="hearing"||L.ears==="cochlear"?["aid"]:[]),glasses:g,
      top:t.slice(0,2)==="x:"?t.slice(2):tm[t]||"tee",bottom:{jeans:"jeans",joggers:"joggers",shorts:"shorts",skirt:"skirt",longskirt:"skirt"}[L.legs]||"trousers",
      shoes:{school:"school",boots:"boots",hightops:"hightops",wellies:"wellies"}[L.feet]||"trainers",hat:L.cover==="hijab"||L.cover==="longhijab"?"hijab":L.hat||"none",gadget:L.gadget||"none",pet:"none"};
  }
  // Old look fields to the new parts. Unknown values fall back to something sensible.
  function vnorm(L){
    if(L&&L.v===2)return vnorm2(L);
    var o={add:[]},sk=L.skin;
    o.skin=typeof sk==="string"&&/^#[0-9a-f]{6}$/i.test(sk)?sk:VSKIN[((+sk||0)%8+8)%8];
    o.hair={short:"short",spiky:"spiky",curly:"curly",buzz:"fade",long:"long",pony:"pony",bun:"bun",braids:"braids",none:"bald",hijab:"short"}[L.hair]||"short";
    o.hc=VHC[(+L.hairC||0)%8]||VHC[0];
    o.eyes={bright:"round",round:"big",happy:"happy",calm:"sleepy"}[L.eyes]||"round";
    o.mouth={smile:"smile",big:"grin",calm:"flat",oh:"open"}[L.mouth]||"smile";
    o.brow="soft";o.bc=o.hair==="bald"?VINK:vsh(o.hc,-.2);
    (L.feat||[]).forEach(function(f){var m={cheeks:"rosy",freckles:"freckles",aid:"hearing"}[f];if(m)o.add.push(m);});
    var g={round:"glasses",square:"square",gold:"goldglasses"}[L.glasses];if(g)o.add.push(g);
    var h=vpart("hat",L.hat);if(h[0]==="hijab"){o.hair="hijab";o.hc=h[1];}else if(h[0]!=="none"){o.hat=h[0];o.hatc=h[1];}
    var gd=vpart("gadget",L.gadget);if(gd[0]!=="none"){o.gad=gd[0];o.gadc=gd[1];}
    var t=vpart("top",L.top);o.fit=t[0];o.top=t[1];
    var b=vpart("bottom",L.bottom);o.botk=b[0];o.bot=b[1];
    var f=vpart("shoes",L.shoes);o.shoek=f[0];o.shoe=f[1];
    if(L.head&&VSPEC[L.head])o.head=L.head;
    if(Array.isArray(L.add))L.add.forEach(function(a){if(typeof a==="string"&&o.add.indexOf(a)<0)o.add.push(a);});
    return o;
  }
  function vC(x,y,r,f,x2){return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+f+'"'+(x2||"")+'/>';}
  function vE(x,y,rx,ry,f,x2){return '<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+f+'"'+(x2||"")+'/>';}
  function vR(x,y,w,h,rx,f,x2){return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'" fill="'+f+'"'+(x2||"")+'/>';}
  function vP(d,f,x2){return '<path d="'+d+'" fill="'+f+'"'+(x2||"")+'/>';}
  function vS(d,c,w){return '<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"/>';}
  function vHead(c){return vC(50,44,30,vsh(c,-.14))+vC(48.5,42,27.5,c);}
  function vCup(c,top){return vP("M21 18L79 18L73 68Q50 76 27 68Z",vsh(c,-.14))+vP("M21 18L75 18L70 66Q50 72 27 67Z",c)+vS("M77 28Q92 30 88 46Q85 56 74 55",vsh(c,-.14),5)+vE(50,18,29,6.5,vsh(c,.25))+vE(50,18,24,4.5,top);}
  // Creature heads for the lobby crew (backend/api/crew.mjs): back = behind the head, shape = the head,
  // under = before the eyes, over = after the face. my moves the mouth down; eyec, noeyes, nomouth, nocheek as named.
  var VSPEC={
    pig:{c:"#f4a9b8",back:function(c){return vP("M24 22L21 3L39 15Z",vsh(c,-.12))+vP("M76 22L79 3L61 15Z",vsh(c,-.12));},
      over:function(){return vE(50,56,9,6.5,"#ec8fa4")+vE(46.5,56,1.8,2.4,"#b8566e")+vE(53.5,56,1.8,2.4,"#b8566e");},my:7},
    robot:{c:"#b9c4d6",nocheek:1,back:function(c){return vS("M50 16V2",vsh(c,-.3),3.5)+vC(50,0,5,"#f4b740")+vR(13,35,9,18,3,vsh(c,-.3))+vR(78,35,9,18,3,vsh(c,-.3));},
      shape:function(c){return vR(20,14,60,58,16,vsh(c,-.16))+vR(20,14,56,54,15,c);},
      under:function(){return vR(29,38,42,20,8,"#2a2340");},eyec:"#5fdccf",my:3},
    alien:{c:"#8fd16a",back:function(c){return vS("M38 18L28 0",vsh(c,-.2),3)+vS("M62 18L72 0",vsh(c,-.2),3)+vC(28,-1,4.5,"#d66a9e")+vC(72,-1,4.5,"#d66a9e");},eyes:"big"},
    cat:{c:"#f0a24a",back:function(c){return vP("M22 28L23 1L43 15Z",vsh(c,-.1))+vP("M78 28L77 1L57 15Z",vsh(c,-.1))+vP("M26 21L27 8L36 15Z","#f6b3b8")+vP("M74 21L73 8L64 15Z","#f6b3b8");},
      under:function(c){return vS("M45 15L47 22M50 14V23M55 15L53 22",vsh(c,-.25),2.4);},
      over:function(){return vP("M46.5 54L53.5 54L50 58Z","#e0707a")+'<g opacity=".5">'+vS("M26 56L38 57M26 61L38 60M74 56L62 57M74 61L62 60",VINK,1.4)+"</g>";},my:3},
    dog:{c:"#c8925a",under:function(){return vP("M22 21Q11 24 13 48Q17 57 26 51Q28 35 31 24Z","#7a4a2c")+vP("M78 21Q89 24 87 48Q83 57 74 51Q72 35 69 24Z","#7a4a2c")+vE(50,58,13,10,"#f1d6b4");},
      over:function(){return vE(50,53.5,4.5,3.2,VINK);},my:5},
    bear:{c:"#8a5a3a",back:function(c){return vC(24,20,9,c)+vC(76,20,9,c)+vC(24,20,4.5,"#d9a47a")+vC(76,20,4.5,"#d9a47a");},
      under:function(){return vE(50,58,12,9,"#d9a47a");},over:function(){return vE(50,53.5,4,3,VINK);},my:5},
    panda:{c:"#f4f4f0",back:function(){return vC(24,20,9,"#2a2638")+vC(76,20,9,"#2a2638");},
      under:function(){return vE(38.6,48,7,8.5,"#2a2638")+vE(61.4,48,7,8.5,"#2a2638");},eyec:"#f4f4f0",
      over:function(){return vC(39.1,47.5,1.9,VINK)+vC(61.9,47.5,1.9,VINK)+vE(50,55,3.5,2.5,VINK);},my:4},
    frog:{c:"#6cc06a",noeyes:1,nomouth:1,back:function(c){return vC(35,20,11,vsh(c,-.12))+vC(65,20,11,vsh(c,-.12))+vC(34,19,10,c)+vC(64,19,10,c);},
      over:function(){return vC(34,19,6.5,"#fff")+vC(64,19,6.5,"#fff")+vC(35,20,3.6,VINK)+vC(65,20,3.6,VINK)+vS("M33 55Q50 66 67 55",VINK,2.6);}},
    fox:{c:"#e8743a",back:function(c){return vP("M21 28L22 1L44 15Z",c)+vP("M79 28L78 1L56 15Z",c)+vP("M22 1L22 10L28 6Z",VINK)+vP("M78 1L78 10L72 6Z",VINK);},
      under:function(){return vP("M20 46Q30 72 50 74Q70 72 80 46Q66 58 50 53Q34 58 20 46Z","#fff3e6");},over:function(){return vE(50,55,3.6,2.6,VINK);},my:4},
    bunny:{c:"#eeeaf4",back:function(c){return vR(30,-12,12,36,6,vsh(c,-.08))+vR(58,-12,12,36,6,vsh(c,-.08))+vR(33.5,-8,5,25,2.5,"#f6b3c4")+vR(61.5,-8,5,25,2.5,"#f6b3c4");},
      over:function(){return vE(50,54,3,2.2,"#e8879e")+vR(47.5,61,5,4.5,1,"#fff",' stroke="#c9c4d6" stroke-width=".8"');},my:2},
    tiger:{c:"#f39a3a",back:function(c){return vC(25,19,8,c)+vC(75,19,8,c)+vC(25,19,4,"#fff3e6")+vC(75,19,4,"#fff3e6");},
      under:function(){return vE(50,58,13,10,"#fff3e6")+vS("M50 14V22M42 15L44 22M58 15L56 22M20 44L29 46M21 52L29 51M80 44L71 46M79 52L71 51","#3b2a20",2.6);},
      over:function(){return vP("M46 53L54 53L50 57Z","#3b2a20");},my:5},
    monkey:{c:"#8b5e3c",back:function(c){return vC(18,46,9,c)+vC(82,46,9,c)+vC(18,46,5,"#e8c39e")+vC(82,46,5,"#e8c39e");},
      under:function(){return vE(41,46,11,12,"#e8c39e")+vE(59,46,11,12,"#e8c39e")+vE(50,60,16,11,"#e8c39e");},
      over:function(){return vC(47.5,55,1.3,"#5a3a24")+vC(52.5,55,1.3,"#5a3a24");},my:5},
    // Brain rot crew: our own takes, not copies of any meme picture
    cup:{c:"#f3e6d0",nocheek:0,shape:function(c){return vCup(c,"#7a4a2c")+vP("M50 15Q45 11 44 14Q45 18 50 19Q55 18 56 14Q55 11 50 15Z","#f3e6d0");},
      over:function(){return vP("M44 2Q50 -4 56 2Q50 6 44 2Z","#d6456b")+vC(50,2,2.2,"#b8325a");}},
    ninjacup:{c:"#3b3557",nocheek:1,shape:function(c){return vCup(c,"#e8d3b0");},under:function(){return vR(21,38,58,17,3,"#c8453d")+vP("M77 42L92 35L89 47Z","#c8453d");},eyec:"#fff",my:4},
    log:{c:"#a8743f",nocheek:1,shape:function(c){return vR(21,10,58,66,14,vsh(c,-.15))+vR(21,10,54,62,13,c)+vE(48,14,25,6,"#e0b77e")+'<ellipse cx="48" cy="14" rx="15" ry="3.4" fill="none" stroke="#c4925a" stroke-width="1.6"/>'+vS("M28 30V60M68 28V62M60 64V70",vsh(c,-.25),2);}},
    shark:{c:"#7ea6c9",back:function(c){return vP("M41 18L57 -8L63 18Z",vsh(c,-.15));},
      under:function(c){return vP("M21 52Q50 82 79 52Q64 62 50 62Q36 62 21 52Z","#eef3f8")+vS("M24 38l3 6M28 36l3 6M76 38l-3 6M72 36l-3 6",vsh(c,-.3),1.8);},mouth:"grin",my:5},
    croc:{c:"#5f9b4c",back:function(c){return vC(37,22,9,c)+vC(63,22,9,c);},
      under:function(c){return vE(50,61,21,11,vsh(c,.14))+vC(44,55,1.4,vsh(c,-.4))+vC(56,55,1.4,vsh(c,-.4));},mouth:"grin",my:9},
    tree:{c:"#b07a4f",back:function(){var g="#4f9a4a",l="#78c07a";return vC(28,18,15,g)+vC(50,8,17,g)+vC(72,18,15,g)+vC(20,36,11,g)+vC(80,36,11,g)+vC(42,4,5,l)+vC(66,12,4,l)+vC(26,22,3.5,l);},
      over:function(c){return vE(50,57,5.5,8,vsh(c,-.15));},my:10},
    cactus:{c:"#5fa85a",nocheek:1,shape:function(c){return vR(23,8,54,66,22,vsh(c,-.14))+vR(23,8,50,62,21,c)+vS("M30 22l-4-2M70 26l4-2M28 60l-4 1M72 58l4 1M38 14l-1-4M62 14l1-4","#e8f5d8",1.6);},
      over:function(){return vC(44,6,4,"#e8879e")+vC(56,6,4,"#e8879e")+vC(50,1,4,"#e8879e")+vC(50,10,4,"#e8879e")+vC(50,6,2.6,"#f4d23a");}},
    banana:{c:"#f4d23a",nocheek:1,shape:function(c){return vR(22,8,56,68,24,vsh(c,-.14))+vR(22,8,52,64,23,c)+vR(46,-4,8,14,3,"#7a5a2c")+vC(30,58,1.6,"#a8843a")+vC(68,24,1.4,"#a8843a")+vC(66,64,1.8,"#a8843a");}},
    goo:{c:"#4fa8e8",shape:function(c){return vP("M20 46Q18 12 50 12Q82 12 80 46Q82 70 75 74Q70 81 66 72Q60 79 54 72Q48 81 42 72Q36 77 30 72Q19 70 20 46Z",c)+vE(36,26,6,4,"#fff",' opacity=".55"');}}
  };
  // Hats sit on the head (head top y 14, centre 50,44). c = the item's colour.
  var VHAT={
    beanie:function(c){return vP("M19 33Q19 1 50 1Q81 1 81 33Z",c)+vR(17,25,66,11,5.5,vsh(c,-.15))+vS("M27 27v7M37 27v7M47 27v7M57 27v7M67 27v7M77 27v7",vsh(c,-.3),1.4)+vC(50,0,6,vsh(c,.35));},
    headband:function(c){return vS("M21 37Q22 13 50 12Q78 13 79 37",c,6);},
    bucket:function(c){return vE(50,30,35,7.5,vsh(c,-.14))+vP("M26 30L30 7Q50 2 70 7L74 30Z",c)+vR(27,22,46,6,2,vsh(c,-.3));},
    cap:function(c){return vP("M20 34Q20 3 50 3Q80 3 80 34Z",c)+vS("M50 4V33",vsh(c,-.2),1.4)+vC(50,4,2.6,vsh(c,-.2))+vP("M20 33Q50 25 80 33Q86 41 76 42Q50 35 24 42Q14 41 20 33Z",vsh(c,-.25));},
    beret:function(c){return vP("M17 21Q16 6 46 5Q78 5 80 16Q80 27 48 28Q18 30 17 21Z",c)+vS("M22 25Q48 31 74 22",vsh(c,-.25),2.4)+vR(46,2,5,6,2,vsh(c,-.25));},
    grad:function(){var k="#2a2638";return vP("M24 31L26 14Q50 8 74 14L76 31Q50 25 24 31Z",k)+vP("M50 -3L89 9L50 21L11 9Z","#3b3557")+vC(50,9,2.4,"#f4b740")+vS("M50 9L79 13V28","#f4b740",2)+vR(76,27,6,8,2,"#f4b740");},
    wizard:function(c){return vE(50,24,40,8,vsh(c,-.15))+vP("M24 24Q38 2 52 -11Q57 -14 60 -9L76 24Z",c)+vP("M24 20Q50 27 76 20L77 25Q50 31 23 25Z",vsh(c,.3))+vVstar(44,10,4)+vVstar(62,2,3);},
    crown:function(c){return vVcrown("#f4b740","#e0a12a",c);},
    diamond:function(){return vVcrown("#cfd8e6","#a8b4c8","#5fdccf")+vP("M45 -6L50 -12L55 -6L50 2Z","#8cebe0");},
    flame:function(){return vP("M23 31Q18 12 31 1Q31 14 40 14Q35 -3 50 -11Q51 6 59 8Q60 -3 69 0Q66 10 73 15Q82 20 77 31Z","#f08c2e")+vP("M31 31Q27 18 36 10Q37 21 45 20Q43 7 51 1Q53 14 60 15Q64 9 67 12Q66 20 71 31Z","#f4d23a");},
    party:function(c){return vP("M33 23L50 -9L67 23Z",c)+vC(46,12,2.6,vsh(c,.45))+vC(55,4,2.2,vsh(c,.45))+vC(52,17,2.2,"#f4d23a")+vC(50,-9,5,"#f4d23a");},
    cone:function(){return vR(25,22,50,7,2,"#d9681f")+vP("M33 23L45 -10L55 -10L67 23Z","#f08c2e")+vP("M42 -2L58 -2L60 3L40 3Z","#fff")+vP("M37.7 10L62.3 10L64.1 15L35.9 15Z","#fff");},
    chef:function(){var w="#f7f7fa";return vC(33,8,11,w)+vC(50,1,13,w)+vC(67,8,11,w)+vR(27,12,46,17,5,w)+vS("M28 20H72",'#d9dbe6',1.6)+vS("M40 14V27M60 14V27","#d9dbe6",1.4);},
    cowboy:function(c){return vP("M8 25Q14 34 50 32Q86 34 92 25Q96 19 88 21Q70 28 50 27Q30 28 12 21Q4 19 8 25Z",vsh(c,-.15))+vP("M28 26L30 5Q36 -1 44 3Q50 7 56 3Q64 -1 70 5L72 26Z",c)+vP("M29 20L71 20L72 26L28 26Z",vsh(c,-.4));},
    viking:function(){return vP("M22 22Q8 20 5 1Q14 11 24 13Z","#f1ede4")+vP("M78 22Q92 20 95 1Q86 11 76 13Z","#f1ede4")+vP("M20 34Q20 2 50 2Q80 2 80 34Z","#9aa3b5")+vR(18,27,64,8,4,"#7a8296")+vC(28,31,1.6,"#cfd5e0")+vC(50,31,1.6,"#cfd5e0")+vC(72,31,1.6,"#cfd5e0");},
    propeller:function(c){return vP("M20 34Q20 3 50 3Q80 3 80 34Z",c)+vP("M43 34Q42 8 50 3Q58 8 57 34Z","#f4d23a")+vP("M20 33Q50 25 80 33Q86 41 76 42Q50 35 24 42Q14 41 20 33Z",vsh(c,-.25))+vR(48.5,-4,3,8,1,VINK)+vE(40,-5,10,2.8,"#c8453d")+vE(60,-5,10,2.8,"#2f62a8")+vC(50,-5,2.4,VINK);},
    boss:function(){return vE(50,24,34,6,"#4a2a7a")+vR(32,-6,36,31,3,"#6a3d9a")+vR(32,15,36,6,0,"#f4b740");}
  };
  function vVstar(x,y,s){return vP("M"+x+" "+(y-s)+"L"+(x+s*.3)+" "+(y-s*.3)+"L"+(x+s)+" "+y+"L"+(x+s*.3)+" "+(y+s*.3)+"L"+x+" "+(y+s)+"L"+(x-s*.3)+" "+(y+s*.3)+"L"+(x-s)+" "+y+"L"+(x-s*.3)+" "+(y-s*.3)+"Z","#f4d23a");}
  function vVcrown(g,band,gem){return vP("M24 27L24 7L33 16L41 3L50 14L59 3L67 16L76 7L76 27Z",g)+vR(24,21,52,6,1,band)+vC(35,24,2.6,gem)+vC(50,24,2.6,gem)+vC(65,24,2.6,gem)+vC(24,7,2.4,g)+vC(41,3,2.4,g)+vC(59,3,2.4,g)+vC(76,7,2.4,g);}
  // Sleeve style per top: short sleeves show the forearm
  var VSHORT={tee:1,stripy:1,polo:1,football:1,circuit:1,gatetee:1};
  function vkid(o){
    var cx=50,cy=44,r=30,by=72,bh=26,bot=o.bot||"#3b3557",shoe=o.shoe||"#2a2340",s="",hc=o.hc||"#2a1d18",top=o.top||"#6a3fb0",sk=o.skin,a=o.add||[],H=o.hair||"short";
    var SP=o.head?VSPEC[o.head]:null,fit=o.fit||"tee",hat=o.hat,gad=o.gad;
    if(SP)sk=SP.c;   // a creature's hands and legs match its head
    function has(x){return a.indexOf(x)>=0;}
    var chair=has("wheelchair");
    if(fit==="boss")top="#6a3d9a";if(o.botk==="boss")bot="#4a2a7a";
    if(fit==="shirt"){o.tie=top;top="#eef0f6";}
    if(fit==="shirttie") o.tie=top==="#2a2638"||top==="#2b3a5c"?"#c8453d":"#2b3a5c";
    if(fit==="lab"){o.under=top;top="#f4f5fa";}
    if(fit==="space")top="#eef0f6";
    if(fit==="goldcape")o.cape="#f4b740";if(fit==="cape")o.cape=vsh(top,-.2);
    if(chair){
      s+='<circle cx="38" cy="100" r="18" fill="none" stroke="#3b3557" stroke-width="5"/><circle cx="38" cy="100" r="12.5" fill="none" stroke="#9aa0b5" stroke-width="2"/>'+vC(38,100,3,"#3b3557");
      s+=vS("M24 74v28h46","#5a6b8c",5)+vC(76,113,4.5,"#3b3557");
    }
    // legs and shoes (.lgl/.lgr move in the walk)
    var bk=o.botk||"trousers",legc=bk==="skirt"?sk:bot,shk=o.shoek||"trainers",tall=shk==="boots"||shk==="hightops"?5:shk==="wellies"?9:shk==="flats"?-3:0;
    if(chair) s+=vR(36,91,34,11,5,vsh(bot,-.15))+vR(60,93,11,17,5,bot)+vR(57,106,19,8,4,shoe);
    else{
      [["lgl",36,33],["lgr",52,52]].forEach(function(q,i){var x=q[1],lc=i?vsh(legc,-.15):legc,g='<g class="'+q[0]+'">';
        if(bk==="shorts") g+=vR(x,90,12,18,5,i?vsh(sk,-.08):sk)+vR(x,90,12,8,3,i?vsh(bot,-.15):bot);
        else{g+=vR(x,90,12,18,5,lc);
          if(bk==="jeans") g+=vS("M"+(x+(i?3:9))+" 92v12",vsh(bot,.25),1.2);
          if(bk==="cargo") g+=vR(x+(i?6:1),95,5,6,1.5,vsh(bot,-.22));
          if(bk==="joggers") g+=vR(x,101,12,4,2,vsh(bot,-.25));}
        var sx=q[2],sy=104-tall;
        g+=vR(sx,sy,15,10+tall,5,shk==="gold"?"#f4b740":shoe);
        if(shk==="trainers") g+=vR(sx,111,15,3,1.5,shoe==="#eef0f6"?"#b9bccb":"#eef0f6");
        if(shk==="hightops") g+=vR(sx+(i?7:0),107,8,7,3,"#eef0f6")+vR(sx,111,15,3,1.5,"#eef0f6");
        if(shk==="school") g+=vR(sx+3,106,5,2,1,"#fff",' opacity=".35"');
        if(shk==="boots") g+=vR(sx,111,15,3,1.5,vsh(shoe,-.35));
        if(shk==="flats") g+=vR(sx+4,108.5,7,1.8,.9,vsh(shoe,.35));
        s+=g+"</g>";});
    }
    if(has("crutches")) s+=vS("M27 84l-6 33M73 84l6 33","#9aa0b5",3.5)+vS("M23 94h8M69 94h8","#5a6b8c",3);
    if(has("cane")) s+=vS("M74 96l14 19",VINK,5.5)+vS("M74 96l14 19","#fff",3.2)+vS("M84 109.6l4 5.4","#d6456b",3.2);
    var BACKAT=s.length;
    // a cape flows out behind the body
    if(o.cape) s+=vP("M30 "+(by-1)+"L70 "+(by-1)+"L80 "+(by+36)+"Q50 "+(by+42)+" 20 "+(by+36)+"Z",o.cape);
    // arms and hands (.arml/.armr swing in the walk)
    var pros=has("prosthetic"),hand=has("vitiligo")?vsh(sk,.55):sk,sleeve=vsh(top,-.18),shortS=VSHORT[fit];
    var phoneUp=gad==="phone";
    var armL=vR(23,by+4,11,22,5.5,shortS?sk:sleeve)+(shortS?vR(23,by+4,11,10,5,sleeve):"")+vC(28.5,by+26,5,sk);
    if(gad==="stick") armL+=vS("M20 "+(by+42)+"L33 "+(by+8),"#7a5a2c",3.6);
    if(gad==="goo") armL+=vP("M22 "+(by+25)+"Q22 "+(by+17)+" 28.5 "+(by+17)+"Q35 "+(by+17)+" 35 "+(by+25)+"Q35 "+(by+33)+" 30 "+(by+31)+"Q28 "+(by+36)+" 26 "+(by+31)+"Q22 "+(by+32)+" 22 "+(by+25)+"Z","#4fa8e8");
    s+='<g class="arml">'+armL+"</g>";
    s+='<g class="armr"'+(phoneUp?' transform="rotate(-160 71.5 '+(by+5)+')"':"")+'>'+vR(66,by+4,11,22,5.5,pros?"#9aa0b5":shortS?sk:sleeve);
    if(shortS&&!pros) s+=vR(66,by+4,11,10,5,sleeve);
    if(pros) s+=vR(66,by+4,11,8,4,sleeve)+vR(66,by+12,11,3,0,"#5a6b8c");
    s+=(pros?vP("M66.5 "+(by+24)+"h10l-1 6h-8z","#5a6b8c"):vC(71.5,by+26,5,vsh(hand,-.06)));
    if(phoneUp) s+=vR(66,by+22,11,18,3,"#2a2638")+vR(68,by+24,7,13,1.5,"#5fdccf");
    s+="</g>";
    // body and the top's details
    s+=vR(31,by,38,bh,12,vsh(top,-.2))+vR(31,by,33,bh-4,11,top);
    if(has("cgm")) s+=vC(27,by+10,4.2,"#fff",' stroke="#5a6b8c" stroke-width="1.4"')+vC(27,by+10,1.4,"#5a6b8c");
    var dk=vsh(top,-.25),f=fit;
    if(f==="hoodie") s+=vR(39,by+bh-16,17,8,4,vsh(top,-.2))+vS("M44 "+(by+3)+"v8M51 "+(by+3)+"v8","#fff",2);
    if(f==="jumper") s+=vR(31,by+bh-10,33,6,0,vsh(top,-.12))+vS("M40 "+by+"q7.5 7 15 0",vsh(top,-.15),3);
    if(f==="stripy") s+=vR(31,by+8,33,4.5,0,vsh(top,.45))+vR(31,by+17,33,4.5,0,vsh(top,.45));
    if(f==="tee"||f==="stripy") s+=vS("M41 "+by+"q6.5 5 13 0",vsh(top,-.25),2);
    if(f==="polo"||f==="football") s+=vP("M40 "+by+"l7.5 6 7.5-6z",f==="football"?"#fff":vsh(top,.3))+(f==="polo"?vC(47.5,by+10,1.2,dk)+vC(47.5,by+14,1.2,dk):vR(31,by+2,4,bh-8,1,"#fff")+vR(60,by+2,4,bh-8,1,"#fff"));
    if(f==="rugby") s+=vR(31,by+9,33,6,0,vsh(top,.5))+vP("M40 "+by+"l7.5 6 7.5-6z","#fff");
    if(f==="jacket"||f==="puffer") s+=vS("M47.5 "+(by+2)+"V"+(by+bh-4),dk,2)+vP("M40 "+by+"l7.5 5 7.5-5z",dk);
    if(f==="jacket") s+=vR(49,by+7,3,5,1,"#d9dbe6");
    if(f==="puffer") s+=vS("M32 "+(by+9)+"H63M32 "+(by+16)+"H63",dk,1.6);
    if(f==="space") s+=vR(37,by+6,21,11,3,"#5a6b8c")+vC(42,by+11.5,2,"#c8453d")+vC(48,by+11.5,2,"#f4b740")+vC(54,by+11.5,2,"#5fdccf")+vS("M37 "+(by+1)+"q10.5 5 21 0","#9aa0b5",3);
    if(f==="lab") s+=vP("M41 "+by+"L47.5 "+(by+14)+"L54 "+by+"Z",o.under)+vS("M41 "+by+"L47.5 "+(by+16)+"L54 "+by,"#c9cdd8",1.6)+vR(35,by+15,8,6,1.5,"#dfe2ea");
    if(f==="circuit") s+=vS("M35 "+(by+8)+"h8v8h10M60 "+(by+6)+"v6h-7",'#f4b740',1.6)+vC(53,by+16,1.8,"#f4b740")+vC(53,by+12,1.8,"#f4b740")+vC(35,by+8,1.8,"#f4b740");
    if(f==="gatetee") s+=vP("M40 "+(by+7)+"h6q7 0 7 6q0 6-7 6h-6z","none",' stroke="#fff" stroke-width="1.8"')+vS("M36 "+(by+10)+"h4M36 "+(by+16)+"h4M53 "+(by+13)+"h5","#fff",1.8);
    if(f==="cape"||f==="goldcape") s+=vVstar(47.5,by+12,5.5)+vC(36,by+3,2.4,"#f4b740")+vC(59,by+3,2.4,"#f4b740");
    if(f==="blazer"||f==="boss"||f==="suit"){var suit=f!=="blazer";s+=vP("M40 "+by+"l7.5 "+(suit?15:18)+" 7.5-"+(suit?15:18)+"z","#f4f5fa")+vS("M40 "+by+"l7.5 "+(suit?15:18)+"M55 "+by+"l-7.5 "+(suit?15:18),dk,2.2);
      if(suit) s+=vP("M46.3 "+(by+2)+"h2.4l1.2 9-2.4 3.2-2.4-3.2z",f==="boss"?"#f4b740":"#c8453d");
      else s+=vR(34,by+15,7,2.4,1,dk);
      s+=vC(47.5,by+19,1.3,dk);}
    if(f==="shirttie") s+=vP("M41 "+by+"l6.5 5-2.5 3.5zM54 "+by+"l-6.5 5 2.5 3.5z",vsh(top,-.12))+vP("M46.3 "+(by+4)+"h2.4l1.3 12-2.5 3.3-2.5-3.3z",o.tie);
    if(f==="shirt") s+=vP("M41 "+by+"l6.5 5-2.5 3.5zM54 "+by+"l-6.5 5 2.5 3.5z","#d9dbe6")+vP("M46.3 "+(by+4)+"h2.4l1.3 12-2.5 3.3-2.5-3.3z",o.tie||"#2b3a5c");
    if(bk==="skirt") s+=vP("M33 "+(by+bh-6)+"H66L71 "+(by+bh+6)+"H28Z",bot)+vS("M33 "+(by+bh-6)+"H66",vsh(bot,-.2),2);
    if(bk==="longskirt") s+=vP("M33 "+(by+bh-6)+"H66L71 107H28Z",bot)+vS("M33 "+(by+bh-6)+"H66",vsh(bot,-.2),2);
    var collar=top==="#eef0f6"?"#d9dbe6":"#f4f5fa";
    if(f==="blouse"||f==="smartdress") s+=vP("M47.5 "+by+"L40 "+by+"Q39 "+(by+6)+" 46 "+(by+5)+"Z",collar)+vP("M47.5 "+by+"L55 "+by+"Q56 "+(by+6)+" 49 "+(by+5)+"Z",collar)+(f==="blouse"?vC(47.5,by+10,1.2,dk)+vC(47.5,by+15,1.2,dk):"");
    if(f==="cardigan") s+=vP("M40 "+by+"L47.5 "+(by+13)+"L55 "+by+"Z","#eef0f6")+vS("M47.5 "+(by+13)+"V"+(by+bh-4),dk,2)+vC(50.5,by+15,1.2,dk)+vC(50.5,by+19,1.2,dk);
    if(f==="dress"||f==="smartdress") s+=(f==="dress"?vS("M41 "+by+"q6.5 6 13 0",dk,2):"")+vP("M32 "+(by+bh-5)+"H66L71 "+(by+bh+7)+"H27Z",top)+vS("M32 "+(by+bh-5)+"H66",dk,2.4);
    if(f==="abaya") s+=vS("M41 "+by+"q6.5 6 13 0",dk,2)+vP("M31 "+(by+bh-6)+"H66L72 108H27Z",top)+vS("M31 "+(by+bh-6)+"H66",dk,1.6);
    if(H==="longhijab") s+=vP("M30 "+(by-1)+"Q24 "+(by+3)+" 25 "+(by+9)+"Q37 "+(by+13)+" 50 "+(by+12)+"Q63 "+(by+13)+" 75 "+(by+9)+"Q76 "+(by+3)+" 70 "+(by-1)+"Z",vsh(hc,-.1));
    if(has("sunflower")){s+=vS("M41 "+by+"l6.5 13 6.5-13","#2f7d4a",2.6);[[42.5,by+3],[45,by+8],[52.5,by+3],[50,by+8]].forEach(function(p){s+=vC(p[0],p[1],1.3,"#f4d23a");});s+=vR(43.5,by+12,8,10,2,"#2f7d4a")+vC(47.5,by+17,2.4,"#f4d23a")+vC(47.5,by+17,1,"#6b4a2b");}
    var hatOn=!!hat&&!SP;
    if(SP){
      // a creature: no hair, its own head
      var cc=SP.c;
      if(SP.back) s+=SP.back(cc);
      s+=SP.shape?SP.shape(cc):vHead(cc);
      if(SP.under) s+=SP.under(cc);
    } else {
      // hair and coverings behind the head
      var B={
        long:vR(cx-r-3,cy-6,2*r+6,r+16,12,hc),
        bob:vR(cx-r-3,cy-8,2*r+6,r+2,12,hc),
        afro:vC(cx,cy-r*.3,r*1.28,hc),
        braids:vR(cx-r-2,cy-6,2*r+4,r+24,8,hc)+[0,1,2,3,4,5,6,7].map(function(i){return '<path d="M'+(cx-r+2+i*8.3).toFixed(1)+" "+(cy+2)+"v"+(r+12)+'" stroke="'+vsh(hc,.18)+'" stroke-width="1.6" stroke-dasharray="3 3"/>';}).join(""),
        pony:vP("M"+(cx+r-6)+" "+(cy-r+8)+"q18 6 10 34q-4 8-8 0q4-18-8-26z",hc),
        bun:hatOn?"":vC(cx,cy-r-3,r*.38,hc),
        curly:[-1,-.55,0,.55,1].map(function(t){return vC((cx+t*r*.92).toFixed(1),(cy-r*.62-(1-Math.abs(t))*r*.28).toFixed(1),(r*.36).toFixed(1),hc);}).join("")+vC((cx-r*1.02).toFixed(1),(cy-r*.1).toFixed(1),(r*.28).toFixed(1),hc)+vC((cx+r*1.02).toFixed(1),(cy-r*.1).toFixed(1),(r*.28).toFixed(1),hc),
        hijab:vE(cx,cy+r*.9,r*.86,r*.48,vsh(hc,-.15))+vC(cx,cy,r+1,hc),
        locs:[0,1,2,3,4,5,6].map(function(i){return vR((cx-r-2+i*9.3).toFixed(1),cy-8,7.5,r+(i%2?14:20),3.75,i%2?vsh(hc,.12):hc);}).join(""),
        puffs:vC((cx-r*.82).toFixed(1),(cy-r*.82).toFixed(1),(r*.46).toFixed(1),hc)+vC((cx+r*.82).toFixed(1),(cy-r*.82).toFixed(1),(r*.46).toFixed(1),hc),
        longhijab:vC(cx,cy,r+1.5,hc),
        headwrap:vP("M"+(cx-r-1)+" "+(cy-2)+"Q"+(cx-r-3)+" "+(cy-r-7)+" "+cx+" "+(cy-r-6)+"Q"+(cx+r+3)+" "+(cy-r-7)+" "+(cx+r+1)+" "+(cy-2)+"Z",hc)
      };
      if(H==="hijab"||H==="longhijab") s+=B[H];
      else if(B[H]) s=s.slice(0,BACKAT)+B[H]+s.slice(BACKAT);
      var hij=H==="hijab"||H==="longhijab";
      var fr0=hij?r*.74:r,fy0=hij?cy+3:cy;
      s+=vC(cx,fy0,fr0,vsh(sk,-.14))+vC(cx-1.5,fy0-2,fr0-2.5,sk);
      if(has("vitiligo")) s+=vP("M"+(cx+6)+" "+(fy0+4)+"q8-10 18-4q4 10-4 16q-10 4-14-4z",vsh(sk,.55))+vP("M"+(cx-20)+" "+(fy0-14)+"q6-4 10 0q2 6-4 7q-6 0-6-7z",vsh(sk,.55));
      if(has("defenders")) s+='<path d="M'+(cx-r-1)+" "+cy+"a"+(r+1)+" "+(r+1)+" 0 0 1 "+(2*r+2)+' 0" fill="none" stroke="#3b3557" stroke-width="4.5"/>';
      var hy=cy-5;
      if(!hij&&H!=="bald"&&H!=="fade"&&H!=="cornrows"&&H!=="headwrap"&&H!=="turban"&&H!=="patka"){
        s+=vP("M"+(cx-r)+" "+hy+"a"+r+" "+r+" 0 0 1 "+2*r+" 0q-"+r*.5+" -"+r*.5+" -"+r+" -"+r*.3+"t-"+r+" "+r*.3+"z",hc);
        if(H==="spiky"&&!hatOn) s+=vP("M22 26L24 6L32 17L37 0L44 14L50 -2L56 14L63 0L68 17L76 6L78 26Z",hc);
        if(H==="sidepart") s+=vP("M"+(cx-r+2)+" "+(hy-2)+"Q"+(cx-6)+" "+(cy-r-6)+" "+(cx+r)+" "+(hy+2)+"Q"+(cx+4)+" "+(cy-r*.62)+" "+(cx-r+2)+" "+(hy-2)+"Z",vsh(hc,.12));
        if(H==="bantu"&&!hatOn) [-.72,-.36,0,.36,.72].forEach(function(t){var y=cy-r*.86-(1-Math.abs(t))*r*.18;s+=vC((cx+t*r).toFixed(1),y.toFixed(1),5.2,hc)+vC((cx+t*r-1).toFixed(1),(y-1.5).toFixed(1),1.8,vsh(hc,.25));});
        if(H==="twists"&&!hatOn) [-.8,-.48,-.16,.16,.48,.8].forEach(function(t,i){s+=vR((cx+t*r-3.2).toFixed(1),(cy-r*.9-(1-Math.abs(t))*r*.16).toFixed(1),6.4,(r*.62).toFixed(1),3.2,i%2?hc:vsh(hc,.14));});
      } else if(H==="cornrows") s+=vP("M"+(cx-r)+" "+hy+"a"+r+" "+r+" 0 0 1 "+2*r+" 0q-"+r+" -"+r*.24+" -"+2*r+" 0z",hc)+[-.6,-.2,.2,.6].map(function(t){return vS("M"+(cx+t*r).toFixed(1)+" "+(hy-r*.22).toFixed(1)+"Q"+(cx+t*r*1.1).toFixed(1)+" "+(cy-r*.85).toFixed(1)+" "+(cx+t*r*.6).toFixed(1)+" "+(cy-r+1),vsh(hc,.25),1.8).replace("/>",' stroke-dasharray="2.5 2"/>');}).join("");
      else if(H==="fade") s+=vP("M"+(cx-r*.82)+" "+(cy-r*.42)+"Q"+(cx-r*.8)+" "+(cy-r-2)+" "+cx+" "+(cy-r-2)+"Q"+(cx+r*.8)+" "+(cy-r-2)+" "+(cx+r*.82)+" "+(cy-r*.42)+"q-"+r*.82+" -"+r*.22+" -"+r*1.64+" 0z",hc);
      if(has("hearing")) s+=vS("M"+(cx-r+1)+" "+(cy-6)+"q-6 2-5 10q1 5 5 5","#c8553d",4);
      if(has("cochlear")) s+=vS("M"+(cx-r+1)+" "+(cy-2)+"q-5 2-4 8q1 4 4 4","#5a6b8c",3.5)+vC(cx-r+8,cy-14,5.5,"#2f62a8",' stroke="#fff" stroke-width="1.5"');
      // head coverings in front of the hair
      if(H==="longhijab") s+=vS("M"+(cx-fr0-1)+" "+(fy0+6)+"Q"+(cx-fr0)+" "+(fy0+fr0+8)+" "+cx+" "+(fy0+fr0+8)+"Q"+(cx+fr0)+" "+(fy0+fr0+8)+" "+(cx+fr0+1)+" "+(fy0+6),vsh(hc,.25),3);
      if(H==="turban") s+=vP("M"+(cx-r-1)+" "+(cy-3)+"Q"+(cx-r-2)+" "+(cy-r-8)+" "+cx+" "+(cy-r-7)+"Q"+(cx+r+2)+" "+(cy-r-8)+" "+(cx+r+1)+" "+(cy-3)+"L"+cx+" "+(cy-12)+"Z",hc)+vS("M"+(cx-r+3)+" "+(cy-12)+"Q"+(cx-6)+" "+(cy-r-6)+" "+(cx+r-2)+" "+(cy-r*.62)+"M"+(cx-r+6)+" "+(cy-20)+"Q"+(cx+2)+" "+(cy-r-10)+" "+(cx+r-6)+" "+(cy-r*.82),vsh(hc,-.2),2);
      if(H==="patka") s+=vP("M"+(cx-r)+" "+hy+"a"+r+" "+r+" 0 0 1 "+2*r+" 0q-"+r+" -"+r*.3+" -"+2*r+" 0z",hc)+vC(cx,cy-r-1,(r*.27).toFixed(1),hc)+vS("M"+(cx-r+4)+" "+(hy-4)+"q"+(r-4)+" -8 "+(2*r-8)+" 0",vsh(hc,-.2),1.6);
      if(H==="headwrap") s+=vP("M"+(cx-r-1)+" "+(cy-4)+"a"+(r+1)+" "+(r+1)+" 0 0 1 "+(2*r+2)+" 0q-"+(r+1)+" -"+(r*.28)+" -"+(2*r+2)+" 0z",hc)+vP("M"+cx+" "+(cy-r-3)+"q-7-6-10-2q3 5 10 2q7-6 10-2q-3 5-10 2z",vsh(hc,.12))+[-.5,0,.5].map(function(t){return vC(cx+t*r,(cy-r*.62+Math.abs(t)*6).toFixed(1),2.2,"#f4d23a");}).join("");
      if(o.cap==="kufi") s+=vP("M"+(cx-r*.78)+" "+(cy-r*.55)+"h"+(r*1.56)+"v-"+(r*.42)+"q-"+(r*.78)+" -8 -"+(r*1.56)+" 0z",o.capc||"#fff")+vS("M"+(cx-r*.78)+" "+(cy-r*.72)+"h"+(r*1.56),o.capc==="#0f8a7e"?"#f4d23a":"#0f8a7e",2.4).replace("/>",' stroke-dasharray="3 2"/>');
      if(o.cap==="kippah") s+=vP("M"+(cx-12)+" "+(cy-r+3)+"q12-9 24 0z",o.capc||"#2f62a8");
    }
    // the hat sits over the hair
    if(hatOn&&VHAT[hat]) s+=VHAT[hat](o.hatc||VCL.teal);
    if(gad==="phones"&&!SP) s+=vS("M17 42Q17 8 50 8Q83 8 83 42",o.gadc,5);
    // face
    var fr=SP?r:(hij?r*.74:r),fy=SP?cy:(hij?cy+3:cy);
    var ey=fy+3,ex=fr*.38,EYS=(SP&&SP.eyes)||o.eyes||"round",EC=(SP&&SP.eyec)||o.eyec||VINK,lx=cx-ex,rx2=cx+ex;
    if(!(SP&&SP.noeyes)) [lx,rx2].forEach(function(x,side){
      if(EYS==="mono") s+=vP("M"+(x-4)+" "+ey+"q4-3.5 8 0q-4 3-8 0z",EC,' stroke="'+EC+'" stroke-width="1.8" stroke-linejoin="round"');
      else if(EYS==="almond") s+=vP("M"+(x-4.8)+" "+(ey+.5)+"q4.8-6 9.6 0q-4.8 4.6-9.6 0z",EC)+vC(x+1.3,ey-1.2,1.1,"#fff");
      else if(EYS==="hooded") s+=vE(x,ey+.6,3.4,3.9,EC)+vC(x+1.2,ey-.2,1.1,"#fff")+vS("M"+(x-4.6)+" "+(ey-1.6)+"q4.6-3.6 9.2 0",VINK,2);
      else if(EYS==="lashes"){var d=side?1:-1;s+=vE(x,ey,3.4,4.4,EC)+vC(x+1.2,ey-1.6,1.2,"#fff")+vS("M"+(x+d*2.6)+" "+(ey-3.4)+"l"+(d*2.4)+" -2M"+(x+d*3.4)+" "+(ey-1.2)+"l"+(d*2.8)+" -.8",VINK,1.5);}
      else if(EYS==="big") s+=vE(x,ey,4.3,5.3,EC)+vC(x+1.5,ey-1.9,1.7,"#fff")+vC(x-1.3,ey+2,.8,"#fff");
      else if(EYS==="sleepy") s+=vP("M"+(x-4.2)+" "+ey+"q4.2 4.5 8.4 0z",EC)+vS("M"+(x-4.8)+" "+(ey-.3)+"h9.6",VINK,2);
      else if(EYS==="happy") s+=vS("M"+(x-4.2)+" "+(ey+1.5)+"q4.2-6 8.4 0",EC===VINK?VINK:EC,2.6);
      else s+=vE(x,ey,3.4,4.4,EC)+vC(x+1.2,ey-1.6,1.2,"#fff");
    });
    if(!SP){var bc=o.bc||VINK,byy=ey-(EYS==="big"?9:8),BR=o.brow||"soft";[lx,rx2].forEach(function(x,side){
      if(BR==="thin") s+=vS("M"+(x-4)+" "+(byy+.6)+"q4-2.6 8 0",bc,1.4);
      else if(BR==="thick") s+=vS("M"+(x-4.5)+" "+(byy+.8)+"q4.5-3 9 0",bc,3.4);
      else if(BR==="straight") s+=vS("M"+(x-4.2)+" "+byy+"h8.4",bc,2.6);
      else if(BR==="arched") s+=vS("M"+(x-4.2)+" "+(byy+1.2)+"q"+(side?3.4:5)+"-4.6 8.4 0",bc,2.2);
      else s+=vS("M"+(x-4)+" "+(byy+.6)+"q4-2.4 8 0",bc,2.2);});}
    if(!(SP&&SP.nocheek)&&!(SP&&SP.noeyes)) s+=vC(cx-ex-5,ey+8,3.6,"#f08a80",' opacity="'+(has("rosy")?".75":".4")+'"')+vC(cx+ex+5,ey+8,3.6,"#f08a80",' opacity="'+(has("rosy")?".75":".4")+'"');
    if(has("freckles")) [[-1.1,5],[-.75,6.5],[-.45,4.8],[.45,4.8],[.75,6.5],[1.1,5]].forEach(function(p){s+=vC((cx+p[0]*ex).toFixed(1),ey+p[1],.9,vsh(sk,-.35));});
    if(has("spot")) s+=vC(cx+ex+3.5,ey+12,1,vsh(sk,-.45));
    var NS=SP?"none":o.nose||"none",ny=ey+5,nc=vsh(sk,-.3);
    if(NS==="dot") s+=vE(cx,ny+.5,1.8,1.3,nc);
    if(NS==="curve") s+=vS("M"+(cx-1)+" "+(ny-2)+"q2.6 2.4 0 3.6",nc,1.6);
    if(NS==="wide") s+=vS("M"+(cx-3.2)+" "+(ny+.4)+"q3.2 2.4 6.4 0",nc,1.8);
    var MO=(SP&&SP.mouth)||o.mouth||"smile",my=ey+(NS==="none"?9:10)+((SP&&SP.my)||0);
    if(!(SP&&SP.nomouth)){
      if(MO==="smile") s+=vS("M"+(cx-5)+" "+my+"q5 5 10 0",VINK,2.4);
      if(MO==="small") s+=vS("M"+(cx-3)+" "+my+"q3 3 6 0",VINK,2.2);
      if(MO==="grin"||MO==="braces") s+=vP("M"+(cx-6)+" "+(my-1)+"h12q-.5 7-6 7t-6-7z",VINK)+vR(cx-5,my-1,10,2.4,0,"#fff");
      if(MO==="braces") s+=vS("M"+(cx-5)+" "+(my+.2)+"h10","#8a93a8",1.1)+vR(cx-3.6,my-.6,1.6,1.6,0,"#8a93a8")+vR(cx+2,my-.6,1.6,1.6,0,"#8a93a8");
      if(MO==="open") s+=vE(cx,my+1.6,3.4,3,VINK)+vE(cx,my+3,2,1.2,"#e0707a");
      if(MO==="flat") s+=vS("M"+(cx-4)+" "+(my+1)+"q4 1.6 8 0",VINK,2.4);
    }
    if(gad==="tache") s+=vP("M50 "+(my-3)+"Q44 "+(my-7)+" 39 "+(my-2)+"Q45 "+(my-1)+" 50 "+(my-2)+"Q55 "+(my-1)+" 61 "+(my-2)+"Q56 "+(my-7)+" 50 "+(my-3)+"Z",H==="bald"||SP?"#3a2a20":vsh(hc,-.1));
    if(SP&&SP.over) s+=SP.over(SP.c);
    // glasses and face gadgets
    function frames(col,w){return '<g fill="none" stroke="'+col+'" stroke-width="'+w+'" stroke-linecap="round">'+'<path d="M'+(cx-ex-7.5)+" "+(ey-1)+"L"+(cx-fr+1.5)+" "+(ey-3)+"M"+(cx+ex+7.5)+" "+(ey-1)+"L"+(cx+fr-1.5)+" "+(ey-3)+'"/>'+vC(cx-ex,ey,7.5,"none")+vC(cx+ex,ey,7.5,"none")+'<path d="M'+(cx-ex+7.5)+" "+ey+"h"+(2*ex-15)+'"/></g>';}
    if(has("glasses")) s+=frames(VINK,2.6);
    if(has("goldglasses")) s+=frames("#e0a12a",2.8);
    if(has("square")) s+='<g fill="none" stroke="'+VINK+'" stroke-width="2.6" stroke-linecap="round">'+'<path d="M'+(cx-ex-8)+" "+(ey-2)+"L"+(cx-fr+1.5)+" "+(ey-4)+"M"+(cx+ex+8)+" "+(ey-2)+"L"+(cx+fr-1.5)+" "+(ey-4)+'"/>'+vR(cx-ex-8,ey-6,16,12,3,"none")+vR(cx+ex-8,ey-6,16,12,3,"none")+'<path d="M'+(cx-ex+8)+" "+ey+"h"+(2*ex-16)+'"/></g>';
    if(has("patch")) s+=vR(cx+ex-6.5,ey-6,13,12,5,"#fdf3d4",' stroke="#e0b04a" stroke-width="1.2"')+vP("M"+(cx+ex)+" "+(ey-3)+"l1.2 2.4 2.6.3-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.3z","#f4b740");
    if(has("thick")) s+='<g fill="none" stroke="#d6456b" stroke-width="4" stroke-linecap="round">'+'<path d="M'+(cx-ex-8)+" "+(ey-2)+"L"+(cx-fr+1.5)+" "+(ey-4)+"M"+(cx+ex+8)+" "+(ey-2)+"L"+(cx+fr-1.5)+" "+(ey-4)+'"/>'+vR(cx-ex-8,ey-7,16,14,5,"none")+vR(cx+ex-8,ey-7,16,14,5,"none")+'<path d="M'+(cx-ex+8)+" "+ey+"h"+(2*ex-16)+'"/></g>';
    if(has("defenders")&&!SP) s+=vR(cx-r-6,cy-6,11,18,5.5,"#6a3fb0")+vR(cx+r-5,cy-6,11,18,5.5,"#6a3fb0");
    if(gad==="shades"||gad==="goldshades"){var fc=gad==="shades"?"#1d1b26":"#e0a12a";s+=vS("M"+(cx-fr+2)+" "+(ey-4)+"H"+(cx+fr-2),fc,2.6)+vR(cx-ex-8,ey-5,16,10,4,gad==="shades"?"#1d1b26":"#3b3557",' stroke="'+fc+'" stroke-width="1.6"')+vR(cx+ex-8,ey-5,16,10,4,gad==="shades"?"#1d1b26":"#3b3557",' stroke="'+fc+'" stroke-width="1.6"')+vS("M"+(cx-ex-4)+" "+(ey-2)+"l3-1.5M"+(cx+ex-4)+" "+(ey-2)+"l3-1.5","#fff",1.4);}
    if(gad==="visor"&&!SP) s+=vR(cx-r+3,ey-6.5,2*r-6,13,6.5,o.gadc)+vR(cx-r+8,ey-2,2*r-16,4,2,vsh(o.gadc,.55));
    if(gad==="monocle") s+=vC(cx+ex,ey,7,"none",' stroke="#e0a12a" stroke-width="2"')+vS("M"+(cx+ex+5)+" "+(ey+5)+"Q"+(cx+ex+8)+" "+(ey+16)+" "+(cx+ex+2)+" "+(ey+24),"#e0a12a",1.2);
    if(gad==="phones"&&!SP) s+=vR(12,34,12,20,6,o.gadc)+vR(76,34,12,20,6,o.gadc);
    if(gad==="pencil"&&!SP) s+='<g transform="rotate(-35 80 36)">'+vR(66,33.5,24,5,1,"#f4b740")+vR(88,33.5,4,5,0,"#e0707a")+vP("M66 33.5l-5 2.5 5 2.5z","#f1d3a8")+"</g>";
    if(gad==="halo") s+=vS("M50 2Q42 -8 36 -2Q32 2 36 6Q42 12 50 2Q58 -8 64 -2Q68 2 64 6Q58 12 50 2","#f4b740",3);
    // neckwear sits just under the chin
    if(gad==="scarf") s+=vR(30,by-1,40,9,4.5,o.gadc)+vR(55,by+3,8,20,3,vsh(o.gadc,-.12))+vS("M56 "+(by+23)+"v3M59 "+(by+23)+"v3M62 "+(by+23)+"v3",vsh(o.gadc,-.12),1.4);
    if(gad==="bowtie") s+=vP("M50 "+(by+5)+"L42 "+(by+1)+"L42 "+(by+9)+"ZM50 "+(by+5)+"L58 "+(by+1)+"L58 "+(by+9)+"Z",o.gadc)+vC(50,by+5,2.4,vsh(o.gadc,-.2));
    return s;
  }
  /* geometric: turn circles, ellipses and arcs into octagon cuts */
  function voct(cx,cy,rx,ry){var p=[];for(var i=0;i<8;i++){var t=(22.5+45*i)*Math.PI/180,k=1/Math.cos(Math.PI/8);p.push((cx+rx*k*Math.cos(t)).toFixed(2)+","+(cy+ry*k*Math.sin(t)).toFixed(2));}return p.join(" ");}
  function vgeo(s){
    s=s.replace(/<circle cx="([-\d.]+)" cy="([-\d.]+)" r="([\d.]+)"([^>]*)\/>/g,function(m,x,y,r,rest){r=+r;if(r<4.5)return m;return '<polygon points="'+voct(+x,+y,r,r)+'"'+rest+'/>';});
    s=s.replace(/<ellipse cx="([-\d.]+)" cy="([-\d.]+)" rx="([\d.]+)" ry="([\d.]+)"([^>]*)\/>/g,function(m,x,y,rx,ry,rest){if(/rotate/.test(rest))return m;if(+rx<4.5&&+ry<4.5){return '<rect x="'+(x-rx)+'" y="'+(y-ry)+'" width="'+2*rx+'" height="'+2*ry+'" rx="1.2"'+rest+'/>';}return '<polygon points="'+voct(+x,+y,+rx,+ry)+'"'+rest+'/>';});
    s=s.replace(/ rx="([\d.]+)"/g,function(m,v){return ' rx="'+Math.min(+v,2.4)+'"';});
    s=s.replace(/a([\d.]+) ([\d.]+) 0 0 1 ([\d.]+) 0/g,function(m,r){r=+r;var k=r/Math.cos(Math.PI/8),pts=[157.5,112.5,67.5,22.5].map(function(d){var t=d*Math.PI/180;return [r+k*Math.cos(t),-k*Math.sin(t)];}),prev=[0,0],out="";
      pts.concat([[2*r,0]]).forEach(function(p){out+="l"+(p[0]-prev[0]).toFixed(2)+" "+(p[1]-prev[1]).toFixed(2);prev=p;});return out;});
    s=s.replace(/ d="([^"]+)"/g,function(m,d){return ' d="'+vstraight(d)+'"';});
    s=s.replace(/<circle cx="([-\d.]+)" cy="([-\d.]+)" r="([\d.]+)"([^>]*)\/>/g,function(m,x,y,r,rest){r=+r;if(r<2)return m;return '<polygon points="'+voct(+x,+y,r,r)+'"'+rest+'/>';});
    return s;
  }
  /* every curve becomes straight cuts: a Q/T curve becomes two lines through the curve's middle */
  function vstraight(d){
    var tk=d.match(/[MmLlHhVvQqTtAaZz]|-?\d*\.?\d+(?:e-?\d+)?/g);if(!tk)return d;
    var out=[],i=0,cmd="",x=0,y=0,sx=0,sy=0,lcx=null,lcy=null,N={M:2,L:2,H:1,V:1,Q:4,T:2,A:7,Z:0};
    function f(v){return (+v).toFixed(2);}
    while(i<tk.length){
      if(/[A-Za-z]/.test(tk[i])){cmd=tk[i++];if(cmd==="Z"||cmd==="z"){out.push("Z");x=sx;y=sy;lcx=null;continue;}}
      var C=cmd.toUpperCase(),rel=cmd!==C,n=N[C];if(n==null)return d;var a=tk.slice(i,i+n).map(Number);i+=n;if(a.length<n)break;
      if(C==="M"){x=rel?x+a[0]:a[0];y=rel?y+a[1]:a[1];sx=x;sy=y;out.push("M"+f(x)+" "+f(y));cmd=rel?"l":"L";lcx=null;}
      else if(C==="L"){x=rel?x+a[0]:a[0];y=rel?y+a[1]:a[1];out.push("L"+f(x)+" "+f(y));lcx=null;}
      else if(C==="H"){x=rel?x+a[0]:a[0];out.push("L"+f(x)+" "+f(y));lcx=null;}
      else if(C==="V"){y=rel?y+a[0]:a[0];out.push("L"+f(x)+" "+f(y));lcx=null;}
      else if(C==="Q"||C==="T"){var qx,qy,ex,ey;
        if(C==="Q"){qx=rel?x+a[0]:a[0];qy=rel?y+a[1]:a[1];ex=rel?x+a[2]:a[2];ey=rel?y+a[3]:a[3];}
        else{qx=lcx==null?x:2*x-lcx;qy=lcy==null?y:2*y-lcy;ex=rel?x+a[0]:a[0];ey=rel?y+a[1]:a[1];}
        var mx=.25*x+.5*qx+.25*ex,my=.25*y+.5*qy+.25*ey;out.push("L"+f(mx)+" "+f(my)+"L"+f(ex)+" "+f(ey));lcx=qx;lcy=qy;x=ex;y=ey;}
      else if(C==="A"){var ax=rel?x+a[5]:a[5],ay=rel?y+a[6]:a[6];out.push("A"+a.slice(0,5).join(" ")+" "+f(ax)+" "+f(ay));x=ax;y=ay;lcx=null;}
    }
    return out.join("");
  }
  // Old pixel views (callers pass CROP values) and the matching views in the new 100 x 136 drawing
  var VVIEW={"4 0 24 23":"2 -14 96 96","3 -1 26 38":"5 -15 90 131","0 0 42 37":"0 -16 100 136","5 19 22 17":"16 62 68 56","8 28 16 8":"26 86 48 30",
    "8 10 16 7":"24 30 52 30","10 14 12 7":"30 44 40 26","29 22 13 14":"0 -16 100 136"};
  /* Guest robots (stage 2, 2026-12-12): three models told apart by head shape, all on the same legs, no mouths.
     look = {bot: "bit" | "round" | "tri", c: body colour}. Same box, classes and views as the people. */
  function vbot(o){
    var c=/^#[0-9a-f]{6}$/i.test(o.c||"")?o.c:"#6a3fb0",d=vsh(c,-.22),l=vsh(c,.35),a="#5fdccf",scr="#2a2340",s="",m=o.bot,hy=10;
    // legs and feet (.lgl/.lgr like the people, so the same walk works)
    s+='<g class="lgl">'+vR(37,92,10,14,4,d)+vR(33,104,15,10,5,scr)+'</g><g class="lgr">'+vR(53,92,10,14,4,vsh(d,-.12))+vR(52,104,15,10,5,scr)+"</g>";
    // arms with claw hands
    s+='<g class="arml">'+vR(21,64,9,22,4.5,d)+vP("M19 85h13v5l-3 3h-7l-3-3z",scr)+'</g><g class="armr">'+vR(70,64,9,22,4.5,d)+vP("M68 85h13v5l-3 3h-7l-3-3z",scr)+"</g>";
    // body with a little panel
    s+=vR(29,60,42,35,11,d)+vR(29,60,37,31,10,c)+vR(39,68,18,13,3,vsh(c,-.42))+vC(44,74.5,2.4,a)+vC(52,74.5,2.4,"#f4b740");
    // antenna (behind the head)
    if(m==="round") s+=vS("M38 "+(hy+4)+"l-6-13M62 "+(hy+4)+"l6-13",d,3.5)+vC(31,hy-10,4.2,a)+vC(69,hy-10,4.2,a);
    else if(m==="tri") s+=vS("M50 "+(hy-1)+"v-9",d,3.5)+vR(36,hy-14,28,5,2.5,scr)+vC(50,hy-11.5,2.6,a);
    else s+=vS("M50 "+(hy+2)+"v-11",d,3.5)+vC(50,hy-11,5,a);
    // head, then a face screen: eyes only (no mouths on the robots)
    var fy;
    if(m==="round"){s+=vC(50,hy+25,28,d)+vC(48.5,hy+23,25.5,c);fy=hy+24;
      s+=vR(30,fy-10,38,20,10,scr)+vR(35.5,fy-2.5,9,5,2.5,a)+vR(53.5,fy-2.5,9,5,2.5,a);}
    else if(m==="tri"){s+=vP("M22 "+(hy-2)+"H78Q90 "+(hy-2)+" 83 "+(hy+9)+"L57 "+(hy+48)+"Q50 "+(hy+57)+" 43 "+(hy+48)+"L17 "+(hy+9)+"Q10 "+(hy-2)+" 22 "+(hy-2)+"Z",d)+
        vP("M22 "+(hy-2)+"H74Q85 "+(hy-2)+" 79 "+(hy+8)+"L55 "+(hy+44)+"Q49 "+(hy+52)+" 43 "+(hy+44)+"L18 "+(hy+8)+"Q11 "+(hy-2)+" 22 "+(hy-2)+"Z",c);fy=hy+15;
      s+=vR(31,fy-9,36,18,5,scr)+vR(37,fy-4,7,8,1.5,a)+vR(54,fy-4,7,8,1.5,a);}
    else{s+=vR(22,hy,56,48,14,d)+vR(22,hy,52,44,13,c);fy=hy+23;
      s+=vR(28.5,fy-11,40,22,9,scr)+vC(39.5,fy,4.5,a)+vC(57.5,fy,4.5,a);}
    // a soft shine on the head
    s+=vR(28,hy+3,10,4,2,l,' opacity=".7"');
    return s;
  }
  // In the old pixel style a robot is the pixel robot head in a space suit
  function vbotPixel(look){return {skin:0,eyes:"round",mouth:"calm",feat:[],glasses:"none",hair:"none",hairC:0,top:"space",bottom:"joggers",shoes:"boots",hat:"none",gadget:"none",pet:"none",head:"robot"};}
  function vdraw(look,style){var b=look&&look.bot?vbot(look):vkid(vnorm(Object.assign({},START,look||{})));return style==="B"?vgeo(b):b;}

  var START = { skin: 2, eyes: "bright", mouth: "smile", feat: [], glasses: "none", hair: "short", hairC: 2, top: "hoodie", topC: 0, bottom: "trousers", botC: 0, shoes: "trainers", shoeC: 0, hat: "none", gadget: "none", accC: 5, pet: "none" };
  function drawLook(look) { if (look && look.v === 2) look = v2old(look); var s = Object.assign({}, START, look || {}); if (s.hair === "hijab") { s.hair = "short"; s.hat = "hijab"; } if (!Array.isArray(s.feat)) s.feat = []; return draw(s); }
  // style: "A" soft round, "B" geometric, "pixel" the old pixel characters. Left out = the site's style (admin switch).
  function styleNow() { return AVS || "A"; }
  function drawAny(look, style) { var st = style || styleNow(); return st === "pixel" ? drawLook(look && look.bot ? vbotPixel(look) : look) : vdraw(look, st); }
  function view(v, style) { return (style || styleNow()) === "pixel" ? v : VVIEW[v] || v; }
  function svg(v, look, cls, style) {
    var st = style || styleNow(), px = st === "pixel";
    var vb = !px && look && look.bot && v === CROP.head ? "8 -8 84 84" : view(v, st);   // robots' heads sit higher: zoom in on them
    return '<svg viewBox="' + vb + '"' + (px ? ' shape-rendering="crispEdges"' : "") + ' aria-hidden="true"' + (cls ? ' class="' + cls + '"' : "") + ">" + drawAny(look, st) + "</svg>";
  }
  // Where the top of the head (or hat) is, as a fraction down the full-body view: the podium crown sits there
  var VTOP_HAT = { beanie: -6, headband: 11, bucket: 2, cap: 3, beret: 5, grad: -3, wizard: -13, crown: 1, diamond: -12, flame: -11, party: -14, cone: -10, chef: -12, cowboy: -1, viking: 1, propeller: -8, boss: -6 };
  var VTOP_HEAD = { robot: -5, alien: -5, bunny: -12, cat: 1, fox: 1, pig: 3, frog: 8, tree: -9, shark: -8, cactus: -3, banana: -4, cup: -2, ninjacup: 11, bear: 11, panda: 11, tiger: 11, log: 8 };
  // Leg and shoe colours, for games that draw their own legs under the head (Cloud Climb, Paint Rush)
  function legs(look) {
    if (styleNow() === "pixel") return null;
    if (look && look.bot) { var bc = /^#[0-9a-f]{6}$/i.test(look.c || "") ? look.c : "#6a3fb0"; return { leg: vsh(bc, -.22), shoe: "#2a2340", arm: vsh(bc, -.22), hand: "#2a2340" }; }
    var o = vnorm(Object.assign({}, START, look || {})), sk = o.head ? VSPEC[o.head].c : o.skin;
    var tp = o.fit === "boss" ? "#6a3d9a" : o.fit === "shirt" || o.fit === "space" ? "#eef0f6" : o.fit === "lab" ? "#f4f5fa" : o.top;
    return { arm: VSHORT[o.fit] ? sk : vsh(tp || "#6a3fb0", -.18), hand: sk, leg: o.fit === "abaya" ? o.top : o.botk === "shorts" || o.botk === "skirt" ? sk : o.botk === "boss" ? "#4a2a7a" : o.bot, shoe: o.shoek === "gold" ? "#f4b740" : o.shoe };
  }
  function vtop(look) {
    if (look && look.bot) return ((look.bot === "round" ? -15 : look.bot === "tri" ? -5 : -17) + 16) / 136;
    var o = vnorm(Object.assign({}, START, look || {})), y = 13;
    if (o.head) y = VTOP_HEAD[o.head] != null ? VTOP_HEAD[o.head] : 13;
    else if (o.hat && VTOP_HAT[o.hat] != null) y = VTOP_HAT[o.hat];
    else if (o.hair === "spiky" || o.hair === "afro") y = -2; else if (o.hair === "headwrap") y = 3; else if (o.hair === "puffs" || o.hair === "turban" || o.hair === "patka") y = 5; else if (o.hair === "bantu") y = 7; else if (o.hair === "bun") y = 2; else if (o.hair === "curly") y = 5;
    return (y + 16) / 136;
  }

  // ---- talking to the sign-in API -----------------------------------------------
  var me = document.currentScript, API = String((me && me.getAttribute("data-api")) || "").replace(/\/+$/, "");
  var KEY_TOKEN = "mbz-session", KEY_USER = "mbz-user", KEY_SEEN = "mbz-user-at";
  function load(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function save(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function call(method, path, body) {
    var t = load(KEY_TOKEN), h = {};
    if (!API || !t) return Promise.reject(new Error("signed_out"));
    if (body) h["content-type"] = "application/json";
    h.authorization = "Bearer " + t;
    return fetch(API + path, { method: method, headers: h, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j._status = r.status; return j; }); })
      .then(function (j) {
        if (j.user) { save(KEY_USER, j.user); save(KEY_SEEN, Date.now()); paint(); }
        if (j._status === 401) { save(KEY_TOKEN, null); save(KEY_USER, null); paint(); }
        announce(j);
        document.dispatchEvent(new CustomEvent("mbz:user", { detail: j }));
        return j;
      });
  }

  // ---- little pop-up for XP and new badges ------------------------------------------
  var BADGE_NAMES = window.MBZ_BADGES || {};
  // Brittcoins: the site's points. A flat gold coin with a B (style B "Flat and friendly", Zack 2026-12-11; it was a pixel coin).
  // The matching in-game gem (flat teal) is drawn by the games themselves.
  function coin(cls) { return '<svg class="bcoin' + (cls ? " " + cls : "") + '" viewBox="0 0 100 100" role="img" aria-label="Brittcoins"><circle cx="50" cy="50" r="46" fill="#f4b740"/><circle cx="50" cy="50" r="36" fill="#ffd36e"/><path fill="#c98a12" d="M36 28h18c9 0 14 4 14 11 0 5-3 8-7 10 6 1 9 5 9 11 0 8-6 12-16 12H36zm10 8v10h7c4 0 6-2 6-5s-2-5-6-5zm0 18v10h8c4 0 6-2 6-5s-2-5-6-5z"/></svg>'; }
  // One message on screen at a time (Zack, 2026-12-11: badges and Brittcoins piled up in a stack). Several rewards
  // at once become one message; the rest wait their turn. While a game screen is open (html.g-focus) they wait until
  // it closes, so they never cover a game or a setup screen (the game's own results card shows the Brittcoins).
  var TQ = [], tBusy = false;
  // Messages still waiting when the page closes (e.g. on the Host a game page) are shown on the next page
  try { TQ = JSON.parse(sessionStorage.getItem("mbz-toastq") || "[]") || []; sessionStorage.removeItem("mbz-toastq"); } catch (e) { TQ = []; }
  window.addEventListener("pagehide", function () { try { if (TQ.length) sessionStorage.setItem("mbz-toastq", JSON.stringify(TQ.slice(0, 3))); } catch (e) {} });
  if (TQ.length) setTimeout(nextToast, 1500);
  function toast(html) { TQ.push(html); nextToast(); }
  function nextToast() {
    if (tBusy || !TQ.length) return;
    // ...and never on the Host a game page at all (game test 2026-12-12: it covered the setup screen); it shows on the next page
    if (document.documentElement.classList.contains("g-focus") || document.querySelector('#game[data-role="host"]')) { setTimeout(nextToast, 2000); return; }
    var box = document.getElementById("mbz-toasts");
    if (!box) { box = document.createElement("div"); box.id = "mbz-toasts"; box.setAttribute("aria-live", "polite"); document.body.appendChild(box); }
    tBusy = true;
    var el = document.createElement("div"); el.className = "mbz-toast"; el.innerHTML = TQ.shift(); box.appendChild(el);
    setTimeout(function () { el.classList.add("out"); setTimeout(function () { el.remove(); tBusy = false; nextToast(); }, 400); }, 3800);
  }
  function announce(j) {
    var got = (j.badges || []).filter(function (id) { return id !== "hello"; });
    if (!(j.gained > 0) && !got.length) return;
    var parts = [];
    if (j.gained > 0) parts.push('<b class="mbz-xpd">+' + j.gained + " Brittcoins</b> " + coin());
    if (got.length === 1) parts.push("<b>New badge!</b> " + (BADGE_NAMES[got[0]] || "Open your badges to see it"));
    else if (got.length) parts.push("<b>" + got.length + " new badges!</b> " + got.map(function (id) { return BADGE_NAMES[id]; }).filter(Boolean).slice(0, 3).join(", ") + (got.length > 3 ? " and more" : ""));
    var txt = parts.join(" <span aria-hidden=\"true\">&middot;</span> ");
    // No character page yet (content/auth.json "profile_changes" off): plain message, no link
    toast(!got.length || window.MBZ_PROFILE === false ? "<span>" + txt + "</span>" : '<a href="/character/#badges">' + txt + "</a>");
  }

  // ---- top right: your character's face and your XP ---------------------------------
  function paint() {
    var el = document.getElementById("acctool"), u = load(KEY_USER);
    if (!el) return;
    var on = !!(u && u.nick && load(KEY_TOKEN));
    var box = el.querySelector(".avbox");
    // Zack (2026-12-07): no character face or Brittcoins in the top bar, just the person icon
    // (account.js adds the green "signed in" dot). The character page is still at /character/.
    if (box) box.remove();
    el.classList.remove("av");
    el.hidden = false;
    el.setAttribute("href", on ? "/account/" : window.MBZ_SIGNIN === false ? "/account/?teacher" : "/account/");
  }

  // ---- earning XP around the site -------------------------------------------------------
  function signedIn() { return !!(API && load(KEY_TOKEN) && load(KEY_USER)); }
  function earn(body) { if (signedIn()) call("POST", "/xp", body).catch(function () {}); }
  var pageCode = (/^\/gcse\/[^/]+\/(\d\.\d\.\d)\/$/.exec(location.pathname) || [])[1];
  if (pageCode) {
    // Reading a page: scroll most of the way down and stay at least 20 seconds.
    var start = Date.now(), done = false;
    var check = function () {
      if (done || !signedIn()) return;
      var u = load(KEY_USER), read = u && u.progress && u.progress.pages || [];
      if (read.indexOf(pageCode) >= 0) { done = true; return; }
      var seen = (window.scrollY + window.innerHeight) / Math.max(1, document.documentElement.scrollHeight);
      if (seen > 0.85 && Date.now() - start > 20000) { done = true; earn({ kind: "page", ref: pageCode }); }
    };
    window.addEventListener("scroll", check, { passive: true });
    setInterval(check, 5000);
    // Opening an exam question's mark scheme
    document.addEventListener("mbz:eqopen", function (ev) {
      var d = ev.target;
      if (!d || !d.classList || !d.classList.contains("eq-ms")) return;
      var all = Array.prototype.slice.call(document.querySelectorAll(".eq .eq-ms"));
      earn({ kind: "exam", ref: pageCode + "#" + all.indexOf(d) });
    });
  }
  // Finishing a Bug Hunt game (game.js sends this)
  var lastGame = 0;
  window.addEventListener("mbz:game", function (ev) {
    if (Date.now() - lastGame < 10000) return;
    lastGame = Date.now();
    var d = ev.detail || {};
    earn({ kind: "game", right: d.right, total: d.total, win: !!d.win, practice: !!d.practice });
  });
  // Secrets
  if (/^Page not found/.test(document.title)) earn({ kind: "secret", ref: "404" });
  var clicks = [];
  document.addEventListener("click", function (ev) {
    if (!ev.target.closest || !ev.target.closest("footer.foot p")) return;
    var t = Date.now(); clicks = clicks.filter(function (c) { return t - c < 3000; }); clicks.push(t);
    if (clicks.length >= 5) { clicks = []; earn({ kind: "secret", ref: "egg" }); }
  });

  // "Tell a class" (2026-12-12): on a game lobby or live lesson lobby the teacher taps their classes; those pupils then see
  // "lesson is live, join now" on their home page (POST /classes/live, see backend/api/classes.mjs). tellClass draws the
  // buttons into el (call it again after each redraw), tellEnd(game) clears it when the game ends.
  var TC = { list: null, told: {} };
  function tellClass(el, game, title) {
    if (!el || !signedIn() || (load(KEY_USER) || {}).role !== "teacher") return;
    var paintTc = function () {
      if (!TC.list || !TC.list.length) { el.innerHTML = ""; return; }
      var told = TC.told[game] || [];
      el.innerHTML = '<div class="tellcls"><p class="tc-l">Show "join now" on a class\'s home page:</p><div class="tc-b">' + TC.list.map(function (c) {
        var on = told.indexOf(c.code) >= 0;
        return '<button type="button" class="tc-c' + (on ? " on" : "") + '" aria-pressed="' + on + '" data-tc="' + c.code + '">' + (on ? "&#10003; " : "") + String(c.name).replace(/[<>&"]/g, "") + "</button>";
      }).join("") + "</div></div>";
      el.querySelectorAll("[data-tc]").forEach(function (b) { b.onclick = function () {
        var k = b.getAttribute("data-tc"), l = TC.told[game] = TC.told[game] || [], on = l.indexOf(k) < 0;
        if (on) l.push(k); else l.splice(l.indexOf(k), 1);
        save("mbz-told", { g: game, c: l });
        call("POST", "/classes/live", on ? { code: k, game: game, t: title } : { code: k, game: "", only: game }).catch(function () {});
        paintTc();
      }; });
    };
    if (TC.list) return paintTc();
    call("GET", "/classes").then(function (j) { TC.list = ((j && j.classes) || []).map(function (c) { return { code: c.code, name: c.name }; }); paintTc(); }).catch(function () {});
  }
  function tellEnd(game) {
    var t = load("mbz-told"), l = (TC.told[game] || []).concat(t && t.g === game ? t.c : []);
    l.filter(function (c, i) { return l.indexOf(c) === i; }).forEach(function (k) { call("POST", "/classes/live", { code: k, game: "", only: game }).catch(function () {}); });
    TC.told[game] = []; if (t && t.g === game) save("mbz-told", null);
  }
  // ---- admin: pick the character style (the "Character style" box on /admin/) --------------
  var AV_SAMPLES = [
    { skin: 6, hair: "curly", hairC: 0, eyes: "bright", top: "hoodie_purple", bottom: "jeans", feat: ["cheeks"] },
    { skin: 1, hair: "long", hairC: 3, eyes: "round", mouth: "big", top: "tee_mustard", hat: "beanie_navy", feat: ["freckles"] },
    { skin: 4, hair: "short", hairC: 0, top: "jumper", hat: "hijab_rose", glasses: "round" },
    { head: "panda", eyes: "bright", top: "puffer", bottom: "joggers" },
    { skin: 3, hair: "spiky", hairC: 1, top: "rugby", bottom: "cargo", shoes: "hightops", gadget: "phones" }];
  var AV_OPTS = [["A", "Soft round", "Round shapes and soft curves"], ["B", "Geometric", "The same characters with cut, straight edges"], ["pixel", "Old pixel", "The pixel characters from before"]];
  function adminStyle() {
    var box = document.getElementById("avs-app");
    if (!box) return;
    var msg = "";
    function tick() { return '<span class="avs-tick" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>'; }
    function paintBox() {
      var cur = styleNow();
      box.innerHTML = '<div class="avs-opts" role="radiogroup" aria-label="Character style">' + AV_OPTS.map(function (o) {
          var on = o[0] === cur;
          return '<button type="button" class="avs-opt" role="radio" aria-checked="' + on + '" data-avs="' + o[0] + '">' + (on ? tick() : "") +
            '<span class="avs-pics">' + AV_SAMPLES.slice(0, 4).map(function (l) { return svg(CROP.head, l, "avs-head", o[0]); }).join("") + svg("3 -1 26 38", AV_SAMPLES[4], "avs-body", o[0]) + "</span>" +
            '<b>' + o[1] + "</b><span class=\"avs-d\">" + o[2] + "</span></button>";
        }).join("") + '</div><p class="avs-msg" role="status">' + msg + "</p>";
      box.querySelectorAll("[data-avs]").forEach(function (b) {
        b.onclick = function () {
          var s = b.getAttribute("data-avs");
          if (s === styleNow()) return;
          msg = "Saving...";
          paintBox();
          // Saved with Zack's other site settings (backend/api/settings.mjs), so Undo on /admin/ covers it too
          var fail = function () { msg = "Couldn't save. Try again."; paintBox(); };
          call("GET", "/admin/settings").then(function (r) {
            if (!r || !r.settings) return fail();
            var send = JSON.parse(JSON.stringify(r.settings)); send.avatar_style = s;
            return call("POST", "/admin/settings", { settings: send, what: "Character style" }).then(function (j) {
              if (!j || !j.settings) return fail();
              setStyle(j.settings.avatar_style);
              msg = "Saved. Every page and game now uses " + AV_OPTS.filter(function (o) { return o[0] === styleNow(); })[0][1].toLowerCase() + " characters.";
              paintBox();
              document.dispatchEvent(new CustomEvent("mbz:adminsettings", { detail: j }));   // admin.js keeps its copy in step
            });
          }).catch(fail);
        };
      });
    }
    paintBox();
    document.addEventListener("mbz:avstyle", paintBox);
  }

  // ---- the character style for the whole site: Zack's admin settings (sitecfg.js, window.MBZ_CFG.avatar_style) ----
  function okStyle(s) { return s === "B" || s === "pixel" ? s : "A"; }
  AVS = okStyle(window.MBZ_CFG && window.MBZ_CFG.avatar_style);
  function setStyle(s) {
    var was = AVS; AVS = okStyle(s);
    if (window.MBZ_CFG) window.MBZ_CFG.avatar_style = AVS;
    var c = load("mbz-cfg"); if (c && c.s && c.s.avatar_style !== AVS) { c.s.avatar_style = AVS; save("mbz-cfg", c); }   // this device's copy (sitecfg.js)
    if (AVS !== was) document.dispatchEvent(new CustomEvent("mbz:avstyle", { detail: AVS }));
  }
  document.addEventListener("mbz:cfg", function (e) { if (e.detail) setStyle(e.detail.avatar_style); });
  document.addEventListener("mbz:adminview", function (e) { if (e.detail && e.detail.settings) setStyle(e.detail.settings.avatar_style); });   // Undo or Reset on /admin/
  adminStyle();

  window.MBZA = { coin: coin, tellClass: tellClass, tellEnd: tellEnd, draw: drawAny, svg: svg, view: view, vtop: vtop, legs: legs, style: styleNow, CROP: CROP, call: call, paint: paint, toast: toast, load: load, START: START, V2: V2,
                  pal: { skin: SKIN, hairC: HAIRC, topC: TOPC, botC: BOTC, shoeC: SHOEC, accC: TOPC } };
  paint();
  // Check in now and then (this is also what keeps a streak going).
  if (signedIn() && Date.now() - (load(KEY_SEEN) || 0) > 5 * 60000) call("GET", "/me").catch(function () {});
})();
