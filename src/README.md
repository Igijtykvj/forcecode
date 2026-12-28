# src

## Overview
Source modules for Forcecode, split between pure platform-independent domain logic (`core`) and the privileged Zen Browser / Firefox Sine chrome integration layer (`chrome`). Bundled into `forcecode.uc.mjs` by `../scripts/README.md`.

## Subdirectories & Boundaries
- `core`: [./core/README.md](./core/README.md) - Pure domain modules for URL matching, Codeforces API access, Daily Problem state, Heat Meter v2 scoring, problem statement HTML parsing, TeX-to-MathML conversion, and VS Code / CPH integration.
- `chrome`: [./chrome/README.md](./chrome/README.md) - Privileged Zen Browser / Firefox Sine chrome runtime managing state persistence, frame script injection, embedded Codeforces `<browser>`, HUD/overlays, and debug tools.
