# Restaurant Implementation Plan
> Execution: native, independently per user's explicit request.
**Goal:** локальный ресторанный интерфейс с проверяемыми KPI.
**Architecture:** статический каталог, отдельные модули аналитики, KPI, корзины и оплаты; React представления.
**Tech Stack:** React, TypeScript, Vite, Recharts, Vitest.
**Spec:** docs/superpowers/specs/2026-12-01-restaurant-design.md
## Constraints
LocalStorage only; no personal data in events; 30-minute session timeout; eight dishes; npm install / npm run dev.
## Review Focus
Повторы рендера, перезагрузка корзины, импорт CSV с кавычками, события не по порядку, прерванная оплата.
## Tasks
- [x] 1. Tests first: KPI sequences, matching products, repeated visitors, empty data, average duration. Implement src/metrics.ts.
- [x] 2. Tests first: persisted anonymous events, session timeout, safe properties, CSV roundtrip and deduplication. Implement src/analytics.ts.
- [x] 3. Tests first: cart variants, quantity/removal/persistence, delivery validation and payment lifecycle. Implement src/cart.ts and src/payment.ts.
- [x] 4. Build catalog, product dialog, cart and checkout with responsive styling and accessible controls. Verify end-to-end UI test.
- [x] 5. Build /analytics with filters, funnel, raw records, exports, imports and session tools.
- [x] 6. Document methodology and testing. Run npm test and npm run build; inspect local preview if available.

## Validation — 2026-12-01
- npm install --offline --cache /tmp/myaso-npm-cache: exit 0, dependency audit reports 0 vulnerabilities.
- npm test: 2 suites, 28 tests passed with Vitest 4.1.12.
- npm run build: TypeScript + Vite production build passed.
- HTTP smoke: /, /analytics, hero image and local font return 200 from local Vite server.
- Browser access host unavailable: no screenshot or actual mobile-browser layout verification performed.
- Independent review: four important findings fixed with failing-then-passing regression tests (LAN UUID fallback, cart quantity limit event, required product event properties, activity-based session timeout).
- Additional review coverage added: StrictMode replay, invalid delivery submission, literal multiline CSV JSON, visitors sharing a session ID.
- Remaining verification limitation: reload during payment is documented but not exercised in a real browser; the browser connection was unavailable.
