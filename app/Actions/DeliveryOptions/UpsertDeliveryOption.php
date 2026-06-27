<?php

namespace App\Actions\DeliveryOptions;

use App\Models\DeliveryOption;

class UpsertDeliveryOption
{
    /**
     * @param  array<string, mixed>  $attributes
     */
    public function handle(array $attributes, ?DeliveryOption $deliveryOption = null): DeliveryOption
    {
        $deliveryOption ??= new DeliveryOption;
        $deliveryOption->fill($attributes);
        $deliveryOption->save();

        return $deliveryOption->refresh();
    }
}
