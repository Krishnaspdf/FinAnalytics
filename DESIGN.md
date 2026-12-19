# FinAnalytics interface design direction

> **Scope note (Dec 2026):** this document has two layers now.
>
> 1. **Dashboard / product UI** — the near-black, data-dense workspace described below. Still the target for `/app` when the ledger returns.
> 2. **Marketing + auth** — a scroll-driven cinematic landing and a liquid-glass auth modal, both in teal. Those rules live in the [Landing + auth surfaces](#landing--auth-surfaces) section at the bottom. Don't apply landing motion / liquid-glass panels inside the dashboard, and don't apply the dashboard's flat panels to the landing.

## Design intent

Build a dark, precise personal-finance workspace. Use a near-black foundation, clear data hierarchy, and green for positive financial movement. The interface should feel calm and trustworthy, with dense data kept readable and every chart legible without relying on color alone.

## Reference direction

- **Primary reference:** [TrustMRR on OpenDesignMD](https://opendesignmd.com/designs/trustmrr/) for a near-black fintech dashboard, restrained green growth signals, compact data panels, and clear financial tables.
- **Secondary reference:** [Rollups on OpenDesignMD](https://opendesignmd.com/designs/rollups/) for disciplined grids, fine borders, and restrained green-on-dark typography.

Use these as visual references for FinAnalytics. Do not copy their names, logos, or distinctive brand assets. Check font licenses before adding non-system typefaces.

## Color tokens

| Token | Value | Use |
| --- | --- | --- |
| Canvas | `#000000` | Main app background |
| Surface | `#0A0A0A` | Sidebar and primary panels |
| Surface raised | `#171717` | Cards, inputs, hoverable rows |
| Surface selected | `#262626` | Selected navigation and table rows |
| Text primary | `#FAFAFA` | Headings, values, primary labels |
| Text secondary | `#A1A1A1` | Supporting labels and metadata |
| Growth green | `#00C950` | Positive change and successful status |
| Growth green hover | `#05DF72` | Hover/focus emphasis for positive actions |
| Attention amber | `#FFB900` | Pending or needs-review states |
| Negative red | `#FF6467` | Outflows/declines/errors where semantically negative |
| Border | `#262626` | Panel and row separators |

Green must not imply “safe” or “verified” for anomaly detection. Pair chart colors with labels, icons, or line styles. Use a distinct neutral series for comparison. Provide accessible contrast for labels and chart marks.

## Typography and numbers

- Use Inter or a system sans-serif for the interface.
- Use tabular numerals for rupee amounts, balances, dates, and chart ticks.
- Use monospace sparingly for technical metadata only.
- Format the initial currency as INR with the rupee symbol and Indian digit grouping where appropriate.

## Layout and components

- Persistent left navigation on desktop; compact header with selected month, search, and account controls.
- Dashboard hierarchy: net cash flow summary, income/outflow comparison, category chart, then recent transactions and review prompts.
- Use flat dark panels, fine borders, consistent spacing, and restrained corner rounding. Avoid glow, blur, and decorative gradients.
- Tables should align amounts and dates, distinguish money-in from money-out, and preserve clear row hover/focus states.
- Empty states should explain the next action, especially importing the first statement.
- Import flow should use a stepper: choose file → parse and preview → correct/map columns → confirm import → show result.
- Unusual-activity prompts should explain the reason and offer “expected/trusted” and “dismiss” actions; do not use alarmist language.

## Responsive and accessibility behavior

- On small screens, collapse navigation and stack summary cards and charts vertically.
- Keep tables usable with responsive columns or a transaction-card view; do not hide amount/date context.
- Maintain visible keyboard focus, semantic headings, accessible chart summaries, and non-color cues for status.
- Respect reduced-motion preferences and avoid animation that obscures changing values.

## Build order

1. Establish tokens, type, navigation shell, and responsive grid.
2. Build summary cards and monthly cash-flow chart.
3. Add category breakdown and transaction table.
4. Add import preview and correction flow.
5. Add explainable review prompts and trusted-payee controls.
6. Add Pro upgrade surfaces only after entitlement behavior is defined.

## Landing + auth surfaces

A separate visual language for the marketing landing (`/`, `/login`) and the auth modal. The dashboard rules above still apply inside `/app`.

### Intent

Cinematic, scroll-driven, teal. Each pinned scene is a product mechanic made visible: a 3D rupee coin that gives way to a particle scatter into category bars, a paper statement whose rows lift off and rename themselves, a 12-month carousel of cards, a spending line with recurring red spikes and a live-feeling alert card, and a teal-horizon finale. Grain and a soft vignette sit on top of everything. No glitch or chromatic-aberration FX.

### References not to copy

- `../portfolio-2` (Rishab's portfolio cinema engine) and `../Nept-Cloud-v2` (Nept Cloud landing). Use only for energy and quality bar — never for structure, class names, copy voice, or distinctive visual choices. Nept Cloud is a public product and a 1:1 clone would hurt both brands.

### Color

- Background: `#04100e` / `#000`.
- Teal: `#14b8a6` (base), `#5eead4` (highlight), `#0f766e` (shadow).
- Signal red (recurring charges, warnings): `#ff6b6b`.
- Ink: `#eafffa`; muted: `rgb(234 255 250 / 0.6)`; faint: `rgb(234 255 250 / 0.32)`.
- No amber accents on the landing — that's Nept Cloud's palette signature.

### Type

- Display: Space Grotesk, 300–500 weight, tracking around `-0.035em`. Used for shot titles and figures.
- Body: Inter.
- Mono: JetBrains Mono for raw bank narration, date stamps, and small labels.
- The old `Instrument Serif` italic-for-emphasis pattern is a portfolio-2 / Nept tell — do not reuse here.

### Motion signatures

- Scroll owner: Lenis smooth scroll (`lerp: 0.085`); scenes use framer-motion `useScroll` with `offset: ["start start", "end end"]` on a `position: sticky` pin.
- Opening scene: a 3D rupee coin under a letterboxed spotlight, floating dust, modest scale-in (<2×), fade-out into a teal flash. The old 7× zoom caused hover glitches on the navbar — keep the cap.
- Scenes are decorative: the pinned backdrops and product mocks set `pointer-events: none` so they never steal hovers from the nav.
- `contain: paint` on every pinned scene so 3D content can't escape its section's clipping.

### Liquid glass

The reusable primitives live in `frontend/src/components/landing/LiquidGlass.tsx`: `GlassNav`, `GlassButton`, `GlassPanel`. Each uses three stacked layers inside one container — a backdrop-blurred refract layer (plus an SVG `feTurbulence + feDisplacementMap` filter on Chromium for a subtle bending effect), a soft white tint layer, and an inner shine with a cursor-tracking highlight. Firefox and Safari get frosted glass without the bend; both look fine.

**The refract filter is off on the fixed navbar** — a wide, always-visible bar re-rasterises the whole backdrop every frame and Chrome intermittently drops it. Buttons elsewhere keep the full effect.

### Auth modal

- Near-solid dark teal panel (~96% opacity) over a darkened, blurred backdrop. The modal is not a glass pane you can see through.
- Floating labels, inline field errors, a password show/hide toggle, a Caps Lock warning, and a strength meter on signup.
- The Sign in / Create account tab uses a `motion.span` with a shared `layoutId` so the teal glass pill slides between tabs. CSS selectors must scope to labels only (`.am__tab > span:not(.am__pill)`); styling both the label and the pill with `.am__tab span` collapses the indicator.
- The stateful submit button progresses idle → spinner with light sweep → shrinks to a circle with a drawing checkmark → opens `/app`. Errors shake the button red.
- Dispatches `fa:scroll-lock` events so Lenis pauses while the modal is open.

### What belongs where

- `src/app/page.tsx` — landing + modal provider.
- `src/app/login/page.tsx` — same landing with the modal open (`?mode=signup` for the create-account tab).
- `src/components/landing/` — scene components, liquid-glass primitives, and the landing stylesheet.
- `src/components/auth/` — modal, stateful button, and auth stylesheet.
- `src/app/app/` — placeholder dashboard today; this is where the dashboard design rules at the top of this document apply.

### Hands-off list

Things that previously caused rejections and should not come back:

- Eyebrow labels, "Chapter I" / "Scene 01" captions, glitch/chromatic-aberration/scanline post FX.
- Centered-hero + feature-card-grid + 3-stat-row template shape.
- Generic three.js scenes (particles / tunnels / bar cities) with no product meaning.
- Instrument Serif italics on random words, `{curly-brace}` emphasis, "that is the job. we do it well." sentence rhythm.
- The 7× coin zoom in the opening scene.
