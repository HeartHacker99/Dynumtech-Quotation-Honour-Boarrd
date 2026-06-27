<?php

namespace App\Services\AI\Exceptions;

use RuntimeException;

class TemplateAiException extends RuntimeException
{
    /**
     * @param  array<string, mixed>  $diagnostics
     */
    public function __construct(
        string $message,
        protected string $errorClass = 'unknown',
        protected bool $retryable = false,
        protected ?string $provider = null,
        protected ?int $statusCode = null,
        ?\Throwable $previous = null,
        protected array $diagnostics = [],
    ) {
        parent::__construct($message, 0, $previous);
    }

    public function errorClass(): string
    {
        return $this->errorClass;
    }

    public function isRetryable(): bool
    {
        return $this->retryable;
    }

    public function provider(): ?string
    {
        return $this->provider;
    }

    public function statusCode(): ?int
    {
        return $this->statusCode;
    }

    public function withProvider(string $provider): self
    {
        return new self(
            $this->getMessage(),
            $this->errorClass,
            $this->retryable,
            $provider,
            $this->statusCode,
            $this->getPrevious(),
            $this->diagnostics,
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function diagnostics(): array
    {
        return $this->diagnostics;
    }

    /**
     * @param  array<string, mixed>  $diagnostics
     */
    public function withDiagnostics(array $diagnostics): self
    {
        return new self(
            $this->getMessage(),
            $this->errorClass,
            $this->retryable,
            $this->provider,
            $this->statusCode,
            $this->getPrevious(),
            array_merge($this->diagnostics, $diagnostics),
        );
    }
}
