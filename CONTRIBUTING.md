# Contributing to Loop Alpha v2

Thanks for helping make Loop Alpha better. This is a document-driven sustainability intelligence prototype — every change should keep the platform honest: every figure traceable to evidence, every assumption flagged, every action assignable and auditable.

## Getting started

```bash
# 1. Clone
git clone https://github.com/gerald-mazise/Loop_Alpha.git
cd Loop_Alpha

# 2. Install
npm install

# 3. Run (Windows)
"Launch Loop Alpha.bat"       # or: npm run dev  → http://localhost:3456

# 4. Typecheck and build
npm run typecheck             # tsc --noEmit — must be 0 errors
npm run build                 # production build must complete
```

## Code style

- Follow the existing **glassmorphism** design and brand palette (`#064E50` deep teal, `#12C7C4` turquoise, `#A8E600` lime, `#F07867` coral).
- All client pages use `"use client"` and the shared primitives in `components/ui/primitives.tsx`.
- Zustand selectors must return stable values — compute derived arrays in `useMemo`, never inside a selector (see `app/app/portfolio/page.tsx`).
- Every GHG number flows through `lib/calc/ghg.ts → computeInventory` — never duplicate the engine logic.

## Honesty rules (non-negotiable)

1. No OCR claims — images/scans route to manual keying.
2. Illustrative factors flagged inline everywhere they're used.
3. Synthetic/demo data badged "Demo data — synthetic" on every surface.
4. Regulatory text is orientation only — never legal advice.
5. Conservative fallbacks logged, never silent.

## Submitting changes

1. Fork the repo, create a feature branch from `main`.
2. Run `npm run typecheck` and `npm run build` — both must be clean (CI runs the same checks).
3. Test in the browser at `http://localhost:3456` before submitting — synthetic data only.
4. Open a pull request describing what changed and why.

## Acceptance criteria for new features

Any new workspace must show:
- Which of the five connected layers it belongs to
- What evidence backs its figures
- How a user assigns ownership / tracks an outcome

---

## Repo

https://github.com/gerald-mazise/Loop_Alpha
