# Project: Honour Board Management Platform

## Mission
Build the management system around an already existing Fabric.js editor inside this Laravel 12 + Inertia.js + Vue 3 + Tailwind CSS project.

Do NOT rebuild authentication.
Do NOT rebuild the Fabric.js editor.
Build the surrounding backend + frontend modules and integrate them cleanly.

## Core stack
- Laravel 12
- Inertia.js
- Vue 3
- Tailwind CSS
- Existing Laravel starter kit auth

## Main product rules
There are only 2 user types:
- Super Admin
- Normal User

Use a simple boolean:
- `is_super_admin` on users table

Do not install a full RBAC package unless absolutely necessary.

## Main modules
1. Users / Profiles
2. Templates
3. Images / Assets
4. Slides
5. Editor integration endpoints

## Permission rules

### Super Admin
Can:
- manage all users
- manage all templates
- manage all slides
- manage all images/assets
- view everything

### Normal User
Can:
- manage only their own templates
- view global templates + their own private templates
- manage only their own slides
- not manage users
- not manage images/assets directly

## Important business rules

### Templates
- Super admin templates are global/shared
- Normal user templates are private
- Normal users can see:
    - all global templates
    - their own private templates
- Normal users must not see other users' private templates

### Images
- Only super admin can manage images
- Images are shared editor assets visible inside the Fabric.js editor

### Slides
- Slides are published outputs from the editor
- Every slide belongs to a user
- Normal users see only their own slides
- Super admin sees all slides
- Super admin slides page must use a unified all-slides view with filters, not a forced "select user first" flow

## Architecture rules
Follow Laravel best practices strictly.

### Backend
- thin controllers
- Form Requests for validation
- Policies for authorization
- service/action classes for business logic
- Eloquent relationships and scopes
- route model binding
- DB transactions where needed
- proper storage handling for uploads
- no fat controllers
- no duplicated logic

### Frontend
- Inertia pages for screens
- small reusable Vue 3 components
- Composition API
- Tailwind CSS
- modern admin UI patterns
- avoid giant page files

## Required models / entities
- User
- Template
- Image
- Slide

## Database expectations

### users table
Extend existing users table with:
- `is_super_admin` boolean default false
- `organisation_name` nullable if useful
- `logo_path` nullable if useful
- `is_active` boolean default true if useful

### templates table
Columns:
- id
- user_id nullable
- name
- description nullable
- thumbnail_path nullable
- template_payload json or longText
- is_global boolean default false
- order_column unsignedInteger
- timestamps
- softDeletes

### images table
Columns:
- id
- title
- file_path
- alt_text nullable
- order_column unsignedInteger
- timestamps
- softDeletes

### slides table
Columns:
- id
- user_id
- template_id nullable
- name
- duration unsignedInteger default 10
- order_column unsignedInteger
- preview_image_path nullable
- slide_payload json or longText nullable
- timestamps
- softDeletes

## Relationships
User:
- hasMany templates
- hasMany slides

Template:
- belongsTo user nullable
- hasMany slides if useful

Slide:
- belongsTo user
- belongsTo template nullable

## Ordering rules
Use `order_column`.

### Slides
- scope ordering per user
- new slide gets max(order_column) + 1 within that user scope
- implement drag-and-drop reorder

### Templates
- global templates can have their own scope
- private templates can be scoped by owner
- new template gets next order in proper scope

Prefer reusable reorder logic.

## Required policies
Create and use:
- UserPolicy
- TemplatePolicy
- ImagePolicy
- SlidePolicy

## Required Form Requests
Create and use:
- StoreUserRequest
- UpdateUserRequest
- StoreTemplateRequest
- UpdateTemplateRequest
- StoreImageRequest
- UpdateImageRequest
- StoreSlideRequest
- UpdateSlideRequest
- ReorderSlidesRequest
- PublishSlideRequest

## Required routes

### Users
- users.index
- users.create
- users.store
- users.edit
- users.update
- users.destroy

### Templates
- templates.index
- templates.create
- templates.store
- templates.edit
- templates.update
- templates.destroy
- templates.reorder

### Images
- images.index
- images.create
- images.store
- images.edit
- images.update
- images.destroy
- images.reorder

### Slides
- slides.index
- slides.create
- slides.store
- slides.edit
- slides.update
- slides.destroy
- slides.reorder

### Editor
- GET /editor/library/templates
- GET /editor/library/images
- POST /editor/publish
- PUT /editor/publish/{slide}

Use dedicated editor controllers.

## Frontend pages required
- Dashboard/Index.vue
- Users/Index.vue
- Users/Create.vue
- Users/Edit.vue
- Templates/Index.vue
- Templates/Create.vue
- Templates/Edit.vue
- Images/Index.vue
- Images/Create.vue
- Images/Edit.vue
- Slides/Index.vue
- Slides/Create.vue
- Slides/Edit.vue

## Reusable Vue components required
- AppSidebar.vue
- PageHeader.vue
- StatCard.vue
- DataTable.vue
- SearchInput.vue
- SelectFilter.vue
- ConfirmDialog.vue
- DrawerPanel.vue
- EmptyState.vue
- FileUploader.vue
- ImageGrid.vue
- TemplateCard.vue
- SlideCard.vue
- ReorderList.vue

## Sidebar rules
Super admin sees:
- Dashboard
- Profiles
- Slides
- Templates
- Images
- Tablet View

Normal user sees:
- Dashboard
- Slides
- Templates
- Tablet View

Hide Profiles and Images for normal users.

## UI direction
Follow the provided reference layout direction.

Color theme:
- linear-gradient(75.26deg, #baf8b7 -18.29%, #50c299 91.81%)
- #bef9c8
- #ffffff

Use:
- confirmation modal for destructive actions
- right-side drawer for preview/details
- toast notifications
- pagination
- skeleton loading
- empty states
- drag-and-drop where required

## File uploads
Use Laravel storage for:
- user logo/crest
- template thumbnail
- shared images/assets
- slide preview image

Store relative paths in DB.

## Seeders
Create:
- 1 super admin
- 3-5 normal users
- sample global templates
- sample private templates
- sample shared images
- sample slides

## Implementation order
Always work in this order:

### Phase 1
- inspect existing starter kit structure
- add is_super_admin
- create migrations
- create models and relationships
- create policies

### Phase 2
- users/profiles module

### Phase 3
- templates module with visibility rules

### Phase 4
- images module

### Phase 5
- slides module with drag-and-drop reorder

### Phase 6
- editor integration endpoints
- publish workflow
- templates/images library endpoints

### Phase 7
- seeders
- UI polish
- toasts
- drawers
- empty states
- cleanup/refactor

## Working style
Before editing:
- inspect existing codebase structure
- reuse starter kit patterns
- do not invent a totally different architecture

For each phase:
1. inspect relevant files
2. implement backend
3. implement frontend
4. run checks/tests/build where possible
5. summarize files created/modified
6. list assumptions
7. self-review against acceptance criteria

## Acceptance criteria
The task is complete only when:
- super admin can manage users
- super admin can manage shared images
- super admin can create global templates
- normal user can create private templates
- normal user sees only global templates + own templates
- editor can load allowed templates
- editor can load shared images
- editor publish creates/updates slides
- normal user sees only own slides
- super admin sees all slides in one unified filtered view
- slides reorder works
- policies are enforced
- code is modular and maintainable

## Do not
- do not rebuild auth
- do not rebuild editor
- do not put business logic in Vue pages
- do not create giant controllers
- do not hardcode permissions only in frontend
- do not skip policies
- do not duplicate validation logic
