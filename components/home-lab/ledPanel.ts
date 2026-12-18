import { VERT } from "@/components/webgl/shaders";

// Cells lit in the orb's mosaic: one square cell per texel of uTex, uShape.z mosaic tiles along
// its side, lit in the texel's colour by its alpha, with the mosaic's line along the edges of its
// tiles. The texture is read again filtered for the glow the lit cells spill around them.
// On black: meant to be screened over the orb.
// uBox: the first cell's corner in px from the canvas' bottom left, then the side of a cell in px.
// uLook: gain, glow, light of the unlit cells, edge line.
// uShape: side of the lit shape (share of the cell), its rounding (0 = square, 1 = disc), tiles per cell.
// uCursor: tracked column, strength; its cells are a little brighter, lit or not.
// Grain as in the signal: a pcg hash per pixel and frame, triangular.
// uFade: the light, down to none at 0; screened, as the panel's opacity would.
const PANEL = `#version 300 es
precision highp float;
uniform float uFade;
uniform vec2 uCursor,uGrain;
uniform vec3 uBox,uShape;
uniform sampler2D uTex;
uniform vec4 uLook;
out vec4 o;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec2 pcg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;
v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return vec2(v.xy)/4294967295.;}
void main(){
vec2 fc=gl_FragCoord.xy,size=vec2(textureSize(uTex,0));
vec2 g=(fc-uBox.xy)/uBox.z,id=floor(g);
vec3 c=vec3(0);
if(id.x>=0.&&id.y>=0.&&id.x<size.x&&id.y<size.y){
vec4 t=texelFetch(uTex,ivec2(id),0);
vec2 f=fract(g*uShape.z);
float line=1.-smoothstep(0.,1.5,min(min(f.x,1.-f.x),min(f.y,1.-f.y))*uBox.z/uShape.z);
float hf=uShape.x*.5,r=uShape.y*hf;
vec2 q=abs(g-id-.5)-hf+r;
float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r;
float m=uShape.x>=1.&&uShape.y<=0.?1.:1.-smoothstep(-.75,.75,d*uBox.z);
float cur=uCursor.y*(1.-min(abs(id.x-uCursor.x),1.));
vec3 lit=t.rgb*uLook.x*(.85+.3*hash(id))*(1.+.6*cur);
c=mix(vec3(uLook.z+.1*cur),lit*m,t.a)*(1.+uLook.w*2.*line);
vec4 b=texture(uTex,g/size);
c+=b.rgb*b.a*b.a*uLook.y*.22;
vec2 n=pcg(uvec3(uvec2(fc),uint(uGrain.y)));
float l=dot(min(c,1.),vec3(.3,.6,.1));
c+=(n.x+n.y-1.)*uGrain.x*(.35+l*(1.-l)*2.6)*step(.03,l);}
o=vec4(clamp(c,0.,1.)*uFade,1);
}`;

const UNIFORMS = [
  "uBox",
  "uCursor",
  "uTex",
  "uLook",
  "uShape",
  "uGrain",
  "uFade",
] as const;

/** Where the cells go in the canvas, in device px: the canvas' size, the first cell's corner from its bottom left, a cell's side. */
export type Box = { w: number; h: number; x: number; y: number; cell: number };

export type Look = {
  gain: number;
  /** Light the lit cells spill around them. */
  glow: number;
  /** Light of the unlit cells. */
  off: number;
  /** The mosaic's line along the edges of the tiles: above 0 brightens them. */
  line: number;
  grain: number;
  /** Side of the lit shape, as a share of the cell. */
  fill: number;
  /** 0 = square, 1 = disc. */
  round: number;
  /** Mosaic tiles along the side of a cell. */
  per: number;
};

export type LedPainter = {
  /**
   * Draws `cols` × `rows` cells into the framebuffer bound, `box.w` × `box.h` px: `cells` is RGBA,
   * a byte each, rows from the bottom; `column` is the tracked one and `strength` how much it
   * shows, 0 to 1; `fade` dims the whole, 0 to 1.
   * Only within `clip` (x, y from the bottom, width, height, in px), screened over what is drawn.
   */
  draw(
    cells: Uint8Array,
    cols: number,
    rows: number,
    box: Box,
    look: Look,
    column: number,
    strength: number,
    fade: number,
    clip: number[],
  ): void;
};

/** The cells of the orb's mosaic, drawn in `gl`, which may draw other things too. */
export function ledPainter(gl: WebGL2RenderingContext): LedPainter {
  const p = gl.createProgram()!;
  for (const [type, src] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, PANEL],
  ] as const) {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(sh));
    gl.attachShader(p, sh);
    gl.deleteShader(sh);
  }
  gl.linkProgram(p);
  const u = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(p, n)])) as Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  let frame = 0;

  return {
    draw(cells, cols, rows, box, look, column, strength, fade, clip) {
      gl.viewport(0, 0, box.w, box.h);
      gl.useProgram(p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        cols,
        rows,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        cells,
      );
      gl.uniform1i(u.uTex, 0);
      gl.uniform3f(u.uBox, box.x, box.y, box.cell);
      gl.uniform4f(u.uLook, look.gain, look.glow, look.off, look.line);
      gl.uniform3f(u.uShape, look.fill, look.round, look.per);
      gl.uniform2f(u.uCursor, column, strength);
      gl.uniform2f(u.uGrain, look.grain, frame++);
      gl.uniform1f(u.uFade, fade);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(clip[0], clip[1], clip[2], clip[3]);
      // Screen: what is there, lightened by the cells' light, as much as that light is.
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ZERO, gl.ONE);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.BLEND);
      gl.disable(gl.SCISSOR_TEST);
    },
  };
}
