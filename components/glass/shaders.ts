// Full-screen triangle from gl_VertexID, no buffers.
export const VERT = `#version 300 es
void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1);}`;

// A pass over uTex, with its own uniforms `more` declared after uResolution.
const POST = (more = "") => `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uResolution${more};
out vec4 o;
#define T(d) texture(uTex,uv+(d)*t)
void main(){
vec2 uv=gl_FragCoord.xy/uResolution,t=1./vec2(textureSize(uTex,0));
`;

// 1/4 downsample: four bilinear taps cover the 4x4 source block.
export const DOWN = `${POST()}o=(T(vec2(-1))+T(vec2(1))+T(vec2(-1,1))+T(vec2(1,-1)))*.25;}`;

// 9-tap gaussian in 5 linear lookups; uDir is the direction scaled by the blur radius.
export const BLUR = `${POST(",uDir")}o=T(0.)*.227027+(T(uDir*1.384615)+T(-uDir*1.384615))*.316216+(T(uDir*3.230769)+T(-uDir*3.230769))*.07027;}`;

// Expand the quad for the outer halo before applying the panel's CSS transform.
// All in CSS px, y down. uBox: size, transform origin. uPos: layout box position in the viewport.
export const PANEL_VERT = `#version 300 es
uniform mat4 uM;
uniform vec4 uBox;
uniform vec2 uPos,uView;
uniform float uHalo;
out vec2 v;
void main(){
v=vec2(gl_VertexID&1,gl_VertexID>>1)*(uBox.xy+2.*uHalo)-uHalo;
vec4 p=uM*vec4(v-uBox.zw,0,1);
p.xy+=(uPos+uBox.zw)*p.w;
gl_Position=vec4(p.x/uView.x*2.-p.w,p.w-p.y/uView.y*2.,0,p.w);
}`;

// Rounded-rect SDF in the panel's own space (CSS px), so corners follow the CSS transform.
// uGlass: corner radius, rim opacity, panel opacity.
// uLiquid: deformation centre (panel space) and drag (CSS px); the scene under the pointer
// follows it, fading out over ~90px.
// uMatter: how much the glass itself follows the drag: its outline dents inwards, bevel and rim
// follow, and its surface lightens where it piles up ahead of the drag and darkens behind.
// uThick: bevel width (CSS px). Inside it the scene is pulled in from further inside, as at
// the edge of a thick slab, and the bevel is shaded towards the light.
// uMerge: how much an orb has become one with the panel. The glass turns to the orb's as much:
// its bevel to uMerged.x wide, its even rim to uMerged.y and its tint's opacity to uMerged.z.
// The orb's colour fades outwards from uMerged.w opacity at the rim to zero at uHalo CSS px.
export const PANEL = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uResolution,uView;
uniform vec4 uBox,uTint,uLiquid,uMerged;
uniform vec3 uGlass,uOrb;
uniform float uThick,uMatter,uMerge,uHalo;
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
vec3 col=mix(texture(uTex,(c+s)/uResolution).rgb,uTint.rgb,mix(uTint.a,uMerged.z,uMerge));
col+=clamp(dot(uLiquid.zw,e)*G*3e-4*uMatter,-.15,.15);
// Lit from the top left, like the design system's inset highlights.
float a=mix(.35+.65*max(dot(normalize(p-h+1e-3),vec2(-.6,-.8)),0.),1.,uMerge);
col*=1.-.06*t*(1.-uMerge);
col=mix(col,vec3(1),mix(uGlass.y,uMerged.y,uMerge)*a*min(clamp((d+1.)/f+.5,0.,1.)+.25*t,1.));
float cover=clamp(.5-d/f,0.,1.);
// Only the uncovered part of the pixel receives the halo, even along the antialiased rim.
if(uHalo>0.&&cover<1.){
float glow=1.-clamp(d/uHalo,0.,1.);
float halo=(1.-cover)*uMerge*uMerged.w*glow*glow;
cover+=halo;
col=mix(col,uOrb,halo/max(cover,1e-5));}
o=vec4(col,cover*uGlass.z);
}`;
