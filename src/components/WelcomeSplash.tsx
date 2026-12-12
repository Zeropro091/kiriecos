import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';

/**
 * Welcome splash — "particle singularity" port.
 *
 * Visual reference: Zeropro091/Auiu `singularity-splash` (Angular). Behaviour is
 * ported 1:1 to React/Canvas 2D:
 *   - pure white backdrop, soft emerald + gold aura
 *   - hundreds of curved trails with a per-particle history buffer (real comet
 *     tails, not line segments), pulled inward by a proximity-weighted force
 *   - dichroic particles: emerald tail -> metallic gold head
 *   - warp-speed burst on exit (warpBoost 4.6) before handing off
 *   - pointer parallax (28px / 22px) with eased follow
 *
 * Deliberate differences from the reference:
 *   - Greeting name comes from the logged-in session, not a hardcoded "Will."
 *   - Copy is KIRI-branded; CTA reads "Masuk ke Dashboard".
 *   - Also dismissible with Escape (the reference only handled Enter/Space).
 */

type HueBand = 0 | 1 | 2;

interface Particle {
  angle: number;
  radius: number;
  maxRadius: number;
  radialSpeed: number;
  angularSpeed: number;
  hueBand: HueBand;
  lineWidth: number;
  alpha: number;
  swirlDir: number;
  history: { x: number; y: number }[];
  maxTrail: number;
}

const PARTICLE_COUNT = 480;
const TYPE_BASE_MS = 72;
const TYPE_JITTER_MS = 26;
const COMMA_PAUSE_MS = 260;
const SUBTITLE_DELAY_MS = 320;
const EXIT_WARP = 4.6;
const EXIT_MS = 460;

function makeParticle(maxDim: number, randomProgress: boolean): Particle {
  const maxR = maxDim * (0.62 + Math.random() * 0.52);
  const radius = randomProgress ? 18 + Math.random() * (maxR - 18) : maxR;
  const roll = Math.random();
  const hueBand: HueBand = roll < 0.36 ? 0 : roll < 0.78 ? 1 : 2;
  return {
    angle: Math.random() * Math.PI * 2,
    radius,
    maxRadius: maxR,
    radialSpeed: 0.75 + Math.random() * 1.45,
    angularSpeed: 0.0085 + Math.random() * 0.013,
    hueBand,
    lineWidth: 0.7 + Math.random() * 1.55,
    alpha: 0.35 + Math.random() * 0.65,
    swirlDir: 1,
    history: [],
    maxTrail: Math.floor(26 + Math.random() * 34),
  };
}

interface FrameState {
  particles: Particle[];
  width: number;
  height: number;
  time: number;
  warp: number;
  offsetX: number;
  offsetY: number;
}

/** Draws the aura, the converging trails and the singularity core for one frame. */
function renderFrame(ctx: CanvasRenderingContext2D, state: FrameState, staticOnly: boolean): void {
  const { particles, width: w, height: h, time, warp, offsetX, offsetY } = state;
  const cx = w * 0.5 + offsetX;
  const cy = h * 0.5 + offsetY;
  const maxDim = Math.hypot(w, h) * 0.58;

  // Pure white base — trails are glows drawn on top of it.
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  // Soft ambient emerald & gold aura.
  const pulse = 1 + Math.sin(time * 1.6) * 0.045;
  const outerRadius = Math.min(w, h) * 0.45 * pulse;
  const outerGlow = ctx.createRadialGradient(cx, cy, 8, cx, cy, outerRadius);
  outerGlow.addColorStop(0, 'rgba(234, 179, 8, 0.22)');
  outerGlow.addColorStop(0.24, 'rgba(212, 175, 55, 0.13)');
  outerGlow.addColorStop(0.52, 'rgba(16, 185, 129, 0.08)');
  outerGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = outerGlow;
  ctx.beginPath();
  ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];

    if (!staticOnly) {
      const proximity = Math.max(0, 1 - p.radius / p.maxRadius);
      // Gravitational acceleration inward + angular momentum swirl.
      const inwardPull = p.radialSpeed * (1.1 + proximity * proximity * 6.8) * warp;
      const swirl = p.angularSpeed * (1 + proximity * 2.9) * (warp > 1 ? 1.4 : 1);

      p.radius -= inwardPull;
      p.angle += swirl * p.swirlDir;

      const px = cx + Math.cos(p.angle) * p.radius;
      const py = cy + Math.sin(p.angle) * p.radius * 0.92;
      p.history.push({ x: px, y: py });
      if (p.history.length > p.maxTrail) p.history.shift();

      if (p.radius <= 8) {
        // Respawn at the outer perimeter so the field never empties.
        particles[i] = makeParticle(maxDim, false);
        continue;
      }
    }

    const hist = p.history;
    if (hist.length < 2) continue;

    const tail = hist[0];
    const head = hist[hist.length - 1];
    const proximity = Math.max(0, Math.min(1, 1 - p.radius / p.maxRadius));

    // Fade in at the perimeter, intensify near the core.
    const edgeFade = Math.min(1, (p.maxRadius - p.radius) / 70);
    const coreFade = Math.min(1, p.radius / 26);
    const intensity = p.alpha * edgeFade * (0.4 + coreFade * 0.6) * (0.52 + proximity * 0.68);

    const grad = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
    if (p.hueBand === 0) {
      // Emerald -> deep jade.
      grad.addColorStop(0, 'rgba(16, 185, 129, 0)');
      grad.addColorStop(0.5, `rgba(16, 185, 129, ${(intensity * 0.68).toFixed(3)})`);
      grad.addColorStop(0.86, `rgba(5, 150, 105, ${(intensity * 0.9).toFixed(3)})`);
      grad.addColorStop(1, `rgba(4, 120, 87, ${Math.min(1, intensity).toFixed(3)})`);
    } else if (p.hueBand === 1) {
      // Champagne -> burnished gold.
      grad.addColorStop(0, 'rgba(234, 179, 8, 0)');
      grad.addColorStop(0.48, `rgba(212, 175, 55, ${(intensity * 0.72).toFixed(3)})`);
      grad.addColorStop(0.85, `rgba(202, 138, 4, ${(intensity * 0.92).toFixed(3)})`);
      grad.addColorStop(1, `rgba(180, 118, 8, ${Math.min(1, intensity).toFixed(3)})`);
    } else {
      // Dichroic: emerald tail -> metallic gold head.
      grad.addColorStop(0, 'rgba(16, 185, 129, 0)');
      grad.addColorStop(0.42, `rgba(16, 185, 129, ${(intensity * 0.62).toFixed(3)})`);
      grad.addColorStop(0.78, `rgba(212, 175, 55, ${(intensity * 0.88).toFixed(3)})`);
      grad.addColorStop(1, `rgba(234, 179, 8, ${Math.min(1, intensity).toFixed(3)})`);
    }

    ctx.strokeStyle = grad;
    ctx.lineWidth = p.lineWidth;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hist[0].x, hist[0].y);
    // Quadratic smoothing through the history points reads as a curved trail.
    for (let k = 1; k < hist.length - 1; k++) {
      const mx = (hist[k].x + hist[k + 1].x) / 2;
      const my = (hist[k].y + hist[k + 1].y) / 2;
      ctx.quadraticCurveTo(hist[k].x, hist[k].y, mx, my);
    }
    const last = hist[hist.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  }

  // Singularity core.
  const coreRadius = Math.min(w, h) * 0.055 * pulse;
  const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreRadius);
  coreGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  coreGrad.addColorStop(0.24, 'rgba(255, 250, 230, 0.9)');
  coreGrad.addColorStop(0.48, 'rgba(234, 179, 8, 0.28)');
  coreGrad.addColorStop(0.74, 'rgba(16, 185, 129, 0.12)');
  coreGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, coreRadius, 0, Math.PI * 2);
  ctx.fill();

  // Fine metallic gold & emerald horizontal shimmer across the core.
  const flareW = Math.min(w * 0.46, 440) * pulse;
  const flareGrad = ctx.createLinearGradient(cx - flareW, cy, cx + flareW, cy);
  flareGrad.addColorStop(0, 'rgba(16, 185, 129, 0)');
  flareGrad.addColorStop(0.28, 'rgba(16, 185, 129, 0.16)');
  flareGrad.addColorStop(0.5, 'rgba(212, 175, 55, 0.45)');
  flareGrad.addColorStop(0.72, 'rgba(16, 185, 129, 0.16)');
  flareGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = flareGrad;
  ctx.fillRect(cx - flareW, cy - 1.25, flareW * 2, 2.5);
}

export const WelcomeSplash: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const { currentUser } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [typed, setTyped] = useState('');
  const [subtitleVisible, setSubtitleVisible] = useState(false);
  const [actionVisible, setActionVisible] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  const firstName = (currentUser?.name ?? '').trim().split(/\s+/)[0] || 'Kreator';
  const fullGreeting = `Welcome, ${firstName}.`;

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Mutable render state lives in a ref so the rAF loop never re-subscribes.
  const stateRef = useRef<FrameState>({
    particles: [],
    width: 1440,
    height: 900,
    time: 0,
    warp: 1,
    offsetX: 0,
    offsetY: 0,
  });
  const parallaxRef = useRef({ targetX: 0, targetY: 0 });
  const exitingRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  const triggerEnter = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    stateRef.current.warp = EXIT_WARP; // warp-speed burst
    setIsExiting(true);
    window.setTimeout(onDone, EXIT_MS);
  }, [onDone]);

  // Typing sequence: the comma gets a longer beat, letters jitter for a human feel.
  useEffect(() => {
    if (reducedMotion) {
      setTyped(fullGreeting);
      setSubtitleVisible(true);
      setActionVisible(true);
      return;
    }
    let index = 0;
    let timer = 0;
    const step = () => {
      if (index <= fullGreeting.length) {
        setTyped(fullGreeting.slice(0, index));
        const lastChar = fullGreeting[index - 1];
        index += 1;
        const delay =
          lastChar === ',' ? COMMA_PAUSE_MS : TYPE_BASE_MS + Math.random() * TYPE_JITTER_MS;
        timer = window.setTimeout(step, delay);
      } else {
        setSubtitleVisible(true);
        timer = window.setTimeout(() => setActionVisible(true), SUBTITLE_DELAY_MS);
      }
    };
    timer = window.setTimeout(step, 260);
    return () => window.clearTimeout(timer);
  }, [fullGreeting, reducedMotion]);

  // Canvas lifecycle.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const st = stateRef.current;

    const updateSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      st.width = window.innerWidth;
      st.height = window.innerHeight;
      canvas.width = Math.floor(st.width * dpr);
      canvas.height = Math.floor(st.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    updateSize();
    const maxDim = Math.hypot(st.width, st.height) * 0.58;
    st.particles = Array.from({ length: PARTICLE_COUNT }, () => makeParticle(maxDim, true));

    const onResize = () => updateSize();
    window.addEventListener('resize', onResize);

    if (reducedMotion) {
      renderFrame(ctx, st, true); // single static frame, no animation loop
      return () => window.removeEventListener('resize', onResize);
    }

    let last = performance.now();
    const loop = (now: number) => {
      // Normalise to ~60fps steps so motion speed is frame-rate independent.
      const dt = Math.min(2.5, (now - last) / 16.667);
      last = now;
      st.time += dt * 0.016;

      // Eased parallax follow.
      st.offsetX += (parallaxRef.current.targetX - st.offsetX) * 0.06;
      st.offsetY += (parallaxRef.current.targetY - st.offsetY) * 0.06;

      renderFrame(ctx, st, false);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener('resize', onResize);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [reducedMotion]);

  // Enter / Space advance with the warp; Escape dismisses too.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'Enter' || e.key === ' ') && !exitingRef.current) {
        const target = e.target as HTMLElement | null;
        if (target && target.tagName !== 'BUTTON') {
          e.preventDefault();
          triggerEnter();
        }
      }
      if (e.key === 'Escape') triggerEnter();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [triggerEnter]);

  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (reducedMotion) return;
    const st = stateRef.current;
    parallaxRef.current.targetX = (e.clientX / Math.max(1, st.width) - 0.5) * 28;
    parallaxRef.current.targetY = (e.clientY / Math.max(1, st.height) - 0.5) * 22;
  };

  return (
    <section
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-white select-none transition-opacity duration-500 ${
        isExiting ? 'pointer-events-none opacity-0' : ''
      }`}
      onPointerMove={onPointerMove}
      role="dialog"
      aria-modal="true"
      aria-label={`Selamat datang, ${firstName}`}
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" aria-hidden="true" />

      {/* Luminous edge vignette: keeps the outer field crisp white. */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at center, transparent 36%, rgba(255,255,255,0.55) 84%, #FFFFFF 100%)',
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 flex flex-col items-center justify-center px-6 text-center">
        <div
          className="pointer-events-none absolute -inset-x-24 -inset-y-16 rounded-full"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(255,255,255,0.86) 0%, rgba(255,255,255,0.52) 52%, transparent 78%)',
          }}
          aria-hidden="true"
        />

        <h1
          className="relative text-5xl font-light tracking-[-0.02em] text-[#0B1612] sm:text-6xl md:text-7xl"
          style={{
            fontFamily: "'Outfit', system-ui, -apple-system, sans-serif",
            textShadow: '0 2px 24px rgba(255,255,255,0.96), 0 0 36px rgba(212,175,55,0.18)',
          }}
          aria-live="polite"
        >
          <span>{typed}</span>
          <span
            className="ml-0.5 inline-block h-[0.82em] w-[1.5px] translate-y-[0.06em] bg-[#059669] align-baseline"
            aria-hidden="true"
          />
        </h1>

        <p
          className={`relative mt-5 text-[11px] font-medium uppercase tracking-[0.34em] text-[#354B43] transition-opacity duration-700 sm:text-xs ${
            subtitleVisible ? 'opacity-100' : 'opacity-0'
          }`}
          style={{ textShadow: '0 1px 14px rgba(255,255,255,0.95)' }}
        >
          KIRI PROJECT &middot; EKOSISTEM KOLABORASI
        </p>

        <div
          className={`relative mt-11 transition-all duration-700 ${
            actionVisible ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
          }`}
        >
          <button
            type="button"
            onClick={triggerEnter}
            className="group inline-flex shrink-0 cursor-pointer items-center gap-3 whitespace-nowrap rounded-full border border-[#059669]/30 bg-white/85 px-7 py-3 text-xs font-medium uppercase tracking-[0.26em] text-[#0B1612] backdrop-blur-md transition-all duration-200 hover:border-[#C99700] hover:bg-white hover:text-[#047857] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]"
            style={{
              boxShadow: '0 8px 30px rgba(5,150,105,0.10), 0 2px 10px rgba(212,175,55,0.12)',
            }}
          >
            <span>Masuk ke Dashboard</span>
            <ArrowRight
              className="h-4 w-4 text-[#C99700] transition-transform duration-200 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>
    </section>
  );
};
