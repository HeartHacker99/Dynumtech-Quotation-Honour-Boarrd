<script setup lang="ts">
import { useForm } from '@inertiajs/vue3';
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAppUrl } from '@/composables/useAppUrl';
import { index, store, update } from '@/routes/delivery-options';

const props = defineProps<{
    mode: 'create' | 'edit';
    deliveryOption?: {
        id: number;
        name: string;
        distance_label: string | null;
        description: string | null;
        price: number;
        is_active: boolean;
    };
}>();

const { appPath, appUrl } = useAppUrl();

const form = useForm({
    name: props.deliveryOption?.name ?? '',
    distance_label: props.deliveryOption?.distance_label ?? '',
    description: props.deliveryOption?.description ?? '',
    price: props.deliveryOption?.price?.toString() ?? '0.00',
    is_active: props.deliveryOption?.is_active ?? true,
});

const submit = () => {
    if (props.mode === 'create') {
        form.post(appPath(store().url));

        return;
    }

    form.put(appPath(update({ delivery_option: props.deliveryOption!.id }).url));
};
</script>

<template>
    <form class="brand-surface space-y-6 p-6 md:p-8" @submit.prevent="submit">
        <div class="grid gap-4 md:grid-cols-2">
            <div class="grid gap-2">
                <Label for="name">Name</Label>
                <Input id="name" v-model="form.name" />
                <InputError :message="form.errors.name" />
            </div>

            <div class="grid gap-2">
                <Label for="distance_label">Distance label</Label>
                <Input id="distance_label" v-model="form.distance_label" placeholder="e.g. Under 100 miles" />
                <InputError :message="form.errors.distance_label" />
            </div>
        </div>

        <div class="grid gap-4 md:grid-cols-2">
            <div class="grid gap-2">
                <Label for="price">Price</Label>
                <Input id="price" v-model="form.price" type="number" step="0.01" min="0" />
                <InputError :message="form.errors.price" />
            </div>

            <label class="flex items-end gap-3 pb-2 text-sm text-muted-foreground">
                <input v-model="form.is_active" type="checkbox" class="size-4 rounded border-sidebar-border">
                Active
            </label>
        </div>

        <div class="grid gap-2">
            <Label for="description">Description</Label>
            <textarea id="description" v-model="form.description" rows="4" class="brand-textarea" />
            <InputError :message="form.errors.description" />
        </div>

        <div class="flex items-center gap-3">
            <Button type="submit" :disabled="form.processing">
                {{ mode === 'create' ? 'Create delivery option' : 'Update delivery option' }}
            </Button>
            <Button type="button" variant="secondary" as-child>
                <a :href="appUrl(index())">Back to delivery options</a>
            </Button>
        </div>
    </form>
</template>
