"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, type PointerEvent, type ReactNode } from "react";

const trackPointer = (e: PointerEvent<HTMLElement>) => {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  el.style.setProperty("--mx", `${e.clientX - r.left}px`);
  el.style.setProperty("--my", `${e.clientY - r.top}px`);
};

function Layers() {
  return (
    <>
      <span className="lg__refract" aria-hidden />
      <span className="lg__tint" aria-hidden />
      <span className="lg__shine" aria-hidden />
    </>
  );
}

/** SVG displacement filter for the refraction layer. Only Chromium applies it to backdrops; others get frosted glass. */
export function GlassDefs() {
  useEffect(() => {
    const ua = navigator.userAgent;
    document.documentElement.classList.toggle("lg-refract", /Chrome|Chromium|Edg\//.test(ua) && !/Firefox|CriOS/.test(ua));
  }, []);
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
      <filter id="lg-distort" x="0%" y="0%" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.009 0.009" numOctaves="1" seed="4" result="turb" />
        <feGaussianBlur in="turb" stdDeviation="3" result="soft" />
        <feDisplacementMap in="SourceGraphic" in2="soft" scale="70" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}

type BtnProps = { href?: string; onClick?: () => void; children: ReactNode; variant?: "default" | "primary"; size?: "md" | "sm" };

export function GlassButton({ href, onClick, children, variant = "default", size = "md" }: BtnProps) {
  const cls = `lg lg-btn lg-btn--${size}${variant === "primary" ? " lg--primary" : ""}`;
  const inner = <><Layers /><span className="lg__content">{children}</span></>;
  return href
    ? <Link href={href} className={cls} onPointerMove={trackPointer}>{inner}</Link>
    : <button type="button" className={cls} onPointerMove={trackPointer} onClick={onClick}>{inner}</button>;
}

export function GlassPanel({ className = "", children, style }: { className?: string; children: ReactNode; style?: React.CSSProperties }) {
  return (
    <div className={`lg lg--panel ${className}`} style={style} onPointerMove={trackPointer}>
      <Layers />
      <div className="lg__content">{children}</div>
    </div>
  );
}

export function GlassNav({ links, actions }: { links: { href: string; label: string }[]; actions: ReactNode }) {
  return (
    <nav className="lg cine-nav" onPointerMove={trackPointer} aria-label="Primary">
      <Layers />
      <Link href="#top" className="cine-nav__logo lg__content">
        <Image src="/logo.png" alt="FinAnalytics" width={200} height={62} priority />
      </Link>
      <div className="cine-nav__links lg__content">
        {links.map((l) => <a key={l.href} href={l.href}>{l.label}</a>)}
      </div>
      <div className="cine-nav__right lg__content">{actions}</div>
    </nav>
  );
}
