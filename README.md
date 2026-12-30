# NovaSkill

NovaSkill helps a sales director compare incoming demand, response speed and team capacity in a browser on desktop or mobile. Explore staffing scenarios and a gradual transition from outsourced sales to an in-house team.

[![CI](https://github.com/murpiano/nova-skill/actions/workflows/ci.yml/badge.svg)](https://github.com/murpiano/nova-skill/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-informational)](LICENSE)

[Demo](https://murpiano.github.io/nova-skill/)

[What you can do](#what-you-can-do)&emsp;[Install](#install)&emsp;[Rough edges](#rough-edges)

## What you can do

- Compare daily warm contacts and hot leads across June, July and August 2026.
- Switch between two conversion funnels, each normalized to 100 incoming contacts.
- Adjust the number of managers on shift and see workload, capacity and deficit or reserve.
- Compare five-day and six-day working weeks with an explicit reserve assumption.
- Open a recommendation and inspect the staffing formulas.

## How it works

All business figures are fictional and supplied by the assessment brief. The report runs locally in the browser, without accounts, a database or external data services.

The baseline assumes 48 useful working hours per day and 7 useful hours per manager. Round the daily requirement up first: `ceil(48 / 7) = 7` managers. Covering seven days with a five-day employee schedule requires `ceil(7 × 7 / 5) = 10` employees. An additional 20% capacity assumption gives `ceil(7 × 7 / 5 × 1.2) = 12`. This is additional capacity, not a 20% absence rate.

The six-shift interpretation is available separately: 9 base employees or 10 with 20% extra capacity. Period selection changes observed demand, not the fixed workload assumption. Warm and hot populations are not added together because their overlap is unknown.

The implementation uses React, TypeScript, Vite, Tailwind CSS and shadcn/ui primitives. The report is rendered to HTML at build time, then enhanced with interactive controls. Fonts are served with the application.

## Install

### For users

Open the [Demo](https://murpiano.github.io/nova-skill/), choose a month, then move the staffing slider. The interface is in Russian. No registration is required.

### For developers

Requires Node.js 24 and pnpm 12.18.0.

```bash
git clone https://github.com/murpiano/nova-skill.git
cd nova-skill
pnpm install --frozen-lockfile
pnpm dev
```

The development server prints its local URL. `pnpm build` creates the static site in `dist`. `pnpm preview` serves that production build locally.

## Testing

```bash
pnpm lint
pnpm format:check
pnpm test
pnpm build
pnpm exec playwright install --with-deps
pnpm test:e2e
```

Unit tests cover daily and weekly rounding, workload thresholds and reserve assumptions. Browser tests exercise the controls, keyboard interaction, modal focus, 360 px layout and automated accessibility checks in Chromium, Firefox and WebKit.

## Rough edges

- The model describes daily capacity, not an hour-by-hour staffing schedule. Evening coverage and launch peaks need separate validation.
- The default 20% reserve is an explicit scenario assumption, not a figure from the brief.
- Conversion differences between lead types do not prove a causal effect of response speed.
- Salary, contractor fees and margin are unavailable. The report recommends a pilot and does not claim proven cost savings.

---

<a href="https://github.com/murpiano"><img src="resources/murpiano-signature.gif" alt="Authored by murpiano" height="95"></a>
