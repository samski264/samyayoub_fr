/**
 * @schema 2.11
 * LED module shared with led-glyph.js: square dot = half the pitch, pitch = 4px x scale, snapped to whole pixels.
 * @input scale: number = 2
 * @input color: color = #ff8c00
 * @input peak: color = #ffe680
 * @input off: color = #ffffff14
 */
const P=4*Math.max(1,Math.round(pencil.input.scale)),D=P/2;
const C=Math.floor(pencil.width/P),R=Math.floor(pencil.height/P);
const ox=Math.floor((pencil.width-C*P)/2)+P/4,oy=Math.floor((pencil.height-R*P)/2)+P/4;
const n=[{type:"rectangle",name:"Ground",x:0,y:0,width:pencil.width,height:pencil.height,fill:"#000000cc"}];
const bars=Math.floor(C/2),hs=[];
for(let b=0;b<bars;b++)hs[b*2+1]=Math.min(R-1,Math.max(1,Math.round(1+(R-2)*Math.pow(b/(bars-1),1.4)+(Math.random()-.5)*1.2)));
for(let c=0;c<C;c++)for(let r=0;r<R;r++){
  const h=hs[c]||0,lit=r>=R-h,top=lit&&r===R-h&&h>=R-2,base=!lit&&r===1&&h>0;
  n.push({type:"rectangle",name:lit?"LED on":"LED off",x:ox+c*P,y:oy+r*P,width:D,height:D,
    fill:lit?(top?pencil.input.peak:pencil.input.color):base?pencil.input.color+"66":pencil.input.off});
}
return n;