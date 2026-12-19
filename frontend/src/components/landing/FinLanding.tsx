"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { motion, useMotionTemplate, useScroll, useSpring, useTransform, type MotionValue } from "framer-motion";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { Scatter } from "./Scatter";
import { GlassButton, GlassDefs, GlassNav, GlassPanel } from "./LiquidGlass";
import { useAuthModal } from "@/components/auth/AuthModal";
import "./cinema.css";

const fmt = (n: number) => new Intl.NumberFormat("en-IN").format(n);

function usePin() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  return [ref, scrollYProgress] as const;
}

/** Fades a line in and out over a scroll window, with a blur, like a film subtitle. */
function Fade({ p, at, className = "cine-sub", children }: { p: MotionValue<number>; at: [number, number, number, number]; className?: string; children: ReactNode }) {
  // Scroll-linked values run on native WAAPI, which rejects offsets outside 0..1.
  const keep = at.map((v) => v >= 0 && v <= 1);
  const pick = (vals: number[]) => vals.filter((_, i) => keep[i]);
  const input = pick(at);
  const opacity = useTransform(p, input, pick([0, 1, 1, 0]));
  const blur = useTransform(p, input, pick([14, 0, 0, 14]));
  const y = useTransform(p, input, pick([24, 0, 0, -24]));
  const filter = useMotionTemplate`blur(${blur}px)`;
  return <motion.div className={className} style={{ opacity, filter, y }}>{children}</motion.div>;
}

/* ============================================================
 * Shot 1: a ₹ coin under a spotlight, letterboxed. Scrolling pushes the
 * camera into it until it flashes out.
 * ============================================================ */
function Coin({ rot }: { rot: MotionValue<number> }) {
  return (
    <motion.div className="coin" style={{ rotateY: rot, rotateX: 10 }}>
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} className="coin__edge" style={{ transform: `translateZ(${(i - 4.5) * 2.6}px)` }} />
      ))}
      <div className="coin__face" style={{ transform: "translateZ(14px)" }}><span>₹</span></div>
      <div className="coin__face" style={{ transform: "rotateY(180deg) translateZ(14px)" }}><span>₹</span></div>
    </motion.div>
  );
}

function Dust() {
  return (
    <div className="open__dust" aria-hidden>
      {Array.from({ length: 28 }, (_, i) => (
        <i
          key={i}
          style={{
            left: `${30 + ((i * 37) % 40)}%`, top: `${(i * 53) % 90}%`,
            width: 2 + (i % 3), height: 2 + (i % 3),
            animationDuration: `${8 + (i % 5) * 2}s`, animationDelay: `-${(i * 0.7) % 9}s`,
          }}
        />
      ))}
    </div>
  );
}

function Opening() {
  const [ref, p] = usePin();
  const bar = useTransform(p, [0, 0.3], ["12vh", "0vh"]);
  const rot = useTransform(p, [0, 1], [-28, 300]);
  // Capped: a 7× 3D coin forced Chrome to re-rasterise huge layers on every repaint (hover glitches).
  const scale = useTransform(p, [0, 0.55, 0.9], [1, 1.2, 1.9]);
  const coinFade = useTransform(p, [0.72, 0.9], [1, 0]);
  const y = useTransform(p, [0, 0.55], ["0vh", "8vh"]);
  const world = useTransform(p, [0.86, 1], [1, 0]);
  const worldVis = useTransform(world, (v) => (v < 0.01 ? "hidden" : "visible"));
  const flash = useTransform(p, [0.8, 0.9, 1], [0, 0.85, 0]);
  const spot = useTransform(p, [0, 0.5, 0.9], [1, 1.2, 0.3]);
  const cue = useTransform(p, [0, 0.05], [1, 0]);

  return (
    <section ref={ref} id="top" style={{ height: "260vh" }}>
      <div className="cine-pin open__pin">
        <motion.div className="open__world" style={{ opacity: world, visibility: worldVis }}>
          <motion.div className="open__spot" style={{ opacity: spot }} />
          <Dust />
          <div className="open__floor" />
          <motion.div className="open__coinwrap" style={{ scale, y, opacity: coinFade }}>
            <div className="open__idle"><Coin rot={rot} /></div>
          </motion.div>
        </motion.div>

        <Fade p={p} at={[-1, 0, 0.18, 0.27]} className="open__title">
          <h1 className="cine-title cine-reveal">Every rupee<br /><b>has a story.</b></h1>
          <p className="open__lede cine-reveal cine-reveal--late">
            FinAnalytics turns your bank statements into a clear account of where your money went, and where it&apos;s quietly going.
          </p>
        </Fade>
        <Fade p={p} at={[0.28, 0.36, 0.5, 0.58]}>Most of those stories end in someone else&apos;s account.</Fade>
        <Fade p={p} at={[0.6, 0.68, 0.8, 0.86]}>FinAnalytics reads <em>every one</em> back to you.</Fade>

        <motion.div className="open__bar open__bar--top" style={{ height: bar }} />
        <motion.div className="open__bar open__bar--bot" style={{ height: bar }} />
        <motion.div className="open__flash" style={{ opacity: flash }} />
        <motion.div className="open__cue" style={{ opacity: cue }}><span>Scroll</span><i /></motion.div>
      </div>
    </section>
  );
}

/* ============================================================
 * Shot 2: the ₹ breaks apart and resettles as a month of spending.
 * ============================================================ */
function ScatterShot() {
  const [ref, p] = usePin();
  const smooth = useSpring(p, { stiffness: 70, damping: 22, mass: 0.4 });
  return (
    <section ref={ref} id="overview" style={{ height: "380vh" }}>
      <div className="cine-pin scatter__pin">
        <Scatter progress={smooth} />
        <Fade p={p} at={[-1, 0, 0.12, 0.18]}>₹68,000 landed on the first of the month.</Fade>
        <Fade p={p} at={[0.2, 0.27, 0.42, 0.48]}>By the thirtieth, it had left in sixty-one directions.</Fade>
        <Fade p={p} at={[0.5, 0.57, 0.72, 0.78]}>FinAnalytics follows <em>every single one</em> home.</Fade>
        <Fade p={p} at={[0.84, 0.9, 1, 1.01]}>Rent, food, the things you forgot about. Finally, in proportion.</Fade>
      </div>
    </section>
  );
}

/* ============================================================
 * Shot 3: a paper bank statement swings up into the light. A scan sweeps
 * across it and each row lifts off the page, rewritten in plain language.
 * ============================================================ */
type Line = { d: string; raw: string; amt: string; clean: string; tag: string; flag?: boolean };
const SHEET: Line[] = [
  { d: "01/11", raw: "SAL CR ACME PVT LTD NEFT",   amt: "68,000.00 CR", clean: "Salary · Acme",            tag: "Income" },
  { d: "02/11", raw: "NEFT DR M SHARMA HDFC0001",  amt: "22,000.00 DR", clean: "Rent · Mr. Sharma",        tag: "Rent" },
  { d: "03/11", raw: "UPI/330712/SWIGGY/YBL",      amt: "428.00 DR",    clean: "Swiggy",                   tag: "Food" },
  { d: "04/11", raw: "POS 4219 APPLE.COM/BILL",    amt: "75.00 DR",     clean: "iCloud+ 200 GB",           tag: "Subscription" },
  { d: "05/11", raw: "UPI/330981/UBERINDIA/AXL",   amt: "187.00 DR",    clean: "Uber",                     tag: "Travel" },
  { d: "06/11", raw: "POS 4219 AMZN MKTP IN",      amt: "1,240.00 DR",  clean: "Amazon",                   tag: "Shopping" },
  { d: "08/11", raw: "POS 4219 NETFLIX.COM",       amt: "649.00 DR",    clean: "Netflix",                  tag: "Subscription" },
  { d: "14/11", raw: "POS 4219 BIGBAZAAR ANDHERI", amt: "3,180.00 DR",  clean: "Big Bazaar",               tag: "Groceries" },
  { d: "19/11", raw: "ACH D- GOOGLE*SERVICES",     amt: "499.00 DR",    clean: "Unrecognised, recurring",  tag: "Review", flag: true },
  { d: "24/11", raw: "POS 4219 IRCTC E-TKT",       amt: "680.00 DR",    clean: "IRCTC · Mumbai → Pune",    tag: "Travel" },
];

function SheetRow({ p, i, row }: { p: MotionValue<number>; i: number; row: Line }) {
  const s = 0.4 + i * 0.038;
  const lift = useTransform(p, [s, s + 0.1], [0, 1]);
  const z = useTransform(lift, [0, 1], [0, 38]);
  const rawO = useTransform(lift, [0, 0.45], [1, 0]);
  const cleanO = useTransform(lift, [0.4, 1], [0, 1]);
  const bg = useTransform(lift, [0, 1], ["rgba(45,212,191,0)", row.flag ? "rgba(214,69,69,0.16)" : "rgba(45,212,191,0.2)"]);
  const shadow = useTransform(lift, [0, 1], ["0px 0px 0px rgba(0,0,0,0)", "0px 14px 26px rgba(0,0,0,0.22)"]);
  return (
    <motion.div className={`sheet__row${row.flag ? " is-flag" : ""}`} style={{ z, backgroundColor: bg, boxShadow: shadow }}>
      <span>{row.d}</span>
      <span className="sheet__desc">
        <motion.span style={{ opacity: rawO }}>{row.raw}</motion.span>
        <motion.span className="sheet__clean" style={{ opacity: cleanO }}>{row.clean}<i className="sheet__tag">{row.tag}</i></motion.span>
      </span>
      <span className="sheet__amt">{row.amt}</span>
    </motion.div>
  );
}

function StatementShot() {
  const [ref, p] = usePin();
  const rotateX = useTransform(p, [0, 0.36], [62, 0]);
  const rotateZ = useTransform(p, [0, 0.36], [-12, 0]);
  const y = useTransform(p, [0, 0.36], ["38vh", "0vh"]);
  const scale = useTransform(p, [0, 0.36, 1], [0.8, 1, 1.04]);
  const sweep = useTransform(p, [0.3, 0.9], ["-40%", "140%"]);
  return (
    <section ref={ref} id="statements" style={{ height: "420vh" }}>
      <div className="cine-pin stmt__pin">
        <div className="stmt__stage">
          <motion.div className="sheet" style={{ rotateX, rotateZ, y, scale }}>
            <div className="sheet__head">
              <div className="sheet__bank">HDFC BANK<small>Savings account · XXXX4219</small></div>
              <div className="sheet__meta">Statement period<br />01 Nov 2026 – 30 Nov 2026<br />Branch: Andheri (W)</div>
            </div>
            <div className="sheet__cols"><span>Date</span><span>Narration</span><span>Amount (₹)</span></div>
            {SHEET.map((row, i) => <SheetRow key={row.raw} p={p} i={i} row={row} />)}
            <div className="sheet__foot"><span>Page 1 of 4</span><span>Computer generated · no signature required</span></div>
            <div className="sheet__sweepclip"><motion.div className="sheet__sweep" style={{ left: sweep }} /></div>
          </motion.div>
        </div>
        <Fade p={p} at={[-1, 0, 0.14, 0.2]}>This is how your bank writes.</Fade>
        <Fade p={p} at={[0.22, 0.28, 0.4, 0.46]}>&ldquo;ACH D- GOOGLE*SERVICES.&rdquo; Who is that, exactly?</Fade>
        <Fade p={p} at={[0.5, 0.56, 0.72, 0.78]}>FinAnalytics rewrites every line in <em>plain language.</em></Fade>
        <Fade p={p} at={[0.84, 0.9, 1, 1.01]}>And marks the one you should <span className="r">look at twice.</span></Fade>
      </div>
    </section>
  );
}

/* ============================================================
 * Shot 4: twelve months on a turning carousel. The counter tracks
 * cumulative savings as each month swings to the front.
 * ============================================================ */
type Month = { m: string; y: number; inn: number; out: number; note: string };
const MONTHS: Month[] = [
  { m: "Dec", y: 2025, inn: 68000, out: 74200, note: "Goa, with everyone" },
  { m: "Jan", y: 2026, inn: 68000, out: 51800, note: "Back on track" },
  { m: "Feb", y: 2026, inn: 68000, out: 55400, note: "A quiet month" },
  { m: "Mar", y: 2026, inn: 92000, out: 58100, note: "Annual bonus" },
  { m: "Apr", y: 2026, inn: 72000, out: 60300, note: "New salary" },
  { m: "May", y: 2026, inn: 72000, out: 63900, note: "Two weddings" },
  { m: "Jun", y: 2026, inn: 72000, out: 61200, note: "A quiet month" },
  { m: "Jul", y: 2026, inn: 72000, out: 66400, note: "Monsoon sale" },
  { m: "Aug", y: 2026, inn: 72000, out: 59700, note: "New subscription appears" },
  { m: "Sep", y: 2026, inn: 72000, out: 64800, note: "Laptop EMI starts" },
  { m: "Oct", y: 2026, inn: 72000, out: 85600, note: "Diwali" },
  { m: "Nov", y: 2026, inn: 80500, out: 54947, note: "Side project paid" },
];
const CUM = MONTHS.reduce<number[]>((a, m, i) => (a.push((i ? a[i - 1] : 0) + m.inn - m.out), a), []);
const MAX_FLOW = 92000;

function MonthCard({ i, m, rot, R }: { i: number; m: Month; rot: MotionValue<number>; R: number }) {
  const base = i * 30;
  // 3D-rotated flat cards project to a 1px strip past ~30° off-axis, and any
  // fill/shadow/filter on that strip renders as a hairline rectangle. Cap the
  // visible window tight and snap the card out of the DOM at the boundary.
  const CONE = 25;
  const offset = useTransform(rot, (r) => {
    let a = (((base + r) % 360) + 360) % 360;
    if (a > 180) a -= 360;
    return a;
  });
  const opacity = useTransform(offset, (a) => {
    const abs = Math.abs(a);
    if (abs >= CONE) return 0;
    return 1 - (abs / CONE) * 0.55;
  });
  const display = useTransform(offset, (a) => (Math.abs(a) >= CONE ? "none" : "block"));
  const net = m.inn - m.out;
  return (
    <motion.article className="mcard" style={{ transform: `rotateY(${base}deg) translateZ(${R}px)`, opacity, display }}>
      <div className="mcard__top"><span className="mcard__m">{m.m}</span><span className="mcard__y">{m.y}</span></div>
      <div className="mcard__bars">
        <div className="mcard__bar"><span>In</span><i style={{ width: `${(m.inn / MAX_FLOW) * 100}%` }} /></div>
        <div className="mcard__bar"><span>Out</span><i className="out" style={{ width: `${(m.out / MAX_FLOW) * 100}%` }} /></div>
      </div>
      <div>
        <div className={`mcard__net${net < 0 ? " neg" : ""}`}>{net < 0 ? "−" : "+"}₹{fmt(Math.abs(net))}</div>
        <div className="mcard__note">{m.note}</div>
      </div>
    </motion.article>
  );
}

function YearShot() {
  const [ref, p] = usePin();
  const rot = useTransform(p, [0.05, 0.95], [0, -330]);
  const [R, setR] = useState(480);
  useEffect(() => {
    const fit = () => setR(Math.round(Math.min(540, Math.max(240, innerWidth * 0.34))));
    fit();
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, []);
  const total = useTransform(p, (v) => {
    const f = Math.max(0, Math.min(1, (v - 0.05) / 0.9)) * 11;
    const i = Math.floor(f);
    const val = i >= 11 ? CUM[11] : CUM[i] + (CUM[i + 1] - CUM[i]) * (f - i);
    return `${val < 0 ? "−" : ""}₹${fmt(Math.round(Math.abs(val)))}`;
  });

  return (
    <section ref={ref} id="insights" style={{ height: "440vh" }}>
      <div className="cine-pin year__pin">
        <div className="year__total">
          <motion.b>{total}</motion.b>
          <span>saved so far this year. Diwali included.</span>
        </div>
        <div className="ring-stage">
          <div className="ring-tilt" style={{ "--cw": `${R < 380 ? 180 : 240}px` } as CSSProperties}>
            <motion.div className="ring" style={{ rotateY: rot }}>
              {MONTHS.map((m, i) => <MonthCard key={m.m} i={i} m={m} rot={rot} R={R} />)}
            </motion.div>
          </div>
        </div>
        <Fade p={p} at={[-1, 0, 0.3, 0.38]}>One month is a mood.</Fade>
        <Fade p={p} at={[0.42, 0.5, 0.72, 0.8]}>Twelve months is <em>the truth.</em></Fade>
        <Fade p={p} at={[0.84, 0.9, 1, 1.01]}>FinAnalytics keeps every one of them, side by side.</Fade>
      </div>
    </section>
  );
}

/* ============================================================
 * Shot 5: a spending line draws itself. Four identical red spikes
 * line up a month apart, the camera pushes in, and the charge is named.
 * ============================================================ */
const RECURRING = [380, 840, 1300, 1760];
const ECG_PATH = (() => {
  const pts: string[] = [];
  for (let x = 0; x <= 2000; x += 10) {
    const h = Math.sin(x * 12.9898) * 43758.5453;
    const r = h - Math.floor(h);
    let y = 260 + Math.sin(x / 37) * 5 + (r - 0.5) * 8;
    if (r > 0.93) y -= 30 + (r - 0.93) * 900;
    if (RECURRING.includes(x)) y = 110;
    pts.push(`${x} ${y.toFixed(1)}`);
  }
  return `M${pts.join("L")}`;
})();

function Spike({ x, drawn }: { x: number; drawn: MotionValue<number> }) {
  const f = x / 2000;
  const opacity = useTransform(drawn, [f + 0.005, f + 0.025], [0, 1]);
  const scale = useTransform(drawn, [f + 0.005, f + 0.035], [0.2, 1]);
  return (
    <>
      <motion.span className="ecg__mark" style={{ left: `${f * 100}%`, top: "27.5%", opacity, scale }} />
      <motion.span className="ecg__amt" style={{ left: `${f * 100}%`, opacity }}>₹499</motion.span>
    </>
  );
}

function CatchShot() {
  const [ref, p] = usePin();
  const drawn = useTransform(p, [0.04, 0.56], [0, 1]);
  const link = useTransform(p, [0.56, 0.64], [0, 0.8]);
  const zoom = useTransform(p, [0.62, 0.78], [1, 1.7]);
  const blur = useTransform(p, [0.64, 0.78], [0, 5]);
  const dim = useTransform(p, [0.64, 0.78], [1, 0.45]);
  const filter = useMotionTemplate`blur(${blur}px)`;
  const cardY = useTransform(p, [0.66, 0.8], ["75vh", "0vh"]);
  const cardScale = useTransform(p, [0.66, 0.8], [0.9, 1]);

  return (
    <section ref={ref} id="alerts" style={{ height: "360vh" }}>
      <div className="cine-pin catch__pin">
        <motion.div className="ecg" style={{ scale: zoom, filter, opacity: dim }}>
          <svg viewBox="0 0 2000 400" preserveAspectRatio="none" aria-hidden>
            <path d={ECG_PATH} fill="none" stroke="rgb(94 234 212 / 0.12)" strokeWidth="1.5" />
            <motion.path d={ECG_PATH} fill="none" stroke="#5eead4" strokeWidth="2" style={{ pathLength: drawn }} />
            <motion.path d="M380 110 L1760 110" fill="none" stroke="#ff6b6b" strokeWidth="1.5" strokeDasharray="6 8" style={{ opacity: link }} />
          </svg>
          {RECURRING.map((x) => <Spike key={x} x={x} drawn={drawn} />)}
          <div className="ecg__axis"><span>Aug</span><span>Sep</span><span>Oct</span><span>Nov</span></div>
        </motion.div>

        <motion.div className="catch__card" style={{ y: cardY, scale: cardScale }}>
          <GlassPanel className="alert">
            <div className="alert__head">
              <span className="alert__badge"><i /> Recurring · untagged</span>
              <span className="alert__time">Flagged 19 Nov, 09:41</span>
            </div>
            <div className="alert__amt">₹499<small>/ month</small></div>
            <div className="alert__merchant">ACH D- GOOGLE*SERVICES</div>

            <ol className="alert__trail" aria-label="Charge history">
              {["19 Aug", "19 Sep", "19 Oct", "19 Nov"].map((d, i) => (
                <li key={d} className={i === 3 ? "is-now" : ""}><i /><span>{d}</span><b>₹499</b></li>
              ))}
            </ol>

            <div className="alert__facts">
              <div><span>Paid so far</span><b>₹1,996</b></div>
              <div><span>Next charge</span><b>19 Dec</b></div>
              <div><span>Yearly cost</span><b className="r">₹5,988</b></div>
            </div>

            <p className="alert__why">
              Same amount, same day, four months in a row, and nothing in your ledger explains it. Worth a look.
            </p>

            <div className="alert__ctas">
              <GlassButton variant="primary" size="sm">Remind me to cancel</GlassButton>
              <GlassButton size="sm">I know this one</GlassButton>
            </div>
          </GlassPanel>
        </motion.div>

        <Fade p={p} at={[-1, 0, 0.16, 0.22]}>Some charges are designed to go unnoticed.</Fade>
        <Fade p={p} at={[0.26, 0.32, 0.5, 0.56]}>Same amount. Same day. <span className="r">Four months running.</span></Fade>
        <Fade p={p} at={[0.84, 0.9, 1, 1.01]}>FinAnalytics noticed. <em>Now you have too.</em></Fade>
      </div>
    </section>
  );
}

/* ============================================================
 * Finale: a teal horizon rises behind the call to action.
 * ============================================================ */
function Finale() {
  const auth = useAuthModal();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start end", "end end"] });
  const y = useTransform(p, [0, 1], ["40vh", "0vh"]);
  const opacity = useTransform(p, [0.3, 1], [0.2, 1]);
  return (
    <section ref={ref} className="finale">
      <motion.div className="finale__horizon" style={{ y, opacity }} />
      <div className="finale__inner">
        <h2 className="cine-title">See where it<br /><b>all goes.</b></h2>
        <p className="finale__lede">Import one statement. It takes about two minutes, and you won&apos;t read a bank PDF the same way again.</p>
        <div className="finale__ctas">
          <GlassButton onClick={() => auth.open("signup")} variant="primary">Create free account →</GlassButton>
          <GlassButton onClick={() => auth.open("login")}>Sign in</GlassButton>
        </div>
        <p className="finale__fine">Free core features · No bank linking · Export to CSV anytime</p>
      </div>
    </section>
  );
}

export function FinLanding() {
  const auth = useAuthModal();

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ autoRaf: true, lerp: 0.085, anchors: true });
    const onLock = (e: Event) => ((e as CustomEvent<boolean>).detail ? lenis.stop() : lenis.start());
    window.addEventListener("fa:scroll-lock", onLock);
    return () => { window.removeEventListener("fa:scroll-lock", onLock); lenis.destroy(); };
  }, []);

  return (
    <div className="cine">
      <GlassDefs />
      <GlassNav
        links={[
          { href: "#overview", label: "Overview" },
          { href: "#statements", label: "Statements" },
          { href: "#insights", label: "Insights" },
          { href: "#alerts", label: "Alerts" },
        ]}
        actions={auth.user ? (
          <GlassButton href="/app" variant="primary" size="sm">Dashboard →</GlassButton>
        ) : (
          <>
            <button type="button" className="cine-nav__signin" onClick={() => auth.open("login")}>Sign in</button>
            <GlassButton onClick={() => auth.open("signup")} variant="primary" size="sm">Get started</GlassButton>
          </>
        )}
      />
      <div className="cine-grain" aria-hidden />
      <div className="cine-vignette" aria-hidden />

      <Opening />
      <ScatterShot />
      <StatementShot />
      <YearShot />
      <CatchShot />
      <Finale />

      <footer className="foot">
        <div className="foot__top">
          <div className="foot__brand">
            <Image src="/logo.png" alt="FinAnalytics" width={300} height={76} />
            <p>Bank statements in, a clear picture of your money out. Built in India, for the way India pays.</p>
            <GlassButton onClick={() => auth.open("signup")} variant="primary" size="sm">Create free account →</GlassButton>
          </div>
          <nav className="foot__cols" aria-label="Footer">
            <div>
              <h4>Product</h4>
              <a href="#overview">Spending overview</a>
              <a href="#statements">Statement import</a>
              <a href="#insights">Year in review</a>
              <a href="#alerts">Recurring alerts</a>
            </div>
            <div>
              <h4>Account</h4>
              <button type="button" onClick={() => auth.open("login")}>Sign in</button>
              <button type="button" onClick={() => auth.open("signup")}>Create account</button>
              <Link href="/app">Open dashboard</Link>
            </div>
            <div>
              <h4>Your data</h4>
              <span>No bank linking. You import statements yourself.</span>
              <span>PDF, CSV and Excel statements</span>
              <span>Every amount kept to the paisa</span>
            </div>
          </nav>
        </div>
        <div className="foot__mark" aria-hidden>FinAnalytics</div>
        <div className="foot__bottom">
          <span>© 2026 FinAnalytics</span>
          <span>Insights are informational, not financial advice.</span>
          <a href="#top">Back to top ↑</a>
        </div>
      </footer>
    </div>
  );
}
