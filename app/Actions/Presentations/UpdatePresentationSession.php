<?php

namespace App\Actions\Presentations;

use App\Models\PresentationSession;

class UpdatePresentationSession
{
    /**
     * @param  array<string, mixed>  $attributes
     */
    public function handle(PresentationSession $session, array $attributes): PresentationSession
    {
        $session->fill(array_filter([
            'active_slide_id' => $attributes['active_slide_id'] ?? $session->active_slide_id,
            'selected_view' => $attributes['selected_view'] ?? $session->selected_view,
        ], fn ($value) => $value !== null));

        if (array_key_exists('active_slide_id', $attributes) && $attributes['active_slide_id'] === null) {
            $session->active_slide_id = null;
        }

        if (array_key_exists('selected_view', $attributes) && $attributes['selected_view'] === null) {
            $session->selected_view = null;
        }

        $session->save();

        return $session->refresh();
    }
}
