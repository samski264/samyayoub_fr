#version 300 es
// Glass ball on a dark background, raymarched in a unit-radius world with the camera at z = 4.
// Surface: a sphere pushed in and out by gradient-noise fbm, carved by a few dimples.
// Light path: refraction at the hit point, a straight run to the base sphere (the bumps are
// small next to the radius), then refraction out with the relief normal there. The exit is
// done once per wavelength sample, each with its own index, and the samples are summed with
// their hue: that spreads white light into the blue / orange fringes.
// The ball shows a procedural studio behind it, upside down as through a real ball lens:
// a dim ambient dome, a window with mullions and a thin warm strip light.
// uShape: size (share of the half short side), relief, noise frequency, creases (0 = smooth fbm).
// uDetail: octaves, dimples (up to 32, a fraction shrinks the last), dimple radius.
// uCup: rotation of the dimple pattern in view space. Identity leaves the dimples where they are.
// uBack.x: 0..1, sends the dimples to the far side of the ball from the camera: at 1 none is on its
// face, they only show through the glass. One that would turn to the front comes back the same way.
// uBack.y: gathers them there toward the point opposite the camera, 0 = spread over the whole far side.
// uVary: spread of the dimples' radii around .775 of uDetail.z, each way: 0 = all the same.
// uOptics: index of refraction, dispersion (index spread across the spectrum), samples, absorption.
// uLook: reflection, specular, halo, exposure.
// uLight: window angle around the view axis (rad), mullions, softness of the lights.
// uPlace.xy: ball centre offset, as a share of the size.
// uBox: the ball drawn out into a slab facing the camera, by that much each way along x and y: the
// unit sphere swept over that rectangle, so flat faces 2 apart with edges and corners of radius 1.
// 0, 0 = the ball. The relief stays as it is in space; the dimples go as the slab comes.
// Alpha: 1 on the ball, 0 around it (background and halo).
// Drawn at a fraction of the screen resolution: POST blurs and upscales it, and its grain
// hides what the low resolution leaves.
precision highp float;
uniform vec2 uResolution;
uniform float uMorph,uVary;
uniform vec2 uBack,uBox;
uniform mat3 uRot,uCup;
uniform vec4 uShape,uOptics,uLook;
uniform vec3 uDetail,uLight,uTint,uWindow,uWarm,uAmbient,uBg,uPlace;
out vec4 o;

vec3 h3(vec3 p){p=fract(p*vec3(.1031,.103,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx)*2.-1.;}
float gn(vec3 p){vec3 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);
#define G(x,y,z) dot(h3(i+vec3(x,y,z)),f-vec3(x,y,z))
return mix(mix(mix(G(0,0,0),G(1,0,0),u.x),mix(G(0,1,0),G(1,1,0),u.x),u.y),
mix(mix(G(0,0,1),G(1,0,1),u.x),mix(G(0,1,1),G(1,1,1),u.x),u.y),u.z);}

// Relief in [-1, 1]-ish. Creases fold the noise at its zero crossings: rounded lumps, sharp valleys.
float rel(vec3 p){
p=p*uShape.z+vec3(0,uMorph*.7,uMorph);
float s=0.,a=.5,n=0.;
for(int k=0;k<6;k++){if(float(k)>=uDetail.x)break;
float v=gn(p);
s+=a*mix(v,abs(v)*1.6-.35,uShape.w);
n+=a;a*=.5;p=p*2.02+vec3(1.7,9.2,3.1);}
return s/n;}

float smax(float a,float b,float k){float h=clamp(.5+.5*(a-b)/k,0.,1.);return mix(b,a,h)+k*h*(1.-h);}

float map(vec3 p){
vec3 q=uRot*(p-vec3(clamp(p.xy,-uBox,uBox),0));
float d=length(q)-1.;
if(uShape.y>0.)d-=uShape.y*rel(uRot*p);
float nd=uDetail.y*(1.-clamp(max(uBox.x,uBox.y)*3.,0.,1.));
for(int k=0;k<32;k++){if(float(k)>=nd)break;
float f=float(k);
vec3 v=uCup*(transpose(uRot)*normalize(h3(vec3(f*7.3,f*1.9+3.,11.))));
v=normalize(vec3(v.xy,mix(v.z,-abs(v.z)-uBack.y,uBack.x)));
vec3 c=uRot*v;
float r=uDetail.z*(.775+uVary*(2.*fract(sin(f*91.7)*437.5)-1.))*min(nd-f,1.);
d=smax(d,r-length(q-c*(1.+r*.45)),.04);}
return d;}

vec3 nrm(vec3 p){const vec2 k=vec2(1,-1);const float e=.004;
return normalize(k.xyy*map(p+k.xyy*e)+k.yyx*map(p+k.yyx*e)+k.yxy*map(p+k.yxy*e)+k.xxx*map(p+k.xxx*e));}

// Angle between direction angle p and a, wrapped to [0, pi].
float adist(float p,float a){return abs(mod(p-a+3.14159,6.28318)-3.14159);}

// The lights are sectors around the view axis behind the ball: a plane holding the axis stays
// a plane through the ball, so their edges and the mullions fan out from its centre.
vec3 env(vec3 d){
vec3 c=uAmbient*(.15+.85*smoothstep(-.4,.9,d.y));
if(d.z<0.){
float th=atan(length(d.xy),-d.z),ph=atan(d.y,d.x);
float s=uLight.z;
float m=smoothstep(1.+.2*s,.85-.3*s,adist(ph,uLight.x))*smoothstep(.08,.3+.3*s,th)*smoothstep(1.2,.8-.2*s,th);
float g=fract((ph-uLight.x)/2.*uLight.y+.5);
m*=1.-(.85-.4*s)*(1.-smoothstep(0.,.06+.3*s,min(g,1.-g)));
c+=uWindow*m*(.55+.45*smoothstep(.2,1.,th));
float w=adist(ph,uLight.x-.65);
c+=uWarm*(smoothstep(.04+.08*s,0.,w)+.2*smoothstep(.3,0.,w))*smoothstep(.1,.35+.2*s,th);}
return c;}

// Hue from red (0) to violet (1).
vec3 hue(float s){return clamp(abs(mod(s*4.5+vec3(0,4,2),6.)-3.)-1.,0.,1.);}

void main(){
vec2 uv=(2.*(gl_FragCoord.xy-uPlace.xy*uResolution)-uResolution)/min(uResolution.x,uResolution.y);
vec3 ro=vec3(0,0,4),rd=normalize(vec3(uv,-uShape.x*3.873));
vec3 col=uBg;
float cov=0.;
// Halo: falls off with the distance from the ray to the centre, outside the ball.
// The centre nearest to the ray, of those the slab is swept from.
vec3 rc=ro-vec3(clamp((ro-rd*(ro.z/rd.z)).xy,-uBox,uBox),0);
float dl=length(cross(rc,rd));
col+=uLook.z*(uAmbient*.5+uWindow*.08)*exp(-max(dl-1.,0.)*18.);
float R=1.+uShape.y*.8+.02,b=dot(rc,rd),h=b*b-dot(rc,rc)+R*R;
float t=-b-sqrt(max(h,0.)),t1=-b+sqrt(max(h,0.));
if(uBox.x+uBox.y>0.){
// The slab's bounding box.
vec3 B=vec3(uBox+R,R),ia=(-B-ro)/rd,ib=(B-ro)/rd,lo=min(ia,ib),hi=max(ia,ib);
t=max(max(lo.x,lo.y),lo.z);t1=min(min(hi.x,hi.y),hi.z);h=t1-t;}
if(h>0.){
bool hit=false;
for(int i=0;i<56;i++){float d=map(ro+rd*t);if(d<2e-3){hit=true;break;}t+=d*.8;if(t>t1)break;}
if(hit){
cov=1.;
vec3 p=ro+rd*t,n=nrm(p);
float ior=uOptics.x;
vec3 ri=refract(rd,n,1./ior);
// Out of the sphere around the centre nearest to p, then around the one nearest to that way out.
vec3 pc=p-vec3(clamp(p.xy,-uBox,uBox),0);
float bb=dot(pc,ri),th=-bb+sqrt(max(bb*bb-dot(pc,pc)+1.,0.));
pc=p-vec3(clamp((p+ri*th).xy,-uBox,uBox),0);
bb=dot(pc,ri);th=-bb+sqrt(max(bb*bb-dot(pc,pc)+1.,0.));
vec3 n2=nrm(p+ri*th);
vec3 acc=vec3(0),ws=vec3(0);
int S=int(uOptics.z);
for(int k=0;k<16;k++){if(k>=S)break;
float s=S>1?float(k)/float(S-1):.5;
vec3 w=S>2?hue(s):vec3(1);
float e=ior+uOptics.y*(s-.5);
vec3 r1=refract(rd,n,1./e),r2=refract(r1,-n2,e);
acc+=w*(dot(r2,r2)<.5?env(reflect(r1,-n2))*.5:env(r2));
ws+=w;}
vec3 refr=acc/max(ws,1e-3)*exp(-th*uOptics.w*(1.-uTint));
float F0=pow((ior-1.)/(ior+1.),2.),F=F0+(1.-F0)*pow(1.-max(dot(-rd,n),0.),5.);
vec3 rf=reflect(rd,n);
float sp=pow(max(dot(rf,normalize(vec3(-.5,.8,.6))),0.),80.)*uLook.y;
col=mix(refr,env(rf)*uLook.x,F)+sp;
col+=uLook.z*uAmbient*pow(1.-max(dot(-rd,n),0.),3.)*.6;}}
col=1.-exp(-col*uLook.w);
col=pow(col,vec3(1./2.2));
o=vec4(col,cov);
}
