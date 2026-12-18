const HEAD = `#version 300 es
precision highp float;
uniform float uTime,uScroll;
uniform vec2 uResolution;
out vec4 o;
`;

// Full-screen triangle from gl_VertexID, no buffers.
export const VERT = `#version 300 es
void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1);}`;

// Placeholder background: slow, low-frequency monochrome noise.
// Anchored to the document (half-speed parallax) so it scrolls with the page.
export const BG_NOISE = `${HEAD}
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);
return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){
vec2 p=(gl_FragCoord.xy-vec2(0,uScroll*.5))/uResolution.y*2.5;
float t=uTime*.05;
float v=n(p+vec2(t,-t))*.6+n(p*2.1-t)*.3+n(p*4.3+t)*.1;
o=vec4(vec3(mix(.3,.96,smoothstep(.25,.8,v))),1);
}`;

// Cloud noise, built once on the GPU into a tileable 64³ 3D texture, one slice per draw.
// r: Perlin-Worley (value fbm mixed with inverted Worley fbm): round billows with variety.
// g: finer inverted Worley fbm, to erode the billows' edges.
export const NOISE3D = `#version 300 es
precision highp float;
uniform float uZ;
out vec4 o;
vec3 r3(vec3 p){return fract(sin(vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))))*43758.5453);}
#define V(a,b,c) r3(mod(i+vec3(a,b,c),P)).x
float vn(vec3 p,float P){p*=P;vec3 i=floor(p),f=fract(p);f*=f*(3.-2.*f);
return mix(mix(mix(V(0,0,0),V(1,0,0),f.x),mix(V(0,1,0),V(1,1,0),f.x),f.y),mix(mix(V(0,0,1),V(1,0,1),f.x),mix(V(0,1,1),V(1,1,1),f.x),f.y),f.z);}
float wn(vec3 p,float P){p*=P;vec3 i=floor(p),f=fract(p);float d=1.;
for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z),r=g+r3(mod(i+g,P))-f;d=min(d,dot(r,r));}
// Hemispherical profile: round domes rather than cones.
return sqrt(max(0.,1.-d));}
void main(){
vec3 p=vec3(gl_FragCoord.xy/64.,uZ);
float pf=(vn(p,4.)*.5+vn(p,8.)*.25+vn(p,16.)*.125)/.875;
float wf=wn(p,4.)*.625+wn(p,8.)*.25+wn(p,16.)*.125;
// Both fbms sit in a narrow band: stretched to 0..1 (2nd to 98th percentile).
o=vec4(clamp((pf*.3+wf*.7-.56)/.3,0.,1.),clamp(((wn(p,8.)*.625+wn(p,16.)*.25+wn(p,32.)*.125)-.6)/.38,0.,1.),0,1);
}`;

// Sea of clouds, raymarched at reduced resolution into a premultiplied texture.
// World: the cloud layer spans y from -thickness to 0; the camera looks along +z, its rays through
// the screen (horizon at uCloud.y, in viewport heights). Below the camera the billow tops are
// the sea; with the camera inside the layer, the tallest tops rise above the horizon.
// Density: base noise against a threshold that drops with depth, so the tops are round billows
// and the inside is solid; the detail noise erodes the edges. Light: two samples towards the sun,
// Beer-Lambert, plus brighter tops. Far clouds fade (haze).
// uCloud: size (world units per noise tile), horizon, coverage, density.
// uCloudShape: steps, thickness, camera height (in thicknesses, < 0 inside the layer), parallax.
// uLight: absorption, sun direction. uVol: erosion, haze.
export const CLOUD_MARCH = `${HEAD}
precision highp sampler3D;
uniform sampler3D uNoise;
uniform vec4 uCloud,uCloudShape,uLight;
uniform vec2 uWind,uVol;
uniform vec3 uCloudColor,uCloudShadow;
float T,L;
vec3 W;
// L: mip level, from the step length, so far (long) steps read blurred noise instead of aliasing.
float D(vec3 p,bool fine){
vec3 q=p/uCloud.x+W;
// The threshold drops with depth: each Worley cell becomes a dome, its top at its noise value.
float g=clamp(-p.y/T,0.,1.),d=clamp((textureLod(uNoise,q,L).r-1.+1.3*g+(uCloud.z-.5)*.6)*1.5,0.,1.);
if(fine&&d>0.&&L<2.){float e=(1.-textureLod(uNoise,q*2.7,L+1.4).g)*uVol.x*.5*(1.-L*.5);d=clamp((d-e)/(1.-e),0.,1.);}
return d;
}
void main(){
vec2 c=gl_FragCoord.xy,u=(c-vec2(.5*uResolution.x,uScroll*uCloudShape.w))/uResolution.y;
T=uCloudShape.y;
W=vec3(uWind.x,0,uWind.y)*uTime*.02;
o=vec4(0);
vec3 rd=normalize(vec3(u.x,u.y-uCloud.y,1.3));
rd.y=rd.y<0.?min(rd.y,-1e-4):max(rd.y,1e-4);
float cam=uCloudShape.z*T,a0=-cam/rd.y,a1=(-T-cam)/rd.y,t0=max(min(a0,a1),0.),t1=min(max(a0,a1),30.);
if(t1<=t0)return;
int N=int(uCloudShape.x);
float n=float(N),k=log((t1+.3)/(t0+.3))/n,j=fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453),tr=1.,ls=T*.15;
vec3 col=vec3(0),ro=vec3(0,cam,0);
// Steps growing with the distance (geometric, offset so they start finite at the camera).
for(int i=0;i<64;i++){
if(i>=N||tr<.02)break;
float t=(t0+.3)*exp(k*(float(i)+j))-.3,dt=(t+.3)*k;
L=max(0.,log2(dt*64./uCloud.x)-1.);
vec3 p=ro+rd*t;
float d=D(p,true);
if(d>0.){
float lt=exp(-(D(p+uLight.yzw*ls,false)+D(p+uLight.yzw*ls*2.5,false))*uLight.x*1.5);
// Valleys between billows get less sky light: shade with depth, so tops are white.
vec3 cc=mix(uCloudShadow,uCloudColor,lt*(.3+.7*smoothstep(.5,.05,-p.y/T)));
float a=(1.-exp(-d*dt*uCloud.w))*exp(-t*uVol.y*.15);
col+=tr*a*cc;
tr*=1.-a;
}
}
o=vec4(col,1.-tr);
}`;

// Night sky under the marched clouds (uTex, premultiplied, upscaled). Horizon at uCloud.y.
// Sky: uSkyTop above, uSkyMid at the horizon, uSkyBottom below it, behind the clouds.
// uCloudShape.w: parallax. uCloudFade: opacity, fade towards the bottom. uStars: density, brightness.
export const BG_CLOUDS = `${HEAD}
uniform sampler2D uTex;
uniform vec4 uCloud,uCloudShape;
uniform vec2 uCloudFade,uStars;
uniform vec3 uSkyTop,uSkyMid,uSkyBottom;
float h(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
vec2 c=gl_FragCoord.xy,u=(c-vec2(0,uScroll*uCloudShape.w))/uResolution.y;
float H=uCloud.y;
vec3 sky=mix(uSkyMid,uSkyTop,smoothstep(H,H+.55,u.y));
sky=mix(uSkyBottom,sky,smoothstep(H-.5,H,u.y));
// Stars: at most one per cell, about 1.5 device px, twinkling with the background speed.
vec2 g=u*80.,i=floor(g);
float r=h(i+71.),st=0.;
if(r<uStars.x*.25){
vec2 e=(g-i-.1-vec2(h(i+3.1),h(i+5.7))*.8)*uResolution.y/80.;
st=uStars.y*h(i+9.3)*max(0.,1.-length(e)/1.5)*(.65+.35*sin(uTime*2.+r*400.))*smoothstep(H-.05,H+.25,u.y);
}
vec4 cl=texture(uTex,c/uResolution)*uCloudFade.x*(1.-uCloudFade.y*(1.-smoothstep(0.,H,u.y)));
// Dither: the gradients are smooth enough to band in 8 bits.
o=vec4((sky+st)*(1.-cl.a)+cl.rgb+(h(c)-.5)/255.,1);
}`;

// Mosaic: a mesh gradient sampled once per square tile, like a low-res screen of light.
// The gradient is two domain-warped fbm fields blending four colours bilinearly
// (a: A→B and C→D, b: AB→CD), so it is infinite and can scroll with the page.
// uMesh: tiles per viewport height, pixelation (0 = smooth, 1 = flat tiles), grid line, tile relief.
// uMeshShape: gradient size (viewport heights), contrast, parallax, vignette.
export const BG_MESH = `${HEAD}
uniform vec4 uMesh,uMeshShape;
uniform vec3 uMeshA,uMeshB,uMeshC,uMeshD;
float h(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);
return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){return n(p)*.6+n(p*2.03+17.)*.3+n(p*4.1-9.)*.1;}
void main(){
vec2 c=gl_FragCoord.xy,p=(c-vec2(0,uScroll*uMeshShape.z))/uResolution.y;
float s=1./uMesh.x,t=uTime*.04,k=mix(.45,.06,uMeshShape.y);
vec2 g=p/s,f=fract(g),q=mix(p,(floor(g)+.5)*s,uMesh.y)*1.5/uMeshShape.x;
q+=(vec2(fbm(q+vec2(t,0)),fbm(q+vec2(5.2,1.3)-t))-.5)*1.6;
float a=smoothstep(.5-k,.5+k,fbm(q+vec2(0,t))),b=smoothstep(.5-k,.5+k,fbm(q*.8+vec2(8.3,2.8)-t*.7));
vec3 col=mix(mix(uMeshA,uMeshB,a),mix(uMeshC,uMeshD,a),b);
// Each tile lit from the top left; grid lines about 2 device px wide, antialiased.
col*=1.+uMesh.w*.12*(f.y-f.x);
vec2 e=min(f,1.-f)*uResolution.y*s;
col+=(1.-col)*uMesh.z*(1.-smoothstep(0.,1.5,min(e.x,e.y)));
vec2 u=c/uResolution-.5;
col*=1.-uMeshShape.w*dot(u,u)*1.6;
o=vec4(col+(h(c)-.5)/255.,1);
}`;

const POST = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uResolution,uDir;
out vec4 o;
#define T(d) texture(uTex,uv+(d)*t)
void main(){
vec2 uv=gl_FragCoord.xy/uResolution,t=1./vec2(textureSize(uTex,0));
`;

// 1/4 downsample: four bilinear taps cover the 4x4 source block.
export const DOWN = `${POST}o=(T(vec2(-1))+T(vec2(1))+T(vec2(-1,1))+T(vec2(1,-1)))*.25;}`;

// 9-tap gaussian in 5 linear lookups; uDir is the direction scaled by the blur radius.
export const BLUR = `${POST}o=T(0.)*.227027+(T(uDir*1.384615)+T(-uDir*1.384615))*.316216+(T(uDir*3.230769)+T(-uDir*3.230769))*.07027;}`;

// Unit quad sized to the panel's layout box, then projected with its computed CSS transform.
// All in CSS px, y down. uBox: size, transform origin. uPos: layout box position in the viewport.
export const PANEL_VERT = `#version 300 es
uniform mat4 uM;
uniform vec4 uBox;
uniform vec2 uPos,uView;
out vec2 v;
void main(){
v=vec2(gl_VertexID&1,gl_VertexID>>1)*uBox.xy;
vec4 p=uM*vec4(v-uBox.zw,0,1);
p.xy+=(uPos+uBox.zw)*p.w;
gl_Position=vec4(p.x/uView.x*2.-p.w,p.w-p.y/uView.y*2.,0,p.w);
}`;

// Rounded-rect SDF in the panel's own space (CSS px), so corners follow the CSS transform.
// uGlass: corner radius, grain, rim opacity, panel opacity.
// uLiquid: deformation centre (panel space) and drag (CSS px); the scene under the pointer
// follows it, fading out over ~90px.
// uMatter: how much the glass itself follows the drag: its outline dents inwards, bevel and rim
// follow, and its surface lightens where it piles up ahead of the drag and darkens behind.
// uThick: bevel width (CSS px). Inside it the scene is pulled in from further inside, as at
// the edge of a thick slab, and the bevel is shaded towards the light.
// uGlow: strength, radius (CSS px). Light from the scene's bright areas spreads through the
// glass: a wide disc average (12-tap spiral) of the blurred scene, squared, screened on top.
// uMerge: how much an orb has become one with the panel. The glass turns to the orb's as much:
// its bevel to uMerged.x wide, lit in the orb's colour uOrb rather than shaded, up to uMerged.w of
// it at the edge; its rim to uMerged.y, even all around as the orb's outline; and its tint's
// opacity to uMerged.z.
export const PANEL = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uResolution,uView;
uniform vec4 uBox,uTint,uGlass,uLiquid;
uniform vec2 uGlow;
uniform vec4 uMerged;
uniform vec3 uOrb;
uniform float uThick,uMatter,uMerge;
in vec2 v;
out vec4 o;
float B(vec2 p,vec2 h,float r){
vec2 q=abs(p-h)-h+r;
return length(max(q,0.))+min(max(q.x,q.y),0.)-r;
}
void main(){
vec2 c=gl_FragCoord.xy,h=uBox.xy*.5,e=v-uLiquid.xy,k=uResolution/uView;
float G=exp(-dot(e,e)*1.2e-4),r=min(uGlass.x,min(h.x,h.y)),b=B(v,h,r);
vec2 m=uLiquid.zw*G,p=v-m*uMatter*.5;
// The dragged outline only ever dents the panel's own: the glass never leaves its box.
float d=max(b,B(p,h,r)),f=max(fwidth(d),1e-4),th=mix(uThick,uMerged.x,uMerge);
float t=clamp(1.+d/max(th,1e-3),0.,1.);
t*=t;
vec2 n=normalize(vec2(dFdx(d),dFdy(d))+1e-6);
// The scene drag fades out over the last 24px, so it never pulls in what lies outside the panel.
vec2 s=-m*clamp(-b/24.,0.,1.)*vec2(1,-1)*k-n*t*th*.6*k.x;
vec3 col=mix(texture(uTex,(c+s)/uResolution).rgb,uTint.rgb,mix(uTint.a,uMerged.z,uMerge)),g=vec3(0);
if(uGlow.x>0.){
for(int i=0;i<12;i++){
float j=float(i);
g+=texture(uTex,(c+s+vec2(cos(j*2.4),sin(j*2.4))*sqrt((j+.5)/12.)*uGlow.y*k.x)/uResolution).rgb;
}
g/=12.;
col=1.-(1.-col)*(1.-g*g*uGlow.x);
}
col+=clamp(dot(uLiquid.zw,e)*G*3e-4*uMatter,-.15,.15)+(fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453)-.5)*uGlass.y;
// Lit from the top left, like the design system's inset highlights.
float a=mix(.35+.65*max(dot(normalize(p-h+1e-3),vec2(-.6,-.8)),0.),1.,uMerge);
col=mix(col*(1.-.06*t),mix(col,uOrb,uMerged.w*t),uMerge);
col=mix(col,vec3(1),mix(uGlass.z,uMerged.y,uMerge)*a*min(clamp((d+1.)/f+.5,0.,1.)+.25*t,1.));
o=vec4(col,clamp(.5-d/f,0.,1.)*uGlass.w);
}`;

// Image background, cover-fitted to the viewport.
export const BG_IMAGE = `${HEAD}
uniform sampler2D uImage;
uniform vec2 uImageSize;
void main(){
vec2 r=uResolution/uImageSize;
vec2 uv=(gl_FragCoord.xy-.5*uResolution)/(uImageSize*max(r.x,r.y))+.5;
o=texture(uImage,vec2(uv.x,1.-uv.y));
}`;
