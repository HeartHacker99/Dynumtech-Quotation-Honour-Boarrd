<?php

namespace App\Actions\Images;

use App\Models\Image;
use Illuminate\Support\Facades\DB;

class ReorderImages
{
    /**
     * @param  array<int, int>  $imageIds
     */
    public function handle(array $imageIds): void
    {
        DB::transaction(function () use ($imageIds): void {
            $images = Image::query()
                ->whereIn('id', $imageIds)
                ->get()
                ->keyBy('id');

            $orderValues = $images
                ->pluck('order_column')
                ->sort()
                ->values();

            foreach (array_values($imageIds) as $index => $imageId) {
                $image = $images->get($imageId);

                if (! $image || ! $orderValues->has($index)) {
                    continue;
                }

                $image->update([
                    'order_column' => $orderValues[$index],
                ]);
            }
        });
    }
}
