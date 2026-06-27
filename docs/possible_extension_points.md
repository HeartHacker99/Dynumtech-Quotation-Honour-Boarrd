# Possible Extension Points

## 3D Preview

### Why it fits this project
This product already stores board designs as structured Fabric canvas JSON and already generates preview images from the editor canvas. That makes a non-destructive 3D preview realistic without replacing the editor: the current 2D output can become either a texture on a 3D mesh or a source for more detailed board reconstruction later.

### Where to implement it
- Best first location: a new tab or drawer adjacent to the existing editor page.
- Secondary location: slide/template detail pages for read-only preview.
- Backend changes are optional for an initial version if the 3D preview is entirely client-side.

### Required files/modules
- `resources/js/pages/Editor/Index.vue`
- `resources/js/components/editor/EditorWorkspace.vue`
- `public/assets/editor/script.js`
- `resources/js/components/slides/SlideForm.vue` or `resources/js/pages/Slides/Edit.vue` if a read-only preview is added there
- New likely modules: `resources/js/components/preview/Board3DPreview.vue`, plus a 3D helper library if adopted

### Recommended approach
1. Start with texture-based preview, not semantic 3D reconstruction.
2. Reuse the existing canvas preview export path from `public/assets/editor/script.js`.
3. Feed the generated PNG/data URL into a 3D viewer that maps it onto a flat or slightly beveled board mesh.
4. Add camera orbit, lighting presets, and board-frame variants.
5. Only later consider converting Fabric objects into fully semantic 3D placement data.

### Difficulty level
Medium

### Risks
- The editor runtime is monolithic, so tightly embedding 3D controls into it could be awkward.
- Current payloads are 2D-centric; deep object-aware 3D mapping would require extra metadata.
- No 3D library is currently installed, so bundle and rendering strategy decisions would be new.

## AI-Assisted Layout Generation

### Why it fits this project
Honour boards are repetitive but highly structured layouts: titles, logos, year lists, winner names, categories, and decorative framing. That makes them a strong candidate for AI-assisted starting layouts, auto-fit routines, and structured content-to-template generation.

### Where to implement it
- Best entry point: template creation flow before entering the editor.
- Second entry point: inside the editor as a “Generate starting layout” modal.
- Third entry point: slide creation when users want to generate a one-off board from structured data.

### Required files/modules
- `resources/js/pages/Templates/Create.vue`
- `resources/js/components/templates/TemplateForm.vue`
- `resources/js/pages/Editor/Index.vue`
- `public/assets/editor/script.js`
- `app/Http/Controllers/Editor/EditorTemplatePublishController.php`
- `app/Actions/Templates/PublishTemplate.php`
- New likely backend modules: AI request action/service, DTO/transform layer, audit logging if generation should be traceable

### Recommended approach
1. Keep AI output format aligned to existing Fabric JSON, not a brand-new schema.
2. Accept structured inputs such as organization name, board title, orientation, number of columns, year ranges, names, crest/logo, and preferred style.
3. Return a Fabric-compatible payload plus optional notes/assumptions.
4. Load that payload directly into the current editor so users can refine it.
5. Add a second-stage helper for auto-fit and overflow correction on selected text-heavy boards.

### Difficulty level
Medium to High

### Risks
- There is no current AI service abstraction in the repo, so backend integration needs fresh architecture.
- Editor internals are large and imperative; it is easier to inject finished payloads than to deeply intertwine AI logic with toolbar behavior.
- AI-generated layouts will need guardrails to avoid malformed Fabric JSON or unusable text sizing.

## Realtime Sync / Controller Improvements

### Why it fits this project
The app already has the right conceptual model for presentation sync: a stored session, clear update endpoint, clear state endpoint, and distinct viewer/controller clients. The missing piece is push delivery. This is one of the cleanest future upgrades because the state boundary already exists.

### Where to implement it
- Backend state update point: `app/Actions/Presentations/UpdatePresentationSession.php`
- Backend response/state builder: `app/Actions/Presentations/BuildPresentationState.php`
- Viewer subscription point: `resources/js/pages/Presentation/Viewer.vue`
- Controller subscription point: `resources/js/pages/Presentation/Controller.vue`

### Required files/modules
- `app/Http/Controllers/PresentationController.php`
- `app/Actions/Presentations/UpdatePresentationSession.php`
- `app/Actions/Presentations/BuildPresentationState.php`
- `app/Models/PresentationSession.php`
- `resources/js/pages/Presentation/Viewer.vue`
- `resources/js/pages/Presentation/Controller.vue`
- New likely modules: events, broadcast channels, frontend subscription client, maybe queue-backed broadcasting config

### Recommended approach
1. Keep polling in place as fallback.
2. Emit a presentation-updated event whenever active slide or selected view changes.
3. Broadcast by user + project key.
4. Let viewer/controller consume push updates first, then fall back to polling if disconnected.
5. Decide precedence rules for auto-advance vs manual controller change before pushing to production.

### Difficulty level
Medium

### Risks
- Current auto-advance happens in the viewer client, so multiple open viewers could compete unless leadership rules are added.
- No websocket/broadcasting stack is configured today.
- Operational rollout adds infrastructure concerns beyond code changes.

## Template System Improvements

### Why it fits this project
Templates are already central to the product and are the cleanest reusable abstraction in the codebase. Improving them gives value to both normal users and super admins without disturbing the rest of the app.

### Where to implement it
- CRUD surface: `app/Http/Controllers/TemplateController.php`
- Editor save/load path: `app/Http/Controllers/Editor/EditorTemplateLibraryController.php`, `EditorTemplatePublishController.php`
- Frontend list/details: `resources/js/pages/Templates/*`
- Model/scopes: `app/Models/Template.php`

### Required files/modules
- `app/Models/Template.php`
- `app/Actions/Templates/*`
- `resources/js/pages/Templates/Index.vue`
- `resources/js/components/templates/TemplateForm.vue`
- `public/assets/editor/script.js`

### Recommended improvements
- Add explicit duplicate-template action rather than only “reuse by loading into editor”.
- Add template categories/tags.
- Add richer template preview metadata like orientation and style badges.
- Add lock/favorite/archive states if template libraries grow.
- Add validation and tooling around template payload compatibility/versioning.

### Difficulty level
Low to Medium

### Risks
- If template metadata expands significantly, current list payload mapping and pagination views will need broader updates.
- The editor runtime may eventually need version-aware handling if payload schema evolves.

## UX Improvements

### Why it fits this project
The app already has a polished admin UI, but there are obvious workflow improvements available around previewing, feedback, and discoverability, especially where the Inertia admin UI hands off into the legacy editor runtime.

### Where to implement it
- Dashboard shortcuts and status surfaces
- Slides/templates list pages
- Presentation controller
- Editor wrapper page and runtime

### Required files/modules
- `resources/js/pages/Dashboard.vue`
- `resources/js/pages/Slides/Index.vue`
- `resources/js/pages/Templates/Index.vue`
- `resources/js/pages/Presentation/Controller.vue`
- `resources/js/components/editor/EditorWorkspace.vue`
- `public/assets/editor/script.js`

### Recommended improvements
- Add explicit toasts in the Inertia admin shell for reorder/save/delete events.
- Add slide/template quick preview drawers rather than requiring full-page navigation.
- Surface presentation session/project controls more clearly if multiple project keys are intended.
- Add “continue editing last slide/template” affordances on dashboard.
- Add clearer editor-return breadcrumbs and save-state messaging.

### Difficulty level
Low to Medium

### Risks
- Some UX polish inside the editor means working in the standalone script bundle, not only Vue.
- Too much divergence between Inertia UI patterns and editor UI patterns can make the app feel split-brain unless changes are coordinated.
