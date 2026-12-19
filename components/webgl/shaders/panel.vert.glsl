#version 300 es
// Expand the quad for the outer halo before applying the panel's CSS transform.
// All in CSS px, y down. uBox: size, transform origin. uPos: layout box position in the viewport.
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
}
