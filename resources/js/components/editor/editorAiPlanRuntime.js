const normalizeOperationMode = (value) =>
    String(value || '').trim().toLowerCase();

const getSnapshotObjectList = (snapshot, key) => {
    if (!snapshot || typeof snapshot !== 'object') {
        return [];
    }

    const value = snapshot[key];

    return Array.isArray(value)
        ? value.filter((entry) => Boolean(entry) && typeof entry === 'object')
        : [];
};

export const isEmptyCanvasSnapshot = (snapshot) => {
    if (!snapshot || typeof snapshot !== 'object') {
        return true;
    }

    const textObjects = getSnapshotObjectList(snapshot, 'text_objects');
    const shapeObjects = getSnapshotObjectList(snapshot, 'shape_objects');
    const semanticObjects = getSnapshotObjectList(snapshot, 'semantic_objects');

    return textObjects.length === 0 && shapeObjects.length === 0 && semanticObjects.length === 0;
};

export const isCreateBoardOperationMode = (operationMode) =>
    [
        'create_new',
        'create_new_template',
        'create_template',
        'create_new_board',
        'replace_board',
    ].includes(normalizeOperationMode(operationMode));

export const buildEditorAiRuntimeContext = (
    prompt,
    result,
    promptIntent,
    snapshot,
) => {
    const snapshotRecord = snapshot && typeof snapshot === 'object' ? snapshot : {};
    const currentState =
        snapshotRecord.current_state && typeof snapshotRecord.current_state === 'object'
            ? snapshotRecord.current_state
            : snapshotRecord.currentState && typeof snapshotRecord.currentState === 'object'
                ? snapshotRecord.currentState
                : snapshotRecord;
    const selectedTemplate =
        snapshotRecord.selected_template && typeof snapshotRecord.selected_template === 'object'
            ? snapshotRecord.selected_template
            : snapshotRecord.selectedTemplate && typeof snapshotRecord.selectedTemplate === 'object'
                ? snapshotRecord.selectedTemplate
                : null;

    return {
    prompt,
    operationMode: (() => {
        const serverOperationMode = normalizeOperationMode(result.operation_mode);

        if (serverOperationMode && serverOperationMode !== 'unknown') {
            return serverOperationMode;
        }

        const planMode = normalizeOperationMode(result.mode);

        if (planMode && planMode !== 'unknown') {
            return planMode;
        }

        const intentOperationMode = normalizeOperationMode(promptIntent.operationMode);

        if (intentOperationMode && intentOperationMode !== 'unknown') {
            return intentOperationMode;
        }

        return 'unknown';
    })(),
    preserveExistingText: promptIntent.preserveExistingText,
    isColumnDataRequest: promptIntent.isColumnDataRequest,
    explicitColumn: promptIntent.explicitColumn,
    additionEntries: promptIntent.additionEntries,
    requestedBoardProfile: promptIntent.requestedBoardProfile,
    isDividerRequest: promptIntent.isDividerRequest,
    dividerOrientation: promptIntent.dividerOrientation,
    dividerCount: promptIntent.dividerCount,
    dividerPlacement: promptIntent.dividerPlacement,
    selectedObject: snapshot && typeof snapshot === 'object'
        ? (snapshot.selected_object ?? null)
        : null,
    categoryId: currentState?.category_id ?? snapshotRecord.category_id ?? null,
    categorySlug: currentState?.category_slug ?? snapshotRecord.category_slug ?? null,
    categoryName: currentState?.category_name ?? snapshotRecord.category_name ?? null,
    categoryData: currentState?.category_data ?? snapshotRecord.category_data ?? null,
    selectedTemplate,
};
};

export const shouldRequireConfirmationBeforeApplying = (
    result,
    promptIntent,
    snapshot,
) => {
    if (result.requires_confirmation !== true) {
        return false;
    }

    if (
        isCreateBoardOperationMode(result.operation_mode || promptIntent.operationMode) &&
        isEmptyCanvasSnapshot(snapshot)
    ) {
        return false;
    }

    return true;
};
