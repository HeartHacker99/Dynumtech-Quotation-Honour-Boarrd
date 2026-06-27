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
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;

class EditorWorkspaceController extends Controller
{
    public function __construct(
        protected PublicAssetStorage $publicAssetStorage,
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
                ->with(['template:id,name', 'user:id,name'])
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
        $assetVersion = fn (string $relativePath): string => (string) (is_file(public_path($relativePath))
            ? filemtime(public_path($relativePath))
            : now()->timestamp);
        $versionedAssetUrl = fn (string $relativePath): string => asset($relativePath).'?v='.$assetVersion($relativePath);

        return [
            'mode' => $mode,
            'csrfToken' => csrf_token(),
            'templateLibraryUrl' => $mode === 'public'
                ? route('quote-editor.library.templates')
                : route('editor.library.templates'),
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
                'preview_image_url' => $this->publicAssetStorage->url($slide->preview_image_path),
                'slide_payload' => $slide->slide_payload,
                'quote_payload' => $slide->quote_payload,
            ] : null,
        ]);
    }

    private function buildTemplateEditorConfig(Request $request, ?Template $template = null): array
    {
        $draftName = trim((string) $request->string('name'));
        $draftDescription = trim((string) $request->string('description'));

        return array_merge($this->buildBaseEditorConfig($request, 'template'), [
            'mode' => 'template',
            'panelReturnUrl' => route('templates.index'),
            'publishButtonLabel' => 'Save template',
            'draftTemplate' => [
                'name' => $draftName !== '' ? $draftName : ($template?->name ?? ''),
                'description' => $draftDescription !== '' ? $draftDescription : ($template?->description ?? ''),
            ],
            'initialTemplate' => $template ? [
                'id' => $template->id,
                'name' => $template->name,
                'description' => $template->description,
                'is_global' => $template->is_global,
                'updated_at' => $template->updated_at?->toIso8601String(),
                'thumbnail_url' => $template->thumbnailUrl(),
                'template_payload' => $template->template_payload,
                'board_type_key' => $template->board_type_key,
                'board_style_key' => $template->board_style_key,
                'board_size_key' => $template->board_size_key,
                'default_finish_key' => $template->default_finish_key,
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
