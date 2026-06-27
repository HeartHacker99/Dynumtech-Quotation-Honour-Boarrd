<?php

namespace App\Concerns;

use Illuminate\Database\Eloquent\Builder;

trait HasOrderColumn
{
    protected static function bootHasOrderColumn(): void
    {
        static::creating(function (self $model): void {
            if ($model->order_column !== null) {
                return;
            }

            $model->order_column = (int) $model->newOrderColumnQuery()->max('order_column') + 1;
        });
    }

    public function scopeOrdered(Builder $query): Builder
    {
        return $query->orderBy('order_column')->orderBy($this->qualifyColumn($this->getKeyName()));
    }

    abstract public function newOrderColumnQuery(): Builder;
}
