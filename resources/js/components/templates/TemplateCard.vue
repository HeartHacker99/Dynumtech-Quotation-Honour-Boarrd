<script setup lang="ts">
import { Link, router } from '@inertiajs/vue3';
import { ArrowDown, ArrowUp, GripVertical, Pencil } from 'lucide-vue-next';
import ConfirmDialog from '@/components/ConfirmDialog.vue';
import { Button } from '@/components/ui/button';
import { formatHumanDateTime } from '@/lib/dates';
import { destroy, edit, reorder } from '@/routes/templates';

type TemplateCardItem = {
    id: number;
    name: string;
    description: string | null;
    category_id: number | null;
    category_name: string | null;
    category_slug: string | null;
    category_icon: string | null;
    is_global: boolean;
    order_column: number;
    thumbnail_url: string | null;
    owner_name: string | null;
    updated_at: string | null;
    board_type_key?: string | null;
    board_style_key?: string | null;
    board_size_key?: string | null;
    template_type?: string | null;
    editor_mode?: string | null;
    visibility?: string | null;
    readiness_status?: string | null;
    is_active?: boolean;
    template_payload?: {
        objects?: Array<Record<string, unknown>>;
    } | null;
    editable_zones?: Array<Record<string, unknown>> | null;
    template_schema?: Record<string, unknown> | null;
    can_manage: boolean;
    can_move_up: boolean;
    can_move_down: boolean;
};

const props = defineProps<{
    template: TemplateCardItem;
    isSuperAdmin: boolean;
    canReorder?: boolean;
}>();

const move = (direction: 'up' | 'down') => {
    router.patch(
        reorder({ template: props.template.id }).url,
        { direction },
        { preserveScroll: true },
    );
};

const remove = () => {
    const returnTo =
        typeof window !== 'undefined'
            ? window.location.pathname + window.location.search
            : '/templates';

    router.delete(destroy({ template: props.template.id }).url, {
        data: { return_to: returnTo },
        preserveScroll: true,
    });
};
</script>

<template>
    <div class="group brand-surface overflow-hidden">
        <div
            class="relative flex aspect-[16/9] items-center justify-center bg-[var(--brand-gradient)]"
        >
            <div
                v-if="canReorder"
                class="absolute top-3 right-3 z-10 rounded-full border border-white/60 bg-black/50 p-2 text-white opacity-0 shadow-sm transition-opacity duration-200 group-hover:opacity-100"
            >
                <GripVertical class="size-4" />
            </div>
            <img
                v-if="template.thumbnail_url"
                :src="template.thumbnail_url"
                :alt="template.name"
                class="size-full object-cover"
            />
            <div v-else class="px-6 text-center">
                <p class="text-sm font-semibold text-foreground">
                    {{ template.name }}
                </p>
                <p class="mt-1 text-xs text-muted-foreground">
                    Thumbnail not uploaded
                </p>
            </div>
        </div>

        <div class="space-y-4 p-5">
            <div class="flex items-start justify-between gap-3">
                <div class="space-y-1">
                    <div class="flex flex-wrap items-center gap-2">
                        <h3 class="font-semibold text-foreground">
                            {{ template.name }}
                        </h3>
                        <span
                            class="inline-flex rounded-full px-2.5 py-1 text-xs font-medium"
                            :class="
                                template.is_global
                                    ? 'bg-primary/10 text-primary'
                                    : 'bg-secondary text-secondary-foreground'
                            "
                        >
                            {{ template.is_global ? 'Shared' : 'Private' }}
                        </span>
                        <span
                            class="inline-flex rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground"
                        >
                            {{
                                template.category_icon
                                    ? `${template.category_icon} `
                                    : ''
                            }}{{ template.category_name ?? 'Uncategorized' }}
                        </span>
                    </div>

                    <p class="text-sm text-muted-foreground">
                        {{
                            template.description ||
                            'No description added for this template yet.'
                        }}
                    </p>
                </div>
            </div>

            <div class="grid gap-1 text-xs text-muted-foreground">
                <p>
                    Owner:
                    <span class="font-medium text-foreground">
                        {{
                            template.is_global
                                ? 'Super Admin'
                                : (template.owner_name ?? 'Private owner')
                        }}
                    </span>
                </p>
                <p>Order: {{ template.order_column }}</p>
                <p v-if="template.board_style_key || template.board_size_key">
                    Variant:
                    <span class="font-medium text-foreground">
                        {{ template.board_style_key || 'Unassigned style' }}
                        <template v-if="template.board_size_key">
                            · {{ template.board_size_key }}
                        </template>
                    </span>
                </p>
                <p v-if="template.template_type === 'plaque'">
                    Editor:
                    <span class="font-medium text-foreground">
                        {{ template.editor_mode ?? 'flat_award_editor' }}
                    </span>
                </p>
                <p v-if="template.updated_at">
                    Updated: {{ formatHumanDateTime(template.updated_at) }}
                </p>
            </div>

            <div
                v-if="template.can_manage"
                class="flex flex-wrap items-center gap-2"
            >
                <Button variant="secondary" size="sm" as-child>
                    <Link :href="edit({ template: template.id })">
                        <Pencil class="size-4" />
                        Open editor
                    </Link>
                </Button>

                <Button
                    variant="secondary"
                    size="sm"
                    :disabled="!template.can_move_up"
                    @click="move('up')"
                >
                    <ArrowUp class="size-4" />
                </Button>

                <Button
                    variant="secondary"
                    size="sm"
                    :disabled="!template.can_move_down"
                    @click="move('down')"
                >
                    <ArrowDown class="size-4" />
                </Button>

                <ConfirmDialog
                    title="Delete template?"
                    description="This will remove the saved template and any uploaded thumbnail."
                    confirm-text="Delete template"
                    destructive
                    @confirm="remove"
                >
                    <template #trigger>
                        <Button variant="destructive" size="sm">
                            Delete
                        </Button>
                    </template>
                </ConfirmDialog>
            </div>

            <p
                v-else
                class="rounded-xl bg-muted/40 px-3 py-2 text-xs text-muted-foreground"
            >
                {{
                    isSuperAdmin
                        ? 'This template is visible in your library.'
                        : 'Shared templates are view-only for normal users.'
                }}
            </p>
        </div>
    </div>
</template>
