<?php

namespace App\Support\Storage;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class PublicAssetStorage
{
    /**
     * @var array<int, string>
     */
    protected array $directPublicPrefixes = [
        'uploads/export-settings/',
        'uploads/customization/',
        'uploads/images/assets/',
        'uploads/quotation-previews/',
        'uploads/slide-previews/',
        'uploads/template-thumbnails/',
        'uploads/users/logos/',
        'uploads/users/profile-photos/',
        'export-settings/',
        'images/assets/',
        'quotations/previews/',
        'slides/previews/',
        'templates/thumbnails/',
        'users/logos/',
        'users/profile-photos/',
    ];

    public function __construct(
        protected PublicDiskPathResolver $pathResolver,
    ) {
    }

    public function storeUploaded(UploadedFile $file, string $directory, ?string $filename = null): string
    {
        $directory = trim($directory, '/');
        $filename ??= $file->hashName();

        File::ensureDirectoryExists(public_path($directory));
        $file->move(public_path($directory), $filename);

        return trim($directory.'/'.$filename, '/');
    }

    public function put(string $path, string $contents): string
    {
        $normalizedPath = $this->normalize($path);

        if (! $normalizedPath) {
            throw new \InvalidArgumentException('A valid public asset path is required.');
        }

        File::ensureDirectoryExists(dirname(public_path($normalizedPath)));
        File::put(public_path($normalizedPath), $contents);

        return $normalizedPath;
    }

    public function delete(?string $path): void
    {
        $normalizedPath = $this->normalize($path);

        if (! $normalizedPath) {
            return;
        }

        $directFile = public_path($normalizedPath);

        if (File::exists($directFile)) {
            File::delete($directFile);
        }

        if (Storage::disk('public')->exists($normalizedPath)) {
            Storage::disk('public')->delete($normalizedPath);
        }
    }

    public function url(?string $path): ?string
    {
        $normalizedPath = $this->normalize($path);

        if (! $normalizedPath) {
            return null;
        }

        if ($this->existsDirectly($normalizedPath)) {
            return '/'.ltrim($normalizedPath, '/');
        }

        if (Storage::disk('public')->exists($normalizedPath)) {
            return '/storage/'.ltrim($normalizedPath, '/');
        }

        return $this->isDirectPublicPath($normalizedPath)
            ? '/'.ltrim($normalizedPath, '/')
            : '/storage/'.ltrim($normalizedPath, '/');
    }

    public function normalize(?string $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }

        $candidate = trim(str_replace('\\', '/', $value));

        if ($candidate === '' || str_starts_with($candidate, 'data:')) {
            return null;
        }

        if (preg_match('/^https?:\/\//i', $candidate)) {
            $parsedPath = parse_url($candidate, PHP_URL_PATH);
            $candidate = is_string($parsedPath) ? $parsedPath : $candidate;
        }

        $candidate = preg_replace('/[?#].*$/', '', $candidate) ?? $candidate;
        $candidate = ltrim($candidate, '/');

        if (Str::startsWith($candidate, str_replace('\\', '/', public_path()).'/')) {
            $candidate = Str::after($candidate, str_replace('\\', '/', public_path()).'/');
        }

        foreach ($this->directPublicPrefixes as $prefix) {
            $trimmedPrefix = trim($prefix, '/');

            if ($candidate === $trimmedPrefix || str_starts_with($candidate, $prefix)) {
                return trim($candidate, '/');
            }

            $position = strpos($candidate, $prefix);

            if ($position !== false) {
                return trim(substr($candidate, $position), '/');
            }
        }

        return $this->pathResolver->normalize($candidate);
    }

    public function existsDirectly(?string $path): bool
    {
        $normalizedPath = $this->normalize($path);

        return $normalizedPath !== null && File::exists(public_path($normalizedPath));
    }

    public function isDirectPublicPath(?string $path): bool
    {
        $normalizedPath = $this->normalize($path);

        if (! $normalizedPath) {
            return false;
        }

        foreach ($this->directPublicPrefixes as $prefix) {
            if (str_starts_with($normalizedPath, $prefix)) {
                return true;
            }
        }

        return false;
    }
}
