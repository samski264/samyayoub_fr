// The 9 signage glyphs, a signed distance each (in housing radii, y up), averaged with the
// weights uW: halfway between two glyphs it melts from one into the other.
// Glyphs: 0 U-turn, 1 arrow up, 2 standing pedestrian, 3 arrow left, 4 disc, 5 arrow right,
// 6 walking pedestrian, 7 bike, 8 rings. OUTLINE: glyphs drawn as their contour, like the signs.
// led(): centre of the nearest LED, by layout 0 grid, 1 staggered rows, 2 concentric rings.
export const GLYPHS_GLSL = `
uniform float uW[9];
const float OUTLINE[9]=float[9](1.,0.,1.,1.,0.,0.,1.,0.,0.);

float seg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.));}
float box(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
float tri(vec2 p,vec2 p0,vec2 p1,vec2 p2){
vec2 e0=p1-p0,e1=p2-p1,e2=p0-p2,v0=p-p0,v1=p-p1,v2=p-p2;
vec2 q0=v0-e0*clamp(dot(v0,e0)/dot(e0,e0),0.,1.);
vec2 q1=v1-e1*clamp(dot(v1,e1)/dot(e1,e1),0.,1.);
vec2 q2=v2-e2*clamp(dot(v2,e2)/dot(e2,e2),0.,1.);
float s=sign(e0.x*e2.y-e0.y*e2.x);
vec2 d=min(min(vec2(dot(q0,q0),s*(v0.x*e0.y-v0.y*e0.x)),vec2(dot(q1,q1),s*(v1.x*e1.y-v1.y*e1.x))),vec2(dot(q2,q2),s*(v2.x*e2.y-v2.y*e2.x)));
return -sqrt(d.x)*sign(d.y);}

float arrow(vec2 p){return min(box(p-vec2(0,-.28),vec2(.13,.44)),tri(p,vec2(-.46,.06),vec2(.46,.06),vec2(0,.74)));}

float uturn(vec2 p){
float d=box(p-vec2(-.3,-.2),vec2(.11,.4));
d=min(d,box(p-vec2(.3,-.02),vec2(.11,.22)));
if(p.y>.2)d=min(d,abs(length(p-vec2(0,.2))-.3)-.11);
return min(d,tri(p,vec2(.04,-.18),vec2(.56,-.18),vec2(.3,-.66)));}

float standing(vec2 p){
float d=length(p-vec2(0,.6))-.13;
d=min(d,box(p-vec2(0,.16),vec2(.14,.26))-.04);
d=min(d,seg(p,vec2(-.2,.36),vec2(-.27,-.08))-.065);
d=min(d,seg(p,vec2(.2,.36),vec2(.27,-.08))-.065);
d=min(d,seg(p,vec2(-.08,-.1),vec2(-.1,-.74))-.075);
return min(d,seg(p,vec2(.08,-.1),vec2(.1,-.74))-.075);}

float walking(vec2 p){
float d=length(p-vec2(.06,.62))-.12;
d=min(d,seg(p,vec2(.02,.4),vec2(-.02,-.04))-.1);
d=min(d,min(seg(p,vec2(0,-.06),vec2(.2,-.36)),seg(p,vec2(.2,-.36),vec2(.32,-.74)))-.07);
d=min(d,min(seg(p,vec2(-.02,-.06),vec2(-.16,-.4)),seg(p,vec2(-.16,-.4),vec2(-.36,-.66)))-.07);
d=min(d,min(seg(p,vec2(.04,.34),vec2(.2,.1)),seg(p,vec2(.2,.1),vec2(.34,0)))-.06);
return min(d,min(seg(p,vec2(0,.34),vec2(-.18,.1)),seg(p,vec2(-.18,.1),vec2(-.3,-.06)))-.06);}

float bike(vec2 p,float r){
vec2 h=vec2(-.42,-.22),c=vec2(-.02,-.22),s=vec2(-.14,.14),t=vec2(.26,.14),f=vec2(.42,-.22);
float d=min(abs(length(p-h)-.26),abs(length(p-f)-.26));
d=min(d,min(seg(p,h,c),seg(p,c,s)));
d=min(d,min(seg(p,s,h),seg(p,s,t)));
d=min(d,min(seg(p,t,c),seg(p,t,f)));
d=min(d,min(seg(p,t,vec2(.3,.3)),seg(p,vec2(.3,.3),vec2(.18,.32))));
d=min(d,min(seg(p,s,vec2(-.17,.26)),seg(p,vec2(-.26,.27),vec2(-.08,.27))));
return d-r;}

float rings(vec2 p){float r=length(p);return min(max(abs(mod(r+.05,.2)-.1)-.045,r-.8),r-.06);}

float glyph(int i,vec2 p,float S){
float d;
if(i==0)d=uturn(p);
else if(i==1)d=arrow(p);
else if(i==2)d=standing(p);
else if(i==3)d=arrow(vec2(p.y,-p.x));
else if(i==4)d=length(p)-.8;
else if(i==5)d=arrow(vec2(-p.y,p.x));
else if(i==6)d=walking(p);
else if(i==7)d=bike(p,S*.5);
else d=rings(p);
return mix(d,abs(d)-S*.5,OUTLINE[i]);}

float field(vec2 p,float S){
float d=0.,w=0.;
for(int i=0;i<9;i++)if(uW[i]>.002){d+=uW[i]*glyph(i,p,S);w+=uW[i];}
return d/max(w,1e-4);}

vec2 led(vec2 p,float k,float L){
if(L<.5)return (floor(p/k)+.5)*k;
if(L<1.5){
float h=k*.866,n=floor(p.y/h-.5),bd=1e9;vec2 best=vec2(0);
for(int i=0;i<2;i++){
float m=n+float(i),off=.5*mod(m,2.);
vec2 c=vec2((floor(p.x/k-off)+.5+off)*k,(m+.5)*h);
float dd=dot(p-c,p-c);
if(dd<bd){bd=dd;best=c;}}
return best;}
float n=floor(length(p)/k+.5);
if(n<.5)return vec2(0);
float c=floor(6.2832*n),t=floor(atan(p.y,p.x)/6.2832*c+.5)/c*6.2832;
return n*k*vec2(cos(t),sin(t));}

float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec2 pcg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;
v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return vec2(v.xy)/4294967295.;}
`;

// One traffic light module: a dark housing, a lens of LEDs, and the LEDs lit where the glyphs'
// blend covers their centre, like led-image.glsl does with an image.
// uShape: housing diameter (share of the short side), LEDs across the diameter, LED diameter
// (share of the pitch), stroke width (housing radii).
// uLook: gain, halo of each lit LED, bloom of the shape, light of the unlit LEDs.
// uGrain: grain strength, frame, LED layout.
// Grain as in the orb's POST: a pcg hash per pixel and frame, triangular, stronger in the midtones.
export const SIGNAL = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform vec3 uColor,uBg,uHousing,uGrain;
uniform vec4 uShape,uLook;
out vec4 o;
${GLYPHS_GLSL}
void main(){
vec2 fc=gl_FragCoord.xy;
float R=uShape.x*.5*min(uResolution.x,uResolution.y),px=1./R;
vec2 p=(fc-.5*uResolution)/R;
float k=2./uShape.y,S=uShape.w,r=length(p);

vec3 h=uHousing*(1.-.45*smoothstep(.55,1.,r));
h+=vec3(.05)*smoothstep(.035,0.,abs(r-.965))*(.4+.6*smoothstep(-1.,1.,p.y));
vec3 c=mix(uBg,h,1.-smoothstep(1.-px,1.+px,r));

vec2 q=led(p,k,uGrain.z);
float lens=step(length(q),.9);
float on=smoothstep(k*.4,-k*.4,field(q,S))*lens;
float e=length(p-q)/k,aa=1.2*px/k,rd=uShape.z*.5;
float m=(1.-smoothstep(rd-aa,rd+aa,e))*lens;
vec3 lit=min(uColor*uLook.x*(.85+.3*hash(q)),1.);
lit=mix(lit,vec3(1),.4*smoothstep(rd,0.,e));
c=mix(c,mix(vec3(uLook.w),lit,on),m);
c+=uColor*on*uLook.y*.6*exp(-e*e*8.);
c+=uColor*uLook.z*.25*exp(-max(field(p,S),0.)*6.)*(1.-smoothstep(.85,1.2,r));

vec2 g=pcg(uvec3(uvec2(fc),uint(uGrain.y)));
float l=dot(c,vec3(.3,.6,.1));
c+=(g.x+g.y-1.)*uGrain.x*(.35+l*(1.-l)*2.6);
o=vec4(clamp(c,0.,1.),1);
}`;

// A glass ball in front of a wall of LEDs: the orb's optics (refraction in and out of the ball,
// one exit per wavelength sample, Fresnel reflection of the studio window) on an exact sphere,
// with the rays leaving the ball traced on to the wall. So the ball works as a ball lens: past its
// focal length (~1.5 radii from its centre for glass) the LEDs behind show inverted and shrunk,
// closer they show upright and magnified, each wavelength landing on a slightly different LED.
// World as in the orb: camera at z = 4, screen uv over the short side, ball in the plane z = 0.
// The wall, at z = -uOrb.w, is a panel of signal heads as in the photos of LED signals: a grid of
// housings uShape.x apart (in screen uv), each showing a glyph of its own in that glyph's colour,
// and morphing into another one every 1 / uAuto.x s on average. The heads within about uAuto.y of
// the ball wake up: they morph into the glyph of the ball's zone (uW) in its colour (uColor) and
// light up from uLook.z to full; the morph is squeezed into a ring, so few heads stay halfway.
// uOrb: ball centre (uv), radius (uv), wall distance. uOptics: index, dispersion, samples, absorption.
// uGlass: reflection, specular, halo, rim lit with the signal's colour. uLight: window angle (rad),
// mullions, softness. Colours are linear; tone mapped and graded as the orb is.
export const LENS = `#version 300 es
precision highp float;
uniform vec2 uResolution,uAuto;
uniform vec3 uColor,uBg,uHousing,uGrain,uTint,uWindow,uWarm,uAmbient,uLight,uPalette[9];
uniform vec4 uShape,uLook,uOrb,uOptics,uGlass;
uniform float uExposure,uTime;
out vec4 o;
${GLYPHS_GLSL}
const float F=3.873;
float K,S,AA,RD,PX;

int pick(vec2 id,float n){return min(int(hash(id+n*vec2(1.7,9.1))*9.),8);}

// The panel at point P (screen uv).
vec3 wall(vec2 P){
float M=uShape.x;
vec2 id=floor(P/M+.5),p=(P-id*M)/(.46*M);
float r=length(p),f=fract(P.y/M+.5);
vec3 c=uBg+uHousing*1.6*smoothstep(.035,.015,min(f,1.-f));
vec3 h=uHousing*(1.-.45*smoothstep(.55,1.,r));
h+=vec3(.03)*smoothstep(.035,0.,abs(r-.965))*(.4+.6*smoothstep(-1.,1.,p.y));
c=mix(c,h,1.-smoothstep(1.-PX,1.+PX,r));

vec2 q=led(p,K,uGrain.z);
float t=uTime*uAuto.x+hash(id)*7.,n=floor(t),bl=smoothstep(.8,1.,fract(t));
int g0=pick(id,n),g1=pick(id,n+1.);
float d=mix(glyph(g0,q,S),glyph(g1,q,S),bl);
vec3 col=mix(uPalette[g0],uPalette[g1],bl);
vec2 dc=id*M-uOrb.xy;
float wake=smoothstep(.3,.7,exp(-.5*dot(dc,dc)/(uAuto.y*uAuto.y)));
if(wake>.01){d=mix(d,field(q,S),wake);col=mix(col,uColor,wake);}
col*=mix(uLook.z,1.,wake);

float lens=step(length(q),.9);
float on=smoothstep(K*.4,-K*.4,d)*lens;
float e=length(p-q)/K;
float m=(1.-smoothstep(RD-AA,RD+AA,e))*lens;
vec3 lit=col*uLook.x*(.85+.3*hash(q+id))*(1.+.6*smoothstep(RD,0.,e));
c=mix(c,mix(vec3(uLook.w),lit,on),m);
return c+col*on*uLook.y*.6*exp(-e*e*8.);}

// Where a ray from o along d meets the wall, in screen uv.
vec2 onWall(vec3 o,vec3 d){return (o.xy+d.xy*(-uOrb.w-o.z)/d.z)/((4.+uOrb.w)/F);}

float adist(float p,float a){return abs(mod(p-a+3.14159,6.28318)-3.14159);}
vec3 env(vec3 d){
vec3 c=uAmbient*(.15+.85*smoothstep(-.4,.9,d.y))+uColor*.04;
if(d.z<0.){
float th=atan(length(d.xy),-d.z),ph=atan(d.y,d.x),s=uLight.z;
float m=smoothstep(1.+.2*s,.85-.3*s,adist(ph,uLight.x))*smoothstep(.08,.3+.3*s,th)*smoothstep(1.2,.8-.2*s,th);
float g=fract((ph-uLight.x)/2.*uLight.y+.5);
m*=1.-(.85-.4*s)*(1.-smoothstep(0.,.06+.3*s,min(g,1.-g)));
c+=uWindow*m*(.55+.45*smoothstep(.2,1.,th));
float w=adist(ph,uLight.x-.65);
c+=uWarm*(smoothstep(.04+.08*s,0.,w)+.2*smoothstep(.3,0.,w))*smoothstep(.1,.35+.2*s,th);}
return c;}

vec3 hue(float s){return clamp(abs(mod(s*4.5+vec3(0,4,2),6.)-3.)-1.,0.,1.);}

void main(){
vec2 fc=gl_FragCoord.xy;
float mn=min(uResolution.x,uResolution.y);
vec2 uv=(2.*fc-uResolution)/mn;
K=2./uShape.y;S=uShape.w;RD=uShape.z*.5;
PX=2./mn/(.46*uShape.x);AA=1.2*PX/K;
vec3 ro=vec3(0,0,4),rd=normalize(vec3(uv,-F));
vec3 C=vec3(uOrb.xy*4./F,0);
float R=uOrb.z*4./F;
vec3 oc=ro-C;
float b=dot(oc,rd),h=b*b-dot(oc,oc)+R*R;
vec3 col=wall(uv);
// Halo: falls off with the distance from the ray to the centre, outside the ball.
float dl=length(cross(oc,rd))/R;
col+=uGlass.z*(uAmbient*.5+uColor*.15)*exp(-max(dl-1.,0.)*18.);
if(h>0.){
vec3 p=ro+rd*(-b-sqrt(h)),n=(p-C)/R;
float ior=uOptics.x;
AA=max(AA,.06);PX=max(PX,.03);
vec3 acc=vec3(0),ws=vec3(0);
int N=int(uOptics.z);
float th=0.;
for(int k=0;k<16;k++){if(k>=N)break;
float s=N>1?float(k)/float(N-1):.5;
vec3 w=N>2?hue(s):vec3(1);
float e=ior+uOptics.y*(s-.5);
vec3 r1=refract(rd,n,1./e);
th=-2.*dot(p-C,r1);
vec3 pe=p+r1*th,r2=refract(r1,-(pe-C)/R,e);
vec3 c=dot(r2,r2)<.5?env(reflect(r1,-(pe-C)/R))*.5:r2.z<0.?wall(onWall(pe,r2)):env(r2);
acc+=w*c;ws+=w;}
vec3 refr=acc/max(ws,1e-3)*exp(-th/R*uOptics.w*(1.-uTint));
float F0=pow((ior-1.)/(ior+1.),2.),fr=F0+(1.-F0)*pow(1.-max(dot(-rd,n),0.),5.);
vec3 rf=reflect(rd,n);
float sp=pow(max(dot(rf,normalize(vec3(-.5,.8,.6))),0.),80.)*uGlass.y;
vec3 ball=mix(refr,env(rf)*uGlass.x,fr)+sp;
ball+=pow(1.-max(dot(-rd,n),0.),3.)*(uGlass.z*uAmbient*.6+uGlass.w*uColor);
col=mix(col,ball,smoothstep(1.,1.-1.5*(2./mn)*(4./F)/R,dl));}
col=1.-exp(-col*uExposure);
col=pow(col,vec3(1./2.2));
vec2 g=pcg(uvec3(uvec2(fc),uint(uGrain.y)));
float l=dot(col,vec3(.3,.6,.1));
col+=(g.x+g.y-1.)*uGrain.x*(.35+l*(1.-l)*2.6);
o=vec4(clamp(col,0.,1.),1);
}`;
