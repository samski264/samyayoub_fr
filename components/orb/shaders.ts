// Full-screen triangle from gl_VertexID, no buffers.
export const VERT = `#version 300 es
void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1);}`;

// Glass ball on a dark background, raymarched in a unit-radius world with the camera at z = 4.
// Surface: a sphere pushed in and out by gradient-noise fbm, carved by a few dimples.
// Light path: refraction at the hit point, a straight run to the base sphere (the bumps are
// small next to the radius), then refraction out with the relief normal there. The exit is
// done once per wavelength sample, each with its own index, and the samples are summed with
// their hue: that spreads white light into the blue / orange fringes.
// The ball shows a procedural studio behind it, upside down as through a real ball lens:
// a dim ambient dome, a window with mullions and a thin warm strip light.
// uShape: size (share of the half short side), relief, noise frequency, creases (0 = smooth fbm).
// uDetail: octaves, dimples (up to 32, a fraction shrinks the last), dimple radius.
// uCup: rotation of the dimple pattern in view space. Identity leaves the dimples where they are.
// uBack.x: 0..1, sends the dimples to the far side of the ball from the camera: at 1 none is on its
// face, they only show through the glass. One that would turn to the front comes back the same way.
// uBack.y: gathers them there toward the point opposite the camera, 0 = spread over the whole far side.
// uVary: spread of the dimples' radii around .775 of uDetail.z, each way: 0 = all the same.
// uOptics: index of refraction, dispersion (index spread across the spectrum), samples, absorption.
// uLook: reflection, specular, halo, exposure.
// uLight: window angle around the view axis (rad), mullions, softness of the lights.
// uPlace.xy: ball centre offset, as a share of the size.
// uBox: the ball drawn out into a slab facing the camera, by that much each way along x and y: the
// unit sphere swept over that rectangle, so flat faces 2 apart with edges and corners of radius 1.
// 0, 0 = the ball. The relief stays as it is in space; the dimples go as the slab comes.
// Alpha: 1 on the ball, 0 around it (background and halo).
// Drawn at a fraction of the screen resolution: POST blurs and upscales it, and its grain
// hides what the low resolution leaves.
export const ORB = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform float uMorph,uVary;
uniform vec2 uBack,uBox;
uniform mat3 uRot,uCup;
uniform vec4 uShape,uOptics,uLook;
uniform vec3 uDetail,uLight,uTint,uWindow,uWarm,uAmbient,uBg,uPlace;
out vec4 o;

vec3 h3(vec3 p){p=fract(p*vec3(.1031,.103,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx)*2.-1.;}
float gn(vec3 p){vec3 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);
#define G(x,y,z) dot(h3(i+vec3(x,y,z)),f-vec3(x,y,z))
return mix(mix(mix(G(0,0,0),G(1,0,0),u.x),mix(G(0,1,0),G(1,1,0),u.x),u.y),
mix(mix(G(0,0,1),G(1,0,1),u.x),mix(G(0,1,1),G(1,1,1),u.x),u.y),u.z);}

// Relief in [-1, 1]-ish. Creases fold the noise at its zero crossings: rounded lumps, sharp valleys.
float rel(vec3 p){
p=p*uShape.z+vec3(0,uMorph*.7,uMorph);
float s=0.,a=.5,n=0.;
for(int k=0;k<6;k++){if(float(k)>=uDetail.x)break;
float v=gn(p);
s+=a*mix(v,abs(v)*1.6-.35,uShape.w);
n+=a;a*=.5;p=p*2.02+vec3(1.7,9.2,3.1);}
return s/n;}

float smax(float a,float b,float k){float h=clamp(.5+.5*(a-b)/k,0.,1.);return mix(b,a,h)+k*h*(1.-h);}

float map(vec3 p){
vec3 q=uRot*(p-vec3(clamp(p.xy,-uBox,uBox),0));
float d=length(q)-1.;
if(uShape.y>0.)d-=uShape.y*rel(uRot*p);
float nd=uDetail.y*(1.-clamp(max(uBox.x,uBox.y)*3.,0.,1.));
for(int k=0;k<32;k++){if(float(k)>=nd)break;
float f=float(k);
vec3 v=uCup*(transpose(uRot)*normalize(h3(vec3(f*7.3,f*1.9+3.,11.))));
v=normalize(vec3(v.xy,mix(v.z,-abs(v.z)-uBack.y,uBack.x)));
vec3 c=uRot*v;
float r=uDetail.z*(.775+uVary*(2.*fract(sin(f*91.7)*437.5)-1.))*min(nd-f,1.);
d=smax(d,r-length(q-c*(1.+r*.45)),.04);}
return d;}

vec3 nrm(vec3 p){const vec2 k=vec2(1,-1);const float e=.004;
return normalize(k.xyy*map(p+k.xyy*e)+k.yyx*map(p+k.yyx*e)+k.yxy*map(p+k.yxy*e)+k.xxx*map(p+k.xxx*e));}

// Angle between direction angle p and a, wrapped to [0, pi].
float adist(float p,float a){return abs(mod(p-a+3.14159,6.28318)-3.14159);}

// The lights are sectors around the view axis behind the ball: a plane holding the axis stays
// a plane through the ball, so their edges and the mullions fan out from its centre.
vec3 env(vec3 d){
vec3 c=uAmbient*(.15+.85*smoothstep(-.4,.9,d.y));
if(d.z<0.){
float th=atan(length(d.xy),-d.z),ph=atan(d.y,d.x);
float s=uLight.z;
float m=smoothstep(1.+.2*s,.85-.3*s,adist(ph,uLight.x))*smoothstep(.08,.3+.3*s,th)*smoothstep(1.2,.8-.2*s,th);
float g=fract((ph-uLight.x)/2.*uLight.y+.5);
m*=1.-(.85-.4*s)*(1.-smoothstep(0.,.06+.3*s,min(g,1.-g)));
c+=uWindow*m*(.55+.45*smoothstep(.2,1.,th));
float w=adist(ph,uLight.x-.65);
c+=uWarm*(smoothstep(.04+.08*s,0.,w)+.2*smoothstep(.3,0.,w))*smoothstep(.1,.35+.2*s,th);}
return c;}

// Hue from red (0) to violet (1).
vec3 hue(float s){return clamp(abs(mod(s*4.5+vec3(0,4,2),6.)-3.)-1.,0.,1.);}

void main(){
vec2 uv=(2.*(gl_FragCoord.xy-uPlace.xy*uResolution)-uResolution)/min(uResolution.x,uResolution.y);
vec3 ro=vec3(0,0,4),rd=normalize(vec3(uv,-uShape.x*3.873));
vec3 col=uBg;
float cov=0.;
// Halo: falls off with the distance from the ray to the centre, outside the ball.
// The centre nearest to the ray, of those the slab is swept from.
vec3 rc=ro-vec3(clamp((ro-rd*(ro.z/rd.z)).xy,-uBox,uBox),0);
float dl=length(cross(rc,rd));
col+=uLook.z*(uAmbient*.5+uWindow*.08)*exp(-max(dl-1.,0.)*18.);
float R=1.+uShape.y*.8+.02,b=dot(rc,rd),h=b*b-dot(rc,rc)+R*R;
float t=-b-sqrt(max(h,0.)),t1=-b+sqrt(max(h,0.));
if(uBox.x+uBox.y>0.){
// The slab's bounding box.
vec3 B=vec3(uBox+R,R),ia=(-B-ro)/rd,ib=(B-ro)/rd,lo=min(ia,ib),hi=max(ia,ib);
t=max(max(lo.x,lo.y),lo.z);t1=min(min(hi.x,hi.y),hi.z);h=t1-t;}
if(h>0.){
bool hit=false;
for(int i=0;i<56;i++){float d=map(ro+rd*t);if(d<2e-3){hit=true;break;}t+=d*.8;if(t>t1)break;}
if(hit){
cov=1.;
vec3 p=ro+rd*t,n=nrm(p);
float ior=uOptics.x;
vec3 ri=refract(rd,n,1./ior);
// Out of the sphere around the centre nearest to p, then around the one nearest to that way out.
vec3 pc=p-vec3(clamp(p.xy,-uBox,uBox),0);
float bb=dot(pc,ri),th=-bb+sqrt(max(bb*bb-dot(pc,pc)+1.,0.));
pc=p-vec3(clamp((p+ri*th).xy,-uBox,uBox),0);
bb=dot(pc,ri);th=-bb+sqrt(max(bb*bb-dot(pc,pc)+1.,0.));
vec3 n2=nrm(p+ri*th);
vec3 acc=vec3(0),ws=vec3(0);
int S=int(uOptics.z);
for(int k=0;k<16;k++){if(k>=S)break;
float s=S>1?float(k)/float(S-1):.5;
vec3 w=S>2?hue(s):vec3(1);
float e=ior+uOptics.y*(s-.5);
vec3 r1=refract(rd,n,1./e),r2=refract(r1,-n2,e);
acc+=w*(dot(r2,r2)<.5?env(reflect(r1,-n2))*.5:env(r2));
ws+=w;}
vec3 refr=acc/max(ws,1e-3)*exp(-th*uOptics.w*(1.-uTint));
float F0=pow((ior-1.)/(ior+1.),2.),F=F0+(1.-F0)*pow(1.-max(dot(-rd,n),0.),5.);
vec3 rf=reflect(rd,n);
float sp=pow(max(dot(rf,normalize(vec3(-.5,.8,.6))),0.),80.)*uLook.y;
col=mix(refr,env(rf)*uLook.x,F)+sp;
col+=uLook.z*uAmbient*pow(1.-max(dot(-rd,n),0.),3.)*.6;}}
col=1.-exp(-col*uLook.w);
col=pow(col,vec3(1./2.2));
o=vec4(col,cov);
}`;

// Separable gaussian, 9 taps in 5 bilinear fetches. uDir: one tap step, in UV.
export const BLUR = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uResolution,uDir;
out vec4 o;
void main(){
vec2 uv=gl_FragCoord.xy/uResolution;
o=texture(uTex,uv)*.227
+(texture(uTex,uv+uDir*1.385)+texture(uTex,uv-uDir*1.385))*.316
+(texture(uTex,uv+uDir*3.231)+texture(uTex,uv-uDir*3.231))*.07;
}`;

// Full-resolution composite of the low-resolution ball: sharp and blurred mixed, the blurred
// copy added again as glow, red and blue pulled apart towards the edges as by a cheap lens,
// then grain: a new pcg hash per grain cell and frame, triangular so it reads as film rather
// than static, stronger in the midtones and still visible in the blacks.
// On top, the tiles of the glass lab's mosaic: one sample per square tile, each lit from the top
// left, with a grid line about 2 px wide. Both scale the tile's own colour, so they add no tint
// and vanish on black; a negative line darkens the gaps instead, like a LED screen.
// Last, the image is screened over the ground gradient: its black lets the gradient through.
// With uBehind, the ball itself (the scene's alpha) stays opaque in front of the gradient.
// uPost: blur mix, glow, aberration, grain. uGrain: grain cell size (px), frame.
// uMosaic: tile side in px (0 = off), pixelation (0 = smooth, 1 = flat tiles), grid line, tile relief.
// The mosaic's lattice: mosaic() takes a pixel to the mosaic's own space, where the tiles are
// squares of that side. Far from uLatC.xy that is a linear map M, which makes parallelograms of
// them on screen, of the same area; near it, it is uLatP, the nearest map that keeps them upright
// squares. In between, from radius r0 to r1, it is exp(t·uLat)·uLatP, with uLat = log(M·uLatP⁻¹)
// and t easing from 0 to 1 with log r: the grid twists from one to the other, and never folds.
// uLatC.zw: where uLatC.xy lands. uTwist: log r0, log r1 (r1 <= r0 = M everywhere), then δ and
// the kind of uLat for its exponential: uLat² = -δ² (kind 1) or δ² (kind -1).
// uHeatO: tile of the heat's first texel.
// uPlace: ball offset (share of the size, for the aberration centre), mirror (1 = flipped left to right).
// uGround: up to 8 stops, colour (sRGB) and position from the top; uGrounds: their count, 0 = none.
// uBend: the gradient's edges sink by uBend × (distance from the centre, in screen heights)².
// uRise: the gradient taken tile by tile rather than pixel by pixel, one colour per tile, each tile
// shifted along it: by up to ±uRise.x / 2 screen heights of its own, and ±uRise.y / 2 shared by its
// column of uRise.z tiles (and, for 40 % of it, by three such columns). 0, 0 = the smooth gradient.
// uHeat: one texel per tile, lit around the pointer (0..1), raised to at least uGridLight.a.
// uGrid: line strength, line light, reveal (pixelation taken off), tile relief, each added at full heat.
// uGridLight.rgb: colour of that line light (sRGB).
// uWarp: pointer, width σ and strength a of the push, in the mosaic's space. Each tile stays a square: its centre,
// at t from the pointer, moves out to t·(1 + g), g = a·exp(-|t|²/2σ²), and its side follows the room
// left there, the smaller of the radial and the tangential stretch. So the tiles at the pointer are
// 1 + a times as big, those around shrink to make room, and past ~4σ the grid is untouched.
// Where no square is left, the gap reads as grid line.
// With a below 0, the tiles split instead, into 2^L × 2^L squares on the same grid with the same
// lines: L = round(-a·exp(-|t|²/2σ²)), t from the pointer to the tile's centre.
// uMeshOn: light on (x), its grain (y), share of the ball kept in front of the gradient (z). On, the
// gradient's last colour gives way to mesh-light.glsl of samy.pen, opaque, over that colour as its
// paper (see MeshLight): its colours, each pulled to a point near the centre, weighted by inverse
// distance over a folded plane and laid on the paper as far as their reach.
// uMeshCol: tint, cold, shade, light, warm. uMeshShape: strength, warm share, sharpness, reach.
// uMeshPlace: scale, folds, centre (shares of the width and of the height from the bottom).
// The ball takes part in the light: uBall, its centre (px, not mirrored) and radius (px), then its
// fusion (0..1, only where the light has come): the ball turns into the light seen through it,
// swollen as by a drop of the same matter, barely shaded by its own light, with a little of its
// highlights screened on top. uBallBox: how far it is drawn out into a slab, each way (px).
// uBallLens: swell of the light in its middle, the light stretched out from it at its edge and
// around it (in radii), and the ball's own glow of tint in the light, as one more of its colours.
// uBallEdge: drawn out into a slab, how much of its image gives way to a sharp outline (1 = all),
// and the light of that outline; then how much the ball melts into the glass card uCard (centre and
// half size, px; uCardR its corner radius): their outlines join as two drops do, over that share
// of the ball's radius, and the ball's rim runs on along the card's edge instead of crossing it.
// uMerge: how much the slab's outline lies on a card's, whose own outline it then gives way to.
// COPY (POST_COPY): the image for a glass that blurs it far past its detail, drawn in uRect (x, y
// from the bottom, width, height, in target px) over uPage; uResolution stays the orb canvas's.
// No grain, aberration, pixelation, tile relief nor size change; the grid lines averaged over each tile.
export const POST = `#version 300 es
precision highp float;
uniform sampler2D uScene,uBlur,uHeat;
uniform vec2 uResolution,uGrain;
uniform vec4 uPost,uMosaic,uGround[8],uGrid,uGridLight,uWarp,uRect,uLatC,uTwist,uMeshShape,uMeshPlace;
uniform vec3 uMeshCol[5],uMeshOn,uBallLens,uBallEdge;
uniform vec4 uBall,uCard;
uniform float uCardR,uMerge;
uniform vec2 uHeatO,uBallBox;
uniform mat2 uLat,uLatP;
uniform vec3 uPlace,uPage;
uniform int uGrounds;
uniform vec3 uBend;
uniform float uBehind;
uniform vec3 uRise;
out vec4 o;
vec2 pcg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;
v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return vec2(v.xy)/4294967295.;}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec4 at(vec2 uv){vec4 a=texture(uScene,uv),b=texture(uBlur,uv);return vec4(mix(a.rgb,b.rgb,uPost.x)+b.rgb*uPost.y,mix(a.a,b.a,uPost.x));}
// Pixel p in the mosaic's space, and J, how that moves with p.
vec2 mosaic(vec2 p,out mat2 J){
vec2 d=p-uLatC.xy;
float r=max(length(d),1e-3),t=1.,dt=0.;
if(uTwist.y>uTwist.x){
float l=clamp((log(r)-uTwist.x)/(uTwist.y-uTwist.x),0.,1.);
t=l*l*(3.-2.*l);dt=6.*l*(1.-l)/(uTwist.y-uTwist.x);}
float a=t*uTwist.z;
mat2 G=mat2(1)+t*uLat;
if(uTwist.z>1e-4)G=uTwist.w>0.?cos(a)*mat2(1)+sin(a)/uTwist.z*uLat:cosh(a)*mat2(1)+sinh(a)/uTwist.z*uLat;
vec2 g=G*(uLatP*d);
J=G*uLatP+outerProduct(uLat*g,d)*(dt/(r*r));
return g+uLatC.zw;}
// Tile i of the grid once pushed: centre and half side, in the mosaic's space.
vec3 tile(vec2 i,float s){
vec2 t=(i+.5)*s-uWarp.xy;
float r2=dot(t,t)/(uWarp.z*uWarp.z),g=uWarp.w*exp(-.5*r2);
return vec3(uWarp.xy+t*(1.+g),.5*s*min(1.+g*(1.-r2),1.+g));}
vec3 ground(float y){
vec3 g=uGround[0].rgb;
for(int i=1;i<8;i++){if(i>=uGrounds)break;
g=mix(g,uGround[i].rgb,clamp((y-uGround[i-1].a)/max(uGround[i].a-uGround[i-1].a,1e-4),0.,1.));}
return g;}
// How far y is into the gradient's last colour.
float landed(float y){
if(uGrounds<2)return 1.;
float a=uGround[uGrounds-2].a;
return clamp((y-a)/max(uGround[uGrounds-1].a-a,1e-4),0.,1.);}
// How much the ball, drawn out into a slab, has given way to its outline (see uBallEdge).
float tw=0.;
// The light at pixel p, and how much its colours cover the paper.
vec4 meshLight(vec2 p,vec3 paper){
vec2 A=vec2(uResolution.x/uResolution.y,1),ct=uMeshPlace.zw*A;
p=p/uResolution*A;
float sc=uMeshPlace.x,k=uMeshPlace.y*sc,e=uMeshShape.z,tot=0.;
vec2 q=(p-ct)/sc;
p+=k*.09*vec2(sin(q.y*4.2+1.3),sin(q.x*3.4+.6))+k*.04*vec2(sin(q.y*8.1+2.),sin(q.x*7.3+4.));
vec2 O[6]=vec2[](vec2(0),vec2(.24,.16),vec2(-.16,.22),vec2(.1,.42),vec2(-.03,.13),vec2(.32,.5));
float K[6]=float[](1.,.8,.7,.7,.3,uMeshShape.y);
vec3 C[6]=vec3[](uMeshCol[0],uMeshCol[1],uMeshCol[2],uMeshCol[3],paper,uMeshCol[4]);
vec3 acc=vec3(0);
for(int i=0;i<6;i++){vec2 d=p-ct-O[i]*sc;float w=K[i]/pow(dot(d,d)+.003,e);acc+=C[i]*w;tot+=w;}
// The ball's glow, as wide as the ball.
vec2 d=p-uBall.xy/uResolution*A;
float rb=uBall.z/uResolution.y,w=uBallLens.z*(1.-tw)/pow(dot(d,d)+.5*rb*rb,e);
acc+=uMeshCol[0]*w;tot+=w;
float s=tot/(tot+1./pow(uMeshShape.w*uMeshShape.w*sc*sc,e));
s=s*s*(3.-2.*s)*uMeshShape.x;
return vec4(mix(paper,acc/tot,s),s);}
// Where the light seen at p comes from, through and around the ball; l: distance from the ball's
// edge inwards, in radii (> 0 inside).
vec2 lens(vec2 p,out float l){
vec2 D=p-uBall.xy,Q=D-clamp(D,-uBallBox,uBallBox);
float r=max(uBall.z,1.),q=length(Q)/r;
l=1.-q;
vec2 n=Q/max(length(Q),1e-3);
// As a slab, it bends the light much less, and only along its edges.
float k=1.-.75*tw;
// One material with the light around it: the bend is the same on both sides of its edge, and
// swells towards its middle.
if(q<1.)return p-Q*(uBallLens.y+uBallLens.x*(1.-q*q))*k;
return p-n*r*uBallLens.y*exp(-(q-1.)*2.5)*k;}
void main(){
vec2 fc=gl_FragCoord.xy;
#ifdef COPY
fc=(fc-uRect.xy)/uRect.zw;
if(fc!=clamp(fc,0.,1.)){o=vec4(uPage,1);return;}
fc*=uResolution;
#endif
vec2 px=fc;
px.x=mix(px.x,uResolution.x-px.x,uPlace.z);
vec2 uv=px/uResolution;
float k=1.,jit=0.;
vec3 lit=vec3(0);
vec2 gp=fc;
if(uMosaic.x>0.){
float s=uMosaic.x;
mat2 J;
vec2 m=mosaic(px,J);
#ifdef COPY
// Share of the tile within the ~1.5 px of line along its edges.
float h=max(texelFetch(uHeat,ivec2(max(floor(m/s)-uHeatO,0.)),0).r,uGridLight.a),g=max(1.-1.5/s,0.),line=1.-g*g;
#else
vec2 n=floor(m/s),a=n*s,b=a+s,u=m-uWarp.xy;
if(uWarp.w<0.){
vec2 t=a+.5*s-uWarp.xy;
float ss=s*exp2(-floor(-uWarp.w*exp(-.5*dot(t,t)/(uWarp.z*uWarp.z))+.5));
a=floor(m/ss)*ss;
b=a+ss;}
else if(uWarp.w>0.&&dot(u,u)<16.*uWarp.z*uWarp.z){
// Where m sat before the push, by fixed point along the ray from the pointer; then the nearest
// of the squares around that tile, in units of their half side.
float p=length(u),r=p,best=1e9;
for(int i=0;i<6;i++)r=p/(1.+uWarp.w*exp(-.5*r*r/(uWarp.z*uWarp.z)));
vec2 n0=floor((uWarp.xy+u*(p>0.?r/p:1.))/s);
for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
vec3 q=tile(n0+vec2(i,j),s);
vec2 dd=abs(m-q.xy)/q.z;
if(max(dd.x,dd.y)<best){best=max(dd.x,dd.y);n=n0+vec2(i,j);a=q.xy-q.z;b=q.xy+q.z;}}}
// From the mosaic's space back to px; e: px to the tile's edges, across them.
mat2 I=inverse(J);
vec2 f=clamp((m-a)/(b-a),0.,1.),e=max(min(m-a,b-m),0.)*abs(determinant(I))/vec2(length(I[1]),length(I[0]));
float h=max(texelFetch(uHeat,ivec2(max(n-uHeatO,0.)),0).r,uGridLight.a);
float line=1.-smoothstep(0.,1.5,min(e.x,e.y));
uv=mix(uv,(px+I*((a+b)*.5-m))/uResolution,clamp(uMosaic.y-uGrid.z*h,0.,1.));
k=1.+(uMosaic.w+uGrid.w*h)*.12*(f.y-f.x);
if(uRise.x+uRise.y>0.){
float cw=max(uRise.z,1.);
gp=px+I*((a+b)*.5-m);
jit=uRise.x*(h2(n)-.5)+uRise.y*(.6*h2(vec2(floor(n.x/cw),7.))+.4*h2(vec2(floor(n.x/(cw*3.)),71.))-.5);}
#endif
k*=max(1.+(uMosaic.z+uGrid.x*h)*2.*line,0.);
lit=uGridLight.rgb*uGrid.y*h*line;}
#ifdef COPY
vec4 mid=at(uv);
vec3 c=mid.rgb*k+lit;
#else
vec2 d=(uv-.5-uPlace.xy)*uPost.z*.02;
vec4 mid=at(uv);
vec3 c=vec3(at(uv+d).r,mid.g,at(uv-d).b)*k+lit;
vec2 n=pcg(uvec3(uvec2(gl_FragCoord.xy/uGrain.x),uint(uGrain.y)));
float l=dot(c,vec3(.3,.6,.1));
c+=(n.x+n.y-1.)*uPost.w*(.35+l*(1.-l)*2.6);
#endif
c=clamp(c,0.,1.);
// The arch: bend (x) × |distance from its top (z, a share of the width off the centre)|^shape (y).
float dx=abs(gp.x-(.5+uBend.z)*uResolution.x)/uResolution.y;
if(uGrounds>0){
float y=1.-gp.y/uResolution.y-uBend.x*pow(dx,uBend.y)+jit;
vec3 g=1.-(1.-c)*(1.-ground(y));
float a=mid.a*uBehind*uMeshOn.z;
if(uMeshOn.x>0.){
float l,ld=landed(y);
tw=smoothstep(0.,1.,max(uBallBox.x,uBallBox.y)/max(uBall.z,1.))*uBallEdge.x;
vec4 L=meshLight(lens(fc,l),uGround[uGrounds-1].rgb);
#ifndef COPY
L.rgb+=(h2(gl_FragCoord.xy)-.5)*(1./255.+uMeshOn.y*L.a);
#endif
g=mix(g,L.rgb,ld);
float lb=dot(c,vec3(.3,.6,.1));
vec3 hl=clamp((c-.72)/.28,0.,1.),bub=1.-(1.-L.rgb*(.9+.14*lb))*(1.-hl*.3);
// Fresnel: the rim catches a little more light than the middle.
// With a glass card by it, the ball's outline is the two's together: the card, within reach of
// the ball, joined to it by a smooth union.
float r=max(uBall.z,1.),lu=l,on=uCard.z>0.?uBallEdge.z*(1.-tw):0.;
if(on>0.){
vec2 qd=abs(fc-uCard.xy)-uCard.zw+uCardR;
float sb=-l*r,sc=max(length(max(qd,0.))+min(max(qd.x,qd.y),0.)-uCardR,sb-r*.9);
float kk=on*r,h=clamp(.5+.5*(sc-sb)/kk,0.,1.),su=mix(sc,sb,h)-kk*h*(1.-h),sf=.08*r+1.;
lu=-su/r;
a=max(a,smoothstep(sf,-sf,su)*uBall.w*ld*uBehind*uMeshOn.z);}
bub+=(1.-bub)*.16*pow(1.-clamp(lu,0.,1.),5.);
c=mix(c,bub,uBall.w*ld);
// Drawn out around a card, it gives way to the slab drawn here, sharp: the light behind it, bent
// by its edges, with a line of light about 1.5 px wide along its outline.
float e=l*max(uBall.z,1.);
vec3 slab=g+(1.-g)*uBallEdge.y*(1.-uMerge)*exp(-e*e*.5);
c=mix(c,slab,tw);
a=mix(a,clamp(e+.5,0.,1.)*uBehind*uMeshOn.z,tw);}
c=mix(g,c,a);}
o=vec4(c,1);
}`;

export const POST_COPY = POST.replace("\n", "\n#define COPY\n");
