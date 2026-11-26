# Salvage

**Reconstruct what you cannot replace.** Salvage turns photographs and real measurements of a broken or unavailable part into a correctly scaled, checked 3D model that can be inspected and exported for printing or manufacturing.

> **Status: work in progress** for the #BuildHybridAI 2026, Code for Change and LaunchPad Hacks hackathons. This README is a placeholder and is completed in the final phase. See `docs/status.md` for the current state.

## How it works

Six steps: **Capture** photos, **Validate** them with AI, **Measure** the part, **Reconstruct** a 3D model, **Preview** it with its checks, then **Export**.

Validation runs on Firebase AI Logic with hybrid inference: on-device Gemini Nano first, with the cloud model as the fallback. Every AI call is recorded in a routing ledger. AI never provides dimensions: every dimension comes from the user. Geometry checks are deterministic code, not AI.

## Honest limits

- Photographs cannot reveal hidden geometry, exact dimensions, material or tolerances.
- A reconstructed mesh is not engineering geometry. A model that passes the checks is scaled, closed and consistent with your measurements. It is not load-tested and not guaranteed to fit.
- On-device inference works only in Chrome on desktop with specific setup. Otherwise validation runs in the cloud.

## Stack

React 19, Vite, TypeScript, Tailwind CSS v4, Three.js, Firebase AI Logic. Package manager: pnpm.

## Run locally

1. Copy `.env.example` to `.env` and fill in your own Firebase values. No secret belongs in the repository.
2. Install dependencies and start the dev server with pnpm (`pnpm install`, then `pnpm dev`).
3. Open the app in Chrome on desktop. Use the **Hybrid AI Diagnostics** button to check on-device and cloud inference.

## Documentation

- `docs/salvage-project-brief.md`: the build brief.
- `docs/phases.md`: the phased implementation plan.
- `docs/status.md`: living status and change log.
- `docs/archive/`: the earlier parametric-template plan, superseded.

## License

To be added (Apache 2.0 is planned).
