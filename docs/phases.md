# Salvage Development Phases (image-to-3D plan)

This document breaks the Salvage build brief (`docs/salvage-project-brief.md`) into small, approval-gated implementation phases. Each phase produces a usable increment, ends with validation, and waits for approval before the next phase begins.

The earlier plan (parametric knob, clip and bracket templates) is archived in `docs/archive/phases-parametric-templates.md`. Phases 0 to 3 are shared by both plans and are complete or reopened as noted in `docs/status.md`.

## Working rules

- Do not install packages without approval. Before each install gate, list the package, version or range, and reason.
- Do not run `pnpm lint` or `pnpm build` without explicit approval.
- Do not invent Firebase configuration, App Check keys, cloud model names, reconstruction provider names, API keys, prices, limits, sample assets, or other environment-specific values.
- **The reconstruction provider is not chosen.** Do not select one, register, or call a paid API without approval (Phase 8).
- State lives in memory in the browser. Allowed from Phase 8 only, with approval: Firebase Anonymous Auth, Firebase Storage, and one serverless function that holds the provider key. Not allowed unless separately approved: Firestore, sign-in accounts, a self-hosted GPU or Python service.
- No secret may reach the browser bundle or the repository.
- AI never supplies dimensions. Keep AI observations visibly separate from user measurements.
- A generated mesh is not engineering geometry. Never describe an output as verified accurate or fit-checked.
- End every phase with a short report: completed work, validation results, known limitations, and the next approval request.
- Log every project change, phase transition, validation result, decision, and approval in `docs/status.md`.

## What is reused and what is retired

**Reused (adapt, do not rewrite):** application shell and navigation, Capture screen and photo state, Firebase and App Check wiring and the Diagnostics modal, the Three.js viewport, the binary STL exporter, the Export screen's gating and override pattern, `checkManifoldTopology`, `findOverhangClusters` and the mesh probing helpers, the test setup.

**Retired in Phase 4:** the knob, clip and bracket generators, template definitions and schemas, the parameter panel, template-specific verifier probes and their tests. Tag the repository `parametric-templates-v1` before removing anything.

## Priority if time runs short

Cut in this order, last first: (1) evaluation depth, (2) GLB export, (3) side-by-side photo comparison, (4) proportion check. Never cut: hybrid validation with the routing ledger (Phase 6), the mock-backed end-to-end flow (Phase 7), honest limitations.

## Phase 0 — Confirm the inputs and technical decisions (complete; addendum pending)

**Goal:** Resolve requirements that would otherwise block implementation.

### Addendum for the image-to-3D plan

- Record the scope decisions in section 9 of the brief as confirmed or reversed.
- Record how the web SDK reports the actual inference source (Diagnostics already shows it; record the real result from the laptop).
- Confirm that on-device inference accepts image input on the user's laptop (one image per call).
- Record the missing user inputs listed in section 12 of the brief.

### Gate

Stop if Firebase values, the approved cloud model, or source-detection behavior are unknown.

## Phase 1 — Create the application shell (complete)

React 19, Vite, TypeScript, Tailwind v4, dark shell, persistent navigation. The step list changes in Phase 4.

## Phase 2 — Build the Capture flow (complete)

Upload of PNG or JPEG photos, local previews, removal, in-memory photo state, sample part placeholder. Guidance and measurement input are added in Phase 5.

## Phase 3 — Add Firebase and App Check wiring (reopened)

**Goal:** Prove the Firebase integration works before building the AI workflow.

### Remaining validation (the Stage 0 gate)

- Run Diagnostics on the user's laptop in all four modes and record the actual source, latency and App Check state in `docs/status.md`.
- Confirm that the configured cloud model answers with `ONLY_IN_CLOUD`.
- Confirm that an image input works on-device with a test photo.

### Stage 0 gate

If on-device inference cannot run on the user's machine, stop and report before building the remaining workflow.

## Phase 4 — Realign the app to the image-to-3D brief

**Goal:** Remove the template pipeline from the active app and set up the new structure, without adding new features.

### Tasks

- Tag the repository `parametric-templates-v1`.
- Replace the five-step navigation with six steps: Capture, Validate, Measure, Reconstruct, Preview, Export.
- Remove the template generators, template schemas, parameter panel and template-specific verifier probes and tests. Keep the generic mesh helpers.
- Define the new domain types:
  - Submission (photos, description, reference object, measurements).
  - Photo triage result and submission assessment.
  - Measurement entry (value, unit, what was measured, how).
  - Reconstruction job (state, progress, error) and result asset.
  - Processed model and processing log.
  - Check result (pass, fail, not applicable, warning).
  - Routing ledger record.
  - Export record (including override).
- Add runtime validation for every structured AI response shape.
- Decide with the user whether `manifold-3d` stays (propose removal if it is no longer used).
- Update the README placeholder and `.env.example` for the new variables, placeholders only.

### Deliverables

- The app builds and runs with the six steps and placeholder screens.
- No template code is reachable.

### Validation

- Type-check passes.
- Keyboard focus reaches every navigation control.

## Phase 5 — Guided capture and measurement input

**Goal:** Collect a good submission and real measurements. No AI yet.

### Tasks

- Capture guidance: a checklist of needed views (overall, opposite side, underside or back, close-up of damage, mating or mounting area) and an instruction to include a ruler or reference object.
- Optional description of the component and where it is used.
- Compute a simple sharpness metric and resolution for each photo in the browser, for use as a cross-check in Phase 6.
- Measure step: enter dimensions with unit, a label for what was measured, and how (caliper, ruler, tape). Enter the reference object and its real size.
- Add the sample part set. Until real sample photos are supplied, use a clearly marked placeholder that does not write the part's name on the image.
- Keep everything in memory.

### Deliverables

- A complete Capture and Measure experience with typed state.

### Gate

Do not start Phase 6 sample runs until real sample photos are supplied or placeholder behavior is approved.

## Phase 6 — Hybrid AI validation and the routing ledger

**Goal:** Connect Capture and Measure to hybrid inference. This is the core of the BuildHybridAI entry.

### Tasks

- Task A: photo triage, one call per photo.
- Task B: submission assessment as a text-only call over the Task A results, the description and the measurements.
- Apply the routing policy from the brief: `PREFER_ON_DEVICE`, accept only valid, sufficiently confident results that agree with the deterministic cross-checks, escalate the same call with `ONLY_IN_CLOUD`, and show "not enough information" instead of guessing.
- Choose the hero image(s) for reconstruction in code from the Task A results.
- Show the Validate screen: per-photo feedback, ready, needs-recapture (with specific instructions), or rejected, and what to measure next.
- Record every call in the routing ledger and show the running summary and the "How it was processed" screen.
- Handle model download, App Check, unsupported browser, and cloud errors explicitly.

### Validation

- Accepted on-device result.
- Schema-failure escalation.
- Low-confidence escalation.
- Cross-check disagreement escalation (for example a blurry photo reported as sharp).
- Cloud failure and not-enough-information states.
- Every state shows a clear next action.

## Phase 7 — Reconstruction seam: provider interface and mock

**Goal:** Build and demo the whole flow without a real provider.

### Tasks

- Define the `ReconstructionProvider` interface: submit, poll, fetch result.
- Implement a mock provider that returns a bundled sample model after a realistic delay, with progress, failure and retry states.
- Build the Reconstruct screen with progress, cancel, error and retry.
- Pass the Task B hand-off object and the hero image(s) through the interface. Do not add any network call to a real provider.

### Deliverables

- Capture to Reconstruct works end to end on the mock.

## Phase 8 — Live reconstruction provider (user-led, gated)

**Goal:** Replace the mock with the provider the user chooses. The user is leading the API work.

### Gate (all required before any task starts)

- The user has chosen a provider and supplied access.
- The provider's license, terms, price, wait time and limits are written in `docs/status.md`.
- The user approves the serverless function approach and the per-user and per-day limits.

### Tasks

- Add Firebase Anonymous Auth and Firebase Storage (rules scoped to the user) for photo upload, if the provider needs image URLs.
- Add one serverless function that holds the key, creates the job, and returns status. Enforce limits and App Check.
- Implement the provider behind the Phase 7 interface.
- Keep the mock provider as the fallback for the sample set so the demo never depends on a paid call.

### Validation

- A real reconstruction completes from the sample set.
- Failure, timeout, and limit-reached states are understandable.
- No key appears in the client bundle, network log, or repository.

## Phase 9 — Model intake, cleanup, and scaling

**Goal:** Turn a provider mesh into a correctly scaled, upright model in the browser.

### Tasks

- Load the GLB and extract the mesh. Merge duplicate vertices.
- Remove small floating pieces, keeping the main body, and log what was removed.
- Orient the model upright and resting on the print bed, in millimetres.
- Scale uniformly from one user-chosen measured dimension, then compare the other measured dimensions and report disagreement plainly.
- Produce a processing log shown to the user.

### Gate

If many meshes are not watertight, propose a repair approach (in-browser or a server-side step) and wait for approval.

## Phase 10 — Model checks

**Goal:** Decide what the app may say about a model, using code and no AI.

### Tasks

- Adapt the generic verifier: closed manifold mesh, single connected body, overall size against measured dimensions (not applicable until measurements exist), proportions against measured dimensions, triangle budget.
- Warnings: thin features and simple overhang or bridge risk in the exported orientation.
- Show pass, fail, not applicable and warning states with plain explanations.
- Add focused tests for each check and the important boundary conditions.

### Deliverables

- Check results beside the preview.
- No check claims that a bore, hole, hook or fit is correct.

## Phase 11 — Interactive preview

**Goal:** Let the user judge whether the model resembles the original.

### Tasks

- Adapt the Three.js viewport: rotate, zoom, pan, reset, grid or scale context.
- Show overall dimensions on the model.
- Show the original photos beside the model for comparison.
- Show the processing log and check results.
- Handle loading and failed-model states.

## Phase 12 — Export, gating, and honest limitations

**Goal:** Complete the safe export experience.

### Tasks

- Binary STL export from the processed model (reuse the existing exporter).
- GLB export from the processed model, using the Three.js exporter included with the approved Three.js package if no new package is needed.
- Disable export while blocking checks fail. Provide the explicit override confirmation. Record whether an override was used in the export record and the filename.
- Always show: "Geometry checks passed. This is not a load-tested or mechanically verified part." with the actual check result.
- Show the limitations notice wherever export occurs.

## Phase 13 — Design, accessibility, and resilience pass

**Goal:** Bring the whole workflow into the visual and usability constraints.

### Tasks

- Apply the dark charcoal, graphite, off-white, and warm amber system.
- Use a grotesque sans for UI text and monospace for measurements.
- Remove unnecessary rounded cards, gradients, blobs and decorative imagery.
- Review all empty, loading, error, disabled and not-enough-information states, including the long reconstruction wait.
- Add keyboard navigation and visible focus states.
- Check semantic labels, form errors, dialog behavior and color contrast.
- Check that the app is understandable to home users while keeping professional detail.

### Validation

- Manual keyboard walkthrough of every step.
- Manual review in supported Chrome desktop versions.

## Phase 14 — Evaluation

**Goal:** Measure the routing and the reconstruction honestly.

### Tasks

- Run Tasks A and B on 10 to 15 supplied photo sets.
- Record per call: accepted on-device, escalated to cloud, failed, and the escalation reason.
- Record representative failures, including photos that should be rejected.
- Record how the sample reconstructions compare with the measured dimensions.
- Tune thresholds only from the evidence and document each change.
- Label the results as a smoke test, not a benchmark.

## Phase 15 — Documentation, deployment, and freeze

**Goal:** Prepare the project for judging and stop scope drift.

### Tasks

- Add an Apache 2.0 license unless another license is approved.
- Complete the README as listed in section 11 of the brief, including the model and provider licenses.
- Configure deployment on Vercel and register the hosted domain with App Check.
- Verify no secrets are in the repository or the bundle.
- Run the approved final validation commands.
- Prepare the submission checklist for the three hackathons.
- Freeze feature scope by Nov 28. Nov 29 to 30 is fixes and submission only.

### Final acceptance checklist

- Capture accepts valid photos and the sample set.
- Validate gives specific recapture instructions, or an honest not-enough-information state.
- Measure records user dimensions and never accepts an AI dimension.
- The routing ledger shows every AI call, its source and any escalation reason.
- Reconstruction works on the mock and, once approved, on the live provider.
- The model is scaled from the user's measurement and the checks say only what they measured.
- Export produces binary STL (and GLB) and respects gating or explicit override.
- The limitations notice is visible wherever export occurs.
- No secret is in the repository or the client bundle.
- The README and hosted demo accurately describe current behavior.

## Schedule (today is Nov 18)

| Phase | Target |
|---|---|
| 3 gate, 4 | Nov 18 to 19 |
| 5 | Nov 19 to 20 |
| 6 | Nov 20 to 22 |
| 7 | Nov 22 to 23 |
| 8 (user-led, in parallel) | by Nov 24 |
| 9 to 10 | Nov 24 to 26 |
| 11 to 12 | Nov 26 to 27 |
| 13 to 14 | Nov 27 to 28 |
| 15, freeze | Nov 28 |
