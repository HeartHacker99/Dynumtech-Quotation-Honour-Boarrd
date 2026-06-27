<?php

namespace App\Http\Controllers;

use App\Actions\Presentations\BuildPresentationState;
use App\Actions\Presentations\ResolvePresentationSession;
use App\Actions\Presentations\UpdatePresentationSession;
use App\Actions\Users\EnsurePresentationSlug;
use App\Http\Requests\UpdatePresentationSessionRequest;
use App\Models\Slide;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class PresentationController extends Controller
{
    public function controller(
        Request $request,
        ResolvePresentationSession $resolvePresentationSession,
        BuildPresentationState $buildPresentationState,
        EnsurePresentationSlug $ensurePresentationSlug,
    ): Response {
        $projectKey = $this->projectKey($request);
        $owner = $request->user();
        $session = $resolvePresentationSession->handle($owner, $projectKey);
        $session->forceFill(['last_seen_at' => Carbon::now()])->save();
        $state = $buildPresentationState->handle($owner, $session);
        $isSuperAdmin = Auth::user()->is_super_admin;
        $presentationSlug = $ensurePresentationSlug->handle($owner);

        return Inertia::render('Presentation/Controller', [
            'projectKey' => $projectKey,
            'isSuperAdmin' => $isSuperAdmin,
            'controllerConfig' => [
                'stateUrl' => route('presentation.state', ['project' => $projectKey]),
                'updateUrl' => route('presentation.update'),
                'viewerUrl' => route('presentation.public.viewer', ['user' => $presentationSlug, 'project' => $projectKey]),
                'projectKey' => $projectKey,
                'csrfToken' => csrf_token(),
                'pollIntervalMs' => 2500,
            ],
            'slides' => $state['slides'],
            'activeSlideId' => $state['activeSlide']['id'] ?? null,
            'selectedView' => $state['selectedView'],
        ]);
    }

    public function viewer(
        Request $request,
        EnsurePresentationSlug $ensurePresentationSlug,
    ): RedirectResponse {
        return to_route('presentation.public.viewer', [
            'user' => $ensurePresentationSlug->handle($request->user()),
            'project' => $this->projectKey($request),
        ]);
    }

    public function state(
        Request $request,
        ResolvePresentationSession $resolvePresentationSession,
        BuildPresentationState $buildPresentationState,
    ): JsonResponse {
        $projectKey = $this->projectKey($request);
        $session = $resolvePresentationSession->handle($request->user(), $projectKey);
        $state = $buildPresentationState->handle($request->user(), $session);

        return response()->json([
            'data' => [
                'project_key' => $projectKey,
                'active_slide_id' => $state['activeSlideId'],
                'selected_view' => $state['selectedView'],
                'revision' => $state['revision'],
                'slides_revision' => $state['slidesRevision'],
                'active_slide' => $state['activeSlide'],
                'slides' => $state['slides'],
            ],
        ]);
    }

    public function publicViewer(
        Request $request,
        User $user,
        ResolvePresentationSession $resolvePresentationSession,
        BuildPresentationState $buildPresentationState,
    ): Response {
        $projectKey = $this->projectKey($request);
        $session = $resolvePresentationSession->handle($user, $projectKey);
        $session->forceFill(['last_seen_at' => Carbon::now()])->save();
        $state = $buildPresentationState->handle($user, $session);

        return Inertia::render('Presentation/Viewer', [
            'projectKey' => $projectKey,
            'presentationOwner' => [
                'name' => $user->name,
                'slug' => $user->presentation_slug,
            ],
            'viewerConfig' => [
                'stateUrl' => route('presentation.public.state', ['user' => $user->presentation_slug, 'project' => $projectKey]),
                'updateUrl' => route('presentation.update'),
                'controllerUrl' => route('presentation.controller', ['project' => $projectKey]),
                'csrfToken' => csrf_token(),
                'pollIntervalMs' => 2500,
            ],
            'slides' => $state['slides'],
            'activeSlide' => $state['activeSlide'],
            'activeSlideId' => $state['activeSlideId'],
            'selectedView' => $state['selectedView'],
            'revision' => $state['revision'],
            'slidesRevision' => $state['slidesRevision'],
        ]);
    }

    public function publicState(
        Request $request,
        User $user,
        ResolvePresentationSession $resolvePresentationSession,
        BuildPresentationState $buildPresentationState,
    ): JsonResponse {
        $projectKey = $this->projectKey($request);
        $session = $resolvePresentationSession->handle($user, $projectKey);
        $state = $buildPresentationState->handle($user, $session);

        return response()->json([
            'data' => [
                'project_key' => $projectKey,
                'active_slide_id' => $state['activeSlideId'],
                'selected_view' => $state['selectedView'],
                'revision' => $state['revision'],
                'slides_revision' => $state['slidesRevision'],
                'active_slide' => $state['activeSlide'],
                'slides' => $state['slides'],
            ],
        ]);
    }

    public function update(
        UpdatePresentationSessionRequest $request,
        ResolvePresentationSession $resolvePresentationSession,
        UpdatePresentationSession $updatePresentationSession,
        BuildPresentationState $buildPresentationState,
    ): JsonResponse {
        $projectKey = $request->validated('project_key') ?: $this->projectKey($request);

        if ($request->filled('active_slide_id')) {
            $slide = Slide::query()
                ->visibleTo($request->user())
                ->findOrFail($request->integer('active_slide_id'));

            abort_unless($slide !== null, 404);
        }

        $session = $resolvePresentationSession->handle($request->user(), $projectKey);
        $session = $updatePresentationSession->handle($session, $request->validated());
        $state = $buildPresentationState->handle($request->user(), $session);

        return response()->json([
            'data' => [
                'project_key' => $projectKey,
                'active_slide_id' => $state['activeSlideId'],
                'selected_view' => $state['selectedView'],
                'revision' => $state['revision'],
                'slides_revision' => $state['slidesRevision'],
                'active_slide' => $state['activeSlide'],
                'slides' => $state['slides'],
            ],
        ]);
    }

    private function projectKey(Request $request): string
    {
        return trim((string) $request->query('project', 'default')) ?: 'default';
    }
}
