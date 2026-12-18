precision highp float;
/** @resolution */
uniform vec2 u_resolution;
/**
 * @label Image
 * @content
 */
uniform sampler2D u_image;
/**
 * @label Effet LED (0 = photo)
 * @default 1
 * @range 0, 1
 */
uniform float u_mix;
/**
 * @label LED sur la hauteur
 * @default 48
 * @range 8, 160
 */
uniform float u_cells;
/**
 * @label Diamètre des LED
 * @default 0.8
 * @range 0.2, 1
 */
uniform float u_dot;
/**
 * @label Luminosité
 * @default 1.2
 * @range 0.5, 3
 */
uniform float u_gain;
/**
 * @label Contraste
 * @default 1.6
 * @range 0.5, 3
 */
uniform float u_contrast;
/**
 * @label Fond
 * @color
 * @default #050507
 */
uniform vec3 u_bg;
/**
 * @label Impression (0 → 1)
 * @default 1
 * @range 0, 1
 */
uniform float u_print;
/**
 * @label Couleur des LED
 * @color
 * @default #ff8c00
 */
uniform vec3 u_color;
/**
 * @label Monochrome
 * @default 1
 * @range 0, 1
 */
uniform float u_mono;
/**
 * @label Allumer les zones sombres
 * @default 1
 * @range 0, 1
 */
uniform float u_invert;
/**
 * @label Seuil
 * @default 0.25
 * @range 0, 1
 */
uniform float u_threshold;
void main(){vec2 px=gl_FragCoord.xy;float s=u_resolution.y/u_cells;vec2 g=px/s;vec2 f=fract(g)-.5;vec2 c=(floor(g)+.5)*s;
vec4 src=texture2D(u_image,px/u_resolution);vec4 cell=texture2D(u_image,c/u_resolution);
float m=1.-smoothstep(u_dot*.5-.08,u_dot*.5+.02,length(f));
float lum=dot(cell.rgb,vec3(.3,.59,.11));float v=mix(lum,1.-lum,u_invert);float I=pow(smoothstep(u_threshold,1.,v),1./u_contrast);vec3 lit=mix(min(pow(cell.rgb,vec3(u_contrast))*u_gain,1.),mix(vec3(.075),min(u_color*u_gain+I*.25,1.),I),u_mono);
float row=1.-c.y/u_resolution.y;lit=mix(vec3(.075),lit,step(row,u_print));lit=mix(lit,vec3(1.),step(abs(row-u_print),.6/u_cells)*step(.001,u_print)*step(u_print,.999));
vec3 led=mix(u_bg,lit,m)*src.a;
gl_FragColor=vec4(mix(src.rgb,led,u_mix),src.a);}