<script setup lang="ts">
import { useForm } from '@inertiajs/vue3';
import { ref, watch } from 'vue';
import FileUploader from '@/components/FileUploader.vue';
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { index, store, update } from '@/routes/images';

type ImageRecord = {
    id: number;
    title: string;
    alt_text: string | null;
    file_path: string;
    file_url: string;
};

const props = defineProps<{
    mode: 'create' | 'edit';
    imageRecord?: ImageRecord;
}>();

const previewUrl = ref<string | null>(props.imageRecord?.file_url ?? null);
const hideExistingPreview = ref(false);

const form = useForm({
    _method: props.mode === 'edit' ? 'put' : 'post',
    title: props.imageRecord?.title ?? '',
    alt_text: props.imageRecord?.alt_text ?? '',
    file: null as File | null,
});

watch(
    () => form.file,
    (file) => {
        if (file) {
            hideExistingPreview.value = false;
            previewUrl.value = URL.createObjectURL(file);

            return;
        }

        previewUrl.value = hideExistingPreview.value
            ? null
            : (props.imageRecord?.file_url ?? null);
    },
);

const removeImagePreview = () => {
    form.file = null;
    hideExistingPreview.value = true;
    previewUrl.value = null;
};

const submit = () => {
    if (props.mode === 'create') {
        form.post(store().url, {
            forceFormData: true,
        });

        return;
    }

    form.post(update({ image: props.imageRecord!.id }).url, {
        forceFormData: true,
    });
};
</script>

<template>
    <div class="brand-surface space-y-6 p-6 md:p-8">
        <div class="space-y-1">
            <h2 class="text-xl font-semibold tracking-tight">
                {{ mode === 'create' ? 'Upload image asset' : 'Edit image asset' }}
            </h2>
            <p class="text-sm text-muted-foreground">
                Manage shared editor assets for later Fabric.js integration.
            </p>
        </div>

        <form class="space-y-6" @submit.prevent="submit">
            <div class="grid gap-6 md:grid-cols-2">
                <div class="grid gap-2">
                    <Label for="title">Title</Label>
                    <Input id="title" v-model="form.title" />
                    <InputError :message="form.errors.title" />
                </div>

                <div class="grid gap-2">
                    <Label for="alt_text">Alt text</Label>
                    <Input
                        id="alt_text"
                        v-model="form.alt_text"
                        placeholder="Optional accessible description"
                    />
                    <InputError :message="form.errors.alt_text" />
                </div>
            </div>

            <FileUploader
                id="file"
                label="Asset image"
                v-model="form.file"
                :preview-url="previewUrl"
                :error="form.errors.file"
                help-text="Upload a shared image asset for the editor library."
                @remove="removeImagePreview"
            />

            <div class="flex flex-wrap items-center gap-3">
                <Button type="submit" :disabled="form.processing">
                    {{ mode === 'create' ? 'Upload image' : 'Save changes' }}
                </Button>
                <Button variant="secondary" as-child>
                    <a :href="index().url">Back to images</a>
                </Button>
            </div>
        </form>
    </div>
</template>
