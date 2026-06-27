<?php

namespace App\Actions\Quotations;

use App\Models\DeliveryOption;
use App\Models\Quotation;
use App\Models\Template;
use App\Support\Storage\PublicAssetStorage;
use App\Support\Storage\PublicDiskPathResolver;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class CreatePublicQuotationExport
{
    public function __construct(
        protected UpsertQuotation $upsertQuotation,
        protected PublicDiskPathResolver $pathResolver,
        protected PublicAssetStorage $publicAssetStorage,
    ) {}

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function handle(array $attributes): Quotation
    {
        $startedAt = microtime(true);
        Log::info('PDF export timing: template/slide data loading start', [
            'template_id' => $attributes['template_id'] ?? null,
            'delivery_option_id' => $attributes['delivery_option_id'] ?? null,
        ]);

        $template = ! empty($attributes['template_id'])
            ? Template::query()
                ->where('is_global', true)
                ->find($attributes['template_id'])
            : null;

        $deliveryOption = ! empty($attributes['delivery_option_id'])
            ? DeliveryOption::query()
                ->where('is_active', true)
                ->find($attributes['delivery_option_id'])
            : null;

        Log::info('PDF export timing: template/slide data loading complete', [
            'template_found' => (bool) $template,
            'delivery_option_found' => (bool) $deliveryOption,
            'elapsed_ms' => round((microtime(true) - $startedAt) * 1000, 1),
        ]);

        $upsertStartedAt = microtime(true);
        $quotation = $this->upsertQuotation->handle(array_merge($attributes, [
            'template_id' => $template?->id,
            'delivery_option_id' => $deliveryOption?->id,
            'status' => 'draft',
        ]));
        Log::info('PDF export timing: quotation database upsert complete', [
            'quotation_id' => $quotation->id,
            'elapsed_ms' => round((microtime(true) - $upsertStartedAt) * 1000, 1),
        ]);

        $timestamp = now()->format('YmdHis');
        $slug = Str::slug($quotation->organization_name ?: $quotation->customer_name ?: 'quotation');
        $pdfStoreStartedAt = microtime(true);
        $pdfPath = $this->storePdf($attributes['pdf_file'], "{$slug}-{$quotation->id}-{$timestamp}");
        Log::info('PDF export timing: PDF file stored', [
            'quotation_id' => $quotation->id,
            'path' => $pdfPath,
            'elapsed_ms' => round((microtime(true) - $pdfStoreStartedAt) * 1000, 1),
        ]);

        $previewStoreStartedAt = microtime(true);
        $previewImagePath = ($attributes['preview_image_file'] ?? null) instanceof UploadedFile
            ? $this->storePreviewImageFile($attributes['preview_image_file'], "{$slug}-{$quotation->id}-{$timestamp}")
            : $this->storePreviewImage((string) ($attributes['preview_image_data'] ?? ''), "{$slug}-{$quotation->id}-{$timestamp}");
        Log::info('PDF export timing: preview image stored', [
            'quotation_id' => $quotation->id,
            'path' => $previewImagePath,
            'elapsed_ms' => round((microtime(true) - $previewStoreStartedAt) * 1000, 1),
        ]);

        $quotePayload = is_array($quotation->quote_payload) ? $quotation->quote_payload : [];
        $quotePayload['stored_pdf_path'] = $pdfPath;
        $quotePayload['preview_image_path'] = $previewImagePath;

        $quotation->forceFill([
            'preview_image_path' => $this->pathResolver->normalize($previewImagePath),
            'pdf_path' => $this->pathResolver->normalize($pdfPath),
            'pdf_generated_at' => now(),
            'quote_payload' => $quotePayload,
        ])->save();

        Log::info('PDF export timing: save/upload generation complete', [
            'quotation_id' => $quotation->id,
            'elapsed_ms' => round((microtime(true) - $startedAt) * 1000, 1),
        ]);

        return $quotation->refresh();
    }

    protected function storePdf(UploadedFile $pdfFile, string $basename): string
    {
        return $pdfFile->storeAs('quotations/pdfs', "{$basename}.pdf", 'public');
    }

    protected function storePreviewImageFile(UploadedFile $previewImageFile, string $basename): string
    {
        $extension = match ($previewImageFile->getMimeType()) {
            'image/jpeg' => 'jpg',
            'image/webp' => 'webp',
            default => 'png',
        };

        return $previewImageFile->storeAs('uploads/quotation-previews', "{$basename}.{$extension}", 'public');
    }

    protected function storePreviewImage(string $dataUrl, string $basename): ?string
    {
        if (! preg_match('/^data:image\/\w+;base64,/', $dataUrl)) {
            return null;
        }

        $binary = base64_decode((string) preg_replace('/^data:image\/\w+;base64,/', '', $dataUrl), true);

        if ($binary === false) {
            return null;
        }

        $path = "uploads/quotation-previews/{$basename}.png";
        $this->publicAssetStorage->put($path, $binary);

        return $path;
    }
}
