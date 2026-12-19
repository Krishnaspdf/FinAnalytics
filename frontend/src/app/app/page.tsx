"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { currentUser, logout, type User } from "@/lib/auth";

export default function AppPage() {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => { currentUser().then(setUser).catch(() => undefined); }, []);

  return (
    <main className="wip">
      <div className="wip__bg" aria-hidden><i /><i /><i /></div>

      <nav className="wip__nav">
        <Link href="/" className="wip__logo"><Image src="/logo.png" alt="FinAnalytics" width={200} height={62} priority /></Link>
        {user && (
          <button type="button" onClick={async () => { await logout().catch(() => undefined); location.href = "/"; }}>
            Sign out
          </button>
        )}
      </nav>

      <section className="wip__panel">
        <h1>Soon.</h1>
        <p className="wip__sub">Work in progress.</p>
        <p className="wip__line">Krishna, stop slacking off my guy.</p>
        {user && <p className="wip__who">Signed in as <b>{user.name}</b> · {user.email}</p>}
        <Link href="/" className="wip__back">← Back to the landing</Link>
      </section>

      <style jsx>{`
        .wip {
          position: relative; min-height: 100vh; display: grid; place-items: center; padding: 100px 24px 60px;
          background: #04100e; color: #eafffa; font-family: var(--fin-body), system-ui, sans-serif; overflow: hidden;
        }
        .wip__bg { position: absolute; inset: 0; pointer-events: none; }
        .wip__bg i {
          position: absolute; border-radius: 50%; filter: blur(80px); opacity: 0.4;
          animation: wip-drift 16s ease-in-out infinite alternate;
        }
        .wip__bg i:nth-child(1) { width: 480px; height: 480px; left: -140px; top: -120px; background: #14b8a6; }
        .wip__bg i:nth-child(2) { width: 360px; height: 360px; right: -120px; top: 20%; background: #0e7490; animation-duration: 20s; }
        .wip__bg i:nth-child(3) { width: 320px; height: 320px; left: 30%; bottom: -180px; background: #5eead4; opacity: 0.22; animation-duration: 24s; }
        @keyframes wip-drift { to { transform: translate(60px, 40px) scale(1.12); } }

        .wip__nav {
          position: fixed; inset: 0 0 auto 0; z-index: 10; display: flex; align-items: center; justify-content: space-between;
          padding: 18px clamp(20px, 5vw, 60px);
        }
        .wip__logo img { display: block; height: 32px; width: auto; }
        .wip__nav button {
          padding: 9px 16px; border: 1px solid rgb(94 234 212 / 0.25); border-radius: 999px; background: rgb(0 0 0 / 0.35);
          color: rgb(234 255 250 / 0.75); font: inherit; font-size: 13px; cursor: pointer;
          backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
          transition: color 0.2s, background 0.2s, border-color 0.2s;
        }
        .wip__nav button:hover { color: #eafffa; background: rgb(255 255 255 / 0.06); border-color: rgb(94 234 212 / 0.5); }

        .wip__panel {
          position: relative; z-index: 2; max-width: 620px; width: 100%; padding: 56px 44px; text-align: center;
          border-radius: 28px; background: rgb(5 14 13 / 0.78);
          box-shadow: inset 1px 1px 0 rgb(255 255 255 / 0.1), 0 0 0 1px rgb(94 234 212 / 0.14),
            0 40px 120px rgb(0 0 0 / 0.6), 0 0 80px rgb(20 184 166 / 0.12);
          backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);
        }
        .wip__tag {
          display: inline-flex; align-items: center; gap: 8px; padding: 6px 14px 6px 12px; border-radius: 999px;
          font-family: var(--fin-mono), monospace; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase;
          color: #5eead4; background: rgb(20 184 166 / 0.1); border: 1px solid rgb(94 234 212 / 0.28);
        }
        .wip__tag i {
          width: 7px; height: 7px; border-radius: 50%; background: #5eead4;
          box-shadow: 0 0 10px #5eead4; animation: wip-pulse 1.6s ease-in-out infinite;
        }
        @keyframes wip-pulse { 50% { opacity: 0.35; } }

        .wip h1 {
          margin: 24px 0 8px; font-family: var(--fin-display), sans-serif; font-weight: 500;
          font-size: clamp(72px, 12vw, 148px); line-height: 0.9; letter-spacing: -0.055em;
          background: linear-gradient(170deg, #eafffa, #5eead4 70%, #14b8a6);
          -webkit-background-clip: text; background-clip: text; color: transparent;
        }
        .wip__sub { margin: 0; font-size: 20px; color: rgb(234 255 250 / 0.72); }
        .wip__line {
          margin: 28px 0 0; padding-top: 22px; border-top: 1px dashed rgb(94 234 212 / 0.22);
          font-family: var(--fin-mono), monospace; font-size: 14px; color: rgb(234 255 250 / 0.6);
        }
        .wip__who { margin: 18px 0 0; font-size: 13px; color: rgb(234 255 250 / 0.45); }
        .wip__who b { color: rgb(234 255 250 / 0.85); font-weight: 500; }
        .wip__back {
          display: inline-block; margin-top: 30px; padding: 11px 20px; border-radius: 999px;
          font-size: 13px; color: rgb(234 255 250 / 0.75); text-decoration: none;
          border: 1px solid rgb(255 255 255 / 0.1); background: rgb(255 255 255 / 0.04);
          transition: color 0.2s, background 0.2s, border-color 0.2s;
        }
        .wip__back:hover { color: #eafffa; background: rgb(255 255 255 / 0.08); border-color: rgb(94 234 212 / 0.4); }

        @media (max-width: 520px) {
          .wip__panel { padding: 40px 24px; border-radius: 22px; }
          .wip__sub { font-size: 17px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .wip__bg i { animation: none; }
          .wip__tag i { animation: none; }
        }
      `}</style>
    </main>
  );
}
