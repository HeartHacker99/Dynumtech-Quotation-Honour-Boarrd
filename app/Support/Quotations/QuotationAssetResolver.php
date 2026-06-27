<?php

namespace App\Support\Quotations;

use App\Models\Quotation;
use App\Support\Storage\PublicAssetStorage;
use App\Support\Storage\PublicDiskPathResolver;
use Illuminate\Contracts\Filesystem\Filesystem;
use Illuminate\Support\Facades\Storage;

class QuotationAssetResolver
{
    public function __construct(
        protected PublicDiskPathResolver $pathResolver,
        protected PublicAssetStorage $publicAssetStorage,
    ) {
    }

    public function previewPath(Quotation $quotation): ?string
    {
        return $this->resolvePath([
            $quotation->preview_image_path,
            data_get($quotation->quote_payload, 'preview_image_path'),
        ], ['uploads/quotation-previews/', 'quotations/previews/']);
    }

    public function pdfPath(Quotation $quotation): ?string
    {
        return $this->resolvePath([
            $quotation->pdf_path,
            data_get($quotation->quote_payload, 'stored_pdf_path'),
            data_get($quotation->quote_payload, 'pdf_path'),
        ], ['quotations/pdfs/']);
    }

    public function previewUrl(Quotation $quotation): ?string
    {
        $path = $this->previewPath($quotation);

        if (! $path) {
            return null;
        }

        if ($this->publicAssetStorage->existsDirectly($path)) {
            return $this->publicAssetStorage->url($path);
        }

        return $this->existingPreviewPath($quotation)
            ? route('quotations.preview', $quotation)
            : null;
    }

    public function pdfDownloadUrl(Quotation $quotation): ?string
    {
        return $this->existingPdfPath($quotation)
            ? route('quotations.download-pdf', $quotation)
            : null;
    }

    public function existingPreviewPath(Quotation $quotation): ?string
    {
        return $this->resolveExistingPath([
            $quotation->preview_image_path,
            data_get($quotation->quote_payload, 'preview_image_path'),
        ], ['uploads/quotation-previews/', 'quotations/previews/']);
    }

    public function existingPdfPath(Quotation $quotation): ?string
    {
        return $this->resolveExistingPath([
            $quotation->pdf_path,
            data_get($quotation->quote_payload, 'stored_pdf_path'),
            data_get($quotation->quote_payload, 'pdf_path'),
        ], ['quotations/pdfs/']);
    }

    /**
     * @param  array<int, mixed>  $candidates
     */
    protected function resolvePath(array $candidates, array $expectedPrefixes): ?string
    {
        return $this->resolveExistingPath($candidates, $expectedPrefixes)
            ?? $this->resolveNormalizedPath($candidates, $expectedPrefixes);
    }

    protected function disk(): Filesystem
    {
        return Storage::disk('public');
    }

    /**
     * @param  array<int, mixed>  $candidates
     */
    protected function resolveExistingPath(array $candidates, array $expectedPrefixes): ?string
    {
        $disk = $this->disk();

        foreach ($candidates as $candidate) {
            $path = $this->pathResolver->normalize(is_string($candidate) ? $candidate : null);

            if (! $path || ! $this->matchesExpectedPrefix($path, $expectedPrefixes)) {
                continue;
            }

            if ($disk->exists($path)) {
                return $path;
            }
        }

        return null;
    }

    /**
     * @param  array<int, mixed>  $candidates
     */
    protected function resolveNormalizedPath(array $candidates, array $expectedPrefixes): ?string
    {
        foreach ($candidates as $candidate) {
            $path = $this->pathResolver->normalize(is_string($candidate) ? $candidate : null);

            if ($path && $this->matchesExpectedPrefix($path, $expectedPrefixes)) {
                return $path;
            }
        }

        return null;
    }

    /**
     * @param  array<int, string>  $expectedPrefixes
     */
    protected function matchesExpectedPrefix(string $path, array $expectedPrefixes): bool
    {
        foreach ($expectedPrefixes as $expectedPrefix) {
            if (str_starts_with($path, $expectedPrefix)) {
                return true;
            }
        }

        return false;
    }
}
