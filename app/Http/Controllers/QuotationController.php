<?php

namespace App\Http\Controllers;

use App\Actions\Quotations\UpsertQuotation;
use App\Http\Requests\StoreQuotationRequest;
use App\Http\Requests\UpdateQuotationRequest;
use App\Models\DeliveryOption;
use App\Models\ExportSetting;
use App\Models\Quotation;
use App\Models\Template;
use Illuminate\Http\RedirectResponse;
use App\Support\Quotations\QuotationAssetResolver;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class QuotationController extends Controller
{
    public function index(): Response
    {
        $this->authorize('viewAny', Quotation::class);

        $quotations = Quotation::query()
            ->with(['template:id,name', 'deliveryOption:id,name'])
            ->latest()
            ->paginate(12)
            ->through(fn (Quotation $quotation): array => [
                'id' => $quotation->id,
                'customer_name' => $quotation->customer_name,
                'customer_email' => $quotation->customer_email,
                'organization_name' => $quotation->organization_name,
                'delivery_address' => $quotation->delivery_address,
                'status' => $quotation->status,
                'board_type_key' => $quotation->board_type_key,
                'board_style_key' => $quotation->board_style_key,
                'finish_key' => $quotation->finish_key,
                'size_key' => $quotation->size_key,
                'template_name' => $quotation->template?->name,
                'delivery_option_name' => $quotation->deliveryOption?->name,
                'total' => (float) $quotation->total,
                'pdf_path' => $quotation->pdf_path,
                'updated_at' => $quotation->updated_at?->toDateTimeString(),
            ]);

        return Inertia::render('Quotations/Index', [
            'quotations' => $quotations,
        ]);
    }

    public function show(Quotation $quotation, QuotationAssetResolver $quotationAssetResolver): Response
    {
        $this->authorize('view', $quotation);

        $quotation->load(['template:id,name', 'deliveryOption:id,name']);
        $quotePayload = is_array($quotation->quote_payload) ? $quotation->quote_payload : [];
        $baseTotal = $this->resolveDisplayMoney((float) $quotation->base_total, $quotePayload['base_total'] ?? null);
        $extrasTotal = $this->resolveDisplayMoney((float) $quotation->extras_total, $quotePayload['extras_total'] ?? null);
        $deliveryTotal = $this->resolveDisplayMoney((float) $quotation->delivery_total, $quotePayload['delivery_total'] ?? null);
        $total = $this->resolveDisplayMoney((float) $quotation->total, $quotePayload['total'] ?? null);

        return Inertia::render('Quotations/Show', [
            'quotation' => [
                'id' => $quotation->id,
                'customer_name' => $quotation->customer_name,
                'customer_email' => $quotation->customer_email,
                'customer_phone' => $quotation->customer_phone,
                'organization_name' => $quotation->organization_name,
                'delivery_address' => $quotation->delivery_address,
                'status' => $quotation->status,
                'board_type_key' => $quotation->board_type_key,
                'board_style_key' => $quotation->board_style_key,
                'finish_key' => $quotation->finish_key,
                'size_key' => $quotation->size_key,
                'extras' => $quotation->extras,
                'base_total' => $baseTotal,
                'extras_total' => $extrasTotal,
                'delivery_total' => $deliveryTotal,
                'total' => $total,
                'template_name' => $quotation->template?->name,
                'delivery_option_name' => $quotation->deliveryOption?->name,
                'quote_payload' => $quotePayload,
                'preview_image_url' => $quotationAssetResolver->previewUrl($quotation),
                'pdf_download_url' => $quotationAssetResolver->pdfDownloadUrl($quotation),
                'updated_at' => $quotation->updated_at?->toDateTimeString(),
            ],
        ]);
    }

    public function create(): Response
    {
        $this->authorize('create', Quotation::class);

        return Inertia::render('Quotations/Create', [
            'templates' => $this->templateOptions(),
            'deliveryOptions' => $this->deliveryOptions(),
        ]);
    }

    public function store(StoreQuotationRequest $request, UpsertQuotation $upsertQuotation): RedirectResponse
    {
        $this->authorize('create', Quotation::class);
        $upsertQuotation->handle($request->validated());

        return to_route('quotations.index');
    }

    public function preview(Quotation $quotation, QuotationAssetResolver $quotationAssetResolver): StreamedResponse
    {
        $this->authorize('view', $quotation);

        $path = $quotationAssetResolver->previewPath($quotation);
        abort_unless($path && Storage::disk('public')->exists($path), 404);

        return Storage::disk('public')->response($path, headers: [
            'Cache-Control' => 'public, max-age=3600',
        ]);
    }

    public function downloadPdf(Quotation $quotation, QuotationAssetResolver $quotationAssetResolver): StreamedResponse
    {
        $this->authorize('view', $quotation);

        $path = $quotationAssetResolver->pdfPath($quotation);
        abort_unless($path && Storage::disk('public')->exists($path), 404);

        return Storage::disk('public')->download(
            $path,
            sprintf('quotation-%d.pdf', $quotation->id),
        );
    }

    public function edit(Quotation $quotation): Response
    {
        $this->authorize('update', $quotation);

        return Inertia::render('Quotations/Edit', [
            'quotation' => $quotation,
            'templates' => $this->templateOptions(),
            'deliveryOptions' => $this->deliveryOptions(),
        ]);
    }

    public function update(
        UpdateQuotationRequest $request,
        Quotation $quotation,
        UpsertQuotation $upsertQuotation,
    ): RedirectResponse {
        $this->authorize('update', $quotation);
        $upsertQuotation->handle($request->validated(), $quotation);

        return to_route('quotations.index');
    }

    public function destroy(Quotation $quotation): RedirectResponse
    {
        $this->authorize('delete', $quotation);

        $quotation->delete();

        return to_route('quotations.index');
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    protected function templateOptions(): array
    {
        $settings = ExportSetting::current();

        $hasHonourBoardTemplates = Template::query()
            ->whereNotNull('board_type_key')
            ->whereNotNull('board_style_key')
            ->exists();

        return Template::query()
            ->when(
                $hasHonourBoardTemplates,
                fn ($query) => $query->whereNotNull('board_type_key')->whereNotNull('board_style_key'),
            )
            ->ordered()
            ->get()
            ->map(fn (Template $template): array => [
                'id' => $template->id,
                'name' => $template->name,
                'board_type_key' => $template->board_type_key,
                'board_style_key' => $template->board_style_key,
                'width_mm' => $template->width_mm,
                'height_mm' => $template->height_mm,
                'variant_size_key' => $template->variant_size_key,
                'variant_size_label' => $template->variant_size_label,
                'default_finish_key' => $template->default_finish_key,
                'price' => $template->price !== null ? (float) $template->price : null,
                'price_on_application' => $template->price_on_application,
                'pricing_data' => $settings->applyOptionalExtraPricingToPricingData(
                    is_array($template->pricing_data) ? $template->pricing_data : [],
                ),
            ])
            ->all();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    protected function deliveryOptions(): array
    {
        return DeliveryOption::query()
            ->ordered()
            ->where('is_active', true)
            ->get()
            ->map(fn (DeliveryOption $deliveryOption): array => [
                'id' => $deliveryOption->id,
                'name' => $deliveryOption->name,
                'price' => (float) $deliveryOption->price,
            ])
            ->all();
    }

    protected function resolveDisplayMoney(float $storedValue, mixed $payloadValue): float
    {
        if ($storedValue > 0) {
            return round($storedValue, 2);
        }

        if (is_numeric($payloadValue) && (float) $payloadValue > 0) {
            return round((float) $payloadValue, 2);
        }

        return round($storedValue, 2);
    }
}
