<?php

namespace App\Actions\Quotations;

use App\Models\DeliveryOption;
use App\Models\ExportSetting;
use App\Models\Template;
use App\Support\Pricing\BoardFinishPricing;

class CalculateQuotationTotals
{
    /**
     * @param  array<string, mixed>  $attributes
     * @return array<string, mixed>
     */
    public function handle(array $attributes, ?Template $template, ?DeliveryOption $deliveryOption): array
    {
        $incomingPayload = is_array($attributes['quote_payload'] ?? null) ? $attributes['quote_payload'] : [];
        $selectedSizeKey = (string) ($attributes['size_key'] ?? '');
        $selectedFinishKey = (string) ($attributes['finish_key'] ?? $template?->default_finish_key ?? '');
        $variantTemplate = $this->resolveVariantTemplate(
            $template,
            (string) ($attributes['board_type_key'] ?? $template?->board_type_key ?? ''),
            (string) ($attributes['board_style_key'] ?? $template?->board_style_key ?? ''),
            $selectedFinishKey,
            $selectedSizeKey,
        );
        $pricingData = ExportSetting::current()->applyOptionalExtraPricingToPricingData(
            is_array($variantTemplate?->pricing_data) ? $variantTemplate->pricing_data : [],
        );
        $finishPricing = new BoardFinishPricing();
        $sizeKey = $selectedSizeKey;
        $extras = is_array($attributes['extras'] ?? null) ? $attributes['extras'] : [];
        $normalizedSelection = $finishPricing->normalizeSelection($selectedFinishKey, $extras);
        $extras = $normalizedSelection['extras'];
        $finishKey = $finishPricing->resolvePricingKey(
            $this->availableFinishKeys($pricingData),
            $selectedFinishKey !== '' ? $selectedFinishKey : $normalizedSelection['finish_key'],
        ) ?? ($selectedFinishKey !== '' ? $selectedFinishKey : $normalizedSelection['finish_key']);

        $sizes = $this->resolveSizes($pricingData, $finishKey, $finishPricing);
        $size = $sizeKey !== '' ? ($sizes[$sizeKey] ?? null) : null;
        $variantSize = $this->buildVariantSizePayload($variantTemplate);
        if ($variantSize !== null && $variantTemplate?->variant_size_key === $sizeKey) {
            $size = $variantSize;
        }

        $incomingSize = is_array($incomingPayload['size'] ?? null) ? $incomingPayload['size'] : null;
        $resolvedSize = is_array($size) ? $size : $incomingSize;
        $calculatedBaseTotal = is_numeric($resolvedSize['price'] ?? null) ? round((float) $resolvedSize['price'], 2) : null;
        $baseTotal = $this->resolveMoneyValue([
            $attributes['base_total'] ?? null,
            $incomingPayload['base_total'] ?? null,
            $incomingPayload['base_price'] ?? null,
            $resolvedSize['price'] ?? null,
            $calculatedBaseTotal,
        ], 0.0);

        $extrasBreakdown = [];
        $calculatedExtrasTotal = 0.0;

        $extrasConfig = $pricingData['extras'] ?? [];
        $iterableExtras = is_array($extrasConfig) && array_is_list($extrasConfig)
            ? $extrasConfig
            : array_values(is_array($extrasConfig) ? $extrasConfig : []);

        foreach ($iterableExtras as $extra) {
            if (! is_array($extra) || ! isset($extra['key'])) {
                continue;
            }

            $key = (string) $extra['key'];
            $rawValue = $extras[$key] ?? null;
            $price = (float) ($extra['price'] ?? 0);
            $type = (string) ($extra['type'] ?? 'checkbox');
            $quantity = $type === 'quantity'
                ? max(0, (int) $rawValue)
                : ((bool) $rawValue ? 1 : 0);

            if ($quantity < 1) {
                continue;
            }

            $lineTotal = round($quantity * $price, 2);
            $calculatedExtrasTotal += $lineTotal;
            $extrasBreakdown[] = [
                'key' => $key,
                'label' => $extra['label'] ?? $key,
                'quantity' => $quantity,
                'unit_price' => $price,
                'total' => $lineTotal,
            ];
        }

        $incomingExtrasBreakdown = is_array($incomingPayload['extras_breakdown'] ?? null)
            ? $incomingPayload['extras_breakdown']
            : [];
        $resolvedExtrasBreakdown = $extrasBreakdown !== []
            ? $extrasBreakdown
            : $incomingExtrasBreakdown;

        $extrasTotal = $this->resolveMoneyValue([
            $attributes['extras_total'] ?? null,
            $incomingPayload['extras_total'] ?? null,
            $incomingPayload['extra_total'] ?? null,
            $calculatedExtrasTotal,
        ], 0.0);

        $calculatedDeliveryTotal = $deliveryOption ? round((float) $deliveryOption->price, 2) : null;
        $deliveryTotal = $this->resolveMoneyValue([
            $attributes['delivery_total'] ?? null,
            $incomingPayload['delivery_total'] ?? null,
            $incomingPayload['delivery_price'] ?? null,
            data_get($incomingPayload, 'delivery_option.price'),
            $calculatedDeliveryTotal,
        ], 0.0);

        $total = $this->resolveMoneyValue([
            $attributes['total'] ?? null,
            $incomingPayload['total'] ?? null,
            $incomingPayload['total_price'] ?? null,
        ], round($baseTotal + $extrasTotal + $deliveryTotal, 2));

        return [
            'base_total' => round($baseTotal, 2),
            'extras_total' => round($extrasTotal, 2),
            'delivery_total' => round($deliveryTotal, 2),
            'total' => round($total, 2),
            'quote_payload' => [
                'board_type_key' => $attributes['board_type_key'] ?? $template?->board_type_key,
                'board_style_key' => $attributes['board_style_key'] ?? $template?->board_style_key,
                'finish_key' => $finishKey,
                'size_key' => $sizeKey,
                'size' => $resolvedSize,
                'extras' => $extras,
                'extras_breakdown' => $resolvedExtrasBreakdown,
                'delivery_option' => $deliveryOption ? [
                    'id' => $deliveryOption->id,
                    'name' => $deliveryOption->name,
                    'price' => (float) $deliveryOption->price,
                ] : (is_array($incomingPayload['delivery_option'] ?? null) ? $incomingPayload['delivery_option'] : null),
                'delivery_option_id' => $deliveryOption?->id ?? ($attributes['delivery_option_id'] ?? $incomingPayload['delivery_option_id'] ?? null),
                'delivery_address' => $attributes['delivery_address'] ?? $incomingPayload['delivery_address'] ?? null,
                'customer_name' => $attributes['customer_name'] ?? $incomingPayload['customer_name'] ?? null,
                'organization_name' => $attributes['organization_name'] ?? $incomingPayload['organization_name'] ?? null,
                'email' => $attributes['customer_email'] ?? $incomingPayload['email'] ?? null,
                'customer_email' => $attributes['customer_email'] ?? $incomingPayload['customer_email'] ?? $incomingPayload['email'] ?? null,
                'base_total' => round($baseTotal, 2),
                'extras_total' => round($extrasTotal, 2),
                'delivery_total' => round($deliveryTotal, 2),
                'total' => round($total, 2),
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $pricingData
     * @return array<string, mixed>
     */
    protected function resolveSizes(array $pricingData, string $finishKey, BoardFinishPricing $finishPricing): array
    {
        $sizesByFinish = $pricingData['sizes_by_finish'] ?? null;

        if (is_array($sizesByFinish)) {
            $resolvedKey = $finishPricing->resolvePricingKey(array_keys($sizesByFinish), $finishKey);
            $resolved = $resolvedKey !== null
                ? ($sizesByFinish[$resolvedKey] ?? null)
                : reset($sizesByFinish);

            return is_array($resolved) ? $resolved : [];
        }

        return is_array($pricingData['sizes'] ?? null) ? $pricingData['sizes'] : [];
    }

    /**
     * @param  array<string, mixed>  $pricingData
     * @return array<int, string>
     */
    protected function availableFinishKeys(array $pricingData): array
    {
        $availableKeys = [];

        if (is_array($pricingData['sizes_by_finish'] ?? null)) {
            $availableKeys = array_keys($pricingData['sizes_by_finish']);
        }

        if ($availableKeys === [] && is_array($pricingData['finishes'] ?? null)) {
            $availableKeys = array_keys($pricingData['finishes']);
        }

        return $availableKeys;
    }

    /**
     * @param  array<int, mixed>  $candidates
     */
    protected function resolveMoneyValue(array $candidates, float $default): float
    {
        foreach ($candidates as $candidate) {
            if (! is_numeric($candidate)) {
                continue;
            }

            return round((float) $candidate, 2);
        }

        return round($default, 2);
    }

    protected function resolveVariantTemplate(
        ?Template $template,
        string $boardTypeKey,
        string $boardStyleKey,
        string $finishKey,
        string $sizeKey,
    ): ?Template {
        if ($template !== null
            && $template->board_type_key === $boardTypeKey
            && $template->board_style_key === $boardStyleKey
            && (string) $template->default_finish_key === $finishKey
            && (string) $template->variant_size_key === $sizeKey) {
            return $template;
        }

        if ($boardTypeKey === '' || $boardStyleKey === '' || $sizeKey === '') {
            return $template;
        }

        return Template::query()
            ->where('board_type_key', $boardTypeKey)
            ->where('board_style_key', $boardStyleKey)
            ->where('default_finish_key', $finishKey !== '' ? $finishKey : null)
            ->where('variant_size_key', $sizeKey)
            ->first() ?? $template;
    }

    /**
     * @return array<string, mixed>|null
     */
    protected function buildVariantSizePayload(?Template $template): ?array
    {
        if (! $template || ! $template->variant_size_key || ! $template->variant_size_label) {
            return null;
        }

        if ($template->price_on_application) {
            return [
                'label' => $template->variant_size_label,
                'price' => 'POA',
            ];
        }

        return [
            'label' => $template->variant_size_label,
            'price' => $template->price !== null ? round((float) $template->price, 2) : null,
        ];
    }
}
