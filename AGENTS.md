# Repository Guidelines

## Project Structure & Scope

This repository currently contains planning documents only:

- `MBB_PROJECT_SPEC_v1.0.md` defines the product, accessibility requirements, data model, and acceptance criteria.
- `MBB_ASTRA_6.3_IMPLEMENTATION_PROMPT.md` describes the engineering contract and staged implementation.

There is no application source, test suite, asset directory, or package manifest yet. When implementation begins, follow the suggested structure in the specification and keep demo data separate from UI components. The intended product is a mobile web prototype for accessible pedestrian routes, not a production navigation service.

## Build, Test, and Development Commands

The planned stack is React, TypeScript, Vite, standard CSS, and Lucide icons. After the application and its scripts are created, the documents prescribe:

- `npm install` — install dependencies.
- `npm run dev` — start the local development server.
- `npm run build` — produce a static build.
- `npm run preview` — serve the production build locally.
- `npm run typecheck` — check TypeScript types.

These commands are not available in the current repository. Add and document any lint or test commands when their tooling is introduced.

## Coding Style & Accessibility

Use shared design tokens and reusable, semantic components; avoid duplicate design systems and unnecessary dependencies. Keep application state and demo data separate from presentation. Prefer clear TypeScript types, accessible names, visible keyboard focus, and layouts that accommodate larger text. Follow existing formatting and naming conventions once established; no formatter or indentation standard is currently configured.

## Testing Guidelines

The implementation plan calls for unit tests of important pure logic, including search, recommendations, navigation progression, and storage fallback, plus browser smoke tests for key journeys. No framework, naming convention, or coverage threshold is configured yet. Check keyboard navigation, focus, contrast, and mobile layouts; report assistive technology checks that could not be performed.

## Commits & Pull Requests

No Git history is available to establish a commit convention. Use concise, descriptive commit subjects. Pull requests should explain the change, reference relevant specification sections or issues, list checks performed, and include screenshots for visible UI changes. Identify untested accessibility scenarios and any deviations from the specification.

<!-- autopilot:start -->
# MBB current implementation
Mobile React/TypeScript/Vite prototype with fictional routes and position.

## Commands
`npm install`, `npm run dev`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`.
One Vitest file: `npx vitest run src/data/index.test.ts`. E2E uses Chrome and port 43179.
Stop an existing Vite dev server before E2E or set `E2E_BASE_URL` to its URL. `E2E_PREVIEW=1` uses preview after build; `E2E_BASE_URL` disables automatic server startup.
Audit a running dev server with Chrome: `node scripts/check-ui.mjs http://127.0.0.1:5173`, substituting its URL.

## Architecture
`src/main.tsx` mounts the app; `src/App.tsx` handles hash routes and focus.
`src/data/index.ts` provides demo data and search/recommendation functions; `src/state/store.tsx` manages settings, favorites and local records.
`src/screens/` contains screens and routing; `src/features/` contains navigation and survey; `src/voice/` contains speech and recording.
`src/components/ui.tsx`, `src/styles/` and `src/styleguide/` contain shared UI; `docs/` describes the demo and design.
Vitest files are adjacent to modules; browser tests are in `e2e/`. Local storage failures are handled in the UI.
Voice features require user action and browser support. There is no real navigation, GPS or server.
Autopilot run in .autopilot, full mode.
<!-- autopilot:end -->
