<?php

namespace App\Actions\ExportSettings;

use App\Models\ExportSetting;
use App\Support\Storage\PublicAssetStorage;
use Illuminate\Http\UploadedFile;

class UpsertExportSetting
{
    public function __construct(
        protected PublicAssetStorage $publicAssetStorage,
    ) {
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function handle(array $attributes, ExportSetting $exportSetting): ExportSetting
    {
        $logo = $attributes['quote_logo'] ?? null;
        $removeLogo = (bool) ($attributes['remove_quote_logo'] ?? false);

        unset($attributes['quote_logo'], $attributes['remove_quote_logo']);

        if ($logo instanceof UploadedFile) {
            if ($exportSetting->quote_logo_path) {
                $this->publicAssetStorage->delete($exportSetting->quote_logo_path);
            }

            $attributes['quote_logo_path'] = $this->publicAssetStorage->storeUploaded($logo, 'uploads/export-settings');
        } elseif ($removeLogo && $exportSetting->quote_logo_path) {
            $this->publicAssetStorage->delete($exportSetting->quote_logo_path);
            $attributes['quote_logo_path'] = null;
        }

        $exportSetting->fill($attributes);
        $exportSetting->save();

        return $exportSetting->refresh();
    }
}
