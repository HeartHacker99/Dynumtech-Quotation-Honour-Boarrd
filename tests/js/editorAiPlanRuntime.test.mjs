import assert from 'node:assert/strict';
import test from 'node:test';
import {
    buildEditorAiRuntimeContext,
    shouldRequireConfirmationBeforeApplying,
} from '../../resources/js/components/editor/editorAiPlanRuntime.js';

const baseIntent = {
    operationMode: 'create_new',
    preserveExistingText: false,
    requestedBoardProfile: null,
    explicitColumn: null,
    additionEntries: [],
    mentionsHeader: false,
    isAdditionRequest: false,
    isColumnDataRequest: false,
};

test('requires confirmation for destructive action plans before applying', () => {
    const result = {
        response_type: 'action_plan',
        requires_confirmation: true,
        operation_mode: 'edit_existing',
    };

    assert.equal(
        shouldRequireConfirmationBeforeApplying(result, baseIntent, {
            text_objects: [{ target: 'title-main' }],
        }),
        true,
    );
});

test('does not require confirmation for an empty-canvas create flow', () => {
    const result = {
        response_type: 'action_plan',
        requires_confirmation: true,
        operation_mode: 'create_new',
    };

    assert.equal(
        shouldRequireConfirmationBeforeApplying(result, baseIntent, {
            text_objects: [],
            shape_objects: [],
            semantic_objects: [],
        }),
        false,
    );
});

test('builds the editor AI runtime context with the selected object snapshot', () => {
    const context = buildEditorAiRuntimeContext(
        'Create a board',
        {
            operation_mode: 'create_new',
        },
        {
            ...baseIntent,
            operationMode: 'create_new',
        },
        {
            selected_object: { aiTarget: 'title-main' },
        },
    );

    assert.equal(context.prompt, 'Create a board');
    assert.equal(context.operationMode, 'create_new');
    assert.deepEqual(context.selectedObject, { aiTarget: 'title-main' });
});

test('falls back to the response mode when operation_mode is missing', () => {
    const context = buildEditorAiRuntimeContext(
        'Please add Championship Board to title of board',
        {
            mode: 'text_edit',
        },
        {
            ...baseIntent,
            operationMode: 'unknown',
        },
        null,
    );

    assert.equal(context.operationMode, 'text_edit');
});
