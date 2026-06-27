<?php

namespace App\Actions\Images;

use App\Models\Image;
use Illuminate\Support\Facades\DB;

class MoveImage
{
    public function handle(Image $image, string $direction): void
    {
        $comparison = $direction === 'up' ? '<' : '>';
        $sort = $direction === 'up' ? 'desc' : 'asc';

        $neighbor = Image::query()
            ->where('order_column', $comparison, $image->order_column)
            ->orderBy('order_column', $sort)
            ->first();

        if (! $neighbor) {
            return;
        }

        DB::transaction(function () use ($image, $neighbor): void {
            $currentOrder = $image->order_column;

            $image->update([
                'order_column' => $neighbor->order_column,
            ]);

            $neighbor->update([
                'order_column' => $currentOrder,
            ]);
        });
    }
}
