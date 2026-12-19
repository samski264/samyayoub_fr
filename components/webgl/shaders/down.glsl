#version 300 es
// 1/4 downsample: four bilinear taps cover the 4x4 source block.
precision highp float;
uniform sampler2D uTex;
uniform vec2 uResolution;
out vec4 o;
#define T(d) texture(uTex,uv+(d)*t)
void main(){
vec2 uv=gl_FragCoord.xy/uResolution,t=1./vec2(textureSize(uTex,0));
o=(T(vec2(-1))+T(vec2(1))+T(vec2(-1,1))+T(vec2(1,-1)))*.25;}
