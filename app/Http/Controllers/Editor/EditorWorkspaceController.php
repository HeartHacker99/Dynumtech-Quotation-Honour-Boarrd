<?php

namespace App\Http\Controllers\Editor;

use App\Http\Controllers\Controller;
use App\Models\DeliveryOption;
use App\Models\ExportSetting;
use App\Models\Slide;
use App\Models\Template;
use App\Models\TemplateAiSetting;
use App\Models\User;
use App\Support\Pricing\BoardFinishPricing;
use App\Support\Storage\PublicAssetStorage;
use App\Support\Templates\TemplateCategorySchema;
use App\Support\Templates\ProductTemplateSchemaValidator;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;

class EditorWorkspaceController extends Controller
{
    public function __construct(
        protected PublicAssetStorage $publicAssetStorage,
        protected TemplateCategorySchema $templateCategorySchema,
        protected ProductTemplateSchemaValidator $productTemplateSchemaValidator,
    ) {}

    public function publicIndex(Request $request): InertiaResponse
    {
        return Inertia::render('Editor/Index', [
            'slideId' => null,
            'editorConfig' => $this->buildPublicEditorConfig($request),
        ]);
    }

    public function index(Request $request): InertiaResponse
    {
        $slideId = $request->filled('slide')
            ? $request->integer('slide')
            : null;

        if (! $slideId) {
            return Inertia::render('Editor/Index', [
                'slideId' => null,
                'editorConfig' => $this->buildPublicEditorConfig($request),
            ]);
        }

        $slide = $slideId
            ? Slide::query()
                ->with([
                    'template:id,name,category_id,template_type,editor_mode,template_payload,category_data,editable_zones,template_schema,product_options',
                    'template.category:id,slug,name',
                    'user:id,name',
                ])
                ->visibleTo($request->user())
                ->findOrFail($slideId)
            : null;

        return Inertia::render('Editor/Index', [
            'slideId' => $slideId,
            'editorConfig' => $this->buildSlideEditorConfig($request, $slide),
        ]);
    }

    public function createTemplate(Request $request): InertiaResponse
    {
        $this->authorize('create', Template::class);

        return Inertia::render('Editor/Index', [
            'slideId' => null,
            'editorConfig' => $this->buildTemplateEditorConfig($request),
        ]);
    }

    public function editTemplate(Request $request, Template $template): InertiaResponse
    {
        $this->authorize('update', $template);

        return Inertia::render('Editor/Index', [
            'slideId' => null,
            'editorConfig' => $this->buildTemplateEditorConfig($request, $template),
        ]);
    }

    public function workspace(Request $request): RedirectResponse
    {
        return redirect()->route('quote-editor.index');
    }

    private function buildBaseEditorConfig(Request $request, string $mode = 'slide', ?User $user = null): array
    {
        $currentUser = $user ?? $request->user();
        $editorAssetBase = '/assets/editor';
        $aiSettings = TemplateAiSetting::current();
        $templateCategories = $mode === 'public'
            ? $this->publicTemplateCategories()
            : $this->templateCategorySchema->definitions();
        $draftCategoryId = $request->integer('category_id') ?: null;
        $draftCategorySlug = $this->templateCategorySchema->resolveCategorySlug($draftCategoryId);
        $draftCategoryDefinition = $this->templateCategorySchema->definitionForSlug($draftCategorySlug);
        $decodeDraftArray = static function (mixed $value): array {
            if (is_string($value)) {
                $decoded = json_decode($value, true);

                return is_array($decoded) ? $decoded : [];
            }

            return is_array($value) ? $value : [];
        };
        $assetVersion = fn (string $relativePath): string => (string) (is_file(public_path($relativePath))
            ? filemtime(public_path($relativePath))
            : now()->timestamp);
        $versionedAssetUrl = fn (string $relativePath): string => asset($relativePath).'?v='.$assetVersion($relativePath);

        return [
            'mode' => $mode,
            'csrfToken' => csrf_token(),
            'templateLibraryUrl' => $mode === 'public'
                ? route('quote-editor.library.templates', ['category_slug' => 'honour-boards'])
                : route('editor.library.templates', ['category_slug' => 'honour-boards']),
            'templateCategories' => $templateCategories,
            'imageLibraryUrl' => $mode === 'public' ? null : route('editor.library.images'),
            'publishStoreUrl' => route('editor.publish.store'),
            'publishUpdateBaseUrl' => url('/editor/publish'),
            'aiPlanUrl' => $aiSettings->enabled ? route('editor.ai.plan') : null,
            'templateStoreUrl' => route('editor.templates.store'),
            'templateUpdateBaseUrl' => url('/editor/templates'),
            'slidesIndexUrl' => route('slides.index'),
            'templatesIndexUrl' => route('templates.index'),
            'panelReturnUrl' => $mode === 'public' ? null : route('slides.index'),
            'logoutUrl' => $mode === 'public' ? null : route('logout'),
            'assetBaseUrl' => $editorAssetBase,
            'logoUrl' => $editorAssetBase.'/logo-transparent.png',
            'logoHref' => $mode === 'public' ? route('quote-editor.index') : route('dashboard'),
            'stylesUrl' => $versionedAssetUrl('assets/editor/style.css'),
            'scriptUrl' => $versionedAssetUrl('assets/editor/runtime.js'),
            'prototypeScriptUrls' => [
                $versionedAssetUrl('assets/newEditor/templates.js'),
                $versionedAssetUrl('assets/newEditor/templates-traditional.js'),
                $versionedAssetUrl('assets/newEditor/templates-budget.js'),
                $versionedAssetUrl('assets/newEditor/templates-glass.js'),
            ],
            'fallbackTemplateThumbnail' => $editorAssetBase.'/logo-transparent.png',
            'publishButtonLabel' => $mode === 'public' ? 'PDF' : 'Publish',
            'quoteExportUrl' => $mode === 'public' ? route('quote-editor.export.pdf') : null,
            'deliveryOptions' => DeliveryOption::query()
                ->ordered()
                ->where('is_active', true)
                ->get(['id', 'name', 'distance_label', 'description', 'price'])
                ->map(fn (DeliveryOption $deliveryOption): array => [
                    'id' => $deliveryOption->id,
                    'name' => $deliveryOption->name,
                    'distance_label' => $deliveryOption->distance_label,
                    'description' => $deliveryOption->description,
                    'price' => (float) $deliveryOption->price,
                ])
                ->all(),
            'exportSettings' => $this->exportSettingsPayload(),
            'currentUser' => $currentUser ? [
                'id' => $currentUser->id,
                'name' => $currentUser->name,
                'is_super_admin' => $currentUser->is_super_admin,
            ] : null,
            'draftTemplate' => [
                'name' => trim((string) $request->string('name')),
                'description' => trim((string) $request->string('description')),
                'category_id' => $draftCategoryId,
                'category_slug' => $draftCategorySlug,
                'category_name' => $draftCategoryDefinition['name'] ?? null,
                'board_type_key' => $request->string('board_type_key')->toString() ?: null,
                'board_style_key' => $request->string('board_style_key')->toString() ?: null,
                'board_size_key' => $request->string('board_size_key')->toString() ?: null,
                'default_finish_key' => $request->string('default_finish_key')->toString() ?: null,
                'template_type' => $request->string('template_type')->toString() ?: null,
                'editor_mode' => $request->string('editor_mode')->toString() ?: null,
                'visibility' => $request->string('visibility')->toString() ?: null,
                'readiness_status' => $request->string('readiness_status')->toString() ?: null,
                'width_mm' => $request->integer('width_mm') ?: null,
                'height_mm' => $request->integer('height_mm') ?: null,
                'variant_size_key' => $request->string('variant_size_key')->toString() ?: null,
                'variant_size_label' => $request->string('variant_size_label')->toString() ?: null,
                'price' => $request->input('price'),
                'price_on_application' => $request->boolean('price_on_application'),
                'category_data' => $decodeDraftArray($request->input('category_data')),
                'product_options' => $decodeDraftArray($request->input('product_options')),
                'template_schema' => $decodeDraftArray($request->input('template_schema')),
                'editable_zones' => $decodeDraftArray($request->input('editable_zones')),
            ],
            'initialTemplate' => null,
            'initialSlide' => null,
        ];
    }

    private function buildSlideEditorConfig(Request $request, ?Slide $slide): array
    {
        return array_merge($this->buildBaseEditorConfig($request, 'slide'), [
            'mode' => 'slide',
            'panelReturnUrl' => route('slides.index'),
            'publishButtonLabel' => 'Publish',
            'initialSlide' => $slide ? [
                'id' => $slide->id,
                'name' => $slide->name,
                'duration' => $slide->duration,
                'template_id' => $slide->template_id,
                'template_name' => $slide->template?->name,
                'template_category_slug' => $slide->template?->category?->slug,
                'template' => $slide->template ? [
                    'id' => $slide->template->id,
                    'name' => $slide->template->name,
                    'category_slug' => $slide->template->category?->slug,
                    'category_name' => $slide->template->category?->name,
                    'template_payload' => $slide->template->template_payload,
                    'category_data' => $slide->template->category_data,
                    'template_type' => $slide->template->template_type,
                    'editor_mode' => $slide->template->editor_mode,
                    'editable_zones' => $slide->template->editable_zones,
                    'template_schema' => $slide->template->template_schema,
                    'product_options' => $slide->template->product_options,
                ] : null,
                'preview_image_url' => $this->publicAssetStorage->url($slide->preview_image_path),
                'slide_payload' => $slide->slide_payload,
                'quote_payload' => $slide->quote_payload,
            ] : null,
        ]);
    }

    private function buildTemplateEditorConfig(Request $request, ?Template $template = null): array
    {
        $baseEditorConfig = $this->buildBaseEditorConfig($request, 'template');
        $draftName = trim((string) $request->string('name'));
        $draftDescription = trim((string) $request->string('description'));
        $templateCategorySlug = $template?->category?->slug
            ?? $this->templateCategorySchema->resolveCategorySlug($template?->category_id);
        $isHonourBoardsCategory = $templateCategorySlug === TemplateCategorySchema::DEFAULT_CATEGORY_SLUG;

        return array_merge($baseEditorConfig, [
            'mode' => 'template',
            'panelReturnUrl' => route('templates.index'),
            'publishButtonLabel' => 'Save template',
            'draftTemplate' => array_merge(
                is_array($baseEditorConfig['draftTemplate'] ?? null)
                    ? $baseEditorConfig['draftTemplate']
                    : [],
                [
                    'name' => $draftName !== '' ? $draftName : ($template?->name ?? ''),
                    'description' => $draftDescription !== '' ? $draftDescription : ($template?->description ?? ''),
                    'category_id' => $request->integer('category_id') ?: ($template?->category_id ?? null),
                ],
            ),
            'initialTemplate' => $template ? [
                'id' => $template->id,
                'name' => $template->name,
                'description' => $template->description,
                'is_global' => $template->is_global,
                'category_id' => $template->category_id,
                'category_name' => $template->category?->name,
                'category_slug' => $template->category?->slug,
                'updated_at' => $template->updated_at?->toIso8601String(),
                'thumbnail_url' => $template->thumbnailUrl(),
                'template_payload' => $template->template_payload,
                'board_type_key' => $isHonourBoardsCategory ? $template->board_type_key : null,
                'board_style_key' => $isHonourBoardsCategory ? $template->board_style_key : null,
                'board_size_key' => $isHonourBoardsCategory ? $template->board_size_key : null,
                'category_data' => $template->category_data,
                'template_type' => $template->template_type,
                'editor_mode' => $template->editor_mode,
                'visibility' => $template->visibility,
                'readiness_status' => $template->readiness_status,
                'is_active' => $template->is_active,
                'editable_zones' => $template->editable_zones,
                'template_schema' => $template->template_schema,
                'product_options' => $template->product_options,
                'width_mm' => $template->width_mm,
                'height_mm' => $template->height_mm,
                'variant_size_key' => $template->variant_size_key,
                'variant_size_label' => $template->variant_size_label,
                'default_finish_key' => $isHonourBoardsCategory ? $template->default_finish_key : null,
                'price' => $template->price !== null ? (float) $template->price : null,
                'price_on_application' => $template->price_on_application,
                'category_id' => $template->category_id,
                'pricing_data' => ExportSetting::current()->applyOptionalExtraPricingToPricingData(
                    is_array($template->pricing_data) ? $template->pricing_data : [],
                ),
            ] : null,
            'initialTemplateId' => $template?->id,
        ]);
    }

    private function buildPublicEditorConfig(Request $request): array
    {
        return array_merge($this->buildBaseEditorConfig($request, 'public'), [
            'mode' => 'public',
            'publishStoreUrl' => null,
            'publishUpdateBaseUrl' => null,
            'templateStoreUrl' => null,
            'templateUpdateBaseUrl' => null,
            'slidesIndexUrl' => null,
            'templatesIndexUrl' => null,
            'panelReturnUrl' => null,
            'logoutUrl' => null,
        ]);
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    private function publicTemplateCategories(): array
    {
        $definitions = $this->templateCategorySchema->definitions();
        $categories = [];

        foreach (['honour-boards', 'medals', 'plaque', 'trophies', 'awards'] as $slug) {
            if (! isset($definitions[$slug])) {
                continue;
            }

            $hasRenderableTemplate = Template::query()
                ->publiclyVisible()
                ->where('is_global', true)
                ->forCategorySlug($slug)
                ->get()
                ->contains(fn (Template $template): bool =>
                    $slug === TemplateCategorySchema::DEFAULT_CATEGORY_SLUG ||
                    $this->productTemplateSchemaValidator->validateProductionTemplate(
                        (string) $template->template_type,
                        $template->template_schema,
                        $template->editable_zones,
                        $template->template_payload,
                    ) === []
                );

            if (! $hasRenderableTemplate) {
                continue;
            }

            $categories[$slug] = $definitions[$slug];
        }

        return $categories;
    }

    private function exportSettingsPayload(): array
    {
        $settings = ExportSetting::current();

        return [
            'quote_title' => $settings->quote_title,
            'quote_subtitle' => $settings->quote_subtitle,
            'pdf_title' => $settings->pdf_title,
            'pdf_subtitle' => $settings->pdf_subtitle,
            'quote_footer' => $settings->quote_footer,
            'quote_logo_url' => $settings->logoUrl(),
            'watermark_enabled' => $settings->watermark_enabled,
            'watermark_text_enabled' => $settings->watermark_text_enabled,
            'watermark_logo_enabled' => $settings->watermark_logo_enabled,
            'watermark_text' => $settings->watermark_text,
            'watermark_rows' => $settings->watermark_rows,
            'watermark_columns' => $settings->watermark_columns,
            'watermark_opacity' => $settings->watermark_opacity,
            'watermark_rotation' => $settings->watermark_rotation,
            'watermark_font_size' => $settings->watermark_font_size,
            'watermark_include_in_editor' => $settings->watermark_include_in_editor,
            'watermark_include_in_exports' => $settings->watermark_include_in_exports,
            'optional_extras' => $settings->optionalExtraPricingForEditor(),
            'finishPricing' => $this->finishPricingPayload($settings),
        ];
    }

    private function finishPricingPayload(ExportSetting $settings): array
    {
        $optionalExtras = $settings->optionalExtraPricingForEditor();

        return collect((new BoardFinishPricing())->definitions())
            ->map(function (array $definition, string $finishKey) use ($optionalExtras): array {
                $editorKey = $definition['editor_key'] ?? null;
                $extra = is_string($editorKey) ? ($optionalExtras[$editorKey] ?? []) : [];

                return array_filter([
                    'key' => $finishKey,
                    'label' => $definition['label'] ?? $finishKey,
                    'price' => $definition['included'] ?? false ? 0.0 : round((float) ($extra['price'] ?? 0), 2),
                    'active' => true,
                    'included' => (bool) ($definition['included'] ?? false),
                ], static fn (mixed $value): bool => $value !== null);
            })
            ->values()
            ->all();
    }
}
