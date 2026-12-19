#version 300 es
// Separable gaussian, 9 taps in 5 bilinear fetches. uDir: one tap step, in UV.
precision highp float;
uniform sampler2D uTex;
uniform vec2 uResolution,uDir;
out vec4 o;
void main(){
vec2 uv=gl_FragCoord.xy/uResolution;
o=texture(uTex,uv)*.227
+(texture(uTex,uv+uDir*1.385)+texture(uTex,uv-uDir*1.385))*.316
+(texture(uTex,uv+uDir*3.231)+texture(uTex,uv-uDir*3.231))*.07;
}
