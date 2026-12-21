precision highp float;
// Port of components/webgl/SignalHero.tsx (scenes signals, builds, commits) and
// components/webgl/context/shaders/led.glsl (look), with the settings of SCHEMAS
// (components/webgl/controls/settings.ts) as uniforms.
// The panel starts at the node's top left, as in the slot of the site.
/** @resolution */
uniform vec2 u_resolution;
/** @time */
uniform float u_time;
/**
 * @label Couleur de la scène (SCHEMAS.colors)
 * @color
 * @default #4e69c2
 */
uniform vec3 u_color;
/**
 * @label Scène : 0 signals, 1 builds, 2 commits
 * @default 0
 * @range 0, 2
 */
uniform float u_scene;
/**
 * @label Tuile de la mosaïque en px (hauteur d'écran / tiles)
 * @default 4.295
 */
uniform float u_tile;
/**
 * @label per : tuiles par cellule
 * @default 1
 */
uniform float u_per;
/**
 * @label width : largeur en tuiles
 * @default 42
 */
uniform float u_width;
/**
 * @label height : hauteur en tuiles
 * @default 9
 */
uniform float u_height;
/**
 * @label gain
 * @default 1.6
 */
uniform float u_gain;
/**
 * @label glow
 * @default 1.8
 */
uniform float u_glow;
/**
 * @label off : lumière des cellules éteintes
 * @default 0
 */
uniform float u_off;
/**
 * @label line : ligne de la mosaïque
 * @default 0.3
 */
uniform float u_line;
/**
 * @label grain
 * @default 0.05
 */
uniform float u_grain;
/**
 * @label fill : côté du point (part de la cellule)
 * @default 0.28
 * @range 0, 1
 */
uniform float u_fill;
/**
 * @label round : 0 carré, 1 disque
 * @default 0
 * @range 0, 1
 */
uniform float u_round;
/**
 * @label speed
 * @default 1
 */
uniform float u_speed;
/**
 * @label Décalage dans l'animation (s)
 * @default 0
 */
uniform float u_offset;

float W,H;bool FINE;
float h1(float n){return fract(sin(n*127.1+311.7)*43758.5453);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float rnd(float v){return floor(v+.5);}
float ease(float v){return v*v*(3.-2.*v);}

float sigRow(float x,float k,float t,float lane){
float a=t*1.6+x*(FINE?.11:.22);
float sensor=.5+.5*(.62*sin(a)+.28*sin(a*2.3+1.)+.1*sin(a*5.1));
float wide=FINE?5.:3.,pace=FINE?7.:4.,rd=FINE?24.:12.;
float bit=h1(floor((x+floor(t*pace))/wide))>.5?1.:0.;
float turn=mod(x+floor(t*pace*1.4),rd)/rd;
float cyc=turn<.5?turn*2.:(turn<.8?1.:0.);
float v=k<.5?cyc:(k<1.5?bit:sensor);
return k*(lane+1.)+rnd(v*(lane-1.));}
float signals(float x,float y,float t){
float lane=max(floor((H-2.)/3.),2.);
for(int i=0;i<3;i++){float k=float(i);
float r=sigRow(x,k,t,lane);float f=x>0.?sigRow(x-1.,k,t,lane):r;
if(y>=min(f,r)&&y<=max(f,r))return 1.;}
return 0.;}
float builds(float x,float y,float t){
float pitch=W<56.?2.:3.;
float bars=floor(W/pitch);
float spec=rnd(H*.78);
float at=mod(t,8.);
float head=min(at/4.5,1.)*(bars+2.);
float up=1.-clamp((at-8.+.6)/.6,0.,1.);
float v=0.;
if(mod(x,2.)<.5&&y==spec)v=.3;
float i=floor(x/pitch);
if(i<bars&&x<(i+1.)*pitch-1.){
float full=(.1+.9*ease(i/(bars-1.)))*(H-1.)*(.9+.2*h1(i*7.3));
float hgt=rnd(min(full,H)*ease(clamp(head-i,0.,1.))*up);
if(y<hgt)v=max(v,y>=spec?1.:.6);}
return v;}
float commits(float x,float y,float t){
float main=floor(H/2.);
float wx=x+floor(t*(FINE?5.:3.));
float every=FINE?6.:4.,each=FINE?4.:3.,l0=FINE?2.:1.,l1=FINE?4.:3.,t0=FINE?6.:4.,t1=FINE?6.:4.;
float v=0.;
if(y==main)v=mod(wx,every)>.5?.4:1.;
for(int b=0;b<3;b++){float fb=float(b);
float period=b==0?(FINE?26.:16.):(b==1?(FINE?41.:25.):(FINE?57.:35.));
float rise=b==0?.3:(b==1?-.38:.45);
float k=floor(wx/period);
if(h1(k*13.7+fb*3.1)<.2)continue;
float size=max(rnd(abs(rise)*H),1.);
float start=l0+floor(h1(k*5.3+fb)*l1);
float len=max(period-t0-floor(h1(k*9.1+fb)*t1),2.*size+2.);
float d=wx-k*period-start;
if(d<0.||d>len)continue;
float off=min(min(d,len-d),size);
bool node=off==size&&mod(wx,each)<.5;
if(y==main+sign(rise)*off)v=max(v,node?1.:.4);}
return v;}
float cellAt(vec2 id,float t){
if(id.x<0.||id.y<0.||id.x>=W||id.y>=H)return 0.;
return u_scene<.5?signals(id.x,id.y,t):(u_scene<1.5?builds(id.x,id.y,t):commits(id.x,id.y,t));}

void main(){
float per=max(floor(u_per+.5),1.);
W=max(floor(u_width/per),4.);H=max(floor(u_height/per),4.);FINE=per<2.;
float cell=u_tile*per;
float t=u_time*u_speed+u_offset;
// Cells from the panel's bottom left; the panel hangs from the node's top left.
vec2 p=vec2(gl_FragCoord.x,gl_FragCoord.y-(u_resolution.y-H*cell));
vec2 g=p/cell,id=floor(g);
vec3 c=vec3(0);
if(id.x>=0.&&id.y>=0.&&id.x<W&&id.y<H){
float a=cellAt(id,t);
vec2 f=fract(g*per);
float line=1.-smoothstep(0.,1.5,min(min(f.x,1.-f.x),min(f.y,1.-f.y))*cell/per);
float hf=u_fill*.5,r=u_round*hf;
vec2 q=abs(g-id-.5)-hf+r;
float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r;
float m=u_fill>=1.&&u_round<=0.?1.:1.-smoothstep(-.75,.75,d*cell);
vec3 lit=u_color*u_gain*(.85+.3*h2(id));
c=mix(vec3(u_off),lit*m,a)*(1.+u_line*2.*line);
// Glow: the cells read again, filtered, as the texture in led.glsl.
vec2 s=g-.5,i0=floor(s),w=fract(s);
float b=mix(mix(cellAt(i0,t),cellAt(i0+vec2(1,0),t),w.x),mix(cellAt(i0+vec2(0,1),t),cellAt(i0+vec2(1,1),t),w.x),w.y);
c+=u_color*b*b*u_glow*.22;
float n=h2(gl_FragCoord.xy+fract(u_time*60.)*17.)+h2(gl_FragCoord.yx+fract(u_time*61.)*13.);
float l=dot(min(c,1.),vec3(.3,.6,.1));
c+=(n-1.)*u_grain*(.35+l*(1.-l)*2.6)*step(.03,l);}
c=clamp(c,0.,1.);
gl_FragColor=vec4(c,max(c.r,max(c.g,c.b)));
}