# Universal Board Agent Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Evolve `POST /editor/ai/plan` into a universal natural-language board agent with a v2 planning contract, safer target resolution, confirmation and clarification handling, and no unsafe legacy fallback by default.

**Architecture:** Keep the existing route and controller entrypoint, but route requests into a new internal v2 planner that produces a canonical structured response. The backend becomes responsible for capability manifest construction, target-selector resolution, risk classification, validation, and compilation into executable Fabric actions. The frontend becomes a thin consumer of the contract: it can render clarification, ask for confirmation, or apply safe actions, while the Fabric runtime is tightened so unresolved targets never create duplicate objects.

**Tech Stack:** Laravel 12, Inertia.js, Vue 3, TypeScript, Fabric.js, PHPUnit/Pest style tests already in repo.

---

### Task 1: Canonicalize editor targets and stop unsafe Fabric fallback creation

**Files:**
- Modify: `public/assets/editor/script.js`
- Modify: `tests/Feature/Editor/TemplateAiPlanningTest.php`
- Modify: `package.json` or existing JS test config only if the repo already has a JS test runner
- Create or modify: a minimal browser regression note or JS harness file if no JS test tooling exists

- [ ] **Step 1: Write the failing test**

Add backend/API regression tests for planner behavior where possible, plus JS/unit/e2e coverage if the repo already has a JS test setup. If no JS test tooling exists, add the closest practical regression coverage and document the manual browser acceptance test clearly.

The must-have regression is that a prompt like `change the text abcxyznotfound to John` must not create a new text object when the target cannot be resolved. The safe outcome must be clarification or a safe failure, not fallback object creation.

Manual browser acceptance note for this task if no JS runner is available:
- Open an existing board in the editor.
- Send `change all the text colour to red`.
- Expected: the existing text objects change fill color only, and no duplicate textboxes are created in the canvas or layers panel.
- Send `change the text abcxyznotfound to John`.
- Expected: the editor shows a safe failure or clarification response, and no new text object is created as a fallback.

- [ ] **Step 2: Run the test to verify it fails**

Run the relevant backend test, plus any JS/unit/e2e test or manual browser validation you add for the Fabric runtime.

Expected: the test fails because `applyAiTextAction()` currently creates a fallback text object for some unresolved targets.

- [ ] **Step 3: Write minimal implementation**

Change `applyAiTextAction()` in `public/assets/editor/script.js` so that:
- `update_text` only updates existing resolved objects
- `set_fill`, `set_stroke`, `set_stroke_width`, `set_opacity`, `set_radius`, `move_object`, and `set_layer_order` only affect existing resolved objects
- `add_text`, `add_shape`, `add_logo_placeholder`, and explicit create actions are the only operations allowed to create new objects
- missing targets for update/style/delete actions fail safely and push a warning

Also tighten `findPrimaryCanvasObjectByAiTarget()` and the text/style handlers so `title-main`, `title-sub`, `title-organization`, and `footer-copy` remain independently targetable instead of collapsing to one object.

- [ ] **Step 4: Run the test to verify it passes**

Run the relevant backend and JS/browser regression checks again.

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add public/assets/editor/script.js tests/Feature/Editor/TemplateAiPlanningTest.php
git commit -m "fix: prevent unsafe ai text fallback creation"
```

---

### Task 2: Add v2 planning contract types and response envelope support

**Files:**
- Modify: `app/Http/Controllers/Editor/EditorAiPlanController.php`
- Modify: `app/Services/AI/Editor/TemplateAiPlanner.php`
- Modify: `resources/js/components/editor/TemplateAiPanel.vue`
- Modify: `tests/Feature/Editor/TemplateAiPlanningTest.php`

- [ ] **Step 1: Write the failing test**

Add a feature test that posts to `POST /editor/ai/plan` and asserts the response includes:
- `data.contract_version === 2`
- `data.mode`
- `data.summary`
- `data.requires_confirmation`
- `data.risk_level`
- `data.confidence`
- `data.clarifying_questions`
- `data.target_selectors`
- `data.resolved_targets`
- `data.board_spec`
- `data.actions`
- `data.warnings`
- `data.diagnostics`

Also add a test that asserts `needs_clarification` responses return `ok: true` and do not require Fabric mutation.

- [ ] **Step 2: Run the test to verify it fails**

Run: `php artisan test tests/Feature/Editor/TemplateAiPlanningTest.php --filter=contract_version`

Expected: the test fails because the current endpoint does not yet emit the v2 contract.

- [ ] **Step 3: Write minimal implementation**

Update `EditorAiPlanController` so the endpoint always returns the v2 envelope from the planner. Add a temporary compatibility bridge for low-risk direct actions only, but keep the canonical response under `data.contract_version = 2`.

Update `TemplateAiPlanner` so the returned payload always contains:
- `contract_version`
- `mode`
- `summary`
- `requires_confirmation`
- `risk_level`
- `confidence`
- `message`
- `clarifying_questions`
- `target_selectors`
- `resolved_targets`
- `board_spec`
- `actions`
- `warnings`
- `diagnostics`

Update `TemplateAiPanel.vue` so it recognizes:
- `contract_version: 2`
- `mode: needs_clarification`
- `requires_confirmation: true`
- `risk_level`
- `board_spec`

For clarification responses, render a normal assistant message and skip Fabric application.

- [ ] **Step 4: Run the test to verify it passes**

Run: `php artisan test tests/Feature/Editor/TemplateAiPlanningTest.php --filter=contract_version`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/Http/Controllers/Editor/EditorAiPlanController.php app/Services/AI/Editor/TemplateAiPlanner.php resources/js/components/editor/TemplateAiPanel.vue tests/Feature/Editor/TemplateAiPlanningTest.php
git commit -m "feat: add v2 ai planning contract"
```

---

### Task 3: Build the universal planner, capability manifest, selectors, and risk model

**Files:**
- Create: `app/Services/AI/Editor/UniversalEditorAiPlanner.php`
- Create: `app/Services/AI/Editor/UniversalAiPlanContract.php`
- Create: `app/Services/AI/Editor/AiCapabilityManifestBuilder.php`
- Create: `app/Services/AI/Editor/TargetSelectorResolver.php`
- Create: `app/Services/AI/Editor/AiPlanValidator.php`
- Create: `app/Services/AI/Editor/AiPlanActionCompiler.php`
- Create: `app/Services/AI/Editor/AiRiskClassifier.php`
- Create: `app/Services/AI/Editor/AiClarificationResponseBuilder.php`
- Modify: `app/Services/AI/Editor/TemplateAiPlanner.php`
- Modify: `app/Services/AI/Support/TemplateAiPromptBuilder.php`
- Modify: `app/Services/AI/Editor/TemplateAiContextBuilder.php`
- Modify: `app/Services/AI/Editor/TemplateAiActionSchema.php`
- Modify: `tests/Feature/Editor/TemplateAiPlanningTest.php`
- Modify: `tests/Unit/AI/TemplateAiPromptBuilderTest.php`

- [ ] **Step 1: Write the failing test**

Add tests for these cases:
- `change all the text colour to red` returns `style_change` and only text style actions
- `change the text test 123 to John Smith` resolves by content match
- `delete row 3` returns a destructive mode with confirmation
- `what size should I choose for 100 names?` returns `answer_question`
- ambiguous or missing target returns `needs_clarification`

Add a prompt-builder test asserting the provider prompt includes:
- capability manifest
- supported selectors
- destructive rules
- clarification rules
- BoardSpec schema
- current object names and roles

- [ ] **Step 2: Run the tests to verify they fail**

Run:
`php artisan test tests/Feature/Editor/TemplateAiPlanningTest.php --filter=style_change`
`php artisan test tests/Feature/Editor/TemplateAiPlanningTest.php --filter=clarification`
`php artisan test tests/Unit/AI/TemplateAiPromptBuilderTest.php`

Expected: failures because the v2 planner and manifest do not exist yet.

- [ ] **Step 3: Write minimal implementation**

Implement the new internal services so the existing `TemplateAiPlanner` delegates to `UniversalEditorAiPlanner`.

Responsibilities:
- `AiCapabilityManifestBuilder` builds supported modes, selectors, actions, object summaries, board metadata, and destructive rules
- `TargetSelectorResolver` resolves selectors into concrete object targets using current snapshot metadata
- `AiRiskClassifier` marks actions as low, medium, or high risk
- `AiPlanValidator` checks the returned contract shape, selector resolution, action safety, and BoardSpec validity
- `AiPlanActionCompiler` turns safe v2 actions and BoardSpec into executable action arrays
- `AiClarificationResponseBuilder` returns the v2 clarification envelope
- `UniversalAiPlanContract` defines the canonical response shape and internal normalization helpers
- `UniversalEditorAiPlanner` orchestrates manifest, provider call, validation, clarification, confirmation, and action compilation

Update `TemplateAiPromptBuilder` so it describes a capability-based agent rather than a command-list assistant. It must tell the provider to return a structured v2 plan and to use target selectors instead of exact Fabric ids.

- [ ] **Step 4: Run the tests to verify they pass**

Run:
`php artisan test tests/Feature/Editor/TemplateAiPlanningTest.php`
`php artisan test tests/Unit/AI/TemplateAiPromptBuilderTest.php`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/Services/AI/Editor app/Services/AI/Support/TemplateAiPromptBuilder.php tests/Feature/Editor/TemplateAiPlanningTest.php tests/Unit/AI/TemplateAiPromptBuilderTest.php
git commit -m "feat: add universal ai planner contract"
```

---

### Task 4: Add clarification and confirmation UX in the editor panel

**Files:**
- Modify: `resources/js/components/editor/TemplateAiPanel.vue`
- Modify: `resources/js/components/editor/EditorWorkspace.vue`
- Modify: `tests/Feature/Editor/TemplateAiPlanningTest.php`

- [ ] **Step 1: Write the failing test**

Add frontend-facing tests or integration assertions for:
- `needs_clarification` renders as a normal assistant message
- `requires_confirmation: true` pauses before applying and asks the user to confirm
- safe direct apply still works without extra clicks

- [ ] **Step 2: Run the test to verify it fails**

Run: `php artisan test tests/Feature/Editor/TemplateAiPlanningTest.php --filter=confirmation`

Expected: the test fails because the panel does not yet understand the v2 contract.

- [ ] **Step 3: Write minimal implementation**

Update `TemplateAiPanel.vue` so it:
- reads `contract_version: 2`
- treats `needs_clarification` as a normal assistant response
- shows `requires_confirmation` with a confirm/cancel flow before calling the bridge
- preserves the rollback behavior on failed apply
- keeps the existing direct-apply path for low-risk actions

If confirmation is required, the panel should show the summary, risk level, and a confirmation modal before `bridge.applyActions()` runs.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `php artisan test tests/Feature/Editor/TemplateAiPlanningTest.php --filter=confirmation`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add resources/js/components/editor/TemplateAiPanel.vue resources/js/components/editor/EditorWorkspace.vue tests/Feature/Editor/TemplateAiPlanningTest.php
git commit -m "feat: add ai clarification and confirmation ux"
```

---

### Task 5: Add BoardSpec-backed create and replace flows

**Files:**
- Create: `app/Services/AI/Editor/BoardSpecValidator.php`
- Modify: `app/Services/AI/Editor/AiPlanActionCompiler.php`
- Modify: `app/Services/AI/Editor/UniversalEditorAiPlanner.php`
- Modify: `public/assets/editor/script.js`
- Modify: `tests/Feature/Editor/TemplateAiPlanningTest.php`

- [ ] **Step 1: Write the failing test**

Add tests for:
- `create a school principals honour board from 2000 to 2025`
- `delete this board and create a new one for house captains`

Assert that create/replace responses return:
- `mode` of `create_new_board` or `replace_board`
- a `board_spec`
- `requires_confirmation: true`
- `risk_level: high`
- no immediate canvas mutation before confirmation

- [ ] **Step 2: Run the test to verify it fails**

Run: `php artisan test tests/Feature/Editor/TemplateAiPlanningTest.php --filter=board_spec`

Expected: failures because BoardSpec is not implemented yet.

- [ ] **Step 3: Write minimal implementation**

Implement a BoardSpec shape that is generic enough for honour-board-like boards, not only school boards. The compiler should turn BoardSpec into safe executable actions only after confirmation.

Update the Fabric runtime so board rebuild actions come from BoardSpec and not arbitrary raw Fabric JSON.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `php artisan test tests/Feature/Editor/TemplateAiPlanningTest.php --filter=board_spec`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/Services/AI/Editor/BoardSpecValidator.php app/Services/AI/Editor/AiPlanActionCompiler.php app/Services/AI/Editor/UniversalEditorAiPlanner.php public/assets/editor/script.js tests/Feature/Editor/TemplateAiPlanningTest.php
git commit -m "feat: add boardspec create and replace flow"
```

---

### Task 6: Add compatibility flag and remove unsafe legacy fallback by default

**Files:**
- Modify: `config/template_ai.php`
- Modify: `app/Http/Controllers/Editor/EditorAiPlanController.php`
- Modify: `app/Services/AI/Editor/TemplateAiPlanner.php`
- Modify: `tests/Feature/Editor/TemplateAiPlanningTest.php`

- [ ] **Step 1: Write the failing test**

Add a test that asserts the legacy provider-first planner is not used when the new v2 planner fails unless `template_ai.legacy_planner_fallback` is explicitly enabled.

- [ ] **Step 2: Run the test to verify it fails**

Run: `php artisan test tests/Feature/Editor/TemplateAiPlanningTest.php --filter=legacy fallback`

Expected: failure because the config flag does not yet exist.

- [ ] **Step 3: Write minimal implementation**

Add `template_ai.legacy_planner_fallback` to config with default `false`.

Update the controller/planner so v2 failures return:
- `needs_clarification`
- validation error
- or safe failure

Only when the feature flag is enabled should the old legacy planner be used as an emergency fallback.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `php artisan test tests/Feature/Editor/TemplateAiPlanningTest.php --filter=legacy fallback`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add config/template_ai.php app/Http/Controllers/Editor/EditorAiPlanController.php app/Services/AI/Editor/TemplateAiPlanner.php tests/Feature/Editor/TemplateAiPlanningTest.php
git commit -m "feat: gate legacy ai planner behind feature flag"
```

---

### Task 7: Final verification pass for broad natural-language behavior

**Files:**
- Modify: `tests/Feature/Editor/TemplateAiPlanningTest.php`
- Modify: `tests/Unit/AI/TemplateAiPromptBuilderTest.php`
- Modify: `tests/Feature/Editor/*` as needed for missing edge cases

- [ ] **Step 1: Write the remaining failing tests**

Cover the requested prompts:
- `change all the text colour to red`
- `change the text test 123 to John Smith`
- `change row 3 colour to blue`
- `remove the footer`
- `add dummy winners from 2010 to 2025`
- `create a school principals honour board from 2000 to 2025`
- `delete this board and create a new premium glass board for house captains`
- `what size should I choose for 100 names?`
- `change that name`
- `change the text abcxyznotfound to John`
- unrelated or garbage provider actions are rejected
- executor does not create duplicate text from unresolved update_text

- [ ] **Step 2: Run the full relevant test set**

Run: `php artisan test tests/Feature/Editor/TemplateAiPlanningTest.php tests/Unit/AI/TemplateAiPromptBuilderTest.php`

Expected: PASS.

- [ ] **Step 3: Inspect the final payloads manually**

Confirm the endpoint returns:
- `contract_version: 2`
- `mode`
- `summary`
- `requires_confirmation`
- `risk_level`
- `confidence`
- `message`
- `clarifying_questions`
- `target_selectors`
- `resolved_targets`
- `board_spec`
- `actions`
- `warnings`
- `diagnostics`

- [ ] **Step 4: Commit**

```bash
git add tests/Feature/Editor/TemplateAiPlanningTest.php tests/Unit/AI/TemplateAiPromptBuilderTest.php
git commit -m "test: cover universal ai board agent behavior"
```

---

### Coverage Check

This plan covers:
- keeping `POST /editor/ai/plan`
- adding an internal v2 contract
- fixing target identity
- adding selectors and resolver logic
- adding clarification and confirmation behavior
- hardening Fabric execution safety
- BoardSpec-based create/replace flows
- provider prompt upgrade
- disabling unsafe legacy fallback by default
- broad natural-language test coverage
