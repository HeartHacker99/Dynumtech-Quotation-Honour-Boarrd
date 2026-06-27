<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import UserForm from '@/components/users/UserForm.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { edit, index } from '@/routes/users';
import type { BreadcrumbItem } from '@/types';

type UserRecord = {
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
    userRecord: UserRecord;
}>();

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Profiles',
        href: index(),
    },
    {
        title: props.userRecord.name,
        href: edit({ user: props.userRecord.id }),
    },
];
</script>

<template>
    <Head :title="`Edit ${userRecord.name}`" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 md:p-6">
            <UserForm mode="edit" :user-record="userRecord" />
        </div>
    </AppLayout>
</template>
