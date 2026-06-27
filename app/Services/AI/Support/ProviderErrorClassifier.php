<?php

namespace App\Services\AI\Support;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Throwable;

class ProviderErrorClassifier
{
    /**
     * @return array{class:string,retryable:bool,message:string,status_code:int|null}
     */
    public function classify(Throwable $throwable): array
    {
        $message = $throwable->getMessage();
        $normalizedMessage = strtolower($message);

        if ($this->looksLikeSslCertificateFailure($normalizedMessage)) {
            return [
                'class' => 'ssl_verification_failed',
                'retryable' => true,
                'message' => 'AI provider SSL verification failed. On local development, set AI_HTTP_VERIFY_SSL=false and run php artisan optimize:clear. In production, install a valid CA bundle instead of disabling SSL verification.',
                'status_code' => null,
            ];
        }

        if ($throwable instanceof ConnectionException) {
            return [
                'class' => str_contains($normalizedMessage, 'timed out') ? 'timeout' : 'provider_network_error',
                'retryable' => true,
                'message' => $message,
                'status_code' => null,
            ];
        }

        if ($throwable instanceof RequestException) {
            $statusCode = $throwable->response?->status();
            $message = $throwable->response?->json('error.message')
                ?? $throwable->response?->json('message')
                ?? $throwable->getMessage();
            $normalizedMessage = strtolower((string) $message);

            $class = match (true) {
                $statusCode === 429 && (str_contains($normalizedMessage, 'quota') || str_contains($normalizedMessage, 'exhaust')) => 'quota_exhausted',
                $statusCode === 429 => 'rate_limited',
                in_array($statusCode, [408, 504], true) || str_contains($normalizedMessage, 'timed out') => 'timeout',
                in_array($statusCode, [401, 403], true) => 'auth_invalid',
                in_array($statusCode, [500, 502, 503], true) => 'provider_5xx_error',
                in_array($statusCode, [400, 422], true) && (str_contains($normalizedMessage, 'response_format') || str_contains($normalizedMessage, 'json schema') || str_contains($normalizedMessage, 'unsupported')) => 'unsupported_feature',
                in_array($statusCode, [400, 422], true) => 'bad_request',
                default => 'unknown',
            };

            return [
                'class' => $class,
                'retryable' => in_array($class, ['rate_limited', 'quota_exhausted', 'timeout', 'upstream_unavailable', 'provider_network_error', 'provider_5xx_error', 'auth_invalid', 'unsupported_feature', 'unknown', 'ssl_verification_failed'], true),
                'message' => (string) $message,
                'status_code' => $statusCode,
            ];
        }

        return [
            'class' => 'unknown',
            'retryable' => true,
            'message' => $message,
            'status_code' => null,
        ];
    }

    protected function looksLikeSslCertificateFailure(string $message): bool
    {
        return str_contains($message, 'curl error 60')
            || str_contains($message, 'ssl certificate')
            || str_contains($message, 'unable to get local issuer certificate')
            || str_contains($message, 'certificate verify failed')
            || str_contains($message, 'certificate verification failed');
    }
}
