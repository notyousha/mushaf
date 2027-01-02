/**
 * The recording pill's clear glass and the light in it, drawn on the graphics chip. One colour swells with the voice, white with
 * its breath and letters; both bend at the rim and under the round button, and fall through on to the paper.
 */
export const LIGHT_W = 340
export const LIGHT_H = 144

const FRAG = `precision highp float;
uniform float K;uniform vec2 S;uniform vec2 P;uniform float lo,hi,on,dx,night;
uniform vec3 HONEY,AMBER;
const vec3 PEARL=vec3(1.,.995,.97);
float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float lobe(vec2 p,vec2 c,vec2 s){vec2 q=(p-c)/s;return exp(-dot(q,q));}
// The clouds: colour in rgb, how much of it in a.
vec4 cloud(vec2 p){
  float r=S.y,A=S.x-r,wide=A/90.;
  p.x-=r*.9;
  p+=vec2(sin(p.y*.085+P.x*.9),sin(p.x*.045+P.x*.7)*.8)*(3.+lo*9.)+vec2(0.,sin(p.x*.09-P.y)*hi*5.);
  float h=lobe(p,vec2(sin(P.x*.41)*16.*wide,5.*sin(P.x*.53)),vec2(mix(40.,92.,lo)*wide,mix(20.,38.,lo)))*mix(.62,1.,lo);
  float m=lobe(p,vec2(-26.*wide+sin(P.x*.63+2.)*22.*wide,-r*.62+lo*10.),vec2(mix(30.,62.,lo)*wide,mix(13.,27.,lo)))*mix(.30,.92,lo);
  float w=lobe(p,vec2(30.*wide+cos(P.y*.47)*26.*wide,r*.42*sin(P.y*.6+1.)),vec2(mix(20.,58.,hi)*wide,mix(12.,27.,hi)))*mix(.55,1.,hi);
  vec4 c=vec4(HONEY,h);
  c=vec4(mix(c.rgb,AMBER,m),1.-(1.-c.a)*(1.-m*.9));
  return vec4(mix(c.rgb,PEARL,w),max(c.a,w*.92));
}
void main(){
  vec2 p=gl_FragCoord.xy/K-vec2(${LIGHT_W / 2}.,${LIGHT_H / 2}.);
  float r=S.y,d=box(p,S,r);
  vec2 n=normalize(p-vec2(clamp(p.x,-S.x+r,S.x-r),0.)+1e-4);
  float inside=smoothstep(.5,-.5,d);
  float live=mix(.55,1.,on);
  // the rim bends what is behind it, each colour a little differently
  float k=smoothstep(-13.,0.,d);k*=k;
  vec2 c=vec2(dx,0.);float R=r-5.,l=length(p-c),key=smoothstep(.5,-.5,l-R),z=l/R;
  vec2 q=mix(p-n*k*22.,c+(p-c)*(.7+.6*z*z*z),key);
  vec4 C=cloud(q);
  C.rgb=mix(C.rgb,vec3(cloud(q-n*k*5.).r,C.g,cloud(q+n*k*6.).b),k);
  C.a*=live;
  // clear glass: pale by day, smoke by night
  vec3 body=mix(vec3(1.,1.,.985),vec3(.17,.19,.175),night);
  float a=mix(.44,.50,night)+.12*smoothstep(-r,r,p.y)*(1.-night);
  vec3 col=mix(body,C.rgb,C.a);
  a=mix(a,mix(.95,.97,night),C.a);
  // the key
  vec3 ink=mix(vec3(.09,.11,.09),vec3(1.),night);
  col=mix(col,mix(col,ink,mix(.13,.16,night)),key);
  a=mix(a,max(a,.62),key);
  col+=smoothstep(1.,.1,abs(l-R+.6))*.22*max(0.,(p.y)/R);
  // bevel: bright inner edge, fine dark line outside, both carrying the light next to them
  vec4 near=cloud(p-n*11.);near.a*=live;
  float bevel=smoothstep(-4.2,-1.6,d)*smoothstep(-.3,-1.3,d),face=.5+.5*abs(n.y);
  vec3 shine=mix(vec3(1.),near.rgb*1.06,near.a*.55);
  col=mix(col,shine,bevel*face*mix(.95,.55,night));
  a=mix(a,1.,bevel*face*mix(.95,.55,night));
  float line=smoothstep(-1.5,-.4,d);
  vec3 edge=mix(mix(vec3(.36,.41,.35),vec3(.75,.8,.74),night),near.rgb*mix(.72,1.,night),near.a*.75);
  col=mix(col,edge,line*.62);a=mix(a,.8,line*.6);
  // light thrown through the glass on to the paper
  vec4 O=cloud(p*vec2(.96,.55)+vec2(0.,6.));
  float fall=exp(-max(d,0.)/mix(7.,15.,lo))*(.62-.38*clamp(p.y/r,-1.,1.));
  float oa=O.a*fall*on*(.10+.62*max(lo,hi*.6))*smoothstep(${LIGHT_H / 2}.,${LIGHT_H / 2 - 22}.,abs(p.y))*(1.-inside);
  vec3 oc=mix(O.rgb,HONEY,.35);
  a*=inside;
  oa=max(0.,oa+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.012*step(.004,oa));
  gl_FragColor=vec4(clamp(col,0.,1.)*a+oc*oa,a+oa);
}`

export type Glow = {
  /** The pill, in px, and the middle of its round button from the pill's own. */
  w: number
  h: number
  dx: number
  /** 0 asleep, 1 listening. */
  on: number
  voice: number
  breath: number
  /** How far each light has drifted. */
  a: number
  b: number
  night: boolean
  /** The light and its deeper shade, 0 to 1 each. */
  light: number[]
  deep: number[]
}

/** Null where there is no WebGL: the pill keeps the app's own glass. */
export function voiceLight(canvas: HTMLCanvasElement): ((g: Glow) => void) | null {
  const gl = canvas.getContext?.('webgl', { premultipliedAlpha: true, alpha: true, antialias: false })
  if (!gl) return null
  const scale = Math.min(devicePixelRatio || 1, 2.5)
  canvas.width = Math.round(LIGHT_W * scale)
  canvas.height = Math.round(LIGHT_H * scale)
  let at: Record<string, WebGLUniformLocation | null> | null = null
  const build = () => {
    const program = gl.createProgram()
    if (!program) return
    for (const [type, text] of [
      [gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'],
      [gl.FRAGMENT_SHADER, FRAG],
    ] as const) {
      const s = gl.createShader(type)
      if (!s) return
      gl.shaderSource(s, text)
      gl.compileShader(s)
      gl.attachShader(program, s)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const a = gl.getAttribLocation(program, 'a')
    gl.enableVertexAttribArray(a)
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0)
    gl.viewport(0, 0, canvas.width, canvas.height)
    at = Object.fromEntries(['K', 'S', 'P', 'lo', 'hi', 'on', 'dx', 'night', 'HONEY', 'AMBER'].map((k) => [k, gl.getUniformLocation(program, k)]))
  }
  build()
  if (!at) return null
  // A phone takes the chip back from an app that was put away.
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    at = null
  })
  canvas.addEventListener('webglcontextrestored', build)
  return (g) => {
    if (!at) return
    gl.uniform1f(at.K, scale)
    gl.uniform2f(at.S, g.w / 2, g.h / 2)
    gl.uniform2f(at.P, g.a, g.b)
    gl.uniform1f(at.lo, g.voice)
    gl.uniform1f(at.hi, g.breath)
    gl.uniform1f(at.on, g.on)
    gl.uniform1f(at.dx, g.dx)
    gl.uniform1f(at.night, g.night ? 1 : 0)
    gl.uniform3f(at.HONEY, g.light[0], g.light[1], g.light[2])
    gl.uniform3f(at.AMBER, g.deep[0], g.deep[1], g.deep[2])
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}
