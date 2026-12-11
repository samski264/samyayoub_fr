const HEAD = `#version 300 es
precision highp float;
uniform float uTime,uScroll;
uniform vec2 uResolution,uPointer;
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
vec2 c=gl_FragCoord.xy;
vec2 p=(c-vec2(0,uScroll*.5))/uResolution.y*2.5;
float t=uTime*.05;
float v=n(p+vec2(t,-t))*.6+n(p*2.1-t)*.3+n(p*4.3+t)*.1;
vec2 d=(c-uPointer)/uResolution.y;
v+=.12*exp(-dot(d,d)*10.);
o=vec4(vec3(mix(.3,.96,smoothstep(.25,.8,v))),1);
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

// Unit quad stretched to the panel rectangle (device px, origin bottom-left).
export const PANEL_VERT = `#version 300 es
uniform vec4 uRect;
uniform vec2 uResolution;
void main(){gl_Position=vec4((uRect.xy+vec2(gl_VertexID&1,gl_VertexID>>1)*uRect.zw)/uResolution*2.-1.,0,1);}`;

// uGlass: corner radius, grain, rim opacity, 1 css px in device px.
export const PANEL = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uResolution;
uniform vec4 uRect,uTint,uGlass;
out vec4 o;
void main(){
vec2 c=gl_FragCoord.xy,h=uRect.zw*.5;
float r=min(uGlass.x,min(h.x,h.y));
vec2 q=abs(c-uRect.xy-h)-h+r;
float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r;
vec3 col=mix(texture(uTex,c/uResolution).rgb,uTint.rgb,uTint.a);
col+=(fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453)-.5)*uGlass.y;
col=mix(col,vec3(1),uGlass.z*clamp(d+uGlass.w+.5,0.,1.));
o=vec4(col,clamp(.5-d,0.,1.));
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
