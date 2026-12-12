# FinAnalytics interface design direction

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
