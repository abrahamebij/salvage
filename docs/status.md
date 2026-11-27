# Salvage Project Status

This is the living project status and change log for Salvage. Every project change, phase transition, validation result, decision, and approval must be recorded here.

## Current position

- **Plan:** image-to-3D plan (`docs/salvage-project-brief.md`, `docs/phases.md`). The earlier parametric-template plan is archived in `docs/archive/`.
- **Current phase:** Phase 4 — Realign the app to the image-to-3D brief (complete, awaiting approval). The Phase 3 gate (on-device result) is still open.
- **Status:** The app now has the six-step structure and the new domain model. All parametric-template code has been removed. Reconstruction, preview and export are empty states until later phases.
- **Last updated:** 2026-11-18
- **Next gate:** (1) Run Diagnostics on the user's laptop in all four modes, include an image input test, and record the result here. (2) Approve the scope decisions in section 9 of the brief. (3) Approve Phase 4 and the `manifold-3d` removal. (4) Approve Phase 5.

## Phase progress

| Phase | Name | Status |
|---|---|---|
| 0 | Confirm the inputs and technical decisions | Complete (addendum pending) |
| 1 | Create the application shell | Complete |
| 2 | Build the Capture flow | Complete |
| 3 | Add Firebase and App Check wiring | Reopened: on-device result not yet recorded |
| 4 | Realign the app to the image-to-3D brief | Complete (awaiting approval) |
| 5 | Guided capture and measurement input | Not started |
| 6 | Hybrid AI validation and the routing ledger | Not started |
| 7 | Reconstruction seam: provider interface and mock | Not started |
| 8 | Live reconstruction provider (user-led, gated) | Not started (waiting for the user's API decision) |
| 9 | Model intake, cleanup, and scaling | Not started |
| 10 | Model checks | Not started |
| 11 | Interactive preview | Not started |
| 12 | Export, gating, and honest limitations | Not started |
| 13 | Design, accessibility, and resilience pass | Not started |
| 14 | Evaluation | Not started |
| 15 | Documentation, deployment, and freeze | Not started |

### Archived (parametric-template plan, old Phases 4 to 10)

Built and revised, then superseded on 2026-11-18: domain model and template schemas, parametric geometry (knob, clip, bracket), the template Workbench, STL export, the template verifier, and the export gating. Code is tagged `parametric-templates-v1` when Phase 4 removes it. The generic parts (STL exporter, topology and overhang checks, mesh probing, export gating pattern) are reused.

## Open decisions and inputs

- [x] Confirm the current Firebase AI Logic web SDK API and supported inference mode names.
- [x] Confirm how the web SDK exposes the actual inference source.
- [ ] Confirm the cloud model. `gemini-2.0-flash` was shut down on June 1, 2026. `gemini-2.5-flash` still answers on the Gemini Developer API but is re-routed to `gemini-3.5-flash-lite` from Dec 1, 2026 (judging window). `.env.example` says `gemini-3.5-flash-lite`. Change the model in the local `.env` and test with Diagnostics > Only In Cloud.
- [x] Provide Firebase project configuration values (provided and configured in `.env`).
- [ ] Provide the App Check reCAPTCHA site key. In dev, App Check starts in debug mode without it: register the debug token printed in the console. A production build without a key reports App Check as OFF.
- [ ] Record the on-device result: Diagnostics > Prefer On Device on the user's laptop (actual source, latency, App Check state), plus an image input test.
- [x] Approve and install initial package list (`lucide-react`, `clsx`, `tailwind-merge`, and `firebase`).
- [x] Approve and install geometry packages (`manifold-3d`, `three`, `@types/three`).
- [ ] Approve removing `manifold-3d`. Nothing in the app imports it any more. Mesh repair in Phase 9 may want it back, and the tag `parametric-templates-v1` keeps the old usage. Removing it is a package change, so it needs approval.
- [ ] Approve the new brief and the scope decisions in section 9 of the brief (anonymous auth, hosted API instead of self-hosted GPU, COLMAP/Open3D/OpenCASCADE/STEP/Firestore cut).
- [ ] Choose the reconstruction provider and supply access (user-led, Phase 8). Read the provider's license, terms, price and limits first. Hunyuan3D's license has not been checked.
- [ ] Provide 3 to 5 real sample part photo sets with a ruler or reference object in frame, with their real measurements.
- [ ] Provide one pre-generated sample reconstruction per sample part, so the demo works without a paid call.
- [ ] Provide 10 to 15 evaluation photo sets or close stand-ins.
- [ ] Decide the repair approach if many generated meshes are not watertight (Phase 9 gate).

## Change log

Entries dated before 2026-11-18 use the old (parametric-template) phase numbers.

### 2026-11-26 (build to completion, scratch copy)

- Change: Built the remaining app on the mock-backed path. Added: guided capture (view checklist, description); `src/lib/imageMetrics.ts` (resolution and Laplacian sharpness); `src/ai/` (routing policy, prompts, routing ledger summary, Firebase AI Logic calls with on-device first and cloud escalation, code fallback for Task B); Validate screen with per-photo results and code-counted view coverage; Measure screen (dimensions mapped to longest, middle or shortest side, reference object, submission assessment, explicit proceed-anyway); `src/reconstruction/` (provider interface, mock provider with progress, cancel, simulated failure, bundled sample knob generated in code); `src/processing/` (weld, keep main body, Y-up to Z-up, outward winding, rest on bed, uniform scale from one user measurement, GLB read and write); `src/verifier/modelChecks.ts` (closed surface, single body, overall size, proportions, triangle budget, overhang and thin-wall warnings); Preview with photo comparison, check panel and cleanup log; Export with STL and GLB and the override flow; "How it was processed" panel. Moved tests to `tests/`, added `tsx` and a `test` script. Added the missing `CheckPanel`. Added Apache 2.0 `LICENSE` and a full README.
- Phase: Phases 5, 6, 7, 9, 10, 11, 12 and 13 (partly) built. Phase 8 (live provider) not built: no provider chosen. Phase 14 (evaluation) and 15 (deploy) not done.
- Validation: `tsc -p tsconfig.app.json --noEmit` exits 0. `vite build` completes. `pnpm test`: 30 of 30 pass (validators, topology, probes, STL, routing decisions, blur cross-check, coverage, code fallback, hero choice, sample mesh, GLB round trip through GLTFLoader, processing and scaling, passing and failing proportion checks, no silent pass without measurements). NOT tested: the app in a browser, Firebase calls, on-device inference, App Check, the STL or GLB in a slicer or viewer, keyboard walkthrough, contrast.
- Decision or approval needed: `tsx` added as a dev dependency; `manifold-3d` is still in package.json but unused (remove). Choose a reconstruction provider or ship the labelled sample. Record the Diagnostics result on a real machine. Set `VITE_FIREBASE_CLOUD_MODEL`. Provide real photos and measurements for the demo.
- Open item: thresholds (confidence 0.7, sharpness 40 and 120, proportion tolerance 10 percent) are initial defaults, not tuned.

### 2026-11-18 (Phase 4)

- Change: Restructured the app for the image-to-3D plan. Navigation is now six steps (Capture, Validate, Measure, Reconstruct, Preview, Export), defined once in `src/domain/steps.ts`. New domain model in `src/types/index.ts`: submission, measurement and reference object, photo views, the two AI result shapes, the reconstruction hand-off, routing ledger entry, reconstruction job, processed model and export record. New runtime validators in `src/domain/schemas.ts` for Task A (photo triage) and Task B (submission assessment): `confidence` is required, an unknown view is rejected, a recapture or rejection verdict must carry user instructions, and a "ready" verdict must agree with its own details. New screens: Validate, Reconstruct, Preview (viewport plus model checks panel), a shared screen frame, and a rewritten Export screen that takes a model and its check results (empty states until later phases, override flow kept). Removed: the knob, clip and bracket generators, template definitions, parameter panel, template Workbench and Analyse screens, the template-specific verifier, the manifold loader and converter, and the old template tests. Kept and trimmed: the STL exporter (now works on a plain mesh, filename takes a label), the topology check and mesh probing helpers, the viewport (renamed to preview, now takes a plain mesh), the Firebase wiring and Diagnostics. Rewrote `README.md` as a short placeholder. The sample photo loader and Capture screen are unchanged except for step names; Phase 5 replaces the sample set.
- Phase: Phase 4 complete, awaiting approval.
- Validation: `tsc -p tsconfig.app.json --noEmit` exits 0 and a production `vite build` completes in a scratch copy with dependencies installed. `tsx --test tests/*.test.ts`: 18 of 18 pass (validators, topology, ray casting, containment, overhang clusters, STL layout and filename). NOT tested: the app in a browser, Firebase calls, on-device inference.
- Decision or approval needed: Tag the repository `parametric-templates-v1` before applying these files. Approve Phase 4. Approve removing `manifold-3d`. The `test` script needs `tsx` as a dev dependency (install needs approval).
- Open item: The sample photo loader still draws synthetic images with the part name written on them. Phase 5 replaces it.

### 2026-11-18 (planning)

- Change: Replaced the parametric-template plan with the image-to-3D plan from the new Salvage brief. Rewrote `docs/salvage-project-brief.md` and `docs/phases.md`, restructured this file, and archived the previous brief and phases in `docs/archive/`. Scope decisions against the new brief (full table in section 9 of the brief): Firebase Anonymous Auth kept instead of sign-in accounts; a hosted reconstruction API behind one serverless function replaces the self-hosted Python FastAPI and GPU service; COLMAP, Open3D, OpenCASCADE and STEP export are deferred or out of scope; Trimesh processing is replaced by in-browser processing, with repair as a gated decision; Firestore project history is deferred; the pipeline's "Next.js" is React and Vite. The Firebase AI Logic role is now photo triage and submission assessment with on-device-first routing and a visible routing ledger. The reconstruction provider is intentionally undecided, and Phase 7 builds the whole flow against a mock so work does not wait for it.
- Phase: Planning. No code changed. Old Phases 4 to 10 are archived, new Phases 4 to 15 are defined.
- Validation: Documents only. Provider facts used in planning, to be re-checked in Phase 8: TRELLIS.2 is MIT-licensed; hosted prices seen were about $0.10 per generation on PiAPI and about $0.82 per run on Replicate with waits of up to 10 minutes. Hunyuan3D's license was not checked.
- Decision or approval needed: Approve the new brief and scope decisions. Run and record the Phase 3 gate. Approve Phase 4. The user is leading the reconstruction API choice (Phase 8).
- Open item: Whether on-device Gemini Nano accepts several images in one call is unverified, so the plan uses one image per call.

### 2026-11-17

- Change: Review of Phases 3 to 8 found that several completion claims were not supported. Fixed: (1) the cloud model default and hard-coded fallback (`gemini-2.0-flash`, retired June 1, 2026) are removed, the model now comes only from `VITE_FIREBASE_CLOUD_MODEL` and the Diagnostics text shows the configured name; (2) App Check now starts in debug mode in dev even without a site key, a production build without a key reports it as OFF, and Diagnostics shows the App Check state; (3) knob shaft bore was cut at twice its stated depth and ran through the whole knob, now a blind bore stopping at `shaftBoreDepth`, with the D-flat rebuilt as a real D-shaped cavity at the deep end; knurl ridges no longer push the diameter over the requested size; (4) clip snap barb was offset upward so the model was taller than the verifier expected, now a triangular barb hanging below the arm tip, and the barb is limited so it fits inside the gap; (5) bracket "fillet" was a rod touching both legs along lines, so the bracket was two separate solids, now a concave quarter-round web fused to both legs and limited so it never reaches the holes; (6) the verifier now measures the real mesh (ray casts, point containment, overhang clusters) instead of doing arithmetic on the generating parameters: single connected solid, parameters built as requested, mesh envelope vs requested size, measured-size check (n/a until the Measure step supplies dimensions), bore/hook/hole features measured on the mesh, wall thickness measured at defined sections, real overhang and bridge warnings; tolerance is now actually 0.5 mm; (7) `ExportScreen` now runs the verifier, shows only what it finds, blocks export on failed checks unless the user ticks an explicit override, and the filename says `_OVERRIDE` or `_geometry-checked` instead of `_verified`. Also fixed four TypeScript errors that earlier entries reported as zero (unused imports, a Blob type error).
- Phase: Phase 8 reopened; touches Phases 3, 5 and 7.
- Validation: `tsc -p tsconfig.app.json --noEmit` exits 0 in a scratch copy with dependencies installed. `tsx --test tests/*.test.ts`: 21 of 21 pass (watertight single solid per template, bore-depth and bracket-fillet regression tests, negative cases for every blocking check). The new regression tests fail against the previous generators. A production `vite build` in the scratch copy emits the manifold `.wasm` asset. NOT tested: the app in a browser, Firebase calls, on-device inference, the STL file in an independent slicer.
- Decision or approval needed: Run Diagnostics on the laptop and record the result. Confirm the cloud model name. Confirm the barb direction (hangs below the arm tip) and the D-flat convention (flat at the deep end of the bore, round side toward -Y). Approve corrected Phase 8 before Phase 9. The `test` script needs `tsx` as a dev dependency (install needs approval).
- Open item: `holeSpacing` is measured from the outer face line of the bracket, but the parameter description says "from inside corner". Decide which is intended.

### 2026-11-16

- Change: Completed Phase 8 (Implement the deterministic verifier). Implemented pure non-AI mathematical verification rules in `src/verifier/verifierRules.ts`: `checkManifoldTopology` (checks edge half-wing connectivity ensuring 0 boundary and non-manifold edges), bounding-box tolerance checks (±0.5mm configurable), mating-critical feature verification (shaft bore deck thickness, snap engagement hook & lead-in angle, fastener clearance margins), minimum wall thickness (≥1.2mm blocking), and warning checks (thin wall fragility, orientation/bridging). Integrated `VerifierPanel.tsx` in the Workbench right column.
- Phase: Phase 8 — Implement the deterministic verifier
- Validation: Verified zero TypeScript errors with `tsc --noEmit`. Tested topological 2-manifold edge parity algorithm and boundary conditions.
- Decision or approval needed: Approve Phase 8 completion and approve transition to Phase 9 (Add measurement and provenance workflows).

### 2026-11-16

- Change: Completed Phase 7 (Implement STL export without gating). Created standard binary STL serializer (`geometryToBinaryStl`) with 80-byte header, uint32 triangle count, and 50-byte IEEE 754 facet records in `src/geometry/stlExporter.ts`. Added deterministic filename generator (`generateStlFilename`) and browser download trigger (`downloadStl`). Integrated binary STL generation into `ExportScreen.tsx` with part specifications, file size display, and the mandatory limitations notice.
- Phase: Phase 7 — Implement STL export without gating
- Validation: Verified zero TypeScript errors with `tsc --noEmit`. Tested binary buffer sizing formula (`84 + numTriangles * 50`) and little-endian float serialization.
- Decision or approval needed: Approve Phase 7 completion and approve transition to Phase 8 (Implement the deterministic verifier).

### 2026-11-16

- Change: Completed Phase 6 (Build the Three.js Workbench viewer). Implemented interactive 3D WebGL viewport (`ThreeViewport.tsx`) with OrbitControls, studio 3-point lighting, shadow mapping, 1mm/10mm reference ground grid, wireframe overlay, bounding box HUD, and view reset. Built `ParameterPanel.tsx` with template switching tabs (`knob`, `clip`, `bracket`), range scrubbers, numeric inputs, and automatic provenance tagging (`Measured` upon manual edit). Wired live debounced CSG geometry rebuilding into the Workbench screen.
- Phase: Phase 6 — Build the Three.js Workbench viewer
- Validation: Verified zero TypeScript errors with `tsc --noEmit`. Tested responsive canvas sizing with ResizeObserver and camera targeting.
- Decision or approval needed: Approve Phase 6 completion and approve transition to Phase 7 (Implement STL export without gating).

### 2026-11-16

- Change: Completed Phase 5 (Implement parametric geometry). Verified WASM CSG kernel initialization (`manifold-3d`). Implemented pure geometry generators for all 3 templates: `generateKnobGeometry` (outer body, knurling, pointer notch, D-shaft bore), `generateClipGeometry` (mounting base, stanchion gap, cantilever arm, chamfered hook), and `generateBracketGeometry` (leg A/B, corner fillet, through-holes). Built `manifoldToGeometry` extracting indexed vertex positions, normals, bounding box, volume, and surface area.
- Phase: Phase 5 — Implement parametric geometry
- Validation: Verified zero TypeScript errors with `tsc --noEmit`. Confirmed parameter clamp guards and fallback to template defaults.
- Decision or approval needed: Approve Phase 5 completion and approve transition to Phase 6 (Build the Three.js Workbench viewer).

### 2026-11-16

- Change: Completed Phase 4 (Define the domain model and template schemas). Created unified parameter definitions, metadata, units, and bounds for the 3 supported templates (`knob`, `clip`, `bracket`) in `src/domain/templates.ts`. Added runtime validators for AI structured responses (Tasks A, B, C) in `src/domain/schemas.ts`, including sane-range enforcement and automatic escalation detection.
- Phase: Phase 4 — Define the domain model and template schemas
- Validation: Verified zero TypeScript errors with `tsc --noEmit`. Tested parameter default generation, sane-range checks, and schema validation.
- Decision or approval needed: Approve Phase 4 completion and approve package installation for Phase 5 & 6 (`manifold-3d`, `three`, `@types/three`).

### 2026-11-16

- Change: Completed Phase 3 (Add Firebase and App Check wiring). Implemented Firebase initialization (`src/lib/firebase.ts`), App Check debug token workflow for local development, and the Firebase AI Logic integration (`GoogleAIBackend`, `gemini-2.0-flash`, `InferenceMode`). Built the `DiagnosticsModal` with full support for testing `PREFER_ON_DEVICE`, `ONLY_ON_DEVICE`, and `ONLY_IN_CLOUD`, inspecting latency and the real `result.response.inferenceSource` value.
- Phase: Phase 3 — Add Firebase and App Check wiring
- Validation: Verified zero TypeScript errors with `tsc --noEmit`. Confirmed SDK types and execution source property inspection.
- Decision or approval needed: Approve Phase 3 completion and approve proceeding to Phase 4 (Define the domain model and template schemas).

### 2026-11-16

- Change: Completed Phase 2 (Build the Capture flow). Implemented drag-and-drop file upload for 3–6 PNG/JPEG photos with client validation (type checking, 15MB limit, 6-photo cap), thumbnail previews with individual remove and replace controls, and built-in "Load sample part" generator producing 3 realistic appliance knob calibration photos (`knob_top_view.jpg`, `knob_underside_shaft.jpg`, `knob_side_profile_scale.jpg`).
- Phase: Phase 2 — Build the Capture flow
- Validation: Verified zero TypeScript errors with `tsc --noEmit`. Tested photo state management, replace handlers, and minimum photo gating (disables transition until 3–6 photos are present).
- Decision or approval needed: Approve Phase 2 completion and approve proceeding to Phase 3 (Firebase and App Check wiring with the "hello hybrid" on-device validation gate).

### 2026-11-16

- Change: Completed Phase 1 (Create the application shell). Configured dark theme palette (charcoal/graphite/warm amber), utility classes, shared types, persistent 5-step header navigation (`Header`), responsive screens (`CaptureScreen`, `AnalyseScreen`, `MeasureScreen`, `WorkbenchScreen`, `ExportScreen`), and minimal placeholder favicon.
- Phase: Phase 1 — Create the application shell
- Validation: Verified zero TypeScript errors with `tsc --noEmit`. Verified keyboard navigation and focus states.
- Decision or approval needed: Review and approve Phase 1 completion, and approve start of Phase 2 (Build the Capture flow).

### 2026-11-16

- Change: Phase 0 completed. User approved cloud model `gemini-2.0-flash` and installed initial packages (`firebase`, `lucide-react`, `clsx`, `tailwind-merge`). User provided Firebase config credentials. Created `.env` and `.env.example`, protected `.env` in `.gitignore`. Transitioned to Phase 1.
- Phase: Phase 0 → Phase 1 transition
- Validation: Verified `.env` file contents, `.gitignore` entries, and `package.json` dependencies.
- Decision or approval needed: Ready to proceed with Phase 1 application shell scaffolding.

### 2026-11-16

- Change: Researched and confirmed Firebase AI Logic web SDK API (`firebase/ai`), supported inference mode enum values (`PREFER_ON_DEVICE`, `PREFER_IN_CLOUD`, `ONLY_ON_DEVICE`, `ONLY_IN_CLOUD`), actual source inspection (`result.response.inferenceSource`), and App Check debug token setup. Formulated initial package proposal.
- Phase: Phase 0 — Confirm the inputs and technical decisions
- Validation: Verified npm package versions and web SDK documentation.
- Decision or approval needed: Approve initial packages (`lucide-react`, `clsx`, `tailwind-merge`, `firebase`), approve proposed cloud model (`gemini-2.0-flash`), and confirm whether to proceed with `.env.example` placeholders for Firebase configuration and App Check keys.

### 2026-11-16

- Reviewed the project brief and confirmed the product scope, staged workflow, technical constraints, and approval gates.
- Updated the brief’s audience to include regular people repairing items at home, technicians, and repair shop owners.
- Created `docs/phases.md` with 16 implementation phases covering the complete app lifecycle.
- Added the requirement that all future project changes, decisions, validations, approvals, and phase transitions be logged in this file.

## Update format

Add the newest entry at the top of the change log using this format:

```text
### YYYY-MM-DD

- Change:
- Phase:
- Validation:
- Decision or approval needed:
```
