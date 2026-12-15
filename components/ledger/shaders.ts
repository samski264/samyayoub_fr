// A spreadsheet with a chart typed into it, as in the newspaper data pages: each cell the chart
// covers is hatched and shows its figure in full ink, the others keep a faint one. Six charts,
// signed distances in chart units (y up, x in [-A, A], y in [-1, 1]) with a tone (+1 up, -1 down),
// averaged with the weights uW as the signal's glyphs are: 0 bars, 1 lines with a forecast,
// 2 pies, 3 tree, 4 tracking calendar, 5 candlesticks. Their data drifts and scrolls with uData.x.
// The figures tick: each cell gets a new value 1 / rate s apart on average and flashes up or down.
// Pointer, as in the home mosaic: uHeat holds one texel per cell, lit around the pointer and
// fading behind it; there the chart is sampled 2^L × 2^L times per cell, L = reveal × heat.
// uCell: cell width, height, row header width, column header height (px; headers 0 = none).
// uFrame: chart centre (px from the top left), px per chart unit.
// uFill: hatch spacing, hatch line width, outline width (px), quantize (0 = exact, 1 = per cell).
// uChart: dilate (cells lit within this share of half a cell of the chart), up / down tone.
// uData: time (s), updates per cell per s, share of cells holding data, flash.
// uText: glyph box height (px), atlas lod, faint figures, grid lines.
// uHeatFx: reveal (octaves), glow, figures lit, grid lines lit, all at full heat.
// uRange: selected cells, first column, row, last column, row (x < 0 = none).
// uGrain: grain, frame, device px per CSS px. Colours are sRGB.
export const GLYPH_CHARS = "0123456789.-+ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export const LEDGER = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform vec2 uChart;
uniform vec3 uPaper,uInk,uAccent,uUp,uDown,uGrain;
uniform vec4 uCell,uFrame,uFill,uData,uText,uHeatFx,uRange;
uniform float uW[6];
uniform sampler2D uFont,uHeat;
out vec4 o;
const float A=1.6,NG=${GLYPH_CHARS.length}.,GA=34./64.;
float T;

float h1(float x){return fract(sin(x*127.1+.31)*43758.5453);}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(float x){float i=floor(x),f=fract(x);return mix(h1(i),h1(i+1.),f*f*(3.-2.*f));}
float seg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.));}
float box(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
vec2 U(vec2 a,vec2 b){return a.x<b.x?a:b;}
vec2 pcg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;
v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return vec2(v.xy)/4294967295.;}

// Ranked changes, from +0.85 down to -0.85, each bar drifting.
vec2 bars(vec2 p){
const float N=12.;
float w=2.*A/N,i=clamp(floor((p.x+A)/w),0.,N-1.);
vec2 d=vec2(1e9,0);
for(float k=-1.;k<=1.;k++){float j=i+k;if(j<0.||j>=N)continue;
float v=mix(.85,-.85,j/(N-1.))+.45*(vn(j*3.1+T*.3)-.5);
d=U(d,vec2(box(p-vec2(-A+(j+.5)*w,v*.5),vec2(w*.36,max(abs(v)*.5,.015))),sign(v)));}
return d;}

// Three series coming in from the right, dashed past the forecast line.
float lineY(float x,float k){return (k-1.)*.42+(.3-.25*k)*x+.22*(vn(x*2.2+T*.5+k*7.3)*2.-1.);}
vec2 lines(vec2 p){
float d=box(p-vec2(.6,0),vec2(.008,1));
for(float k=0.;k<3.;k++){
float y=lineY(p.x,k),s=(lineY(p.x+.01,k)-y)/.01,e=abs(p.y-y)/sqrt(1.+s*s)-.035;
if(p.x>.6)e=max(e,(abs(fract(p.x*3.5)-.5)-.3)/3.5);
d=min(d,e);}
return vec2(max(d,abs(p.x)-A),0);}

// Two pies, each split by two radii at its share.
float pie(vec2 p,float r,float share){
float a=1.5708,b=a-6.2832*share;
float g=min(seg(p,vec2(0),r*1.2*vec2(cos(a),sin(a))),seg(p,vec2(0),r*1.2*vec2(cos(b),sin(b))))-.035;
return max(length(p)-r,-g);}
vec2 pies(vec2 p){
return vec2(min(pie(p+vec2(.82,0),.7,.05+.25*vn(T*.25)),pie(p-vec2(.82,0),.7,.11+.3*vn(T*.25+4.))),0);}

// A breakdown: root, four branches of two or three leaves, each leaf a bar of its value.
vec2 tree(vec2 p){
float d=seg(p,vec2(-1.5,.66),vec2(-1.5,-.66));
vec2 r=vec2(1e9,0);
for(int i=0;i<4;i++){
float y=.66-float(i)*.44,n=float(2+i%2);
d=min(d,seg(p,vec2(-1.5,y),vec2(-.8,y)));
d=min(d,seg(p,vec2(-.8,y+(n-1.)*.09),vec2(-.8,y-(n-1.)*.09)));
for(int j=0;j<3;j++){if(j>=int(n))break;
float yj=y+((n-1.)*.5-float(j))*.18,len=.3+1.3*vn(float(i*3+j)*2.7+T*.2);
d=min(d,seg(p,vec2(-.8,yj),vec2(-.15,yj)));
r=U(r,vec2(box(p-vec2(-.05+len*.5,yj),vec2(len*.5,.055)),1));}}
return U(vec2(d-.025,0),r);}

// Seven rows of days scrolling left, each square as big as that day's count.
vec2 calendar(vec2 p){
const float s=.2;
float r=T*.4,x=p.x+A+fract(r)*s,c=floor(x/s),row=clamp(floor((p.y+.7)/s),0.,6.);
vec2 l=vec2(x-(c+.5)*s,p.y+.7-(row+.5)*s);
float day=c+floor(r),v=hash(vec2(day,row))*(.4+.6*vn(day*.3));
v=v<.15?0.:.3+.7*v;
return vec2(max(max(box(l,vec2(s*.44*v)),abs(p.y)-.7),abs(p.x)-A),1);}

// Price candles scrolling left: body from open to close, wick from low to high.
float price(float k){return .72*(vn(k*.3)*2.-1.)+.12*(h1(k*1.3)-.5);}
vec2 candles(vec2 p){
const float w=.2;
float r=T*.5,c=floor((p.x+A)/w+fract(r));
vec2 d=vec2(1e9,0);
for(float k=-1.;k<=1.;k++){float j=c+k,id=j+floor(r),x=-A+(j+.5-fract(r))*w;
float a=price(id),b=price(id+1.),hi=max(a,b)+.04+.12*h1(id*7.1),lo=min(a,b)-.04-.12*h1(id*3.3);
float e=min(box(p-vec2(x,(a+b)*.5),vec2(w*.3,max(abs(b-a)*.5,.012))),box(p-vec2(x,(hi+lo)*.5),vec2(.014,(hi-lo)*.5)));
d=U(d,vec2(e,b>a?1.:-1.));}
return vec2(max(d.x,abs(p.x)-A),d.y);}

vec2 chart(int i,vec2 p){
if(i==0)return bars(p);
if(i==1)return lines(p);
if(i==2)return pies(p);
if(i==3)return tree(p);
if(i==4)return calendar(p);
return candles(p);}

vec2 field(vec2 p){
vec2 d=vec2(0);float w=0.;
for(int i=0;i<6;i++)if(uW[i]>.002){d+=uW[i]*chart(i,p);w+=uW[i];}
return d/max(w,1e-4);}

vec2 toChart(vec2 q){return (q-uFrame.xy)*vec2(1,-1)/uFrame.z;}

float glyph(int i,vec2 uv){return textureLod(uFont,vec2((float(i)+clamp(uv.x,.02,.98))/NG,uv.y),uText.y).a;}

// Glyph k from the right of v as the sheet shows it, -1 = blank: with one decimal and a sign
// in the percent columns, as a whole number in the others.
int numChar(float v,int k,bool pct){
int m=int(abs(v)*(pct?10.:1.)+.5);
if(pct){if(k==0)return m%10;if(k==1)return 10;m/=10;k-=2;}
int nd=1;for(int t=m;t>=10;t/=10)nd++;
if(k<nd){int p=1;for(int i=0;i<k;i++)p*=10;return (m/p)%10;}
if(k==nd)return v<0.?11:pct?12:-1;
return -1;}

float val(vec2 cell,float n,bool pct){
float b=hash(cell+.5),m=vn(n*.37+b*40.);
return pct?(b*90.-45.)*.6+18.*(m*2.-1.):floor(40.+900.*b*b)*(.7+.6*m);}

void main(){
T=uData.x;
vec2 fc=gl_FragCoord.xy,q=vec2(fc.x,uResolution.y-fc.y);
vec2 cs=uCell.xy,s=q-uCell.zw,cell=floor(s/cs),l=s-cell*cs;
float P=uGrain.z,gh=uText.x,gw=gh*GA;
vec4 R=uRange;
bool inC=R.x>=0.&&cell.x>=R.x&&cell.x<=R.z,inR=R.x>=0.&&cell.y>=R.y&&cell.y<=R.w;
vec3 c=uPaper;

if(s.x>=0.&&s.y>=0.){
ivec2 ic=ivec2(cell);
float h=all(lessThan(ic,textureSize(uHeat,0)))?texelFetch(uHeat,ic,0).r:0.;

vec2 ss=cs*exp2(-floor(uHeatFx.x*h+.5)),sc=(floor(s/ss)+.5)*ss+uCell.zw;
vec2 f=field(toChart(mix(q,sc,uFill.w)));
float px=1./uFrame.z,on=smoothstep(px,-px,f.x-uChart.x*.5*ss.y*px);
vec3 ink=mix(uInk,f.y>0.?uUp:uDown,abs(f.y)*uChart.y);
float g=fract((q.x+q.y)/uFill.x),hatch=clamp(uFill.y*.5-min(g,1.-g)*uFill.x*.7071+.5,0.,1.);
c=mix(c,ink,on*(.06+.94*hatch));

bool pct=hash(vec2(cell.x,3.7))<.55;
float has=step(hash(cell*1.7+.1),uData.z)*step(hash(vec2(cell.x,9.1)),.85);
float rt=uData.y*(.5+hash(cell+.3)),ph=T*rt+hash(cell)*9.,n=floor(ph);
float v=val(cell,n,pct),v0=val(cell,n-1.,pct);
float fl=has*uData.w*exp(-3.*fract(ph)/max(rt,1e-3));
c=mix(c,v>v0?uUp:uDown,fl*.45);
c=mix(c,uAccent,uHeatFx.y*h*.22);
if(inC||inR)c=mix(c,uAccent,inC&&inR?.14:.05);
c=mix(c,uInk,step(min(l.x,l.y),P)*min(uText.w+uHeatFx.w*h,1.));

if(has>.5){
float sx=(cs.x-gw*.7-l.x)/gw,y=(l.y-(cs.y-gh)*.5)/gh;
if(sx>=0.&&y>=0.&&y<1.){int ch=numChar(v,int(sx),pct);
if(ch>=0)c=mix(c,uInk,glyph(ch,vec2(1.-fract(sx),y))*mix(uText.z,1.,max(on,uHeatFx.z*h)));}}

if(uFill.z>0.){
vec2 e=uFill.w>0.?field(toChart(q)):f;
c=mix(c,uInk,clamp(uFill.z*.5-abs(e.x)*uFrame.z+.5,0.,1.));}
}else{
c=mix(uPaper,uInk,.045);
bool col=s.y<0.&&s.x>=0.,row=s.x<0.&&s.y>=0.,hot=(col&&inC)||(row&&inR);
if(hot)c=mix(c,uAccent,.16);
float a=0.;
if(col){
int i=int(cell.x),len=i<26?1:2;
vec2 r=(vec2(l.x,q.y)-vec2((cs.x-float(len)*gw)*.5,(uCell.w-gh)*.5))/vec2(gw,gh);
if(r.y>=0.&&r.y<1.&&r.x>=0.&&r.x<float(len)){int k=int(r.x);
a=glyph(13+(len==1?i:k==0?i/26-1:i%26),fract(r));}
c=mix(c,uInk,step(l.x,P)*.25);
c=mix(c,hot?uAccent:uInk,step(uCell.w-(hot?2.*P:P),q.y)*(hot?1.:.35));}
else if(row){
int i=int(cell.y)+1,len=i<10?1:i<100?2:3;
vec2 r=(vec2(q.x,l.y)-vec2((uCell.z-float(len)*gw)*.5,(cs.y-gh)*.5))/vec2(gw,gh);
if(r.y>=0.&&r.y<1.&&r.x>=0.&&r.x<float(len)){int k=len-1-int(r.x),p=1;
for(int j=0;j<k;j++)p*=10;
a=glyph((i/p)%10,fract(r));}
c=mix(c,uInk,step(l.y,P)*.25);
c=mix(c,hot?uAccent:uInk,step(uCell.z-(hot?2.*P:P),q.x)*(hot?1.:.35));}
c=mix(c,hot?uAccent:uInk,a*(hot?1.:.55));
}

// The selection, its border across the grid lines and the fill handle at its bottom right.
if(R.x>=0.){
vec2 a0=uCell.zw+R.xy*cs,a1=uCell.zw+(R.zw+1.)*cs;
c=mix(c,uAccent,step(abs(box(q-(a0+a1)*.5,(a1-a0)*.5)),P));
vec2 hq=abs(q-a1);
float hm=max(hq.x,hq.y);
c=mix(c,uPaper,step(hm,3.5*P));
c=mix(c,uAccent,step(hm,2.5*P));}

vec2 gg=pcg(uvec3(uvec2(fc),uint(uGrain.y)));
float lum=dot(c,vec3(.3,.6,.1));
c+=(gg.x+gg.y-1.)*uGrain.x*(.35+lum*(1.-lum)*2.6);
o=vec4(clamp(c,0.,1.),1);
}`;
