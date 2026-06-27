<script setup lang="ts">
import { Link } from '@inertiajs/vue3';
import AppLogoIcon from '@/components/AppLogoIcon.vue';
import { home } from '@/routes';

defineProps<{
    title?: string;
    description?: string;
}>();
</script>

<template>
    <div
        class="relative flex min-h-svh flex-col items-center justify-center overflow-hidden p-6 md:p-10"
        style="background: var(--brand-page)"
    >
        <div class="pointer-events-none absolute inset-0">
            <div
                class="absolute inset-x-0 top-0 h-64 bg-[var(--brand-gradient)] opacity-25 blur-3xl dark:opacity-15"
            ></div>
            <div
                class="absolute top-24 -left-16 h-64 w-64 rounded-full bg-secondary/45 blur-3xl dark:bg-primary/18"
            ></div>
            <div
                class="absolute -right-16 bottom-16 h-72 w-72 rounded-full bg-primary/30 blur-3xl dark:bg-secondary/12"
            ></div>
        </div>

        <div class="relative w-full max-w-sm">
            <div
                class="flex flex-col gap-8 rounded-[1.9rem] border border-[color:color-mix(in_srgb,var(--primary)_24%,white)] bg-white/95 p-7 shadow-[0_24px_70px_-32px_rgba(27,78,60,0.4)] backdrop-blur-sm md:p-8 dark:border-[color:color-mix(in_srgb,var(--primary)_20%,transparent)] dark:bg-[rgba(12,26,23,0.9)]"
            >
                <div class="flex flex-col items-center gap-4">
                    <Link
                        :href="home()"
                        class="flex flex-col items-center gap-2 font-medium"
                    >
                        <div
                            class="mb-1 flex items-center justify-center rounded-md"
                            style="width: 14rem"
                        >
                            <AppLogoIcon
                                class="size-9 fill-current text-[var(--foreground)] dark:text-white"
                            />
                        </div>
                        <span class="sr-only">{{ title }}</span>
                    </Link>
                    <div class="space-y-2 text-center">
                        <h1
                            class="text-2xl font-semibold tracking-[-0.02em] text-foreground"
                        >
                            {{ title }}
                        </h1>
                        <p class="text-center text-sm text-muted-foreground">
                            {{ description }}
                        </p>
                    </div>
                </div>
                <slot />
            </div>
        </div>
    </div>
</template>
