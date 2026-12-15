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
// uDetail: octaves, dimples (up to 16, a fraction shrinks the last), dimple radius.
// uCup: rotation of the dimple pattern in view space. Identity leaves the dimples where they are.
// uOptics: index of refraction, dispersion (index spread across the spectrum), samples, absorption.
// uLook: reflection, specular, halo, exposure.
// uLight: window angle around the view axis (rad), mullions, softness of the lights.
// uPlace.xy: ball centre offset, as a share of the size.
// Drawn at a fraction of the screen resolution: POST blurs and upscales it, and its grain
// hides what the low resolution leaves.
export const ORB = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform float uMorph;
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
vec3 q=uRot*p;
float d=length(q)-1.;
if(uShape.y>0.)d-=uShape.y*rel(q);
for(int k=0;k<16;k++){if(float(k)>=uDetail.y)break;
float f=float(k);
vec3 c=uRot*(uCup*(transpose(uRot)*normalize(h3(vec3(f*7.3,f*1.9+3.,11.)))));
float r=uDetail.z*(.55+.45*fract(sin(f*91.7)*437.5))*min(uDetail.y-f,1.);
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
// Halo: falls off with the distance from the ray to the centre, outside the ball.
float dl=length(cross(ro,rd));
col+=uLook.z*(uAmbient*.5+uWindow*.08)*exp(-max(dl-1.,0.)*18.);
float R=1.+uShape.y*.8+.02,b=dot(ro,rd),h=b*b-dot(ro,ro)+R*R;
if(h>0.){
float t=-b-sqrt(h),t1=-b+sqrt(h);
bool hit=false;
for(int i=0;i<56;i++){float d=map(ro+rd*t);if(d<2e-3){hit=true;break;}t+=d*.8;if(t>t1)break;}
if(hit){
vec3 p=ro+rd*t,n=nrm(p);
float ior=uOptics.x;
vec3 ri=refract(rd,n,1./ior);
float bb=dot(p,ri),th=-bb+sqrt(max(bb*bb-dot(p,p)+1.,0.));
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
o=vec4(col,1);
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
// uPost: blur mix, glow, aberration, grain. uGrain: grain cell size (px), frame.
// uMosaic: tile side in px (0 = off), pixelation (0 = smooth, 1 = flat tiles), grid line, tile relief.
// uLat, uLatO: the mosaic's lattice. m = uLat × (px - uLatO.xy) is the pixel in the mosaic's own
// space, where the tiles are squares of that side; on screen they are the parallelograms uLat's
// inverse makes of them, of the same area. uLatO.zw: tile of the heat's first texel.
// uPlace: ball offset (share of the size, for the aberration centre), mirror (1 = flipped left to right).
// uGround: up to 8 stops, colour (sRGB) and position from the top; uGrounds: their count, 0 = none.
// uBend: the gradient's edges sink by uBend × (distance from the centre, in screen heights)².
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
// COPY (POST_COPY): the image for a glass that blurs it far past its detail, drawn in uRect (x, y
// from the bottom, width, height, in target px) over uPage; uResolution stays the orb canvas's.
// No grain, aberration, pixelation, tile relief nor size change; the grid lines averaged over each tile.
export const POST = `#version 300 es
precision highp float;
uniform sampler2D uScene,uBlur,uHeat;
uniform vec2 uResolution,uGrain;
uniform vec4 uPost,uMosaic,uGround[8],uGrid,uGridLight,uWarp,uRect,uLatO;
uniform mat2 uLat;
uniform vec3 uPlace,uPage;
uniform int uGrounds;
uniform float uBend;
out vec4 o;
vec2 pcg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;
v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return vec2(v.xy)/4294967295.;}
vec3 at(vec2 uv){vec3 a=texture(uScene,uv).rgb,b=texture(uBlur,uv).rgb;return mix(a,b,uPost.x)+b*uPost.y;}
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
float k=1.;
vec3 lit=vec3(0);
if(uMosaic.x>0.){
float s=uMosaic.x;
vec2 m=uLat*(px-uLatO.xy);
#ifdef COPY
// Share of the tile within the ~1.5 px of line along its edges.
float h=max(texelFetch(uHeat,ivec2(max(floor(m/s)-uLatO.zw,0.)),0).r,uGridLight.a),g=max(1.-1.5/s,0.),line=1.-g*g;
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
mat2 I=inverse(uLat);
vec2 f=clamp((m-a)/(b-a),0.,1.),e=max(min(m-a,b-m),0.)*abs(determinant(I))/vec2(length(I[1]),length(I[0]));
float h=max(texelFetch(uHeat,ivec2(max(n-uLatO.zw,0.)),0).r,uGridLight.a);
float line=1.-smoothstep(0.,1.5,min(e.x,e.y));
uv=mix(uv,(uLatO.xy+I*((a+b)*.5))/uResolution,clamp(uMosaic.y-uGrid.z*h,0.,1.));
k=1.+(uMosaic.w+uGrid.w*h)*.12*(f.y-f.x);
#endif
k*=max(1.+(uMosaic.z+uGrid.x*h)*2.*line,0.);
lit=uGridLight.rgb*uGrid.y*h*line;}
#ifdef COPY
vec3 c=at(uv)*k+lit;
#else
vec2 d=(uv-.5-uPlace.xy)*uPost.z*.02;
vec3 c=vec3(at(uv+d).r,at(uv).g,at(uv-d).b)*k+lit;
vec2 n=pcg(uvec3(uvec2(gl_FragCoord.xy/uGrain.x),uint(uGrain.y)));
float l=dot(c,vec3(.3,.6,.1));
c+=(n.x+n.y-1.)*uPost.w*(.35+l*(1.-l)*2.6);
#endif
c=clamp(c,0.,1.);
float dx=(fc.x-.5*uResolution.x)/uResolution.y;
if(uGrounds>0)c=1.-(1.-c)*(1.-ground(1.-fc.y/uResolution.y-uBend*dx*dx));
o=vec4(c,1);
}`;

export const POST_COPY = POST.replace("\n", "\n#define COPY\n");
