import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const repoRoot = path.resolve(import.meta.dirname, '../..');
const runtimePath = path.join(repoRoot, 'public/assets/editor/runtime.js');
const scriptPath = path.join(repoRoot, 'public/assets/editor/script.js');
const editorMarkupPath = path.join(repoRoot, 'resources/js/components/editor/editorMarkup.ts');
const stylePath = path.join(repoRoot, 'public/assets/editor/style.css');

const readAsset = (assetPath) => fs.readFileSync(assetPath, 'utf8');

const functionBody = (source, name) => {
    const start = source.indexOf(`function ${name}`);
    assert.notEqual(start, -1, `${name} should exist`);

    const signatureEnd = source.indexOf(')', start);
    const bodyStart = source.indexOf('{', signatureEnd);
    let depth = 0;

    for (let index = bodyStart; index < source.length; index += 1) {
        if (source[index] === '{') depth += 1;
        if (source[index] === '}') depth -= 1;

        if (depth === 0) {
            return source.slice(bodyStart + 1, index);
        }
    }

    assert.fail(`${name} body should be parseable`);
};

const assertContains = (source, needle, message) => {
    assert.equal(source.includes(needle), true, message || `Expected source to contain ${needle}`);
};

for (const assetPath of [runtimePath, scriptPath]) {
    const label = path.relative(repoRoot, assetPath).replaceAll('\\', '/');

    test(`${label} deep-clones remote template payload and pricing data`, () => {
        const source = readAsset(assetPath);
        const body = functionBody(source, 'createRemoteTemplateEntry');

        assertContains(body, 'pricingData: cloneSerializableValue(template.pricing_data || {})');
        assertContains(body, 'return cloneSerializableValue(template.template_payload)');
    });

    test(`${label} keeps glass finishes as first-class finish keys`, () => {
        const source = readAsset(assetPath);

        assertContains(source, "'clear'");
        assertContains(source, "'frosted-green-edge'");
        assertContains(source, 'function getDefaultBoardFinishKeyForBoardType');
        assertContains(source, "normalizedBoardType === 'glass-effect'");
        assertContains(source, "return 'clear'");
        assertContains(source, "normalized.includes('frost')");
    });

    if (assetPath === runtimePath) {
        test(`${label} fetches the template library with the current category filters`, () => {
            const source = readAsset(assetPath);
            const body = functionBody(source, 'buildTemplateLibraryRequestUrl');

            assertContains(body, 'category_slug');
            assertContains(body, 'board_type_key');
            assertContains(body, 'board_style_key');
            assertContains(body, 'board_size_key');
            assertContains(body, 'default_finish_key');
            assertContains(body, 'currentTemplateFilterState');
        });
    }

    test(`${label} applies text color to grouped selections and character styles`, () => {
        const source = readAsset(assetPath);

        assertContains(source, 'function applyTextColorToObject');
        assertContains(source, 'setSelectionStyles');
        assertContains(source, "'activeSelection'");
        assertContains(source, "'group'");
        assertContains(source, 'object.styles');
    });

    test(`${label} keeps zoom as a viewport transform and preserves design dimensions`, () => {
        const source = readAsset(assetPath);
        const zoomBody = functionBody(source, 'applyCanvasZoom');
        const displayBody = functionBody(source, 'syncCanvasDisplaySize');
        const debugBody = functionBody(source, 'updateUxDebugState');
        const orientationBody = functionBody(source, 'updateOrientationButton');
        const fitBody = functionBody(source, 'fitCanvasToViewport');

        assertContains(zoomBody, 'canvas.setViewportTransform(');
        assertContains(zoomBody, 'getZoomViewportTransform()');
        assertContains(zoomBody, 'canvas.setZoom(');
        if (assetPath === runtimePath) {
            assertContains(zoomBody, 'isNonHonourProductEditor()');
            assertContains(zoomBody, 'syncNonHonourCanvasPipeline');
        }
        assert.equal(zoomBody.includes('setWidth('), false);
        assert.equal(zoomBody.includes('setHeight('), false);
        assertContains(displayBody, 'const zoom = Math.max(0.01, Number(currentZoom || 1));');
        assertContains(displayBody, 'const displayWidth = Math.max(1, Math.round(baseWidth * zoom));');
        assertContains(displayBody, 'holder.dataset.displayWidth = String(displayWidth);');
        assertContains(displayBody, 'holder.dataset.displayHeight = String(displayHeight);');
        assertContains(debugBody, 'window.__creativeHonourEditorZoomDebug');
        assertContains(debugBody, 'designWidth');
        assertContains(debugBody, 'designHeight');
        assertContains(debugBody, 'designOrientation');
        assertContains(orientationBody, 'designOrientation');
        assert.equal(orientationBody.includes('canvas.width >= canvas.height'), false);

        assertContains(source, 'clamp(currentZoom + 0.1, 0.2, 2.0)');
        assertContains(source, 'clamp(currentZoom - 0.1, 0.2, 2.0)');
        if (assetPath === runtimePath) {
            assertContains(source, "addOptionalElementListener('zoomPresetSelect', 'change'");
            assertContains(fitBody, 'isNonHonourProductEditor()');
            assertContains(fitBody, 'getCanvasBaseSize()');
            assertContains(fitBody, 'fitToContent');
        }
    });

    test(`${label} preserves preview3d metadata and routes object-driven 3D previews`, () => {
        const source = readAsset(assetPath);
        const payloadBody = functionBody(source, 'buildThreePreviewPayload');

        assertContains(source, "'preview3d'");
        assertContains(source, 'window.__creativeHonourObject3DDebug');
        assertContains(source, 'function getObjectDrivenSceneMetrics');
        assertContains(
            source,
            assetPath === runtimePath
                ? 'function getNonHonour3DObjectTransform'
                : 'function mapFabricObjectToSceneCoordinates',
        );
        assertContains(source, 'function isObjectDrivenThreePreviewTemplate');
        assertContains(source, 'function buildObjectDrivenThreePreviewPayload');
        assertContains(source, "mode: 'board'");
        assertContains(source, "mode: 'object-driven'");
        assertContains(source, "cameraType: 'orthographic'");
        assertContains(source, "currentPublishedTemplate?.template_type");
        assertContains(payloadBody, 'isObjectDrivenThreePreviewTemplate()');
        assertContains(payloadBody, 'setObjectDrivenThreePreviewDebugState');
    });

    if (assetPath === runtimePath) {
        test(`${label} builds category-aware template library requests`, () => {
            const source = readAsset(assetPath);
            const body = functionBody(source, 'buildTemplateLibraryRequestUrl');

            assertContains(body, "category_slug");
            assertContains(body, "availableCategorySlugs");
            assertContains(body, "currentTemplateCategorySlug");
            assertContains(body, "currentTemplateFilterState");
            assertContains(body, "board_type_key");
        });

        test(`${label} carries category metadata into remote template entries and summary rows`, () => {
            const source = readAsset(assetPath);
            const remoteEntryBody = functionBody(source, 'createRemoteTemplateEntry');
            const summaryBody = functionBody(source, 'getQuoteSummaryRows');

            assertContains(remoteEntryBody, 'categorySlug');
            assertContains(remoteEntryBody, 'categoryData');
            assertContains(summaryBody, "currentTemplateCategorySlug === 'honour-boards'");
            assertContains(summaryBody, "Custom board");
            assertContains(summaryBody, "Custom ${presentation.template_label || 'template'}");
        });

        test(`${label} maps plaque templates to the plaque category id`, () => {
            const source = readAsset(assetPath);
            const body = functionBody(source, 'resolveTemplateCategoryIdentity');

            assertContains(body, "case 'plaque'");
            assertContains(body, 'return { id: 5, name: \'Plaques\' }');
        });

        test(`${label} drives non-honour panels from template metadata and named Fabric objects`, () => {
            const source = readAsset(assetPath);

            assertContains(source, 'function getProductPanelDefinition');
            assertContains(source, 'function renderProductDetailsPanel');
            assertContains(source, 'function updateProductTextObject');
            assertContains(source, 'function updateProductObjectFill');
            assertContains(source, "['Base Color / Material', 'plaque_base']");
            assertContains(source, "['Cup Color / Finish', 'trophy_cup']");
            assertContains(source, "['Accent Color', 'award_accent']");
        });

    if (assetPath === runtimePath) {
        test(`${label} exposes useful medal controls without ribbon-side controls`, () => {
            const source = readAsset(assetPath);

            assertContains(source, "['Medal Body Color', 'medal_body']");
            assertContains(source, "['Inner Ring Color', 'medal_inner_ring']");
            assertContains(source, "['Center Badge Color', 'medal_center_badge']");
            assert.equal(source.includes('Ribbon Left Color'), false);
            assert.equal(source.includes('Ribbon Right Color'), false);
        });

        test(`${label} preserves product schema metadata in remote entries and template saves`, () => {
            const source = readAsset(assetPath);
            const remoteEntryBody = functionBody(source, 'createRemoteTemplateEntry');
            const publishBody = functionBody(source, 'publishCurrentSlide');

            assertContains(remoteEntryBody, 'templateType');
            assertContains(remoteEntryBody, 'editableZones');
            assertContains(remoteEntryBody, 'templateSchema');
            assertContains(remoteEntryBody, 'productOptions');
            assertContains(publishBody, 'editable_zones');
            assertContains(publishBody, 'template_schema');
            assertContains(publishBody, 'product_options');
        });

        test(`${label} persists and applies structured product option controls`, () => {
            const source = readAsset(assetPath);
            const panelBody = functionBody(source, 'getProductPanelDefinition');
            const metadataBody = functionBody(source, 'setProductMetadataOption');
            const appearanceBody = functionBody(source, 'applyProductMetadataAppearance');
            const shapeBody = functionBody(source, 'replaceMedalBodyShape');
            const saveBody = functionBody(source, 'saveCanvasAsTemplate');

            assertContains(panelBody, 'shapeOptions');
            assertContains(panelBody, 'finishOptions');
            assertContains(panelBody, 'ribbonOptions');
            assertContains(metadataBody, 'category_data');
            assertContains(metadataBody, 'product_options');
            assertContains(appearanceBody, 'getProductMaterialColor');
            assertContains(appearanceBody, 'replaceMedalBodyShape');
            assertContains(shapeBody, 'replaceCanvasObjectPreservingStack');
            assertContains(saveBody, 'serialized.product_metadata');
            assertContains(saveBody, 'getActiveProductTemplateEntry');
        });

        test(`${label} anchors both rulers directly to the rendered canvas`, () => {
            const source = readAsset(assetPath);
            const body = functionBody(source, 'syncRulerViewport');

            assertContains(body, 'holder.getBoundingClientRect()');
            assertContains(body, 'topRuler.style.top');
            assertContains(body, 'leftRuler.style.left');
            assertContains(body, "editorRulers.style.transform = 'none'");
            assert.equal(body.includes('contextualToolbar'), false);
        });

        test(`${label} clamps moved objects to the rendered artboard, not template inner regions`, () => {
            const source = readAsset(assetPath);
            const body = functionBody(source, 'keepObjectWithinCanvasBounds');

            assertContains(body, 'getRenderedArtboardBounds');
            assertContains(body, 'getBoundingClientRect()');
            assertContains(body, 'scaleX');
            assertContains(body, 'scaleY');
            assertContains(body, 'maxLeft');
            assertContains(body, 'maxTop');
            assertContains(body, 'clamp(');
            if (assetPath === runtimePath) {
                assertContains(body, 'isNonHonourProductEditor()');
                assertContains(body, 'deltaX');
                assertContains(body, 'deltaY');
            }
            assert.equal(body.includes('safeArea'), false);
            assert.equal(body.includes('template'), false);
        });

        if (assetPath === runtimePath) {
            test(`${label} synchronizes the complete non-honour Fabric artboard pipeline`, () => {
                const source = readAsset(assetPath);
                const body = functionBody(source, 'syncNonHonourCanvasPipeline');

                assertContains(body, 'setDesignCanvasSize(logicalWidth, logicalHeight)');
                assertContains(body, 'canvas.setDimensions');
                assertContains(body, 'canvas.setViewportTransform([1, 0, 0, 1, 0, 0])');
                assertContains(body, 'syncCanvasDisplaySize()');
                assertContains(body, 'canvas.calcOffset');
                assertContains(source, 'window.__nonHonourCanvasDebug');
                assertContains(source, 'movementBounds');
                assertContains(source, 'lowerCanvasRect');
                assertContains(source, 'upperCanvasRect');
                assertContains(source, 'payloadWidth');
                assertContains(source, 'payloadHeight');
                assertContains(source, 'fabricLogicalWidth');
                assertContains(source, 'fabricLogicalHeight');
                assertContains(source, 'canvasContainerRect');
                assertContains(source, 'artboardRect');
                assertContains(source, 'rulerWidth');
                assertContains(source, 'rulerHeight');
                assertContains(source, 'elementAtRightCenter');
                assertContains(source, 'elementAtBottomRight');
            });

            test(`${label} hydrates non-honour slide dimensions before and after Fabric JSON load`, () => {
                const source = readAsset(assetPath);
                const body = functionBody(source, 'loadInitialSlide');

                assertContains(body, 'template_category_slug');
                assertContains(body, 'readCanvasPayloadDimensions');
                assertContains(body, 'syncNonHonourCanvasPipeline');
                assertContains(body, 'fitCanvasToViewport');
                assertContains(body, 'nonHonourSlideLoad');
            });

            test(`${label} serializes current non-honour Fabric dimensions instead of restoring payload dimensions`, () => {
                const source = readAsset(assetPath);
                const body = functionBody(source, 'saveCanvasAsTemplate');

                assertContains(body, 'if (!isNonHonourProductEditor() && originalWidth > 0 && originalHeight > 0)');
                assertContains(body, 'canvas.getWidth?.() || designWidth || 0');
                assertContains(body, 'canvas.getHeight?.() || designHeight || 0');
            });
        }

        test(`${label} disables the contextual toolbar entirely`, () => {
            const source = readAsset(assetPath);
            const body = functionBody(source, 'renderContextualToolbar');

            assertContains(body, 'if (!ENABLE_CONTEXTUAL_TOOLBAR)');
            assertContains(body, 'toolbarState.contextualToolbarVisible = false;');
            assert.equal(body.includes('contextualToolbarRow'), false);
            assert.equal(body.includes('contextualToolbarActions'), false);
            assert.equal(body.includes('contextualToolbarMenu'), false);
            assert.equal(body.includes('contextualToolbarBadge'), false);
        });

        test(`${label} maps object-driven 3D layers from Fabric coordinates and skips helpers by default`, () => {
            const source = readAsset(assetPath);
            const payloadBody = functionBody(source, 'buildObjectDrivenThreePreviewPayload');
            const debugBody = functionBody(source, 'setObjectDrivenThreePreviewDebugState');

            assertContains(source, 'fabricLeft');
            assertContains(source, 'fabricTop');
            assertContains(source, 'fabricWidth');
            assertContains(source, 'fabricHeight');
            assertContains(source, 'sceneX');
            assertContains(source, 'sceneY');
            assertContains(source, 'sceneZ');
            assertContains(source, 'sceneWidth');
            assertContains(source, 'sceneHeight');
            assertContains(source, 'cameraType: \'orthographic\'');
            assertContains(
                assetPath === runtimePath ? source : payloadBody,
                'getObjectDrivenSceneMetrics',
            );
            if (assetPath === runtimePath) {
                const snapshotBody = functionBody(source, 'buildNonHonour3DNormalizedSnapshot');
                const objectBody = functionBody(source, 'buildNonHonour3DObjectSnapshot');

                assertContains(source, 'NON_HONOUR_3D_SCENE_HEIGHT = 10');
                assertContains(source, 'NON_HONOUR_3D_LAYER_GAP = 0.01');
                assertContains(source, 'normalizedX');
                assertContains(source, 'normalizedY');
                assertContains(source, 'transformedCenterX');
                assertContains(source, 'transformedCenterY');
                assertContains(source, 'localSceneWidth');
                assertContains(source, 'localSceneHeight');
                assertContains(source, 'productBounds');
                assertContains(source, 'physicalObjectCount');
                assertContains(source, 'presentationObjectCount');
                assertContains(source, 'renderedMeshCount');
                assertContains(source, 'decalCount');
                assertContains(source, 'fullCanvasTextureUsed: false');
                assertContains(source, 'fullArtboardMeshUsed: false');
                assertContains(source, 'geometryMode');
                assertContains(source, 'surfaceTarget');
                assertContains(source, 'productNormalizedBounds');
                assertContains(source, 'sceneBounds');
                assertContains(source, 'buildNonHonour3DObjectTextureDataUrl');
                assertContains(source, 'nested-group-child');
                assertContains(source, 'logo-placeholder');
                assertContains(snapshotBody, 'canvas.getObjects()');
                assertContains(snapshotBody, 'normalizedObjects');
                assertContains(source, 'getObjectDrivenSceneMetrics');
                assertContains(objectBody, 'serializeNonHonour3DShape');
            } else {
                const objectBody = functionBody(source, 'buildObjectDrivenThreePreviewLayer');

                assertContains(objectBody, 'mapFabricObjectToSceneCoordinates');
                assertContains(objectBody, 'if (!preview3d.render)');
            }
            assertContains(debugBody, 'cameraType');
            assertContains(
                debugBody,
                assetPath === runtimePath ? 'fullArtboardMeshUsed' : 'render: object.preview3d?.render !== false',
            );
        });
    }

    test(`${label} normalizes non-string canvas text fields before Fabric loads plaque templates`, () => {
        const source = readAsset(assetPath);
        const body = functionBody(source, 'sanitizeCanvasJsonBeforeLoad');

        assertContains(
            body,
            "isTextObject && key === 'text'",
            'Expected text fields to be normalized before Fabric loads the canvas JSON.',
        );
    });
}

    test(`${label} saves existing product templates without reopening the details prompt`, () => {
        const source = readAsset(assetPath);
        const body = functionBody(source, 'publishCurrentSlide');

        assertContains(
            body,
            "currentPublishedTemplate &&",
            'Expected save flow to check the current template before prompting.',
        );
        if (assetPath === runtimePath) {
            assertContains(
                body,
                'getProductPanelDefinition({',
                'Expected structured product templates to bypass the document details prompt on update.',
            );
        } else {
            assertContains(body, "currentPublishedTemplate.template_type || '').trim()");
        }
        assertContains(
            body,
            "await promptForDocumentDetails(defaults)",
            'Expected the prompt to remain for new and honour-board saves.',
        );
    });

    test(`${label} preserves product template canvas dimensions when saving`, () => {
        const source = readAsset(assetPath);
        const body = functionBody(source, 'saveCanvasAsTemplate');

        assertContains(body, 'originalPayload?.width');
        assertContains(body, 'originalPayload?.height');
        assertContains(body, 'serialized.width = originalWidth');
        assertContains(body, 'serialized.height = originalHeight');
        if (assetPath === runtimePath) {
            assertContains(body, 'isNonHonourProductEditor()');
            assertContains(body, 'canvas.getWidth?.()');
            assertContains(body, 'canvas.getHeight?.()');
        }
    });
}

test('resources/js/components/editor/editorMarkup.ts includes one generic product details panel', () => {
    const source = readAsset(editorMarkupPath);

    assertContains(source, 'id="productDetailsPanel"');
    assertContains(source, 'id="productDetailsFields"');
    assert.equal(source.includes('medalRibbonLeftColorInput'), false);
});

test('resources/js/components/editor/editorMarkup.ts exposes required zoom presets', () => {
    const source = readAsset(editorMarkupPath);

    assertContains(source, 'id="zoomPresetSelect"');
    assertContains(source, '<option value="50">50%</option>');
    assertContains(source, '<option value="70">70%</option>');
    assertContains(source, '<option value="100" selected>100%</option>');
    assertContains(source, '<option value="125">125%</option>');
});

test('resources/js/components/editor/editorMarkup.ts omits the contextual toolbar row wrapper', () => {
    const source = readAsset(editorMarkupPath);

    assert.equal(source.includes('id="contextualToolbarRow"'), false);
    assert.equal(source.includes('contextualToolbarActions'), false);
    assert.equal(source.includes('contextualToolbarMoreButton'), false);
    assert.equal(source.includes('contextualToolbarMenu'), false);
});

test('resources/js/components/editor/ThreePreviewModal.vue supports object-driven 3D layers', () => {
    const source = readAsset(path.join(repoRoot, 'resources/js/components/editor/ThreePreviewModal.vue'));

    assertContains(source, "mode: 'object-driven'");
    assertContains(source, 'normalizeLayerShape');
    assertContains(source, 'buildObjectDrivenLayerGroup');
    assertContains(source, 'buildObjectDrivenGeometry');
    assertContains(source, "geometryMode === 'lathe'");
    assertContains(source, "geometryMode === 'tube'");
    assertContains(source, 'getLayerMaterialConfig');
    assertContains(source, 'OrthographicCamera');
    assertContains(source, 'setCameraMode(\'orthographic\'');
    assertContains(source, "state.cameraMode === 'orthographic'");
    assertContains(source, 'group.rotation.set(0, 0, 0)');
    assertContains(source, 'payload.mode === \'object-driven\'');
});

test('resources/js/components/templates/TemplateForm.vue omits prototype warning banners', () => {
    const source = readAsset(path.join(repoRoot, 'resources/js/components/templates/TemplateForm.vue'));

    assert.equal(source.includes('Prototype / Not production-ready'), false);
    assert.equal(source.includes('Prototype / Admin only'), false);
});

test('resources/js/components/templates/TemplateCard.vue omits prototype badges', () => {
    const source = readAsset(path.join(repoRoot, 'resources/js/components/templates/TemplateCard.vue'));

    assert.equal(source.includes('Prototype / Not production-ready'), false);
    assert.equal(source.includes('Prototype / Admin only'), false);
});

test('public/assets/editor/style.css omits contextual toolbar layout selectors', () => {
    const source = readAsset(stylePath);

    assert.equal(source.includes('.editor-context-toolbar-row'), false);
    assert.equal(source.includes('.contextual-toolbar-shell'), false);
    assert.equal(source.includes('.contextual-toolbar {'), false);
    assert.equal(source.includes('.contextual-toolbar-menu {'), false);
    assertContains(source, '.stage-area');
    assertContains(source, 'align-items: flex-start');
    assertContains(source, 'justify-content: flex-start');
});
