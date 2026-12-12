/* Pixel characters, XP and badges for signed-in students.
   Draws each character from a few rules (no image files), shows your face and XP
   in the top right, and tells the sign-in API when you earn XP:
   reading a topic page, opening exam mark schemes, finishing a Bug Hunt game. */
(function () {
  "use strict";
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
  

  var START = { skin: 2, eyes: "bright", mouth: "smile", feat: [], glasses: "none", hair: "short", hairC: 2, top: "hoodie", topC: 0, bottom: "trousers", botC: 0, shoes: "trainers", shoeC: 0, hat: "none", gadget: "none", accC: 5, pet: "none" };
  function drawLook(look) { var s = Object.assign({}, START, look || {}); if (s.hair === "hijab") { s.hair = "short"; s.hat = "hijab"; } if (!Array.isArray(s.feat)) s.feat = []; return draw(s); }
  function svg(view, look, cls) { return '<svg viewBox="' + view + '" shape-rendering="crispEdges" aria-hidden="true"' + (cls ? ' class="' + cls + '"' : "") + ">" + drawLook(look) + "</svg>"; }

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
  function toast(html) { TQ.push(html); nextToast(); }
  function nextToast() {
    if (tBusy || !TQ.length) return;
    if (document.documentElement.classList.contains("g-focus")) { setTimeout(nextToast, 2000); return; }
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
  window.MBZA = { coin: coin, tellClass: tellClass, tellEnd: tellEnd, draw: drawLook, svg: svg, CROP: CROP, call: call, paint: paint, toast: toast, load: load, START: START,
                  pal: { skin: SKIN, hairC: HAIRC, topC: TOPC, botC: BOTC, shoeC: SHOEC, accC: TOPC } };
  paint();
  // Check in now and then (this is also what keeps a streak going).
  if (signedIn() && Date.now() - (load(KEY_SEEN) || 0) > 5 * 60000) call("GET", "/me").catch(function () {});
})();
