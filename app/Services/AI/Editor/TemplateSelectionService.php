<?php

namespace App\Services\AI\Editor;

use App\Models\Template;
use App\Models\User;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class TemplateSelectionService
{
    public function selectForPrompt(?User $user, string $prompt, array $context): ?Template
    {
        $visibleTemplates = $this->visibleTemplates($user);

        if ($visibleTemplates->isEmpty()) {
            return null;
        }

        $normalizedPrompt = Str::of($prompt)->lower()->squish()->value();
        $snapshot = is_array($context['current_state'] ?? null) ? $context['current_state'] : [];
        $snapshotBoardType = $this->normalizeKey(Arr::get($snapshot, 'board_type_key'));
        $snapshotBoardStyle = $this->normalizeKey(Arr::get($snapshot, 'board_style_key'));
        $snapshotFinish = $this->normalizeKey(Arr::get($snapshot, 'finish_key'));
        $snapshotSize = $this->normalizeKey(Arr::get($snapshot, 'size_key'));

        $scored = $visibleTemplates->map(function (Template $template) use ($normalizedPrompt, $snapshotBoardType, $snapshotBoardStyle, $snapshotFinish, $snapshotSize): array {
            return [
                'template' => $template,
                'score' => $this->scoreTemplate(
                    $template,
                    $normalizedPrompt,
                    $snapshotBoardType,
                    $snapshotBoardStyle,
                    $snapshotFinish,
                    $snapshotSize,
                ),
            ];
        })->sortByDesc('score')->values();

        /** @var array{template:Template,score:int}|null $best */
        $best = $scored->first(fn (array $candidate): bool => $candidate['score'] >= 20);

        return $best['template'] ?? null;
    }

    /**
     * @return Collection<int, Template>
     */
    protected function visibleTemplates(?User $user): Collection
    {
        $query = Template::query()
            ->whereNotNull('board_type_key')
            ->whereNotNull('board_style_key');

        if ($user) {
            $query->visibleTo($user);
        } else {
            $query->where('is_global', true);
        }

        return $query
            ->orderByDesc('is_global')
            ->orderBy('order_column')
            ->get();
    }

    protected function scoreTemplate(
        Template $template,
        string $normalizedPrompt,
        string $snapshotBoardType,
        string $snapshotBoardStyle,
        string $snapshotFinish,
        string $snapshotSize,
    ): int {
        $score = 0;
        $keywords = $this->templateKeywords($template);
        $prompt = ' '.$normalizedPrompt.' ';

        foreach ($keywords as $keyword => $weight) {
            if ($keyword !== '' && str_contains($prompt, ' '.$keyword.' ')) {
                $score += $weight;
            }
        }

        $templateType = $this->normalizeKey($template->board_type_key);
        $templateStyle = $this->normalizeKey($template->board_style_key);
        $templateFinish = $this->normalizeKey($template->default_finish_key);
        $templateSize = $this->normalizeKey($template->board_size_key);

        if ($snapshotBoardType !== '' && $snapshotBoardType === $templateType) {
            $score += 30;
        }

        if ($snapshotBoardStyle !== '' && $snapshotBoardStyle === $templateStyle) {
            $score += 30;
        }

        if ($snapshotFinish !== '' && $snapshotFinish === $templateFinish) {
            $score += 15;
        }

        if ($snapshotSize !== '' && $snapshotSize === $templateSize) {
            $score += 10;
        }

        $promptBlob = Str::of(implode(' ', array_filter([
            $template->name,
            $template->description,
            $template->legacy_template_key,
            json_encode($template->template_payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?: '',
            json_encode($template->pricing_data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?: '',
        ])))->lower()->squish()->value();

        foreach (array_keys($keywords) as $keyword) {
            if ($keyword !== '' && str_contains($promptBlob, $keyword)) {
                $score += 5;
            }
        }

        return $score;
    }

    /**
     * @return array<string, int>
     */
    protected function templateKeywords(Template $template): array
    {
        $keywords = [
            'school' => 30,
            'academic' => 24,
            'principal' => 24,
            'principals' => 24,
            'captain' => 22,
            'captains' => 22,
            'sports' => 26,
            'sport' => 22,
            'award' => 18,
            'awards' => 18,
            'volunteer' => 18,
            'volunteers' => 18,
            'donor' => 18,
            'donors' => 18,
            'premium' => 18,
            'professional' => 16,
            'wooden' => 16,
            'wood' => 16,
            'glass' => 16,
            'budget' => 16,
        ];

        $templateText = Str::of(implode(' ', array_filter([
            $template->name,
            $template->description,
            $template->legacy_template_key,
        ])))->lower()->squish()->value();

        $matched = [];

        foreach ($keywords as $keyword => $weight) {
            if ($keyword !== '' && str_contains($templateText, $keyword)) {
                $matched[$keyword] = $weight;
            }
        }

        return $matched;
    }

    protected function normalizeKey(mixed $value): string
    {
        return Str::of((string) $value)->lower()->replace('_', '-')->squish()->value();
    }
}
