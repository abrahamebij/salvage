# Salvage: Build Brief (image-to-3D)

**One line:** Reconstruct what you cannot replace. Photos and measurements in, a correctly scaled, checked 3D model out. A small on-device model validates the submission offline, the cloud model only steps in when it is not sure, and deterministic geometry checks decide what is shown as passing.

> This brief replaces the earlier parametric-template brief (knob, clip, bracket). The old brief and phases are kept in `docs/archive/` and the old code is tagged before it is removed (see Phase 4 in `docs/phases.md`).

**Platform:** Web only, Chrome desktop (on-device inference is Chrome desktop only).
**Stack:** React 19 + Vite + TypeScript, Tailwind v4, Three.js. Not Next.js. pnpm. Deploy on Vercel.
**Targets (same build, three Devpost submissions):**

| Hackathon | Deadline | Angle |
|---|---|---|
| #BuildHybridAI 2026 (Firebase AI Logic, $30K) | Nov 30 2026, 11:00pm GMT+1 | Hybrid inference validates every submission, on-device first |
| Code for Change | Dec 2 2026, 2:00am GMT+1 | Repair over replace, less waste, affordable fixes for households and repair shops |
| LaunchPad Hacks | Dec 4 2026, 11:00pm GMT+1 | Real problem, working prototype, honest limits |

**Feature freeze: Nov 28.** The BuildHybridAI deadline is the binding one. Nov 29 to 30 is fixes and submission only.

---

## 0. Standing rules (apply to every phase)

- No `pnpm lint` or `pnpm build` without explicit sign-off.
- No package installs without asking. Each phase lists the packages it wants, why, and waits for approval.
- No invented values. Firebase config, App Check site key, cloud model names, reconstruction provider names, API keys, prices and limits come from the user or from official docs checked at build time. If unknown, stop and ask. Use clearly marked placeholders in `.env.example`.
- **The reconstruction provider is not chosen yet.** Do not pick one, create accounts, or call any paid API until the user approves a provider (Phase 8).
- No secret ever ships to the browser. Provider keys live only in a serverless function.
- AI never supplies dimensions. Every dimension comes from the user. AI output is labelled as an AI observation.
- A generated mesh is not engineering geometry. Never label an output "verified accurate".
- Every phase ends with a short report and waits for approval before the next phase starts.

## 1. Product

**Users:** technicians and repair shops, small manufacturers and 3D-printing businesses, and individuals repairing household items.

**Scope:** small, non-electrical mechanical and plastic components.

**Promise (and its limit):** Salvage guides a person from "I have a broken part" to "I have a correctly scaled, inspected 3D model I can print or hand to a workshop". It does not promise a fit-critical replacement. Hidden geometry, tolerances and material properties cannot be recovered from photographs.

## 2. User flow

Six steps in the top navigation:

1. **Capture:** upload 3 to 6 photos (PNG or JPEG) with guidance on which angles are needed, a reference object or ruler in frame, and an optional description. "Load sample part" loads bundled real sample photos.
2. **Validate:** AI checks each photo and the whole submission. Output is one of: ready, needs recapture (with specific instructions), or rejected (with the reason).
3. **Measure:** the user enters real dimensions (units, which dimension, how it was measured) and the reference object size. AI judges whether the measurements are sufficient and says what else is needed.
4. **Reconstruct:** the submission goes to the reconstruction provider as an asynchronous job, with visible progress, failure and retry states.
5. **Preview:** inspect the model (rotate, zoom, pan), see its dimensions, compare it with the original photos, read the check results.
6. **Export:** STL for printing, GLB for sharing. The limitations notice is always visible.

A "How it was processed" screen lists every AI call and what happened to it.

## 3. Hybrid AI architecture (the heart of the BuildHybridAI entry)

**SDK:** Firebase AI Logic web SDK (`firebase/ai`). Cloud backend: Gemini Developer API.

**Inference modes:** `PREFER_ON_DEVICE`, `PREFER_IN_CLOUD`, `ONLY_ON_DEVICE`, `ONLY_IN_CLOUD`. Check current names in the docs before using them.

**Known constraints of on-device inference on web (Firebase docs):**
- Chrome on desktop only, Chrome 139 or newer.
- Multimodal input needs `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` enabled, then a restart.
- On-device image inputs: PNG and JPEG only. Convert anything else in the browser first.
- Single-turn text generation only. No chat sessions. Structured output is supported.
- The model may need to download on first use.
- App Check is required. Debug tokens are accepted for the hackathon submission.
- Whether one on-device call may take several images is unverified. **Design one image per call.**
- An optional Prompt API origin trial token lets end users try on-device without the flag. The cloud fallback means judges without it still get a working app.

**Cloud model:** never hard-coded. It comes only from `VITE_FIREBASE_CLOUD_MODEL`. Choose from the Firebase "supported models" page. Notes as of Nov 18 2026: `gemini-2.0-flash` is retired; `gemini-2.5-flash` still answers but is re-routed to `gemini-3.5-flash-lite` from Dec 1 2026.

**Two structured, single-turn tasks:**

| Task | Input | Output |
|---|---|---|
| A. Photo triage (one call per photo) | one photo | is a physical component visible, is it obstructed, blur, framing, which angle it covers, whether a scale reference is visible, visible damage or missing sections, confidence |
| B. Submission assessment (text only, over the Task A results, the description and the measurements) | structured results, no images | ready / needs recapture / rejected, which required views are missing, whether the measurements are sufficient and what else to measure, damage notes, the hand-off object for reconstruction, specific user instructions |

**Deterministic cross-checks (code, not AI):** image resolution and a simple sharpness metric are computed in the browser. If the model says a photo is sharp but the metric disagrees, the on-device answer is rejected and escalated. Required-angle coverage is also counted in code. The hero image(s) sent to reconstruction are chosen by code from Task A scores.

**Routing policy (initial defaults, tune against the evaluation):**
1. Call with `PREFER_ON_DEVICE`.
2. Accept the on-device result only if the JSON passes schema validation, self-reported confidence is at least 0.7, and the deterministic cross-checks agree.
3. Otherwise escalate: repeat the same call with `ONLY_IN_CLOUD` and record the reason.
4. If the cloud call also fails or stays below threshold, do not guess. Show the "not enough information" state with the next action.

**Routing ledger (visible in the UI, not only in logs):** for each call store task, mode requested, source that actually ran it, latency, accepted or escalated, escalation reason. Show a running summary and the "How it was processed" screen. The source the SDK reports for each call is what the ledger shows; Diagnostics already surfaces it, and the real result must be recorded in the Phase 3 gate.

## 4. Reconstruction (provider-agnostic)

- The browser talks to a `ReconstructionProvider` interface: submit job, poll status, fetch result. A **mock provider** (bundled sample model) lets the whole app be built and demoed before any real provider exists.
- The real provider is chosen later by the user. Candidates seen so far: hosted TRELLIS.2 (the model is MIT-licensed; hosted prices seen: about $0.10 per generation on PiAPI, about $0.82 per run on Replicate, with waits of up to 10 minutes). Hunyuan3D's license has not been checked and must be read before it is considered.
- Provider calls go through one serverless function that holds the key, creates the job, and returns status. Per-user and per-day limits apply. Cost is paid by the project, so a pre-generated sample set must always work without any paid call.
- Input to the provider is the chosen hero image(s) and nothing else. The provider's output is a mesh (GLB expected).

## 5. Model processing and scaling (in the browser)

- Load the GLB, extract the mesh, merge duplicate vertices.
- Remove small floating pieces, keeping the main body, and log what was removed.
- Orient the model upright, resting on the print bed, in millimetres.
- **Scale from the user's measurements:** choose one measured dimension as the scale reference, scale the model uniformly, then compare the other measured dimensions. If proportions disagree beyond a tolerance, say so plainly: the generated shape does not match what the user measured.
- Mesh repair is a decision gate. If a mesh is not watertight and cannot be repaired in the browser, report it. Any server-side repair (for example a Python Trimesh function) needs user approval.

## 6. Checks (deterministic code, no AI)

Blocking, shown with pass, fail or not applicable:
- Closed, manifold mesh.
- A single connected body (after removing floating pieces).
- Overall size matches the measured dimensions within tolerance. Not applicable until measurements exist, never a silent pass.
- Proportions match the measured dimensions within tolerance.
- Triangle count and size are within printing and rendering limits.

Warnings:
- Thin features near the printable limit.
- Simple overhang and bridge risk in the exported orientation.

What the checks do **not** claim: that bores, holes, hooks or fits are correct. A passing result means "scaled, closed and consistent with your measurements", not "will fit".

## 7. Preview and export

- Preview: rotate, zoom, pan, reset, dimension readout on the model, side-by-side with the original photos, check results beside it.
- Export STL (binary, millimetres) and GLB. STEP is out of scope.
- Export is blocked while blocking checks fail unless the user ticks an explicit override. The file name states the override. The notice "Geometry checks passed. This is not a load-tested or mechanically verified part." is always shown with the result of the checks.

## 8. Architecture

```
Browser (React, Vite, Three.js)
  Capture -> Validate (Firebase AI Logic: on-device first, cloud fallback)
          -> Measure -> Reconstruct -> Preview -> Export
  Firebase Anonymous Auth, Firebase Storage (uploaded photos), App Check
        |
        v
Serverless function (Vercel, holds the provider key)
        |
        v
Reconstruction provider (chosen later; mock until then)
```

- **Auth:** Firebase Anonymous Auth only, for per-user limits without sign-in friction.
- **Storage:** Firebase Storage for uploaded photos and results, with rules scoped to the user.
- **No Firestore, no sign-in accounts, no self-hosted GPU, no FastAPI service.** Project history is not built.

## 9. Scope decisions against the original v2 brief

| Item in the original brief | Decision | Reason |
|---|---|---|
| User authentication (essential) | Kept, as Anonymous Auth | Per-user limits, no friction for judges |
| Python FastAPI + GPU infrastructure | Replaced by a hosted API behind one serverless function | 12 days, no GPU ops, free-to-use rule |
| COLMAP, Open3D | Deferred | Needs many sharp photos and a GPU; fragile |
| OpenCASCADE and STEP export | Out of scope | A generated mesh is not a clean CAD solid |
| Trimesh mesh processing | Replaced by in-browser processing | No server needed; repair is a gated decision |
| Firestore project records and history | Deferred | Secondary in the brief; not needed for the demo |
| Multi-view reconstruction | Single best view first | Provider input is decided in Phase 8 |
| GLB export | Kept | Cheap with Three.js |
| "Next.js application" in the pipeline | React + Vite | Stated stack |

Anything in this table can be reversed by the user; each reversal must be logged in `docs/status.md`.

## 10. Honest limitations (must appear in the README and the app)

- Photographs cannot reveal hidden geometry, exact dimensions, material or tolerances.
- A visually plausible mesh is not a functional replacement. Fit-critical sizes must be measured and checked by the user.
- Generated meshes can invent or distort features, especially on damaged or occluded parts.
- Passing the checks means the model is scaled, closed and consistent with your measurements. It does not mean it will fit or carry load.
- On-device inference works only in Chrome desktop with specific setup. Otherwise validation runs in the cloud.
- Results vary by part. The demo uses parts that reconstruct well.

## 11. Repository requirements (BuildHybridAI)

- Public GitHub repo under @abrahamebij with an open source license visible in About (Apache 2.0 preferred).
- Firebase AI Logic is imported and actually called at runtime.
- README: what it does, the hybrid routing design, Chrome on-device setup (version, flag, restart), local setup, third-party libraries, models and assets (with licenses), "Built during the hackathon", "What it does not do yet", evaluation results, AI assistance credit.
- Hosted URL for judging, domain registered with App Check. No credentials in the repo.
- "Built during the hackathon" must state plainly that the earlier parametric-template work was replaced, and list what was reused.

## 12. Items the user must supply

- Reconstruction provider decision, account and key (Phase 8; the user is leading this).
- Firebase project config values and the App Check reCAPTCHA site key.
- 3 to 5 real sample part photo sets (with a ruler or reference object in frame) and 10 to 15 for the evaluation.
- Real measurements for each sample part.
- One pre-generated sample reconstruction per sample part, so the demo works without a paid call.
