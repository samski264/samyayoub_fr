precision highp float;
/** @resolution */
uniform vec2 u_resolution;
/** @sdf */
uniform sampler2D u_sdf;
/** @backdrop */
uniform sampler2D u_back;
/**
 * @label LED éteinte
 * @color
 * @default #ffffff14
 */
uniform vec4 u_off;
/**
 * @label Pas (px)
 * @default 4
 * @range 2, 16
 */
uniform float u_pitch;

void main(){
  float P=u_pitch;float D=P*.5;
  vec2 p=vec2(gl_FragCoord.x,u_resolution.y-gl_FragCoord.y)+P*.25;
  vec2 f=mod(p,P);
  vec2 c=floor(p/P)*P-P*.25+D*.5;
  vec2 uv=vec2(c.x,u_resolution.y-c.y)/u_resolution;
  float inside=step(D*.75,texture2D(u_sdf,uv).r);
  float on=step(f.x,D)*step(f.y,D)*inside;
  vec4 b=texture2D(u_back,uv);
  float light=step(.5,dot(b.rgb,vec3(.299,.587,.114)));
  vec3 col=mix(u_off.rgb,1.-u_off.rgb,light);
  gl_FragColor=vec4(col*u_off.a,u_off.a)*on;
}
