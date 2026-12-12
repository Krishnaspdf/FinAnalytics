# FinAnalytics documentation

This documentation captures the product brief and planned engineering direction for FinAnalytics. The initial market is India and currency is INR, with international expansion planned later. The project directory currently contains documentation only; planned components and workflows are not yet implemented. Open decisions are recorded as `TBD` and should be resolved with an owner before they become implementation requirements.

| Document | Purpose |
| --- | --- |
| [Product overview](product-overview.md) | Audience, scope, features, and roadmap |
| [MVP plan](mvp-plan.md) | Release scope, free/Pro split, and acceptance criteria |
| [Design direction](../DESIGN.md) | Dark finance-tech visual system for the product UI |
| [Architecture](architecture.md) | Planned components, processing pipeline, and deployment boundaries |
| [Development guide](development.md) | Prerequisites and planned local setup |
| [Security and data handling](security-and-data.md) | Data scope, planned protections, and security gaps to resolve |
| [API conventions](api.md) | API surface and conventions to settle during implementation |
| [Decision records](decisions/README.md) | Record significant decisions and their rationale |

## Documentation conventions

- Distinguish planned design from implemented behavior.
- Replace `TBD` only when a decision has an owner or source of truth.
- Keep examples synthetic. Never include credentials, payment details, or real customer records.
- Update the relevant pages when product scope, system behavior, data handling, or setup changes.
