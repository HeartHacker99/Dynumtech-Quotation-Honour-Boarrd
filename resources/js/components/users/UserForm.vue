<script setup lang="ts">
import { useForm } from '@inertiajs/vue3';
import { computed, ref, watch } from 'vue';
import FileUploader from '@/components/FileUploader.vue';
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { index, store, update } from '@/routes/users';

type UserFormRecord = {
    id: number;
    name: string;
    email: string;
    organisation_name: string | null;
    is_super_admin: boolean;
    is_active: boolean;
    profile_photo_path: string | null;
    profile_photo_url: string | null;
    logo_path: string | null;
    logo_url: string | null;
};

const props = defineProps<{
    mode: 'create' | 'edit';
    userRecord?: UserFormRecord;
}>();

const profilePhotoPreviewUrl = ref<string | null>(
    props.userRecord?.profile_photo_url ?? null,
);
const logoPreviewUrl = ref<string | null>(props.userRecord?.logo_url ?? null);

const form = useForm({
    name: props.userRecord?.name ?? '',
    email: props.userRecord?.email ?? '',
    password: '',
    password_confirmation: '',
    organisation_name: props.userRecord?.organisation_name ?? '',
    is_super_admin: props.userRecord?.is_super_admin ?? false,
    is_active: props.userRecord?.is_active ?? true,
    profile_photo: null as File | null,
    remove_profile_photo: false,
    logo: null as File | null,
    remove_logo: false,
});

watch(
    () => form.profile_photo,
    (file) => {
        if (file) {
            profilePhotoPreviewUrl.value = URL.createObjectURL(file);
            form.remove_profile_photo = false;

            return;
        }

        if (form.remove_profile_photo) {
            profilePhotoPreviewUrl.value = null;

            return;
        }

        profilePhotoPreviewUrl.value = props.userRecord?.profile_photo_url ?? null;
    },
);

watch(
    () => form.logo,
    (file) => {
        if (file) {
            logoPreviewUrl.value = URL.createObjectURL(file);
            form.remove_logo = false;

            return;
        }

        if (form.remove_logo) {
            logoPreviewUrl.value = null;

            return;
        }

        logoPreviewUrl.value = props.userRecord?.logo_url ?? null;
    },
);

const pageTitle = computed(() =>
    props.mode === 'create' ? 'Create user' : 'Edit user',
);

const pageDescription = computed(() =>
    props.mode === 'create'
        ? 'Add a new user profile and assign their access level.'
        : 'Update account details, access level, profile photo, and logo settings.',
);

const submit = () => {
    if (props.mode === 'create') {
        form.post(store().url, {
            forceFormData: true,
        });

        return;
    }

    form.transform((data) => ({
        ...data,
        _method: 'put',
    })).post(update({ user: props.userRecord!.id }).url, {
        forceFormData: true,
    });
};

const removeProfilePhoto = () => {
    form.profile_photo = null;
    form.remove_profile_photo = true;
    profilePhotoPreviewUrl.value = null;
};

const removeLogo = () => {
    form.logo = null;
    form.remove_logo = true;
    logoPreviewUrl.value = null;
};
</script>

<template>
    <div class="brand-surface space-y-6 p-6 md:p-8">
        <div class="space-y-1">
            <h2 class="text-xl font-semibold tracking-tight">{{ pageTitle }}</h2>
            <p class="text-sm text-muted-foreground">{{ pageDescription }}</p>
        </div>

        <form class="space-y-6" @submit.prevent="submit">
            <div class="grid gap-6 md:grid-cols-2">
                <div class="grid gap-2">
                    <Label for="name">Name</Label>
                    <Input id="name" v-model="form.name" autocomplete="name" />
                    <InputError :message="form.errors.name" />
                </div>

                <div class="grid gap-2">
                    <Label for="email">Email address</Label>
                    <Input
                        id="email"
                        v-model="form.email"
                        type="email"
                        autocomplete="email"
                    />
                    <InputError :message="form.errors.email" />
                </div>
            </div>

            <div class="grid gap-6 md:grid-cols-2">
                <div class="grid gap-2">
                    <Label for="organisation_name">Organisation</Label>
                    <Input
                        id="organisation_name"
                        v-model="form.organisation_name"
                        placeholder="Optional organisation name"
                    />
                    <InputError :message="form.errors.organisation_name" />
                </div>

                <FileUploader
                    id="profile_photo"
                    label="Profile photo"
                    v-model="form.profile_photo"
                    :preview-url="profilePhotoPreviewUrl"
                    :error="form.errors.profile_photo"
                    help-text="Upload an optional profile image for the user avatar."
                    @remove="removeProfilePhoto"
                />
            </div>

            <div class="grid gap-6 md:grid-cols-2">
                <FileUploader
                    id="logo"
                    label="Logo / crest"
                    v-model="form.logo"
                    :preview-url="logoPreviewUrl"
                    :error="form.errors.logo"
                    help-text="Upload a crest or logo for this user profile."
                    @remove="removeLogo"
                />

                <div class="brand-subtle grid content-start gap-3 rounded-xl p-4">
                    <h3 class="text-sm font-semibold text-foreground">
                        Avatar usage
                    </h3>
                    <p class="text-sm text-muted-foreground">
                        Profile photo is used for the user avatar across the app.
                        Logo or crest stays available as separate organisation artwork.
                    </p>
                </div>
            </div>

            <div class="grid gap-6 md:grid-cols-2">
                <div class="grid gap-2">
                    <Label for="password">
                        {{ mode === 'create' ? 'Password' : 'New password' }}
                    </Label>
                    <Input
                        id="password"
                        v-model="form.password"
                        type="password"
                        autocomplete="new-password"
                    />
                    <p class="text-xs text-muted-foreground">
                        {{
                            mode === 'create'
                                ? 'Set the initial password for this user.'
                                : 'Leave blank to keep the current password.'
                        }}
                    </p>
                    <InputError :message="form.errors.password" />
                </div>

                <div class="grid gap-2">
                    <Label for="password_confirmation">
                        Confirm password
                    </Label>
                    <Input
                        id="password_confirmation"
                        v-model="form.password_confirmation"
                        type="password"
                        autocomplete="new-password"
                    />
                </div>
            </div>

            <div class="brand-subtle grid gap-4 p-4">
                <div class="flex items-start gap-3">
                    <Checkbox
                        id="is_super_admin"
                        :model-value="form.is_super_admin"
                        @update:model-value="
                            form.is_super_admin = Boolean($event)
                        "
                    />
                    <div class="space-y-1">
                        <Label for="is_super_admin">Super admin</Label>
                        <p class="text-sm text-muted-foreground">
                            Grants access to the full management platform.
                        </p>
                    </div>
                </div>
                <InputError :message="form.errors.is_super_admin" />

                <div class="flex items-start gap-3">
                    <Checkbox
                        id="is_active"
                        :model-value="form.is_active"
                        @update:model-value="form.is_active = Boolean($event)"
                    />
                    <div class="space-y-1">
                        <Label for="is_active">Active account</Label>
                        <p class="text-sm text-muted-foreground">
                            Inactive users remain stored but can be treated as
                            disabled later.
                        </p>
                    </div>
                </div>
                <InputError :message="form.errors.is_active" />
            </div>

            <div class="flex flex-wrap items-center gap-3">
                <Button type="submit" :disabled="form.processing">
                    {{ mode === 'create' ? 'Create user' : 'Save changes' }}
                </Button>
                <Button variant="secondary" as-child>
                    <a :href="index().url">Back to users</a>
                </Button>
            </div>
        </form>
    </div>
</template>
