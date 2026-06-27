<?php

namespace App\Http\Controllers\Editor;

use App\Actions\Quotations\CreatePublicQuotationExport;
use App\Http\Controllers\Controller;
use App\Http\Requests\PublicQuoteExportRequest;
use App\Support\Quotations\QuotationAssetResolver;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Log;

class PublicQuoteExportController extends Controller
{
    public function __invoke(
        PublicQuoteExportRequest $request,
        CreatePublicQuotationExport $createPublicQuotationExport,
        QuotationAssetResolver $quotationAssetResolver,
    ): JsonResponse {
        $startedAt = microtime(true);
        Log::info('PDF export timing: server receives request', [
            'pdf_bytes' => $request->file('pdf_file')?->getSize(),
            'preview_bytes' => $request->file('preview_image_file')?->getSize(),
        ]);

        $quotation = $createPublicQuotationExport->handle($request->validated());
        Log::info('PDF export timing: quotation export action complete', [
            'quotation_id' => $quotation->id,
            'elapsed_ms' => round((microtime(true) - $startedAt) * 1000, 1),
        ]);

        $response = response()->json([
            'data' => [
                'id' => $quotation->id,
                'status' => $quotation->status,
                'pdf_path' => $quotation->pdf_path,
                'pdf_url' => $quotationAssetResolver->pdfDownloadUrl($quotation),
                'preview_url' => $quotationAssetResolver->previewUrl($quotation),
            ],
        ], 201);

        Log::info('PDF export timing: response generated', [
            'quotation_id' => $quotation->id,
            'elapsed_ms' => round((microtime(true) - $startedAt) * 1000, 1),
        ]);

        return $response;
    }
}
