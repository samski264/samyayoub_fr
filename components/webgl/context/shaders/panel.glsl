#version 300 es
// Expand the quad for the outer halo before applying the panel's CSS transform.
// All in CSS px, y down. uBox: size, transform origin. uPos: layout box position in the viewport.
precision highp float;
uniform sampler2D uTex;
uniform vec2 uResolution,uView;
uniform vec4 uBox,uTint,uLiquid,uMerged;
uniform vec3 uGlass,uOrb,uHighlight;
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
col=mix(col,uHighlight,mix(uGlass.y,uMerged.y,uMerge)*a*min(clamp((d+1.)/f+.5,0.,1.)+.25*t,1.));
float cover=clamp(.5-d/f,0.,1.);
// Only the uncovered part of the pixel receives the halo, even along the antialiased rim.
if(uHalo>0.&&cover<1.){
float glow=1.-clamp(d/uHalo,0.,1.);
float halo=(1.-cover)*uMerge*uMerged.w*glow*glow;
cover+=halo;
col=mix(col,uOrb,halo/max(cover,1e-5));}
o=vec4(col,cover*uGlass.z);
}
