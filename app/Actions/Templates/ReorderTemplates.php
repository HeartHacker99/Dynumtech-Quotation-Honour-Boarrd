<?php

namespace App\Actions\Templates;

use App\Models\Template;
use Illuminate\Support\Facades\DB;

class ReorderTemplates
{
    /**
     * @param  array<int, int>  $templateIds
     */
    public function handle(array $templateIds): void
    {
        DB::transaction(function () use ($templateIds): void {
            $templates = Template::query()
                ->whereIn('id', $templateIds)
                ->get()
                ->keyBy('id');

            $orderValues = $templates
                ->pluck('order_column')
                ->sort()
                ->values();

            foreach (array_values($templateIds) as $index => $templateId) {
                $template = $templates->get($templateId);

                if (! $template || ! $orderValues->has($index)) {
                    continue;
                }

                $template->update([
                    'order_column' => $orderValues[$index],
                ]);
            }
        });
    }
}
