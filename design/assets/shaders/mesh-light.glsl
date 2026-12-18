precision mediump float;
/** @resolution */
uniform vec2 u_resolution;
/** @time */
uniform float u_time;
/**
 * @label Papier
 * @color
 * @default #ffffff
 */
uniform vec3 u_paper;
/**
 * @label Bleu de l'orb
 * @color
 * @default #6188ff
 */
uniform vec3 u_tint;
/**
 * @label Bleu profond
 * @color
 * @default #4e69c2
 */
uniform vec3 u_cold;
/**
 * @label Ombre
 * @color
 * @default #9697b3
 */
uniform vec3 u_shade;
/**
 * @label Clair
 * @color
 * @default #cfd9ff
 */
uniform vec3 u_light;
/**
 * @label Chaud
 * @color
 * @default #ff8c00
 */
uniform vec3 u_warm;
/**
 * @label Intensité
 * @default 0.75
 * @range 0, 1
 */
uniform float u_strength;
/**
 * @label Part du chaud
 * @default 0.15
 * @range 0, 1
 */
uniform float u_warmMix;
/**
 * @label Netteté du maillage
 * @default 1.6
 * @range 0.6, 3
 */
uniform float u_sharp;
/**
 * @label Étendue
 * @default 0.27
 * @range 0.1, 1.2
 */
uniform float u_reach;
/**
 * @label Échelle
 * @default 1
 * @range 0.3, 3
 */
uniform float u_scale;
/**
 * @label Plis
 * @default 1
 * @range 0, 2
 */
uniform float u_warp;
/**
 * @label Centre X (0 = gauche)
 * @default 0.84
 * @range 0, 1
 */
uniform float u_posX;
/**
 * @label Centre Y (0 = bas)
 * @default 0.16
 * @range 0, 1
 */
uniform float u_posY;
/**
 * @label Grain
 * @default 0.03
 * @range 0, 0.2
 */
uniform float u_grain;
/**
 * @label Dérive (0 = fixe)
 * @default 0
 * @range 0, 1
 */
uniform float u_drift;

vec3 acc;float tot;vec2 ctr;
void pt(vec2 p,vec2 o,vec3 c,float k,float i){
  o+=u_drift*.05*vec2(sin(u_time*.21+i),cos(u_time*.17+i*1.7));
  vec2 d=p-ctr-o*u_scale;
  float w=k/pow(dot(d,d)+.003,u_sharp);
  acc+=c*w;tot+=w;
}
void main(){
  vec2 A=vec2(u_resolution.x/u_resolution.y,1.);
  vec2 p=gl_FragCoord.xy/u_resolution*A;
  ctr=vec2(u_posX,u_posY)*A;
  float t=u_time*u_drift*.15;
  vec2 q=(p-ctr)/u_scale;
  p+=u_warp*u_scale*.09*vec2(sin(q.y*4.2+1.3+t),sin(q.x*3.4+.6-t));
  p+=u_warp*u_scale*.04*vec2(sin(q.y*8.1+2.-t),sin(q.x*7.3+4.+t));
  acc=vec3(0.);tot=0.;
  pt(p,vec2(0.,0.),u_tint,1.,1.);
  pt(p,vec2(.24,.16),u_cold,.8,2.);
  pt(p,vec2(-.16,.22),u_shade,.7,3.);
  pt(p,vec2(.1,.42),u_light,.7,4.);
  pt(p,vec2(-.03,.13),u_paper,.3,5.);
  pt(p,vec2(.32,.5),u_warm,u_warmMix,6.);
  float pw=1./pow(u_reach*u_reach*u_scale*u_scale,u_sharp);
  float s=tot/(tot+pw);s=s*s*(3.-2.*s)*u_strength;
  vec3 col=mix(u_paper,acc/tot,s);
  float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
  col+=n*(1./255.+u_grain*s);
  gl_FragColor=vec4(col,1.);
}
