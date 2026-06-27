<?php

namespace App\Actions\Templates;

use App\Models\Template;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class MoveTemplate
{
    public function handle(Template $template, string $direction): void
    {
        $comparison = $direction === 'up' ? '<' : '>';
        $sort = $direction === 'up' ? 'desc' : 'asc';

        $neighbor = $this->scopeQuery($template)
            ->where('order_column', $comparison, $template->order_column)
            ->orderBy('order_column', $sort)
            ->first();

        if (! $neighbor) {
            return;
        }

        DB::transaction(function () use ($template, $neighbor): void {
            $currentOrder = $template->order_column;

            $template->update([
                'order_column' => $neighbor->order_column,
            ]);

            $neighbor->update([
                'order_column' => $currentOrder,
            ]);
        });
    }

    protected function scopeQuery(Template $template): Builder
    {
        $query = Template::query()
            ->where('is_global', $template->is_global);

        if ($template->is_global) {
            return $query->whereNull('user_id');
        }

        return $query->where('user_id', $template->user_id);
    }
}
