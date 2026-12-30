import { useEffect, useRef } from 'react';

/** home: strongest. scan: a wave of digits runs across while we read. read: dim, so the words are easy to read. */
export type Mood = 'home' | 'scan' | 'read';
const LIGHT: Record<Mood, number> = { home: 1, scan: 1, read: 0.62 };
const DIGITS: Record<Mood, number> = { home: 0.34, scan: 0.5, read: 0 };

// Slow green smoke that leans towards the mouse. r: size, m: mouse, t: seconds, k: strength.
const SMOKE = `precision mediump float;uniform vec2 r,m;uniform float t,k;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/r;float ar=r.x/r.y;vec2 q=vec2(uv.x*ar,uv.y),dv=q-vec2(m.x*ar,m.y);float d=length(dv);
  vec2 w=vec2(fbm(q*1.5+vec2(t*.02,0.)),fbm(q*1.5+vec2(3.1,-t*.016)))+dv/(d+.2)*.2*exp(-d*2.5);
  float s=smoothstep(.36,.95,fbm(q*2.1+w*1.9+vec2(t*.03,-t*.008)));
  float glow=exp(-d*d*5.);
  float low=smoothstep(1.05,.0,uv.y);
  vec3 c=mix(vec3(.13,.44,.33),vec3(.46,.80,.63),clamp(glow*.8+s*.3,0.,1.));
  float quiet=1.-.55*exp(-pow((uv.x-.58)*2.6,2.)-pow((uv.y-.5)*3.2,2.)); // calmer where the words are
  float a=(s*(.14+.30*low)+s*glow*.20+glow*.03)*quiet*k;
  gl_FragColor=vec4(c*a,a);}`;
const CORNERS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

const CELL = 18; // px between the digits behind the mouse
const LIFE = 26; // frames each one lasts
const FRAME = 40; // ms, about 25 frames a second
// The digits behind the mouse never cross anything you read or press.
const KEEP_CLEAR = 'header, aside, dialog[open], #main :is(h1, h2, h3, p, label, form, dl, ul, ol, table, a, button, .card)';

const lessMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The moving light behind every page. Without WebGL the page keeps its plain green, and people who ask for less motion get a still picture. */
export default function Backdrop({ mood }: { mood: Mood }) {
  const smoke = useRef<HTMLCanvasElement>(null);
  const digits = useRef<HTMLCanvasElement>(null);
  const now = useRef(mood);
  now.current = mood;

  useEffect(() => {
    const canvas = smoke.current!;
    const over = digits.current!;
    const pen = over.getContext('2d');
    const still = lessMotion();
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false });
    let uniform: (name: string) => WebGLUniformLocation | null = () => null;
    if (gl) {
      const program = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, CORNERS], [gl.FRAGMENT_SHADER, SMOKE]] as const) {
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const p = gl.getAttribLocation(program, 'p');
      gl.enableVertexAttribArray(p);
      gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
      uniform = (name) => gl.getUniformLocation(program, name);
    }
    const [uSize, uMouse, uTime, uLight] = ['r', 'm', 't', 'k'].map((name) => uniform(name));

    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;
    let light = 0;
    let shine = 0;
    // Where the light is, and where it is going. Both from 0 to 1.
    let x = 0.6;
    let y = 0.3;
    let toX = x;
    let toY = y;
    let mouseHere = false;
    let mouseX = -1;
    let mouseY = 0;
    let trail: { x: number; y: number; one: boolean; life: number }[] = [];
    const head = { x: -1, y: 0 };
    const began = performance.now() - 40_000;

    const drawTrail = (ink: CanvasRenderingContext2D) => {
      if (mouseHere) {
        const cellX = Math.floor(mouseX / CELL);
        const cellY = Math.floor(mouseY / CELL);
        const far = Math.abs(cellX - head.x) + Math.abs(cellY - head.y);
        if (head.x < 0 || far > 70) {
          head.x = cellX;
          head.y = cellY;
        } else {
          for (let step = Math.min(far, 2 + (far >> 2)); step > 0; step--) {
            const dx = cellX - head.x;
            const dy = cellY - head.y;
            if (Math.abs(dx) >= Math.abs(dy)) head.x += Math.sign(dx);
            else head.y += Math.sign(dy);
            trail.push({ ...head, one: Math.random() < 0.5, life: LIFE });
          }
        }
      }
      trail = trail.filter((d) => --d.life > 0).slice(-22);
      if (!trail.length) return;
      const clear = [...document.querySelectorAll(KEEP_CLEAR)].map((el) => el.getBoundingClientRect());
      ink.fillStyle = '#A9E6C8';
      for (const d of trail) {
        const left = d.x * CELL;
        const top = d.y * CELL + CELL;
        if (clear.some((r) => left > r.left - CELL && left < r.right + 8 && top > r.top - 4 && top < r.bottom + CELL)) continue;
        if (Math.random() < 0.03) d.one = !d.one;
        ink.globalAlpha = 0.6 * (d.life / LIFE);
        ink.fillText(d.one ? '1' : '0', left, top);
      }
    };

    const draw = (time: number) => {
      if (!still) {
        frame = requestAnimationFrame(draw);
        if (time - last < FRAME) return;
      }
      last = time;
      const t = (time - began) / 1000;
      const scanning = now.current === 'scan';
      if (!mouseHere) {
        toX = 0.6 + Math.sin(t * 0.13) * 0.24;
        toY = 0.3 + Math.cos(t * 0.11) * 0.12;
      }
      const ease = still ? 1 : 0.05;
      const small = width < 760;
      x += (toX - x) * ease;
      y += (toY - y) * ease;
      light += (LIGHT[now.current] * (small ? 0.55 : 1) - light) * ease;
      shine += (DIGITS[now.current] * (small && !scanning ? 0 : 1) - shine) * ease;
      if (gl) {
        gl.uniform2f(uSize, canvas.width, canvas.height);
        gl.uniform2f(uMouse, x, y);
        gl.uniform1f(uTime, t);
        gl.uniform1f(uLight, light);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      if (!pen) return;
      pen.clearRect(0, 0, width, height);
      if (!still) drawTrail(pen);
      if (shine < 0.01) return;

      // Rows of digits at the foot of the page. While we scan, a bright wave runs through them.
      const gap = 22;
      const top = height * (small ? 0.78 : 0.66);
      const wave = (((t * 0.16) % 1.3) - 0.15) * width;
      pen.fillStyle = '#A9E6C8';
      for (let py = height - 10, row = 0; py > top; py -= gap, row++) {
        const low = (py - top) / (height - top);
        for (let px = 8, col = 0; px < width; px += gap, col++) {
          const noise = Math.sin(col * 12.9898 + row * 78.233) * 43758.5453;
          const own = noise - Math.floor(noise);
          const drift = Math.sin(col * 0.16 + t * 0.35 + row * 0.5) * Math.sin(col * 0.07 - t * 0.22);
          let alpha = shine * low * low * Math.max(0, drift) * (0.35 + 0.65 * own);
          if (scanning) alpha += shine * low * Math.exp(-(((px - wave) / 90) ** 2));
          if (alpha < 0.02) continue;
          pen.globalAlpha = Math.min(0.85, alpha);
          pen.fillText(Math.floor(own * 97 + t * (0.1 + own * 0.25)) % 2 ? '1' : '0', px, py);
        }
      }
    };

    const resize = () => {
      const scale = Math.min(2, devicePixelRatio || 1);
      width = innerWidth;
      height = innerHeight;
      canvas.width = Math.max(2, width * 0.4); // smoke is soft anyway, so draw it small
      canvas.height = Math.max(2, height * 0.4);
      gl?.viewport(0, 0, canvas.width, canvas.height);
      over.width = width * scale;
      over.height = height * scale;
      if (pen) {
        pen.setTransform(scale, 0, 0, scale, 0, 0);
        pen.font = '500 11px "JetBrains Mono", ui-monospace, monospace';
      }
      if (still) draw(performance.now());
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      mouseHere = true;
      mouseX = e.clientX;
      mouseY = e.clientY;
      toX = e.clientX / width;
      toY = 1 - e.clientY / height;
    };
    const leave = () => { mouseHere = false; };

    resize();
    if (!still) frame = requestAnimationFrame(draw);
    addEventListener('resize', resize);
    addEventListener('pointermove', move);
    document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('resize', resize);
      removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, []);

  // The still picture is only drawn when asked, so ask when the page changes.
  useEffect(() => {
    if (lessMotion()) dispatchEvent(new Event('resize'));
  }, [mood]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[-1] print:hidden">
      <canvas ref={smoke} className="absolute inset-0 h-full w-full" />
      <canvas ref={digits} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
