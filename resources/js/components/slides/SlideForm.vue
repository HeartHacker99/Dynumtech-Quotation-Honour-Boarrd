<script setup lang="ts">
import { useForm } from '@inertiajs/vue3';
import { computed, ref, watch } from 'vue';
import FileUploader from '@/components/FileUploader.vue';
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { index as editorIndex } from '@/routes/editor';
import { index, store, update } from '@/routes/slides';

type UserOption = {
    id: number;
    name: string;
};

type TemplateOption = {
    id: number;
    name: string;
    user_id: number | null;
    is_global: boolean;
};

type SlideRecord = {
    id: number;
    user_id: number;
    template_id: number | null;
    name: string;
    duration: number;
    preview_image_path: string | null;
    preview_image_url: string | null;
};

const props = defineProps<{
    mode: 'create' | 'edit';
    isSuperAdmin: boolean;
    users: UserOption[];
    templates: TemplateOption[];
    slideRecord?: SlideRecord;
}>();

const previewUrl = ref<string | null>(props.slideRecord?.preview_image_url ?? null);

const form = useForm({
    _method: props.mode === 'edit' ? 'put' : 'post',
    user_id: props.slideRecord?.user_id ?? props.users[0]?.id ?? 0,
    template_id: props.slideRecord?.template_id?.toString() ?? '',
    name: props.slideRecord?.name ?? '',
    duration: props.slideRecord?.duration ?? 10,
    preview_image: null as File | null,
    remove_preview_image: false,
});

watch(
    () => form.preview_image,
    (file) => {
        if (file) {
            previewUrl.value = URL.createObjectURL(file);
            form.remove_preview_image = false;

            return;
        }

        previewUrl.value = form.remove_preview_image
            ? null
            : (props.slideRecord?.preview_image_url ?? null);
    },
);

const visibleTemplates = computed(() =>
    props.templates.filter(
        (template) => template.is_global || template.user_id === Number(form.user_id),
    ),
);

const submit = () => {
    if (props.mode === 'create') {
        form.post(store().url, {
            forceFormData: true,
        });

        return;
    }

    form.post(update({ slide: props.slideRecord!.id }).url, {
        forceFormData: true,
    });
};

const removePreview = () => {
    form.preview_image = null;
    form.remove_preview_image = true;
    previewUrl.value = null;
};
</script>

<template>
    <div class="brand-surface space-y-6 p-6 md:p-8">
        <div class="space-y-1">
            <h2 class="text-xl font-semibold tracking-tight">
                {{ mode === 'create' ? 'Create slide' : 'Edit slide' }}
            </h2>
            <p class="text-sm text-muted-foreground">
                Manage the slide owner, template link, duration, and preview image without exposing technical JSON.
            </p>
        </div>

        <form class="space-y-6" @submit.prevent="submit">
            <div class="grid gap-6 md:grid-cols-2">
                <div v-if="isSuperAdmin" class="grid gap-2">
                    <Label for="user_id">Owner</Label>
                    <select
                        id="user_id"
                        v-model="form.user_id"
                        class="brand-select"
                    >
                        <option v-for="user in users" :key="user.id" :value="user.id">
                            {{ user.name }}
                        </option>
                    </select>
                    <InputError :message="form.errors.user_id" />
                </div>

                <div class="grid gap-2">
                    <Label for="template_id">Template</Label>
                    <select
                        id="template_id"
                        v-model="form.template_id"
                        class="brand-select"
                    >
                        <option value="">No template</option>
                        <option
                            v-for="template in visibleTemplates"
                            :key="template.id"
                            :value="template.id.toString()"
                        >
                            {{ template.name }}
                            {{ template.is_global ? '(Shared)' : '(Private)' }}
                        </option>
                    </select>
                    <InputError :message="form.errors.template_id" />
                </div>
            </div>

            <div class="grid gap-6 md:grid-cols-2">
                <div class="grid gap-2">
                    <Label for="name">Slide name</Label>
                    <Input id="name" v-model="form.name" />
                    <InputError :message="form.errors.name" />
                </div>

                <div class="grid gap-2">
                    <Label for="duration">Duration (seconds)</Label>
                    <Input
                        id="duration"
                        v-model="form.duration"
                        type="number"
                        min="1"
                        max="3600"
                    />
                    <InputError :message="form.errors.duration" />
                </div>
            </div>

            <FileUploader
                id="preview_image"
                label="Preview image"
                v-model="form.preview_image"
                :preview-url="previewUrl"
                :error="form.errors.preview_image"
                help-text="Optional preview used in the slide library."
                @remove="removePreview"
            />

            <div class="brand-subtle space-y-3 p-4">
                <div class="space-y-1">
                    <h3 class="font-medium text-foreground">Slide design</h3>
                    <p class="text-sm text-muted-foreground">
                        Canvas layout and content are managed inside the visual editor. Use this form only for slide details.
                    </p>
                </div>

                <Button variant="secondary" as-child>
                    <a :href="mode === 'edit' && slideRecord ? editorIndex({ query: { slide: slideRecord.id } }).url : editorIndex().url">
                        Open in editor
                    </a>
                </Button>
            </div>

            <div class="flex flex-wrap items-center gap-3">
                <Button type="submit" :disabled="form.processing">
                    {{ mode === 'create' ? 'Create slide' : 'Save changes' }}
                </Button>
                <Button variant="secondary" as-child>
                    <a :href="index().url">Back to slides</a>
                </Button>
            </div>
        </form>
    </div>
</template>
