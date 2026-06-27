<?php

namespace App\Actions\Slides;

use App\Models\Slide;
use Illuminate\Support\Facades\DB;

class ReorderSlides
{
    /**
     * @param  array<int, int>  $slideIds
     */
    public function handle(array $slideIds, int $userId): void
    {
        DB::transaction(function () use ($slideIds, $userId): void {
            $slides = Slide::query()
                ->where('user_id', $userId)
                ->whereIn('id', $slideIds)
                ->get()
                ->keyBy('id');

            foreach (array_values($slideIds) as $index => $slideId) {
                $slide = $slides->get($slideId);

                if (! $slide) {
                    continue;
                }

                $slide->update([
                    'order_column' => $index + 1,
                ]);
            }
        });
    }
}
