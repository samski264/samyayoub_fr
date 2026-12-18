import { GLYPH_CHARS } from "@/app/lab/archive/_shared/ledger/shaders";

// A pivot table as a 3D bar chart, drawn like the plates of a printed data page: a block of
// uGrid.xy bars standing on a sheet, each one cell wide less the gap, seen in axonometry (parallel
// rays, so the bars keep their size wherever they stand). Tops carry their figure, the two sides
// facing the viewer are hatched, one denser than the other, and every edge is inked.
// World: cells of 1 × 1 on the sheet, x along the columns, z along the rows, y up. Each ray
// starts above the tallest bar and walks the cells it flies over until it meets a bar or the sheet.
// uData holds one texel per bar: height (cells), figure, last move (> 0 up, < 0 down, fading), heat.
// Drill-down, as the home mosaic's tiles: a bar whose heat × uSplit.x passes about 0.15 cracks
// into 2 × 2 parts, each with its own figure, and past about 1.1 each part cracks again. The parts
// start as the bar itself, then drift apart and to their own heights, up to uSplit.y away from it.
// uCamR, uCamU, uCamD: the view's right, up and the rays' way; the camera looks towards +x and +z.
// uCamA, uCamB: a world vector v is v·uCamA to the right and v·uCamB up on screen. They are
// uCamR and uCamU unless the rays lean on the screen, which pulls the bars out of a sheet left flat in it.
// uView: point at the centre of the screen, px per cell. uGrid: columns, rows, gap on each side
// of a bar (cells), height the rays start from. uSheet: cells of sheet shown around the block
// (0 = endless), headers.
// uFill: hatch lines per cell, their width (px), edge width (px), density of the dark side (×).
// uText: glyph height (cells), atlas lod, ink of the figures, ink of the grid.
// uSel: selected bars, first column, row, last column, row (x < 0 = none). uHover: bar under the pointer.
// uFx: flash of a bar that just moved, hatches in the colour of the move, heat tint, rays per pixel.
// uHot: as the home orb's mosaic under the pointer. x: edges drawn in the accent, and wider, with
// the bar's heat, and the sheet's grid lit around the pointer, off the sheet too. y: share of its
// gap a bar at full heat swells into. uPtr: where the pointer's ray ends (cells), its reach; 0 = none.
// uTone: tone added to a top with its figure, as a share of the ink at full value: seen from above, a heat map.
// uWash: flat tone of the faces, as a share of the ink: the tops get it whole, the light side half
// of it and the dark side a fifth, both fading towards the sheet. 0 = bare paper.
// uGrain: grain, frame, device px per CSS px. Colours are sRGB.
export const PIVOT = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec2 uResolution,uHover,uSheet,uSplit;
uniform vec3 uCamR,uCamU,uCamD,uCamA,uCamB,uPaper,uInk,uAccent,uRise,uFall,uGrain;
uniform vec4 uView,uGrid,uFill,uText,uSel,uFx;
uniform vec3 uPtr;
uniform vec2 uHot;
uniform float uWash,uTone;
uniform sampler2D uFont,uData;
out vec4 o;
const float NG=${GLYPH_CHARS.length}.,GA=34./64.;
const vec2 OFF[4]=vec2[4](vec2(.125,.375),vec2(-.125,-.375),vec2(-.375,.125),vec2(.375,-.125));
// Screen step (px / Z) of one cell along x, y and z.
vec2 PX,PY,PZ;
float Z,G0;

float cr(vec2 a,vec2 b){return abs(a.x*b.y-a.y*b.x);}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec2 pcg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;
v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return vec2(v.xy)/4294967295.;}
// Coverage of a line whose edge is d px away and which is w px wide on this side.
float line(float d,float w){return clamp(w-d+.5,0.,1.)*min(w*4.,1.);}
float edges(vec4 d,vec4 w){vec4 a=clamp(w-d+.5,0.,1.)*min(w*4.,1.);return max(max(a.x,a.y),max(a.z,a.w));}

float glyph(int i,vec2 uv,float lod){return textureLod(uFont,vec2((float(i)+clamp(uv.x,.02,.98))/NG,uv.y),uText.y+lod).a;}

// The whole number v centred on q.x = 0; q in glyph boxes, x along the line, y down from the top.
float number(float v,vec2 q,float lod){
int m=int(v+.5),nd=1;
for(int t=m;t>=10;t/=10)nd++;
float x=q.x+float(nd)*.5;
if(x<0.||x>=float(nd)||q.y<0.||q.y>=1.)return 0.;
int k=nd-1-int(x),p=1;
for(int i=0;i<k;i++)p*=10;
return glyph((m/p)%10,vec2(fract(x),q.y),lod);}

// l from the centre of a line of text to glyph boxes k times the usual size: it runs along x and stands along z.
vec2 boxes(vec2 l,float k){return vec2(l.x/(uText.x*k*GA),.5-l.y/(uText.x*k));}

// 0 = not selected, 1 = in a selected column or row, 2 = in both.
float sel(vec2 cell){
if(uSel.x<0.)return 0.;
return step(uSel.x,cell.x)*step(cell.x,uSel.z)+step(uSel.y,cell.y)*step(cell.y,uSel.w);}

// Part i of the n a bar's width B splits into: where it starts from the bar's edge, and its width.
// ga and gb are the gaps opened by the first and the second split.
vec2 part(int i,int n,float B,float ga,float gb){
if(n==1)return vec2(0,B);
float wa=(B-ga)*.5;
if(n==2)return vec2(float(i)*(wa+ga),wa);
float wb=(wa-gb)*.5;
return vec2(float(i>>1)*(wa+ga)+float(i&1)*(wb+gb),wb);}

// Ink of the edges at the start and end of that part: 1 on the bar's own edges, fa and fb where a split opens.
vec2 inked(int i,int n,float fa,float fb){
if(n==1)return vec2(1);
if(n==2)return i==0?vec2(1,fa):vec2(fa,1);
return vec2((i&1)==1?fb:(i>>1)==1?fa:1.,(i&1)==0?fb:(i>>1)==0?fa:1.);}

// Top of the box b (x0, z0, x1, z1) of a bar, ew the ink of those four edges. fig: figure of its
// part, centred on ca, with its ink, and ink of the bar's own figure.
vec3 top(vec2 P,vec2 cell,vec4 D,vec4 b,vec4 ew,vec2 ca,vec3 fig){
float A=cr(PX,PZ),kx=Z*A/length(PZ),kz=Z*A/length(PX),s=sel(cell);
vec4 d=vec4(P-b.xy,b.zw-P)*vec4(kx,kz,kx,kz);
// The two near edges are shared with a side, which inks its own half.
vec4 w=uFill.z*ew*vec4(.5,.5,1,1);
vec3 c=mix(uPaper,uInk,min(uWash+uTone*D.y/999.,1.));
c=mix(c,D.z>0.?uRise:uFall,min(abs(D.z)*uFx.x,1.)*.5);
c=mix(c,uAccent,min(uFx.z*D.w*.25+(s>1.5?.3:s*.08),1.));
float a=fig.z>0.?number(D.y,boxes(P-cell-.5,1.),0.)*fig.z:0.;
if(fig.y>0.)a=max(a,number(fig.x,boxes(P-ca,.5),1.)*fig.y);
c=mix(c,uInk,a*uText.z);
if(cell==uHover)c=mix(c,uAccent,edges(d,w*3.));
float hot=min(uHot.x*D.w,1.);
return mix(c,mix(uInk,uAccent,hot),edges(d,w*(1.+hot)));}

// A side: a from its near edge to its width wd, aw along the sheet, y up to h; ew the ink of its
// near and far edges, pa the screen step of a cell along it. n hatch lines per cell, all leaning
// the same way on screen (dir = 1 on the x side, -1 on the z side).
vec3 side(float a,float wd,float aw,float y,float h,vec2 ew,vec2 pa,float n,float dir,vec2 cell,vec4 D){
float A=cr(pa,PY),ka=Z*A/length(PY),ky=Z*A/length(pa);
vec4 d=vec4(a*ka,(wd-a)*ka,(h-y)*ky,y*ky);
float f=fract((aw+dir*y)*n),m=min(f,1.-f)/n*Z*A/length(pa-dir*PY);
vec3 ink=mix(uInk,D.z>0.?uRise:uFall,min(abs(D.z),1.)*uFx.y);
if(cell==uHover)ink=uAccent;
vec3 c=mix(uPaper,ink,uWash*(dir>0.?.2:.5)*(.3+.7*y/max(h,1e-3)));
c=mix(c,uAccent,min(uFx.z*D.w*.12+(sel(cell)>1.5?.14:0.),1.));
c=mix(c,ink,line(m,uFill.y*.5));
float hot=min(uHot.x*D.w,1.);
return mix(c,mix(uInk,uAccent,hot),edges(d,uFill.z*(1.+hot)*vec4(.5*ew.x,ew.y,.5,1)));}

vec3 ground(vec2 P){
vec2 cell=floor(P),l=P-cell,n=uGrid.xy;
float A=cr(PX,PZ),kx=Z*A/length(PZ),kz=Z*A/length(PX),px=uGrain.z;
vec2 away=max(max(-P,P-n),0.);
float sheet=uSheet.x>0.?1.-smoothstep(uSheet.x*.4,uSheet.x,max(away.x,away.y)):1.;
bool cc=uSel.x>=0.&&cell.x>=uSel.x&&cell.x<=uSel.z,rr=uSel.x>=0.&&cell.y>=uSel.y&&cell.y<=uSel.w;
vec3 c=uPaper;
if(cc||rr)c=mix(c,uAccent,.09*sheet);
float hot=uPtr.z>0.?min(uHot.x*(1.-smoothstep(0.,uPtr.z,length(P-uPtr.xy))),1.):0.;
c=mix(c,mix(uInk,uAccent,hot),line(min(min(l.x,1.-l.x)*kx,min(l.y,1.-l.y)*kz),.5*px*(1.+hot))*max(uText.w*sheet,.6*hot));
// The block's frame.
vec2 b=abs(P-n*.5)-n*.5;
float fr=b.x>0.||b.y>0.?length(max(b,0.)*vec2(kx,kz)):min(-b.x*kx,-b.y*kz);
c=mix(c,uInk,line(fr,.5*px)*min(uText.w*3.,1.));
if(uSheet.y>.5){
vec2 q=boxes(l-.5,1.);
if(cell.y==-1.&&cell.x>=0.&&cell.x<n.x){
int i=int(cell.x);float x=q.x+(i<26?.5:1.),a=0.;
if(x>=0.&&x<(i<26?1.:2.)&&q.y>=0.&&q.y<1.)a=glyph(13+(i<26?i:x<1.?i/26-1:i%26),vec2(fract(x),q.y),0.);
c=mix(c,cc?uAccent:uInk,a*(cc?1.:.6));}
else if(cell.x==-1.&&cell.y>=0.&&cell.y<n.y)c=mix(c,rr?uAccent:uInk,number(cell.y+1.,q,0.)*(rr?1.:.6));}
return c;}

vec3 trace(vec2 fc){
vec2 s=(fc-.5*uResolution)/Z;
vec3 d=vec3(abs(uCamD.x)<1e-5?1e-5:uCamD.x,uCamD.y,abs(uCamD.z)<1e-5?1e-5:uCamD.z);
vec3 p=uView.xyz+s.x*uCamR+s.y*uCamU;
p+=d*((uGrid.w-p.y)/d.y);
vec2 cell=floor(p.xz),st=sign(d.xz),tM=(cell+max(st,0.)-p.xz)/d.xz,tD=abs(1./d.xz);
float tG=-p.y/d.y;
for(int i=0;i<256;i++){
if(cell.x>=0.&&cell.y>=0.&&cell.x<uGrid.x&&cell.y<uGrid.y){
vec4 D=texelFetch(uData,ivec2(cell),0);
float e=D.w*uSplit.x,a1=smoothstep(.15,.6,e),a2=smoothstep(1.1,1.7,e);
float G=G0*clamp(1.-uHot.y*D.w,0.,1.),B=1.-2.*G;
float ga=a1*G*.6,gb=a2*G*.3,fa=smoothstep(0.,.35,a1),fb=smoothstep(0.,.35,a2),wa=(B-ga)*.5;
int N=a1<=0.?1:a2<=0.?2:4;
// The nearest of the bar's parts the ray meets.
float best=1e9,bh,bv,face;vec4 bb,be;vec2 bc;
for(int j=0;j<16;j++){if(j>=N*N)break;
int ix=j%N,iz=j/N;
vec2 ia=vec2(N==4?ix>>1:ix,N==4?iz>>1:iz),ox=part(ix,N,B,ga,gb),oz=part(iz,N,B,ga,gb);
vec4 b=vec4(cell+G+vec2(ox.x,oz.x),cell+G+vec2(ox.x+ox.y,oz.x+oz.y));
float ka=N>1?1.+uSplit.y*a1*(2.*hash(cell*7.3+ia*.37+.11)-1.):1.;
float h=D.x*ka*(N==4?1.+uSplit.y*a2*(2.*hash(cell*3.1+vec2(ix,iz)*.53+2.7)-1.):1.);
vec3 t0=(vec3(b.x,-1,b.y)-p)/d,t1=(vec3(b.z,h,b.w)-p)/d,tn=min(t0,t1),tf=max(t0,t1);
float n=max(tn.x,max(tn.y,tn.z));
if(n<=min(tf.x,min(tf.y,tf.z))&&n<=tG&&n<best){
best=n;bb=b;bh=h;bv=D.y*ka;face=n==tn.y?1.:n==tn.x?0.:2.;
be=vec4(inked(ix,N,fa,fb),inked(iz,N,fa,fb)).xzyw;
bc=cell+G+ia*(wa+ga)+wa*.5;}}
if(best<1e8){
vec3 P=p+d*best;
if(face==1.)return top(P.xz,cell,D,bb,be,bc,vec3(bv,N>1?a1*(1.-a2):0.,1.-a1));
if(face==0.)return side(P.z-bb.y,bb.w-bb.y,P.z,P.y,bh,be.yw,PZ,uFill.x*uFill.w,1.,cell,D);
return side(P.x-bb.x,bb.z-bb.x,P.x,P.y,bh,be.xz,PX,uFill.x,-1.,cell,D);}}
if(min(tM.x,tM.y)>=tG)break;
if(tM.x<tM.y){cell.x+=st.x;tM.x+=tD.x;}else{cell.y+=st.y;tM.y+=tD.y;}}
return ground((p+d*tG).xz);}

void main(){
vec2 fc=gl_FragCoord.xy;
Z=uView.w;G0=uGrid.z;
PX=vec2(uCamA.x,uCamB.x);PY=vec2(uCamA.y,uCamB.y);PZ=vec2(uCamA.z,uCamB.z);
int n=int(uFx.w);
vec3 c=vec3(0);
for(int i=0;i<4;i++){if(i>=n)break;c+=trace(fc+(n>1?OFF[i]:vec2(0)));}
c/=float(n);
vec2 g=pcg(uvec3(uvec2(fc),uint(uGrain.y)));
float lum=dot(c,vec3(.3,.6,.1));
c+=(g.x+g.y-1.)*uGrain.x*(.35+lum*(1.-lum)*2.6);
o=vec4(clamp(c,0.,1.),1);
}`;
