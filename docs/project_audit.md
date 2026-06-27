# Project Audit

## Executive Summary
This repository is a Laravel 12 + Inertia.js + Vue 3 application for managing digital honour board content around an existing Fabric.js-based visual editor. The implemented product includes user/profile management, shared/private template management, shared image asset management, slide publishing and ordering, a public presentation viewer, and a tablet-oriented presentation controller.

The core business model is:
- Super admins manage users, shared templates, shared images, and all slides.
- Normal users manage only their own slides and private templates, while also consuming shared templates and shared image assets inside the editor.
- The Fabric.js editor is treated as the production authoring surface and publishes serialized canvas JSON plus preview images back into Laravel.
- Presentation playback is coordinated through a `presentation_sessions` table and JSON polling, not WebSockets.

The codebase mostly follows the architectural direction from `AGENTS.md`: thin controllers, dedicated form requests, model scopes, policies, and action classes. The biggest implementation-specific nuance is that the editor itself is not a Vue canvas app. Instead, Vue/Inertia mounts a wrapper page that injects a large prebuilt standalone editor UI from `public/assets/editor/script.js` and `style.css`.

## Tech Stack

### Backend
- Framework: Laravel 12 (`composer.json`)
- PHP: ^8.2 (`composer.json`)
- Auth: Laravel Fortify with session auth, email verification, password reset, 2FA support (`composer.json`, `config/auth.php`, `config/fortify.php`, `app/Providers/FortifyServiceProvider.php`)
- Server rendering transport: Inertia Laravel 2.x (`composer.json`)
- Queue config exists and defaults to database driver, but no application jobs are implemented (`config/queue.php`, no app jobs present)
- Storage: Laravel filesystem with `public` disk mapped to `public/storage` (`config/filesystems.php`)

### Frontend
- Vue: 3.5.x (`package.json`)
- Inertia client: `@inertiajs/vue3` (`package.json`)
- TypeScript: enabled across `resources/js`
- Build tool: Vite 7 (`package.json`, `vite.config.ts`)
- SSR: enabled for Inertia and `resources/js/ssr.ts` exists (`config/inertia.php`, `resources/js/ssr.ts`)

### CSS / UI
- Tailwind CSS v4 via `@tailwindcss/vite` and CSS-first config in `resources/css/app.css`
- Reka UI component primitives + local wrapper components under `resources/js/components/ui`
- `sweetalert2` used inside the editor wrapper
- `lucide-vue-next` icons for Inertia admin UI
- Theme is custom and green/white branded, matching the honour-board brief (`resources/css/app.css`)

### Editor / Canvas / Media
- Fabric.js is loaded dynamically from CDN at runtime, version 5.3.1 (`resources/js/lib/fabric.ts`)
- The production editor logic lives in `public/assets/editor/script.js`
- The editor publishes JSON payloads and data-URL thumbnails/previews to Laravel endpoints
- No dedicated Laravel media package is installed
- No image manipulation package is installed; uploads use plain Laravel storage APIs

### Realtime / Presentation
- No `app/Events`, `app/Broadcasting`, `app/Jobs`, or `app/Services` directories with realtime logic were found
- No Echo, Reverb, Pusher, or websocket packages are installed
- Presentation sync is implemented through polling JSON endpoints every 2500 ms and a DB-backed `presentation_sessions` table (`app/Http/Controllers/PresentationController.php`, `app/Actions/Presentations/*`, `resources/js/pages/Presentation/*.vue`)

### Drag and Drop
- No external drag-and-drop library is installed
- Reordering uses native HTML5 drag/drop in local Vue components (`resources/js/components/ReorderCollection.vue`, `resources/js/components/ReorderList.vue`)

### 3D / AI
- No Three.js, Babylon.js, react-three-fiber, model-viewer, or similar 3D libraries were found
- No OpenAI, Anthropic, LangChain, prompt templates, or AI-related code was found
- No placeholder AI service classes or config entries were found

## Architecture Overview

### Overall shape
The app is split into:
- Laravel controllers for routing and response composition
- Form Requests for validation and route-level authorization
- Policies plus a global `Gate::before` for super admin override
- Action classes for writes and workflow logic
- Eloquent models with ownership/visibility scopes
- Inertia pages and Vue components for the authenticated admin UI
- A standalone Fabric.js editor delivered from `public/assets/editor/*`
- Public presentation routes for guest viewers

### Authorization model
- `users.is_super_admin` is the only role flag (`database/migrations/2026_03_17_040000_add_honour_board_fields_to_users_table.php`)
- `AppServiceProvider` grants all abilities to super admins through `Gate::before(...)`
- Policies remain narrow for normal users:
  - `UserPolicy`: only self-access by default
  - `TemplatePolicy`: global templates are viewable; only owners can manage
  - `ImagePolicy`: super admin only
  - `SlidePolicy`: owner-only by default
- Because of `Gate::before`, super admins can still manage resources even when the policy method itself returns false

### Request / action pattern
Examples:
- `UserController` delegates persistence to `App\Actions\Users\UpsertUser`
- `TemplateController` delegates to `UpsertTemplate`, `DeleteTemplate`, `MoveTemplate`, `ReorderTemplates`
- `SlideController` delegates to `UpsertSlide`, `DeleteSlide`, `ReorderSlides`
- Editor publish endpoints delegate to `PublishSlide` and `PublishTemplate`
- Presentation endpoints delegate to `ResolvePresentationSession`, `UpdatePresentationSession`, `BuildPresentationState`

This keeps controllers thin and centralizes storage and transactional logic.

### Inertia integration
- `resources/js/app.ts` bootstraps Inertia
- `HandleInertiaRequests` shares authenticated user profile fields, role flags, logo/avatar URLs, and sidebar state
- App pages live under `resources/js/pages`
- The editor page is `resources/js/pages/Editor/Index.vue`, but it only mounts `EditorWorkspace.vue`, which then loads the legacy editor asset bundle

## Main Modules

### 1. Users / Profiles
Purpose:
- Super admin user management
- Standard user profile/security settings
- Account active/inactive enforcement

Backend:
- `app/Http/Controllers/UserController.php`
- `app/Actions/Users/UpsertUser.php`
- `app/Actions/Users/DeleteUser.php`
- `app/Policies/UserPolicy.php`
- `app/Http/Requests/StoreUserRequest.php`
- `app/Http/Requests/UpdateUserRequest.php`

Frontend:
- `resources/js/pages/Users/*`
- `resources/js/components/users/UserForm.vue`

Notable behavior:
- Logos and profile photos are stored on `public` disk
- Inactive users are blocked at login and forcibly logged out by middleware
- User index supports search and status filter

### 2. Templates
Purpose:
- Shared global templates for all users
- Private templates scoped to their owner
- Reusable editor starting points

Backend:
- `app/Http/Controllers/TemplateController.php`
- `app/Http/Controllers/Editor/EditorTemplateLibraryController.php`
- `app/Http/Controllers/Editor/EditorTemplatePublishController.php`
- `app/Actions/Templates/*`
- `app/Models/Template.php`

Frontend:
- `resources/js/pages/Templates/*`
- `resources/js/components/templates/TemplateForm.vue`
- `resources/js/components/templates/TemplateCard.vue`

Notable behavior:
- Visibility is controlled by `Template::visibleTo(User)`
- Super admin-created templates are global with `user_id = null`
- Normal user-created templates are private with `user_id = owner`
- Reordering is scoped separately for global templates vs each private owner
- The editor can save thumbnails as base64 data URLs (`thumbnail_data`) rather than filesystem uploads

### 3. Images / Shared Assets
Purpose:
- Shared image library exposed to the Fabric.js editor

Backend:
- `app/Http/Controllers/ImageController.php`
- `app/Http/Controllers/Editor/EditorImageLibraryController.php`
- `app/Actions/Images/*`
- `app/Models/Image.php`

Frontend:
- `resources/js/pages/Images/*`
- `resources/js/components/images/*`

Notable behavior:
- CRUD UI is super-admin-only
- Editor library endpoint is available to any authenticated user and returns relative `/storage/...` URLs to avoid APP_URL / localhost CORS mismatches
- Images are globally ordered, not per user

### 4. Slides
Purpose:
- Published outputs created manually or via the visual editor
- Ordered per owner for presentation playback

Backend:
- `app/Http/Controllers/SlideController.php`
- `app/Http/Controllers/Editor/EditorPublishController.php`
- `app/Actions/Slides/*`
- `app/Models/Slide.php`

Frontend:
- `resources/js/pages/Slides/*`
- `resources/js/components/slides/*`

Notable behavior:
- Slides belong to users
- Slides may optionally point back to a template
- Reordering is scoped per user
- Preview images are stored on disk
- The Inertia slide form is metadata-focused; the design itself is edited in the Fabric editor

### 5. Presentation / Controller
Purpose:
- Public presentation playback via a slugged viewer URL
- Authenticated controller/tablet UI for choosing the live slide
- Per-project presentation state persistence

Backend:
- `app/Http/Controllers/PresentationController.php`
- `app/Actions/Presentations/*`
- `app/Models/PresentationSession.php`

Frontend:
- `resources/js/pages/Presentation/Viewer.vue`
- `resources/js/pages/Presentation/Controller.vue`
- `resources/js/components/presentation/PresentationCanvas.vue`

Notable behavior:
- Public viewer routes are keyed by `users.presentation_slug`
- Viewer and controller both poll state every 2500 ms
- Controller updates DB state with `PATCH /presentation/state`
- Viewer auto-advances by each slide’s `duration` and also syncs the live slide back to the server
- Presentation rendering uses Fabric `StaticCanvas` plus custom entry animations

### 6. Dashboard
Purpose:
- Operational summaries and shortcuts for admins and users

Backend:
- `app/Actions/Dashboard/BuildDashboardData.php`

Frontend:
- `resources/js/pages/Dashboard.vue`

Behavior:
- Data differs based on super admin vs normal user
- Tracks counts, ratios, quick actions, recent content, and focus/checklist items

## User Roles And Access

### Guest
- Can access `presentation-viewer/{user:presentation_slug}`
- Can access `presentation-viewer/{user:presentation_slug}/state`
- Cannot access editor, dashboard, or CRUD screens

### Normal user
Can:
- Access dashboard
- Create and manage their own slides
- Create and manage their own private templates
- View shared/global templates
- Use the editor
- Access tablet controller for their own presentation session
- Access their own public presentation link

Cannot:
- Access user management UI
- Access image management UI
- View other users’ private templates
- Manage other users’ slides
- Update shared templates unless they are super admin

### Super admin
Can:
- Manage users
- Manage all templates
- Manage all images
- Manage all slides
- Filter slides/templates/images by owner
- Create global templates
- Create slides on behalf of other users

Implementation detail:
- This is partly enforced explicitly in controllers and partly via `Gate::before`

## Data Models And Relationships

### User
Purpose:
- Authentication principal and ownership root

Important fields:
- `id`
- `name`
- `email`
- `password`
- `presentation_slug`
- `is_super_admin`
- `organisation_name`
- `logo_path`
- `profile_photo_path`
- `is_active`

Relationships:
- `templates(): hasMany`
- `slides(): hasMany`
- `images(): hasMany` via `created_by_user_id`

Rules:
- `presentation_slug` is generated automatically if blank
- Inactive users cannot continue authenticated sessions

### Template
Purpose:
- Saved Fabric canvas layout reusable for future slides

Important fields:
- `user_id` nullable
- `created_by_user_id`
- `name`
- `description`
- `legacy_template_key`
- `thumbnail_path`
- `thumbnail_data`
- `template_payload` JSON
- `is_global`
- `order_column`
- soft deletes

Relationships:
- `belongsTo user`
- `belongsTo creator`
- `hasMany slides`

Visibility:
- Super admin sees all
- Normal user sees global templates and own private templates

Notes:
- `thumbnail_data` allows embedded data-URL thumbnails from the editor
- Legacy seed templates use `legacy_template_key`

### Image
Purpose:
- Shared image/asset library item for editor insertion

Important fields:
- `created_by_user_id`
- `title`
- `file_path`
- `alt_text`
- `order_column`
- soft deletes

Relationships:
- `belongsTo creator`

Rules:
- Global ordered list, not owner-scoped
- Managed only by super admin in UI

### Slide
Purpose:
- Published presentation item

Important fields:
- `user_id`
- `template_id`
- `name`
- `duration`
- `order_column`
- `preview_image_path`
- `slide_payload` JSON
- soft deletes

Relationships:
- `belongsTo user`
- `belongsTo template`

Rules:
- Visible only to owner unless requester is super admin
- Ordering resets within owner scope
- `slide_payload` may be null for manually created metadata-first slides

### PresentationSession
Purpose:
- Stores live presentation state per owner and per `project_key`

Important fields:
- `user_id`
- `project_key`
- `active_slide_id`
- `selected_view`
- `last_seen_at`

Relationships:
- `belongsTo user`
- `belongsTo activeSlide`

Notes:
- This is the central persistence point for controller/viewer coordination
- Unique key is `(user_id, project_key)`

## Main Workflows

### Login and account state
1. User authenticates through Fortify.
2. `FortifyServiceProvider` blocks login if `is_active = false`.
3. `EnsureUserIsActive` middleware also logs out inactive authenticated users if they somehow remain signed in.

### Create and manage users
1. Super admin visits `users.index`.
2. `UserController` filters and paginates users.
3. Create/edit forms upload crest/logo and profile photo.
4. `UpsertUser` handles file replacement/removal and resets email verification if email changed.

### Create or edit a template
1. User visits `templates.create` or `templates.edit`.
2. Vue `TemplateForm` only collects basic metadata.
3. User launches the editor through `/editor/templates/create` or `/editor/templates/{template}/edit`.
4. The editor loads current template payload and template library.
5. On save, the editor posts to `/editor/templates` or `PUT /editor/templates/{id}`.
6. `PublishTemplate` persists `template_payload` and optional `thumbnail_data`.

### Create or edit a slide
1. User either creates slide metadata manually in `Slides/Create` or launches the editor directly.
2. The editor loads current slide payload when `?slide={id}` is supplied.
3. On publish, the editor sends `name`, `template_id`, `duration`, `slide_payload`, and `preview_image_data`.
4. `PublishSlide` stores the payload and converts preview data URL into an image file under `slides/previews`.
5. Slide appears on slides index and in presentation playback order.

### Slide ordering
1. Slide index groups slides by owner.
2. If no search/template filters block reordering, users can drag cards/rows or use move up/down controls.
3. Vue emits ordered slide IDs.
4. `PATCH /slides/reorder` validates ownership scope.
5. `ReorderSlides` rewrites `order_column` sequentially for that user only.

### Image library management
1. Super admin uploads shared assets in Images module.
2. Files are stored under `images/assets`.
3. Editor library endpoint returns ordered shared assets to all authenticated users.

### Public presentation flow
1. Slide index exposes a public presentation URL based on `presentation_slug`.
2. Guest opens `/presentation-viewer/{slug}`.
3. Backend resolves `PresentationSession` for that owner and project key.
4. Viewer renders active slide fullscreen using `PresentationCanvas`.
5. Viewer polls `/presentation-viewer/{slug}/state` every 2500 ms.

### Tablet controller flow
1. Authenticated user opens `/presentation/controller`.
2. Controller page fetches owner slides and active session state.
3. User taps a slide card.
4. Frontend `PATCH`es `/presentation/state` with `active_slide_id`.
5. Session row updates in DB.
6. Viewer picks up new state on next poll cycle.

## Frontend / Editor Behavior

### Editor delivery model
The editor is not implemented as normal Vue canvas components. The flow is:
- `resources/js/pages/Editor/Index.vue` renders `EditorWorkspace.vue`
- `EditorWorkspace.vue` injects CSS links and `public/assets/editor/script.js`
- The DOM markup is generated by `editorMarkup.ts`
- The actual Fabric runtime, toolbar actions, template generation, image controls, export, animation assignment, and publish flow all live in `public/assets/editor/script.js`

This means future editor work should usually target `public/assets/editor/script.js` unless there is a deliberate rewrite plan.

### How templates are loaded
- Template library endpoint: `GET /editor/library/templates`
- Backend returns visible templates with `template_payload`, `is_global`, description, thumbnail info, and order
- The editor script fetches this endpoint and renders selectable template cards
- Selecting a template loads Fabric JSON into the canvas

### How images are loaded
- Image library endpoint: `GET /editor/library/images`
- Backend returns shared asset list with relative `file_url`
- The editor fetches and displays stock/shared images in the image panel
- Users can also upload local images from inside the editor UI

### Canvas data storage
- Template data is stored as `templates.template_payload`
- Slide data is stored as `slides.slide_payload`
- Both are JSON-serialized Fabric canvas payloads
- The editor includes extra serialized properties such as `name`, `editable`, and `editorAnimation` (inferred from `public/assets/editor/script.js`)

### Text, images, shapes, and design controls
The editor UI supports:
- Add text layers
- Add image layers
- Add rectangle/circle/triangle/line
- Font family, weight, size, spacing, alignment
- Fill and stroke color controls
- Canvas background color
- Selection control color customization
- Position, size, rotation, frame ratio, orientation toggle
- Image filters like exposure, contrast, saturation, blur
- Duplication, reset, crop preview tooling, export tooling

Source:
- `public/assets/editor/script.js`
- `resources/views/editor/workspace.blade.php`
- `resources/js/components/editor/editorMarkup.ts`

### Orientation and dimensions
- The editor includes an orientation toggle and stores width/height inside payloads
- Presentation rendering reads `payload.width` and `payload.height`
- `PresentationCanvas.vue` scales the slide proportionally into its container

### Template vs slide save behavior
- Template publish sends:
  - `name`
  - `description`
  - `template_payload`
  - `thumbnail_data`
- Slide publish sends:
  - `name`
  - `template_id`
  - `duration`
  - `slide_payload`
  - `preview_image_data`

Operational difference:
- Templates stay reusable library entries
- Slides become ordered presentation outputs tied to a user

### Preview generation
- The editor captures preview images using `canvas.toDataURL(...)`
- Template thumbnails may remain inline in DB as `thumbnail_data`
- Slide previews are stored as real image files by `PublishSlide`

### Animation metadata
The editor can assign per-object `editorAnimation` metadata with:
- preset
- easing
- duration
- delay
- stagger

Presentation playback reads this metadata and animates Fabric objects on entry.

## Realtime / Timer / Presentation Analysis

### How live presentation state works
State source of truth:
- `presentation_sessions` table

Fields used:
- `active_slide_id`
- `selected_view`
- `project_key`

State builders:
- `ResolvePresentationSession`
- `UpdatePresentationSession`
- `BuildPresentationState`

### Whether the system is realtime
Current answer:
- Not truly realtime

Why:
- No websocket stack
- No events/broadcasting
- No push subscriptions
- Viewer and controller both use polling every 2500 ms

Effect:
- Live slide switches are near-realtime, not instant
- Multiple viewers can stay reasonably in sync, but only within poll intervals

### Slide timing
Timer ownership:
- Client-side in `resources/js/pages/Presentation/Viewer.vue`

Behavior:
- The viewer uses the currently displayed slide’s `duration`
- `setTimeout` schedules the next slide
- When auto-advance moves to the next slide, the viewer also writes that new slide back to `/presentation/state`

Implication:
- The viewer itself is an active participant in advancing shared state
- Timing is not server-enforced
- If no viewer tab is open, auto-advance likely stops

### Presentation switching
Manual switching:
- From controller page by selecting a slide card

Automatic switching:
- From viewer page after duration elapses

Persistence:
- Both flows write `active_slide_id` into `presentation_sessions`

### View modes
- `selected_view` supports `modern` and `traditional`
- This mainly affects presentation shell styling and canvas framing
- Controller update request allows setting this field, though current UI emphasis is on slide choice more than view-style toggling

### Files responsible for presentation/controller behavior
- `app/Http/Controllers/PresentationController.php`
- `app/Actions/Presentations/ResolvePresentationSession.php`
- `app/Actions/Presentations/UpdatePresentationSession.php`
- `app/Actions/Presentations/BuildPresentationState.php`
- `app/Models/PresentationSession.php`
- `resources/js/pages/Presentation/Viewer.vue`
- `resources/js/pages/Presentation/Controller.vue`
- `resources/js/components/presentation/PresentationCanvas.vue`

## Feature Inventory Summary
Detailed inventory is in `docs/feature_inventory.json`.

High-confidence implemented features:
- Session auth, registration, password reset, email verification, 2FA
- User management for super admins
- Private and shared templates
- Shared image asset library
- Slide CRUD and preview uploads
- Drag/drop and button-based reorder
- Public presentation link using per-user slug
- Tablet/controller UI
- Fabric-based editor publishing
- Presentation polling sync
- Per-object presentation animations

Partial or inferred features:
- Multiple project-based presentation sessions via `project` query parameter
- Alternate presentation display styles (`modern`, `traditional`)
- Manual slide creation without canvas payload
- Export options inside editor script beyond publish flow

Not present:
- Websocket realtime sync
- AI generation
- 3D preview
- Dedicated RBAC package

## Future-Readiness Analysis

### 1. 3D Preview
Fit:
- Reasonably feasible without rewriting the editor

Why:
- Slide/template payloads already serialize board composition in structured JSON
- The editor already exports canvas previews via `toDataURL`
- Presentation renderer already treats the payload as a renderable scene

Best insertion points:
- Add a “3D Preview” tab in the editor shell or slide detail pages
- Backend does not need major changes at first if 3D is purely client-side

Recommended integration approach:
1. Render current Fabric canvas to image/texture using existing preview export logic.
2. Mount a lightweight Three.js or `<model-viewer>`-style viewer beside the editor or in a drawer.
3. Map exported texture onto a simple board mesh.
4. Later, if deeper 3D semantics are needed, derive normalized placement metadata from Fabric objects.

Support level of current data:
- Good for texture-based preview
- Weak for semantic 3D element placement, because current payload is still 2D Fabric JSON

Main risks:
- The editor runtime lives in a monolithic public JS file, so deep integration there is harder than adding an adjacent preview surface
- No 3D package or rendering abstraction exists yet

### 2. AI-Assisted Layout Generation
Fit:
- Strong fit conceptually

Best opportunities:
- Generate starter templates from prompt + organization data
- Auto-place title, subtitle, logo, year columns, and name lists
- Auto-fit text sizing and spacing for honour board content
- Suggest color palettes and typography variants from organization branding

Best insertion points:
- New backend action/controller pair for AI layout generation
- Editor modal or pre-editor “Generate starting layout” step
- Template create flow and slide create flow are both good launch points

Useful existing inputs:
- Organization name / logo
- Template mode vs slide mode
- Desired orientation
- Existing Fabric object schema
- Slide name, duration, template choice

Needed AI outputs:
- Fabric-compatible JSON payload
- Optional metadata about layout assumptions
- Optional thumbnail preview

Main risks:
- Current editor code is imperative and monolithic, so inserting AI-driven object generation may be easier as a backend endpoint that returns payload JSON than as inline editor logic only
- No current service abstraction exists for third-party AI APIs

### 3. Realtime Sync
Fit:
- Cleanly addable, but not already present

Best insertion points:
- Presentation state updates already pass through one controller and one action
- `UpdatePresentationSession` is the natural point to dispatch an event
- Viewer/controller pages already isolate their state fetch logic, so they can be switched from polling to event subscription incrementally

Recommended migration path:
1. Keep current polling endpoints for fallback.
2. Add broadcasting event on presentation session update.
3. Subscribe viewer/controller to owner+project channel.
4. Update local state on push; keep polling as degraded fallback.

Readiness:
- Structurally decent
- Operationally not ready until broadcasting infrastructure is added

Main risks:
- Current viewer auto-advance writes state itself; concurrency rules will matter if multiple viewers/controllers are open
- No event or channel layer exists yet

## Risks, Limitations, And Tech Debt

### Monolithic editor asset
- `public/assets/editor/script.js` is large and imperative
- Harder to unit test and evolve than the rest of the Laravel/Vue codebase
- Future features that touch editor internals will likely be slower to implement safely

### Presentation timing is client-owned
- Auto-advance lives in the viewer browser
- If the active viewer closes or throttles, timing behavior may drift or stop
- There is no authoritative server timer

### Polling-only sync
- Live updates are delayed by poll interval
- More viewers/controllers increase redundant traffic
- No durable event history or push channel exists

### Business-rule drift from original brief
Observed implementation differs from the requested seeding/spec in a few places:
- Seeder currently creates one super admin and a single test user, not 3-5 normal users plus sample slides/images
- `UserPolicy` looks self-only, but super admin access actually depends on `Gate::before`
- Images are shared globally and manageable only by admins as intended, but editor access to the image library is open to all authenticated users through a dedicated controller

### Limited explicit abstraction for extension services
- No `app/Services` layer currently exists
- Future AI, 3D export, or realtime service code will need new insertion structure

### Mixed rendering patterns
- Most UI is modern Vue/Inertia
- Editor is a legacy standalone runtime injected into Vue
- This split is workable but should be understood before major editor work

### Controller/viewer concurrency is uncertain
Inferred uncertainty:
- The code supports multiple viewers/controllers by project key, but there is no locking or source precedence model
- Last write wins on `presentation_sessions`

## Recommended Next Feature Candidates
1. Add presentation broadcasting while keeping existing polling as fallback.
2. Add a lightweight 3D texture preview tab for slides/templates.
3. Add AI-generated starter layouts that return Fabric-compatible payload JSON.
4. Add clearer presentation session management UI if multiple `project_key` values are expected.
5. Refactor editor runtime incrementally into smaller modules before deep editor feature expansion.

## Risks / Uncertainties
- `public/assets/editor/script.js` is large enough that some secondary editor capabilities may exist beyond what was exhaustively documented here; where behavior was not directly exercised, I marked it by reading code rather than runtime verification.
- `selected_view` is persisted and consumed, but the current controller UI does not foreground switching it, so some intended UX may be incomplete or hidden.
- Some editor export/crop utilities appear implemented in the script bundle but are not surfaced by dedicated Laravel docs or tests, so they are treated as implemented editor affordances rather than formally productized modules.
