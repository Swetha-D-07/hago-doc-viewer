# Contributing to hago-doc-viewer

Thank you for your interest in contributing!

## Local Setup

1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```
2. Build all workspace packages:
   ```bash
   npm run build
   ```
3. Run the Playwright end-to-end test suite:
   ```bash
   npx playwright install chromium
   npm run test:e2e
   ```

## Project Structure

- `packages/core` — Core viewer, toolbar, security helpers, and format renderers.
- `packages/web-component` — `<hago-doc-viewer>` Custom Element & standalone bundle.
- `packages/react` — React wrapper (`@hago-doc-viewer/react`).
- `packages/vue` — Vue 3 wrapper (`@hago-doc-viewer/vue`).
- `packages/angular` — Angular standalone component (`@hago-doc-viewer/angular`).
- `e2e/` — Playwright end-to-end test suite and fixture generator.

## Pull Request Guidelines

- Run `npm run build` and `npm run test:e2e` before opening a PR.
- Keep changes focused and add E2E tests for new features or bug fixes.
- Ensure untrusted document content (DOCX, SVG, text, PDF, ZIP) cannot execute scripts or bypass sanitization.
