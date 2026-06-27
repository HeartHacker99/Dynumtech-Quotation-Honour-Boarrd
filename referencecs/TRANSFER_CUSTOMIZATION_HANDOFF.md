# TRANSFER CUSTOMIZATION HANDOFF

## 1. Overview

This project implemented a cohesive customization and help/onboarding system on top of an existing Laravel + Inertia + Vue application. The work was a UX/UI upgrade, not a rewrite.

### Settings / customization UX cleanup

The customization/settings experience was reworked to be easier for non-technical users:

- settings navigation was restyled so each item clearly reads as an interactive tab
- branding, theme presets, color controls, layout, and language were grouped into clearer sections
- destructive actions like `Remove` were converted into obvious destructive buttons
- large ambiguous controls were replaced with clearer card/button-style affordances
- helper copy was added near sections where it was genuinely useful
- dark mode styling was softened to reduce harsh/flashy contrast

### Branding / logo / favicon handling

Branding controls support:

- workspace brand name
- uploaded logo
- uploaded favicon
- show brand name beside logo or logo-only mode

Branding uploads continue to use the existing save flow. No automatic persistence was added for file uploads.

### Default theme presets

The preset set was expanded from 7 to 9 total presets. Existing presets were preserved and 2 more were added:

- `Linen`
- `Slate`

Preset descriptions were rewritten to be clearer for client-facing use.

### Whole-app temporary live preview

The major architecture change was adding a temporary draft customization layer. While editing customization:

- draft theme/layout/brand-name changes are applied live across the real app shell/pages
- changes are temporary and session-local
- they are not persisted until the user explicitly saves

The local oversized preview block was reduced to a compact status/helper area because the real app became the primary preview surface.

### Saved vs draft customization model

Two states now exist:

- saved customization: the persisted customization loaded from server props
- draft customization: a temporary in-memory client-side customization used while editing

The app resolves the effective customization as:

`effectiveCustomization = draftCustomization ?? savedCustomization`

### Sticky save / discard action bar

The customization page now includes a sticky action bar near the top with:

- save customization
- discard changes
- unsaved/live-preview state indicator
- explanatory message that the user is previewing unsaved changes

### Onboarding persistence

First-time onboarding was added and persisted on the user record via `onboarding_completed_at`.

Behavior:

- onboarding can be completed or skipped
- once completed/skipped, it should not keep reappearing
- help remains accessible later through the shared help entry point

### Contextual help system

The original large inline tips blocks were replaced with a shared contextual help system:

- page-specific help content is selected centrally from a help registry
- help content includes:
  - what this page does
  - what to do first
  - important tips
  - common mistakes
  - optional full guide entry

### Floating help / info button

Help now opens from a fixed bottom-right floating action button (FAB):

- fixed across the app shell
- uses a subtle one-time discovery pulse
- stops animating after first open/dismiss
- supports mobile and desktop

### Help drawer / content architecture

The help UI uses:

- one shared floating button
- one shared sheet/drawer component
- one shared help registry keyed by page component name
- one shared composable to resolve:
  - current article
  - full article list
  - onboarding steps

### Dynamic logo behavior and fallback text

Static logo dependency was removed from the shared logo icon component.

Current behavior:

- if a dynamic logo has been uploaded, use it
- if not, fallback to brand text
- default fallback brand text is `Dynumtech`

This was applied in a shared logo component so all places using that component stay in sync.

---

## 2. Final Behavior

The final intended behavior is:

### Customization / draft preview

- changing customization colors updates the real app immediately
- the app shell/pages use the temporary draft appearance during editing
- draft customization exists only in current client memory
- if the user refreshes before saving, draft changes disappear and the saved customization returns
- saving persists customization through the existing backend update flow
- discarding resets the form and the app back to saved customization

### Scope of temporary preview

Temporary preview is intentionally session-local:

- no DB write on every change
- no file/config write on every change
- no cross-user leakage
- no cross-session persistence

### Help behavior

- help opens from a fixed bottom-right floating button
- help content is selected for the current page
- the help drawer contains:
  - what this page does
  - what to do first
  - important tips
  - common mistakes
  - optional full guide view

### Onboarding behavior

- onboarding can be replayed manually from help
- onboarding completion/dismissal is persisted
- onboarding should not repeat endlessly after completion/dismissal

### Branding behavior

- logo is dynamic if uploaded
- brand text fallback is `Dynumtech`
- favicon remains part of saved customization
- branding uploads still persist only through explicit save

---

## 3. Architecture

### Saved customization source

Saved customization comes from backend shared Inertia props.

Primary server-side flow:

- `CustomizationManager::resolveForUser()` builds the customization object
- `HandleInertiaRequests::share()` exposes it on `page.props.customization`

Saved customization includes:

- brand name
- logo URL
- favicon URL
- show brand name flag
- layout mode
- theme preset
- resolved theme tokens
- generated CSS variable string
- language metadata
- preset definitions

### Draft customization source

Draft customization lives in frontend memory only.

Implementation:

- module-level `shallowRef` in `resources/js/composables/useAppCustomization.ts`

Important:

- it is not persisted to DB
- it is not stored in localStorage/sessionStorage
- it disappears on full page refresh

### Effective customization resolution

`useAppCustomization()` now resolves:

- `savedCustomization` from `page.props.customization`
- `draftCustomization` from the module-level draft ref
- `customization` as `draftCustomization ?? savedCustomization`

Any component using `useAppCustomization()` automatically sees the draft when present.

### CSS variables / theme tokens application

The app already used CSS custom properties for theme tokens. That system was extended rather than replaced.

Core behavior:

- `buildCustomizationThemeCss(theme)` builds a CSS string for light and dark token sets
- `applyCustomizationDocumentState(customization)` writes that CSS string into a style tag in the document head
- document state also updates:
  - `lang`
  - `dir`
  - `data-app-name`
  - `data-layout-mode`
  - favicon / touch icon links

This means live draft preview works by re-applying CSS custom properties at the document level.

### Customization page draft flow

On the customization page:

- form state is initialized from `draftCustomization ?? savedCustomization`
- form changes are serialized into a snapshot
- if current snapshot differs from saved snapshot:
  - build draft customization object
  - call `setDraftCustomization(...)`
- if current snapshot matches saved snapshot:
  - call `clearDraftCustomization(savedCustomization)`

### Help article selection

Help articles are selected by page/component identifier.

Implementation:

- `pageHelpArticles` registry in `resources/js/lib/help.ts`
- keys match Inertia component names such as:
  - `Dashboard`
  - `Users/Index`
  - `Templates/Index`
  - `Slides/Index`
  - `Images/Index`
  - `settings/Customization`

`useHelpCenter()` reads `usePage().component` and resolves the current article from that key.

### Onboarding persistence

Onboarding persistence is backend-backed.

Implementation:

- user column: `onboarding_completed_at`
- request: `UpdateOnboardingRequest`
- controller: `OnboardingController`
- route: `PATCH /settings/onboarding`

Frontend behavior:

- onboarding dialog checks whether current user has `onboarding_completed_at`
- if not completed, onboarding may auto-open
- once completed/skipped, the controller writes the timestamp

### Floating help discovery state

The floating help button uses lightweight client-side discovery state.

Implementation:

- `localStorage` key in `HelpCenterSheet.vue`
- initial one-time discovery pulse shown when user has not yet opened help
- after first open, the flag is stored and animation stops

This discovery state is not server-persisted.

---

## 4. Exact Files

Below are the exact files involved and what each one does.

### Backend / shared data / persistence

- `app/Support/Customization/CustomizationManager.php`
  - builds saved customization payload for the current user
  - resolves logo URL, favicon URL, brand name, theme preset, theme tokens, theme CSS
  - default fallback brand name is `Dynumtech`

- `app/Http/Middleware/HandleInertiaRequests.php`
  - shares `customization` and `auth.user` into Inertia page props
  - includes onboarding-related user fields

- `app/Models/User.php`
  - includes `onboarding_completed_at` cast/fillable support

- `app/Http/Requests/Settings/UpdateOnboardingRequest.php`
  - validates onboarding completion updates

- `app/Http/Controllers/Settings/OnboardingController.php`
  - persists onboarding completion/dismissal

- `routes/settings.php`
  - defines onboarding update route
  - continues to define customization routes

- `database/migrations/2026_04_10_160000_add_onboarding_completed_at_to_users_table.php`
  - adds onboarding completion persistence

### Theme config / preset definitions

- `config/customization.php`
  - source of supported locales
  - theme token defaults
  - preset definitions
  - includes 9 total presets after expansion

### Frontend customization state / draft preview

- `resources/js/composables/useAppCustomization.ts`
  - central customization composable
  - stores module-level draft customization
  - resolves effective customization
  - applies document-level customization state
  - contains:
    - `buildCustomizationThemeCss`
    - `setDraftCustomization`
    - `clearDraftCustomization`

- `resources/js/app.ts`
  - applies initial customization on app boot

### Customization page

- `resources/js/pages/settings/Customization.vue`
  - main customization editor
  - maintains form state
  - creates and clears draft customization
  - sticky save/discard action bar
  - unsaved change detection
  - unload/navigation warning
  - compact live preview status panel

### Branding / logo consumers

- `resources/js/components/AppLogo.vue`
  - uses effective customization via `useAppCustomization()`
  - renders dynamic logo or fallback icon/text

- `resources/js/components/AppLogoIcon.vue`
  - no longer depends on hardcoded static file
  - renders uploaded logo when available
  - otherwise falls back to `Dynumtech`

### Help system / onboarding / contextual guidance

- `resources/js/lib/help.ts`
  - centralized help article registry
  - help article structure
  - onboarding step definitions

- `resources/js/composables/useHelpCenter.ts`
  - resolves current help article from active page component
  - exposes article list
  - exposes onboarding state and actions

- `resources/js/components/help/HelpCenterSheet.vue`
  - floating bottom-right help button
  - one-time discovery pulse
  - contextual help drawer/modal content
  - optional full-guide expansion

- `resources/js/components/help/OnboardingTourDialog.vue`
  - onboarding / product tour dialog
  - replayable from help

### App shell integration

- `resources/js/layouts/AppLayout.vue`
  - mounts shared help sheet and onboarding dialog

- `resources/js/components/AppHeaderControls.vue`
  - previously hosted help entry
  - now no longer contains the main help trigger after FAB move

### Layout / settings navigation / styling

- `resources/js/layouts/settings/Layout.vue`
  - improved settings-side navigation/tab affordance

- `resources/js/components/FileUploader.vue`
  - improved upload affordance
  - explicit choose/replace/remove actions

- `resources/css/app.css`
  - theme-aware utility classes
  - softer dark mode tuning
  - help FAB styling and one-time discovery animation
  - settings tabs / choice card / upload styling

### Pages from which large inline page tips were removed

- `resources/js/pages/Dashboard.vue`
- `resources/js/pages/Users/Index.vue`
- `resources/js/pages/Templates/Index.vue`
- `resources/js/pages/Slides/Index.vue`
- `resources/js/pages/Images/Index.vue`
- `resources/js/pages/settings/Customization.vue`

### Deleted help UI file

- `resources/js/components/help/PageTipsPanel.vue`
  - obsolete after moving to floating contextual help

---

## 5. Reusable Pieces

### Reusable as-is or near as-is

- help system shell
  - `HelpCenterSheet.vue`
  - floating button + drawer approach

- help registry structure
  - `pageHelpArticles` in `help.ts`
  - centralized per-page content model

- onboarding dialog pattern
  - `OnboardingTourDialog.vue`
  - replayable from help

- floating help FAB pattern
  - fixed bottom-right button
  - one-time pulse logic
  - `localStorage` discovery flag

- draft customization composable/store pattern
  - module-level draft ref in `useAppCustomization.ts`
  - effective customization resolution

- sticky customization action bar pattern
  - unsaved indicator
  - save/discard actions
  - session-only preview explanation

### Must be adapted

- route/page article mappings
  - `pageHelpArticles` keys depend on actual Inertia page component names in target project

- page-specific help copy
  - article descriptions, first steps, tips, mistakes should match target workflows

- file paths
  - target project may not use the same paths/names/layouts

- branding/storage conventions
  - target project may store logo/favicon differently
  - URL derivation may differ

- theme token names
  - if target project uses different CSS variable names or token structure, adapt `buildCustomizationThemeCss`

- layout structure
  - floating help placement may need adjustment depending on target shell/header/sidebar

- onboarding persistence
  - target project may already have a different user preference persistence model

---

## 6. Target Project Porting Notes

Warnings for the next Codex thread:

- do not blindly copy route names from this project
- do not assume the target repo has identical Inertia page component names
- do not assume the target repo has the same customization object shape
- do not overwrite existing target workflows
- do not replace target theming if it already has a working centralized theme layer
- port the architecture and UX behavior, not this project’s business logic
- inspect the target repo first:
  - current settings/customization page
  - current theme application method
  - branding/logo/favicon persistence
  - shared layouts
  - help/onboarding if any already exists
- preserve existing target functionality and save/load behavior
- do not copy help content verbatim unless the target project has the same pages and responsibilities
- if the target project already persists temporary UI state differently, integrate with that system rather than duplicating state stores

---

## 7. Code Contracts / Data Shapes

### Customization object

This project expects a customization object shaped approximately like:

```ts
type ThemeTokenKey =
  | 'primary'
  | 'secondary'
  | 'accent'
  | 'background'
  | 'surface'
  | 'text'
  | 'muted_text'
  | 'border'
  | 'ring'
  | 'sidebar'
  | 'topbar';

type ThemeMode = 'light' | 'dark';
type LayoutMode = 'sidebar' | 'header';

type ThemeTokenSet = Record<ThemeTokenKey, string>;
type ThemeConfig = Record<ThemeMode, ThemeTokenSet>;

type CustomizationPreset = {
  label: string;
  description: string;
  tokens: Partial<ThemeConfig>;
};

type LocaleOption = {
  label: string;
  native_label: string;
  rtl: boolean;
};

type Customization = {
  brandName: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  showBrandName: boolean;
  layoutMode: LayoutMode;
  themePreset: string;
  theme: ThemeConfig;
  themeCss: string;
  presets: Record<string, CustomizationPreset>;
  language: {
    current?: string;
    default: string;
    fallback: string;
    available: Record<string, LocaleOption>;
    isRtl: boolean;
  };
};
```

### logoUrl / favicon handling

Expected behavior:

- `logoUrl` is a fully resolved browser-usable URL or `null`
- `faviconUrl` is a fully resolved browser-usable URL or `null`
- `applyCustomizationDocumentState()` updates favicon link tags from these values
- `AppLogoIcon.vue` and `AppLogo.vue` consume `logoUrl`

### Help article structure

The current help registry uses:

```ts
type HelpArticle = {
  title: string;
  summary: string;
  description: string;
  firstSteps: string[];
  tips: string[];
  commonMistakes: string[];
  guideLabel?: string;
};
```

Registry contract:

- key is the active Inertia page component name
- value is the page-specific article

### Onboarding state

Backend persistence:

```php
users.onboarding_completed_at: timestamp|null
```

Frontend expectation:

- `auth.user.onboarding_completed_at` available in shared page props
- missing/null means onboarding can show
- non-null means onboarding is already completed/dismissed

### Draft customization state

Frontend draft contract:

```ts
const draftCustomization = shallowRef<Customization | null>(null);
```

Rules:

- draft exists only in runtime memory
- draft is not persisted automatically
- effective customization uses draft when present
- clearing draft should restore saved customization immediately

---

## 8. QA Checklist

Use this checklist after porting into the target project.

### Customization / theme preview

- changing theme colors updates the real app shell immediately
- draft preview applies across relevant pages/layout surfaces, not only a local preview box
- refreshing without saving reverts to the saved theme
- saving persists the current customization correctly
- discarding restores the saved appearance immediately
- draft preview does not leak across users
- draft preview does not persist across browser refresh unless saved

### Branding

- uploaded logo renders in shared logo locations
- if no logo exists, fallback text is shown
- default fallback brand text is correct for target project
- favicon updates still work through the existing save flow

### Help system

- floating bottom-right help button appears on desktop
- floating bottom-right help button is usable on mobile
- help button does not cover critical page controls
- one-time discovery pulse stops after first open
- contextual help matches the current page
- current page drawer content shows:
  - what this page does
  - what to do first
  - important tips
  - common mistakes
- optional full guide view opens and closes correctly

### Onboarding

- onboarding appears for eligible first-time users
- onboarding can be skipped or completed
- onboarding does not repeat endlessly after completion/dismissal
- onboarding can still be replayed manually from help

### UX / safety

- sticky save/discard action bar remains visible while scrolling customization page
- unsaved/live-preview messaging is visible and understandable
- leave-page warning appears only when there are unsaved customization changes
- leave-page warning does not block intentional save flow
- no existing save/load behavior was broken
- no unrelated pages were visually broken by the shared help FAB or theme changes

---

## Final Instruction To Next Codex Thread

Inspect the target project first. Do not copy files blindly.

Port these concepts in order:

1. understand target customization data shape and theme application path
2. add draft-vs-saved customization resolution
3. hook whole-app preview into the target theme system
4. add sticky customization action bar with save/discard
5. add onboarding persistence if missing
6. add shared help registry + contextual help drawer
7. add floating help FAB with one-time discovery pulse
8. adapt help content and mappings to target pages

Do not port business assumptions. Port the UX behavior and architecture.
