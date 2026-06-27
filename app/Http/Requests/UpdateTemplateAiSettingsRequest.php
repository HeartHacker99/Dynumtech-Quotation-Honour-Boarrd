<?php

namespace App\Http\Requests;

use App\Models\TemplateAiProviderSetting;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateTemplateAiSettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->is_super_admin;
    }

    protected function prepareForValidation(): void
    {
        $providers = collect((array) $this->input('providers', []))
            ->map(function (mixed $provider): array {
                $row = is_array($provider) ? $provider : [];

                return [
                    ...$row,
                    'enabled' => filter_var($row['enabled'] ?? false, FILTER_VALIDATE_BOOL),
                    'clear_api_key' => filter_var($row['clear_api_key'] ?? false, FILTER_VALIDATE_BOOL),
                    'model' => is_string($row['model'] ?? null) ? trim((string) $row['model']) : ($row['model'] ?? null),
                ];
            })
            ->all();

        $this->merge([
            'enabled' => $this->boolean('enabled'),
            'router_enabled' => $this->boolean('router_enabled'),
            'providers' => $providers,
        ]);
    }

    public function rules(): array
    {
        $providerKeys = array_keys(config('template_ai.providers', []));

        return [
            'enabled' => ['required', 'boolean'],
            'router_enabled' => ['required', 'boolean'],
            'router_strategy' => ['required', Rule::in(['single_provider', 'priority_failover'])],
            'max_provider_attempts' => ['required', 'integer', 'min:1', 'max:10'],
            'default_provider' => ['required', Rule::in($providerKeys)],
            'providers' => ['required', 'array'],
            'providers.*.provider' => ['required', Rule::in($providerKeys)],
            'providers.*.enabled' => ['required', 'boolean'],
            'providers.*.priority' => ['required', 'integer', 'min:1', 'max:100'],
            'providers.*.model' => ['nullable', 'string', 'max:150'],
            'providers.*.base_url' => ['nullable', 'url', 'max:500'],
            'providers.*.timeout' => ['nullable', 'integer', 'min:5', 'max:120'],
            'providers.*.api_key' => ['nullable', 'string', 'max:4000'],
            'providers.*.clear_api_key' => ['nullable', 'boolean'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            foreach ((array) $this->input('providers', []) as $index => $provider) {
                if (! is_array($provider) || ! ((bool) ($provider['enabled'] ?? false))) {
                    continue;
                }

                $providerKey = (string) ($provider['provider'] ?? '');
                $existing = TemplateAiProviderSetting::query()->where('provider', $providerKey)->first();
                $existingApiKey = trim((string) ($existing?->api_key ?? ''));
                $defaultApiKey = trim((string) (config("template_ai.providers.{$providerKey}.api_key") ?? ''));
                $newApiKey = trim((string) ($provider['api_key'] ?? ''));
                $clearApiKey = (bool) ($provider['clear_api_key'] ?? false);
                $model = trim((string) ($provider['model'] ?? ''));
                $resolvedApiKey = $newApiKey !== ''
                    ? $newApiKey
                    : ($clearApiKey ? '' : ($existingApiKey !== '' ? $existingApiKey : $defaultApiKey));

                if ($resolvedApiKey === '') {
                    $validator->errors()->add("providers.{$index}.api_key", 'Add an API key or use the app default before turning this service on.');
                }

                if (((bool) ($provider['enabled'] ?? false)) && $model === '') {
                    $validator->errors()->add("providers.{$index}.model", 'Choose a preset model or enter a custom model id.');
                    continue;
                }

                if ($model !== '' && ! $this->isValidModelId($model)) {
                    $validator->errors()->add("providers.{$index}.model", 'Enter a valid model id using only letters, numbers, dashes, underscores, dots, or slashes.');
                }
            }
        });
    }

    protected function isValidModelId(string $model): bool
    {
        if (mb_strlen($model) < 3 || mb_strlen($model) > 150) {
            return false;
        }

        return (bool) preg_match('/^[A-Za-z0-9._\/-]+$/', $model);
    }
}
