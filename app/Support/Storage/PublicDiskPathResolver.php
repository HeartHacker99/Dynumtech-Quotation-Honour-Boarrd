<?php

namespace App\Support\Storage;

class PublicDiskPathResolver
{
    public function normalize(?string $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }

        $candidate = trim($value);

        if ($candidate === '' || str_starts_with($candidate, 'data:')) {
            return null;
        }

        $candidate = str_replace('\\', '/', $candidate);

        if (preg_match('/^https?:\/\//i', $candidate)) {
            $parsedPath = parse_url($candidate, PHP_URL_PATH);
            $candidate = is_string($parsedPath) ? $parsedPath : $candidate;
        }

        $candidate = preg_replace('/[?#].*$/', '', $candidate) ?? $candidate;
        $candidate = ltrim($candidate, '/');

        foreach ([
            'storage/app/public/',
            'app/public/',
            'public/storage/',
            'storage/',
        ] as $prefix) {
            if (str_contains($candidate, $prefix)) {
                $parts = explode($prefix, $candidate, 2);
                $candidate = $parts[1] ?? $candidate;
                break;
            }
        }

        $candidate = ltrim($candidate, '/');

        return $candidate !== '' ? $candidate : null;
    }
}
