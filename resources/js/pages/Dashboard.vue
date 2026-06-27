<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import {
    ArrowRight,
    CheckCircle2,
    CircleDashed,
    LayoutTemplate,
    Library,
    Sparkles,
    Users,
} from 'lucide-vue-next';
import PageHeader from '@/components/PageHeader.vue';
import StatCard from '@/components/StatCard.vue';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAppUrl } from '@/composables/useAppUrl';
import AppLayout from '@/layouts/AppLayout.vue';
import { formatHumanDateTime } from '@/lib/dates';
import { dashboard } from '@/routes';
import { index as quotationsIndex } from '@/routes/quotations';
import { index as templatesIndex } from '@/routes/templates';
import type { BreadcrumbItem } from '@/types';

type Metric = {
    label: string;
    value: number | string;
    description: string;
    icon: string;
};

type OverviewItem = {
    label: string;
    value: number;
    total: number;
    percentage: number;
    detail: string;
};

type QuickAction = {
    title: string;
    description: string;
    href: string;
};

type RecentQuotation = {
    id: number;
    name: string;
    organization: string | null;
    status: string;
    total: number;
    updated_at: string | null;
};

type RecentTemplate = {
    id: number;
    name: string;
    scope: string;
    owner: string | null;
    updated_at: string | null;
};

type FocusItem = {
    title: string;
    meta: string;
    value: string;
    complete?: boolean;
};

const props = defineProps<{
    hero: {
        eyebrow: string;
        title: string;
        description: string;
        roleLabel: string;
        name: string;
    };
    metrics: Metric[];
    overview: {
        title: string;
        description: string;
        items: OverviewItem[];
    };
    quickActions: QuickAction[];
    recentQuotations: RecentQuotation[];
    recentTemplates: RecentTemplate[];
    focusPanel: {
        title: string;
        description: string;
        items: FocusItem[];
        empty: string;
    };
    isSuperAdmin: boolean;
}>();

const { appUrl } = useAppUrl();

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Dashboard',
        href: dashboard(),
    },
];

const iconMap = {
    users: Users,
    templates: LayoutTemplate,
    library: Library,
    sparkles: Sparkles,
} as const;
</script>

<template>
    <Head title="Dashboard" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="brand-shell-section flex flex-col gap-7 p-5 md:p-7">
            <PageHeader
                :title="hero.title"
                :description="`${hero.description} Signed in as ${hero.name}.`"
            >
                <template #actions>
                    <div class="flex items-center gap-3">
                        <span
                            class="inline-flex rounded-full bg-primary/12 px-4 py-2 text-[0.78rem] font-semibold uppercase tracking-[0.2em] text-primary"
                        >
                            {{ hero.roleLabel }}
                        </span>
                    </div>
                </template>
            </PageHeader>

            <section class="brand-surface-strong overflow-hidden p-7 md:p-9">
                <div class="grid gap-8 lg:grid-cols-[1.7fr_1fr] lg:items-end">
                    <div class="space-y-5">
                        <p class="text-[0.76rem] font-semibold uppercase tracking-[0.25em] text-primary/80">
                            {{ hero.eyebrow }}
                        </p>
                        <div class="max-w-3xl space-y-3">
                            <h1 class="text-4xl font-semibold tracking-[-0.04em] md:text-[3.2rem]">
                                {{ hero.title }}
                            </h1>
                            <p class="text-lg leading-8 text-muted-foreground md:text-[1.16rem]">
                            {{ hero.description }}
                        </p>
                        </div>
                    </div>

                    <div class="brand-subtle grid gap-4 p-5">
                        <div class="flex items-center justify-between gap-3">
                            <div>
                                <p class="text-base font-semibold text-foreground">Dashboard pulse</p>
                                <p class="text-[0.96rem] leading-7 text-muted-foreground">
                                    {{ isSuperAdmin ? 'Monitor the whole platform.' : 'Focus on the next highest-value step.' }}
                                </p>
                            </div>
                            <Sparkles class="size-6 text-primary" />
                        </div>
                        <div class="grid grid-cols-2 gap-3">
                            <div class="rounded-2xl bg-background/70 p-4">
                                <p class="text-[0.72rem] uppercase tracking-[0.2em] text-muted-foreground">Quotations</p>
                                <p class="mt-2 text-3xl font-semibold tracking-[-0.03em]">{{ Number(metrics[0]?.value ?? 0).toLocaleString() }}</p>
                            </div>
                            <div class="rounded-2xl bg-background/70 p-4">
                                <p class="text-[0.72rem] uppercase tracking-[0.2em] text-muted-foreground">Delivery options</p>
                                <p class="mt-2 text-3xl font-semibold tracking-[-0.03em]">{{ Number(metrics[2]?.value ?? 0).toLocaleString() }}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section class="brand-dashboard-grid grid md:grid-cols-2 xl:grid-cols-4">
                <StatCard
                    v-for="metric in metrics"
                    :key="metric.label"
                    :label="metric.label"
                    :value="metric.value"
                    :description="metric.description"
                    :icon="iconMap[metric.icon as keyof typeof iconMap]"
                />
            </section>

            <section class="brand-dashboard-grid grid xl:grid-cols-[1.55fr_1fr]">
                <Card class="brand-surface border-0 shadow-none">
                    <CardHeader class="space-y-2 px-6 pt-6">
                        <CardTitle class="text-2xl tracking-[-0.02em]">{{ overview.title }}</CardTitle>
                        <p class="text-[0.98rem] leading-7 text-muted-foreground">
                            {{ overview.description }}
                        </p>
                    </CardHeader>
                    <CardContent class="space-y-5 px-6 pb-6">
                        <div
                            v-for="item in overview.items"
                            :key="item.label"
                            class="brand-subtle space-y-3 p-5"
                        >
                            <div class="flex items-center justify-between gap-4">
                                <div>
                                    <p class="text-[1.02rem] font-semibold text-foreground">{{ item.label }}</p>
                                    <p class="text-[0.96rem] leading-7 text-muted-foreground">{{ item.detail }}</p>
                                </div>
                                <div class="text-right">
                                    <p class="text-3xl font-semibold tracking-[-0.03em]">{{ item.percentage }}%</p>
                                    <p class="text-[0.72rem] uppercase tracking-[0.18em] text-muted-foreground">
                                        {{ item.value }}/{{ item.total }}
                                    </p>
                                </div>
                            </div>
                            <div class="h-2 overflow-hidden rounded-full bg-background/70">
                                <div
                                    class="h-full rounded-full"
                                    :style="{
                                        width: `${item.percentage}%`,
                                        backgroundImage: 'var(--brand-gradient)',
                                    }"
                                />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card class="brand-surface border-0 shadow-none">
                    <CardHeader class="space-y-2 px-6 pt-6">
                        <CardTitle class="text-2xl tracking-[-0.02em]">Quick actions</CardTitle>
                        <p class="text-[0.98rem] leading-7 text-muted-foreground">
                            Jump straight into the workflows that matter most from this dashboard.
                        </p>
                    </CardHeader>
                    <CardContent class="space-y-3 px-6 pb-6">
                        <Link
                            v-for="action in quickActions"
                            :key="action.title"
                            :href="action.href"
                            class="brand-subtle flex items-center justify-between gap-4 p-5 transition-colors hover:bg-accent/70"
                        >
                            <div class="space-y-1">
                                <p class="text-[1rem] font-semibold text-foreground">{{ action.title }}</p>
                                <p class="text-[0.96rem] leading-7 text-muted-foreground">
                                    {{ action.description }}
                                </p>
                            </div>
                            <ArrowRight class="size-5 shrink-0 text-primary" />
                        </Link>
                    </CardContent>
                </Card>
            </section>

            <section class="brand-dashboard-grid grid xl:grid-cols-[1fr_1fr_0.95fr]">
                <Card class="brand-surface border-0 shadow-none">
                    <CardHeader class="flex flex-row items-center justify-between gap-4 px-6 pt-6">
                        <div class="space-y-1">
                            <CardTitle class="text-2xl tracking-[-0.02em]">Recent quotations</CardTitle>
                            <p class="text-[0.96rem] leading-7 text-muted-foreground">
                                Latest quotation activity tied to the new pricing workflow.
                            </p>
                        </div>
                        <Button variant="secondary" size="sm" as-child>
                            <Link :href="appUrl(quotationsIndex())">View all</Link>
                        </Button>
                    </CardHeader>
                    <CardContent class="space-y-3 px-6 pb-6">
                        <template v-if="recentQuotations.length">
                            <div
                                v-for="quotation in recentQuotations"
                                :key="quotation.id"
                                class="brand-subtle space-y-2 p-5"
                            >
                                <div class="flex items-start justify-between gap-4">
                                    <div class="space-y-1">
                                        <p class="text-[1rem] font-semibold text-foreground">{{ quotation.name }}</p>
                                        <p class="text-[0.95rem] leading-7 text-muted-foreground">
                                            {{ quotation.organization || 'No organization provided' }}
                                        </p>
                                    </div>
                                    <span class="rounded-full bg-background/70 px-3 py-1.5 text-[0.78rem] font-medium text-muted-foreground">
                                        {{ quotation.status }}
                                    </span>
                                </div>
                                <p class="text-[0.72rem] uppercase tracking-[0.18em] text-muted-foreground">
                                    Total £{{ quotation.total.toFixed(2) }} | Updated {{ formatHumanDateTime(quotation.updated_at) }}
                                </p>
                            </div>
                        </template>
                        <p v-else class="text-sm text-muted-foreground">
                            No quotation activity yet. Start by creating the first quotation.
                        </p>
                    </CardContent>
                </Card>

                <Card class="brand-surface border-0 shadow-none">
                    <CardHeader class="flex flex-row items-center justify-between gap-4 px-6 pt-6">
                        <div class="space-y-1">
                            <CardTitle class="text-2xl tracking-[-0.02em]">Recent templates</CardTitle>
                            <p class="text-[0.96rem] leading-7 text-muted-foreground">
                                {{ isSuperAdmin ? 'Latest reusable layouts entering the library.' : 'Recent shared and private template updates.' }}
                            </p>
                        </div>
                        <Button variant="secondary" size="sm" as-child>
                            <Link :href="templatesIndex()">View all</Link>
                        </Button>
                    </CardHeader>
                    <CardContent class="space-y-3 px-6 pb-6">
                        <template v-if="recentTemplates.length">
                            <div
                                v-for="template in recentTemplates"
                                :key="template.id"
                                class="brand-subtle space-y-2 p-5"
                            >
                                <div class="flex items-start justify-between gap-4">
                                    <div class="space-y-1">
                                        <p class="text-[1rem] font-semibold text-foreground">{{ template.name }}</p>
                                        <p class="text-[0.95rem] leading-7 text-muted-foreground">
                                            {{ template.owner ?? 'Unknown owner' }}
                                        </p>
                                    </div>
                                    <span class="rounded-full bg-primary/10 px-3 py-1.5 text-[0.78rem] font-medium text-primary">
                                        {{ template.scope }}
                                    </span>
                                </div>
                                <p class="text-[0.72rem] uppercase tracking-[0.18em] text-muted-foreground">
                                    Updated {{ formatHumanDateTime(template.updated_at) }}
                                </p>
                            </div>
                        </template>
                        <p v-else class="text-sm text-muted-foreground">
                            No templates yet. Save the first reusable layout to build momentum.
                        </p>
                    </CardContent>
                </Card>

                <Card class="brand-surface border-0 shadow-none">
                    <CardHeader class="space-y-2 px-6 pt-6">
                        <CardTitle class="text-2xl tracking-[-0.02em]">{{ focusPanel.title }}</CardTitle>
                        <p class="text-[0.98rem] leading-7 text-muted-foreground">
                            {{ focusPanel.description }}
                        </p>
                    </CardHeader>
                    <CardContent class="space-y-3 px-6 pb-6">
                        <div
                            v-if="focusPanel.items.length"
                            v-for="item in focusPanel.items"
                            :key="item.title"
                            class="brand-subtle flex items-start gap-4 p-5"
                        >
                            <component
                                :is="item.complete ? CheckCircle2 : CircleDashed"
                                class="mt-0.5 size-6 shrink-0"
                                :class="item.complete ? 'text-primary' : 'text-muted-foreground'"
                            />
                            <div class="min-w-0 space-y-1">
                                <div class="flex items-start justify-between gap-3">
                                    <p class="text-[1rem] font-semibold text-foreground">{{ item.title }}</p>
                                    <span class="text-[0.72rem] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                                        {{ item.value }}
                                    </span>
                                </div>
                                <p class="text-[0.95rem] leading-7 text-muted-foreground">{{ item.meta }}</p>
                            </div>
                        </div>
                        <p v-else class="text-sm text-muted-foreground">
                            {{ focusPanel.empty }}
                        </p>
                    </CardContent>
                </Card>
            </section>
        </div>
    </AppLayout>
</template>
