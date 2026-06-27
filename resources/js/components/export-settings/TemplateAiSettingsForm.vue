<script setup lang="ts">
import { useForm } from '@inertiajs/vue3';
import { Bot, BrainCircuit, RefreshCw, Route } from 'lucide-vue-next';
import { computed, reactive, ref } from 'vue';
import TemplateAiProviderPanel from '@/components/export-settings/TemplateAiProviderPanel.vue';
import InputError from '@/components/InputError.vue';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { update as updateTemplateAiSettings } from '@/routes/export-settings/ai';
import { refresh as refreshTemplateAiProviderModels } from '@/routes/export-settings/ai/providers/models';

type ProviderConfig = {
    key: string;
    label: string;
    enabled: boolean;
    priority: number;
    model: string;
    model_mode: 'preset' | 'manual';
    manual_model: string;
    base_url: string;
    timeout: number;
    has_api_key: boolean;
    has_saved_api_key: boolean;
    masked_api_key: string | null;
    credential_source: 'saved' | 'app_default' | 'missing';
    setup_fields: string[];
    field_meta: Record<
        string,
        {
            visible: boolean;
            required: boolean;
            label: string;
            help: string | null;
        }
    >;
    status_meta: {
        label: string;
        variant: 'default' | 'secondary' | 'destructive' | 'outline';
        detail: string;
    };
    capabilities: {
        supports_json_schema: boolean;
        supports_json_object: boolean;
        supports_tool_calls: boolean;
        supports_openai_compat: boolean;
    };
    health: {
        status: string;
        cooldown_until: string | null;
        cooldown_reason: string | null;
        last_success_at: string | null;
        last_failure_at: string | null;
        last_error_class: string | null;
        last_error_message: string | null;
    };
    model_catalog: {
        models: Array<{
            id: string;
            label: string;
            provider: string;
            supports_json_schema: boolean;
            supports_json_object: boolean;
            supports_tool_calls: boolean;
            context_window: number | null;
            status: string | null;
        }>;
        source: 'live' | 'cache' | 'defaults';
        last_refreshed_at: string | null;
        message: string | null;
        last_error: string | null;
    };
    stats: {
        app: {
            requests_today: number;
            successes_today: number;
            failures_today: number;
            average_latency_ms: number | null;
            last_success_at: string | null;
            last_failure_at: string | null;
            current_health: string;
            cooldown_active: boolean;
            last_provider_error_class: string | null;
        };
        provider: {
            available: boolean;
            current_usage: number | null;
            current_limit: number | null;
            estimated_remaining: number | null;
            billing_hint: string | null;
            last_synced_at: string | null;
            message: string | null;
        };
    };
};

const props = defineProps<{
    aiSettings: {
        enabled: boolean;
        router_enabled: boolean;
        router_strategy: 'single_provider' | 'priority_failover';
        max_provider_attempts: number;
        default_provider: string;
        providers: ProviderConfig[];
    };
}>();

const resolveModelMode = (provider: ProviderConfig): 'preset' | 'manual' =>
    provider.model &&
    provider.model_catalog.models.some((model) => model.id === provider.model)
        ? 'preset'
        : provider.model
          ? 'manual'
          : 'preset';

const form = useForm({
    enabled: props.aiSettings.enabled,
    router_enabled: props.aiSettings.router_enabled,
    router_strategy: props.aiSettings.router_strategy,
    max_provider_attempts: props.aiSettings.max_provider_attempts,
    default_provider: props.aiSettings.default_provider,
    providers: props.aiSettings.providers.map((provider) => ({
        provider: provider.key,
        enabled: provider.enabled,
        priority: provider.priority,
        model: provider.model ?? '',
        model_mode: resolveModelMode(provider),
        manual_model:
            provider.model &&
            provider.model_catalog.models.every(
                (model) => model.id !== provider.model,
            )
                ? provider.model
                : '',
        base_url: provider.base_url ?? '',
        timeout: provider.timeout ?? 60,
        api_key: '',
        clear_api_key: false,
    })),
});

const providersByKey = computed(() =>
    Object.fromEntries(
        props.aiSettings.providers.map((provider) => [provider.key, provider]),
    ),
);

const providerCatalogs = reactive(
    Object.fromEntries(
        props.aiSettings.providers.map((provider) => [
            provider.key,
            {
                ...provider.model_catalog,
                models: [...provider.model_catalog.models],
                refreshing: false,
            },
        ]),
    ),
);

const activeProvider = ref(props.aiSettings.providers[0]?.key ?? '');
const csrfToken =
    document
        .querySelector('meta[name="csrf-token"]')
        ?.getAttribute('content') ?? '';

const selectTriggerClass =
    'w-full h-10 rounded-xl border-sidebar-border/80 bg-background text-foreground shadow-none hover:bg-background focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 dark:focus-visible:ring-ring/30';
const selectContentClass =
    'rounded-xl border-sidebar-border bg-background text-foreground shadow-lg';

const overviewStats = computed(() => {
    const enabledProviders = form.providers.filter(
        (provider) => provider.enabled,
    ).length;
    const readyProviders = props.aiSettings.providers.filter(
        (provider) => provider.status_meta.label === 'Ready',
    ).length;

    return [
        {
            label: 'AI assistant',
            value: form.enabled ? 'On' : 'Off',
            icon: BrainCircuit,
        },
        {
            label: 'Automatic backups',
            value: form.router_enabled ? 'On' : 'Off',
            icon: Route,
        },
        {
            label: 'Services turned on',
            value: String(enabledProviders),
            icon: Bot,
        },
        {
            label: 'Ready to use',
            value: String(readyProviders),
            icon: RefreshCw,
        },
    ];
});

const orderedProviders = computed(() =>
    [...form.providers]
        .filter((provider) => provider.enabled)
        .sort((left, right) => Number(left.priority) - Number(right.priority))
        .map((provider, index) => ({
            key: provider.provider,
            label:
                providersByKey.value[provider.provider]?.label ??
                provider.provider,
            orderLabel: index === 0 ? 'Main AI service' : `Backup AI ${index}`,
        })),
);

const orderMap = computed(() =>
    Object.fromEntries(
        orderedProviders.value.map((provider) => [
            provider.key,
            provider.orderLabel,
        ]),
    ),
);

const refreshModels = async (providerKey: string) => {
    const catalog = providerCatalogs[providerKey];

    if (!catalog || catalog.refreshing) {
        return;
    }

    catalog.refreshing = true;

    try {
        const response = await fetch(
            refreshTemplateAiProviderModels(providerKey).url,
            {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-TOKEN': csrfToken,
                },
                body: JSON.stringify({}),
            },
        );

        const payload = await response.json();

        if (!response.ok) {
            throw new Error(payload.message || 'Model refresh failed.');
        }

        Object.assign(catalog, payload.catalog, { refreshing: false });
    } catch (requestError) {
        catalog.message =
            requestError instanceof Error
                ? requestError.message
                : 'Model refresh failed.';
        catalog.refreshing = false;
    }
};

const save = () => {
    form.transform((data) => ({
        ...data,
        providers: data.providers.map((provider) => ({
            provider: provider.provider,
            enabled: provider.enabled,
            priority: provider.priority,
            model:
                provider.model_mode === 'manual'
                    ? provider.manual_model.trim()
                    : provider.model.trim(),
            base_url: provider.base_url,
            timeout: provider.timeout,
            api_key: provider.api_key,
            clear_api_key: provider.clear_api_key,
        })),
        _method: 'put',
    })).post(updateTemplateAiSettings.url(), {
        preserveScroll: true,
    });
};

const expandedDetails = ref<Record<string, boolean>>({});

const limit = 120;

const toggleExpand = (key: string) => {
    expandedDetails.value[key] = !expandedDetails.value[key];
};

const getTruncated = (text: string) => {
    if (!text) {
        return '';
    }

    return text.length > limit ? `${text.slice(0, limit)}...` : text;
};
</script>

<template>
    <form class="space-y-6" @submit.prevent="save">
        <div class="brand-surface space-y-5 p-6">
            <div class="space-y-2">
                <div
                    class="text-sm font-medium tracking-[0.24em] text-primary uppercase"
                >
                    AI Assistant
                </div>
                <h2 class="text-2xl font-semibold text-foreground">
                    Choose your AI services
                </h2>
                <p class="text-sm text-muted-foreground">
                    Pick your main AI service, add backup services if you want,
                    and save each service key here.
                </p>
            </div>

            <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <div
                    v-for="stat in overviewStats"
                    :key="stat.label"
                    class="rounded-2xl border border-sidebar-border/70 bg-background/60 px-4 py-3"
                >
                    <div
                        class="flex items-center gap-2 text-[11px] font-medium tracking-[0.2em] text-muted-foreground uppercase"
                    >
                        <component :is="stat.icon" class="size-4" />
                        {{ stat.label }}
                    </div>
                    <div class="mt-2 text-lg font-semibold text-foreground">
                        {{ stat.value }}
                    </div>
                </div>
            </div>

            <div class="grid gap-4 md:grid-cols-2">
                <label
                    class="flex items-center justify-between gap-4 rounded-2xl border border-sidebar-border px-4 py-4"
                >
                    <div>
                        <div class="font-medium text-foreground">
                            Turn on AI assistant
                        </div>
                        <div class="text-sm text-muted-foreground">
                            Use AI suggestions in the editor.
                        </div>
                    </div>
                    <div class="relative">
                        <input
                            v-model="form.enabled"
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
                <label
                    class="flex items-center justify-between gap-4 rounded-2xl border border-sidebar-border px-4 py-4"
                >
                    <div>
                        <div class="font-medium text-foreground">
                            Use backup AI services automatically
                        </div>
                        <div class="text-sm text-muted-foreground">
                            If your main AI service is unavailable, try the next
                            one in your list.
                        </div>
                    </div>
                    <div class="relative">
                        <input
                            v-model="form.router_enabled"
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

            <div class="grid gap-4 md:grid-cols-3">
                <div class="grid gap-2">
                    <Label for="router_strategy">How backups work</Label>
                    <Select v-model="form.router_strategy">
                        <SelectTrigger
                            id="router_strategy"
                            :class="selectTriggerClass"
                        >
                            <SelectValue
                                placeholder="Choose how backups should work"
                            />
                        </SelectTrigger>
                        <SelectContent :class="selectContentClass">
                            <SelectItem value="single_provider"
                                >Only use the main AI service</SelectItem
                            >
                            <SelectItem value="priority_failover"
                                >Try the main AI first, then backups</SelectItem
                            >
                        </SelectContent>
                    </Select>
                    <div class="text-xs text-muted-foreground">
                        This does not change your saved service order below.
                    </div>
                    <InputError :message="form.errors.router_strategy" />
                </div>

                <div class="grid gap-2">
                    <Label for="default_provider">Main AI service</Label>
                    <Select v-model="form.default_provider">
                        <SelectTrigger
                            id="default_provider"
                            :class="selectTriggerClass"
                        >
                            <SelectValue
                                placeholder="Choose your main AI service"
                            />
                        </SelectTrigger>
                        <SelectContent :class="selectContentClass">
                            <SelectItem
                                v-for="provider in props.aiSettings.providers"
                                :key="provider.key"
                                :value="provider.key"
                            >
                                {{ provider.label }}
                            </SelectItem>
                        </SelectContent>
                    </Select>
                    <InputError :message="form.errors.default_provider" />
                </div>

                <div class="grid gap-2">
                    <Label for="max_provider_attempts"
                        >Number of backup services to try</Label
                    >
                    <Input
                        id="max_provider_attempts"
                        v-model="form.max_provider_attempts"
                        type="number"
                        min="1"
                        max="10"
                    />
                    <div class="text-xs text-muted-foreground">
                        If backups are turned on, this is how many services the
                        app can try before stopping.
                    </div>
                    <InputError :message="form.errors.max_provider_attempts" />
                </div>
            </div>

            <div
                class="rounded-2xl border border-sidebar-border/70 bg-background/60 p-4"
            >
                <div class="text-sm font-medium text-foreground">
                    Service order
                </div>
                <div class="mt-1 text-sm text-muted-foreground">
                    The app tries services in this order. The first one is your
                    main AI service.
                </div>
                <div class="mt-3 flex flex-wrap gap-2">
                    <span
                        v-for="provider in orderedProviders"
                        :key="provider.key"
                        class="rounded-full border border-sidebar-border px-3 py-1 text-sm text-foreground"
                    >
                        {{ provider.orderLabel }}: {{ provider.label }}
                    </span>
                    <span
                        v-if="!orderedProviders.length"
                        class="text-sm text-muted-foreground"
                        >No AI services are turned on yet.</span
                    >
                </div>
            </div>
        </div>

        <div class="space-y-4 md:hidden">
            <details
                v-for="(provider, index) in form.providers"
                :key="`mobile-${provider.provider}`"
                class="brand-surface group p-0"
                :open="provider.provider === activeProvider"
            >
                <summary
                    class="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-left"
                >
                    <div>
                        <div class="font-semibold text-foreground">
                            {{
                                providersByKey[provider.provider]?.label ??
                                provider.provider
                            }}
                        </div>
                        <div class="mt-1 text-xs text-muted-foreground">
                            {{
                                providersByKey[provider.provider]?.status_meta
                                    .label ?? 'Setup Needed'
                            }}
                        </div>
                    </div>
                    <Badge variant="outline">{{
                        orderMap[provider.provider] ?? 'Disabled'
                    }}</Badge>
                </summary>

                <div class="border-t border-sidebar-border/70 px-5 py-5">
                    <TemplateAiProviderPanel
                        :id-prefix="'mobile'"
                        :provider="provider"
                        :provider-meta="providersByKey[provider.provider]"
                        :provider-catalog="providerCatalogs[provider.provider]"
                        :refreshing="
                            providerCatalogs[provider.provider]?.refreshing
                        "
                        :order-label="orderMap[provider.provider] ?? 'Disabled'"
                        :index="index"
                        :errors="form.errors"
                        @refresh-models="refreshModels"
                    />
                </div>
            </details>
        </div>

        <div class="hidden gap-6 md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
            <div class="brand-surface space-y-2 p-3">
                <button
                    v-for="provider in props.aiSettings.providers"
                    :key="provider.key"
                    type="button"
                    class="w-full rounded-2xl border px-4 py-3 text-left transition"
                    :class="
                        activeProvider === provider.key
                            ? 'border-primary/30 bg-primary/10 text-foreground dark:border-sidebar-border dark:bg-background/50 dark:text-foreground'
                            : 'border-transparent bg-transparent text-muted-foreground hover:border-sidebar-border hover:bg-background/60'
                    "
                    @click="activeProvider = provider.key"
                >
                    <div class="flex items-center justify-between gap-3">
                        <div>
                            <span class="font-medium">{{
                                provider.label
                            }}</span>
                            <div
                                class="mt-1 text-xs text-muted-foreground transition-all"
                            >
                                {{ orderMap[provider.key] ?? 'Disabled' }}
                            </div>
                        </div>
                        <Badge :variant="provider.status_meta.variant">{{
                            provider.status_meta.label
                        }}</Badge>
                    </div>
                    <div class="mt-1 text-xs text-muted-foreground">
                        {{
                            expandedDetails[provider.key]
                                ? provider.status_meta.detail
                                : getTruncated(provider.status_meta.detail)
                        }}

                        <button
                            v-if="provider.status_meta.detail?.length > limit"
                            @click.stop="toggleExpand(provider.key)"
                            class="ml-1 text-primary hover:underline"
                        >
                            {{
                                expandedDetails[provider.key]
                                    ? 'Show less'
                                    : 'Show more'
                            }}
                        </button>
                    </div>
                </button>
            </div>

            <div
                v-for="(provider, index) in form.providers"
                v-show="activeProvider === provider.provider"
                :key="`desktop-${provider.provider}`"
                class="brand-surface p-6"
            >
                <TemplateAiProviderPanel
                    :id-prefix="'desktop'"
                    :provider="provider"
                    :provider-meta="providersByKey[provider.provider]"
                    :provider-catalog="providerCatalogs[provider.provider]"
                    :refreshing="
                        providerCatalogs[provider.provider]?.refreshing
                    "
                    :order-label="orderMap[provider.provider] ?? 'Disabled'"
                    :index="index"
                    :errors="form.errors"
                    @refresh-models="refreshModels"
                />
            </div>
        </div>

        <div
            class="sticky bottom-4 z-10 rounded-2xl border border-sidebar-border bg-background/95 p-4 shadow-sm backdrop-blur"
        >
            <div
                class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            >
                <div>
                    <div class="text-sm font-medium text-foreground">
                        Save AI assistant settings
                    </div>
                    <div class="text-xs text-muted-foreground">
                        Saved keys stay hidden on screen and remain securely
                        encrypted.
                    </div>
                    <InputError :message="form.errors.providers" />
                </div>

                <div class="flex items-center gap-3">
                    <span
                        v-if="form.recentlySuccessful"
                        class="text-sm text-primary dark:text-primary"
                        >Your AI settings have been saved.</span
                    >
                    <Button type="submit" :disabled="form.processing">{{
                        form.processing ? 'Saving...' : 'Save changes'
                    }}</Button>
                </div>
            </div>
        </div>
    </form>
</template>

<style scoped>
.transition-all {
    transition: all 0.2s ease;
}
</style>
