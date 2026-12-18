precision highp float;
/** @resolution */
uniform vec2 u_resolution;
/**
 * @label Taille
 * @default 1.1
 * @range 0.3, 2
 */
uniform float u_size;
/**
 * @label Relief (0 = sphère)
 * @default 0
 * @range 0, 0.3
 */
uniform float u_relief;
/**
 * @label Fréquence du relief
 * @default 2.95
 * @range 0.5, 8
 */
uniform float u_scale;
/**
 * @label Plis
 * @default 1
 * @range 0, 1
 */
uniform float u_creases;
/**
 * @label Détail (octaves)
 * @default 3
 * @range 1, 6
 */
uniform float u_octaves;
/**
 * @label Cupules
 * @default 8
 * @range 0, 8
 */
uniform float u_dimples;
/**
 * @label Taille des cupules
 * @default 0.22
 * @range 0, 0.6
 */
uniform float u_dimpleSize;
/**
 * @label Indice de réfraction
 * @default 1.41
 * @range 1, 2.5
 */
uniform float u_ior;
/**
 * @label Dispersion
 * @default 0.05
 * @range 0, 0.5
 */
uniform float u_dispersion;
/**
 * @label Échantillons du spectre
 * @default 5
 * @range 1, 16
 */
uniform float u_samples;
/**
 * @label Absorption
 * @default 0.25
 * @range 0, 3
 */
uniform float u_absorb;
/**
 * @label Teinte
 * @color
 * @default #171717
 */
uniform vec3 u_tint;
/**
 * @label Reflet
 * @default 0.6
 * @range 0, 2
 */
uniform float u_reflect;
/**
 * @label Spéculaire
 * @default 0.4
 * @range 0, 2
 */
uniform float u_specular;
/**
 * @label Halo
 * @default 0.25
 * @range 0, 1
 */
uniform float u_halo;
/**
 * @label Exposition
 * @default 1.15
 * @range 0.2, 4
 */
uniform float u_exposure;
/**
 * @label Fenêtre (deg)
 * @default -99
 * @range -180, 180
 */
uniform float u_light;
/**
 * @label Carreaux
 * @default 7
 * @range 1, 16
 */
uniform float u_mullions;
/**
 * @label Douceur
 * @default 0.5
 * @range 0, 1
 */
uniform float u_soft;
/**
 * @label Fenêtre
 * @color
 * @default #7aa4ff
 */
uniform vec3 u_window;
/**
 * @label Intensité fenêtre
 * @default 1.4
 * @range 0, 5
 */
uniform float u_windowPower;
/**
 * @label Bande chaude
 * @color
 * @default #d67d00
 */
uniform vec3 u_warm;
/**
 * @label Intensité bande
 * @default 2.5
 * @range 0, 5
 */
uniform float u_warmPower;
/**
 * @label Ambiance
 * @color
 * @default #171717
 */
uniform vec3 u_ambient;
/**
 * @label Fond
 * @color
 * @default #171717
 */
uniform vec3 u_bg;
/**
 * @label Glow
 * @default 0.35
 * @range 0, 2
 */
uniform float u_glow;
/**
 * @label Flou (% de l'écran)
 * @default 1.3
 * @range 0, 5
 */
uniform float u_blur;
/**
 * @label Part floue
 * @default 0.75
 * @range 0, 1
 */
uniform float u_blurMix;
/**
 * @label Aberration
 * @default 0.3
 * @range 0, 2
 */
uniform float u_aberration;
/**
 * @label Grain
 * @default 0.11
 * @range 0, 0.5
 */
uniform float u_grain;
/**
 * @label Taille du grain (px)
 * @default 1
 * @range 1, 6
 */
uniform float u_grainSize;
/**
 * @label Carreaux sur la hauteur (0 = off)
 * @default 70
 * @range 0, 200
 */
uniform float u_tiles;
/**
 * @label Pixellisation
 * @default 1
 * @range 0, 1
 */
uniform float u_pixel;
/**
 * @label Liseré
 * @default 0.4
 * @range -1, 1
 */
uniform float u_lines;
/**
 * @label Relief des carreaux
 * @default 0
 * @range 0, 1
 */
uniform float u_tileRelief;
/**
 * @label Diamètre des LED
 * @default 0.8
 * @range 0.2, 1
 */
uniform float u_dot;
/**
 * @label Position X (% largeur)
 * @default 0
 * @range -0.5, 0.5
 */
uniform float u_offsetX;
/**
 * @label Position Y (% hauteur)
 * @default 0
 * @range -0.5, 0.5
 */
uniform float u_offsetY;

vec3 W,K,A,B,TI;
vec3 lin(vec3 c,float k){return pow(c,vec3(2.2))*k;}
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.103,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx)*2.-1.;}
float G(vec3 i,vec3 f,vec3 o){return dot(h3(i+o),f-o);}
float gn(vec3 p){vec3 i=floor(p);vec3 f=fract(p);vec3 u=f*f*(3.-2.*f);
return mix(mix(mix(G(i,f,vec3(0,0,0)),G(i,f,vec3(1,0,0)),u.x),mix(G(i,f,vec3(0,1,0)),G(i,f,vec3(1,1,0)),u.x),u.y),mix(mix(G(i,f,vec3(0,0,1)),G(i,f,vec3(1,0,1)),u.x),mix(G(i,f,vec3(0,1,1)),G(i,f,vec3(1,1,1)),u.x),u.y),u.z);}
float rel(vec3 p){p*=u_scale;float s=0.,a=.5,n=0.;
for(int k=0;k<6;k++){if(float(k)>=u_octaves)break;float v=gn(p);s+=a*mix(v,abs(v)*1.6-.35,u_creases);n+=a;a*=.5;p=p*2.02+vec3(1.7,9.2,3.1);}
return s/n;}
float smax(float a,float b,float k){float h=clamp(.5+.5*(a-b)/k,0.,1.);return mix(b,a,h)+k*h*(1.-h);}
float map(vec3 q){float d=length(q)-1.;
if(u_relief>0.)d-=u_relief*rel(q);
for(int k=0;k<8;k++){if(float(k)>=u_dimples)break;float f=float(k);
vec3 c=normalize(h3(vec3(f*7.3,f*1.9+3.,11.)));float r=u_dimpleSize*(.55+.45*fract(sin(f*91.7)*437.5));
d=smax(d,r-length(q-c*(1.+r*.45)),.04);}
return d;}
vec3 nrm(vec3 p){vec2 k=vec2(1,-1);float e=.004;
return normalize(k.xyy*map(p+k.xyy*e)+k.yyx*map(p+k.yyx*e)+k.yxy*map(p+k.yxy*e)+k.xxx*map(p+k.xxx*e));}
float adist(float p,float a){return abs(mod(p-a+3.14159,6.28318)-3.14159);}
vec3 env(vec3 d){
vec3 c=A*(.15+.85*smoothstep(-.4,.9,d.y));
if(d.z<0.){float L=radians(u_light);float th=atan(length(d.xy),-d.z);float ph=atan(d.y,d.x);float s=u_soft;
float m=smoothstep(1.+.2*s,.85-.3*s,adist(ph,L))*smoothstep(.08,.3+.3*s,th)*smoothstep(1.2,.8-.2*s,th);
float g=fract((ph-L)/2.*u_mullions+.5);
m*=1.-(.85-.4*s)*(1.-smoothstep(0.,.06+.3*s,min(g,1.-g)));
c+=W*m*(.55+.45*smoothstep(.2,1.,th));
float w=adist(ph,L-.65);
c+=K*(smoothstep(.04+.08*s,0.,w)+.2*smoothstep(.3,0.,w))*smoothstep(.1,.35+.2*s,th);}
return c;}
vec3 hue(float s){return clamp(abs(mod(s*4.5+vec3(0,4,2),6.)-3.)-1.,0.,1.);}
vec3 orb(vec2 px){
vec2 uv=(2.*(px-vec2(u_offsetX,u_offsetY)*u_resolution)-u_resolution)/min(u_resolution.x,u_resolution.y);
vec3 ro=vec3(0,0,4);vec3 rd=normalize(vec3(uv,-u_size*3.873));vec3 col=B;
float dl=length(cross(ro,rd));
col+=u_halo*(A*.5+W*.08)*exp(-max(dl-1.,0.)*18.);
float R=1.+u_relief*.8+.02;float b=dot(ro,rd);float h=b*b-dot(ro,ro)+R*R;
if(h>0.){float t=-b-sqrt(h);float t1=-b+sqrt(h);bool hit=false;
for(int i=0;i<56;i++){float d=map(ro+rd*t);if(d<2e-3){hit=true;break;}t+=d*.8;if(t>t1)break;}
if(hit){vec3 p=ro+rd*t;vec3 n=nrm(p);float ior=u_ior;
vec3 ri=refract(rd,n,1./ior);float bb=dot(p,ri);float th=-bb+sqrt(max(bb*bb-dot(p,p)+1.,0.));
vec3 n2=nrm(p+ri*th);vec3 acc=vec3(0);vec3 ws=vec3(0);float S=floor(u_samples);
for(int k=0;k<16;k++){if(float(k)>=S)break;
float s=S>1.?float(k)/(S-1.):.5;vec3 w=S>2.?hue(s):vec3(1);float e=ior+u_dispersion*(s-.5);
vec3 r1=refract(rd,n,1./e);vec3 r2=refract(r1,-n2,e);
acc+=w*(dot(r2,r2)<.5?env(reflect(r1,-n2))*.5:env(r2));ws+=w;}
vec3 refr=acc/max(ws,1e-3)*exp(-th*u_absorb*(1.-TI));
float F0=pow((ior-1.)/(ior+1.),2.);float F=F0+(1.-F0)*pow(1.-max(dot(-rd,n),0.),5.);
vec3 rf=reflect(rd,n);float sp=pow(max(dot(rf,normalize(vec3(-.5,.8,.6))),0.),80.)*u_specular;
col=mix(refr,env(rf)*u_reflect,F)+sp;
col+=u_halo*A*pow(1.-max(dot(-rd,n),0.),3.)*.6;}}
col=1.-exp(-col*u_exposure);
return pow(col,vec3(1./2.2));}
vec3 blr(vec2 p){float r=u_blur*.006*u_resolution.y;if(r<.5)return orb(p);
return (orb(p+vec2(r,r*.4))+orb(p+vec2(-r*.4,r))+orb(p+vec2(-r,-r*.4))+orb(p+vec2(r*.4,-r)))*.25;}
float hh(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
W=lin(u_window,u_windowPower);K=lin(u_warm,u_warmPower);A=lin(u_ambient,1.);B=lin(u_bg,1.);TI=lin(u_tint,1.);
vec2 px=gl_FragCoord.xy;vec2 uv=px;float k=1.;float dm=1.;
if(u_tiles>0.){float s=u_resolution.y/u_tiles;vec2 g=px/s;vec2 f=fract(g);vec2 e=min(f,1.-f)*s;
uv=mix(px,(floor(g)+.5)*s,u_pixel);dm=1.-smoothstep(u_dot*.5-.08,u_dot*.5+.02,length(f-.5));
k=(1.+u_tileRelief*.12*(f.y-f.x))*max(1.+u_lines*2.*(1.-smoothstep(0.,1.5,min(e.x,e.y))),0.);}
vec2 d=(uv-(.5+vec2(u_offsetX,u_offsetY))*u_resolution)*u_aberration*.02;
vec3 m=orb(uv);vec3 sh=m;
if(u_aberration>0.)sh=vec3(orb(uv+d).r,m.g,orb(uv-d).b);
vec3 bl=blr(uv);
vec3 c=mix(sh,bl,u_blurMix)+bl*u_glow;
c*=k;c*=dm;
vec2 gc=floor(px/u_grainSize);float n=hh(gc+.37)+hh(gc*1.7+11.3)-1.;float l=dot(c,vec3(.3,.6,.1));
c+=n*u_grain*(.35+l*(1.-l)*2.6);
gl_FragColor=vec4(clamp(c,0.,1.),1);
}