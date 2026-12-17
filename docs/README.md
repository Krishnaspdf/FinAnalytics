# FinAnalytics documentation

This documentation describes the FinAnalytics product direction and the current application. The initial market is India and currency is INR, with international expansion planned later. The repository includes a working foundation for authentication, manual transaction entry, monthly summaries, and reviewed PDF, CSV, and Excel imports. Features listed as planned remain unimplemented until they are described as current behavior in the relevant guide. Open product and operational decisions remain marked `TBD` until they have a source of truth.

| Document | Purpose |
| --- | --- |
| [Product overview](product-overview.md) | Audience, scope, features, and roadmap |
| [MVP plan](mvp-plan.md) | Release scope, free/Pro split, and acceptance criteria |
| [Design direction](../DESIGN.md) | Dark finance-tech visual system for the product UI |
| [Architecture](architecture.md) | Planned components, processing pipeline, and deployment boundaries |
| [Development guide](development.md) | Prerequisites and local setup steps |
| [Security and data handling](security-and-data.md) | Data scope, planned protections, and security gaps to resolve |
| [API conventions](api.md) | API surface and conventions to settle during implementation |
| [Decision records](decisions/README.md) | Record significant decisions and their rationale |

## Documentation conventions

- Distinguish planned design from implemented behavior.
- Replace `TBD` only when a decision has an owner or source of truth.
- Keep examples synthetic. Never include credentials, payment details, or real customer records.
- Update the relevant pages when product scope, system behavior, data handling, or setup changes.
