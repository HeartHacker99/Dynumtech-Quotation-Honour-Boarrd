<?php

namespace App\Actions\Templates;

use App\Models\Template;
use Illuminate\Support\Facades\DB;
use App\Support\Storage\PublicAssetStorage;

class DeleteTemplate
{
    public function __construct(
        protected PublicAssetStorage $publicAssetStorage,
    ) {
    }

    public function handle(Template $template): void
    {
        DB::transaction(function () use ($template): void {
            if ($template->thumbnail_path) {
                $this->publicAssetStorage->delete($template->thumbnail_path);
            }

            $template->delete();
        });
    }
}
