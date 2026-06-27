<?php

namespace App\Actions\Quotations;

use App\Models\DeliveryOption;
use App\Models\Quotation;
use App\Models\Template;
use Illuminate\Support\Facades\DB;

class UpsertQuotation
{
    public function __construct(
        protected CalculateQuotationTotals $calculateQuotationTotals,
    ) {
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function handle(array $attributes, ?Quotation $quotation = null): Quotation
    {
        $quotation ??= new Quotation;

        return DB::transaction(function () use ($attributes, $quotation): Quotation {
            $existingPayload = is_array($quotation->quote_payload) ? $quotation->quote_payload : [];
            $template = ! empty($attributes['template_id'])
                ? Template::query()->find($attributes['template_id'])
                : null;
            $deliveryOption = ! empty($attributes['delivery_option_id'])
                ? DeliveryOption::query()->find($attributes['delivery_option_id'])
                : null;

            $totals = $this->calculateQuotationTotals->handle($attributes, $template, $deliveryOption);

            $quotation->fill(array_merge($attributes, $totals, [
                'quote_payload' => array_merge(
                    $existingPayload,
                    is_array($attributes['quote_payload'] ?? null) ? $attributes['quote_payload'] : [],
                    $totals['quote_payload'],
                ),
            ]));
            $quotation->save();

            return $quotation->refresh();
        });
    }
}
