<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import UserForm from '@/components/users/UserForm.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { create, index } from '@/routes/users';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Profiles',
        href: index(),
    },
    {
        title: 'Create',
        href: create(),
    },
];
</script>

<template>
    <Head title="Create User" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 md:p-6">
            <UserForm mode="create" />
        </div>
    </AppLayout>
</template>
