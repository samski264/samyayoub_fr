/**
 * @schema 2.11
 * LED module shared with led-matrix.js: square dot = half the pitch, pitch = 4px x scale, snapped to whole pixels.
 * @input glyph: enum("plus", "arrow", "disc", "work", "startup", "lab", "side") = "plus"
 * @input color: color = #46f0cf
 * @input off: color = #ffffff14
 * @input scale: number = 1
 */
const P=4*Math.max(1,Math.round(pencil.input.scale)),D=P/2;
const S=Math.min(pencil.width,pencil.height),n=Math.max(4,Math.floor(S/P)),o=Math.floor((S-n*P)/2)+P/4;
const g=pencil.input.glyph;
const M={work:["........",".##..##.",".##..##.","........","........",".##..##.",".##..##.","........"],startup:["...##...","..####..",".######.","...##...","...##...","...##...","...##...","........"],lab:["..####..","...##...","...##...","..####..",".##..##.",".######.","########",".######."],side:["...##...","..####..",".##..##.","##....##","##....##",".##..##.","..####..","...##..."]};
const on=(u,v)=>{const a=Math.abs(u),b=Math.abs(v);
if(g==="disc")return Math.hypot(u,v)<0.8;
if(g==="plus")return (a<0.17&&b<0.66)||(b<0.17&&a<0.66);
return (b<0.13&&u>-0.66&&u<0.2)||(u>=0.05&&b<=0.76-u);};
const out=[{type:"ellipse",name:"Signal Head",x:0,y:0,width:S,height:S,fill:"#0a0a0c"}];
for(let j=0;j<n;j++)for(let i=0;i<n;i++){const u=((i+.5)/n)*2-1,v=((j+.5)/n)*2-1;if(Math.hypot(u,v)>0.96)continue;const lit=M[g]?M[g][Math.floor((j+.5)/n*8)][Math.floor((i+.5)/n*8)]==="#":on(u,v);
out.push({type:"rectangle",name:lit?"LED on":"LED off",x:o+i*P,y:o+j*P,width:D,height:D,fill:lit?pencil.input.color:pencil.input.off});}
return out;