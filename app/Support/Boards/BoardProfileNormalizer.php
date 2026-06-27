<?php

namespace App\Support\Boards;

use Illuminate\Support\Str;

class BoardProfileNormalizer
{
    /**
     * @return array<string, array<int, string>>
     */
    public static function aliases(): array
    {
        return [
            'straight-top' => [
                'straight top',
                'straight-top',
                'straighttop',
                'straight board',
                'straight-board',
                'straightboard',
                'flat top',
                'flat-top',
                'flattop',
                'flat board',
                'flat-board',
                'flatboard',
                'square top',
                'square-top',
                'squaretop',
                'square board',
                'square-board',
                'squareboard',
                'rectangular',
                'rectangular top',
                'rectangular-top',
                'rectangular board',
                'rectangular-board',
                'rectangle',
                'streight top',
                'streight-top',
                'streighttop',
            ],
            'gable-top' => [
                'gable top',
                'gable-top',
                'gabletop',
                'gable board',
                'gable-board',
                'gableboard',
                'peaked top',
                'peaked-top',
                'peakedtop',
                'peaked board',
                'peaked-board',
                'triangular top',
                'triangular-top',
                'triangulartop',
                'triangular board',
                'triangular-board',
            ],
            'hill-top' => [
                'hill top',
                'hill-top',
                'hilltop',
                'hill board',
                'hill-board',
                'hillboard',
                'arched top',
                'arched-top',
                'archedtop',
                'curved top',
                'curved-top',
                'curvedtop',
            ],
        ];
    }

    public static function canonicalProfiles(): array
    {
        return array_keys(self::aliases());
    }

    public static function normalize(?string $value): ?string
    {
        $normalized = self::normalizePhrase($value);

        if ($normalized === '') {
            return null;
        }

        $compact = self::compactPhrase($normalized);

        foreach (self::aliases() as $canonical => $aliases) {
            foreach ($aliases as $alias) {
                if (self::matchesAlias($normalized, $compact, $alias)) {
                    return $canonical;
                }
            }
        }

        return null;
    }

    public static function detectFromPrompt(string $prompt): ?string
    {
        $normalized = self::normalizePhrase($prompt);

        if ($normalized === '') {
            return null;
        }

        $compact = self::compactPhrase($normalized);

        foreach (self::aliases() as $canonical => $aliases) {
            foreach ($aliases as $alias) {
                $aliasNormalized = self::normalizePhrase($alias);
                $aliasCompact = self::compactPhrase($aliasNormalized);

                if (
                    str_contains($normalized, $aliasNormalized) ||
                    str_contains($compact, $aliasCompact) ||
                    self::looksCloseEnough($compact, $aliasCompact)
                ) {
                    return $canonical;
                }
            }
        }

        if (preg_match('/\b(flat|square|rectangular|rectangle)\b/', $normalized) === 1 && preg_match('/\b(top|board|shape|profile)\b/', $normalized) === 1) {
            return 'straight-top';
        }

        if (preg_match('/\b(straight|streight)\b/', $normalized) === 1 && preg_match('/\b(top|board|shape|profile)\b/', $normalized) === 1) {
            return 'straight-top';
        }

        if (preg_match('/\b(gable|peaked|triangular)\b/', $normalized) === 1 && preg_match('/\b(top|board|shape|profile)\b/', $normalized) === 1) {
            return 'gable-top';
        }

        if (preg_match('/\b(hill|arched|curved)\b/', $normalized) === 1 && preg_match('/\b(top|board|shape|profile)\b/', $normalized) === 1) {
            return 'hill-top';
        }

        return null;
    }

    public static function promptReferencesBoardProfile(string $prompt): bool
    {
        return self::detectFromPrompt($prompt) !== null;
    }

    protected static function normalizePhrase(?string $value): string
    {
        $normalized = Str::of((string) $value)
            ->lower()
            ->replaceMatches('/[^a-z0-9]+/i', ' ')
            ->squish()
            ->value();

        return trim($normalized);
    }

    protected static function compactPhrase(string $value): string
    {
        return preg_replace('/\s+/', '', $value) ?: '';
    }

    protected static function matchesAlias(string $normalized, string $compact, string $alias): bool
    {
        $aliasNormalized = self::normalizePhrase($alias);

        if ($aliasNormalized === '') {
            return false;
        }

        $aliasCompact = self::compactPhrase($aliasNormalized);

        return $normalized === $aliasNormalized
            || $compact === $aliasCompact
            || str_contains($normalized, $aliasNormalized)
            || str_contains($compact, $aliasCompact)
            || self::looksCloseEnough($compact, $aliasCompact);
    }

    protected static function looksCloseEnough(string $value, string $alias): bool
    {
        if ($value === '' || $alias === '') {
            return false;
        }

        if (abs(strlen($value) - strlen($alias)) > 2) {
            return false;
        }

        return levenshtein($value, $alias) <= 2;
    }
}
