/**
 * @schema 2.11
 * @input glyph: enum("plus", "arrow", "disc") = "plus"
 * @input color: color = #46f0cf
 * @input grid: number = 13
 */
const n=Math.max(5,Math.floor(pencil.input.grid));const S=Math.min(pencil.width,pencil.height);const c=S/n;const g=pencil.input.glyph;
const on=(u,v)=>{if(g==="disc")return Math.hypot(u,v)<0.8;
if(g==="plus")return (Math.abs(u)<0.17&&Math.abs(v)<0.62)||(Math.abs(v)<0.17&&Math.abs(u)<0.62);
return (Math.abs(v)<0.13&&u>-0.66&&u<0.2)||(u>=0.05&&u<0.7&&Math.abs(v)<=(0.7-u)*0.95);};
const out=[{type:"ellipse",name:"Signal Head",x:0,y:0,width:S,height:S,fill:"#0a0a0c"}];
for(let j=0;j<n;j++)for(let i=0;i<n;i++){const u=((i+.5)/n)*2-1,v=((j+.5)/n)*2-1;if(Math.hypot(u,v)>0.86)continue;const lit=on(u,v);
out.push({type:"ellipse",name:lit?"LED on":"LED off",x:i*c+c*.14,y:j*c+c*.14,width:c*.72,height:c*.72,fill:lit?pencil.input.color:"#ffffff14"});}
return out;