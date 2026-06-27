<?php

namespace App\Http\Controllers;

use App\Actions\DeliveryOptions\UpsertDeliveryOption;
use App\Http\Requests\StoreDeliveryOptionRequest;
use App\Http\Requests\UpdateDeliveryOptionRequest;
use App\Models\DeliveryOption;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class DeliveryOptionController extends Controller
{
    public function index(): Response
    {
        $this->authorize('viewAny', DeliveryOption::class);

        return Inertia::render('DeliveryOptions/Index', [
            'deliveryOptions' => DeliveryOption::query()
                ->ordered()
                ->get()
                ->map(fn (DeliveryOption $deliveryOption): array => [
                    'id' => $deliveryOption->id,
                    'name' => $deliveryOption->name,
                    'distance_label' => $deliveryOption->distance_label,
                    'description' => $deliveryOption->description,
                    'price' => (float) $deliveryOption->price,
                    'is_active' => $deliveryOption->is_active,
                    'updated_at' => $deliveryOption->updated_at?->toDateTimeString(),
                ]),
        ]);
    }

    public function create(): Response
    {
        $this->authorize('create', DeliveryOption::class);

        return Inertia::render('DeliveryOptions/Create');
    }

    public function store(
        StoreDeliveryOptionRequest $request,
        UpsertDeliveryOption $upsertDeliveryOption,
    ): RedirectResponse {
        $this->authorize('create', DeliveryOption::class);
        $upsertDeliveryOption->handle($request->validated());

        return to_route('delivery-options.index');
    }

    public function edit(DeliveryOption $delivery_option): Response
    {
        $this->authorize('update', $delivery_option);

        return Inertia::render('DeliveryOptions/Edit', [
            'deliveryOption' => $delivery_option,
        ]);
    }

    public function update(
        UpdateDeliveryOptionRequest $request,
        DeliveryOption $delivery_option,
        UpsertDeliveryOption $upsertDeliveryOption,
    ): RedirectResponse {
        $this->authorize('update', $delivery_option);
        $upsertDeliveryOption->handle($request->validated(), $delivery_option);

        return to_route('delivery-options.index');
    }

    public function destroy(DeliveryOption $delivery_option): RedirectResponse
    {
        $this->authorize('delete', $delivery_option);

        $delivery_option->delete();

        return to_route('delivery-options.index');
    }
}
