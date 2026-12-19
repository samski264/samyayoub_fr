#version 300 es
// 9-tap gaussian in 5 linear lookups; uDir is the direction scaled by the blur radius.
precision highp float;
uniform sampler2D uTex;
uniform vec2 uResolution,uDir;
out vec4 o;
#define T(d) texture(uTex,uv+(d)*t)
void main(){
vec2 uv=gl_FragCoord.xy/uResolution,t=1./vec2(textureSize(uTex,0));
o=T(0.)*.227027+(T(uDir*1.384615)+T(-uDir*1.384615))*.316216+(T(uDir*3.230769)+T(-uDir*3.230769))*.07027;}
