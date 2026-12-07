import {
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type PointerEvent,
} from "react";
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
  useVelocity,
  type AnimationPlaybackControls,
  type MotionValue,
} from "motion/react";
import { Crown, Medal } from "@phosphor-icons/react";
import "./spin-ring-stats.css";

export type DetailKind = "meter" | "dial" | "climb" | "ticks" | "dots";

export type SpinRingItem = {
  id?: string;
  title: string;
  subtitle?: string;
  value: string;
  unit: string;
  note: string;
  detail: DetailKind;
  progress?: number;
  icon: ComponentType<{ size?: number; weight?: string; style?: CSSProperties; "aria-hidden"?: boolean }>;
  tones: [string, string, string, string];
  light: { angle: number; glow: string };
  glow: string;
};

type Props = {
  items: SpinRingItem[];
  onFrontClick?: (item: SpinRingItem, index: number) => void;
};

const GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='280' height='280'><filter id='g' x='0' y='0'><feTurbulence type='fractalNoise' baseFrequency='1.1' numOctaves='2' seed='4' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/><feComponentTransfer><feFuncR type='discrete' tableValues='0 0 1 1'/><feFuncG type='discrete' tableValues='0 0 1 1'/><feFuncB type='discrete' tableValues='0 0 1 1'/><feFuncA type='discrete' tableValues='0 1 0 1'/></feComponentTransfer></filter><rect width='100%' height='100%' filter='url(#g)'/></svg>",
)}")`;

const PATH = {
  x: [0, 0.56, 1.02, 1.36, 1.62, 1.78],
  z: [0, -0.28, -0.62, -1.0, -1.35, -1.6],
  turn: [0, 34, 56, 72, 82, 88],
  fade: [1, 1, 1, 0.97, 0.85, 0],
  stretch: [1, 1, 1, 1.06, 1.18, 1.3],
};

function along(points: number[], a: number) {
  const u = Math.max(0, Math.min(points.length - 1, a * 2));
  const i = Math.min(points.length - 2, Math.floor(u));
  const t = u - i;
  const p0 = points[Math.max(0, i - 1)];
  const p1 = points[i];
  const p2 = points[i + 1];
  const p3 = points[Math.min(points.length - 1, i + 2)];
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

const wrap = (v: number, n: number) => ((v % n) + n) % n;
const SPIN = [0.08, 0.82, 0.17, 1] as const;

export function SpinRingStats({ items, onFrontClick }: Props) {
  const reduce = !!useReducedMotion();
  const n = items.length;
  const stageRef = useRef<HTMLDivElement>(null);
  const inView = useInView(stageRef, { amount: 0.35 });
  const ring = useMotionValue(0);
  const speed = useVelocity(ring);
  const [front, setFront] = useState(0);
  const [cardW, setCardW] = useState(250);
  const [held, setHeld] = useState(false);
  const run = useRef<AnimationPlaybackControls | null>(null);
  const drag = useRef({ on: false, x: 0, start: 0, moved: false });

  useMotionValueEvent(ring, "change", (v) => {
    if (n === 0) return;
    const i = wrap(Math.round(v), n);
    setFront((f) => (f === i ? f : i));
  });

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const fit = () => {
      const w = el.clientWidth;
      setCardW(
        w < 520
          ? Math.round(Math.max(136, Math.min(164, w * 0.4)))
          : Math.round(Math.max(176, Math.min(280, w * 0.27))),
      );
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const go = (to: number) => {
    run.current?.stop();
    if (reduce) {
      ring.set(to);
      return;
    }
    run.current = animate(ring, to, { duration: 1.5, ease: SPIN });
  };
  const step = (d: number) => go(Math.round(ring.get()) + d);

  useEffect(() => {
    if (reduce || !inView || held || n <= 1) return;
    const id = window.setInterval(() => go(Math.round(ring.get()) + 1), 3800);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce, inView, held, n]);

  useEffect(() => () => run.current?.stop(), []);

  if (n === 0) return null;

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    run.current?.stop();
    drag.current = { on: true, x: e.clientX, start: ring.get(), moved: false };
    setHeld(true);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d.on) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 5 && !d.moved) {
      d.moved = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* dragging works without capture */
      }
    }
    if (d.moved) ring.set(d.start - dx / (cardW * 1.1));
  };
  const onUp = () => {
    const d = drag.current;
    if (!d.on) return;
    d.on = false;
    setHeld(false);
    if (!d.moved) return;
    const throwTo = ring.get() + Math.max(-2, Math.min(2, ring.getVelocity() * 0.18));
    run.current?.stop();
    const target = Math.round(throwTo);
    run.current = reduce
      ? null
      : animate(ring, target, { duration: 0.9, ease: [0.2, 0.8, 0.2, 1] });
    if (reduce) ring.set(target);
  };

  const pick = (i: number) => {
    if (drag.current.moved) return;
    const now = ring.get();
    let d = wrap(i - Math.round(now), n);
    if (d > n / 2) d -= n;
    if (d !== 0) {
      go(Math.round(now) + d);
    } else {
      onFrontClick?.(items[i], i);
    }
  };

  const currentIndex = Math.min(front, n - 1);
  const stat = items[currentIndex];
  const cardH = Math.round(cardW * 1.24);

  return (
    <section className="srs-section">
      <div
        ref={stageRef}
        role="region"
        aria-roledescription="carousel"
        aria-label="Top ranked students"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") {
            e.preventDefault();
            step(1);
          } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            step(-1);
          }
        }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse" && !drag.current.on) setHeld(false);
        }}
        className="srs-stage"
        style={{ height: cardH + 72, touchAction: "pan-y", perspective: cardW * 3.4 }}
      >
        {[0, 1].map((k) => (
          <div
            key={k}
            aria-hidden
            className="srs-glow-band"
            style={{
              top: k === 0 ? -8 : undefined,
              bottom: k === 1 ? -8 : undefined,
              color: stat.glow,
              background:
                "radial-gradient(closest-side, color-mix(in srgb, currentColor 60%, transparent), transparent)",
            }}
          />
        ))}

        <div className="srs-ring-origin">
          {items.map((s, i) => (
            <RingCard
              key={s.id || `${s.title}-${i}`}
              stat={s}
              index={i}
              count={n}
              ring={ring}
              speed={speed}
              width={cardW}
              height={cardH}
              onPick={() => pick(i)}
              isFront={i === currentIndex}
            />
          ))}
        </div>
      </div>

      <div className="srs-footer" style={{ justifyContent: "center" }}>
        <p className="srs-counter-text" aria-live="polite">
          <span className="srs-counter-num">
            {String(currentIndex + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
          </span>
          <span className="srs-counter-label">
            {stat.title.replace(/\n/g, " ")} — {stat.value} {stat.unit}
          </span>
        </p>
      </div>
    </section>
  );
}

function RingCard({
  stat,
  index,
  count,
  ring,
  speed,
  width,
  height,
  onPick,
  isFront,
}: {
  stat: SpinRingItem;
  index: number;
  count: number;
  ring: MotionValue<number>;
  speed: MotionValue<number>;
  width: number;
  height: number;
  onPick: () => void;
  isFront: boolean;
}) {
  const offset = useTransform(ring, (r) => wrap(index - r + count / 2, count) - count / 2);
  const spread = width < 180 ? 0.82 : 1;
  const transform = useTransform(offset, (q) => {
    const a = Math.abs(q);
    const s = q < 0 ? -1 : 1;
    const x = s * along(PATH.x, a) * width * spread;
    const z = along(PATH.z, a) * width;
    const turn = -s * along(PATH.turn, a);
    const stretch = along(PATH.stretch, a);
    return `translate(-50%, -50%) translate3d(${x.toFixed(2)}px, 0, ${z.toFixed(2)}px) rotateY(${turn.toFixed(2)}deg) scaleX(${stretch.toFixed(4)})`;
  });
  const opacity = useTransform(offset, (q) =>
    Math.max(0, Math.min(1, along(PATH.fade, Math.abs(q)))),
  );
  const filter = useTransform([offset, speed], ([q, v]: number[]) => {
    const amount = Math.min(5, Math.abs(v) * (0.35 + Math.abs(q)) * 1.1);
    return amount < 0.35 ? "none" : `blur(${amount.toFixed(2)}px)`;
  });

  const [top, upper, lower, bottom] = stat.tones;
  const Icon = stat.icon || (index === 0 ? Crown : Medal);
  const mesh = [
    stat.light.glow,
    `linear-gradient(${stat.light.angle}deg, ${top} 0%, ${upper} 34%, ${lower} 68%, ${bottom} 100%)`,
  ].join(", ");

  return (
    <motion.article
      onClick={onPick}
      aria-hidden={!isFront}
      className="srs-card"
      style={{
        width,
        height,
        transform,
        opacity,
        filter,
        backgroundImage: mesh,
      }}
    >
      <div
        aria-hidden
        className="srs-grain"
        style={{ backgroundImage: GRAIN, backgroundSize: "140px 140px", opacity: 0.16 }}
      />
      <div className="srs-card-body">
        <div className="srs-card-top">
          <div>
            <p className="srs-card-title" style={{ fontSize: Math.max(12, width * 0.058) }}>
              {stat.title}
            </p>
            {stat.subtitle && (
              <p className="srs-card-sub" style={{ fontSize: Math.max(10, width * 0.04) }}>
                {stat.subtitle}
              </p>
            )}
          </div>
          <Icon
            aria-hidden
            weight="fill"
            size={Math.max(16, Math.round(width * 0.078))}
            style={{ flexShrink: 0, color: "rgba(255,255,255,0.9)" }}
          />
        </div>
        <div className="srs-card-center">
          <p
            className="srs-card-value"
            style={{
              fontSize: width * (stat.value.length > 3 ? 0.24 : 0.3),
            }}
          >
            {stat.value}
            <sup className="srs-card-unit">{stat.unit}</sup>
          </p>
          <DetailMark kind={stat.detail} play={isFront} progress={stat.progress} />
        </div>
        <p className="srs-card-note" style={{ fontSize: Math.max(10.5, width * 0.044) }}>
          {stat.note}
        </p>
      </div>
    </motion.article>
  );
}

function DetailMark({
  kind,
  play,
  progress = 0.78,
}: {
  kind: DetailKind;
  play: boolean;
  progress?: number;
}) {
  const reduce = !!useReducedMotion();
  const on = play || reduce;
  const ease = [0.22, 1, 0.36, 1] as const;
  const t = (delay: number, duration = 0.5) =>
    reduce ? { duration: 0 } : { duration, ease, delay: on ? delay : 0 };
  const FAINT = "rgba(255,255,255,0.24)";
  const common = {
    className: "srs-detail-svg",
    viewBox: "0 0 160 32",
    "aria-hidden": true,
  } as const;

  if (kind === "meter") {
    const filled = Math.max(2, Math.min(18, Math.round(progress * 18)));
    return (
      <svg {...common}>
        {Array.from({ length: 18 }, (_, i) => (
          <g key={i}>
            <rect x={i * 9} y={10} width={6} height={12} rx={1.5} fill={FAINT} />
            {i < filled && (
              <motion.rect
                x={i * 9}
                y={10}
                width={6}
                height={12}
                rx={1.5}
                fill="#fff"
                initial={false}
                animate={{ opacity: on ? 1 : 0 }}
                transition={t(0.25 + i * 0.045, 0.3)}
              />
            )}
          </g>
        ))}
      </svg>
    );
  }
  if (kind === "dial") {
    return (
      <svg {...common}>
        <path
          d="M52 31 A28 28 0 0 1 108 31"
          fill="none"
          stroke={FAINT}
          strokeWidth={3}
          strokeLinecap="round"
        />
        <motion.path
          d="M52 31 A28 28 0 0 1 94.4 7"
          fill="none"
          stroke="#fff"
          strokeWidth={3}
          strokeLinecap="round"
          initial={false}
          animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }}
          transition={t(0.3, 1.1)}
        />
      </svg>
    );
  }
  if (kind === "climb") {
    return (
      <svg {...common}>
        <path
          d="M4 28 C 40 26, 70 8, 112 6 S 150 4, 156 4"
          fill="none"
          stroke={FAINT}
          strokeWidth={2}
        />
        <motion.path
          d="M4 28 C 40 26, 70 8, 112 6"
          fill="none"
          stroke="#fff"
          strokeWidth={2.4}
          strokeLinecap="round"
          initial={false}
          animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }}
          transition={t(0.3, 1)}
        />
        <motion.circle
          cx={112}
          cy={6}
          r={3.2}
          fill="#fff"
          initial={false}
          animate={{ scale: on ? 1 : 0 }}
          style={{ transformOrigin: "112px 6px" }}
          transition={t(1.2, 0.35)}
        />
      </svg>
    );
  }
  if (kind === "ticks") {
    return (
      <svg {...common}>
        {Array.from({ length: 32 }, (_, i) => {
          const h = 6 + 16 * Math.abs(Math.sin(i * 0.42) * Math.cos(i * 0.17));
          return (
            <motion.rect
              key={i}
              x={i * 5}
              y={16 - h / 2}
              width={1.6}
              height={h}
              fill={i === 20 ? "#fff" : "rgba(255,255,255,0.45)"}
              style={{ transformOrigin: `${i * 5 + 0.8}px 16px` }}
              initial={false}
              animate={{ scaleY: on ? 1 : 0.15 }}
              transition={t(0.2 + i * 0.025, 0.45)}
            />
          );
        })}
      </svg>
    );
  }
  return (
    <svg {...common}>
      {Array.from({ length: 20 }, (_, i) => (
        <g key={i}>
          <circle cx={6 + (i % 10) * 16.5} cy={i < 10 ? 9 : 23} r={2.6} fill={FAINT} />
          {i < 5 && (
            <motion.circle
              cx={6 + (i % 10) * 16.5}
              cy={9}
              r={2.6}
              fill="#fff"
              style={{ transformOrigin: `${6 + i * 16.5}px 9px` }}
              initial={false}
              animate={{ scale: on ? 1 : 0 }}
              transition={t(0.3 + i * 0.12, 0.35)}
            />
          )}
        </g>
      ))}
    </svg>
  );
}

export default SpinRingStats;
