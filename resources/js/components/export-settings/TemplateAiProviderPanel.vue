<script setup lang="ts">
import { ChevronDown, RefreshCw } from 'lucide-vue-next';
import { computed } from 'vue';
import InputError from '@/components/InputError.vue';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

type ProviderField = {
    visible: boolean;
    required: boolean;
    label: string;
    help: string | null;
};

type ProviderCatalog = {
    models: Array<{ id: string; label: string }>;
    source: 'live' | 'cache' | 'defaults';
    last_refreshed_at: string | null;
    message: string | null;
    last_error: string | null;
};

type ProviderMeta = {
    key: string;
    label: string;
    has_api_key: boolean;
    has_saved_api_key: boolean;
    masked_api_key: string | null;
    credential_source: 'saved' | 'app_default' | 'missing';
    field_meta: Record<string, ProviderField>;
    setup_fields: string[];
    status_meta: {
        label: string;
        variant: 'default' | 'secondary' | 'destructive' | 'outline';
        detail: string;
    };
    health: {
        cooldown_until: string | null;
        last_error_message: string | null;
    };
    stats: {
        app: {
            requests_today: number;
            average_latency_ms: number | null;
            last_success_at: string | null;
            last_failure_at: string | null;
        };
    };
};

type ProviderForm = {
    provider: string;
    enabled: boolean;
    priority: number | string;
    model: string;
    model_mode: 'preset' | 'manual';
    manual_model: string;
    base_url: string;
    timeout: number | string;
    api_key: string;
    clear_api_key: boolean;
};

const props = defineProps<{
    provider: ProviderForm;
    providerMeta: ProviderMeta;
    providerCatalog: ProviderCatalog;
    refreshing: boolean;
    orderLabel: string;
    index: number;
    idPrefix: string;
    errors: Record<string, string | undefined>;
}>();

const emit = defineEmits<{
    refreshModels: [provider: string];
}>();

const errorFor = (field: string) =>
    props.errors[`providers.${props.index}.${field}`];

const modelOptions = computed(() => props.providerCatalog.models ?? []);
const fieldMeta = computed(() => props.providerMeta.field_meta ?? {});
const modelField = computed(
    () =>
        fieldMeta.value.model ?? {
            visible: true,
            required: true,
            label: 'Model',
            help: null,
        },
);
const baseUrlField = computed(
    () =>
        fieldMeta.value.base_url ?? {
            visible: true,
            required: true,
            label: 'Connection address',
            help: null,
        },
);

const modelSelection = computed({
    get: () => {
        if (props.provider.model_mode === 'manual') {
            return '__manual__';
        }

        if (!props.provider.model) {
            return '';
        }

        return modelOptions.value.some(
            (model) => model.id === props.provider.model,
        )
            ? props.provider.model
            : '__manual__';
    },
    set: (value: string) => {
        if (value === '__manual__') {
            props.provider.model_mode = 'manual';
            props.provider.manual_model =
                props.provider.manual_model || props.provider.model;

            return;
        }

        props.provider.model_mode = 'preset';
        props.provider.model = value;
    },
});

const credentialMessage = computed(() => {
    if (props.provider.api_key.trim() !== '') {
        return 'New key ready to save.';
    }

    if (props.provider.clear_api_key) {
        return 'The current key will be removed when you save.';
    }

    if (props.providerMeta.credential_source === 'saved') {
        return `Using the key saved on this page: ${props.providerMeta.masked_api_key ?? 'Saved securely'}`;
    }

    if (props.providerMeta.credential_source === 'app_default') {
        return 'Using the app default key.';
    }

    return 'Add an API key to finish setup.';
});

const setupMessage = computed(() => {
    if (props.providerMeta.status_meta.label !== 'Setup Needed') {
        return null;
    }

    return props.providerMeta.setup_fields.length > 0
        ? `Still needed: ${props.providerMeta.setup_fields.join(', ')}.`
        : 'Add the missing details before turning this service on.';
});

const statsSummary = computed(() => [
    {
        label: 'Requests today',
        value: String(props.providerMeta.stats.app.requests_today),
    },
    {
        label: 'Average speed',
        value:
            props.providerMeta.stats.app.average_latency_ms === null
                ? 'Not yet available'
                : `${props.providerMeta.stats.app.average_latency_ms} ms`,
    },
]);

const formatDate = (value: string | null) => {
    if (!value) {
        return 'Never';
    }

    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(new Date(value));
};

const updateManualModel = (value: string) => {
    props.provider.manual_model = value;
};

const selectTriggerClass =
    'w-full h-10 rounded-xl border-sidebar-border/80 bg-background text-foreground shadow-none hover:bg-background focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 dark:focus-visible:ring-ring/30';

const selectContentClass =
    'rounded-xl border-sidebar-border bg-background text-foreground shadow-lg';
</script>

<template>
    <div class="space-y-5">
        <div class="flex flex-wrap items-start justify-between gap-4">
            <div class="space-y-2">
                <div class="flex flex-wrap items-center gap-2">
                    <h3 class="text-lg font-semibold text-foreground">
                        {{ providerMeta.label }}
                    </h3>
                    <Badge :variant="providerMeta.status_meta.variant">{{
                        providerMeta.status_meta.label
                    }}</Badge>
                    <Badge variant="outline">{{ orderLabel }}</Badge>
                </div>

                <div class="text-sm text-muted-foreground">
                    {{ credentialMessage }}
                </div>

                <div
                    v-if="setupMessage"
                    class="text-xs text-amber-700 dark:text-amber-300"
                >
                    {{ setupMessage }}
                </div>
            </div>

            <label
                class="flex items-center justify-between gap-4 rounded-2xl border border-sidebar-border px-4 py-4"
            >
                <div>
                    <div class="font-medium text-foreground">
                        Turn this service on
                    </div>
                    <div class="text-xs text-muted-foreground">
                        You can save a key here even if the service is turned
                        off.
                    </div>
                </div>
                <div class="relative">
                    <input
                        v-model="provider.enabled"
                        type="checkbox"
                        class="peer sr-only"
                    />
                    <div
                        class="h-6 w-11 rounded-full bg-muted transition peer-checked:bg-primary/100"
                    ></div>
                    <div
                        class="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition peer-checked:translate-x-5"
                    ></div>
                </div>
            </label>
        </div>

        <div
            class="rounded-2xl border border-sidebar-border/70 bg-background/50 px-4 py-3 text-sm text-muted-foreground"
        >
            {{ providerMeta.status_meta.detail }}
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
            <div
                v-for="stat in statsSummary"
                :key="stat.label"
                class="rounded-2xl border border-sidebar-border/70 bg-background/60 px-4 py-3"
            >
                <div
                    class="text-[11px] font-medium tracking-[0.2em] text-muted-foreground uppercase"
                >
                    {{ stat.label }}
                </div>
                <div class="mt-2 text-lg font-semibold text-foreground">
                    {{ stat.value }}
                </div>
            </div>
        </div>

        <div
            v-if="modelField.visible"
            class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto]"
        >
            <div class="grid gap-2">
                <Label :for="`${idPrefix}-model-${provider.provider}`">{{
                    modelField.label
                }}</Label>
                <Select v-model="modelSelection" :disabled="!provider.enabled">
                    <SelectTrigger
                        :id="`${idPrefix}-model-${provider.provider}`"
                        :class="selectTriggerClass"
                    >
                        <SelectValue placeholder="Choose a model" />
                    </SelectTrigger>
                    <SelectContent :class="selectContentClass">
                        <SelectItem
                            v-for="model in modelOptions"
                            :key="model.id"
                            :value="model.id"
                        >
                            {{ model.label }}
                        </SelectItem>
                        <SelectItem value="__manual__"
                            >Manual model name</SelectItem
                        >
                    </SelectContent>
                </Select>
                <div v-if="provider.model_mode === 'manual'" class="grid gap-2">
                    <Label
                        :for="`${idPrefix}-manual-model-${provider.provider}`"
                    >
                        Manual model name
                    </Label>
                    <Input
                        :id="`${idPrefix}-manual-model-${provider.provider}`"
                        :model-value="provider.manual_model"
                        placeholder="Enter the exact model id"
                        @update:model-value="updateManualModel(String($event))"
                    />
                    <div class="text-xs text-muted-foreground">
                        Use the exact model id from your provider, for example
                        `gemini-2.5-flash-lite`.
                    </div>
                </div>
                <div
                    class="flex flex-wrap items-center gap-3 text-xs text-muted-foreground"
                >
                    <span v-if="providerCatalog.last_refreshed_at"
                        >Last refreshed
                        {{
                            formatDate(providerCatalog.last_refreshed_at)
                        }}</span
                    >
                    <span v-else>No live refresh yet</span>
                    <span
                        class="rounded-full border border-sidebar-border px-2 py-0.5"
                        >Source: {{ providerCatalog.source }}</span
                    >
                </div>
                <div
                    v-if="!providerMeta.has_api_key"
                    class="text-xs text-muted-foreground"
                >
                    Save a key first if you want to refresh the list from the
                    provider.
                </div>
                <div
                    v-else-if="providerCatalog.message"
                    class="text-xs text-muted-foreground"
                >
                    {{ providerCatalog.message }}
                </div>
                <div
                    v-if="modelField.help"
                    class="text-xs text-muted-foreground"
                >
                    {{ modelField.help }}
                </div>
                <InputError :message="errorFor('model')" />
            </div>

            <div class="flex items-end">
                <Button
                    type="button"
                    variant="outline"
                    :disabled="refreshing || !providerMeta.has_api_key"
                    @click="emit('refreshModels', provider.provider)"
                >
                    <RefreshCw
                        class="mr-2 size-4"
                        :class="refreshing ? 'animate-spin' : ''"
                    />
                    Refresh model list
                </Button>
            </div>
        </div>

        <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto]">
            <div class="grid gap-2">
                <Label :for="`${idPrefix}-api-key-${provider.provider}`"
                    >API key</Label
                >
                <Input
                    :id="`${idPrefix}-api-key-${provider.provider}`"
                    v-model="provider.api_key"
                    type="password"
                    autocomplete="new-password"
                />
                <div class="text-xs text-muted-foreground">
                    Leave this blank if you want to keep the current key.
                </div>
                <InputError :message="errorFor('api_key')" />
            </div>

            <label
                class="flex items-center gap-3 rounded-xl border border-sidebar-border px-4 py-3 text-sm text-muted-foreground"
            >
                <input
                    v-model="provider.clear_api_key"
                    type="checkbox"
                    class="size-4 rounded border-sidebar-border"
                />
                Remove saved key when I save
            </label>
        </div>

        <Collapsible
            class="rounded-2xl border border-sidebar-border/70 bg-background/40"
            :default-open="false"
        >
            <CollapsibleTrigger
                class="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium text-foreground"
            >
                <span>Advanced settings</span>
                <ChevronDown class="size-4 text-muted-foreground" />
            </CollapsibleTrigger>

            <CollapsibleContent
                class="space-y-5 border-t border-sidebar-border/70 px-4 py-4"
            >
                <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <div class="grid gap-2">
                        <Label
                            :for="`${idPrefix}-priority-${provider.provider}`"
                            >Service order</Label
                        >
                        <Input
                            :id="`${idPrefix}-priority-${provider.provider}`"
                            v-model="provider.priority"
                            type="number"
                            min="1"
                            max="100"
                        />
                        <div class="text-xs text-muted-foreground">
                            1 is first, 2 is second, and so on.
                        </div>
                        <InputError :message="errorFor('priority')" />
                    </div>

                    <div class="grid gap-2">
                        <Label :for="`${idPrefix}-timeout-${provider.provider}`"
                            >Wait time limit</Label
                        >
                        <Input
                            :id="`${idPrefix}-timeout-${provider.provider}`"
                            v-model="provider.timeout"
                            type="number"
                            min="5"
                            max="120"
                        />
                        <InputError :message="errorFor('timeout')" />
                    </div>

                    <div
                        v-if="baseUrlField.visible"
                        class="grid gap-2 md:col-span-2 xl:col-span-2"
                    >
                        <Label :for="`${idPrefix}-base-${provider.provider}`">{{
                            baseUrlField.label
                        }}</Label>
                        <Input
                            :id="`${idPrefix}-base-${provider.provider}`"
                            v-model="provider.base_url"
                        />
                        <div
                            v-if="baseUrlField.help"
                            class="text-xs text-muted-foreground"
                        >
                            {{ baseUrlField.help }}
                        </div>
                        <InputError :message="errorFor('base_url')" />
                    </div>
                </div>

                <div
                    class="grid gap-2 rounded-xl border border-dashed border-sidebar-border/70 bg-background/50 px-4 py-3 text-xs text-muted-foreground"
                >
                    <div>
                        Current status: {{ providerMeta.status_meta.label }}
                    </div>
                    <div>
                        Key source:
                        {{
                            providerMeta.credential_source === 'saved'
                                ? 'Saved on this page'
                                : providerMeta.credential_source ===
                                    'app_default'
                                  ? 'App default'
                                  : 'Not set up yet'
                        }}
                    </div>
                    <div>
                        Last successful use:
                        {{ formatDate(providerMeta.stats.app.last_success_at) }}
                    </div>
                    <div>
                        Last problem:
                        {{ formatDate(providerMeta.stats.app.last_failure_at) }}
                    </div>
                    <div v-if="providerMeta.health.cooldown_until">
                        Cooling down until:
                        {{ formatDate(providerMeta.health.cooldown_until) }}
                    </div>
                    <div v-if="providerCatalog.last_error">
                        Last model refresh problem:
                        {{ providerCatalog.last_error }}
                    </div>
                    <div v-if="providerMeta.health.last_error_message">
                        Last provider message:
                        {{ providerMeta.health.last_error_message }}
                    </div>
                </div>
            </CollapsibleContent>
        </Collapsible>
    </div>
</template>
