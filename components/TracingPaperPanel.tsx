'use client'

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { DS } from '@/components/designSystem'
import styles from './TracingPaperPanel.module.css'

/*
 * TracingPaperPanel — a sheet of tracing paper tilted in 3D.
 *
 * The tilt, blur, sheen, edge and shadow are pure CSS.
 * `grain` adds one GLSL pass: paper fibres drawn once into a canvas,
 * laid over the sheet as a transparent layer. No animation loop, no dependency.
 */

type TracingPaperPanelProps = {
  children?: ReactNode
  className?: string
  /** Tilt in degrees */
  rotateX?: number
  rotateY?: number
  rotateZ?: number
  /** Backdrop blur in px (default 10) */
  blur?: number
  /** Milkiness of the paper, 0 to 1 (default 0.5) */
  opacity?: number
  /** Draw paper fibres with a fragment shader (default true) */
  grain?: boolean
  /** Straighten the sheet on hover (default true) */
  settleOnHover?: boolean
  style?: CSSProperties
}

const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`

const FRAG = `precision highp float;
uniform vec2 r;
uniform vec3 uInk;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int k=0;k<5;k++){v+=a*n(p);p*=2.03;a*=.5;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/r.y;
  // long fibres: noise stretched along a slight diagonal
  vec2 q=mat2(.94,-.34,.34,.94)*uv;
  float fib=fbm(q*vec2(16.,70.));
  fib=smoothstep(.6,.9,fib)*.5;
  // cloudy pulp, as tracing paper is never even
  float pulp=fbm(uv*5.)*.25;
  // fine tooth
  float tooth=(h(gl_FragCoord.xy)-.5)*.08;
  float d=clamp(fib+pulp+tooth,0.,1.);
  // dark fibres on transparent, premultiplied: the backdrop still shows through
  float a=d*.22;
  gl_FragColor=vec4(uInk*a,a);
}`

function drawGrain(canvas: HTMLCanvasElement) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const w = Math.max(1, Math.round(canvas.clientWidth * dpr))
  const h = Math.max(1, Math.round(canvas.clientHeight * dpr))
  canvas.width = w
  canvas.height = h

  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true })
  if (!gl) return false

  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    return s
  }
  const prog = gl.createProgram()!
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT))
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG))
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false
  gl.useProgram(prog)

  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(prog, 'p')
  gl.enableVertexAttribArray(loc)
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
  gl.uniform2f(gl.getUniformLocation(prog, 'r'), w, h)
  const ink = parseInt(DS.ink.slice(1), 16)
  gl.uniform3f(
    gl.getUniformLocation(prog, 'uInk'),
    (ink >> 16) / 255,
    ((ink >> 8) & 255) / 255,
    (ink & 255) / 255,
  )

  gl.viewport(0, 0, w, h)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  return true
}

export default function TracingPaperPanel({
  children,
  className,
  rotateX = 8,
  rotateY = -18,
  rotateZ = 0,
  blur = 10,
  opacity = 0.5,
  grain = true,
  settleOnHover = true,
  style,
}: TracingPaperPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!grain || !canvas) return
    let frame = 0
    const redraw = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (!drawGrain(canvas)) canvas.style.display = 'none'
      })
    }
    redraw()
    const ro = new ResizeObserver(redraw)
    ro.observe(canvas)
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
    }
  }, [grain])

  const backdrop = `blur(${blur}px) saturate(0.55) brightness(1.06)`

  const vars = {
    '--tp-rx': `${rotateX}deg`,
    '--tp-ry': `${rotateY}deg`,
    '--tp-rz': `${rotateZ}deg`,
    '--tp-opacity': opacity,
    ...style,
  } as CSSProperties

  return (
    <div
      className={[styles.scene, className].filter(Boolean).join(' ')}
      data-settle={settleOnHover}
      style={vars}
    >
      <div className={styles.sheet}>
        <div className={styles.shadow} aria-hidden />
        <div className={styles.paper} style={{ backdropFilter: backdrop, WebkitBackdropFilter: backdrop }}>
          {grain && <canvas ref={canvasRef} className={styles.grain} aria-hidden />}
          <div className={styles.content}>{children}</div>
        </div>
        <div className={styles.edge} aria-hidden />
      </div>
    </div>
  )
}
