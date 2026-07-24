<script setup lang="ts">
import {
    AlertCircle,
    Bot,
    ChevronDown,
    CheckCircle2,
    Loader2,
    RotateCcw,
    Send,
    X,
} from 'lucide-vue-next';
import Swal from 'sweetalert2';
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import type { CSSProperties } from 'vue';
import {
    buildEditorAiRuntimeContext,
    shouldRequireConfirmationBeforeApplying,
} from '@/components/editor/editorAiPlanRuntime.js';
import type { EditorConfig } from '@/components/editor/editorMarkup';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

type EditorAiAction = {
    type: string;
    value?: string | number | null;
    key?: string | null;
    label?: string | null;
    target?: string | null;
    text?: string | null;
    enabled?: boolean | null;
    quantity?: number | null;
    count?: number | null;
    placement?: Record<string, unknown> | null;
    orientation?: string | null;
    column?: number | null;
    mode?: string | null;
    board_profile?: string | null;
    entries?: Array<{ name: string; year: string }> | null;
    targets?: string[] | null;
    preserve_layout?: boolean | null;
    position?: { x: number; y: number } | null;
    style?: {
        fontSize?: number;
        fontWeight?: string;
        align?: string;
        fontFamily?: string;
    } | null;
    __cleanupRemovedCount?: number;
};

type EditorAiPatchOperation = {
    op: string;
    target?: string | null;
    selector?: Record<string, unknown> | null;
    props?: Record<string, unknown> | null;
    object?: Record<string, unknown> | null;
    canvas_json?: Record<string, unknown> | null;
};

type EditorAiResult = {
    summary: string;
    actions: EditorAiAction[];
    patch?: EditorAiPatchOperation[];
    warnings: string[];
    rejected_reason: string | null;
    contract_version?: number;
    response_type?: string | null;
    mode?: string | null;
    requires_confirmation?: boolean;
    risk_level?: string | null;
    confidence?: number;
    message?: string | null;
    clarifying_questions?: string[];
    target_selectors?: Array<Record<string, unknown>>;
    resolved_targets?: string[];
    board_spec?: Record<string, unknown> | null;
    canvas_json?: Record<string, unknown> | null;
    operation_mode?: string | null;
    provider_used?: string | null;
    provider_attempts?: Array<Record<string, unknown>>;
    provider_repair_used?: boolean;
    diagnostics?: Record<string, unknown>;
};

type HistoryStatus = 'pending' | 'applied' | 'partial' | 'failed' | 'reverted' | 'clarification' | 'confirmation' | 'answer' | 'cancelled';
type SessionSnapshot = Record<string, unknown> | null;
type RouteContext = {
    pathname: string;
    templateId: string | null;
    templateRevision: string | null;
    categoryId: string | null;
    categorySlug: string | null;
    boardTypeKey: string | null;
    boardStyleKey: string | null;
    boardSizeKey: string | null;
    slideId: string | null;
};

type HistoryItem = {
    id: string;
    order: number;
    prompt: string;
    summary: string;
    details: string[];
    warnings: string[];
    technicalReason: string | null;
    followUpSuggestions: string[];
    status: HistoryStatus;
    actionCount: number;
    appliedCount: number;
    beforeSnapshot: SessionSnapshot;
    afterSnapshot: SessionSnapshot;
};

type PendingConfirmationPlan = {
    id: string;
    prompt: string;
    effectivePrompt: string;
    result: EditorAiResult;
    promptIntent: PromptIntent;
    snapshot: Record<string, unknown>;
    beforeSnapshot: SessionSnapshot;
};

declare global {
    interface Window {
        Swal?: typeof Swal;
        EDITOR_APP_CONFIG?: EditorConfig;
        __creativeHonourEditorAiBridge?: {
            getSnapshot: () => Record<string, unknown> | null;
            getSessionSnapshot: () => SessionSnapshot;
            replaceCanvasJson: (
                canvasJson: Record<string, unknown>,
            ) => Promise<boolean>;
            restoreSessionSnapshot: (
                snapshot: SessionSnapshot,
            ) => Promise<boolean>;
            applyPatch: (patch: EditorAiPatchOperation[]) => Promise<{
                appliedCount: number;
                warnings: string[];
                ok?: boolean;
            }>;
            applyActions: (actions: EditorAiAction[]) => Promise<{
                appliedCount: number;
                warnings: string[];
                ok?: boolean;
            }>;
        };
        __creativeHonourEditorAiContext?: {
            prompt: string;
            operationMode: string;
            preserveExistingText: boolean;
            isColumnDataRequest: boolean;
            explicitColumn: number | null;
            additionEntries: Array<{ year: string; name: string }>;
            requestedBoardProfile: string | null;
            selectedObject: Record<string, unknown> | null;
            categoryId?: string | null;
            categorySlug?: string | null;
            categoryName?: string | null;
            categoryData?: Record<string, unknown> | null;
            selectedTemplate?: Record<string, unknown> | null;
        } | null;
    }
}

const props = defineProps<{
    planUrl: string | null;
    enabled: boolean;
    csrfToken: string;
}>();

const OPEN_STORAGE_KEY = 'creative-honour-editor-ai-assistant-open';
const POSITION_STORAGE_KEY =
    'creative-honour-editor-ai-assistant-button-position';

const EDGE_GAP = 16;
const DRAG_THRESHOLD = 8;
const PANEL_DEFAULT_WIDTH = 448;

const isOpen = ref(false);
const prompt = ref('');
const loading = ref(false);
const assistantPhase = ref<'idle' | 'thinking' | 'applying'>('idle');
const historyItems = ref<HistoryItem[]>([]);
const expandedDetails = ref<string | null>(null);
const restoringId = ref<string | null>(null);
const pendingConfirmation = ref<PendingConfirmationPlan | null>(null);
const promptError = ref('');
const historyScrollRef = ref<HTMLElement | null>(null);
const isHelpOpen = ref(false);
const promptHelpers = [
    'Create a premium wooden honour board for a school.',
    'Create a dark walnut board with gold border and 3 columns.',
    'Add winners from 2018 to 2024.',
    'Change the title color to gold.',
    'Replace “Sports Award” with “Academic Excellence”.',
    'Make this board more modern but keep the existing text.',
    'Add a gable-top board shape.',
    'Add 10 dummy entries with years.',
    'Make the background navy and text white.',
    'Preserve the design but add a new row for 2025.',
] as const;
const helpGroups = [
    {
        title: 'Create',
        prompts: [
            'Create a premium wooden honour board for a school.',
            'Create a dark walnut board with gold border and 3 columns.',
            'Create a light wood board with dark brown text and title "Academic Excellence".',
        ],
    },
    {
        title: 'Add records',
        prompts: [
            'Add winners from 2015 to 2025 with sample names.',
            'Add 20 test winner records across 3 columns.',
            'Add these winners: 2019 - Ali Khan, 2020 - Sara Ahmed.',
        ],
    },
    {
        title: 'Clean up',
        prompts: [
            'Remove only sample text and placeholder text. Keep the board design.',
            'Remove "New text", "Sample Text", and placeholder labels only.',
        ],
    },
    {
        title: 'Style',
        prompts: [
            'Change all text to dark brown.',
            'Make the title larger and centered.',
            'Change the background to dark walnut and keep all text readable.',
        ],
    },
    {
        title: 'Layout',
        prompts: [
            'Align all columns evenly.',
            'Distribute winners evenly across 3 columns.',
            'Move winner rows below the column headings with proper spacing.',
        ],
    },
] as const;
const triggerHostRef = ref<HTMLElement | null>(null);
const viewportSize = ref({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
});

const dragState = {
    active: false,
    moved: false,
    pointerId: -1,
    offsetX: 0,
    offsetY: 0,
    startX: 0,
    startY: 0,
};

const getTriggerElement = () =>
    triggerHostRef.value instanceof HTMLElement ? triggerHostRef.value : null;

const getTriggerSize = () => ({
    width: getTriggerElement()?.offsetWidth || 180,
    height: getTriggerElement()?.offsetHeight || 48,
});

const clamp = (value: number, min: number, max: number) =>
    Math.min(max, Math.max(min, value));

const persistOpenState = (value: boolean) => {
    if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(OPEN_STORAGE_KEY, value ? '1' : '0');
    }
};

const defaultButtonPosition = () => {
    const triggerSize = getTriggerSize();

    return {
        x: Math.max(
            EDGE_GAP,
            viewportSize.value.width - triggerSize.width - EDGE_GAP,
        ),
        y: Math.max(
            EDGE_GAP,
            viewportSize.value.height - triggerSize.height - EDGE_GAP,
        ),
    };
};

const clampButtonPosition = (position: { x: number; y: number }) => {
    const triggerSize = getTriggerSize();

    return {
        x: clamp(
            position.x,
            EDGE_GAP,
            Math.max(
                EDGE_GAP,
                viewportSize.value.width - triggerSize.width - EDGE_GAP,
            ),
        ),
        y: clamp(
            position.y,
            EDGE_GAP,
            Math.max(
                EDGE_GAP,
                viewportSize.value.height - triggerSize.height - EDGE_GAP,
            ),
        ),
    };
};

const persistButtonPosition = () => {
    if (typeof window === 'undefined' || !buttonPosition.value) {
        return;
    }

    window.localStorage.setItem(
        POSITION_STORAGE_KEY,
        JSON.stringify(buttonPosition.value),
    );
};

const restoreButtonPosition = async () => {
    if (typeof window === 'undefined') {
        return;
    }

    await nextTick();

    try {
        const raw = window.localStorage.getItem(POSITION_STORAGE_KEY);

        if (!raw) {
            buttonPosition.value = defaultButtonPosition();

            return;
        }

        const parsed = JSON.parse(raw);

        if (typeof parsed?.x !== 'number' || typeof parsed?.y !== 'number') {
            buttonPosition.value = defaultButtonPosition();

            return;
        }

        buttonPosition.value = clampButtonPosition(parsed);
    } catch {
        buttonPosition.value = defaultButtonPosition();
    }
};

const normalizeViewport = () => {
    if (typeof window === 'undefined') {
        return;
    }

    viewportSize.value = {
        width: window.innerWidth,
        height: window.innerHeight,
    };

    buttonPosition.value = clampButtonPosition(
        buttonPosition.value ?? defaultButtonPosition(),
    );
    persistButtonPosition();
};

const buttonPosition = ref<{ x: number; y: number } | null>(null);

const buttonWrapperStyle = computed<CSSProperties>(() => {
    const isCompact = viewportSize.value.width < 768;
    const gap = viewportSize.value.width < 420 ? 10 : EDGE_GAP;
    const position = buttonPosition.value ?? defaultButtonPosition();

    if (isCompact) {
        return {
            left: '50%',
            right: 'auto',
            top: 'auto',
            bottom: `${gap}px`,
            transform: 'translateX(-50%)',
            maxWidth: `calc(100vw - ${gap * 2}px)`,
            boxSizing: 'border-box',
        };
    }

    return {
        left: `${position.x}px`,
        top: `${position.y}px`,
        right: 'auto',
        bottom: 'auto',
        transform: 'none',
    };
});

const panelStyle = computed<CSSProperties>(() => {
    const isCompact = viewportSize.value.width < 768;
    const isTiny = viewportSize.value.width < 420;
    const gap = isTiny ? 10 : EDGE_GAP;
    const position = buttonPosition.value ?? defaultButtonPosition();
    const triggerSize = getTriggerSize();

    if (isCompact) {
        const reservedBottom = triggerSize.height + gap + 10;
        const maxAllowedHeight = Math.max(
            260,
            viewportSize.value.height - reservedBottom - gap,
        );
        const mobileHeight = Math.min(
            maxAllowedHeight,
            Math.round(viewportSize.value.height * 0.78),
        );

        return {
            left: `${gap}px`,
            right: `${gap}px`,
            bottom: `${reservedBottom}px`,
            top: 'auto',
            width: `calc(100vw - ${gap * 2}px)`,
            maxWidth: `calc(100vw - ${gap * 2}px)`,
            height: `${mobileHeight}px`,
            maxHeight: `calc(100dvh - ${reservedBottom + gap}px)`,
            boxSizing: 'border-box',
        };
    }

    const width = `${Math.min(
        PANEL_DEFAULT_WIDTH,
        viewportSize.value.width - gap * 2,
    )}px`;

    const heightLimit = Math.min(
        Math.round(viewportSize.value.height * 0.82),
        viewportSize.value.height - 120,
    );

    const spaceAbove = Math.max(0, position.y - gap);
    const spaceBelow = Math.max(
        0,
        viewportSize.value.height - (position.y + triggerSize.height) - gap,
    );

    const openAbove = spaceAbove >= spaceBelow;

    const height = Math.max(
        320,
        Math.min(heightLimit, openAbove ? spaceAbove : spaceBelow),
    );

    const left = clamp(
        position.x + triggerSize.width - PANEL_DEFAULT_WIDTH,
        gap,
        Math.max(gap, viewportSize.value.width - PANEL_DEFAULT_WIDTH - gap),
    );

    return openAbove
        ? {
            left: `${left}px`,
            right: 'auto',
            top: 'auto',
            bottom: `${Math.max(gap, viewportSize.value.height - position.y + 12)}px`,
            width,
            maxWidth: `calc(100vw - ${gap * 2}px)`,
            height: `${height}px`,
            boxSizing: 'border-box',
        }
        : {
            left: `${left}px`,
            right: 'auto',
            top: `${Math.min(
                viewportSize.value.height - gap - height,
                position.y + triggerSize.height + 12,
            )}px`,
            bottom: 'auto',
            width,
            maxWidth: `calc(100vw - ${gap * 2}px)`,
            height: `${height}px`,
            boxSizing: 'border-box',
        };
});

const isCompactPanel = computed(() => viewportSize.value.width < 768);
const isTinyPanel = computed(() => viewportSize.value.width < 420);

const assistantHeaderStyle = computed<CSSProperties>(() => ({
    padding: isTinyPanel.value ? '0.75rem' : '0.95rem 1rem 0.85rem',
    boxSizing: 'border-box',
}));

const assistantBodyStyle = computed<CSSProperties>(() => ({
    padding: isTinyPanel.value ? '0.75rem' : '1rem',
    boxSizing: 'border-box',
}));

const assistantFooterStyle = computed<CSSProperties>(() => ({
    padding: isTinyPanel.value ? '0.75rem' : '0.9rem 1rem 1rem',
    boxSizing: 'border-box',
}));

const historyCardStyle = computed<CSSProperties>(() => ({
    padding: isTinyPanel.value ? '0.75rem' : '1rem 1rem 0.95rem',
    marginBottom: '0.75rem',
    boxSizing: 'border-box',
}));

const helperPanelStyle = computed<CSSProperties>(() => ({
    padding: isTinyPanel.value ? '0.65rem' : '0.75rem',
    boxSizing: 'border-box',
}));

const textareaInlineStyle = computed<CSSProperties>(() => ({
    padding: isTinyPanel.value ? '0.75rem' : '0.9rem 1rem',
    minHeight: isCompactPanel.value ? '5.5rem' : '6.5rem',
    boxSizing: 'border-box',
}));

const chipButtonStyle = computed<CSSProperties>(() => ({
    height: 'auto',
    minHeight: isTinyPanel.value ? '1.85rem' : '2rem',
    maxWidth: '100%',
    padding: isTinyPanel.value ? '0.32rem 0.6rem' : '0.35rem 0.7rem',
    borderRadius: '9999px',
    fontSize: isTinyPanel.value ? '0.68rem' : '0.72rem',
    lineHeight: '1.15rem',
    textAlign: 'left',
    whiteSpace: 'normal',
    justifyContent: 'flex-start',
    boxSizing: 'border-box',
}));

const sendButtonStyle = computed<CSSProperties>(() => ({
    minHeight: '2.5rem',
    padding: '0.55rem 0.95rem',
    boxSizing: 'border-box',
}));

const triggerButtonStyle = computed<CSSProperties>(() => ({
    minHeight: '3rem',
    padding: isTinyPanel.value ? '0.55rem 0.85rem' : '0.6rem 1rem',
    maxWidth: '100%',
    boxSizing: 'border-box',
}));

const canSubmit = computed(
    () =>
        props.enabled &&
        !!props.planUrl &&
        prompt.value.trim().length >= 2 &&
        !loading.value,
);

const togglePanel = () => {
    isOpen.value = !isOpen.value;
    persistOpenState(isOpen.value);
};

const openPanel = async () => {
    isOpen.value = true;
    persistOpenState(true);
    await nextTick();
    normalizeViewport();
};

const startDrag = (event: PointerEvent) => {
    const trigger = getTriggerElement();

    if (!trigger) {
        return;
    }

    const rect = trigger.getBoundingClientRect();
    dragState.active = true;
    dragState.moved = false;
    dragState.pointerId = event.pointerId;
    dragState.offsetX = event.clientX - rect.left;
    dragState.offsetY = event.clientY - rect.top;
    dragState.startX = event.clientX;
    dragState.startY = event.clientY;

    try {
        trigger.setPointerCapture(event.pointerId);
    } catch {
        // ignore capture failures
    }
};

const onPointerMove = (event: PointerEvent) => {
    if (!dragState.active || event.pointerId !== dragState.pointerId) {
        return;
    }

    buttonPosition.value = clampButtonPosition({
        x: Math.round(event.clientX - dragState.offsetX),
        y: Math.round(event.clientY - dragState.offsetY),
    });

    if (
        Math.abs(event.clientX - dragState.startX) > DRAG_THRESHOLD ||
        Math.abs(event.clientY - dragState.startY) > DRAG_THRESHOLD
    ) {
        dragState.moved = true;
    }
};

const stopDrag = (event?: PointerEvent) => {
    if (!dragState.active) {
        return;
    }

    if (event && event.pointerId !== dragState.pointerId) {
        return;
    }

    const trigger = getTriggerElement();
    const pointerId = dragState.pointerId;
    const wasDrag = dragState.moved;

    dragState.active = false;
    dragState.pointerId = -1;

    if (trigger) {
        try {
            trigger.releasePointerCapture(pointerId);
        } catch {
            // ignore capture failures
        }
    }

    buttonPosition.value = clampButtonPosition(
        buttonPosition.value ?? defaultButtonPosition(),
    );
    persistButtonPosition();
    dragState.moved = false;

    if (event && !wasDrag) {
        if (isOpen.value) {
            togglePanel();
        } else {
            openPanel();
        }
    }
};

const statusLabel = (status: HistoryStatus) =>
    ({
        pending: 'Pending',
        applied: 'Applied',
        partial: 'Partly applied',
        failed: 'Failed',
        reverted: 'Reverted',
        clarification: 'Needs clarification',
        confirmation: 'Needs confirmation',
        answer: 'Answered',
        cancelled: 'Cancelled',
    })[status];

const statusVariant = (status: HistoryStatus) =>
    ({
        pending: 'secondary',
        applied: 'default',
        partial: 'secondary',
        failed: 'destructive',
        reverted: 'outline',
        clarification: 'secondary',
        confirmation: 'secondary',
        answer: 'secondary',
        cancelled: 'outline',
    })[status] as 'default' | 'secondary' | 'destructive' | 'outline';

const assistantStatus = computed<{
    label: string;
    variant: 'default' | 'secondary' | 'destructive' | 'outline';
}>(() => {
    if (assistantPhase.value === 'thinking') {
        return { label: 'Thinking', variant: 'secondary' };
    }

    if (assistantPhase.value === 'applying') {
        return { label: 'Applying', variant: 'default' };
    }

    const latestHistory = historyItems.value[0];

    if (latestHistory?.status === 'failed') {
        return { label: 'Failed', variant: 'destructive' };
    }

    if (latestHistory?.status === 'clarification') {
        return { label: 'Needs clarification', variant: 'secondary' };
    }

    if (latestHistory?.status === 'confirmation') {
        return { label: 'Needs confirmation', variant: 'secondary' };
    }

    if (latestHistory?.status === 'answer') {
        return { label: 'Answered', variant: 'secondary' };
    }

    if (latestHistory?.status === 'pending') {
        return { label: 'Thinking', variant: 'secondary' };
    }

    if (latestHistory?.status === 'cancelled') {
        return { label: 'Cancelled', variant: 'outline' };
    }

    return { label: 'Ready', variant: 'outline' };
});

const scrollHistoryToTop = async () => {
    await nextTick();

    const element = historyScrollRef.value;

    if (!element) {
        return;
    }

    element.scrollTo({
        top: 0,
        behavior: 'smooth',
    });
};

const updateHistoryItem = (
    id: string,
    patch: Partial<HistoryItem>,
): HistoryItem | null => {
    const item = historyItems.value.find((entry) => entry.id === id);

    if (!item) {
        return null;
    }

    Object.assign(item, patch);

    return item;
};

const showAssistantDialog = async (
    title: string,
    message: string,
    confirmButtonText: string,
    options: {
        icon?: 'info' | 'warning' | 'error' | 'success' | 'question';
        cancelButtonText?: string;
        onConfirm?: () => void | Promise<void>;
    } = {},
) => {
    const modal = typeof window !== 'undefined' && window.Swal ? window.Swal : Swal;

    if (!modal?.fire) {
        return;
    }

    const result = await modal.fire({
        title,
        text: message,
        icon: options.icon ?? 'warning',
        showCancelButton: Boolean(options.cancelButtonText),
        confirmButtonText,
        cancelButtonText: options.cancelButtonText ?? 'Close',
        reverseButtons: true,
        focusCancel: true,
        allowOutsideClick: false,
        allowEscapeKey: true,
        heightAuto: false,
    });

    if (result.isConfirmed && options.onConfirm) {
        await options.onConfirm();
    }
};

const escapeHtml = (value: string) =>
    String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

const showPlanConfirmationDialog = async (
    result: EditorAiResult,
    actionCount: number,
) => {
    const modal = typeof window !== 'undefined' && window.Swal ? window.Swal : Swal;

    if (!modal?.fire) {
        return false;
    }

    const summary = result.summary?.trim() || result.message?.trim() || 'This change requires confirmation before it can be applied.';
    const warnings = Array.from(
        new Set(
            (result.warnings ?? [])
                .map((warning) => String(warning || '').trim())
                .filter(Boolean),
        ),
    );
    const riskLabel = String(result.risk_level || 'medium').toUpperCase();
    const warningsHtml = warnings.length
        ? `<ul class="mt-2 list-disc space-y-1 pl-5 text-left text-sm text-slate-600">${warnings
            .slice(0, 4)
            .map((warning) => `<li>${escapeHtml(warning)}</li>`)
            .join('')}</ul>`
        : '';

    const confirmation = await modal.fire({
        title: 'Confirm board change',
        html: `
            <div class="space-y-3 text-left">
                <p class="text-sm leading-6 text-slate-700">${escapeHtml(summary)}</p>
                <div class="grid gap-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                    <div><strong>Risk:</strong> ${escapeHtml(riskLabel)}</div>
                    <div><strong>Actions:</strong> ${escapeHtml(String(actionCount))}</div>
                </div>
                ${warningsHtml}
            </div>
        `,
        icon: String(result.risk_level || '').toLowerCase() === 'high' ? 'warning' : 'question',
        showCancelButton: true,
        confirmButtonText: 'Apply changes',
        cancelButtonText: 'Cancel',
        reverseButtons: true,
        focusCancel: true,
        allowOutsideClick: false,
        allowEscapeKey: true,
        heightAuto: false,
    });

    return confirmation.isConfirmed;
};

const summarizeAction = (action: EditorAiAction) => {
    const targetLabel = describeActionTarget(action.target || '');

    switch (action.type) {
        case 'create_honour_board':
        case 'create_template_from_scratch':
            return 'Created a new honour board';
        case 'modify_honour_board':
            return 'Updated the current honour board';
        case 'update_text':
        case 'update_board_text':
            return `Updated ${targetLabel || action.target || 'board text'}`;
        case 'add_text':
            return action.target
                ? `Added text to ${targetLabel || action.target}`
                : 'Added new text';
        case 'move_object':
            return `Moved ${targetLabel || action.target || 'an item'}`;
        case 'set_board_type':
            return 'Changed board layout';
        case 'set_style':
            return `Updated ${targetLabel || action.target || 'text'} style`;
        case 'set_fill':
            return `Changed ${targetLabel || action.target || 'board item'} fill`;
        case 'set_stroke':
            return `Changed ${targetLabel || action.target || 'board item'} stroke`;
        case 'set_stroke_width':
            return `Changed ${targetLabel || action.target || 'board item'} stroke width`;
        case 'set_opacity':
            return `Changed ${targetLabel || action.target || 'board item'} opacity`;
        case 'set_radius':
            return `Changed ${targetLabel || action.target || 'board item'} radius`;
        case 'set_finish':
            return 'Changed board finish';
        case 'set_size':
            return 'Changed board size';
        case 'toggle_extra':
            return action.quantity
                ? `Updated ${action.key ?? 'board extras'}`
                : `Changed ${action.key ?? 'board extras'}`;
        case 'set_delivery_option':
            return 'Changed delivery option';
        case 'add_dividing_line':
            return 'Added dividing line';
        case 'remove_object':
            return `Removed ${targetLabel || action.target || 'an item'}`;
        case 'remove_board_entries':
            return 'Removed winner entries';
        case 'cleanup_sample_text':
        case 'remove_placeholder_text':
            return Number(action.__cleanupRemovedCount || 0) > 0
                ? 'Removed sample or placeholder text'
                : 'No sample or placeholder text was found';
        case 'append_board_entries':
        case 'replace_board_entries':
            return 'Added names with years';
        case 'update_board_entry':
            return 'Updated winner entry';
        case 'set_board_profile':
            return 'Updated the board shape';
        case 'change_board_theme':
            return 'Changed the board theme';
        case 'change_board_finish':
            return 'Changed the board finish';
        case 'change_board_profile':
            return 'Updated the board profile';
        case 'change_layout_columns':
            return 'Changed the board layout columns';
        case 'set_layer_order':
            return 'Changed the layer order';
        case 'add_shape':
            return 'Added a shape';
        default:
            return action.target ? `Applied changes to ${targetLabel || action.target}` : 'Applied board changes';
    }
};

const describeActionTarget = (target: string) => {
    const value = String(target || '').trim();

    if (!value) {
        return '';
    }

    const columnLabel = value.match(/^column-heading-(\d+)$/);
    if (columnLabel) {
        return `Column ${columnLabel[1]} heading`;
    }

    const yearsLabel = value.match(/^years-column-(\d+)$/);
    if (yearsLabel) {
        return `Column ${yearsLabel[1]} years`;
    }

    const namesLabel = value.match(/^names-column-(\d+)$/);
    if (namesLabel) {
        return `Column ${namesLabel[1]} names`;
    }

    const dividerLabel = value.match(/^column-divider-(\d+)$/);
    if (dividerLabel) {
        return `Column divider ${dividerLabel[1]}`;
    }

    if (value === 'title-main') return 'board title';
    if (value === 'title-sub') return 'subtitle';
    if (value === 'title-organization') return 'organization name';
    if (value === 'footer-copy') return 'footer text';

    return value.replace(/[-_]/g, ' ');
};

const summarizePatchOperation = (operation: EditorAiPatchOperation) => {
    switch (operation.op) {
        case 'set_props':
            return operation.target
                ? `Updated ${operation.target}`
                : 'Updated a board item';
        case 'set_props_by_selector':
            return operation.selector?.type === 'all_text'
                ? 'Updated all text objects'
                : 'Updated matching board items';
        case 'add_object':
            return operation.object?.type === 'textbox' || operation.object?.type === 'text'
                ? 'Added a text object'
                : 'Added a board object';
        case 'remove_object':
            return operation.target
                ? `Removed ${operation.target}`
                : 'Removed a board item';
        case 'replace_canvas':
            return 'Replaced the board canvas';
        default:
            return 'Applied board changes';
    }
};

const getResultOperationSummaries = (result: EditorAiResult) => {
    if (Array.isArray(result.patch) && result.patch.length > 0) {
        return Array.from(
            new Set(result.patch.map((operation) => summarizePatchOperation(operation))),
        ).filter(Boolean);
    }

    return Array.from(
        new Set(result.actions.map((action) => summarizeAction(action))),
    ).filter(Boolean);
};

const summarizePlan = (result: EditorAiResult) => {
    if (result.summary?.trim()) {
        return result.summary.trim();
    }

    const summaries = getResultOperationSummaries(result);

    if (summaries.length > 1) {
        return summaries.join(' • ');
    }

    if (summaries.length === 1) {
        return summaries[0];
    }

    return 'Applied board changes';
};

const summarizeAppliedPlan = (result: EditorAiResult) => {
    const actionSummaries = getResultOperationSummaries(result);
    const providerSummary = result.summary?.trim();
    const actionSummary = actionSummaries.join(' • ');
    const hasCleanupNoop = result.actions.some(
        (action) =>
            ['cleanup_sample_text', 'remove_placeholder_text'].includes(String(action.type || '')) &&
            Number(action.__cleanupRemovedCount || 0) === 0,
    );
    const genericProviderSummaries = new Set([
        'Updated the board.',
        'Applied board changes.',
        'Updated the current honour board.',
        'Changed the board.',
    ]);

    if (hasCleanupNoop) {
        return actionSummary || providerSummary || 'Applied board changes';
    }

    if (providerSummary && actionSummary) {
        if (genericProviderSummaries.has(providerSummary)) {
            return actionSummary;
        }

        if (
            actionSummaries.length > 1 &&
            !actionSummaries.some((summary) => providerSummary.includes(summary))
        ) {
            return `${providerSummary} • ${actionSummary}`;
        }

        return providerSummary;
    }

    if (actionSummary) {
        return actionSummary;
    }

    return providerSummary || 'Applied board changes';
};

const normalizePrompt = (value: string) =>
    String(value || '').trim().replace(/\s+/g, ' ');

const inferColumnCount = (snapshot: Record<string, unknown> | null) => {
    const columns = Array.isArray((snapshot as { content_columns?: unknown[] } | null)?.content_columns)
        ? ((snapshot as { content_columns?: unknown[] }).content_columns || []).length
        : 0;

    if (columns > 0) {
        return columns;
    }

    const textObjects = Array.isArray((snapshot as { text_objects?: Array<Record<string, unknown>> } | null)?.text_objects)
        ? ((snapshot as { text_objects?: Array<Record<string, unknown>> }).text_objects || [])
        : [];

    const xs = textObjects
        .filter((entry) => {
            const target = String(entry?.target || '');

            return !['title-main', 'title-sub', 'title-organization', 'footer-copy', 'footer'].includes(target);
        })
        .map((entry) => Number(entry.left || 0))
        .filter((value) => Number.isFinite(value))
        .sort((a, b) => a - b);

    if (!xs.length) {
return 1;
}

    const groups: number[] = [];
    xs.forEach((value) => {
        const last = groups[groups.length - 1];

        if (typeof last === 'number' && Math.abs(last - value) < 110) {
            return;
        }

        groups.push(value);
    });

    return Math.max(1, Math.min(3, groups.length >= 6 ? 3 : groups.length >= 4 ? 2 : 1));
};

const parseEntriesFromPrompt = (value: string) => {
    const raw = String(value || '');
    const entries: Array<{ name: string; year: string }> = [];
    const seen = new Set<string>();

    const pushEntry = (name: string, year: string) => {
        const cleanedName = String(name || '').trim().replace(/^[-:–—,\s]+|[-:–—,\s]+$/g, '');
        const cleanedYear = String(year || '').trim();

        if (!cleanedName || !/^\d{4}$/.test(cleanedYear)) {
return;
}

        const key = `${cleanedYear}::${cleanedName.toLowerCase()}`;

        if (seen.has(key)) {
return;
}

        seen.add(key);
        entries.push({ name: cleanedName, year: cleanedYear });
    };

    raw.split(/\r?\n/).forEach((line) => {
        const cleaned = line.trim();

        if (!cleaned) {
return;
}

        let match = cleaned.match(/^(\d{4})\s*[-:–—]\s*(.+)$/);

        if (match) {
            pushEntry(match[2], match[1]);

            return;
        }

        match = cleaned.match(/^(.+?)\s*[-:–—]\s*(\d{4})$/);

        if (match) {
            pushEntry(match[1], match[2]);
        }
    });

    if (entries.length) {
return entries;
}

    const rangeMatch = raw.match(/\b(19\d{2}|20\d{2})\s*(?:-|to|through|until|and)\s*(19\d{2}|20\d{2})\b/i);

    if (rangeMatch) {
        const startYear = Number(rangeMatch[1]);
        const endYear = Number(rangeMatch[2]);

        if (Number.isFinite(startYear) && Number.isFinite(endYear) && endYear >= startYear) {
            for (let year = startYear; year <= endYear; year += 1) {
                pushEntry(`Sample Winner ${year}`, String(year));
            }

            if (entries.length) {
                return entries;
            }
        }
    }

    raw.split(/[;,]/).forEach((part) => {
        const cleaned = part.trim();

        if (!cleaned) {
return;
}

        let match = cleaned.match(/^(\d{4})\s+(.+)$/);

        if (match) {
            pushEntry(match[2], match[1]);

            return;
        }

        match = cleaned.match(/^(.+?)\s+(\d{4})$/);

        if (match) {
            pushEntry(match[1], match[2]);
        }
    });

    return entries;
};

const looksLikeCommandText = (value: string) => {
    const normalized = String(value || '').toLowerCase().trim();

    if (!normalized) {
return false;
}

    return (
        /^(remove|delete|clear|keep|change|make|update|preserve|align|distribute|move|rearrange|replace)\b/.test(
            normalized,
        ) ||
        /\b(remove|delete|clear|keep|change|make|update|preserve|align|distribute|move|rearrange|replace)\b.*\b(text|template|board|layout|design|column|columns|winner|winners|title|subtitle|organization|organisation|content)\b/.test(
            normalized,
        )
    );
};

const DIVIDER_COUNT_WORDS = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
} as const;

const resolveDividerColumnValue = (value: string) =>
    /^\d+$/.test(value)
        ? Number(value)
        : DIVIDER_COUNT_WORDS[value.toLowerCase() as keyof typeof DIVIDER_COUNT_WORDS] || 1;

const parseDividerCount = (value: string) => {
    const normalized = value.toLowerCase();
    const wordMatch = normalized.match(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:divider|dividing|separator|rule|line)s?\b/);

    if (wordMatch) {
        return Math.max(1, Math.min(10, DIVIDER_COUNT_WORDS[wordMatch[1] as keyof typeof DIVIDER_COUNT_WORDS] || 1));
    }

    const numericMatch = normalized.match(/\b(\d{1,2})\s+(?:divider|dividing|separator|rule|line)s?\b/);

    if (numericMatch) {
        return Math.max(1, Math.min(10, Number(numericMatch[1] || 1)));
    }

    return 1;
};

const isDividerPrompt = (value: string) => {
    const normalized = value.toLowerCase();

    return (
        /\b(divider|dividing line|dividing lines|separator|separator line|separator lines|rule|column divider|row divider|line between columns|line between rows|between columns|between rows|under the heading|under heading|after the first section|after section|before section)\b/.test(
            normalized,
        ) ||
        /\b(add|insert|include|append|put|place)\b.*\b(line|lines)\b/.test(normalized)
    );
};

const parseDividerPlacement = (
    value: string,
): PromptIntent['dividerPlacement'] => {
    const normalized = value.toLowerCase();
    const placement: PromptIntent['dividerPlacement'] = {
        mode: 'auto',
        fromColumn: null,
        toColumn: null,
        targetText: null,
    };

    const betweenColumns = normalized.match(/\bbetween\s+column\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:and|to)\s+column\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/);

    if (betweenColumns) {
        placement.mode = 'between_columns';
        placement.fromColumn = Math.max(1, resolveDividerColumnValue(String(betweenColumns[1] || 'one')));
        placement.toColumn = Math.max(1, resolveDividerColumnValue(String(betweenColumns[2] || 'one')));

        return placement;
    }

    if (/\bbetween\s+rows?\b|\bbetween\s+these\s+rows\b|\bseparate\s+these\s+two\s+rows\b/.test(normalized)) {
        placement.mode = 'between_rows';

        return placement;
    }

    if (/\b(under|below|underneath|after|before)\s+(?:the\s+)?heading\b/.test(normalized) || /\bunder\s+the\s+title\b/.test(normalized)) {
        placement.mode = 'under_heading';

        return placement;
    }

    if (/\bafter\s+the\s+first\s+section\b/.test(normalized)) {
        placement.mode = 'after_item';

        return placement;
    }

    if (/\bbefore\s+the\s+first\s+section\b/.test(normalized)) {
        placement.mode = 'before_item';

        return placement;
    }

    if (/\bcolumn divider\b|\bseparate\s+these\s+two\s+columns\b/.test(normalized)) {
        placement.mode = 'between_columns';

        return placement;
    }

    if (/\brow divider\b|\bseparate\s+these\s+two\s+rows\b/.test(normalized)) {
        placement.mode = 'between_rows';

        return placement;
    }

    return placement;
};

type PromptIntent = {
    operationMode: string;
    preserveExistingText: boolean;
    requestedBoardProfile: string | null;
    explicitColumn: number | null;
    additionEntries: Array<{ year: string; name: string }>;
    mentionsHeader: boolean;
    isAdditionRequest: boolean;
    isColumnDataRequest: boolean;
    isDividerRequest: boolean;
    dividerOrientation: 'horizontal' | 'vertical' | null;
    dividerCount: number;
    dividerPlacement: {
        mode: 'between_columns' | 'between_rows' | 'after_item' | 'before_item' | 'under_heading' | 'auto';
        fromColumn: number | null;
        toColumn: number | null;
        targetText: string | null;
    };
};

const parseRequestedBoardProfile = (value: string) => {
    const normalized = value.toLowerCase();

    if (/hill\s*top|curved\s*top|arched\s*top/.test(normalized)) {
        return 'hill-top';
    }

    if (/gable\s*top|triangle|triangular|peaked\s*top/.test(normalized)) {
        return 'gable-top';
    }

    if (/straight\s*top|square|rectangular|rectangle/.test(normalized)) {
        return 'straight-top';
    }

    return null;
};

const parseExplicitColumn = (value: string) => {
    const normalized = value.toLowerCase();

    if (/first\s+column|column\s*1|left\s+column/.test(normalized)) {
return 1;
}

    if (/second\s+column|column\s*2|middle\s+column|center\s+column/.test(normalized)) {
return 2;
}

    if (/third\s+column|column\s*3|right\s+column/.test(normalized)) {
return 3;
}

    return null;
};

const detectOperationMode = (value: string) => {
    const normalized = value.toLowerCase();

    const hasCleanupWords = /\b(delete|remove|clear|clean up|cleanup)\b/.test(normalized);
    const hasCleanupTargets = /\b(sample text|placeholder text|dummy text|test text|new text|optional subtitle|optional subheader|optional school name|optional organization name|placeholder|sample|dummy|test)\b/.test(normalized);
    const hasEntryWords = /\b(name|names|winner|winners|year|years|date|dates|entry|entries|column|columns|award|awards)\b/.test(normalized);
    const hasAddWords = /\b(add|append|include|insert|more|extra|additional)\b/.test(normalized);

    if (hasCleanupWords && hasCleanupTargets && hasEntryWords && hasAddWords) {
        return 'cleanup_and_append';
    }

    if (hasCleanupWords && hasCleanupTargets) {
        return 'cleanup_placeholders';
    }

    if (/\b(delete|remove|clear|wipe|reset|start over|start from scratch|from scratch)\b/.test(normalized)) {
return 'delete_patch';
}

    if (/\b(create|build|design|generate|from scratch|new honour board|new honor board|new board)\b/.test(normalized)) {
return 'create_new';
}

    if (isDividerPrompt(normalized)) {
        return 'content_patch';
    }

    if (/\b(name|names|winner|winners|year|years|award|awards|entry|entries|add text|text line|under the title|below the title|underneath the title)\b/.test(normalized)) {
        return 'content_patch';
    }

    if (/\b(color|colour|font size|font-size|font family|typeface|font|larger|bigger|smaller|center|centre|centered|centred|bold|italic|gold|silver|navy|white|black|fill|stroke|move|layer)\b/.test(normalized)) {
        return 'style_existing';
    }

    if (/\b(change|update|edit|adjust|revise|modify|replace|make)\b/.test(normalized)) {
return 'edit_existing';
}

    return 'unknown';
};

const analyzePromptIntent = (value: string): PromptIntent => {
    const normalized = value.toLowerCase();
    const isColumnDataRequest =
        /(name|names|year|years|date|dates|entry|entries|column|columns|award|awards|winner|winners)/.test(
            normalized,
        );
    const dividerRequest = isDividerPrompt(normalized);

    return {
        operationMode: detectOperationMode(normalized),
        preserveExistingText:
            /(dont\s+remove|don't\s+remove|do\s+not\s+remove|without\s+removing|keep\s+the\s+existing|keep\s+existing|preserve\s+the\s+existing|dont\s+delete|don't\s+delete|do\s+not\s+delete)/.test(
                normalized,
            ),
        requestedBoardProfile: parseRequestedBoardProfile(normalized),
        explicitColumn: parseExplicitColumn(normalized),
        additionEntries: parseEntriesFromPrompt(value),
        mentionsHeader: /(header|title|subtitle|organization)/.test(normalized),
        isAdditionRequest: /(\badd\b|\bextra\b|additional|more|append|insert)/.test(normalized),
        isColumnDataRequest,
        isDividerRequest: dividerRequest,
        dividerOrientation: dividerRequest
            ? (/\b(horizontal|between rows|between these rows|separate these two rows|row divider|under the heading|under heading|under the title|below|under|after|before)\b/.test(normalized)
                ? 'horizontal'
                : /\b(vertical|between columns|column divider|line between columns)\b/.test(normalized)
                    ? 'vertical'
                    : null)
            : null,
        dividerCount: dividerRequest ? parseDividerCount(normalized) : 1,
        dividerPlacement: dividerRequest
            ? parseDividerPlacement(value)
            : {
                mode: 'auto',
                fromColumn: null,
                toColumn: null,
                targetText: null,
            },
    };
};

const sanitizeAiActionsForIntent = (
    actions: EditorAiAction[],
    intent: PromptIntent,
    operationMode = '',
    prompt = '',
) => {
    const sanitized: EditorAiAction[] = [];
    const droppedWarnings: string[] = [];
    const mode = (operationMode || intent.operationMode || 'unknown').toLowerCase();
    const normalizedPrompt = String(prompt || '').toLowerCase();
    const explicitCreate = /\b(create|build|design|make|generate)\b.*\b(board|honour board|honor board|template)\b|\bfrom scratch\b|\bnew honour board\b|\bnew honor board\b|\bturn this into\b|\bturn it into\b|\byes please\b|\bgo ahead\b|\bdo it\b|\bgenerate it\b|\bjust generate it\b|\bwhatever looks best\b|\bmake something professional\b|\bneed something for awards\b|\bcreate something for school\b|\buse placeholders\b|\buse dummy names\b|\brebuild\b|\breplace the whole board\b|\bstart over\b|\bcreate a new board\b|\bchange the background\b|\bchange the board finish\b|\bchange the board shape\b/.test(
        normalizedPrompt,
    );
    const explicitDelete = /\b(delete|remove|clear|wipe|reset|start over|start from scratch|from scratch)\b/.test(normalizedPrompt);
    const explicitShape = /\b(shape|box|rectangle|rect|circle|line|border|frame)\b/.test(normalizedPrompt);
    const explicitEntries = /\b(name|names|winner|winners|year|years|award|awards|entry|entries|honour roll|honor roll)\b/.test(normalizedPrompt);
    const explicitLayerOrder = /\b(front|back|forward|backward|bring to front|send to back)\b/.test(normalizedPrompt);
    const createActionTypes = new Set([
        'create_template_from_scratch',
        'create_honour_board',
        'modify_honour_board',
        'replace_board_background_with_shape_system',
        'change_board_theme',
        'change_board_finish',
        'change_board_profile',
        'set_finish',
        'set_size',
        'set_board_profile',
    ]);

    for (const action of actions) {
        const actionType = String(action.type || '');

        if (!actionType) {
            continue;
        }

        if (createActionTypes.has(actionType) && explicitCreate) {
            sanitized.push(action);
            continue;
        }

        if (mode === 'unknown') {
            droppedWarnings.push(
                'AI could not confidently apply that request. Please try a more specific instruction.',
            );
            continue;
        }

        if (createActionTypes.has(actionType) && mode !== 'create_new' && !explicitCreate) {
            droppedWarnings.push(`Blocked unsafe action "${actionType}".`);
            continue;
        }

        if (actionType === 'add_shape' && mode !== 'create_new' && !explicitShape) {
            droppedWarnings.push(`Blocked unsafe action "${actionType}".`);
            continue;
        }

        if (mode === 'delete_patch') {
            if ((actionType === 'remove_object' || actionType === 'remove_board_entries' || actionType === 'replace_board_entries') && !explicitDelete) {
                droppedWarnings.push('Delete actions require an explicit delete or remove request.');
                continue;
            }

            if (actionType !== 'remove_object' && actionType !== 'remove_board_entries' && actionType !== 'replace_board_entries') {
                droppedWarnings.push(`Blocked unsafe action "${actionType}".`);
                continue;
            }
        }

        if (mode === 'cleanup_placeholders' || mode === 'cleanup_and_append') {
            if (['cleanup_sample_text', 'remove_placeholder_text'].includes(actionType)) {
                sanitized.push(action);
                continue;
            }

            if (mode === 'cleanup_and_append' && actionType === 'append_board_entries') {
                if (explicitEntries || intent.isColumnDataRequest) {
                    sanitized.push(action);
                    continue;
                }

                droppedWarnings.push('Ignored a column data append action because your request was not about names, years, or board entries.');
                continue;
            }

            if (actionType === 'remove_object') {
                const target = String(action.target || '').toLowerCase();
                const textCandidate = `${target} ${String(action.text || '')}`.toLowerCase();

                if (
                    /\b(new text|optional subtitle|optional subheader|optional school name|optional organization name|sample text|placeholder text|winner name|award name|sample name|test name|placeholder|dummy|test)\b/.test(
                        textCandidate,
                    ) ||
                    ['title-sub', 'title-organization', 'footer-copy'].includes(target)
                ) {
                    sanitized.push(action);
                    continue;
                }

                droppedWarnings.push(`Blocked unsafe action "${actionType}".`);
                continue;
            }

            droppedWarnings.push(`Blocked unsafe action "${actionType}".`);
            continue;
        }

        if (mode === 'style_existing') {
            if (['add_text', 'append_board_entries'].includes(actionType)) {
                if (actionType === 'append_board_entries' && explicitEntries) {
                    sanitized.push(action);
                    continue;
                }

                droppedWarnings.push(`Blocked unsafe action "${actionType}".`);
                continue;
            }

            if (!['update_text', 'set_fill', 'set_stroke', 'set_stroke_width', 'set_opacity', 'set_radius', 'move_object', 'set_layer_order', 'add_logo_placeholder', 'arrange_logo'].includes(actionType)) {
                droppedWarnings.push(`Blocked unsafe action "${actionType}".`);
                continue;
            }

            if (
                actionType === 'update_text' &&
                !/\b(title|subtitle|header|organization|footer|text|line|heading|this|selected|current|it|name|names|year|years|date|dates|winner|winners|entry|entries|column|columns)\b/.test(normalizedPrompt) &&
                !/^names-column-\d+$/.test(String(action.target || '')) &&
                !/^years-column-\d+$/.test(String(action.target || '')) &&
                !/^winner-(?:name|year|row|entry)-\d{4}$/.test(String(action.target || '')) &&
                !/^winner-row-\d+$/.test(String(action.target || ''))
            ) {
                droppedWarnings.push('Ignored a text update because the target was not explicit enough.');
                continue;
            }

            if (actionType === 'set_layer_order' && !explicitLayerOrder) {
                droppedWarnings.push('Ignored a layer order change because it was not explicitly requested.');
                continue;
            }
        }

        if (mode === 'content_patch') {
            if (createActionTypes.has(actionType)) {
                droppedWarnings.push(`Blocked unsafe action "${actionType}".`);
                continue;
            }

            if (actionType === 'add_shape' && !explicitShape) {
                droppedWarnings.push('Blocked unsafe shape action for a content-only request.');
                continue;
            }

            if (actionType === 'append_board_entries' && !intent.isColumnDataRequest && !explicitEntries) {
                droppedWarnings.push('Ignored a column data append action because your request was not about names, years, or board entries.');
                continue;
            }

            if (actionType === 'update_text' && !action.target && !intent.mentionsHeader) {
                droppedWarnings.push('Ignored a text update because the target was not explicit enough.');
                continue;
            }

            if (
                ['update_text', 'add_text'].includes(actionType) &&
                !/\b(title|subtitle|header|organization|footer|text|line|heading|this|selected|current|it)\b/.test(normalizedPrompt)
            ) {
                droppedWarnings.push('Ignored a text change because the request was not explicit enough.');
                continue;
            }

            if (!['append_board_entries', 'add_text', 'update_text', 'change_layout_columns', 'add_dividing_line', 'add_logo_placeholder', 'arrange_logo'].includes(actionType)) {
                droppedWarnings.push(`Blocked unsafe action "${actionType}".`);
                continue;
            }
        }

        if (mode === 'cleanup_and_append' && actionType === 'append_board_entries') {
            if (explicitEntries || intent.isColumnDataRequest) {
                sanitized.push(action);
                continue;
            }

            droppedWarnings.push('Ignored a column data append action because your request was not about names, years, or board entries.');
            continue;
        }

        if (mode === 'edit_existing') {
            if (createActionTypes.has(actionType)) {
                droppedWarnings.push(`Blocked unsafe action "${actionType}".`);
                continue;
            }

            if (actionType === 'add_shape' && !explicitShape) {
                droppedWarnings.push('Blocked unsafe shape action for an edit request.');
                continue;
            }
        }

        if (actionType === 'append_board_entries' && !intent.isColumnDataRequest && !explicitEntries) {
            droppedWarnings.push('Ignored a column data append action because your request was not about names, years, or board entries.');
            continue;
        }

        if (['add_text', 'update_text'].includes(actionType) && String(action.text || '').trim() && looksLikeCommandText(String(action.text || ''))) {
            droppedWarnings.push('Ignored a text action because it looked like an instruction rather than board content.');
            continue;
        }

        if (actionType === 'update_text' && intent.isAdditionRequest && intent.preserveExistingText && !intent.mentionsHeader && ['title-main', 'title-sub', 'title-organization', 'header', 'title', 'subtitle', 'organization'].includes(String(action.target || '').toLowerCase())) {
            droppedWarnings.push('Ignored a title/header rewrite because you asked to keep the existing template text.');
            continue;
        }

        if (actionType === 'remove_object' && intent.isAdditionRequest && intent.preserveExistingText && /(title|subtitle|organization|content|names-column|years-column)/i.test(String(action.target || ''))) {
            droppedWarnings.push('Ignored a destructive remove action because you asked to keep the existing template text.');
            continue;
        }

        if (['update_text', 'add_text'].includes(actionType) && intent.isAdditionRequest && intent.preserveExistingText && intent.isColumnDataRequest && intent.additionEntries.length > 0 && /(content|names-column|years-column)/i.test(String(action.target || ''))) {
            droppedWarnings.push('Ignored a direct text replacement and used append mode instead.');
            continue;
        }

        if (actionType === 'add_shape' && mode === 'delete_patch') {
            droppedWarnings.push('Blocked unsafe shape action for a delete request.');
            continue;
        }

        sanitized.push(action);
    }

    if (
        intent.isAdditionRequest &&
        intent.isColumnDataRequest &&
        intent.additionEntries.length > 0 &&
        !sanitized.some((action) => action.type === 'append_board_entries')
    ) {
        sanitized.push({
            type: 'append_board_entries',
            target: intent.explicitColumn ? `column-${intent.explicitColumn}` : 'content',
            value: JSON.stringify({
                entries: intent.additionEntries,
                column: intent.explicitColumn,
                preserveExistingText: intent.preserveExistingText,
            }),
        });
    }

    if (
        intent.isDividerRequest &&
        !sanitized.some((action) => action.type === 'add_dividing_line')
    ) {
        sanitized.push({
            type: 'add_dividing_line',
            target: 'content',
            orientation:
                intent.dividerOrientation ||
                (intent.dividerPlacement.mode === 'between_rows' || intent.dividerPlacement.mode === 'under_heading'
                    ? 'horizontal'
                    : 'vertical'),
            count: intent.dividerCount || 1,
            placement: intent.dividerPlacement,
        });
    }

    return { actions: sanitized, droppedWarnings };
};

const looksLikeAddEntriesPrompt = (value: string) =>
    /\b(add|append|include|insert|extra|additional|another|more)\b/.test(String(value || '').toLowerCase()) &&
    /\b(name|names|year|years|date|dates|entry|entries)\b/.test(String(value || '').toLowerCase());

const isInternalAiDiagnostic = (message: string) => {
    const value = String(message || '').toLowerCase();

    return (
        value.includes('rejected ai action at index') ||
        value.includes('allowed schema') ||
        value.includes('no valid ai actions were returned') ||
        value.includes('unprocessable entity') ||
        value.includes('unprocessable content') ||
        value.includes('422') ||
        value.includes('schema') ||
        value.includes('filtered during validation') ||
        value.includes('diagnostic') ||
        value.includes('provider_used')
    );
};

const sanitizeVisibleWarnings = (warnings: string[] | null | undefined) =>
    Array.from(
        new Set(
            (warnings ?? [])
                .filter((warning) => typeof warning === 'string')
                .map((warning) => warning.trim())
                .filter((warning) => warning !== '' && !isInternalAiDiagnostic(warning)),
        ),
    );

const AI_SESSION_STORAGE_KEY = 'quoteEditorAiSessionSnapshot:v1';

const normalizeRoutePathname = (pathname: string) => {
    const value = String(pathname || '').trim();

    if (!value) {
        return '';
    }

    const normalized = value.replace(/\/+$/, '');

    return normalized === '' ? '/' : normalized;
};

const isHonourBoardsCategory = (slug: string | null | undefined) =>
    String(slug || '').trim() === 'honour-boards';

const getCurrentTemplateContext = () => {
    const config = window.EDITOR_APP_CONFIG;
    const template = (config?.initialTemplate ?? config?.draftTemplate ?? null) as Record<string, any> | null;
    const slide = config?.initialSlide as Record<string, any> | null;
    const slidePayload = slide?.quote_payload ?? null;
    const currentTemplate = template || (slidePayload ? {
        id: slide?.template_id || null,
        updated_at: null,
        board_type_key: slidePayload.board_type_key || null,
        board_style_key: slidePayload.board_style_key || null,
        board_size_key: slidePayload.size_key || null,
    } : null);

    return {
        templateId: String(currentTemplate?.id || '').trim() || null,
        templateRevision: String(currentTemplate?.updated_at || '').trim() || null,
        categoryId: String(currentTemplate?.category_id || '').trim() || null,
        categorySlug: String(currentTemplate?.category_slug || currentTemplate?.category || '').trim() || null,
        boardTypeKey: isHonourBoardsCategory(currentTemplate?.category_slug || currentTemplate?.category)
            ? String(currentTemplate?.board_type_key || '').trim() || null
            : null,
        boardStyleKey: isHonourBoardsCategory(currentTemplate?.category_slug || currentTemplate?.category)
            ? String(currentTemplate?.board_style_key || '').trim() || null
            : null,
        boardSizeKey: isHonourBoardsCategory(currentTemplate?.category_slug || currentTemplate?.category)
            ? String(currentTemplate?.board_size_key || '').trim() || null
            : null,
    };
};

const isFreshTemplateCreateRoute = () =>
    normalizeRoutePathname(window.location.pathname) === '/editor/templates/create';

const getEditorRouteContext = (): RouteContext => {
    const pathname = normalizeRoutePathname(window.location.pathname);
    const slideId = new URLSearchParams(window.location.search).get('slide');
    const templateMatch = pathname.match(/^\/editor\/templates\/(\d+)\/edit$/);
    const templateContext = getCurrentTemplateContext();

    return {
        pathname,
        templateId: templateMatch?.[1] ?? null,
        templateRevision: templateMatch ? templateContext.templateRevision : null,
        categoryId: templateMatch ? templateContext.categoryId : null,
        categorySlug: templateMatch ? templateContext.categorySlug : null,
        boardTypeKey: templateMatch ? templateContext.boardTypeKey : null,
        boardStyleKey: templateMatch ? templateContext.boardStyleKey : null,
        boardSizeKey: templateMatch ? templateContext.boardSizeKey : null,
        slideId: slideId && /^\d+$/.test(slideId) ? slideId : null,
    };
};

const routeContextKey = (context: RouteContext | null | undefined) =>
    JSON.stringify({
        pathname: normalizeRoutePathname(context?.pathname || ''),
        templateId: String(context?.templateId || '').trim() || null,
        templateRevision: String(context?.templateRevision || '').trim() || null,
        categoryId: String(context?.categoryId || '').trim() || null,
        categorySlug: String(context?.categorySlug || '').trim() || null,
        boardTypeKey: String(context?.boardTypeKey || '').trim() || null,
        boardStyleKey: String(context?.boardStyleKey || '').trim() || null,
        boardSizeKey: String(context?.boardSizeKey || '').trim() || null,
        slideId: String(context?.slideId || '').trim() || null,
    });

const routeContextsMatch = (
    expected: RouteContext | null | undefined,
    received: RouteContext | null | undefined,
) => routeContextKey(expected) === routeContextKey(received);

const getSnapshotRouteContext = (
    snapshot: Record<string, unknown> | null | undefined,
): RouteContext => {
    const template = (snapshot?.currentPublishedTemplate || null) as
        | {
            id?: string | number | null;
            updated_at?: string | null;
            category_id?: string | number | null;
            category_slug?: string | null;
            category_name?: string | null;
        }
        | null;
    const pricingState = (snapshot?.pricingState || null) as
        | {
            boardTypeKey?: string | null;
            boardStyleKey?: string | null;
            sizeKey?: string | null;
        }
        | null;
    const currentTemplateContext = getCurrentTemplateContext();
    const pathname = normalizeRoutePathname(window.location.pathname);
    const slideId = new URLSearchParams(window.location.search).get('slide');
    const templateMatch = pathname.match(/^\/editor\/templates\/(\d+)\/edit$/);

    return {
        pathname,
        templateId: templateMatch?.[1] ?? null,
        templateRevision: String(template?.updated_at || currentTemplateContext.templateRevision || '').trim() || null,
        categoryId: String(template?.category_id || currentTemplateContext.categoryId || '').trim() || null,
        categorySlug: String(template?.category_slug || currentTemplateContext.categorySlug || '').trim() || null,
        boardTypeKey: isHonourBoardsCategory(template?.category_slug || currentTemplateContext.categorySlug)
            ? String(pricingState?.boardTypeKey || currentTemplateContext.boardTypeKey || '').trim() || null
            : null,
        boardStyleKey: isHonourBoardsCategory(template?.category_slug || currentTemplateContext.categorySlug)
            ? String(pricingState?.boardStyleKey || currentTemplateContext.boardStyleKey || '').trim() || null
            : null,
        boardSizeKey: isHonourBoardsCategory(template?.category_slug || currentTemplateContext.categorySlug)
            ? String(pricingState?.sizeKey || currentTemplateContext.boardSizeKey || '').trim() || null
            : null,
        slideId: slideId && /^\d+$/.test(slideId) ? slideId : null,
    };
};

const persistAiSessionSnapshot = (snapshot: Record<string, unknown> | null) => {
    if (!snapshot) {
return;
}

    try {
        const storageSnapshot = {
            ...snapshot,
            routeContext: (snapshot as { routeContext?: RouteContext }).routeContext ?? getSnapshotRouteContext(snapshot),
        };

        window.localStorage.setItem(
            AI_SESSION_STORAGE_KEY,
            JSON.stringify(storageSnapshot),
        );
    } catch {
        // Ignore persistence failures in private/incognito contexts.
    }
};

const restorePersistedAiSessionSnapshot = async () => {
    try {
        if (isFreshTemplateCreateRoute()) {
            return false;
        }

        const raw = window.localStorage.getItem(AI_SESSION_STORAGE_KEY);

        if (!raw) {
return false;
}

        const snapshot = JSON.parse(raw);

        if (!snapshot || typeof snapshot !== 'object') {
return false;
}

        const persistedRouteContext = (snapshot as { routeContext?: RouteContext }).routeContext ?? null;

        if (!persistedRouteContext) {
return false;
}

        const currentRouteContext = getEditorRouteContext();

        if (!routeContextsMatch(currentRouteContext, persistedRouteContext)) {
            return false;
        }

        const bridge = window.__creativeHonourEditorAiBridge;

        if (!bridge?.restoreSessionSnapshot) {
return false;
}

        const { routeContext: _routeContext, ...restoredSnapshot } = snapshot as Record<string, unknown>;

        return await bridge.restoreSessionSnapshot(restoredSnapshot);
    } catch {
        return false;
    }
};

const snapshotTextTargets = (snapshot: Record<string, unknown> | null) =>
    new Set(
        (
            Array.isArray((snapshot as { text_objects?: Array<Record<string, unknown>> } | null)?.text_objects)
                ? ((snapshot as { text_objects?: Array<Record<string, unknown>> }).text_objects || [])
                : []
        )
            .map((entry) => String(entry?.target || '').trim())
            .filter(Boolean),
    );

const isProviderUnavailableMessage = (message: string) => {
    const value = String(message || '').toLowerCase();

    return (
        value.includes('provider is not configured') ||
        value.includes('provider is unavailable') ||
        value.includes('not configured') ||
        value.includes('no enabled ai providers') ||
        value.includes('all configured ai providers failed') ||
        value.includes('rate limit') ||
        value.includes('timed out') ||
        value.includes('temporarily unavailable') ||
        value.includes('upstream') ||
        value.includes('auth') ||
        value.includes('ssl certificate') ||
        value.includes('curl error 60') ||
        value.includes('certificate verification failed') ||
        value.includes('unable to get local issuer certificate')
    );
};

const buildFallbackSuggestions = (
    promptText: string,
    snapshot: Record<string, unknown> | null,
    failureMessage = '',
) => {
    if (isProviderUnavailableMessage(failureMessage)) {
        return [];
    }

    const targets = snapshotTextTargets(snapshot);
    const suggestions: string[] = [];

    if (looksLikeAddEntriesPrompt(promptText)) {
        const columnCount = inferColumnCount(snapshot);

        for (let index = 1; index <= Math.max(1, Math.min(3, columnCount)); index += 1) {
            suggestions.push(`Add sample names and years to column ${index}`);
        }

        return suggestions;
    }

    if (targets.has('title-main') || targets.has('header') || targets.has('title')) {
        suggestions.push('Make the title larger and centered');
        suggestions.push('Add a new text line under the title');
    }

    if (
        (
            Array.isArray((snapshot as { available_finishes?: unknown[] } | null)?.available_finishes) &&
            (((snapshot as { available_finishes?: unknown[] }).available_finishes || []).length > 0)
        ) ||
        String((snapshot as { finish_key?: unknown } | null)?.finish_key || '').trim() !== ''
    ) {
        suggestions.push('Change the board finish to dark wood');
    }

    return suggestions;
};

const clearPendingConfirmation = () => {
    pendingConfirmation.value = null;
};

const applyAiPlanActions = async (pending: PendingConfirmationPlan): Promise<'applied' | 'partial' | 'failed'> => {
    const bridge = window.__creativeHonourEditorAiBridge;

    if (!bridge?.applyActions || !bridge?.getSessionSnapshot) {
        return 'failed';
    }

    const { result, promptIntent, effectivePrompt, snapshot, beforeSnapshot, id } = pending;
    const filteredActions = Array.isArray(result.actions) ? result.actions : [];

    if (!filteredActions.length) {
        const safeMessage =
            'AI could not confidently apply that request. Please try a more specific instruction.';

        updateHistoryItem(id, {
            prompt: effectivePrompt,
            summary: safeMessage,
            details: result.actions.map(summarizeAction),
            warnings: sanitizeVisibleWarnings(Array.from(
                new Set([
                    ...(result.warnings ?? []),
                    safeMessage,
                ]),
            )),
            technicalReason: null,
            status: 'failed',
            actionCount: result.actions.length,
            appliedCount: 0,
            beforeSnapshot,
            afterSnapshot: beforeSnapshot,
            followUpSuggestions: buildFallbackSuggestions(
                effectivePrompt,
                snapshot,
                safeMessage,
            ),
        });

            promptError.value = safeMessage;

            return 'failed';
        }

    assistantPhase.value = 'applying';
    const runtimeContext = buildEditorAiRuntimeContext(
        effectivePrompt,
        result,
        promptIntent,
        snapshot,
    );
    const sanitizedActions = sanitizeAiActionsForIntent(
        filteredActions,
        promptIntent,
        runtimeContext.operationMode,
        effectivePrompt,
    );
    const actionsToApply = sanitizedActions.actions;
    const sanitizedWarnings = sanitizedActions.droppedWarnings;
    window.__creativeHonourEditorAiContext = runtimeContext;

    try {
        const applyResult = await bridge.applyActions(actionsToApply);

        if (applyResult.ok === false) {
            const message =
                applyResult.warnings[0] ||
                'The board plan was generated but could not be safely applied.';

            updateHistoryItem(id, {
                prompt: effectivePrompt,
                summary: message,
                details: actionsToApply.map(summarizeAction),
                warnings: sanitizeVisibleWarnings(Array.from(
                    new Set([
                        ...(result.warnings ?? []),
                        ...(applyResult.warnings ?? []),
                        ...sanitizedWarnings,
                    ]),
                )),
                technicalReason: null,
                status: 'failed',
                actionCount: actionsToApply.length,
                appliedCount: 0,
                beforeSnapshot,
                afterSnapshot: beforeSnapshot,
                followUpSuggestions: buildFallbackSuggestions(
                    effectivePrompt,
                    snapshot,
                    message,
                ),
            });

            promptError.value = message;

            return 'failed';
        }

        const afterSnapshot = bridge.getSessionSnapshot();
        const hasVisibleChange = didSessionSnapshotChange(
            beforeSnapshot,
            afterSnapshot,
        );
        const hasCleanupNoop = Array.isArray(result?.actions)
            ? result.actions.some(
                (action) =>
                    ['cleanup_sample_text', 'remove_placeholder_text'].includes(String(action.type || '')) &&
                    Number(action.__cleanupRemovedCount || 0) === 0,
            )
            : false;
        const status: HistoryStatus =
            hasCleanupNoop && applyResult.appliedCount === 0 && !hasVisibleChange
                ? 'applied'
                : applyResult.appliedCount === 0 || !hasVisibleChange
                    ? 'failed'
                    : applyResult.appliedCount < filteredActions.length
                        ? 'partial'
                        : 'applied';

        updateHistoryItem(id, {
            prompt: effectivePrompt,
            summary:
                status === 'failed'
                    ? 'I could not apply that change.'
                    : summarizeAppliedPlan(result),
            details: actionsToApply.map(summarizeAction),
            warnings: sanitizeVisibleWarnings(Array.from(
                new Set([
                    ...(result.warnings ?? []),
                    ...(applyResult.warnings ?? []),
                    ...sanitizedWarnings,
                ]),
            )),
            technicalReason: null,
            status,
            actionCount: actionsToApply.length,
            appliedCount: hasVisibleChange ? applyResult.appliedCount : 0,
            beforeSnapshot,
            afterSnapshot: hasVisibleChange ? afterSnapshot : beforeSnapshot,
            followUpSuggestions: buildFallbackSuggestions(
                effectivePrompt,
                snapshot,
            ),
        });
        persistAiSessionSnapshot(afterSnapshot);

        prompt.value = '';
        promptError.value = '';

        return status;
    } finally {
        window.__creativeHonourEditorAiContext = null;
    }
};

const fallbackSummaryForPrompt = (promptText: string, message: string) => {
    if (isInternalAiDiagnostic(message)) {
        if (detectOperationMode(promptText) === 'cleanup_and_append') {
            return "I couldn't safely remove the sample text and add winners automatically.";
        }

        if (detectOperationMode(promptText) === 'cleanup_placeholders') {
            return "I couldn't safely identify which sample text to remove.";
        }

        return looksLikeAddEntriesPrompt(promptText)
            ? "I couldn't safely apply that automatically. Try asking me to add sample names and years to column 1, 2, or 3."
            : "I couldn't understand that request well enough to make a safe board update. Please try a more specific instruction.";
    }

    return friendlyError(message);
};

const logAiDiagnostics = (label: string, payload: unknown) => {
    if (typeof console !== 'undefined') {
        console.warn(`[Template AI] ${label}`, payload);
    }
};

const sanitizeAssistantVisibleMessage = (value: string, code = '') => {
    const normalized = `${code} ${String(value || '')}`.toLowerCase();

    if (
        normalized.includes('provider is not configured') ||
        normalized.includes('add an api key') ||
        normalized.includes('missing:')
    ) {
        return 'AI provider is not configured. Add an API key in Super Admin AI settings.';
    }

    if (
        normalized.includes('under 2000 characters') ||
        normalized.includes('greater than 2000 characters')
    ) {
        return 'Your prompt is too long. Keep it under 2000 characters.';
    }

    if (
        normalized.includes('describe the board change') ||
        normalized.includes('enter a little more detail')
    ) {
        return 'Please enter a little more detail so I can update the board safely.';
    }

    if (
        normalized.includes('sample/placeholder text was found to remove') ||
        normalized.includes("couldn't safely identify which sample text to remove")
    ) {
        return 'No sample/placeholder text was found to remove.';
    }

    if (
        normalized.includes('the board plan was generated but could not be safely applied') ||
        normalized.includes('validation') ||
        normalized.includes('unprocessable') ||
        normalized.includes('schema') ||
        normalized.includes('incomplete response') ||
        normalized.includes('no valid ai actions')
    ) {
        return 'I could not safely turn that into a board change. Please try a clearer instruction.';
    }

    if (normalized.includes('unsupported')) {
        return 'AI could not understand this request. Try a simpler instruction.';
    }

    if (normalized.includes('snapshot') || normalized.includes('still loading')) {
        return 'The board is still loading. Try again in a moment.';
    }

    if (
        normalized.includes('timeout') ||
        normalized.includes('timed out')
    ) {
        return 'AI took too long to respond. Please try again.';
    }

    if (
        normalized.includes('not configured') ||
        normalized.includes('missing:') ||
        normalized.includes('no enabled ai providers') ||
        normalized.includes('all configured ai providers failed') ||
        normalized.includes('all configured ai providers are temporarily unavailable') ||
        normalized.includes('rate limit') ||
        normalized.includes('quota') ||
        normalized.includes('auth') ||
        normalized.includes('upstream') ||
        normalized.includes('ssl') ||
        normalized.includes('curl') ||
        normalized.includes('artisan') ||
        normalized.includes('env') ||
        normalized.includes('openssl') ||
        normalized.includes('guzzle')
    ) {
        return 'All configured AI providers are temporarily unavailable.';
    }

    if (normalized.includes('permission') || normalized.includes('forbidden')) {
        return 'You do not have permission to perform this action.';
    }

    return 'AI could not complete this request. Please try again.';
};

const friendlyError = (message: string, code = '') =>
    sanitizeAssistantVisibleMessage(message, code);

const extractResponseMessage = (payload: unknown) => {
    if (!payload || typeof payload !== 'object') {
        return '';
    }

    const response = payload as {
        message?: unknown;
        code?: unknown;
        data?: {
            message?: unknown;
            rejected_reason?: unknown;
            code?: unknown;
        };
    };

    const topLevelMessage = String(response.message || '').trim();
    const dataMessage = String(response.data?.message || '').trim();
    const rejectedReason = String(response.data?.rejected_reason || '').trim();

    return topLevelMessage || dataMessage || rejectedReason;
};

const extractResponseCode = (payload: unknown) => {
    if (!payload || typeof payload !== 'object') {
        return '';
    }

    const response = payload as {
        code?: unknown;
        data?: {
            code?: unknown;
        };
    };

    return String(response.code || response.data?.code || '').trim();
};

const extractErrorMessages = (payload: unknown): string[] => {
    if (!payload || typeof payload !== 'object') {
        return [];
    }

    const errors = (payload as { errors?: Record<string, unknown> }).errors;

    if (!errors || typeof errors !== 'object') {
        return [];
    }

    return Object.values(errors)
        .flatMap((value) => Array.isArray(value) ? value : [value])
        .map((value) => String(value || '').trim())
        .filter(Boolean);
};

const extractUserFacingErrorMessage = (payload: unknown, fallback?: string) => {
    const validationMessage = extractErrorMessages(payload)[0];

    if (validationMessage) {
        return friendlyError(validationMessage);
    }

    const topLevelMessage = extractResponseMessage(payload);
    const topLevelCode = extractResponseCode(payload);

    if (topLevelMessage) {
        return friendlyError(topLevelMessage, topLevelCode);
    }

    return friendlyError(String(fallback || 'AI request failed.'));
};

const didSessionSnapshotChange = (
    beforeSnapshot: SessionSnapshot,
    afterSnapshot: SessionSnapshot,
) => JSON.stringify(beforeSnapshot ?? null) !== JSON.stringify(afterSnapshot ?? null);

const buildHistoryItem = (
    payload: Partial<HistoryItem> &
        Pick<HistoryItem, 'prompt' | 'summary' | 'status'>,
): HistoryItem => ({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    order: historyItems.value.length + 1,
    details: [],
    warnings: [],
    technicalReason: null,
    followUpSuggestions: [],
    actionCount: 0,
    appliedCount: 0,
    beforeSnapshot: null,
    afterSnapshot: null,
    ...payload,
});

const insertPromptExample = async (value: string) => {
    const nextValue = String(value || '').trim();

    if (!nextValue) {
return;
}

    prompt.value = prompt.value.trim()
        ? `${prompt.value.trim()}\n${nextValue}`
        : nextValue;
    promptError.value = '';
    isHelpOpen.value = true;
    await nextTick();
};

const sendPrompt = async (preset?: string) => {
    const bridge = window.__creativeHonourEditorAiBridge;
    const nextPrompt = (preset ?? prompt.value).trim();
    promptError.value = '';

    if (!props.planUrl || !bridge?.getSnapshot || !bridge?.applyActions || !bridge?.applyPatch || !bridge?.getSessionSnapshot) {
        return;
    }

    if (nextPrompt.length < 2) {
        promptError.value = 'Please describe the board change you want.';

        return;
    }

    const snapshot = bridge.getSnapshot();

    if (!snapshot) {
        historyItems.value.unshift(
            buildHistoryItem({
                prompt: nextPrompt,
                summary: 'The board is still loading.',
                status: 'failed',
            }),
        );

        return;
    }

    const normalizedPrompt = normalizePrompt(nextPrompt);
    const effectivePrompt = normalizedPrompt;
    loading.value = true;
    assistantPhase.value = 'thinking';
    await openPanel();

    const beforeSnapshot = bridge.getSessionSnapshot();
    const promptIntent = analyzePromptIntent(nextPrompt);
    const pendingItem = buildHistoryItem({
        prompt: effectivePrompt,
        summary: 'Thinking...',
        status: 'pending',
        beforeSnapshot,
    });

    historyItems.value.unshift(pendingItem);
    await scrollHistoryToTop();

    try {
        const response = await fetch(props.planUrl, {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                'X-CSRF-TOKEN': props.csrfToken,
            },
            body: JSON.stringify({
                prompt: effectivePrompt,
                snapshot,
            }),
        });

        let payload: Record<string, unknown> = {};

        try {
            payload = (await response.json()) as Record<string, unknown>;
        } catch {
            payload = {};
        }

        const result = (payload?.data ?? null) as EditorAiResult | null;
        const responseCode = extractResponseCode(payload);
        const responseMessage = extractResponseMessage(payload);
        const responseType = String(result?.response_type || '').trim().toLowerCase();

        if (response.status === 419 || responseCode === 'session_expired') {
            const message =
                responseMessage || 'Your session has expired. Please refresh the page and try again.';

            updateHistoryItem(pendingItem.id, {
                summary: message,
                status: 'failed',
                warnings: sanitizeVisibleWarnings([message]),
                followUpSuggestions: [],
                actionCount: 0,
                appliedCount: 0,
                afterSnapshot: beforeSnapshot,
            });

            await showAssistantDialog(
                'Session expired',
                message,
                'Refresh page',
                {
                    icon: 'warning',
                    cancelButtonText: 'Close',
                    onConfirm: () => window.location.reload(),
                },
            );

            return;
        }

        if (response.status === 401) {
            const message = 'You are logged out. Please login again.';

            updateHistoryItem(pendingItem.id, {
                summary: message,
                status: 'failed',
                warnings: sanitizeVisibleWarnings([message]),
                followUpSuggestions: [],
                actionCount: 0,
                appliedCount: 0,
                afterSnapshot: beforeSnapshot,
            });

            await showAssistantDialog('Session needed', message, 'Go to login', {
                icon: 'warning',
                cancelButtonText: 'Close',
                onConfirm: () => {
                    window.location.assign('/login');
                },
            });

            return;
        }

        if (response.status === 403) {
            const message = 'You do not have permission to perform this action.';

            updateHistoryItem(pendingItem.id, {
                summary: message,
                status: 'failed',
                warnings: sanitizeVisibleWarnings([message]),
                followUpSuggestions: [],
                actionCount: 0,
                appliedCount: 0,
                afterSnapshot: beforeSnapshot,
            });

            await showAssistantDialog('Permission denied', message, 'Close', {
                icon: 'error',
                cancelButtonText: '',
            });

            return;
        }

        if (response.status >= 500) {
            const message = friendlyError(
                responseMessage ||
                extractResponseMessage(payload) ||
                'All configured AI providers are temporarily unavailable.',
                responseCode,
            );

            updateHistoryItem(pendingItem.id, {
                summary: message,
                status: 'failed',
                warnings: sanitizeVisibleWarnings([message]),
                followUpSuggestions: buildFallbackSuggestions(effectivePrompt, snapshot, message),
                actionCount: 0,
                appliedCount: 0,
                afterSnapshot: beforeSnapshot,
            });

            await showAssistantDialog('AI unavailable', message, 'Close', {
                icon: 'error',
                cancelButtonText: '',
            });

            return;
        }

        const rejectedReason =
            result?.rejected_reason ??
            (!response.ok
                ? extractUserFacingErrorMessage(
                    payload,
                    `AI request failed with status ${response.status}.`,
                )
                : null);

        const contractVersion = Number(result?.contract_version || 0);
        const resultMode = String(result?.mode || '').trim().toLowerCase();
        const shouldConfirmBeforeApply = shouldRequireConfirmationBeforeApplying(
            result,
            promptIntent,
            snapshot,
        );
        const isClarificationResponse =
            response.ok &&
            result &&
            contractVersion === 2 &&
            (responseType === 'needs_clarification' || resultMode === 'needs_clarification');
        const isAnswerQuestionResponse =
            response.ok &&
            result &&
            contractVersion === 2 &&
            (responseType === 'chat_answer' || resultMode === 'answer_question');
        const isFullCanvasResponse =
            response.ok &&
            result &&
            contractVersion === 2 &&
            responseType === 'full_canvas_json' &&
            !shouldConfirmBeforeApply;
        const isActionPlanResponse =
            response.ok &&
            result &&
            contractVersion === 2 &&
            ['fabric_patch', 'action_plan', 'action_list', 'selector_action_list'].includes(responseType) &&
            !shouldConfirmBeforeApply;
        const isConfirmationResponse =
            response.ok &&
            result &&
            contractVersion === 2 &&
            shouldConfirmBeforeApply;

        if (isClarificationResponse) {
            const clarificationMessage =
                result?.message ||
                result?.summary ||
                'I need one more detail before changing the board.';
            const clarifyingQuestions = Array.isArray(result.clarifying_questions)
                ? result.clarifying_questions.map((question) => String(question || '').trim()).filter(Boolean)
                : [];

            updateHistoryItem(pendingItem.id, {
                summary: clarificationMessage,
                status: 'clarification',
                details: clarifyingQuestions,
                warnings: sanitizeVisibleWarnings(Array.from(new Set([
                    ...(result.warnings ?? []),
                    ...clarifyingQuestions,
                ]))),
                technicalReason: null,
                actionCount: 0,
                appliedCount: 0,
                afterSnapshot: beforeSnapshot,
            });

            assistantPhase.value = 'idle';
            loading.value = false;

            return;
        }

        if (isFullCanvasResponse) {
            const canvasJson = result?.canvas_json;

            if (!canvasJson || typeof canvasJson !== 'object') {
                const message = 'AI returned a canvas replacement without canvas JSON.';

                updateHistoryItem(pendingItem.id, {
                    summary: message,
                    status: 'failed',
                    warnings: sanitizeVisibleWarnings([message]),
                    followUpSuggestions: buildFallbackSuggestions(effectivePrompt, snapshot, message),
                    actionCount: 0,
                    appliedCount: 0,
                    afterSnapshot: beforeSnapshot,
                });

                promptError.value = message;
                assistantPhase.value = 'idle';
                loading.value = false;

                return;
            }

            const replaced = await bridge.replaceCanvasJson(canvasJson);

            if (!replaced) {
                const message = 'The board could not be replaced safely.';

                updateHistoryItem(pendingItem.id, {
                    summary: message,
                    status: 'failed',
                    warnings: sanitizeVisibleWarnings([message]),
                    followUpSuggestions: buildFallbackSuggestions(effectivePrompt, snapshot, message),
                    actionCount: 0,
                    appliedCount: 0,
                    afterSnapshot: beforeSnapshot,
                });

                promptError.value = message;
                assistantPhase.value = 'idle';
                loading.value = false;

                return;
            }

            const afterSnapshot = bridge.getSessionSnapshot();

            updateHistoryItem(pendingItem.id, {
                prompt: effectivePrompt,
                summary: result?.summary || 'Replaced the board canvas.',
                status: 'applied',
                details: [],
                warnings: sanitizeVisibleWarnings(Array.from(new Set([...(result.warnings ?? []), 'Canvas replaced.']))),
                technicalReason: null,
                actionCount: 0,
                appliedCount: 1,
                beforeSnapshot,
                afterSnapshot,
                followUpSuggestions: [],
            });
            persistAiSessionSnapshot(afterSnapshot);

            assistantPhase.value = 'idle';
            loading.value = false;

            return;
        }

        if (isActionPlanResponse) {
            const patch = Array.isArray(result?.patch) ? result.patch : [];
            const actions = Array.isArray(result?.actions) ? result.actions : [];

            if (!patch.length && !actions.length) {
                const message = 'AI returned a board plan without any executable operations.';

                updateHistoryItem(pendingItem.id, {
                    summary: message,
                    status: 'failed',
                    warnings: sanitizeVisibleWarnings([message]),
                    followUpSuggestions: buildFallbackSuggestions(effectivePrompt, snapshot, message),
                    actionCount: 0,
                    appliedCount: 0,
                    afterSnapshot: beforeSnapshot,
                });

                promptError.value = message;
                assistantPhase.value = 'idle';
                loading.value = false;

                return;
            }

            const runtimeContext = buildEditorAiRuntimeContext(
                effectivePrompt,
                result,
                promptIntent,
                snapshot,
            );
            const sanitizedActions = sanitizeAiActionsForIntent(
                actions,
                promptIntent,
                runtimeContext.operationMode,
                effectivePrompt,
            );
            const actionsToApply = sanitizedActions.actions;
            window.__creativeHonourEditorAiContext = runtimeContext;

            try {
                const patched = patch.length ? await bridge.applyPatch(patch) : { ok: true, appliedCount: 0, warnings: [] };
                const appliedActions = actionsToApply.length ? await bridge.applyActions(actionsToApply) : { ok: true, appliedCount: 0, warnings: [] };

                if (patched.ok === false || appliedActions.ok === false) {
                    const message =
                        patched.warnings[0] ||
                        appliedActions.warnings[0] ||
                        'The board plan was generated but could not be safely applied.';

                    updateHistoryItem(pendingItem.id, {
                        prompt: effectivePrompt,
                        summary: message,
                        details: [...patch.map(summarizePatchOperation), ...actionsToApply.map(summarizeAction)],
                        warnings: sanitizeVisibleWarnings(Array.from(new Set([
                            ...(result.warnings ?? []),
                            ...(patched.warnings ?? []),
                            ...(appliedActions.warnings ?? []),
                            ...sanitizedActions.droppedWarnings,
                        ]))),
                        technicalReason: null,
                        status: 'failed',
                        actionCount: patch.length + actionsToApply.length,
                        appliedCount: 0,
                        beforeSnapshot,
                        afterSnapshot: beforeSnapshot,
                        followUpSuggestions: buildFallbackSuggestions(
                            effectivePrompt,
                            snapshot,
                            message,
                        ),
                    });

                    promptError.value = message;
                    assistantPhase.value = 'idle';
                    loading.value = false;

                    return;
                }

                const afterSnapshot = bridge.getSessionSnapshot();
                const hasVisibleChange = didSessionSnapshotChange(beforeSnapshot, afterSnapshot);

                updateHistoryItem(pendingItem.id, {
                    prompt: effectivePrompt,
                    summary: result?.summary || 'Updated the board.',
                    status: hasVisibleChange ? 'applied' : 'failed',
                    details: [...patch.map(summarizePatchOperation), ...actionsToApply.map(summarizeAction)],
                    warnings: sanitizeVisibleWarnings(Array.from(new Set([
                        ...(result.warnings ?? []),
                        ...(patched.warnings ?? []),
                        ...(appliedActions.warnings ?? []),
                        ...sanitizedActions.droppedWarnings,
                    ]))),
                    technicalReason: null,
                    actionCount: patch.length + actionsToApply.length,
                    appliedCount: hasVisibleChange ? patched.appliedCount + appliedActions.appliedCount : 0,
                    beforeSnapshot,
                    afterSnapshot: hasVisibleChange ? afterSnapshot : beforeSnapshot,
                    followUpSuggestions: buildFallbackSuggestions(
                        effectivePrompt,
                        snapshot,
                    ),
                });

                prompt.value = '';
                promptError.value = '';
                assistantPhase.value = 'idle';
                loading.value = false;

                return;
            } finally {
                window.__creativeHonourEditorAiContext = null;
            }
        }

        if (isAnswerQuestionResponse) {
            const answerMessage =
                result?.message ||
                result?.summary ||
                'Here is the answer to your question.';

            updateHistoryItem(pendingItem.id, {
                summary: answerMessage,
                status: 'answer',
                details: [],
                warnings: sanitizeVisibleWarnings(Array.from(new Set([
                    ...(result.warnings ?? []),
                    answerMessage,
                ]))),
                technicalReason: null,
                actionCount: 0,
                appliedCount: 0,
                afterSnapshot: beforeSnapshot,
            });

            assistantPhase.value = 'idle';
            loading.value = false;

            return;
        }

        if (isConfirmationResponse) {
            pendingConfirmation.value = {
                id: pendingItem.id,
                prompt: effectivePrompt,
                effectivePrompt,
                result,
                promptIntent,
                snapshot,
                beforeSnapshot,
            };

            const confirmationMessage =
                result?.message ||
                result?.summary ||
                'This change requires confirmation before I can apply it.';

            updateHistoryItem(pendingItem.id, {
                summary: confirmationMessage,
                status: 'confirmation',
                details: Array.isArray(result.actions)
                    ? result.actions.map(summarizeAction)
                    : [],
                warnings: sanitizeVisibleWarnings(Array.from(new Set([
                    ...(result.warnings ?? []),
                    confirmationMessage,
                ]))),
                technicalReason: null,
                actionCount: Array.isArray(result.actions) ? result.actions.length : 0,
                appliedCount: 0,
                afterSnapshot: beforeSnapshot,
            });

            const confirmed = await showPlanConfirmationDialog(
                result,
                Array.isArray(result.actions) ? result.actions.length : 0,
            );

            if (!confirmed) {
                updateHistoryItem(pendingItem.id, {
                    summary: 'Cancelled. No changes were applied.',
                    status: 'cancelled',
                    warnings: sanitizeVisibleWarnings(Array.from(new Set([
                        ...(result.warnings ?? []),
                        'Cancelled by user.',
                    ]))),
                    technicalReason: null,
                    actionCount: Array.isArray(result.actions) ? result.actions.length : 0,
                    appliedCount: 0,
                    beforeSnapshot,
                    afterSnapshot: beforeSnapshot,
                    followUpSuggestions: [],
                });
                clearPendingConfirmation();
                assistantPhase.value = 'idle';
                loading.value = false;

                return;
            }

            const confirmedPlan = pendingConfirmation.value || {
                id: pendingItem.id,
                prompt: effectivePrompt,
                effectivePrompt,
                result,
                promptIntent,
                snapshot,
                beforeSnapshot,
            };
            const confirmedResponseType = String(result?.response_type || '').trim().toLowerCase();

            if (confirmedResponseType === 'full_canvas_json') {
                const canvasJson = result?.canvas_json;

                if (!canvasJson || typeof canvasJson !== 'object') {
                    const message = 'AI returned a canvas replacement without canvas JSON.';

                    updateHistoryItem(pendingItem.id, {
                        summary: message,
                        status: 'failed',
                        warnings: sanitizeVisibleWarnings([message]),
                        followUpSuggestions: buildFallbackSuggestions(effectivePrompt, snapshot, message),
                        actionCount: 0,
                        appliedCount: 0,
                        afterSnapshot: beforeSnapshot,
                    });

                    promptError.value = message;
                    clearPendingConfirmation();
                    assistantPhase.value = 'idle';
                    loading.value = false;

                    return;
                }

                const runtimeContext = buildEditorAiRuntimeContext(
                    effectivePrompt,
                    result,
                    promptIntent,
                    snapshot,
                );
                window.__creativeHonourEditorAiContext = runtimeContext;

                try {
                    const replaced = await bridge.replaceCanvasJson(canvasJson);

                    if (!replaced) {
                        const message = 'The board could not be replaced safely.';

                        updateHistoryItem(pendingItem.id, {
                            summary: message,
                            status: 'failed',
                            warnings: sanitizeVisibleWarnings([message]),
                            followUpSuggestions: buildFallbackSuggestions(effectivePrompt, snapshot, message),
                            actionCount: 0,
                            appliedCount: 0,
                            afterSnapshot: beforeSnapshot,
                        });

                        promptError.value = message;
                        clearPendingConfirmation();
                        assistantPhase.value = 'idle';
                        loading.value = false;

                        return;
                    }

                    const afterSnapshot = bridge.getSessionSnapshot();

                    updateHistoryItem(pendingItem.id, {
                        prompt: effectivePrompt,
                        summary: result?.summary || 'Replaced the board canvas.',
                        status: 'applied',
                        details: [],
                        warnings: sanitizeVisibleWarnings(Array.from(new Set([...(result.warnings ?? []), 'Canvas replaced.']))),
                        technicalReason: null,
                        actionCount: 0,
                        appliedCount: 1,
                        beforeSnapshot,
                        afterSnapshot,
                        followUpSuggestions: [],
                    });
                } finally {
                    window.__creativeHonourEditorAiContext = null;
                }
            } else if (confirmedResponseType === 'fabric_patch') {
                const patch = Array.isArray(result?.patch) ? result.patch : [];

                if (!patch.length) {
                    const message = 'AI returned a patch confirmation without patch operations.';

                    updateHistoryItem(pendingItem.id, {
                        summary: message,
                        status: 'failed',
                        warnings: sanitizeVisibleWarnings([message]),
                        followUpSuggestions: buildFallbackSuggestions(effectivePrompt, snapshot, message),
                        actionCount: 0,
                        appliedCount: 0,
                        afterSnapshot: beforeSnapshot,
                    });

                    promptError.value = message;
                    clearPendingConfirmation();
                    assistantPhase.value = 'idle';
                    loading.value = false;

                    return;
                }

                const runtimeContext = buildEditorAiRuntimeContext(
                    effectivePrompt,
                    result,
                    promptIntent,
                    snapshot,
                );
                const sanitizedActions = sanitizeAiActionsForIntent(
                    Array.isArray(result?.actions) ? result.actions : [],
                    promptIntent,
                    runtimeContext.operationMode,
                    effectivePrompt,
                );
                window.__creativeHonourEditorAiContext = runtimeContext;

                try {
                    const patched = await bridge.applyPatch(patch);

                    if (patched.ok === false) {
                        const message = patched.warnings[0] || 'The board plan was generated but could not be safely applied.';

                        updateHistoryItem(pendingItem.id, {
                            prompt: effectivePrompt,
                            summary: message,
                            details: patch.map(summarizePatchOperation),
                            warnings: sanitizeVisibleWarnings(Array.from(new Set([
                                ...(result.warnings ?? []),
                                ...(patched.warnings ?? []),
                                ...sanitizedActions.droppedWarnings,
                            ]))),
                            technicalReason: null,
                            status: 'failed',
                            actionCount: patch.length,
                            appliedCount: 0,
                            beforeSnapshot,
                            afterSnapshot: beforeSnapshot,
                            followUpSuggestions: buildFallbackSuggestions(
                                effectivePrompt,
                                snapshot,
                                message,
                            ),
                        });

                        promptError.value = message;
                        clearPendingConfirmation();
                        assistantPhase.value = 'idle';
                        loading.value = false;

                        return;
                    }

                    const afterSnapshot = bridge.getSessionSnapshot();

                    updateHistoryItem(pendingItem.id, {
                        prompt: effectivePrompt,
                        summary: result?.summary || 'Updated the board.',
                        status: didSessionSnapshotChange(beforeSnapshot, afterSnapshot) ? 'applied' : 'failed',
                        details: patch.map(summarizePatchOperation),
                        warnings: sanitizeVisibleWarnings(Array.from(new Set([
                            ...(result.warnings ?? []),
                            ...(patched.warnings ?? []),
                            ...sanitizedActions.droppedWarnings,
                        ]))),
                        technicalReason: null,
                        actionCount: patch.length,
                        appliedCount: patched.appliedCount,
                        beforeSnapshot,
                        afterSnapshot: didSessionSnapshotChange(beforeSnapshot, afterSnapshot) ? afterSnapshot : beforeSnapshot,
                        followUpSuggestions: buildFallbackSuggestions(
                            effectivePrompt,
                            snapshot,
                        ),
                    });
                    persistAiSessionSnapshot(afterSnapshot);
                } finally {
                    window.__creativeHonourEditorAiContext = null;
                }
            } else {
                await applyAiPlanActions(confirmedPlan);
            }

            clearPendingConfirmation();
            assistantPhase.value = 'idle';
            loading.value = false;

            return;
        }

        if (!response.ok || !result || rejectedReason || !Array.isArray(result.actions) || result.actions.length === 0) {
            const message =
                friendlyError(
                    rejectedReason ||
                    responseMessage ||
                    'AI could not complete this request. Please try again.',
                    responseCode,
                );

            logAiDiagnostics('Plan rejected or unusable', {
                prompt: effectivePrompt,
                status: response.status,
                rejectedReason: message,
                warnings: result?.warnings ?? [],
            });

            updateHistoryItem(pendingItem.id, {
                summary: fallbackSummaryForPrompt(effectivePrompt, message),
                status: 'failed',
                details: result?.actions?.map(summarizeAction) ?? [],
                warnings: sanitizeVisibleWarnings(result?.warnings),
                technicalReason: null,
                followUpSuggestions: buildFallbackSuggestions(
                    effectivePrompt,
                    snapshot,
                    message,
                ),
                actionCount: result?.actions?.length ?? 0,
                appliedCount: 0,
                afterSnapshot: beforeSnapshot,
            });

            if (response.status === 422) {
                promptError.value = message;
            }

            return;
        }

        const filteredActions = Array.isArray(result.actions) ? result.actions : [];

        if (!filteredActions.length) {
            const safeMessage =
                'AI could not confidently apply that request. Please try a more specific instruction.';
            updateHistoryItem(pendingItem.id, {
                summary: safeMessage,
                status: 'failed',
                details: result.actions.map(summarizeAction),
                warnings: sanitizeVisibleWarnings(
                    Array.from(
                        new Set([
                            ...(result.warnings ?? []),
                            safeMessage,
                        ]),
                    ),
                ),
                technicalReason: null,
                followUpSuggestions: buildFallbackSuggestions(effectivePrompt, snapshot, safeMessage),
                actionCount: result.actions.length,
                appliedCount: 0,
                afterSnapshot: beforeSnapshot,
            });
            promptError.value = safeMessage;

            return;
        }

        await applyAiPlanActions({
            id: pendingItem.id,
            prompt: effectivePrompt,
            effectivePrompt,
            result,
            promptIntent,
            snapshot,
            beforeSnapshot,
        });
    } catch (error) {
        window.__creativeHonourEditorAiContext = null;
        const message = error instanceof Error ? error.message : 'AI could not complete this request. Please try again.';
        const summary = friendlyError(message);

        updateHistoryItem(pendingItem.id, {
            summary,
            technicalReason: null,
            status: 'failed',
            warnings: sanitizeVisibleWarnings([summary]),
            followUpSuggestions: buildFallbackSuggestions(
                effectivePrompt,
                snapshot,
                summary,
            ),
            actionCount: 0,
            appliedCount: 0,
            afterSnapshot: beforeSnapshot,
        });
    } finally {
        window.__creativeHonourEditorAiContext = null;
        loading.value = false;
        assistantPhase.value = 'idle';
    }
};

const undoItem = async (item: HistoryItem) => {
    const bridge = window.__creativeHonourEditorAiBridge;

    if (!bridge?.restoreSessionSnapshot || !item.beforeSnapshot || restoringId.value) {
        return;
    }

    restoringId.value = `${item.id}-undo`;

    try {
        const restored = await bridge.restoreSessionSnapshot(item.beforeSnapshot);

        if (!restored) {
            throw new Error('Undo failed.');
        }

        historyItems.value = historyItems.value.map((entry) =>
            entry.id === item.id
                ? { ...entry, status: 'reverted' as const }
                : entry,
        );
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Undo failed.';
        historyItems.value.unshift(
            buildHistoryItem({
                prompt: `Undo step ${item.order}`,
                summary: friendlyError(message),
                technicalReason: null,
                status: 'failed',
            }),
        );
    } finally {
        restoringId.value = null;
    }
};

const restoreItem = async (item: HistoryItem) => {
    const bridge = window.__creativeHonourEditorAiBridge;

    if (
        !bridge?.restoreSessionSnapshot ||
        !item.afterSnapshot ||
        restoringId.value
    ) {
        return;
    }

    restoringId.value = item.id;

    try {
        const restored = await bridge.restoreSessionSnapshot(
            item.afterSnapshot,
        );

        if (!restored) {
            throw new Error('Restore failed.');
        }

        const restoredOrder = item.order;
        historyItems.value = historyItems.value.map((entry) => {
            if (
                entry.order > restoredOrder &&
                (entry.status === 'applied' || entry.status === 'partial')
            ) {
                return {
                    ...entry,
                    status: 'reverted' as const,
                };
            }

            return entry;
        });
    } catch (error) {
        const message =
            error instanceof Error ? error.message : 'Restore failed.';

        historyItems.value.unshift(
            buildHistoryItem({
                prompt: `Restore step ${item.order}`,
                summary: friendlyError(message),
                technicalReason: null,
                status: 'failed',
            }),
        );
    } finally {
        restoringId.value = null;
    }
};

onMounted(async () => {
    window.sessionStorage.removeItem(OPEN_STORAGE_KEY);
    await restoreButtonPosition();
    normalizeViewport();
    await restorePersistedAiSessionSnapshot();

    requestAnimationFrame(() => {
        normalizeViewport();
    });

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);
    window.addEventListener('resize', normalizeViewport);
});

onUnmounted(() => {
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', stopDrag);
    window.removeEventListener('pointercancel', stopDrag);
    window.removeEventListener('resize', normalizeViewport);
});
</script>

<template>
    <div
        v-if="enabled && planUrl"
        class="pointer-events-none fixed inset-0 z-[3500]"
    >
        <transition
            enter-active-class="transition duration-200 ease-out"
            enter-from-class="translate-y-3 opacity-0"
            enter-to-class="translate-y-0 opacity-100"
            leave-active-class="transition duration-150 ease-in"
            leave-from-class="translate-y-0 opacity-100"
            leave-to-class="translate-y-3 opacity-0"
        >
            <div
                v-if="isOpen"
                class="pointer-events-auto fixed ai-assistant-panel"
                :style="panelStyle"
            >
                <header class="ai-assistant-header" :style="assistantHeaderStyle">
                    <div class="min-w-0 space-y-2">
                        <div class="flex items-center gap-2">
                            <div class="flex size-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                                <Bot class="size-4" />
                            </div>
                            <h2 class="text-sm font-semibold text-foreground">
                                AI Assistant
                            </h2>
                            <Badge :variant="assistantStatus.variant" class="gap-1.5">
                                <Loader2
                                    v-if="assistantStatus.label === 'Thinking' || assistantStatus.label === 'Applying'"
                                    class="size-3.5 animate-spin"
                                />
                                <CheckCircle2
                                    v-else-if="assistantStatus.label === 'Ready'"
                                    class="size-3.5"
                                />
                                <Bot
                                    v-else-if="assistantStatus.label === 'Answered' || assistantStatus.label === 'Needs clarification' || assistantStatus.label === 'Needs confirmation'"
                                    class="size-3.5"
                                />
                                <AlertCircle
                                    v-else-if="assistantStatus.label === 'Failed'"
                                    class="size-3.5"
                                />
                                <X
                                    v-else-if="assistantStatus.label === 'Cancelled'"
                                    class="size-3.5"
                                />
                                {{ assistantStatus.label }}
                            </Badge>
                        </div>
                        <p class="max-w-[32rem] text-sm leading-6 text-muted-foreground">
                            Describe the board change you want. I’ll keep the board editable and maintain a clean history here.
                        </p>
                    </div>

                    <div class="flex items-center gap-1">
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            class="size-9 shrink-0"
                            title="Minimize"
                            @click="togglePanel"
                        >
                            <ChevronDown class="size-4" />
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            class="size-9 shrink-0"
                            title="Close"
                            @click="togglePanel"
                        >
                            <X class="size-4" />
                        </Button>
                    </div>
                </header>

                <div
                    ref="historyScrollRef"
                    class="ai-assistant-body"
                    :style="assistantBodyStyle"
                >
                    <div v-if="historyItems.length" class="space-y-3">
                        <article
                            v-for="item in historyItems"
                            :key="item.id"
                            class="rounded-2xl border border-border/70 bg-background/70 shadow-sm"
                            :style="historyCardStyle"
                        >
                            <div class="flex items-start justify-between gap-3" style="padding-top: 0.05rem;">
                                <div class="min-w-0 space-y-1.5" style="padding-right: 0.25rem;">
                                    <div class="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                                        Step {{ item.order }}
                                    </div>
                                    <p class="break-words text-sm font-medium leading-6 text-foreground">
                                        {{ item.prompt }}
                                    </p>
                                </div>
                                <Badge :variant="statusVariant(item.status)" class="gap-1.5">
                                    <Loader2
                                        v-if="item.status === 'pending'"
                                        class="size-3.5 animate-spin"
                                    />
                                    <CheckCircle2
                                        v-else-if="item.status === 'applied' || item.status === 'partial'"
                                        class="size-3.5"
                                    />
                                    <AlertCircle
                                        v-else-if="item.status === 'failed'"
                                        class="size-3.5"
                                    />
                                    <Bot
                                        v-else-if="item.status === 'clarification' || item.status === 'confirmation' || item.status === 'answer'"
                                        class="size-3.5"
                                    />
                                    <X
                                        v-else-if="item.status === 'cancelled'"
                                        class="size-3.5"
                                    />
                                    <RotateCcw
                                        v-else
                                        class="size-3.5"
                                    />
                                    {{ statusLabel(item.status) }}
                                </Badge>
                            </div>

                            <p class="mt-3 break-words text-sm leading-6 text-foreground" style="margin-top: 0.85rem;">
                                {{ item.summary }}
                            </p>

                            <div
                                v-if="item.details.length"
                                class="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground"
                                style="margin-top: 0.85rem;"
                            >
                                <span
                                    v-for="detail in item.details.slice(0, 4)"
                                    :key="detail"
                                    class="max-w-full rounded-full border border-border px-3 py-1.5"
                                >
                                    {{ detail }}
                                </span>
                            </div>

                            <div class="mt-4 grid gap-2 sm:grid-cols-2" style="margin-top: 1rem;">
                                <Button
                                    v-if="item.status === 'failed'"
                                    type="button"
                                    size="sm"
                                    variant="secondary"
                                    class="w-full justify-center"
                                    :disabled="loading"
                                    @click="sendPrompt(item.prompt)"
                                >
                                    <RotateCcw class="mr-2 size-4" />
                                    Retry
                                </Button>
                                <Button
                                    v-if="item.beforeSnapshot"
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    class="w-full justify-center"
                                    :disabled="restoringId === item.id + '-undo' || loading"
                                    @click="undoItem(item)"
                                >
                                    <RotateCcw class="mr-2 size-4" />
                                    {{ restoringId === item.id + '-undo' ? 'Undoing...' : 'Undo this step' }}
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    class="w-full justify-center"
                                    :disabled="!item.afterSnapshot || restoringId === item.id || loading"
                                    @click="restoreItem(item)"
                                >
                                    <RotateCcw class="mr-2 size-4" />
                                    {{ restoringId === item.id ? 'Restoring...' : 'Restore this version' }}
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    class="w-full justify-center"
                                    @click="
                                        expandedDetails =
                                            expandedDetails === item.id
                                                ? null
                                                : item.id
                                    "
                                >
                                    {{ expandedDetails === item.id ? 'Hide details' : 'Show details' }}
                                </Button>
                            </div>

                            <div
                                v-if="item.followUpSuggestions.length"
                                class="mt-3 flex flex-wrap gap-2"
                                style="margin-top: 0.85rem;"
                            >
                                <Button
                                    v-for="suggestion in item.followUpSuggestions"
                                    :key="suggestion"
                                    type="button"
                                    size="sm"
                                    variant="secondary"
                                    class="h-auto max-w-full whitespace-normal rounded-full px-3 py-1.5 text-xs leading-5"
                                    :disabled="loading"
                                    @click="sendPrompt(suggestion)"
                                >
                                    {{ suggestion }}
                                </Button>
                            </div>

                            <div
                                v-if="expandedDetails === item.id"
                                class="mt-3 space-y-3 rounded-2xl bg-muted/60 text-xs leading-6 text-muted-foreground"
                                style="margin-top: 0.85rem; padding: 1rem;"
                            >
                                <div v-if="item.details.length">
                                    <div class="font-medium text-foreground">
                                        What changed
                                    </div>
                                    <ul class="mt-1.5 space-y-1">
                                        <li
                                            v-for="detail in item.details"
                                            :key="detail"
                                        >
                                            {{ detail }}
                                        </li>
                                    </ul>
                                </div>
                                <div v-if="item.warnings.length">
                                    <div class="font-medium text-foreground">
                                        Notes
                                    </div>
                                    <ul class="mt-1.5 space-y-1">
                                        <li
                                            v-for="warning in item.warnings"
                                            :key="warning"
                                        >
                                            {{ warning }}
                                        </li>
                                    </ul>
                                </div>
                            </div>
                        </article>
                    </div>

                    <div
                        v-else
                        class="flex h-full min-h-[14rem] items-center justify-center rounded-2xl border border-dashed border-border/70 bg-background/50 px-6 py-8 text-center"
                    >
                        <div class="max-w-sm space-y-2">
                            <div class="flex justify-center">
                                <div class="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                                    <Bot class="size-5" />
                                </div>
                            </div>
                            <p class="text-sm font-medium text-foreground">
                                No AI changes yet
                            </p>
                            <p class="text-sm leading-6 text-muted-foreground">
                                Try one of the prompts below or describe the board change you want.
                            </p>
                        </div>
                    </div>
                </div>

                <footer class="ai-assistant-footer" :style="assistantFooterStyle">
                    <div class="flex items-center justify-between gap-3">
                        <div class="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                            Need a nudge?
                        </div>
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            class="h-8 rounded-full px-3 text-xs"
                            @click="isHelpOpen = !isHelpOpen"
                        >
                            {{ isHelpOpen ? 'Hide AI help' : 'What can AI do?' }}
                        </Button>
                    </div>

                    <div
                        v-if="isHelpOpen"
                        class="space-y-3 rounded-2xl border border-border/70 bg-background/70"
                        :style="helperPanelStyle"
                    >
                        <div
                            v-for="group in helpGroups"
                            :key="group.title"
                            class="space-y-2"
                        >
                            <div class="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                {{ group.title }}
                            </div>
                            <div class="flex flex-wrap gap-2">
                                <Button
                                    v-for="example in group.prompts"
                                    :key="example"
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    class="ai-assistant-chip"
                                    :disabled="loading"
                                    :style="chipButtonStyle"
                                    @click="insertPromptExample(example)"
                                >
                                    {{ example }}
                                </Button>
                            </div>
                        </div>
                    </div>

                    <div class="ai-assistant-suggestions">
                        <Button
                            v-for="helper in promptHelpers"
                            :key="helper"
                            type="button"
                            variant="secondary"
                            size="sm"
                            class="ai-assistant-chip"
                            :disabled="loading"
                            :style="chipButtonStyle"
                            @click="sendPrompt(helper)"
                        >
                            {{ helper }}
                        </Button>
                    </div>

                    <div class="ai-assistant-composer">
                        <textarea
                            data-testid="ai-prompt-input"
                            v-model="prompt"
                            class="brand-textarea ai-assistant-textarea"
                            placeholder="Describe the board change you want..."
                            :disabled="loading"
                            :style="textareaInlineStyle"
                            @input="promptError = ''"
                            @keydown.enter.exact.prevent="sendPrompt()"
                        />

                        <div v-if="promptError" class="ai-assistant-error">
                            <AlertCircle class="mt-0.5 size-4 shrink-0" />
                            <span>{{ promptError }}</span>
                        </div>

                        <div class="ai-assistant-composer-row">
                            <div class="ai-assistant-helper">
                                Press Enter to update the board. Shift + Enter adds a new line.
                            </div>
                            <Button
                                data-testid="ai-submit-button"
                                class="ai-assistant-send"
                                :disabled="!canSubmit"
                                :style="sendButtonStyle"
                                @click="sendPrompt()"
                            >
                                <Loader2
                                    v-if="loading"
                                    class="mr-2 size-4 animate-spin"
                                />
                                <Send
                                    v-else
                                    class="mr-2 size-4"
                                />
                                {{ loading ? 'Working...' : 'Update board' }}
                            </Button>
                        </div>
                    </div>
                </footer>
            </div>
        </transition>

        <div
            ref="triggerHostRef"
            class="pointer-events-auto fixed"
            :style="buttonWrapperStyle"
        >
            <Button
                type="button"
                class="h-12 cursor-grab touch-none rounded-full shadow-2xl select-none active:cursor-grabbing"
                :style="triggerButtonStyle"
                @pointerdown="startDrag"
            >
                <Bot class="mr-2 size-5" />
                {{ isOpen ? 'Hide AI Assistant' : 'AI Assistant' }}
                <ChevronDown v-if="isOpen" class="ml-2 size-4" />
            </Button>
        </div>
    </div>
</template>

<style scoped>
.ai-assistant-panel {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border: 1px solid color-mix(in srgb, var(--border) 70%, transparent);
    border-radius: 1.25rem;
    background: color-mix(in srgb, var(--card) 96%, transparent);
    box-shadow:
        0 24px 70px -28px rgba(15, 23, 42, 0.35),
        0 10px 30px -20px rgba(15, 23, 42, 0.25);
    backdrop-filter: blur(14px);
    box-sizing: border-box;
}

.ai-assistant-panel,
.ai-assistant-panel * {
    box-sizing: border-box;
}

.ai-assistant-header {
    flex: 0 0 auto;
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 58%, transparent);
}

.ai-assistant-body {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-gutter: stable;
}

.ai-assistant-footer {
    flex: 0 0 auto;
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
    border-top: 1px solid color-mix(in srgb, var(--border) 58%, transparent);
    background: color-mix(in srgb, var(--card) 98%, transparent);
    overflow-y: auto;
    max-height: 52%;
}

.ai-assistant-suggestions {
    display: flex;
    flex-wrap: wrap;
    align-content: flex-start;
    gap: 0.4rem;
    max-height: 6.25rem;
    overflow: auto;
    padding-right: 0.15rem;
}

.ai-assistant-chip {
    height: auto;
    max-width: 100%;
    white-space: normal;
    text-align: left;
}

.ai-assistant-composer {
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
    min-width: 0;
}

.ai-assistant-textarea {
    width: 100%;
    resize: none;
    border-radius: 0.9rem;
    font-size: 0.95rem;
    line-height: 1.5rem;
}

.ai-assistant-error {
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
    font-size: 0.875rem;
    color: hsl(var(--destructive));
}

.ai-assistant-composer-row {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    min-width: 0;
}

.ai-assistant-helper {
    font-size: 0.75rem;
    line-height: 1.35rem;
    color: color-mix(in srgb, var(--muted-foreground) 88%, transparent);
}

.ai-assistant-send {
    width: 100%;
    justify-content: center;
}

@media (min-width: 640px) {
    .ai-assistant-composer-row {
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
    }

    .ai-assistant-send {
        width: auto;
        flex-shrink: 0;
    }
}

@media (max-width: 767px) {
    .ai-assistant-panel {
        border-radius: 1rem;
    }

    .ai-assistant-header {
        gap: 0.65rem;
    }

    .ai-assistant-header p {
        display: none;
    }

    .ai-assistant-body {
        min-height: 9rem;
    }

    .ai-assistant-footer {
        max-height: 48%;
        gap: 0.65rem;
    }

    .ai-assistant-suggestions {
        max-height: 4.75rem;
    }

    .ai-assistant-helper {
        font-size: 0.7rem;
        line-height: 1.2rem;
    }
}

@media (max-width: 420px) {
    .ai-assistant-panel {
        border-radius: 0.9rem;
    }

    .ai-assistant-footer {
        max-height: 50%;
    }

    .ai-assistant-suggestions {
        max-height: 4.25rem;
    }

    .ai-assistant-textarea {
        font-size: 0.875rem;
        line-height: 1.35rem;
    }
}
</style>
