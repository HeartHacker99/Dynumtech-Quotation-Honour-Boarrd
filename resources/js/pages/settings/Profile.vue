<script setup lang="ts">
import { Head, Link, useForm, usePage } from '@inertiajs/vue3';
import { computed, ref, watch } from 'vue';
import DeleteUser from '@/components/DeleteUser.vue';
import FileUploader from '@/components/FileUploader.vue';
import Heading from '@/components/Heading.vue';
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/AppLayout.vue';
import SettingsLayout from '@/layouts/settings/Layout.vue';
import { edit, update } from '@/routes/profile';
import { send } from '@/routes/verification';
import type { BreadcrumbItem } from '@/types';

type Props = {
    mustVerifyEmail: boolean;
    status?: string;
};

defineProps<Props>();

const breadcrumbItems: BreadcrumbItem[] = [
    {
        title: 'Profile settings',
        href: edit(),
    },
];

const page = usePage();
const user = computed(() => page.props.auth.user!);
const profilePhotoPreviewUrl = ref<string | null>(
    user.value.profile_photo_url ?? user.value.avatar ?? null,
);

const form = useForm({
    name: user.value.name,
    email: user.value.email,
    profile_photo: null as File | null,
    remove_profile_photo: false,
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

        profilePhotoPreviewUrl.value =
            user.value.profile_photo_url ?? user.value.avatar ?? null;
    },
);

const submit = () => {
    form.transform((data) => ({
        ...data,
        _method: 'patch',
    })).post(update().url, {
        forceFormData: true,
        preserveScroll: true,
    });
};

const removeProfilePhoto = () => {
    form.profile_photo = null;
    form.remove_profile_photo = true;
    profilePhotoPreviewUrl.value = null;
};
</script>

<template>
    <AppLayout :breadcrumbs="breadcrumbItems">
        <Head title="Profile settings" />

        <h1 class="sr-only">Profile settings</h1>

        <SettingsLayout>
            <div class="flex flex-col space-y-6">
                <Heading
                    variant="small"
                    title="Profile information"
                    description="Update your name, email address, and profile photo"
                />

                <form class="space-y-6" @submit.prevent="submit">
                    <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_620px]">
                        <div class="space-y-6">
                            <div class="grid gap-2">
                                <Label for="name">Name</Label>
                                <Input
                                    id="name"
                                    v-model="form.name"
                                    class="mt-1 block w-full"
                                    required
                                    autocomplete="name"
                                    placeholder="Full name"
                                />
                                <InputError
                                    class="mt-2"
                                    :message="form.errors.name"
                                />
                            </div>

                            <div class="grid gap-2">
                                <Label for="email">Email address</Label>
                                <Input
                                    id="email"
                                    v-model="form.email"
                                    type="email"
                                    class="mt-1 block w-full"
                                    required
                                    autocomplete="username"
                                    placeholder="Email address"
                                />
                                <InputError
                                    class="mt-2"
                                    :message="form.errors.email"
                                />
                            </div>

                            <div
                                v-if="
                                    mustVerifyEmail && !user.email_verified_at
                                "
                            >
                                <p class="-mt-4 text-sm text-muted-foreground">
                                    Your email address is unverified.
                                    <Link
                                        :href="send()"
                                        as="button"
                                        class="text-foreground underline decoration-neutral-300 underline-offset-4 transition-colors duration-300 ease-out hover:decoration-current! dark:decoration-neutral-500"
                                    >
                                        Click here to resend the verification
                                        email.
                                    </Link>
                                </p>

                                <div
                                    v-if="status === 'verification-link-sent'"
                                    class="mt-2 text-sm font-medium text-primary"
                                >
                                    A new verification link has been sent to
                                    your email address.
                                </div>
                            </div>
                        </div>

                        <div class="brand-surface h-fit p-5">
                            <FileUploader
                                id="profile_photo"
                                label="Profile photo"
                                v-model="form.profile_photo"
                                :preview-url="profilePhotoPreviewUrl"
                                :error="form.errors.profile_photo"
                                help-text="Upload a personal avatar used throughout the admin panel."
                                @remove="removeProfilePhoto"
                            />
                        </div>
                    </div>

                    <div class="flex items-center gap-4">
                        <Button
                            :disabled="form.processing"
                            data-test="update-profile-button"
                        >
                            Save
                        </Button>

                        <Transition
                            enter-active-class="transition ease-in-out"
                            enter-from-class="opacity-0"
                            leave-active-class="transition ease-in-out"
                            leave-to-class="opacity-0"
                        >
                            <p
                                v-show="form.recentlySuccessful"
                                class="text-sm text-muted-foreground"
                            >
                                Saved.
                            </p>
                        </Transition>
                    </div>
                </form>
            </div>

            <DeleteUser />
        </SettingsLayout>
    </AppLayout>
</template>
