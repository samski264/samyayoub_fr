import { LED as PANEL, VERT } from "@/components/webgl/context/shaders";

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
