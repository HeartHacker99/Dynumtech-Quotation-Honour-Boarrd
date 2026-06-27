<?php

namespace App\Actions\Presentations;

use App\Models\PresentationSession;
use App\Models\Slide;
use App\Models\User;
use App\Support\Storage\PublicAssetStorage;

class BuildPresentationState
{
    public function __construct(
        protected PublicAssetStorage $publicAssetStorage,
    ) {
    }

    /**
     * @return array{slides: array<int, array<string, mixed>>, activeSlide: array<string, mixed>|null, activeSlideId: int|null, selectedView: string, revision: string, slidesRevision: string}
     */
    public function handle(User $user, PresentationSession $session): array
    {
        $slides = Slide::query()
            ->with(['template:id,name'])
            ->ownedBy($user)
            ->ordered()
            ->get();

        $slidesData = $slides
            ->map(fn (Slide $slide): array => [
                'id' => $slide->id,
                'name' => $slide->name,
                'order_column' => $slide->order_column,
                'duration' => $slide->duration,
                'template_name' => $slide->template?->name,
                'preview_image_url' => $this->publicAssetStorage->url($slide->preview_image_path),
                'slide_payload' => $slide->slide_payload,
            ])
            ->values()
            ->all();

        $activeSlide = collect($slidesData)->firstWhere('id', $session->active_slide_id);
        $activeSlideModel = $slides->firstWhere('id', $session->active_slide_id);
        $slideRevision = $activeSlideModel?->updated_at?->toISOString() ?? '0';
        $slidesRevision = $slides
            ->map(fn (Slide $slide) => implode(':', [
                $slide->id,
                $slide->order_column,
                $slide->duration,
                $slide->updated_at?->toISOString() ?? '0',
            ]))
            ->join('|');

        return [
            'slides' => $slidesData,
            'activeSlide' => $activeSlide,
            'activeSlideId' => $session->active_slide_id,
            'selectedView' => $session->selected_view ?: 'modern',
            'revision' => $slideRevision,
            'slidesRevision' => $slidesRevision,
        ];
    }
}
