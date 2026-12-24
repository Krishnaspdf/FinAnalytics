"use client";
import type { ReactNode } from "react";
import { DashboardShell } from "./DashboardShell";

export function ComingSoon({ title, description, bullets, icon }: { title: string; description: string; bullets: string[]; icon: ReactNode }) {
  return (
    <DashboardShell title={title} description="Planned — not yet implemented on the Go API.">
      <article className="dash-panel">
        <div className="dash-panel__body" style={{ padding: 36 }}>
          <div style={{ display: "grid", gap: 20, maxWidth: 640 }}>
            <span className="empty__icon" style={{ width: 48, height: 48 }}>{icon}</span>
            <div>
              <h2 style={{ margin: 0, fontFamily: "var(--fin-display)", fontWeight: 500, fontSize: 24, letterSpacing: "-0.02em" }}>{title}</h2>
              <p style={{ margin: "8px 0 0", color: "var(--muted)", fontSize: 14 }}>{description}</p>
            </div>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 10 }}>
              {bullets.map((b) => (
                <li key={b} style={{ display: "grid", gridTemplateColumns: "6px 1fr", alignItems: "start", gap: 12, color: "var(--muted)", fontSize: 13.5, lineHeight: 1.55 }}>
                  <span style={{ marginTop: 8, width: 6, height: 6, borderRadius: 999, background: "var(--teal-hi)" }} />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
            <p style={{ margin: 0, color: "var(--faint)", fontSize: 12.5 }}>
              Tracked in <code style={{ fontFamily: "var(--fin-mono)" }}>docs/mvp-plan.md</code>; endpoints are in{" "}
              <code style={{ fontFamily: "var(--fin-mono)" }}>docs/api.md</code>.
            </p>
          </div>
        </div>
      </article>
    </DashboardShell>
  );
}
