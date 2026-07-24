window.mountCreativeHonourEditor = function mountCreativeHonourEditor() {
    if (typeof window.__creativeHonourEditorCleanup === 'function') {
        window.__creativeHonourEditorCleanup();
    }

    const holder = document.getElementById('canvasHolder');
    const workspaceViewport = document.querySelector('.center-panel');
    const stageShell = document.querySelector('.stage-shell');
    const zoomLabel = document.getElementById('zoomLabel');
    const picker = document.getElementById('floatingPicker');
    const pickerHex = document.getElementById('pickerHex');
    const pickerOpacity = document.getElementById('pickerOpacity');
    const pickerOpacityText = document.getElementById('pickerOpacityText');
    const nativeColorInput = document.getElementById('nativeColorInput');
    const exportButton = document.getElementById('btnExport');
    const exportEmailModal = document.getElementById('exportEmailModal');
    const exportEmailForm = document.getElementById('exportEmailForm');
    const exportCustomerInput = document.getElementById('exportCustomerInput');
    const exportEmailInput = document.getElementById('exportEmailInput');
    const exportOrgInput = document.getElementById('exportOrgInput');
    const exportEmailError = document.getElementById('exportEmailError');
    const exportEmailCancel = document.getElementById('exportEmailCancel');
    const exportEmailClose = document.getElementById('exportEmailClose');
    const deliveryAddressInput = document.getElementById(
        'deliveryAddressInput',
    );
    const watermarkOverlay = document.getElementById('editorWatermarkOverlay');
    const editorConfig = window.EDITOR_APP_CONFIG || {};
    const isTemplateMode = editorConfig.mode === 'template';
    const isPublicMode = editorConfig.mode === 'public';
    let exportMenu = null;
    let exportEmailPending = false;
    let pendingExportFormat = 'pdf';
    let activeExportPromise = null;
    let canvas = null;
    let guideManager = null;
    let currentZoom = 0.5;
    let designWidth = 1920;
    let designHeight = 1080;
    let designOrientation = 'landscape';
    let history = [];
    let historyIndex = -1;
    let isRestoring = false;
    let aiMutationToken = 0;
    let activeColorField = null;
    let activeTemplateId = null;
    let currentPublishedSlide = editorConfig.initialSlide
        ? { ...editorConfig.initialSlide }
        : null;
    let currentPublishedTemplate = editorConfig.initialTemplate
        ? { ...editorConfig.initialTemplate }
        : null;
    const initialTemplateRouteId = editorConfig.initialTemplateId || currentPublishedTemplate?.id || null;
    let isInitialTemplateBootstrapPending = isTemplateMode && Boolean(currentPublishedTemplate);
    let hasLoadedInitialTemplate = false;
    let remoteTemplateEntries = [];
    let remoteTemplateLibraryState = editorConfig.templateLibraryUrl ? 'loading' : 'idle';
    let remoteTemplateLibraryError = '';
    let remoteStockImages = [];
    const honourBoardPricingState = {
        templateId: '',
        boardTypeKey: '',
        boardStyleKey: '',
        selectedFinishKey: 'light-oak',
        finishKey: '',
        sizeKey: '',
        extras: {},
        deliveryOptionId: '',
        customerName: '',
        organizationName: '',
        email: '',
        deliveryAddress: '',
    };
    const animationRuntime = {
        token: 0,
        items: new Map(),
        rafIds: new Set(),
        playing: false,
    };
    const exportAssetDataUrlCache = new Map();
    const exportImageElementCache = new Map();
    const selectionControlTheme = {
        cornerColor: '#FFFFFF',
        borderColor: '#111111',
        cornerStrokeColor: '#111111',
    };
    const dragSelectionTheme = {
        fill: 'rgba(80, 194, 153, 0.24)',
        border: 'rgba(17, 17, 17, 0.9)',
        lineWidth: 2,
        dash: [10, 6],
    };

    const textSelectionTheme = {
        highlight: 'rgba(128, 128, 128, 0.35)',
    };

    function applyCanvasDragSelectionTheme() {
        if (!canvas) return;
        canvas.selection = true;
        canvas.selectionColor = dragSelectionTheme.fill;
        canvas.selectionBorderColor = dragSelectionTheme.border;
        canvas.selectionLineWidth = dragSelectionTheme.lineWidth;
        canvas.selectionDashArray = dragSelectionTheme.dash.slice();
    }

    function applyTextSelectionThemeToObject(obj) {
        if (
            !obj ||
            typeof obj.enterEditing !== 'function' ||
            !['i-text', 'textbox'].includes(String(obj.type || ''))
        ) {
            return;
        }

        obj.selectionColor = textSelectionTheme.highlight;
    }
    const guideTheme = { horizontal: '#2F86FF', vertical: '#2F86FF' };
    const controlTooltipState = {
        element: null,
        visible: false,
        activeKey: '',
        activeText: '',
    };
    const hoverLabelState = {
        activeKey: '',
        visible: false,
    };
    const cropModalState = {
        overlay: null,
        dialog: null,
        stage: null,
        previewCanvas: null,
        selectionEl: null,
        infoEl: null,
        applyButton: null,
        resetButton: null,
        closeButton: null,
        titleEl: null,
        helperEl: null,
        visible: false,
        imageTarget: null,
        sourceWidth: 0,
        sourceHeight: 0,
        displayWidth: 0,
        displayHeight: 0,
        originCropX: 0,
        originCropY: 0,
        selection: null,
        dragMode: '',
        activeHandle: '',
        startPointer: null,
        startSelection: null,
        pointerId: null,
        keyHandlerBound: false,
    };
    const pickerState = { h: 0, s: 100, v: 100, dragging: false };
    let activePickerAnchor = null;
    let advancedFillControlsRoot = null;
    let isBuildingAdvancedFillPanel = false;
    let currentBoardFinishTargetId = '';
    let lastContextSwitchReason = '';
    const sidebarLayoutStorageKey =
        'creative-honour-editor-sidebar-layout:v2';
    const toolbarState = {
        lastToolbarAction: '',
        contextualToolbarVisible: false,
        floatingToolbarVisible: false,
        floatingToolbarX: 0,
        floatingToolbarY: 0,
    };
    const ENABLE_CONTEXTUAL_TOOLBAR = false;
    let floatingToolbarUpdateRafId = null;
    let floatingToolbarPortalReady = false;
    let leftSidebarCollapsed = false;
    let rightSidebarCollapsed = false;
    let activeToolbarMenu = null;
    const HISTORY_LIMIT = 60;
    const SERIALIZE_PROPS = Array.from(
        new Set([
            ...(window.EDITOR_TEMPLATE_PROPS || []),
            'selectable',
            'name',
            'editable',
            'evented',
            'editorAnimation',
            'editorRole',
            'aiTarget',
            'aiRole',
            'aiLayer',
            'aiProtected',
            'semanticType',
            'year',
            'columnIndex',
            'rowIndex',
            'sectionName',
            'parentGroupId',
            'editableByAi',
            'boardManaged',
            'userCreated',
            'templateBaseLineCount',
            'extraKey',
            'extraType',
            'isDividingLine',
            'chargeableExtraKey',
            'editorFillMode',
            'editorSolidColor',
            'editorSolidOpacity',
            'editorGradientType',
            'editorGradientAngle',
            'editorGradientStops',
            'editorPatternPreset',
            'editorPatternScale',
            'editorFollowFinishAppearance',
            'boardFinishTarget',
            'boardFinishTargetId',
            'boardFinishRegisteredAt',
            'aiGenerated',
            'generatedByAi',
            'preview3d',
            'placeholder',
            'sample',
        ]),
    );
    const DEFAULT_ANIMATION = {
        preset: 'slide-up',
        duration: 900,
        delay: 0,
        stagger: 120,
        easing: 'easeOutCubic',
    };
    const cleanupTasks = [];
    const editorAssetBaseUrl = (editorConfig.assetBaseUrl || '').replace(
        /\/$/,
        '',
    );
    const ACTIVE_OPTIONAL_EXTRA_KEYS = new Set([
        'midOakFinish',
        'darkOakFinish',
        'pinstripeBorder',
        'border',
        'dividingLine',
        'printedLogo',
        'vinylLogo',
        'brassFixings',
        'extraEntries',
    ]);
    const AUTO_DERIVED_OPTIONAL_EXTRA_KEYS = new Set([
        'printedLogo',
        'vinylLogo',
        'dividingLine',
        'extraEntries',
    ]);
    const HIDDEN_OPTIONAL_EXTRA_KEYS = new Set([
        'bespokeArtwork',
        'extraArtworkHour',
    ]);
    const PATTERN_PRESET_FALLBACK = 'light-oak';
    const PATTERN_PRESET_ALIASES = {
        'light oak': 'light-oak',
        'mid oak': 'mid-oak',
        'dark oak': 'dark-oak',
        'wood-light': 'light-oak',
        wood_light: 'light-oak',
        'wood light': 'light-oak',
        'wood-oak': 'mid-oak',
        'wood oak': 'mid-oak',
        'wood-dark': 'dark-oak',
        'wood dark': 'dark-oak',
        'wood-red': 'dark-oak',
        'wood red': 'dark-oak',
        'wood_red': 'dark-oak',
        'red oak': 'dark-oak',
        'red-oak': 'dark-oak',
        'linen-light': 'light-oak',
        linen: 'light-oak',
        'diagonal-stripes': 'light-oak',
        stripes: 'light-oak',
    };
    const CANONICAL_PATTERN_PRESETS = [
        { key: 'light-oak', label: 'Light Oak', preview: '#D8B07F' },
        { key: 'mid-oak', label: 'Mid Oak', preview: '#C28B55' },
        { key: 'dark-oak', label: 'Dark Oak', preview: '#6C4529' },
        { key: 'glass-frost', label: 'Glass frost', preview: '#DDEAF2' },
    ];
    const CANONICAL_PATTERN_PRESET_MAP = new Map(
        CANONICAL_PATTERN_PRESETS.map((preset) => [preset.key, preset]),
    );
    const CANONICAL_WOOD_PATTERN_RECIPES = {
        'light-oak': {
            start: '#F7E3C1',
            mid: '#F0C792',
            end: '#D79F65',
            highlight: 'rgba(255,255,255,0.04)',
            line: 'rgba(112,60,20,{alpha})',
        },
        'mid-oak': {
            start: '#D3A06B',
            mid: '#C28B55',
            end: '#A96E39',
            highlight: 'rgba(255,255,255,0.04)',
            line: 'rgba(94,53,18,{alpha})',
        },
        'dark-oak': {
            start: '#50341E',
            mid: '#6C4529',
            end: '#815233',
            highlight: 'rgba(255,255,255,0.03)',
            line: 'rgba(24,10,2,{alpha})',
        },
    };
    const CANONICAL_PATTERN_TEXTURE_PREVIEW_SIZE = 256;

    function addWindowListener(type, handler, options) {
        window.addEventListener(type, handler, options);
        cleanupTasks.push(() =>
            window.removeEventListener(type, handler, options),
        );
    }

    function addDocumentListener(type, handler, options) {
        document.addEventListener(type, handler, options);
        cleanupTasks.push(() =>
            document.removeEventListener(type, handler, options),
        );
    }

    function getOptionalElement(id) {
        return document.getElementById(id);
    }

    function addOptionalListener(target, type, handler, options) {
        if (!target || typeof target.addEventListener !== 'function') {
            return false;
        }

        target.addEventListener(type, handler, options);
        return true;
    }

    function addOptionalElementListener(id, type, handler, options) {
        return addOptionalListener(
            getOptionalElement(id),
            type,
            handler,
            options,
        );
    }

    function setOptionalElementValue(target, value) {
        const element =
            typeof target === 'string' ? getOptionalElement(target) : target;
        if (!element) return false;
        element.value = value;
        return true;
    }

    const inputIds = {
        posX: document.getElementById('posX'),
        posY: document.getElementById('posY'),
        objW: document.getElementById('objW'),
        objH: document.getElementById('objH'),
        rotation: document.getElementById('rotation'),
        radius: document.getElementById('radius'),
    };

    const presetColors = [
        '#FFFFFF',
        '#F3F3F3',
        '#E4E4E4',
        '#D8D8D8',
        '#C5C5C5',
        '#9A9A9A',
        '#6F6F6F',
        '#4E4E4E',
        '#333333',
        '#111111',
        '#000000',
        '#F59E0B',
        '#424242',
        '#6B7280',
        '#F59E0B',
        '#26A269',
        '#F27D16',
        '#E96B72',
        '#F1B64C',
        '#E8C04C',
        '#32A852',
        '#53B567',
        '#4A90E2',
        '#3795D2',
        '#8E58D6',
    ];

    const fabricSources = [
        'https://cdnjs.cloudflare.com/ajax/libs/fabric.js/5.3.1/fabric.min.js',
        'https://cdn.jsdelivr.net/npm/fabric@5.3.1/dist/fabric.min.js',
        'https://unpkg.com/fabric@5.3.1/dist/fabric.min.js',
    ];

    const jsPdfSources = [
        'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
        'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',
        'https://unpkg.com/jspdf@2.5.1/dist/jspdf.umd.min.js',
    ];

    const EXPORT_EMAIL_STORAGE_KEY = 'creative-honour-export-email';
    const stockImages = Array.from({ length: 10 }, (_, index) => {
        const number = index + 1;
        return {
            id: `stock-${number}`,
            label: `Stock image ${number}`,
            candidates: [
                `${editorAssetBaseUrl}/images/image-${number}.png`,
                `${editorAssetBaseUrl}/Images/image-${number}.png`,
            ],
        };
    });

    const LEGACY_OPTIONAL_ELEMENT_SPECS = {
        floatingPicker: { tag: 'div' },
        pickerSwatches: { tag: 'div' },
        pickerTarget: { tag: 'div' },
        pickerHex: { tag: 'input', type: 'text', value: '#000000' },
        pickerOpacity: { tag: 'input', type: 'range', value: '100' },
        pickerOpacityText: { tag: 'input', type: 'number', value: '100' },
        nativeColorInput: { tag: 'input', type: 'color', value: '#000000' },
        pickerClose: { tag: 'button', type: 'button' },
        pickerGradient: { tag: 'button', type: 'button' },
        pickerHue: { tag: 'input', type: 'range', value: '0' },
        applyDarkControls: { tag: 'button', type: 'button' },
        applyLightControls: { tag: 'button', type: 'button' },
        overflow: { tag: 'input', type: 'checkbox' },
        contentFit: { tag: 'button', type: 'button' },
        frameRatio: { tag: 'select' },
        frameW: { tag: 'input', type: 'number' },
        frameH: { tag: 'input', type: 'number' },
        posX: { tag: 'input', type: 'number' },
        posY: { tag: 'input', type: 'number' },
        objW: { tag: 'input', type: 'number' },
        objH: { tag: 'input', type: 'number' },
        rotation: { tag: 'input', type: 'number' },
        radius: { tag: 'input', type: 'number' },
        fontFamily: { tag: 'select' },
        fontSize: { tag: 'input', type: 'number' },
        fontWeight: { tag: 'select' },
        canvasBg: { tag: 'input', type: 'color', value: '#FFFFFF' },
        canvasBgOpacity: { tag: 'input', type: 'range', value: '100' },
        textColor: { tag: 'input', type: 'color', value: '#000000' },
        textOpacity: { tag: 'input', type: 'range', value: '100' },
        fillColor: { tag: 'input', type: 'color', value: '#A80000' },
        fillOpacity: { tag: 'input', type: 'range', value: '100' },
        strokeColor: { tag: 'input', type: 'color', value: '#FFFFFF' },
        strokeOpacity: { tag: 'input', type: 'range', value: '100' },
        animPreset: { tag: 'select' },
        animEasing: { tag: 'select' },
        animDuration: { tag: 'input', type: 'number', value: '900' },
        animDelay: { tag: 'input', type: 'number', value: '0' },
        animStagger: { tag: 'input', type: 'number', value: '120' },
        brightness: { tag: 'input', type: 'range', value: '100' },
        contrast: { tag: 'input', type: 'range', value: '100' },
        saturation: { tag: 'input', type: 'range', value: '100' },
        blur: { tag: 'input', type: 'range', value: '0' },
        previewImg: { tag: 'img' },
        charSpacing: { tag: 'input', type: 'number' },
        strokeWidth: { tag: 'input', type: 'number' },
        strokeDash: { tag: 'select' },
        shapeRadius: { tag: 'input', type: 'number' },
        imageUpload: { tag: 'input', type: 'file' },
        resetImage: { tag: 'button', type: 'button' },
        deleteImage: { tag: 'button', type: 'button' },
        duplicateImage: { tag: 'button', type: 'button' },
        btnText: { tag: 'button', type: 'button' },
        btnImage: { tag: 'button', type: 'button' },
        btnShapes: { tag: 'button', type: 'button' },
        btnUndo: { tag: 'button', type: 'button' },
        btnRedo: { tag: 'button', type: 'button' },
        btnZoomIn: { tag: 'button', type: 'button' },
        btnZoomOut: { tag: 'button', type: 'button' },
        btnReset: { tag: 'button', type: 'button' },
        btnPreview: { tag: 'button', type: 'button' },
        btnPreviewSceneAnim: { tag: 'button', type: 'button' },
        btnPreviewSelectedAnim: { tag: 'button', type: 'button' },
        btnApplyAnim: { tag: 'button', type: 'button' },
        btnClearAnim: { tag: 'button', type: 'button' },
        btnStopAnim: { tag: 'button', type: 'button' },
        uploadImageBtn: { tag: 'button', type: 'button' },
        toggleStockBtn: { tag: 'button', type: 'button' },
        addTextBtn: { tag: 'button', type: 'button' },
        addRect: { tag: 'button', type: 'button' },
        addCircle: { tag: 'button', type: 'button' },
        addTriangle: { tag: 'button', type: 'button' },
        addLine: { tag: 'button', type: 'button' },
        addTrapezoid: { tag: 'button', type: 'button' },
        addHillPanel: { tag: 'button', type: 'button' },
        addGablePanel: { tag: 'button', type: 'button' },
        toggleBold: { tag: 'button', type: 'button' },
        toggleItalic: { tag: 'button', type: 'button' },
        toggleUnderline: { tag: 'button', type: 'button' },
        txtAlignLeft: { tag: 'button', type: 'button' },
        txtAlignCenter: { tag: 'button', type: 'button' },
        txtAlignRight: { tag: 'button', type: 'button' },
        alignLeft: { tag: 'button', type: 'button' },
        alignCenter: { tag: 'button', type: 'button' },
        alignRight: { tag: 'button', type: 'button' },
        alignTop: { tag: 'button', type: 'button' },
        centerHorizontal: { tag: 'button', type: 'button' },
        centerVertical: { tag: 'button', type: 'button' },
        moveRight: { tag: 'button', type: 'button' },
        moveDown: { tag: 'button', type: 'button' },
        moveReset: { tag: 'button', type: 'button' },
        bringFront: { tag: 'button', type: 'button' },
        sendBack: { tag: 'button', type: 'button' },
    };

    function ensureLegacyOptionalElement(id, spec = {}) {
        let element = document.getElementById(id);
        if (element) return element;

        let host = document.getElementById('editorCompatibilityFallbacks');
        if (!host) {
            host = document.createElement('div');
            host.id = 'editorCompatibilityFallbacks';
            host.setAttribute('aria-hidden', 'true');
            host.style.display = 'none';
            document.body.appendChild(host);
        }

        const tagName = spec.tag || 'div';
        element = document.createElement(tagName);
        element.id = id;
        if (spec.type && 'type' in element) {
            element.type = spec.type;
        }
        if (tagName === 'input' && spec.type === 'checkbox') {
            element.checked = false;
        } else if (tagName === 'input' && spec.type !== 'file') {
            element.value = spec.value || '0';
        } else if (tagName === 'textarea' || tagName === 'select') {
            element.value = spec.value || '';
        }
        host.appendChild(element);
        return element;
    }

    function ensureLegacyOptionalDom() {
        Object.entries(LEGACY_OPTIONAL_ELEMENT_SPECS).forEach(([id, spec]) => {
            ensureLegacyOptionalElement(id, spec);
        });
    }

    ensureLegacyOptionalDom();

    if (currentPublishedSlide?.quote_payload) {
        honourBoardPricingState.boardTypeKey = String(
            currentPublishedSlide.quote_payload.board_type_key || '',
        );
        honourBoardPricingState.boardStyleKey = String(
            currentPublishedSlide.quote_payload.board_style_key || '',
        );
        honourBoardPricingState.finishKey = String(
            currentPublishedSlide.quote_payload.finish_key || '',
        );
        honourBoardPricingState.sizeKey = String(
            currentPublishedSlide.quote_payload.size_key || '',
        );
        honourBoardPricingState.extras =
            currentPublishedSlide.quote_payload.extras || {};
        honourBoardPricingState.deliveryOptionId = currentPublishedSlide
            .quote_payload.delivery_option_id
            ? String(currentPublishedSlide.quote_payload.delivery_option_id)
            : '';
        honourBoardPricingState.customerName = String(
            currentPublishedSlide.quote_payload.customer_name || '',
        );
        honourBoardPricingState.organizationName = String(
            currentPublishedSlide.quote_payload.organization_name || '',
        );
        honourBoardPricingState.email = String(
            currentPublishedSlide.quote_payload.email || '',
        );
        honourBoardPricingState.deliveryAddress = String(
            currentPublishedSlide.quote_payload.delivery_address || '',
        );
    }

    honourBoardPricingState.extras = getSanitizedExtrasState(
        honourBoardPricingState.extras,
    );

    if (
        !honourBoardPricingState.boardTypeKey &&
        currentPublishedTemplate &&
        String(currentPublishedTemplate.category_slug || '').trim() ===
            'honour-boards'
    ) {
        honourBoardPricingState.boardTypeKey = String(
            currentPublishedTemplate.board_type_key || '',
        );
        honourBoardPricingState.boardStyleKey = String(
            currentPublishedTemplate.board_style_key || '',
        );
        honourBoardPricingState.sizeKey = String(
            currentPublishedTemplate.board_size_key || '',
        );
        honourBoardPricingState.finishKey = String(
            currentPublishedTemplate.default_finish_key || '',
        );
        honourBoardPricingState.templateId = currentPublishedTemplate.id
            ? `db-template-${currentPublishedTemplate.id}`
            : '';
    }

    function syncPublishButtonLabel() {
        const publishButton = document.getElementById('btnPublish');
        if (!publishButton) return;
        if (isTemplateMode) {
            publishButton.textContent = currentPublishedTemplate
                ? 'Update'
                : editorConfig.publishButtonLabel || 'Save';
            return;
        }

        publishButton.textContent = currentPublishedSlide
            ? 'Update'
            : editorConfig.publishButtonLabel || 'Publish';
    }

    function getAvailableTemplates() {
        return remoteTemplateEntries;
    }

    function getAvailableStockImages() {
        return remoteStockImages.length ? remoteStockImages : stockImages;
    }

    async function requestJson(url, options = {}) {
        const headers = {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            ...(options.body ? { 'Content-Type': 'application/json' } : {}),
            ...(editorConfig.csrfToken
                ? { 'X-CSRF-TOKEN': editorConfig.csrfToken }
                : {}),
            ...(options.headers || {}),
        };

        const response = await fetch(url, {
            credentials: 'same-origin',
            ...options,
            headers,
            body: options.body ? JSON.stringify(options.body) : undefined,
        });

        if (!response.ok) {
            let message = `Request failed with status ${response.status}.`;

            try {
                const payload = await response.json();
                message =
                    payload.message ||
                    Object.values(payload.errors || {})
                        .flat()
                        .join(' ') ||
                    message;
            } catch (error) {
                // Ignore JSON parsing errors and use the default message.
            }

            throw new Error(message);
        }

        return response.json();
    }

    function createRemoteTemplateEntry(template) {
        const prototypeTemplate = getPrototypeTemplateByBoard(
            template.board_type_key,
            template.board_style_key,
        );

        return {
            id: `db-template-${template.id}`,
            name: template.name,
            category: template.is_global ? 'shared' : 'private',
            thumbnail:
                template.thumbnail_url ||
                prototypeTemplate?.thumbnail ||
                editorConfig.fallbackTemplateThumbnail,
            persistedTemplateId: template.id,
            description: template.description || '',
            boardTypeKey: template.board_type_key || '',
            boardStyleKey: template.board_style_key || '',
            boardSizeKey:
                template.variant_size_key || template.board_size_key || '',
            widthMm: Number(template.width_mm || 0) || null,
            heightMm: Number(template.height_mm || 0) || null,
            variantSizeKey:
                template.variant_size_key || template.board_size_key || '',
            variantSizeLabel:
                template.variant_size_label ||
                formatBoardSizeLabel(
                    template.variant_size_key || template.board_size_key || '',
                ),
            defaultFinishKey: template.default_finish_key || '',
            price:
                typeof template.price === 'number'
                    ? template.price
                    : Number.isFinite(Number(template.price))
                        ? Number(template.price)
                        : null,
            priceOnApplication: Boolean(template.price_on_application),
            pricingData: cloneSerializableValue(template.pricing_data || {}),
            hasPersistedPayload: Boolean(template.template_payload),
            prototypeTemplateId: prototypeTemplate?.id || null,
            getCanvasJSON: async (_fabric, options = {}) => {
                if (template.template_payload) {
                    return cloneSerializableValue(template.template_payload);
                }

                // Seeded starter boards can be metadata-only and generated at runtime.
                if (prototypeTemplate?.getCanvasJSON) {
                    return prototypeTemplate.getCanvasJSON(window.fabric, {
                        sizeKey:
                            options.sizeKey ||
                            template.board_size_key ||
                            honourBoardPricingState.sizeKey,
                        finishKey:
                            options.finishKey ||
                            honourBoardPricingState.finishKey,
                    });
                }

                return cloneSerializableValue(template.template_payload);
            },
        };
    }

    function getMatchingTemplateVariants(options = {}) {
        const normalizedTypeKey = String(
            options.boardTypeKey ?? honourBoardPricingState.boardTypeKey ?? '',
        ).trim();
        const normalizedStyleKey = String(
            options.boardStyleKey ?? honourBoardPricingState.boardStyleKey ?? '',
        ).trim();
        const requestedFinishKey = String(
            options.finishKey ?? honourBoardPricingState.finishKey ?? '',
        ).trim();
        const normalizedFinishKey = requestedFinishKey
            ? normalizeBoardFinishKey(requestedFinishKey)
            : '';

        let candidates = getAvailableTemplates().filter(
            (template) =>
                template.boardTypeKey === normalizedTypeKey &&
                template.boardStyleKey === normalizedStyleKey,
        );

        if (normalizedFinishKey) {
            candidates = candidates.filter(
                (template) =>
                    normalizeBoardFinishKey(template.defaultFinishKey || '') ===
                    normalizedFinishKey,
            );
        }

        return candidates.sort((left, right) => {
            const leftWidth = Number(left.widthMm || 0);
            const rightWidth = Number(right.widthMm || 0);
            if (leftWidth !== rightWidth) {
                return leftWidth - rightWidth;
            }

            const leftHeight = Number(left.heightMm || 0);
            const rightHeight = Number(right.heightMm || 0);
            if (leftHeight !== rightHeight) {
                return leftHeight - rightHeight;
            }

            return String(
                left.variantSizeKey || left.boardSizeKey || '',
            ).localeCompare(
                String(right.variantSizeKey || right.boardSizeKey || ''),
            );
        });
    }

    function buildTemplateVariantSizeEntries(options = {}) {
        const variants = getMatchingTemplateVariants(options);
        const entries = {};

        variants.forEach((template) => {
            const sizeKey = normalizeBoardSizeKey(
                template.variantSizeKey || template.boardSizeKey || '',
            );
            if (!sizeKey || entries[sizeKey]) {
                return;
            }

            entries[sizeKey] = {
                label:
                    template.variantSizeLabel ||
                    formatBoardSizeLabel(sizeKey),
                price: template.priceOnApplication
                    ? 'POA'
                    : Number.isFinite(Number(template.price))
                        ? Number(template.price)
                        : 'POA',
                templateId: template.id,
                widthMm: Number(template.widthMm || 0) || null,
                heightMm: Number(template.heightMm || 0) || null,
                priceOnApplication: Boolean(template.priceOnApplication),
            };
        });

        return entries;
    }

    async function syncRemoteTemplates() {
        if (!editorConfig.templateLibraryUrl) return;

        remoteTemplateLibraryState = 'loading';
        remoteTemplateLibraryError = '';
        renderTemplateSidebar();

        try {
            const requestUrl = buildTemplateLibraryRequestUrl();
            logTemplateSizeHydration('sidebar-fetch', {
                boardTypeKey: honourBoardPricingState.boardTypeKey || '',
                boardStyleKey: honourBoardPricingState.boardStyleKey || '',
                boardSizeKey: honourBoardPricingState.sizeKey || '',
                requestUrl,
            });
            const response = await requestJson(requestUrl);
            remoteTemplateEntries = Array.isArray(response.data)
                ? response.data.map(createRemoteTemplateEntry)
                : [];
            logTemplateSizeHydration('sidebar-response', {
                boardTypeKey: honourBoardPricingState.boardTypeKey || '',
                boardStyleKey: honourBoardPricingState.boardStyleKey || '',
                boardSizeKey: honourBoardPricingState.sizeKey || '',
                templateCount: remoteTemplateEntries.length,
            });
            renderTemplateSidebar();
            setupHonourBoardPricingPanel({ preserveCurrentSizeKey: true });
        } catch (error) {
            remoteTemplateLibraryState = 'error';
            remoteTemplateLibraryError =
                error instanceof Error ? error.message : 'Template library could not be refreshed.';
            renderTemplateSidebar();
            console.error('Unable to load remote templates:', error);
            showStatus('Template library could not be refreshed.', 'error');
        }
    }

    function buildTemplateLibraryRequestUrl() {
        const url = new URL(editorConfig.templateLibraryUrl, window.location.origin);

        if (honourBoardPricingState.boardTypeKey) {
            url.searchParams.set('board_type_key', honourBoardPricingState.boardTypeKey);
        }

        return `${url.pathname}${url.search}`;
    }

    async function syncRemoteImages() {
        if (!editorConfig.imageLibraryUrl) return;

        try {
            const response = await requestJson(editorConfig.imageLibraryUrl);
            remoteStockImages = Array.isArray(response.data)
                ? response.data.map((image) => ({
                    id: `shared-image-${image.id}`,
                    label: image.title,
                    candidates: [image.file_url],
                }))
                : [];
            renderStockImageLibrary();
        } catch (error) {
            console.error('Unable to load shared image assets:', error);
            showStatus('Shared image library could not be refreshed.', 'error');
        }
    }

    function formatCurrencyValue(value) {
        return `£${Number(value || 0).toFixed(2)}`;
    }

    function humanizeKey(value) {
        return String(value || '')
            .replace(/[-_]+/g, ' ')
            .replace(/\b\w/g, (character) => character.toUpperCase());
    }

    function getDeliveryOptions() {
        return Array.isArray(editorConfig.deliveryOptions)
            ? editorConfig.deliveryOptions
            : [];
    }

    function getExportSettings() {
        return editorConfig.exportSettings || {};
    }

    function getDynamicOptionalExtraPricing() {
        const extras = getExportSettings().optional_extras;

        return extras && typeof extras === 'object' ? extras : {};
    }

    function getActiveOptionalExtraKeys() {
        const configuredKeys = Object.keys(
            getDynamicOptionalExtraPricing() || {},
        );

        if (!configuredKeys.length) {
            return new Set(ACTIVE_OPTIONAL_EXTRA_KEYS);
        }

        return new Set(
            configuredKeys.filter(
                (key) => !HIDDEN_OPTIONAL_EXTRA_KEYS.has(key),
            ),
        );
    }

    function isActiveOptionalExtraKey(key) {
        const normalizedKey = String(key || '');
        return (
            normalizedKey !== '' &&
            getActiveOptionalExtraKeys().has(normalizedKey)
        );
    }

    const BOARD_FINISH_CANONICAL_KEYS = [
        'clear',
        'frosted-green-edge',
        'light-oak',
        'mid-oak',
        'dark-oak',
    ];

    const BOARD_FINISH_EXTRA_KEYS = {
        'mid-oak': 'midOakFinish',
        'dark-oak': 'darkOakFinish',
    };

    const BOARD_FINISH_CANONICAL_BY_EXTRA_KEY = Object.fromEntries(
        Object.entries(BOARD_FINISH_EXTRA_KEYS).map(([canonicalKey, extraKey]) => [
            extraKey,
            canonicalKey,
        ]),
    );

    const BOARD_FINISH_ALIAS_MAP = {
        clear: 'clear',
        glass: 'clear',
        'clear glass': 'clear',
        'glass clear': 'clear',
        'frosted green edge': 'frosted-green-edge',
        'frosted-green-edge': 'frosted-green-edge',
        frosted: 'frosted-green-edge',
        'green edge': 'frosted-green-edge',
        'light oak': 'light-oak',
        'wood-light': 'light-oak',
        wood_light: 'light-oak',
        'wood light': 'light-oak',
        'mid oak': 'mid-oak',
        'wood-oak': 'mid-oak',
        'wood oak': 'mid-oak',
        'dark oak': 'dark-oak',
        'jacobean': 'dark-oak',
        'jacobean dark oak': 'dark-oak',
        'jacobean-dark-oak': 'dark-oak',
        'wood-dark': 'dark-oak',
        'wood dark': 'dark-oak',
        'wood-red': 'dark-oak',
        'wood red': 'dark-oak',
        wood_red: 'dark-oak',
        'red oak': 'dark-oak',
        'red-oak': 'dark-oak',
    };

    const BOARD_FINISH_LABELS = {
        clear: 'Clear',
        'frosted-green-edge': 'Frosted / Green Edge',
        'light-oak': 'Light Oak',
        'mid-oak': 'Mid Oak finish',
        'dark-oak': 'Dark Oak finish',
    };

    function getDefaultBoardFinishKeyForBoardType(boardTypeKey = honourBoardPricingState.boardTypeKey) {
        const normalizedBoardType = String(boardTypeKey || '').trim().toLowerCase();

        if (normalizedBoardType === 'glass-effect') {
            return 'clear';
        }

        return 'light-oak';
    }

    function normalizeBoardFinishKey(value, boardTypeKey = honourBoardPricingState.boardTypeKey) {
        const normalized = String(value || '')
            .trim()
            .toLowerCase();

        if (!normalized) {
            return getDefaultBoardFinishKeyForBoardType(boardTypeKey);
        }

        if (BOARD_FINISH_CANONICAL_KEYS.includes(normalized)) {
            return normalized;
        }

        const compact = normalized
            .replace(/[_\s]+/g, '-')
            .replace(/-+/g, '-');

        if (BOARD_FINISH_CANONICAL_KEYS.includes(compact)) {
            return compact;
        }

        return (
            BOARD_FINISH_ALIAS_MAP[normalized] ||
            BOARD_FINISH_ALIAS_MAP[compact] ||
            (normalized.includes('clear') || normalized.includes('glass')
                ? 'clear'
                : null) ||
            (normalized.includes('frost')
                ? 'frosted-green-edge'
                : null) ||
            (normalized.includes('dark') || normalized.includes('jacobean')
                    ? 'dark-oak'
                    : normalized.includes('mid') || normalized.includes('oak')
                        ? 'mid-oak'
                        : getDefaultBoardFinishKeyForBoardType(boardTypeKey))
        );
    }

    function getBoardFinishExtraKey(finishKey) {
        return BOARD_FINISH_EXTRA_KEYS[normalizeBoardFinishKey(finishKey)] || null;
    }

    function getBoardFinishCanonicalFromExtraKey(extraKey) {
        return (
            BOARD_FINISH_CANONICAL_BY_EXTRA_KEY[String(extraKey || '')] || null
        );
    }

    function getBoardFinishDisplayLabel(finishKey, includeDefaultNote = false) {
        const canonicalKey = normalizeBoardFinishKey(finishKey);
        const label =
            BOARD_FINISH_LABELS[canonicalKey] ||
            humanizeKey(canonicalKey || finishKey || '');

        if (canonicalKey === 'light-oak' && includeDefaultNote) {
            return `${label} - included/default`;
        }

        return label;
    }

    function detectCanonicalBoardFinishKey(value) {
        const raw = String(value || '').trim();
        if (!raw) return null;

        const normalized = raw.toLowerCase();
        const compact = normalized
            .replace(/[_\s]+/g, '-')
            .replace(/-+/g, '-');

        if (BOARD_FINISH_CANONICAL_KEYS.includes(normalized)) {
            return normalized;
        }

        if (BOARD_FINISH_CANONICAL_KEYS.includes(compact)) {
            return compact;
        }

        if (BOARD_FINISH_ALIAS_MAP[normalized]) {
            return BOARD_FINISH_ALIAS_MAP[normalized];
        }

        if (BOARD_FINISH_ALIAS_MAP[compact]) {
            return BOARD_FINISH_ALIAS_MAP[compact];
        }

        if (normalized.includes('clear') || normalized.includes('glass')) return 'clear';
        if (normalized.includes('frost')) return 'frosted-green-edge';
        if (/\b(light|natural)\b/.test(normalized)) return 'light-oak';
        if (/\b(mid|medium)\b/.test(normalized)) return 'mid-oak';
        if (/\b(dark|jacobean)\b/.test(normalized)) return 'dark-oak';

        return null;
    }

    function detectBoardFinishFromTemplateMeta(templateMeta = {}) {
        const candidates = [
            templateMeta.selectedFinishKey,
            templateMeta.selected_finish_key,
            templateMeta.finishKey,
            templateMeta.finish_key,
            templateMeta.board_finish_key,
            templateMeta.boardFinishKey,
            templateMeta.default_finish,
            templateMeta.defaultFinish,
            templateMeta.default_finish_key,
            templateMeta.defaultFinishKey,
            templateMeta.patternPreset,
            templateMeta.pattern_preset,
        ];

        for (const candidate of candidates) {
            const detected = detectCanonicalBoardFinishKey(candidate);
            if (detected) return detected;
        }

        return null;
    }

    function detectBoardFinishFromFabricObject(object) {
        if (!object) return null;

        const fillConfig = isFillableObject(object)
            ? getObjectFillConfig(object)
            : null;
        const candidates = [
            object.selectedFinishKey,
            object.finishKey,
            object.finish_key,
            object.boardFinishKey,
            object.board_finish_key,
            object.defaultFinishKey,
            object.default_finish_key,
            object.patternPreset,
            object.pattern_preset,
            object.editorPatternPreset,
            fillConfig?.patternPreset,
        ];

        for (const candidate of candidates) {
            const detected = detectCanonicalBoardFinishKey(candidate);
            if (detected) return detected;
        }

        if (
            fillConfig?.mode === 'pattern' ||
            object.editorFillMode === 'pattern'
        ) {
            const fillColor = hexFromColor(object.fill || object.editorSolidColor || '');
            if (fillColor) {
                const normalizedColor = fillColor.toUpperCase();
                if (['#50341E', '#6C4529', '#815233', '#7A5537'].includes(normalizedColor)) {
                    return 'dark-oak';
                }
                if (['#D3A06B', '#C28B55', '#A96E39', '#C99558'].includes(normalizedColor)) {
                    return 'mid-oak';
                }
            }
        }

        return null;
    }

    function detectBoardFinishFromCanvasJson(payload) {
        const normalizedPayload = normalizeCanvasJsonPayload(payload);
        if (!normalizedPayload) return null;

        const templateDetected = detectBoardFinishFromTemplateMeta(
            normalizedPayload,
        );
        if (templateDetected) return templateDetected;

        const objects = Array.isArray(normalizedPayload.objects)
            ? normalizedPayload.objects
            : [];
        const likelyBoardObjects = objects.filter((object) => {
            const label = [
                object?.name || '',
                object?.editorRole || '',
                object?.role || '',
                object?.aiRole || '',
                object?.semanticType || '',
                object?.aiTarget || '',
            ]
                .join(' ')
                .toLowerCase();

            return (
                object?.boardFinishTarget === true ||
                String(object?.boardFinishTargetId || '') !== '' ||
                label.includes('board') ||
                label.includes('background') ||
                label.includes('finish-target') ||
                label.includes('plaque')
            );
        });

        for (const object of [...likelyBoardObjects, ...objects]) {
            const detected = detectBoardFinishFromTemplateMeta(object);
            if (detected) return detected;
        }

        return null;
    }

    function resolveLoadedTemplateFinishKey(templateMeta, payload, boardObject) {
        const objectDetected = detectBoardFinishFromFabricObject(boardObject);
        const jsonDetected = detectBoardFinishFromCanvasJson(payload);
        const templateDetected = detectBoardFinishFromTemplateMeta(templateMeta);

        if (
            templateDetected &&
            templateDetected !== 'light-oak' &&
            (!objectDetected || objectDetected === 'light-oak')
        ) {
            return templateDetected;
        }

        if (objectDetected) return objectDetected;
        if (jsonDetected) return jsonDetected;
        if (templateDetected) return templateDetected;

        return getDefaultBoardFinishKeyForBoardType();
    }

    function getPricingFinishEntries(pricingData = getPricingData()) {
        const entries = [];
        const seenCanonicalKeys = new Set();

        getAvailablePricingFinishKeys(pricingData).forEach((rawKey) => {
            const canonicalKey = normalizeBoardFinishKey(rawKey);

            if (seenCanonicalKeys.has(canonicalKey)) {
                return;
            }

            seenCanonicalKeys.add(canonicalKey);

            const sourceEntry =
                pricingData?.finishes?.[rawKey] ||
                pricingData?.sizes_by_finish?.[rawKey] ||
                {};

            entries.push({
                key: rawKey,
                canonicalKey,
                label:
                    String(sourceEntry?.name || sourceEntry?.label || '').trim() ||
                    getBoardFinishDisplayLabel(
                        canonicalKey,
                        canonicalKey === 'light-oak',
                    ),
            });
        });

        return entries.sort(
            (left, right) =>
                Math.max(
                    0,
                    BOARD_FINISH_CANONICAL_KEYS.indexOf(left.canonicalKey),
                ) -
                Math.max(
                    0,
                    BOARD_FINISH_CANONICAL_KEYS.indexOf(right.canonicalKey),
                ),
        );
    }

    function getActiveBoardFinishCanonicalFromExtras(extras = {}) {
        for (const extraKey of Object.keys(extras || {})) {
            if (!extras[extraKey]) continue;

            const canonicalKey = getBoardFinishCanonicalFromExtraKey(extraKey);
            if (canonicalKey) {
                return canonicalKey;
            }
        }

        return null;
    }

    function getSelectedBoardFinishCanonicalKey(
        finishKey = honourBoardPricingState.finishKey,
        extras = honourBoardPricingState.extras,
    ) {
        const canonicalFromFinish = normalizeBoardFinishKey(finishKey);
        if (canonicalFromFinish && canonicalFromFinish !== 'light-oak') {
            return canonicalFromFinish;
        }

        return (
            getActiveBoardFinishCanonicalFromExtras(extras || {}) ||
            canonicalFromFinish ||
            'light-oak'
        );
    }

    function getAvailablePricingFinishKeys(pricingData = getPricingData()) {
        const keys = new Set();

        if (pricingData && typeof pricingData === 'object') {
            if (
                pricingData.finishes &&
                typeof pricingData.finishes === 'object' &&
                !Array.isArray(pricingData.finishes)
            ) {
                Object.keys(pricingData.finishes).forEach((key) => keys.add(key));
            }

            if (
                pricingData.sizes_by_finish &&
                typeof pricingData.sizes_by_finish === 'object' &&
                !Array.isArray(pricingData.sizes_by_finish)
            ) {
                Object.keys(pricingData.sizes_by_finish).forEach((key) =>
                    keys.add(key),
                );
            }
        }

        return Array.from(keys);
    }

    function resolveBoardFinishRawKey(
        finishKey,
        pricingData = getPricingData(),
        fallbackKey = '',
        boardTypeKey = honourBoardPricingState.boardTypeKey,
    ) {
        const desiredCanonicalKey = normalizeBoardFinishKey(
            finishKey || fallbackKey || getDefaultBoardFinishKeyForBoardType(boardTypeKey),
            boardTypeKey,
        );
        const availableKeys = getAvailablePricingFinishKeys(pricingData);

        for (const availableKey of availableKeys) {
            if (
                normalizeBoardFinishKey(availableKey, boardTypeKey) === desiredCanonicalKey
            ) {
                return availableKey;
            }
        }

        if (desiredCanonicalKey === getDefaultBoardFinishKeyForBoardType(boardTypeKey)) {
            return desiredCanonicalKey;
        }

        return finishKey || fallbackKey || desiredCanonicalKey;
    }

    function syncBoardFinishPricingState(options = {}) {
        const pricingData = options.pricingData || getPricingData();
        const sourceExtras = getSanitizedExtrasState(
            options.extras || honourBoardPricingState.extras || {},
        );
        const requestedRawFinishKey = String(
            options.finishKey ?? honourBoardPricingState.finishKey ?? '',
        ).trim();
        const boardTypeKey =
            String(options.boardTypeKey || honourBoardPricingState.boardTypeKey || '').trim() ||
            honourBoardPricingState.boardTypeKey;
        const requestedCanonicalFinishKey = requestedRawFinishKey
            ? normalizeBoardFinishKey(requestedRawFinishKey, boardTypeKey)
            : null;
        const activeCanonicalFromExtras =
            getActiveBoardFinishCanonicalFromExtras(sourceExtras);
        const nextCanonicalFinishKey =
            requestedCanonicalFinishKey === getDefaultBoardFinishKeyForBoardType(boardTypeKey)
                ? getDefaultBoardFinishKeyForBoardType(boardTypeKey)
                : requestedCanonicalFinishKey ||
                  activeCanonicalFromExtras ||
                  getDefaultBoardFinishKeyForBoardType(boardTypeKey);
        const nextRawFinishKey = resolveBoardFinishRawKey(
            nextCanonicalFinishKey,
            pricingData,
            requestedRawFinishKey,
            boardTypeKey,
        );
        const nextExtras = { ...sourceExtras };

        Object.values(BOARD_FINISH_EXTRA_KEYS).forEach((extraKey) => {
            delete nextExtras[extraKey];
        });

        if (nextCanonicalFinishKey !== getDefaultBoardFinishKeyForBoardType(boardTypeKey)) {
            const activeExtraKey = getBoardFinishExtraKey(
                nextCanonicalFinishKey,
            );
            if (activeExtraKey) {
                nextExtras[activeExtraKey] = true;
            }
        }

        const previousRawFinishKey = String(honourBoardPricingState.finishKey || '');
        const previousCanonicalFinishKey =
            honourBoardPricingState.selectedFinishKey ||
            getSelectedBoardFinishCanonicalKey(previousRawFinishKey, sourceExtras);

        honourBoardPricingState.selectedFinishKey = nextCanonicalFinishKey;
        honourBoardPricingState.finishKey = nextRawFinishKey || '';
        honourBoardPricingState.extras = nextExtras;

        const finishChanged =
            previousCanonicalFinishKey !== nextCanonicalFinishKey ||
            previousRawFinishKey !== honourBoardPricingState.finishKey;

        return {
            changed:
                finishChanged ||
                JSON.stringify(sourceExtras) !== JSON.stringify(nextExtras),
            finishChanged,
            canonicalFinishKey: nextCanonicalFinishKey,
            selectedFinishKey: nextCanonicalFinishKey,
            finishKey: honourBoardPricingState.finishKey,
            extras: nextExtras,
        };
    }

    function filterActivePricingExtras(extrasConfig) {
        if (!extrasConfig || typeof extrasConfig !== 'object') {
            return extrasConfig;
        }

        const allowedKeys = getActiveOptionalExtraKeys();
        const keepExtra = (extra, fallbackKey = '') => {
            const key = String(extra?.key || fallbackKey || '');
            return key !== '' && allowedKeys.has(key);
        };

        if (Array.isArray(extrasConfig)) {
            return extrasConfig.filter((extra) => keepExtra(extra));
        }

        return Object.fromEntries(
            Object.entries(extrasConfig).filter(([key, extra]) =>
                keepExtra(extra, key),
            ),
        );
    }

    function getSanitizedExtrasState(source = honourBoardPricingState.extras) {
        const allowedKeys = getActiveOptionalExtraKeys();
        return Object.fromEntries(
            Object.entries(source || {}).filter(
                ([key, value]) =>
                    allowedKeys.has(key) &&
                    value !== null &&
                    value !== false &&
                    value !== '',
            ),
        );
    }

    function applyDynamicOptionalExtraPricing(pricingData) {
        if (!pricingData || typeof pricingData !== 'object') {
            return {};
        }

        const dynamicPricing = getDynamicOptionalExtraPricing();
        const nextPricingData = { ...pricingData };
        const extras = filterActivePricingExtras(nextPricingData.extras);

        if (!extras || typeof extras !== 'object') {
            nextPricingData.extras = extras;
            return nextPricingData;
        }

        const applyExtraConfig = (extra, fallbackKey = '') => {
            if (!extra || typeof extra !== 'object') {
                return extra;
            }

            const key = String(extra.key || fallbackKey || '');
            const dynamic = dynamicPricing[key];

            if (!dynamic || typeof dynamic !== 'object') {
                return { ...extra, key };
            }

            return {
                ...extra,
                key,
                label: dynamic.label || extra.label,
                price: Number(dynamic.price || 0),
                type: dynamic.type || extra.type,
                unitLabel:
                    dynamic.unit_label || dynamic.unitLabel || extra.unitLabel,
            };
        };

        if (Array.isArray(extras)) {
            nextPricingData.extras = extras.map((extra) =>
                applyExtraConfig(extra),
            );

            return nextPricingData;
        }

        nextPricingData.extras = Object.fromEntries(
            Object.entries(extras).map(([key, extra]) => [
                key,
                applyExtraConfig(extra, key),
            ]),
        );

        return nextPricingData;
    }

    function normalizeSameOriginAssetUrl(source) {
        if (!source) return null;

        if (String(source).startsWith('data:')) {
            return source;
        }

        try {
            const resolved = new URL(String(source), window.location.origin);
            return `${resolved.pathname}${resolved.search}${resolved.hash}`;
        } catch (_error) {
            return source;
        }
    }

    function normalizeExportSettings() {
        const settings = getExportSettings();
        const quoteLogoUrl = normalizeSameOriginAssetUrl(
            settings.quote_logo_url || editorConfig.logoUrl || null,
        );
        const watermarkEnabled = settings.watermark_enabled !== false;
        const watermarkTextEnabled =
            watermarkEnabled &&
            settings.watermark_text_enabled !== false &&
            Boolean(String(settings.watermark_text || '').trim());
        const watermarkLogoEnabled =
            watermarkEnabled &&
            settings.watermark_logo_enabled !== false &&
            Boolean(quoteLogoUrl);
        const watermarkFontSize = Number(settings.watermark_font_size || 48);

        return {
            quoteTitle: settings.quote_title || 'Quotation',
            quoteSubtitle: settings.quote_subtitle || '',
            pdfTitle: settings.pdf_title || settings.quote_title || 'Quotation',
            pdfSubtitle: settings.pdf_subtitle || '',
            quoteFooter: settings.quote_footer || '',
            quoteLogoUrl,
            watermarkEnabled,
            watermarkTextEnabled,
            watermarkLogoEnabled,
            watermarkText: settings.watermark_text || 'Creative Honour Boards',
            watermarkRows: Math.max(1, Number(settings.watermark_rows || 1)),
            watermarkColumns: Math.max(
                1,
                Number(settings.watermark_columns || 1),
            ),
            watermarkOpacity: Number(settings.watermark_opacity || 18) / 100,
            watermarkRotation: Number(settings.watermark_rotation || -28),
            watermarkFontSize,
            watermarkLogoWidth: Math.max(88, watermarkFontSize * 3.2),
            watermarkLogoHeight: Math.max(40, watermarkFontSize * 1.2),
            showWatermarkInEditor:
                watermarkEnabled &&
                settings.watermark_include_in_editor !== false,
            showWatermarkInExport:
                watermarkEnabled &&
                settings.watermark_include_in_exports !== false,
        };
    }

    function getPrototypeTemplates() {
        return Array.isArray(window.EDITOR_TEMPLATES)
            ? window.EDITOR_TEMPLATES
            : [];
    }

    function getHonourBoardPrototypeConfig() {
        return window.HONOUR_BOARD_PDF_CONFIG || { boardTypes: {} };
    }

    function getBoardTypeConfig(boardTypeKey) {
        return (
            getHonourBoardPrototypeConfig().boardTypes?.[boardTypeKey] || null
        );
    }

    function getBoardStyleConfig(boardTypeKey, styleKey) {
        return getBoardTypeConfig(boardTypeKey)?.styles?.[styleKey] || null;
    }

    function getBoardSizes(boardTypeKey, styleKey, finishKey) {
        const utils = window.HONOUR_BOARD_TEMPLATE_UTILS || {};
        if (typeof utils.getBoardSizes === 'function') {
            return utils.getBoardSizes(boardTypeKey, styleKey, finishKey);
        }

        const style = getBoardStyleConfig(boardTypeKey, styleKey);
        if (!style) return {};
        if (style.sizesByFinish) {
            return (
                style.sizesByFinish[finishKey] ||
                style.sizesByFinish[Object.keys(style.sizesByFinish)[0]] ||
                {}
            );
        }

        return style.sizes || {};
    }

    function getPrototypeTemplateByBoard(boardTypeKey, styleKey) {
        return (
            getPrototypeTemplates().find(
                (template) =>
                    template.boardTypeKey === boardTypeKey &&
                    template.boardStyleKey === styleKey,
            ) || null
        );
    }

    function normalizeBoardSizeKey(value) {
        const normalized = String(value || '').trim();
        return normalized !== '' ? normalized : null;
    }

    const PROTOTYPE_BOARD_FRAME_OBJECT_NAMES = new Set([
        'outer-border',
        'inner-border',
        'top-band',
    ]);

    function cloneSerializableValue(value) {
        if (value == null) return value;

        try {
            if (typeof structuredClone === 'function') {
                return structuredClone(value);
            }
        } catch (_error) {
            // Fall through to JSON clone.
        }

        return JSON.parse(JSON.stringify(value));
    }

    function normalizeCanvasJsonPayload(payload) {
        if (!payload) return null;

        if (typeof payload === 'string') {
            try {
                return JSON.parse(payload);
            } catch (_error) {
                return null;
            }
        }

        if (typeof payload === 'object') {
            return cloneSerializableValue(payload);
        }

        return null;
    }

    function getMissingPrototypeBoardFrameNames(payload) {
        const objects = Array.isArray(payload?.objects) ? payload.objects : [];
        if (!objects.length) return [];

        const hasBoardBackground = objects.some((object) => {
            const name = String(object?.name || '');
            const role = String(object?.editorRole || '');

            return (
                role === 'board-background' ||
                role === 'board-managed-background' ||
                name === 'board-background-fill' ||
                name.includes('editable-board-background') ||
                name.includes('plaque-board-background') ||
                name.includes('plaque-wood-background')
            );
        });
        if (!hasBoardBackground) return [];

        const presentNames = new Set(
            objects.map((object) => String(object?.name || '')),
        );

        return Array.from(PROTOTYPE_BOARD_FRAME_OBJECT_NAMES).filter(
            (name) => !presentNames.has(name),
        );
    }

    function insertPrototypeObjectsByRelativeOrder(
        currentObjects,
        prototypeObjects,
        targetNames,
    ) {
        const mergedObjects = Array.isArray(currentObjects)
            ? currentObjects.map((object) => cloneSerializableValue(object))
            : [];
        const namesToInsert = new Set(targetNames);

        prototypeObjects.forEach((prototypeObject, prototypeIndex) => {
            const prototypeName = String(prototypeObject?.name || '');
            if (!namesToInsert.has(prototypeName)) return;

            const alreadyPresent = mergedObjects.some(
                (object) => String(object?.name || '') === prototypeName,
            );
            if (alreadyPresent) return;

            let insertAt = mergedObjects.length;
            for (
                let nextPrototypeIndex = prototypeIndex + 1;
                nextPrototypeIndex < prototypeObjects.length;
                nextPrototypeIndex += 1
            ) {
                const anchorName = String(
                    prototypeObjects[nextPrototypeIndex]?.name || '',
                );
                if (!anchorName) continue;

                const currentAnchorIndex = mergedObjects.findIndex(
                    (object) => String(object?.name || '') === anchorName,
                );
                if (currentAnchorIndex >= 0) {
                    insertAt = currentAnchorIndex;
                    break;
                }
            }

            mergedObjects.splice(
                insertAt,
                0,
                cloneSerializableValue(prototypeObject),
            );
        });

        return mergedObjects;
    }

    async function restoreMissingPrototypeBoardFrameObjects(templateMeta, payload) {
        const normalizedPayload = normalizeCanvasJsonPayload(payload);
        if (!normalizedPayload) return payload;

        const missingNames = getMissingPrototypeBoardFrameNames(normalizedPayload);
        if (!missingNames.length) {
            return normalizedPayload;
        }

        const boardTypeKey =
            templateMeta?.boardTypeKey || templateMeta?.board_type_key || '';
        const boardStyleKey =
            templateMeta?.boardStyleKey || templateMeta?.board_style_key || '';
        const boardSizeKey =
            templateMeta?.boardSizeKey ||
            templateMeta?.board_size_key ||
            honourBoardPricingState.sizeKey;
        const finishKey =
            templateMeta?.defaultFinishKey ||
            templateMeta?.default_finish_key ||
            honourBoardPricingState.finishKey;
        const prototypeTemplate = getPrototypeTemplateByBoard(
            boardTypeKey,
            boardStyleKey,
        );

        if (!prototypeTemplate?.getCanvasJSON) {
            return normalizedPayload;
        }

        try {
            const prototypePayload = normalizeCanvasJsonPayload(
                await prototypeTemplate.getCanvasJSON(window.fabric, {
                    sizeKey: boardSizeKey,
                    finishKey,
                }),
            );
            const prototypeObjects = Array.isArray(prototypePayload?.objects)
                ? prototypePayload.objects
                : [];

            if (!prototypeObjects.length) {
                return normalizedPayload;
            }

            return {
                ...normalizedPayload,
                objects: insertPrototypeObjectsByRelativeOrder(
                    normalizedPayload.objects || [],
                    prototypeObjects,
                    missingNames,
                ),
            };
        } catch (error) {
            console.warn(
                'Unable to restore missing prototype board frame objects:',
                error,
            );
            return normalizedPayload;
        }
    }

    function createPrototypeVariantEntry(boardTypeKey, styleKey, sizeKey) {
        const prototypeTemplate = getPrototypeTemplateByBoard(
            boardTypeKey,
            styleKey,
        );

        if (!prototypeTemplate?.getCanvasJSON) {
            return null;
        }

        const normalizedSizeKey = normalizeBoardSizeKey(sizeKey);

        return {
            id: `prototype-${boardTypeKey}-${styleKey}-${normalizedSizeKey || 'default'}`,
            name:
                prototypeTemplate.name ||
                getBoardStyleConfig(boardTypeKey, styleKey)?.name ||
                humanizeKey(styleKey),
            category: 'prototype',
            thumbnail:
                prototypeTemplate.thumbnail ||
                editorConfig.fallbackTemplateThumbnail,
            persistedTemplateId: null,
            description: '',
            boardTypeKey: boardTypeKey || '',
            boardStyleKey: styleKey || '',
            boardSizeKey: normalizedSizeKey || '',
            defaultFinishKey: '',
            pricingData: {},
            prototypeTemplateId: prototypeTemplate.id || null,
            getCanvasJSON: async (_fabric, options = {}) =>
                prototypeTemplate.getCanvasJSON(window.fabric, {
                    sizeKey:
                        options.sizeKey ||
                        normalizedSizeKey ||
                        honourBoardPricingState.sizeKey,
                    finishKey:
                        options.finishKey || honourBoardPricingState.finishKey,
                }),
        };
    }

    function findTemplateVariantEntry(
        boardTypeKey,
        boardStyleKey,
        sizeKey,
        options = {},
    ) {
        const normalizedTypeKey = String(boardTypeKey || '').trim();
        const normalizedStyleKey = String(boardStyleKey || '').trim();

        if (!normalizedTypeKey || !normalizedStyleKey) {
            return null;
        }

        const normalizedSizeKey = normalizeBoardSizeKey(sizeKey);
        const candidates = getMatchingTemplateVariants({
            boardTypeKey: normalizedTypeKey,
            boardStyleKey: normalizedStyleKey,
            finishKey: options.finishKey,
        });

        if (!candidates.length) {
            return null;
        }

        if (normalizedSizeKey) {
            const exactMatch = candidates.find(
                (template) =>
                    normalizeBoardSizeKey(
                        template.variantSizeKey || template.boardSizeKey,
                    ) ===
                    normalizedSizeKey,
            );

            if (exactMatch) {
                return exactMatch;
            }
        }

        if (!normalizedSizeKey) {
            return candidates[0] || null;
        }

        if (options.allowLegacyFallback) {
            return (
                candidates.find(
                    (template) =>
                        !normalizeBoardSizeKey(
                            template.variantSizeKey || template.boardSizeKey,
                        ),
                ) || null
            );
        }

        return null;
    }

    function resolveBoardSelectionTemplate(options = {}) {
        const boardTypeKey =
            options.boardTypeKey ?? honourBoardPricingState.boardTypeKey;
        const boardStyleKey =
            options.boardStyleKey ?? honourBoardPricingState.boardStyleKey;
        const sizeKey = options.sizeKey ?? honourBoardPricingState.sizeKey;
        const matchedTemplate = findTemplateVariantEntry(
            boardTypeKey,
            boardStyleKey,
            sizeKey,
            {
                finishKey:
                    options.finishKey ?? honourBoardPricingState.finishKey,
                allowLegacyFallback: options.allowLegacyFallback === true,
            },
        );

        if (matchedTemplate) {
            return matchedTemplate;
        }

        if (options.allowPrototypeFallback === false) {
            return null;
        }

        return createPrototypeVariantEntry(boardTypeKey, boardStyleKey, sizeKey);
    }

    async function loadBoardVariantForCurrentSelection(options = {}) {
        const template = resolveBoardSelectionTemplate(options);

        if (!template) {
            return false;
        }

        await loadTemplate(template, {
            fitViewport: options.fitViewport !== false,
        });

        return true;
    }

    function getSelectedTemplatePricing() {
        return (
            findTemplateVariantEntry(
                honourBoardPricingState.boardTypeKey,
                honourBoardPricingState.boardStyleKey,
                honourBoardPricingState.sizeKey,
                {
                    finishKey: honourBoardPricingState.finishKey,
                    allowLegacyFallback: true,
                },
            ) ||
            remoteTemplateEntries.find(
                (template) =>
                    template.id === honourBoardPricingState.templateId,
            ) ||
            remoteTemplateEntries.find(
                (template) => template.id === activeTemplateId,
            ) ||
            null
        );
    }

    function hasPricingEntries(value) {
        return Boolean(
            value && typeof value === 'object' && Object.keys(value).length,
        );
    }

    function getFallbackPricingData(boardTypeKey, styleKey) {
        const boardType = getBoardTypeConfig(boardTypeKey);
        const style = getBoardStyleConfig(boardTypeKey, styleKey);

        if (!boardType && !style) {
            return {};
        }

        const fallbackPricing = {
            included: boardType?.included || [],
            extras: boardType?.extras || {},
            finishes: boardType?.finishes || {},
            default_size: style?.defaultSize || '',
        };

        if (hasPricingEntries(style?.sizesByFinish)) {
            fallbackPricing.sizes_by_finish = style.sizesByFinish;
        } else if (hasPricingEntries(style?.sizes)) {
            fallbackPricing.sizes = style.sizes;
        }

        return fallbackPricing;
    }

    function mergePricingDataWithFallback(fallbackPricing, persistedPricing) {
        const mergedPricing = {
            ...fallbackPricing,
            ...persistedPricing,
        };

        if (hasPricingEntries(persistedPricing?.sizes_by_finish)) {
            mergedPricing.sizes_by_finish = persistedPricing.sizes_by_finish;
            delete mergedPricing.sizes;
        } else if (hasPricingEntries(persistedPricing?.sizes)) {
            mergedPricing.sizes = persistedPricing.sizes;
            delete mergedPricing.sizes_by_finish;
        } else if (hasPricingEntries(fallbackPricing?.sizes_by_finish)) {
            mergedPricing.sizes_by_finish = fallbackPricing.sizes_by_finish;
            delete mergedPricing.sizes;
        } else if (hasPricingEntries(fallbackPricing?.sizes)) {
            mergedPricing.sizes = fallbackPricing.sizes;
            delete mergedPricing.sizes_by_finish;
        }

        mergedPricing.default_size =
            persistedPricing?.default_size ||
            fallbackPricing?.default_size ||
            '';

        return mergedPricing;
    }

    function getPricingData() {
        const selectedTemplate = getSelectedTemplatePricing();
        const fallbackPricing = getFallbackPricingData(
            honourBoardPricingState.boardTypeKey,
            honourBoardPricingState.boardStyleKey,
        );
        const persistedPricing = selectedTemplate?.pricingData || {};

        return applyDynamicOptionalExtraPricing(
            mergePricingDataWithFallback(fallbackPricing, persistedPricing),
        );
    }

    function resolveSizeEntries() {
        const templateVariantEntries = buildTemplateVariantSizeEntries({
            boardTypeKey: honourBoardPricingState.boardTypeKey,
            boardStyleKey: honourBoardPricingState.boardStyleKey,
            finishKey: honourBoardPricingState.finishKey,
        });

        if (Object.keys(templateVariantEntries).length) {
            return templateVariantEntries;
        }
        return {};
    }

    function resolvePreferredSizeKey(sizes) {
        const entries = Object.entries(sizes || {});

        if (sizes?.[honourBoardPricingState.sizeKey]) {
            return honourBoardPricingState.sizeKey;
        }

        if (sizes?.['1200x1200']) {
            return '1200x1200';
        }

        const pricingData = getPricingData();
        const persistedDefaultSize = String(
            pricingData.default_size || '',
        ).trim();

        if (persistedDefaultSize && sizes?.[persistedDefaultSize]) {
            return persistedDefaultSize;
        }

        return entries[0] ? entries[0][0] : '';
    }

    function resolveQuoteTotals() {
        const pricingData = getPricingData();
        const selectedTemplate = getSelectedTemplatePricing();
        const sizeEntries = resolveSizeEntries();
        const size = sizeEntries[honourBoardPricingState.sizeKey] || null;
        const effectiveExtras = getEffectiveExtrasState();
        const extras = Array.isArray(pricingData.extras)
            ? pricingData.extras
            : Object.values(pricingData.extras || {});
        const extrasBreakdown = [];
        let extrasTotal = 0;

        extras.forEach((extra) => {
            const rawValue = effectiveExtras?.[extra.key];
            const quantity =
                extra.type === 'quantity'
                    ? Math.max(0, Number(rawValue || 0))
                    : rawValue
                        ? 1
                        : 0;

            if (quantity < 1) return;

            const lineTotal = quantity * Number(extra.price || 0);
            extrasTotal += lineTotal;
            extrasBreakdown.push({
                key: extra.key,
                label: extra.label,
                quantity,
                total: lineTotal,
            });
        });

        const deliveryOption =
            getDeliveryOptions().find(
                (option) =>
                    String(option.id) ===
                    honourBoardPricingState.deliveryOptionId,
            ) || null;
        const deliveryTotal = deliveryOption
            ? Number(deliveryOption.price || 0)
            : 0;
        const selectedTemplatePrice = selectedTemplate
            ? Number(selectedTemplate.price || 0)
            : 0;
        const selectedTemplateIsPOA = Boolean(
            selectedTemplate?.priceOnApplication,
        );
        const baseTotal =
            size && size.price !== 'POA'
                ? Number(size.price || 0)
                : (!size && selectedTemplatePrice > 0
                    ? selectedTemplatePrice
                    : 0);

        return {
            pricingData,
            size,
            extrasBreakdown,
            extrasTotal,
            deliveryOption,
            deliveryTotal,
            isPOA: size ? size.price === 'POA' : selectedTemplateIsPOA,
            total:
                size && size.price === 'POA'
                    ? null
                    : baseTotal + extrasTotal + deliveryTotal,
            baseTotal,
        };
    }

    function buildQuotePayload() {
        const quote = resolveQuoteTotals();
        const extras = getEffectiveExtrasState();

        return {
            template_id: resolveActivePersistedTemplateId(),
            board_type_key: honourBoardPricingState.boardTypeKey,
            board_style_key: honourBoardPricingState.boardStyleKey,
            finish_key: normalizeBoardFinishKey(honourBoardPricingState.finishKey),
            size_key: honourBoardPricingState.sizeKey,
            extras,
            delivery_option_id: honourBoardPricingState.deliveryOptionId
                ? Number(honourBoardPricingState.deliveryOptionId)
                : null,
            customer_name: honourBoardPricingState.customerName,
            organization_name: honourBoardPricingState.organizationName,
            email: honourBoardPricingState.email,
            delivery_address: honourBoardPricingState.deliveryAddress,
            base_total: quote.baseTotal,
            extras_total: quote.extrasTotal,
            delivery_total: quote.deliveryTotal,
            total: quote.total,
            extras_breakdown: quote.extrasBreakdown,
        };
    }

    function normalizeAiTarget(value, fallback) {
        const normalized = String(value || '')
            .trim()
            .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
            .replace(/[^a-zA-Z0-9:_-]/g, '')
            .replace(/_{2,}/g, '_')
            .replace(/-{2,}/g, '-')
            .toLowerCase();

        return normalized || fallback;
    }

    function normalizeAiSemanticTarget(value, fallback = '') {
        return getAiCanonicalTarget(normalizeAiTarget(value, fallback));
    }

    function getAiObjectSemanticMeta(object) {
        const aiTarget = normalizeAiSemanticTarget(
            object?.aiTarget || object?.name || object?.editorRole || '',
            '',
        );
        const name = normalizeAiTarget(object?.name || '', '');
        const editorRole = normalizeAiTarget(object?.editorRole || '', '');
        const aiRole = normalizeAiTarget(object?.aiRole || '', '');
        const aiLayer = normalizeAiTarget(object?.aiLayer || '', '');
        const semanticType = normalizeAiTarget(object?.semanticType || '', '');
        const sectionName = normalizeAiTarget(object?.sectionName || '', '');
        const parentGroupId = normalizeAiTarget(object?.parentGroupId || '', '');
        const year = String(object?.year || '').match(/^\d{4}$/)?.[0] || '';
        const columnIndex = Number.isFinite(Number(object?.columnIndex))
            ? Math.max(0, Math.trunc(Number(object?.columnIndex)))
            : 0;
        const rowIndex = Number.isFinite(Number(object?.rowIndex))
            ? Math.max(0, Math.trunc(Number(object?.rowIndex)))
            : 0;
        const editableByAi =
            typeof object?.editableByAi === 'boolean'
                ? object.editableByAi
                : null;
        const aiProtected =
            typeof object?.aiProtected === 'boolean'
                ? object.aiProtected
                : null;

        const canonicalTarget = getAiCanonicalTarget(
            aiTarget || name || editorRole,
        );
        const targetHints = [
            aiTarget,
            canonicalTarget,
            name,
            editorRole,
            semanticType,
        ]
            .filter(Boolean)
            .join(' ');

        let meta = {
            aiTarget: aiTarget || canonicalTarget || '',
            aiRole,
            aiLayer,
            aiProtected: aiProtected ?? false,
            semanticType,
            year,
            columnIndex,
            rowIndex,
            sectionName,
            parentGroupId,
            editableByAi: editableByAi ?? true,
        };

        if (isAiSpecificSemanticTarget(meta.aiTarget)) {
            return applyAiSpecificTargetDefaults(meta);
        }

        if (
            meta.aiTarget === 'board-background' ||
            /\bboard-background\b/.test(targetHints)
        ) {
            meta = {
                ...meta,
                aiTarget: 'board-background',
                aiRole: meta.aiRole || 'background',
                aiLayer: meta.aiLayer || 'background',
                semanticType: meta.semanticType || 'board-background',
                aiProtected: true,
                editableByAi: false,
            };
        } else if (
            meta.aiTarget === 'title-main' ||
            meta.aiTarget === 'title' ||
            meta.aiTarget === 'header' ||
            /\b(title|header)\b/.test(targetHints)
        ) {
            meta = {
                ...meta,
                aiTarget: 'title-main',
                aiRole: meta.aiRole || 'title',
                aiLayer: meta.aiLayer || 'header',
                semanticType: meta.semanticType || 'title',
            };
        } else if (
            meta.aiTarget === 'title-sub' ||
            meta.aiTarget === 'subtitle' ||
            meta.aiTarget === 'subheader' ||
            /\b(subtitle|subheader)\b/.test(targetHints)
        ) {
            meta = {
                ...meta,
                aiTarget: 'title-sub',
                aiRole: meta.aiRole || 'subtitle',
                aiLayer: meta.aiLayer || 'header',
                semanticType: meta.semanticType || 'subtitle',
            };
        } else if (
            meta.aiTarget === 'title-organization' ||
            meta.aiTarget === 'organization' ||
            /\b(organization|organisation)\b/.test(targetHints)
        ) {
            meta = {
                ...meta,
                aiTarget: 'title-organization',
                aiRole: meta.aiRole || 'organization',
                aiLayer: meta.aiLayer || 'header',
                semanticType: meta.semanticType || 'organization',
            };
        } else if (
            meta.aiTarget === 'footer-copy' ||
            meta.aiTarget === 'footer' ||
            /\bfooter\b/.test(targetHints)
        ) {
            meta = {
                ...meta,
                aiTarget: 'footer-copy',
                aiRole: meta.aiRole || 'footer',
                aiLayer: meta.aiLayer || 'footer',
                semanticType: meta.semanticType || 'footer',
            };
        } else if (
            String(object?.type || '').toLowerCase() === 'line' &&
            /divider/i.test(targetHints) &&
            !/(border|guide|rule|underline)/i.test(targetHints)
        ) {
            meta = {
                ...meta,
                aiTarget: 'board-divider',
                aiRole: meta.aiRole || 'board-divider',
                aiLayer: meta.aiLayer || 'content',
                semanticType: meta.semanticType || 'board-divider',
            };
        } else if (/^column-heading-(\d+)$/.test(meta.aiTarget)) {
            meta = {
                ...meta,
                aiRole: meta.aiRole || 'column-heading',
                aiLayer: meta.aiLayer || 'content',
                semanticType: meta.semanticType || 'column-heading',
                columnIndex: meta.columnIndex || Number(meta.aiTarget.match(/(\d+)$/)?.[1] || 0),
            };
        } else if (/^names-column-(\d+)$/.test(meta.aiTarget)) {
            meta = {
                ...meta,
                aiRole: meta.aiRole || 'winner-name-column',
                aiLayer: meta.aiLayer || 'content',
                semanticType: meta.semanticType || 'winner-column',
                columnIndex: meta.columnIndex || Number(meta.aiTarget.match(/(\d+)$/)?.[1] || 0),
                sectionName: meta.sectionName || 'winners',
            };
        } else if (/^years-column-(\d+)$/.test(meta.aiTarget)) {
            meta = {
                ...meta,
                aiRole: meta.aiRole || 'winner-year-column',
                aiLayer: meta.aiLayer || 'content',
                semanticType: meta.semanticType || 'winner-column',
                columnIndex: meta.columnIndex || Number(meta.aiTarget.match(/(\d+)$/)?.[1] || 0),
                sectionName: meta.sectionName || 'winners',
            };
        } else if (/^winner-(?:name|year|row|entry)-(\d{4})$/.test(meta.aiTarget)) {
            meta = {
                ...meta,
                aiRole: meta.aiRole || (meta.aiTarget.includes('year') ? 'winner-year' : 'winner-name'),
                aiLayer: meta.aiLayer || 'content',
                semanticType: meta.semanticType || 'winner-entry',
                year: meta.year || meta.aiTarget.match(/(\d{4})$/)?.[1] || '',
                sectionName: meta.sectionName || 'winners',
            };
        } else if (/^winner-row-(\d+)$/.test(meta.aiTarget)) {
            meta = {
                ...meta,
                aiRole: meta.aiRole || 'winner-row',
                aiLayer: meta.aiLayer || 'content',
                semanticType: meta.semanticType || 'winner-entry',
                rowIndex: meta.rowIndex || Number(meta.aiTarget.match(/(\d+)$/)?.[1] || 0),
                sectionName: meta.sectionName || 'winners',
            };
        } else if (
            meta.aiTarget === 'selected-object' ||
            meta.aiTarget === 'selected' ||
            meta.aiTarget === 'current'
        ) {
            meta = {
                ...meta,
                aiRole: meta.aiRole || 'selected-object',
                aiLayer: meta.aiLayer || 'selection',
                semanticType: meta.semanticType || 'selected-object',
            };
        }

        return meta;
    }

    function applyAiSemanticMetadataToObject(object, overrides = {}) {
        if (!object) return object;

        const meta = {
            ...getAiObjectSemanticMeta(object),
            ...Object.fromEntries(
                Object.entries(overrides).filter(([, value]) => value !== undefined),
            ),
        };

        Object.entries(meta).forEach(([key, value]) => {
            if (value === undefined || value === null || value === '') {
                return;
            }

            if (object[key] === undefined || object[key] === null || object[key] === '') {
                object[key] = value;
            }
        });

        return object;
    }

    function ensureAiSemanticMetadata() {
        if (!canvas || typeof canvas.getObjects !== 'function') {
            return [];
        }

        return canvas.getObjects().map((object) => applyAiSemanticMetadataToObject(object));
    }

    function createAiSemanticSummary(object, index = 0) {
        if (!object) return null;

        const meta = getAiObjectSemanticMeta(object);
        const fillConfig = isFillableObject(object)
            ? getObjectFillConfig(object)
            : null;
        const type = String(object.type || '');
        const text = ['i-text', 'textbox', 'text'].includes(type)
            ? String(object.text || '').trim()
            : '';

        return {
            id: String(object.id || ''),
            name: String(object.name || ''),
            type,
            editorRole: String(object.editorRole || ''),
            aiTarget: getAiStableObjectTarget(object) || meta.aiTarget || normalizeAiSemanticTarget(
                object.aiTarget || object.name || object.editorRole || '',
                '',
            ),
            aiRole: meta.aiRole || '',
            aiLayer: meta.aiLayer || '',
            semanticType: meta.semanticType || '',
            aiProtected: Boolean(meta.aiProtected),
            editableByAi: Boolean(meta.editableByAi),
            year: meta.year || '',
            columnIndex: meta.columnIndex || 0,
            rowIndex: meta.rowIndex || 0,
            sectionName: meta.sectionName || '',
            text: text !== '' ? text : undefined,
            left: Number(object.left || 0),
            top: Number(object.top || 0),
            width: typeof object.getScaledWidth === 'function'
                ? Number(object.getScaledWidth() || 0)
                : Number(object.width || 0),
            height: typeof object.getScaledHeight === 'function'
                ? Number(object.getScaledHeight() || 0)
                : Number(object.height || 0),
            fontSize: Number(object.fontSize || 0) || null,
            fontWeight: String(object.fontWeight || ''),
            fill: String(object.fill || ''),
            stroke: String(object.stroke || ''),
            textAlign: String(object.textAlign || ''),
            strokeWidth: Number(object.strokeWidth || 0) || null,
            opacity: Number(object.opacity || 0) || null,
            editorFillMode: fillConfig?.mode || String(object.editorFillMode || ''),
            editorPatternPreset: fillConfig?.patternPreset || String(object.editorPatternPreset || ''),
            editorPatternScale: fillConfig?.patternScale || Number(object.editorPatternScale || 0) || null,
            editorGradientType: fillConfig?.gradientType || String(object.editorGradientType || ''),
            editorGradientAngle: fillConfig?.gradientAngle || Number(object.editorGradientAngle || 0) || null,
            editorGradientStops: Array.isArray(fillConfig?.gradientStops)
                ? fillConfig.gradientStops
                : Array.isArray(object.editorGradientStops)
                    ? object.editorGradientStops
                    : [],
            editorSolidColor: fillConfig?.solidColor || String(object.editorSolidColor || ''),
            editorSolidOpacity: fillConfig?.solidOpacity || Number(object.editorSolidOpacity || 0) || null,
            orderIndex: index,
        };
    }

    function isSameCanvasObject(left, right) {
        if (!left || !right) return false;
        if (left === right) return true;
        const leftId = String(left.id || '');
        const rightId = String(right.id || '');
        return leftId !== '' && leftId === rightId;
    }

    function addIndexedObject(map, key, object) {
        const normalizedKey = normalizeAiTarget(key, '');
        if (!normalizedKey) return;
        const list = map.get(normalizedKey) || [];
        list.push(object);
        map.set(normalizedKey, list);
    }

    function getIndexedObjects(map, keys = []) {
        const objects = [];
        const seen = new Set();

        keys.forEach((key) => {
            const normalizedKey = normalizeAiTarget(key, '');
            if (!normalizedKey) return;
            (map.get(normalizedKey) || []).forEach((object) => {
                if (object && !seen.has(object)) {
                    seen.add(object);
                    objects.push(object);
                }
            });
        });

        return objects;
    }

    function buildAiObjectIndex() {
        const objects = ensureAiSemanticMetadata();
        const aiIndex = {
            objects: [],
            allObjects: objects.slice(),
            byTarget: new Map(),
            byRole: new Map(),
            bySemanticType: new Map(),
            byYear: new Map(),
            byColumnIndex: new Map(),
            editableObjects: [],
            protectedObjects: [],
            selectedObject: null,
            titleObject: null,
            subtitleObject: null,
            footerObject: null,
            backgroundObject: null,
        };

        const selectedPrimary = getSelectionPrimaryObject() || getActiveObject();

        objects.forEach((object, objectOrderIndex) => {
            const meta = getAiObjectSemanticMeta(object);
            const summary = createAiSemanticSummary(object, objectOrderIndex);
            if (!summary) return;
            aiIndex.objects.push(summary);

            [
                object.aiTarget,
                object.name,
                object.editorRole,
                getAiStableObjectTarget(object),
                meta.aiTarget,
                meta.semanticType,
                meta.aiRole,
                getAiCanonicalTarget(object.aiTarget || object.name || object.editorRole || ''),
            ].forEach((value) => addIndexedObject(aiIndex.byTarget, value, object));

            [meta.aiRole, meta.semanticType, meta.aiLayer, object.editorRole]
                .forEach((value) => addIndexedObject(aiIndex.byRole, value, object));

            [meta.semanticType, meta.aiTarget]
                .forEach((value) => addIndexedObject(aiIndex.bySemanticType, value, object));

            if (meta.year) {
                addIndexedObject(aiIndex.byYear, meta.year, object);
            }

            if (meta.columnIndex) {
                addIndexedObject(aiIndex.byColumnIndex, String(meta.columnIndex), object);
            }

            if (meta.aiProtected) {
                aiIndex.protectedObjects.push(object);
            } else if (meta.editableByAi !== false) {
                aiIndex.editableObjects.push(object);
            }

            if (!aiIndex.selectedObject && isSameCanvasObject(object, selectedPrimary)) {
                aiIndex.selectedObject = object;
            }
        });

        aiIndex.titleObject = getIndexedObjects(aiIndex.byTarget, ['title-main', 'title', 'header', 'main-title', 'board-title'])[0]
            || getIndexedObjects(aiIndex.byRole, ['title'])[0]
            || null;
        aiIndex.subtitleObject = getIndexedObjects(aiIndex.byTarget, ['title-sub', 'subtitle', 'subheader'])[0]
            || getIndexedObjects(aiIndex.byRole, ['subtitle'])[0]
            || null;
        aiIndex.footerObject = getIndexedObjects(aiIndex.byTarget, ['footer-copy', 'footer'])[0]
            || getIndexedObjects(aiIndex.byRole, ['footer'])[0]
            || null;
        aiIndex.backgroundObject = getIndexedObjects(aiIndex.byTarget, ['board-background'])[0]
            || getIndexedObjects(aiIndex.byRole, ['background', 'board-background'])[0]
            || null;

        return aiIndex;
    }

    function getAiTextObjectsSummary() {
        const index = buildAiObjectIndex();

        return index.objects
            .filter((object) => ['i-text', 'textbox', 'text'].includes(String(object.type)))
            .map((object) => ({
                target: object.aiTarget || object.name || `text-${object.orderIndex + 1}`,
                name: String(object.name || ''),
                editor_role: String(object.editorRole || ''),
                ai_role: String(object.aiRole || ''),
                semantic_type: String(object.semanticType || ''),
                year: String(object.year || ''),
                column_index: object.columnIndex || null,
                row_index: object.rowIndex || null,
                text: String(object.text || '').trim(),
                font_size: Number(object.fontSize || 0) || null,
                font_weight: String(object.fontWeight || ''),
                text_align: String(object.textAlign || ''),
                left: Number(object.left || 0),
                top: Number(object.top || 0),
                width: Number(object.width || 0),
                height: Number(object.height || 0),
                ai_protected: Boolean(object.aiProtected),
                editable_by_ai: Boolean(object.editableByAi),
            }))
            .filter((object) => object.text !== '');
    }

    function getAiSelectedObjectSummary() {
        const index = buildAiObjectIndex();
        const selectedObject = index.selectedObject || getSelectionPrimaryObject() || getActiveObject();

        if (!selectedObject) return null;

        const meta = getAiObjectSemanticMeta(selectedObject);
        const type = String(selectedObject.type || '');
        const text = ['i-text', 'textbox', 'text'].includes(type)
            ? String(selectedObject.text || '').trim()
            : '';

        return {
            id: String(selectedObject.id || ''),
            name: String(selectedObject.name || ''),
            type,
            aiTarget: getAiStableObjectTarget(selectedObject) || meta.aiTarget || normalizeAiSemanticTarget(
                selectedObject.aiTarget || selectedObject.name || selectedObject.editorRole,
                '',
            ) || '',
            aiRole: meta.aiRole || '',
            aiLayer: meta.aiLayer || '',
            semanticType: meta.semanticType || '',
            aiProtected: Boolean(meta.aiProtected),
            editableByAi: Boolean(meta.editableByAi),
            year: meta.year || '',
            columnIndex: meta.columnIndex || 0,
            rowIndex: meta.rowIndex || 0,
            sectionName: meta.sectionName || '',
            editorRole: String(selectedObject.editorRole || ''),
            text: text !== '' ? text : undefined,
            left: Number(selectedObject.left || 0),
            top: Number(selectedObject.top || 0),
            width: typeof selectedObject.getScaledWidth === 'function'
                ? Number(selectedObject.getScaledWidth() || 0)
                : Number(selectedObject.width || 0),
            height: typeof selectedObject.getScaledHeight === 'function'
                ? Number(selectedObject.getScaledHeight() || 0)
                : Number(selectedObject.height || 0),
            scaleX: Number(selectedObject.scaleX || 1),
            scaleY: Number(selectedObject.scaleY || 1),
            fontSize: Number(selectedObject.fontSize || 0) || null,
            fill: String(selectedObject.fill || ''),
            stroke: String(selectedObject.stroke || ''),
            strokeWidth: Number(selectedObject.strokeWidth || 0) || null,
            opacity: Number(selectedObject.opacity || 0) || null,
        };
    }

    function getAiShapeObjectsSummary() {
        const index = buildAiObjectIndex();

        return index.objects
            .filter(
                (object) =>
                    object &&
                    ['rect', 'circle', 'triangle', 'polygon', 'path', 'line', 'image'].includes(String(object.type || '')),
            )
            .map((object) => ({
                target: object.aiTarget || object.name || `shape-${object.orderIndex + 1}`,
                name: String(object.name || ''),
                editor_role: String(object.editorRole || ''),
                ai_role: String(object.aiRole || ''),
                semantic_type: String(object.semanticType || ''),
                shape_type: String(object.type || ''),
                left: Number(object.left || 0),
                top: Number(object.top || 0),
                width: typeof object.width === 'number' ? Number(object.width || 0) : Number(object.width || 0),
                height: typeof object.height === 'number' ? Number(object.height || 0) : Number(object.height || 0),
            }));
    }

    function getAiSemanticObjectsSummary() {
        return buildAiObjectIndex().objects;
    }

    function getAiObjectIndexSummary(index = null) {
        const objectIndex = index || buildAiObjectIndex();

        return {
            total_objects: objectIndex.objects.length,
            text_objects: objectIndex.objects.filter((object) => ['i-text', 'textbox', 'text'].includes(String(object.type || ''))).length,
            shape_objects: objectIndex.objects.filter((object) => ['rect', 'circle', 'triangle', 'polygon', 'path', 'line', 'image'].includes(String(object.type || ''))).length,
            editable_objects: objectIndex.editableObjects.length,
            protected_objects: objectIndex.protectedObjects.length,
            has_title: Boolean(objectIndex.titleObject),
            has_subtitle: Boolean(objectIndex.subtitleObject),
            has_footer: Boolean(objectIndex.footerObject),
            has_background: Boolean(objectIndex.backgroundObject),
            winner_year_groups: objectIndex.byYear.size,
            winner_columns: objectIndex.byColumnIndex.size,
        };
    }

    function getAiCanonicalTarget(target) {
        const normalizedTarget = normalizeAiTarget(target, '');
        const aliasMap = {
            header: 'title-main',
            title: 'title-main',
            main: 'title-main',
            'selected-object': 'selected-object',
            selected: 'selected-object',
            current: 'selected-object',
            this: 'selected-object',
            that: 'selected-object',
            it: 'selected-object',
            organization: 'title-organization',
            'header-organization': 'title-organization',
            org: 'title-organization',
            subtitle: 'title-sub',
            subheader: 'title-sub',
            body: 'content',
            maincontent: 'content',
            board: 'board-background',
            background: 'board-background',
            plaque: 'board-background',
            logo: 'printed-logo',
            selectedshape: 'selected-shape',
            activeobject: 'active-object',
            lastshape: 'last-shape',
            border: 'board-border',
            'column-1': 'names-column-1',
            'column1': 'names-column-1',
            firstcolumn: 'names-column-1',
            'column-2': 'names-column-2',
            'column2': 'names-column-2',
            secondcolumn: 'names-column-2',
            'column-3': 'names-column-3',
            'column3': 'names-column-3',
            thirdcolumn: 'names-column-3',
            'winner-names': 'winner-names',
            'winner-years': 'winner-years',
            'winner-rows': 'winner-rows',
            'winner-entries': 'winner-entries',
            'winner-name': 'winner-name',
            'winner-year': 'winner-year',
            'selected-object': 'selected-object',
            selectedobject: 'selected-object',
            currentobject: 'selected-object',
        };

        return aliasMap[normalizedTarget] || normalizedTarget;
    }

    function isAiSpecificSemanticTarget(target) {
        const canonicalTarget = getAiCanonicalTarget(target);
        return (
            canonicalTarget === 'board-background' ||
            canonicalTarget === 'selected-object' ||
            canonicalTarget === 'selected-shape' ||
            canonicalTarget === 'active-object' ||
            canonicalTarget === 'last-shape' ||
            canonicalTarget === 'content' ||
            canonicalTarget === 'title-main' ||
            canonicalTarget === 'title-sub' ||
            canonicalTarget === 'title-organization' ||
            canonicalTarget === 'footer-copy' ||
            canonicalTarget === 'board-border' ||
            /^column-heading-\d+$/.test(canonicalTarget) ||
            /^names-column-\d+$/.test(canonicalTarget) ||
            /^years-column-\d+$/.test(canonicalTarget) ||
            /^winner-(?:name|year|row|entry)-\d{4}$/.test(canonicalTarget) ||
            /^winner-row-\d+$/.test(canonicalTarget)
        );
    }

    function getAiStableObjectTarget(object) {
        const explicitTarget = getAiCanonicalTarget(
            object?.aiTarget || object?.name || object?.editorRole || '',
        );

        if (isAiSpecificSemanticTarget(explicitTarget)) {
            return explicitTarget;
        }

        const stableId = normalizeAiTarget(String(object?.id || object?._id || ''), '');
        if (stableId) {
            return `ai-object-${stableId}`;
        }

        return explicitTarget;
    }

    function applyAiSpecificTargetDefaults(meta) {
        const canonicalTarget = getAiCanonicalTarget(meta?.aiTarget || '');

        if (canonicalTarget === 'title-main') {
            return {
                ...meta,
                aiTarget: 'title-main',
                aiRole: meta.aiRole || 'title',
                aiLayer: meta.aiLayer || 'header',
                semanticType: meta.semanticType || 'title',
            };
        }

        if (canonicalTarget === 'title-sub') {
            return {
                ...meta,
                aiTarget: 'title-sub',
                aiRole: meta.aiRole || 'subtitle',
                aiLayer: meta.aiLayer || 'header',
                semanticType: meta.semanticType || 'subtitle',
            };
        }

        if (canonicalTarget === 'title-organization') {
            return {
                ...meta,
                aiTarget: 'title-organization',
                aiRole: meta.aiRole || 'organization',
                aiLayer: meta.aiLayer || 'header',
                semanticType: meta.semanticType || 'organization',
            };
        }

        if (canonicalTarget === 'footer-copy') {
            return {
                ...meta,
                aiTarget: 'footer-copy',
                aiRole: meta.aiRole || 'footer',
                aiLayer: meta.aiLayer || 'footer',
                semanticType: meta.semanticType || 'footer',
            };
        }

        return meta;
    }

    function getAiTargetCandidates(target) {
        const canonicalTarget = getAiCanonicalTarget(target);
        const candidates = new Set([canonicalTarget]);

        if (canonicalTarget === 'title-main') candidates.add('header');
        if (canonicalTarget === 'title-main') {
            candidates.add('title');
            candidates.add('main-title');
            candidates.add('board-title');
            candidates.add('header-text');
        }
        if (canonicalTarget === 'title-organization') {
            candidates.add('organization');
            candidates.add('header-organization');
        }
        if (canonicalTarget === 'title-sub') {
            candidates.add('subtitle');
            candidates.add('subheader');
        }
        if (canonicalTarget === 'content') {
            candidates.add('body');
            candidates.add('maincontent');
        }
        if (canonicalTarget === 'winner-names') {
            candidates.add('names');
            candidates.add('winner-name');
            candidates.add('winner-names');
        }
        if (canonicalTarget === 'winner-years') {
            candidates.add('years');
            candidates.add('winner-year');
            candidates.add('winner-years');
        }
        if (canonicalTarget === 'winner-rows') {
            candidates.add('winner-row');
            candidates.add('winner-entry');
            candidates.add('winner-entries');
        }
        if (/^names-column-\d+$/.test(canonicalTarget)) {
            candidates.add(canonicalTarget.replace('names-', ''));
        }
        if (/^years-column-\d+$/.test(canonicalTarget)) {
            candidates.add(canonicalTarget.replace('years-', ''));
        }

        return Array.from(candidates);
    }

    function getAiObjectKey(object) {
        return getAiCanonicalTarget(normalizeAiTarget(
            object?.aiTarget || object?.name || object?.editorRole,
            '',
        ));
    }

    function findAiTitleObject(index = buildAiObjectIndex()) {
        return index?.titleObject || null;
    }

    function findAiSubtitleObject(index = buildAiObjectIndex()) {
        return index?.subtitleObject || null;
    }

    function findAiFooterObject(index = buildAiObjectIndex()) {
        return index?.footerObject || null;
    }

    function findAiBackgroundObject(index = buildAiObjectIndex()) {
        return index?.backgroundObject || null;
    }

    function findAiSelectedObject(index = buildAiObjectIndex()) {
        return index?.selectedObject || getSelectionPrimaryObject() || getActiveObject() || null;
    }

    function findAiEditableObjects(index = buildAiObjectIndex()) {
        return index?.editableObjects || [];
    }

    function findAiProtectedObjects(index = buildAiObjectIndex()) {
        return index?.protectedObjects || [];
    }

    function findAiColumnObjects(index = buildAiObjectIndex()) {
        if (!index) return [];

        const columns = [];
        const seen = new Set();

        index.objects.forEach((object) => {
            const target = String(object.aiTarget || object.name || '').toLowerCase();
            const match = target.match(/^(?:names|years|column-heading)-(\d+)$/);
            if (!match) return;

            const columnIndex = Number(match[1]);
            if (!columnIndex || seen.has(columnIndex)) {
                return;
            }

            seen.add(columnIndex);
            columns.push({
                index: columnIndex,
                years: getIndexedObjects(index.byTarget, [`years-column-${columnIndex}`])[0] || null,
                names: getIndexedObjects(index.byTarget, [`names-column-${columnIndex}`])[0] || null,
                heading: getIndexedObjects(index.byTarget, [`column-heading-${columnIndex}`])[0] || null,
            });
        });

        return columns;
    }

    function findAiNameObjects(index = buildAiObjectIndex()) {
        if (!index) return [];

        const objects = [
            ...getIndexedObjects(index.byTarget, ['winner-names', 'names']),
            ...getIndexedObjects(index.byRole, ['winner-name-column', 'winner-name']),
        ];

        return Array.from(new Set(objects));
    }

    function findAiYearObjects(index = buildAiObjectIndex()) {
        if (!index) return [];

        const objects = [
            ...getIndexedObjects(index.byTarget, ['winner-years', 'years']),
            ...getIndexedObjects(index.byRole, ['winner-year-column', 'winner-year']),
        ];

        return Array.from(new Set(objects));
    }

    function findAiWinnerRows(index = buildAiObjectIndex()) {
        if (!index) return [];

        return index.allObjects.filter((object) => {
            const meta = getAiObjectSemanticMeta(object);
            const target = String(meta.aiTarget || object.aiTarget || object.name || '').toLowerCase();
            return (
                /^winner-(?:name|year|row|entry)-\d{4}$/.test(target) ||
                /^winner-row-\d+$/.test(target) ||
                /^names-column-\d+$/.test(target) ||
                /^years-column-\d+$/.test(target) ||
                String(meta.semanticType || object.semanticType || '').toLowerCase().includes('winner')
            );
        });
    }

    function findAiWinnerRowsByYearRange(index = buildAiObjectIndex(), startYear, endYear) {
        const start = Number(startYear || 0);
        const end = Number(endYear || 0);

        if (!Number.isFinite(start) || !Number.isFinite(end) || start <= 0 || end <= 0) {
            return [];
        }

        return findAiWinnerRows(index).filter((object) => {
            const meta = getAiObjectSemanticMeta(object);
            const year = Number(meta.year || String(object.text || '').match(/\b(19\d{2}|20\d{2})\b/)?.[1] || 0);
            return year >= start && year <= end;
        });
    }

    function findAiWinnerRowByYear(index = buildAiObjectIndex(), year) {
        const yearValue = String(year || '').trim();

        if (!/^\d{4}$/.test(yearValue)) {
            return null;
        }

        return findAiWinnerRows(index).find((object) => {
            const meta = getAiObjectSemanticMeta(object);
            return String(meta.year || '').trim() === yearValue ||
                String(object.text || '').includes(yearValue);
        }) || null;
    }

    function findBestAiContentArea(index = buildAiObjectIndex()) {
        return findAiSubtitleObject(index)
            || findAiFooterObject(index)
            || findAiEditableObjects(index).find((object) => !object.aiProtected)
            || null;
    }

    function getAiRuntimeContext() {
        return window.__creativeHonourEditorAiContext || null;
    }

    function isAiPreserveExistingTextRequest() {
        return Boolean(getAiRuntimeContext()?.preserveExistingText);
    }

    function isAiColumnDataRequest() {
        return Boolean(getAiRuntimeContext()?.isColumnDataRequest);
    }

    function getBoardColumnObjects() {
        return findAiColumnObjects(buildAiObjectIndex()).sort((left, right) => left.index - right.index);
    }

    function extractEntriesFromBoardColumns() {
        return getBoardColumnObjects().flatMap((column) => {
            const years = String(column?.years?.text || '')
                .split(/\r?\n/)
                .map((line) => line.trim())
                .filter(Boolean);
            const names = String(column?.names?.text || '')
                .split(/\r?\n/)
                .map((line) => line.trim())
                .filter(Boolean);
            const total = Math.max(years.length, names.length);
            const entries = [];

            for (let index = 0; index < total; index += 1) {
                const year = years[index] || '';
                const name = names[index] || '';

                if (/^\d{4}$/.test(year) && name) {
                    entries.push({ year, name });
                }
            }

            return entries;
        });
    }

    function normalizeWinnerEntry(entry) {
        if (!entry || typeof entry !== 'object') {
            return null;
        }

        const year = String(entry.year || '').trim();
        const name = String(entry.name || '').trim();
        const award = String(entry.award || '').trim();
        const category = String(entry.category || '').trim();

        if (!/^\d{4}$/.test(year) || name === '') {
            return null;
        }

        return {
            year,
            name,
            award: award || '',
            category: category || '',
        };
    }

    function distributeEntriesAcrossColumns(entries = [], columnCount = 3) {
        const normalizedEntries = entries
            .map((entry) => normalizeWinnerEntry(entry))
            .filter(Boolean);
        const safeColumnCount = Math.max(1, Math.min(8, Number(columnCount || 3)));
        const baseSize = safeColumnCount > 0
            ? Math.floor(normalizedEntries.length / safeColumnCount)
            : normalizedEntries.length;
        const remainder = safeColumnCount > 0
            ? normalizedEntries.length % safeColumnCount
            : 0;
        const chunks = [];
        let offset = 0;

        for (let index = 0; index < safeColumnCount; index += 1) {
            const chunkSize = baseSize + (index < remainder ? 1 : 0);
            chunks.push(normalizedEntries.slice(offset, offset + chunkSize));
            offset += chunkSize;
        }

        return chunks;
    }

    function computeWinnerColumnBoxes(boardBounds, columnCount = 3) {
        if (!boardBounds) {
            return [];
        }

        const safeColumnCount = Math.max(1, Math.min(8, Number(columnCount || 3)));
        const metrics = getAiHonourBoardLayoutMetrics(boardBounds, safeColumnCount);
        const layout = buildAiBoardLayout(boardBounds, safeColumnCount, {
            estimatedEntryCount: 0,
        });
        const contentTop = Math.max(
            layout.contentTop,
            layout.titleStartY + layout.titleToContentGap,
        );
        const contentBottom = Math.max(contentTop + 120, layout.contentBottom);
        const columnWidth = layout.columnWidth || metrics.columnWidth;
        const gutter = layout.columnGutter || metrics.gutter;
        const left = boardBounds.left + metrics.outerMarginX;

        return Array.from({ length: safeColumnCount }, (_, index) => ({
            index: index + 1,
            left: left + (index * (columnWidth + gutter)),
            top: contentTop,
            width: columnWidth,
            height: Math.max(120, contentBottom - contentTop),
        }));
    }

    function fitWinnerColumnTextObjects(column, columnBox) {
        if (!column || !columnBox || !column.years || !column.names) {
            return false;
        }

        const minFontSize = 12;
        let changed = false;

        for (let attempt = 0; attempt < 10; attempt += 1) {
            const yearsBounds = measureAiTextObjectBounds(column.years);
            const namesBounds = measureAiTextObjectBounds(column.names);
            const bottom = Math.max(
                Number(yearsBounds?.bottom || 0),
                Number(namesBounds?.bottom || 0),
            );

            if (bottom <= (columnBox.top + columnBox.height)) {
                break;
            }

            const currentYearSize = Number(column.years.fontSize || 0);
            const currentNameSize = Number(column.names.fontSize || 0);
            const nextFontSize = Math.max(
                minFontSize,
                Math.min(currentYearSize || 0, currentNameSize || 0) - 1,
            );

            if (nextFontSize >= currentYearSize && nextFontSize >= currentNameSize) {
                break;
            }

            column.years.set('fontSize', nextFontSize);
            column.names.set('fontSize', nextFontSize);
            changed = true;
        }

        if (changed) {
            refreshTextObjectLayout(column.years);
            refreshTextObjectLayout(column.names);
            updateObjectCoords(column.years);
            updateObjectCoords(column.names);
        }

        return changed;
    }

    function sortWinnerColumnsByHeading(columns = []) {
        return [...columns].sort((left, right) => {
            const leftRange = parseColumnHeadingRange(left);
            const rightRange = parseColumnHeadingRange(right);

            if (leftRange && rightRange && leftRange.start !== rightRange.start) {
                return leftRange.start - rightRange.start;
            }

            if (leftRange && !rightRange) {
                return -1;
            }

            if (!leftRange && rightRange) {
                return 1;
            }

            return Number(left?.index || 0) - Number(right?.index || 0);
        });
    }

    function getWinnerColumnGroups(entries = [], preferredColumn = null) {
        const columns = sortWinnerColumnsByHeading(getBoardColumnObjects());
        const normalizedEntries = entries
            .map((entry) => normalizeWinnerEntry(entry))
            .filter(Boolean);

        if (!normalizedEntries.length) {
            return [];
        }

        if (Number.isFinite(Number(preferredColumn)) && Number(preferredColumn) > 0) {
            const matchedColumn = columns.find((column) => column.index === Number(preferredColumn));
            if (matchedColumn) {
                return [{
                    column: matchedColumn,
                    entries: normalizedEntries,
                }];
            }
        }

        if (!columns.length) {
            return normalizedEntries.length ? [{
                column: null,
                entries: normalizedEntries,
            }] : [];
        }

        const distributed = distributeEntriesAcrossColumns(normalizedEntries, columns.length);

        return columns.map((column, index) => ({
            column,
            entries: distributed[index] || [],
        }));
    }

    function removeBoardColumnObjects() {
        if (!canvas) return;

        const targets = canvas
            .getObjects()
            .filter((object) => {
                const key = getAiObjectKey(object);
                const name = String(object?.name || '');
                return (
                    /^column-heading-\d+$/i.test(key) ||
                    /^years-column-\d+$/i.test(key) ||
                    /^names-column-\d+$/i.test(key) ||
                    /^column-divider-\d+$/i.test(key) ||
                    /^column-heading-\d+$/i.test(name) ||
                    /^years-column-\d+$/i.test(name) ||
                    /^names-column-\d+$/i.test(name) ||
                    /^column-divider-\d+$/i.test(name)
                );
            });

        targets.forEach((object) => canvas.remove(object));
    }

    function parseColumnHeadingRange(column) {
        const headingText = String(column?.heading?.text || '').trim();
        const match = headingText.match(/(19\d{2}|20\d{2})\s*[-–—]\s*(19\d{2}|20\d{2})/);
        if (!match) return null;
        return {
            start: Number(match[1]),
            end: Number(match[2]),
        };
    }

    function appendUniqueLine(textValue, nextValue) {
        const existing = String(textValue || '')
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean);
        const candidate = String(nextValue || '').trim();
        if (!candidate) return existing.join('\n');
        if (!existing.some((line) => line.toLowerCase() === candidate.toLowerCase())) {
            existing.push(candidate);
        }
        return existing.join('\n');
    }

    function formatWinnerRowText(entry) {
        const year = String(entry?.year || '').trim();
        const name = String(entry?.name || '').trim();
        const award = String(entry?.award || '').trim();
        const category = String(entry?.category || '').trim();

        const parts = [];

        if (year) {
            parts.push(year);
        }

        if (name) {
            parts.push(name);
        }

        if (award) {
            parts.push(award);
        } else if (category) {
            parts.push(category);
        }

        return parts.length ? parts.join(' — ') : 'Winner Name';
    }

    function createAiWinnerListBlock(entries = [], options = {}, warnings = [], layout = null) {
        if (!canvas || !window.fabric || !entries.length) return false;

        const boardBounds = getBoardRenderBounds() || {
            left: 60,
            top: 60,
            width: canvas ? canvas.getWidth() - 120 : 1800,
            height: canvas ? canvas.getHeight() - 120 : 960,
        };
        const metrics = getAiHonourBoardLayoutMetrics(boardBounds, 1);
        const boardLayout = layout || buildAiBoardLayout(boardBounds, 1, {
            estimatedEntryCount: entries.length,
        });
        const rowCount = Math.min(entries.length, 12);
        const availableBodyHeight = Math.max(
            140,
            boardLayout.contentBottom - boardLayout.titleStartY,
        );
        const estimatedRowGap = rowCount > 0
            ? Math.floor(availableBodyHeight / (rowCount + 1.15))
            : metrics.rowGap;
        const minimumRowGap = Math.max(24, Math.round(metrics.bodyFont * 1.5));
        const effectiveRowGap = Math.max(
            minimumRowGap,
            Math.min(estimatedRowGap, Math.round(boardBounds.height * 0.06)),
        );
        const effectiveBodyFont = Math.max(
            14,
            Math.min(metrics.bodyFont, Math.round(Math.min(metrics.bodyFont, effectiveRowGap / 1.45))),
        );
        const contentWidth = boardLayout.contentWidth;
        const centerX = boardLayout.centerX;
        const titleText = String(options.title || 'Winners').trim() || 'Winners';
        const theme = options.theme || resolveAiBoardThemePalette(options);
        const titleFill = theme?.title || '#2F1B13';
        const bodyFill = theme?.body || '#1F140E';

        createAiTemplateTextObject(
            'winner-block-title',
            titleText,
            {
                fontSize: Math.max(metrics.sectionFont, Math.round(metrics.sectionFont * 1.08)),
                fontWeight: '700',
                align: 'center',
                fill: titleFill,
                lineHeight: 1.1,
            },
            {
                aiRole: 'winner-title',
                aiLayer: 'content',
                semanticType: 'winner-list-title',
                sectionName: 'winners',
                editableByAi: true,
            },
        );

        const titleObject = findPrimaryCanvasObjectByAiTarget('winner-block-title');
        let cursorY = boardLayout.titleStartY;
        if (titleObject) {
            const titleBounds = placeAiCenteredTextObject(
                titleObject,
                centerX,
                cursorY,
                contentWidth * 0.72,
            );
            cursorY = Math.max(
                cursorY,
                titleBounds?.bottom || cursorY,
            ) + boardLayout.titleToContentGap;
        }

        entries.slice(0, rowCount).forEach((entry, index) => {
            createAiTemplateTextObject(
                `winner-row-${index + 1}`,
                formatWinnerRowText(entry),
                {
                    fontSize: effectiveBodyFont,
                    fontWeight: '500',
                    align: 'center',
                    fill: bodyFill,
                    lineHeight: 1.16,
                },
                {
                    aiRole: 'winner-row',
                    aiLayer: 'content',
                    semanticType: 'winner-entry',
                    year: String(entry?.year || ''),
                    rowIndex: index + 1,
                    sectionName: 'winners',
                    editableByAi: true,
                },
            );

            const rowObject = findPrimaryCanvasObjectByAiTarget(`winner-row-${index + 1}`);
            if (rowObject) {
                placeAiCenteredTextObject(
                    rowObject,
                    centerX,
                    cursorY + (index * effectiveRowGap),
                    contentWidth * 0.72,
                );
            }
        });

        canvas.requestRenderAll();
        updateSelectionUI();
        return true;
    }

    function appendEntriesToBoardColumns(entries = [], options = {}, warnings = []) {
        if (!canvas || !entries.length) return false;

        const columns = getBoardColumnObjects();
        if (!columns.length) {
            const created = createAiWinnerListBlock(entries, { title: options.title || 'Winners' }, warnings);
            if (!created) {
                warnings.push('Could not find any board columns to append the new entries into.');
            }
            return created;
        }

        let changed = false;
        const preferredIndex = Number(options.column || 0) || null;
        const groupedEntries = getWinnerColumnGroups(entries, preferredIndex)
            .filter((group) => Array.isArray(group.entries) && group.entries.length);
        const boardBounds = getBoardRenderBounds();
        const columnBoxes = boardBounds ? computeWinnerColumnBoxes(boardBounds, columns.length) : [];

        groupedEntries.forEach(({ column, entries: nextEntries }) => {
            if (!column || !column.years || !column.names || !nextEntries.length) {
                return;
            }

            let nextYears = String(column.years.text || '');
            let nextNames = String(column.names.text || '');

            nextEntries.forEach((entry) => {
                nextYears = appendUniqueLine(nextYears, entry.year);
                nextNames = appendUniqueLine(nextNames, entry.name);
            });

            if (nextYears !== String(column.years.text || '')) {
                column.years.set('text', nextYears);
                refreshTextObjectLayout(column.years);
                updateObjectCoords(column.years);
                changed = true;
            }

            if (nextNames !== String(column.names.text || '')) {
                column.names.set('text', nextNames);
                refreshTextObjectLayout(column.names);
                updateObjectCoords(column.names);
                changed = true;
            }

            const columnBox = columnBoxes[column.index - 1] || null;
            if (fitWinnerColumnTextObjects(column, columnBox)) {
                changed = true;
            }
        });

        if (changed) {
            canvas.requestRenderAll();
            updateSelectionUI();
        }

        return changed;
    }

    async function applyAiAppendBoardEntriesAction(action, warnings) {
        let payload = null;
        try {
            payload = typeof action.value === 'string' ? JSON.parse(action.value) : action.value;
        } catch (error) {
            payload = null;
        }

        const runtimeContext = getAiRuntimeContext();
        const entries = Array.isArray(payload?.entries) && payload.entries.length
            ? payload.entries
            : Array.isArray(runtimeContext?.additionEntries)
                ? runtimeContext.additionEntries
                : [];

        if (!entries.length) {
            warnings.push('Could not find any new names and years to append.');
            return false;
        }

        const appended = appendEntriesToBoardColumns(entries, {
            column: payload?.column || runtimeContext?.explicitColumn || null,
            title: payload?.title || runtimeContext?.winnerTitle || null,
        }, warnings);

        if (!appended) {
            warnings.push('Could not append the new names and years to the existing board columns.');
        }

        return appended;
    }

    function replaceEntriesInBoardColumns(entries = [], options = {}, warnings = []) {
        if (!canvas || !entries.length) return false;

        const columns = getBoardColumnObjects();
        if (!columns.length) {
            warnings.push('Could not find any board columns to replace.');
            return false;
        }

        let changed = false;
        const preferredIndex = Number(options.column || 0) || null;
        const groupedEntries = getWinnerColumnGroups(entries, preferredIndex)
            .filter((group) => Array.isArray(group.entries) && group.entries.length);
        const boardBounds = getBoardRenderBounds();
        const columnBoxes = boardBounds ? computeWinnerColumnBoxes(boardBounds, columns.length) : [];

        groupedEntries.forEach(({ column, entries: nextEntries }) => {
            if (!column || !column.years || !column.names || !nextEntries.length) {
                return;
            }

            const nextYears = nextEntries
                .map((entry) => String(entry.year || '').trim())
                .filter(Boolean)
                .join('\n');
            const nextNames = nextEntries
                .map((entry) => String(entry.name || '').trim())
                .filter(Boolean)
                .join('\n');

            if (nextYears && nextYears !== String(column.years.text || '')) {
                column.years.set('text', nextYears);
                refreshTextObjectLayout(column.years);
                updateObjectCoords(column.years);
                changed = true;
            }

            if (nextNames && nextNames !== String(column.names.text || '')) {
                column.names.set('text', nextNames);
                refreshTextObjectLayout(column.names);
                updateObjectCoords(column.names);
                changed = true;
            }

            const columnBox = columnBoxes[column.index - 1] || null;
            if (fitWinnerColumnTextObjects(column, columnBox)) {
                changed = true;
            }
        });

        if (changed) {
            canvas.requestRenderAll();
            updateSelectionUI();
        }

        return changed;
    }

    function splitAiTextLines(text) {
        return String(text || '')
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean);
    }

    function looksLikeInstructionText(value) {
        const normalized = String(value || '').toLowerCase().trim();
        if (!normalized) return false;

        return (
            /^(remove|delete|clear|keep|change|make|update|preserve|align|distribute|move|rearrange|replace)\b/.test(
                normalized,
            ) ||
            /\b(remove|delete|clear|keep|change|make|update|preserve|align|distribute|move|rearrange|replace)\b.*\b(text|template|board|layout|design|column|columns|winner|winners|title|subtitle|organization|organisation|content)\b/.test(
                normalized,
            )
        );
    }

    function sanitizeAiTextValue(target, value) {
        const text = String(value || '').trim();
        if (text && !looksLikeInstructionText(text)) {
            return text;
        }

        return getAiDefaultTextForTarget(target) || 'Sample Text';
    }

    function joinAiTextLines(lines) {
        return lines.filter(Boolean).join('\n');
    }

    function updateAiTextObjectValue(object, nextText) {
        if (!object) {
            return false;
        }

        const currentText = String(object.text || '');
        const normalizedNextText = String(nextText || '');

        if (currentText === normalizedNextText) {
            return false;
        }

        object.set('text', normalizedNextText);
        refreshTextObjectLayout(object);
        updateObjectCoords(object);
        return true;
    }

    function removeWinnerEntriesFromBoardColumns(years = [], warnings = []) {
        const yearSet = new Set(
            years
                .map((year) => String(year || '').trim())
                .filter((year) => /^\d{4}$/.test(year)),
        );

        if (!yearSet.size) {
            warnings.push('No valid years were provided for deletion.');
            return false;
        }

        const columns = getBoardColumnObjects();
        let changed = false;

        columns.forEach((column) => {
            const yearLines = splitAiTextLines(column?.years?.text || '');
            const nameLines = splitAiTextLines(column?.names?.text || '');
            const nextYears = [];
            const nextNames = [];
            const total = Math.max(yearLines.length, nameLines.length);

            for (let index = 0; index < total; index += 1) {
                const year = String(yearLines[index] || '').trim();
                const name = String(nameLines[index] || '').trim();

                if (yearSet.has(year)) {
                    changed = true;
                    continue;
                }

                if (year) nextYears.push(year);
                if (name) nextNames.push(name);
            }

            if (column?.years && updateAiTextObjectValue(column.years, joinAiTextLines(nextYears))) {
                changed = true;
            }

            if (column?.names && updateAiTextObjectValue(column.names, joinAiTextLines(nextNames))) {
                changed = true;
            }
        });

        if (changed) {
            canvas.requestRenderAll();
            updateSelectionUI();
            return true;
        }

        const index = buildAiObjectIndex();
        const rowObjects = findAiWinnerRowsByYearRange(index, Math.min(...Array.from(yearSet).map(Number)), Math.max(...Array.from(yearSet).map(Number)));
        const removable = rowObjects.filter((object) => yearSet.has(String(object.year || '').trim()) || yearSet.has(String(object.text || '').match(/\b(19\d{2}|20\d{2})\b/)?.[1] || ''));

        if (!removable.length) {
            warnings.push('No matching winner entries were found to delete.');
            return false;
        }

        removable.forEach((object) => {
            if (object) {
                canvas.remove(object);
            }
        });
        canvas.discardActiveObject();
        canvas.requestRenderAll();
        updateSelectionUI();
        return true;
    }

    function updateWinnerEntryInBoardColumns(year, name, warnings = []) {
        const yearValue = String(year || '').trim();
        const nameValue = String(name || '').trim();

        if (!/^\d{4}$/.test(yearValue) || nameValue === '') {
            warnings.push('A valid year and winner name are required.');
            return false;
        }

        const columns = getBoardColumnObjects();
        let changed = false;

        columns.forEach((column) => {
            const yearLines = splitAiTextLines(column?.years?.text || '');
            const nameLines = splitAiTextLines(column?.names?.text || '');
            const total = Math.max(yearLines.length, nameLines.length);
            let updated = false;

            for (let index = 0; index < total; index += 1) {
                if (String(yearLines[index] || '').trim() !== yearValue) {
                    continue;
                }

                nameLines[index] = nameValue;
                updated = true;
                changed = true;
            }

            if (updated && column?.names) {
                updateAiTextObjectValue(column.names, joinAiTextLines(nameLines));
            }
        });

        if (changed) {
            canvas.requestRenderAll();
            updateSelectionUI();
            return true;
        }

        const rowObject = findAiWinnerRowByYear(buildAiObjectIndex(), yearValue);
        if (!rowObject) {
            warnings.push(`No winner entry for ${yearValue} was found to update.`);
            return false;
        }

        const nextText = String(rowObject.text || '').replace(
            new RegExp(`\\b${yearValue}\\b\\s*[-—–]\\s*.*$`),
            `${yearValue} — ${nameValue}`,
        );

        if (nextText === String(rowObject.text || '')) {
            rowObject.set('text', `${yearValue} — ${nameValue}`);
        } else {
            rowObject.set('text', nextText);
        }

        refreshTextObjectLayout(rowObject);
        updateObjectCoords(rowObject);
        canvas.setActiveObject(rowObject);
        canvas.requestRenderAll();
        updateSelectionUI();
        return true;
    }

    async function applyAiReplaceBoardEntriesAction(action, warnings) {
        let payload = null;
        try {
            payload = typeof action.value === 'string' ? JSON.parse(action.value) : action.value;
        } catch (error) {
            payload = null;
        }

        const runtimeContext = getAiRuntimeContext();
        const entries = Array.isArray(payload?.entries) && payload.entries.length
            ? payload.entries
            : Array.isArray(runtimeContext?.additionEntries)
                ? runtimeContext.additionEntries
                : [];

        if (!entries.length) {
            warnings.push('Could not find any new names and years to replace.');
            return false;
        }

        const replaced = replaceEntriesInBoardColumns(entries, {
            column: payload?.column || runtimeContext?.explicitColumn || null,
        }, warnings);

        if (!replaced) {
            warnings.push('Could not replace the names and years on the existing board columns.');
        }

        return replaced;
    }

    async function applyAiRemoveBoardEntriesAction(action, warnings) {
        let payload = null;
        try {
            payload = typeof action.value === 'string' ? JSON.parse(action.value) : action.value;
        } catch (error) {
            payload = null;
        }

        const yearValues = Array.isArray(payload?.years)
            ? payload.years
            : Array.isArray(payload?.entries)
                ? payload.entries.map((entry) => entry?.year)
                : [];

        if (!yearValues.length) {
            warnings.push('No winner years were provided to delete.');
            return false;
        }

        return removeWinnerEntriesFromBoardColumns(yearValues, warnings);
    }

    async function applyAiUpdateBoardEntryAction(action, warnings) {
        let payload = null;
        try {
            payload = typeof action.value === 'string' ? JSON.parse(action.value) : action.value;
        } catch (error) {
            payload = null;
        }

        const yearValue = String(payload?.year || action.year || '').trim();
        const nameValue = String(payload?.name || action.name || '').trim();

        if (!yearValue || !nameValue) {
            warnings.push('A winner year and name are required to update an entry.');
            return false;
        }

        return updateWinnerEntryInBoardColumns(yearValue, nameValue, warnings);
    }

    async function applyAiChangeLayoutColumnsAction(action, warnings) {
        if (!canvas || !window.fabric) return false;

        const boardBounds = getBoardRenderBounds();
        if (!boardBounds) {
            warnings.push('Could not find the current board bounds for the layout update.');
            return false;
        }

        const existingEntries = extractEntriesFromBoardColumns();
        const columnCount = normalizeAiColumnCount(action);
        const promptTextLower = String(promptText || '').toLowerCase();
        const dividerColor = promptTextLower.includes('black') && /divider|dividing line|separator|line/.test(promptTextLower)
            ? '#000000'
            : promptTextLower.includes('gold') && /divider|dividing line|separator|line/.test(promptTextLower)
                ? '#D4AF37'
                : promptTextLower.includes('blue') && /divider|dividing line|separator|line/.test(promptTextLower)
                    ? '#2563EB'
                    : null;

        removeBoardColumnObjects();
        createAiHonourBoardColumns({ ...action, columns: columnCount }, boardBounds);

        if (dividerColor) {
            canvas.getObjects()
                .filter((object) => /^column-divider-\d+$/i.test(String(object?.name || '')))
                .forEach((divider) => {
                    divider.set({ stroke: dividerColor });
                    updateObjectCoords(divider);
                });
        }

        if (existingEntries.length) {
            replaceEntriesInBoardColumns(existingEntries, {
                column: Number(action?.column || 0) || null,
            }, warnings);
        }

        canvas.requestRenderAll();
        updateSelectionUI();
        return true;
    }

    function isEditableTextObject(object) {
        return (
            object &&
            ['i-text', 'textbox', 'text'].includes(String(object.type || ''))
        );
    }

    function isSafeRemovableObject(object) {
        if (!object) return false;
        if (object.boardManaged) return false;

        const role = String(object.editorRole || '');
        const name = String(object.name || '');
        const isRemovableBoardDecoration =
            [
                'board-border-outer',
                'board-border-inner',
                'board-divider',
                'board-rule',
                'pinstripe-border',
            ].includes(role) ||
            [
                'outer-border',
                'inner-border',
                'center-divider',
                'top-band',
            ].includes(name) ||
            /^column-divider-\d+$/i.test(name) ||
            /^line-\d+$/i.test(name);

        return (
            object.userCreated ||
            isRemovableBoardDecoration ||
            [
                'user-text',
                'user-image',
                'user-shape',
                'user-line',
                'printed-logo',
                'vinyl-logo',
            ].includes(role)
        );
    }

    function findCanvasObjectsByAiTarget(target) {
        if (!canvas) return [];

        const canonicalTarget = getAiCanonicalTarget(target);
        const candidates = getAiTargetCandidates(canonicalTarget);
        const index = buildAiObjectIndex();

        const semanticMatches = (() => {
            if (canonicalTarget === 'selected-object') {
                const selectedObject = findAiSelectedObject(index);
                return selectedObject ? [selectedObject] : [];
            }

            if (canonicalTarget === 'winner-names') {
                return findAiNameObjects(index);
            }

            if (canonicalTarget === 'winner-years') {
                return findAiYearObjects(index);
            }

            if (canonicalTarget === 'winner-rows' || canonicalTarget === 'winner-entries') {
                return findAiWinnerRows(index);
            }

            if (canonicalTarget === 'title-main') {
                return findAiTitleObject(index) ? [findAiTitleObject(index)] : [];
            }

            if (canonicalTarget === 'title-sub') {
                return findAiSubtitleObject(index) ? [findAiSubtitleObject(index)] : [];
            }

            if (canonicalTarget === 'footer-copy') {
                return findAiFooterObject(index) ? [findAiFooterObject(index)] : [];
            }

            if (canonicalTarget === 'board-background') {
                return findAiBackgroundObject(index) ? [findAiBackgroundObject(index)] : [];
            }

            if (/^names-column-\d+$/.test(canonicalTarget)) {
                return getIndexedObjects(index.byTarget, [canonicalTarget, canonicalTarget.replace('names-', '')]);
            }

            if (/^years-column-\d+$/.test(canonicalTarget)) {
                return getIndexedObjects(index.byTarget, [canonicalTarget, canonicalTarget.replace('years-', '')]);
            }

            return [];
        })();

        const matchedObjects = semanticMatches.length > 0
            ? semanticMatches
            : canvas
                .getObjects()
                .filter((object) => {
                    const objectKey = getAiObjectKey(object);
                    const objectStableKey = getAiStableObjectTarget(object);
                    const objectMeta = getAiObjectSemanticMeta(object);
                    return (
                        (objectKey && candidates.includes(objectKey)) ||
                        (objectStableKey && candidates.includes(objectStableKey)) ||
                        candidates.includes(objectMeta.aiTarget) ||
                        candidates.includes(objectMeta.aiRole) ||
                        candidates.includes(objectMeta.semanticType)
                    );
                });

        return Array.from(new Set(matchedObjects)).sort((leftObject, rightObject) => {
            const leftKey = getAiObjectKey(leftObject);
            const rightKey = getAiObjectKey(rightObject);
            const primaryTarget = candidates[0];

            return (
                Number(rightKey === primaryTarget) -
                Number(leftKey === primaryTarget) ||
                Number(Boolean(leftObject.aiTarget)) -
                Number(Boolean(rightObject.aiTarget))
            );
        });
    }

    function findLatestUserCreatedShape() {
        if (!canvas) return null;
        const objects = canvas
            .getObjects()
            .filter((object) => object && (object.userCreated || ['user-shape', 'user-line', 'modular-shape', 'printed-logo', 'vinyl-logo'].includes(String(object.editorRole || ''))));
        return objects[objects.length - 1] || null;
    }

    function findPrimaryCanvasObjectByAiTarget(target) {
        const canonicalTarget = getAiCanonicalTarget(target);

        if (canonicalTarget === 'selected-shape' || canonicalTarget === 'active-object') {
            return getActiveObject() || null;
        }

        if (canonicalTarget === 'selected-object') {
            return getSelectionPrimaryObject() || getActiveObject() || null;
        }

        if (canonicalTarget === 'last-shape') {
            return findLatestUserCreatedShape();
        }

        if (canonicalTarget === 'board-border') {
            return findAiBackgroundObject() || findCanvasObjectsByAiTarget('board-background')[0] || findPinstripeBorderObject() || getBoardObjectByRole('board-border-outer') || null;
        }

        if (canonicalTarget === 'title-main') {
            return findAiTitleObject() || findCanvasObjectsByAiTarget(canonicalTarget)[0] || null;
        }

        if (canonicalTarget === 'title-sub') {
            return findAiSubtitleObject() || findCanvasObjectsByAiTarget(canonicalTarget)[0] || null;
        }

        if (canonicalTarget === 'title-organization') {
            return findCanvasObjectsByAiTarget(canonicalTarget)[0] || null;
        }

        if (canonicalTarget === 'footer-copy') {
            return findAiFooterObject() || findCanvasObjectsByAiTarget(canonicalTarget)[0] || null;
        }

        if (canonicalTarget === 'board-background') {
            return findAiBackgroundObject() || findCanvasObjectsByAiTarget(canonicalTarget)[0] || null;
        }

        return findCanvasObjectsByAiTarget(canonicalTarget)[0] || null;
    }

    function getAiZoneBounds(target) {
        const boardBounds = getBoardRenderBounds() || {
            left: 60,
            top: 60,
            width: canvas ? canvas.getWidth() - 120 : 1800,
            height: canvas ? canvas.getHeight() - 120 : 960,
        };
        const contentBounds = getBoardContentBounds() || boardBounds;
        const canonicalTarget = getAiCanonicalTarget(target);

        if (canonicalTarget === 'title-organization') {
            return {
                left: boardBounds.left + boardBounds.width * 0.15,
                top: boardBounds.top + boardBounds.height * 0.03,
                width: boardBounds.width * 0.7,
                height: boardBounds.height * 0.08,
            };
        }

        if (canonicalTarget === 'title-main') {
            return {
                left: boardBounds.left + boardBounds.width * 0.12,
                top: boardBounds.top + boardBounds.height * 0.1,
                width: boardBounds.width * 0.76,
                height: boardBounds.height * 0.12,
            };
        }

        if (canonicalTarget === 'title-sub') {
            return {
                left: boardBounds.left + boardBounds.width * 0.14,
                top: boardBounds.top + boardBounds.height * 0.18,
                width: boardBounds.width * 0.72,
                height: boardBounds.height * 0.08,
            };
        }

        if (canonicalTarget === 'footer' || canonicalTarget === 'footer-copy') {
            return {
                left: boardBounds.left + boardBounds.width * 0.15,
                top: boardBounds.top + boardBounds.height * 0.82,
                width: boardBounds.width * 0.7,
                height: boardBounds.height * 0.08,
            };
        }

        return contentBounds;
    }

    function applyAiTextStyle(object, style = {}, options = {}) {
        if (!object) return;

        if (style.fontSize) {
            object.set('fontSize', Math.max(10, Number(style.fontSize || 10)));
        }
        if (style.fontWeight) {
            object.set('fontWeight', String(style.fontWeight));
        }
        if (style.align) {
            object.set('textAlign', String(style.align));
        }
        if (style.fontFamily) {
            object.set('fontFamily', String(style.fontFamily));
        }
        if (style.fill) {
            object.set('fill', String(style.fill));
        }
        if (style.lineHeight) {
            object.set('lineHeight', Math.max(1, Number(style.lineHeight || 1)));
        }

        if (options.centerWithinBounds) {
            const bounds = options.centerWithinBounds;
            const align = String(style.align || '');
            object.set({
                top: bounds.top + bounds.height / 2,
                originY: 'center',
            });

            if (align === 'left') {
                object.set({
                    left: bounds.left,
                    originX: 'left',
                });
            } else if (align === 'right') {
                object.set({
                    left: bounds.left + bounds.width,
                    originX: 'right',
                });
            } else {
                object.set({
                    left: bounds.left + bounds.width / 2,
                    originX: 'center',
                });
            }
        }

        refreshTextObjectLayout(object);
    }

    function getAiHonourBoardLayoutMetrics(boardBounds, columnCount = 3) {
        const safeColumnCount = Math.max(1, Math.min(8, Number(columnCount || 3)));
        const outerMarginX = clamp(Math.round(boardBounds.width * 0.06), 40, 120);
        const outerMarginY = clamp(Math.round(boardBounds.height * 0.06), 36, 96);
        const baseGutter = clamp(Math.round(boardBounds.width * 0.035), 24, 72);
        const contentWidth = Math.max(0, boardBounds.width - outerMarginX * 2);
        const minColumnWidth = clamp(Math.round(boardBounds.width * 0.14), 180, 300);
        const fittingColumnWidth = safeColumnCount > 0
            ? Math.max(120, Math.floor(contentWidth / safeColumnCount))
            : contentWidth;
        const preferredColumnWidth = Math.min(minColumnWidth, fittingColumnWidth);
        const maxGutter = safeColumnCount > 1
            ? Math.max(16, Math.floor((contentWidth - preferredColumnWidth * safeColumnCount) / (safeColumnCount - 1)))
            : 0;
        const gutter = safeColumnCount > 1 ? Math.max(16, Math.min(baseGutter, maxGutter)) : 0;
        const columnWidth = safeColumnCount > 0
            ? Math.max(120, Math.floor(Math.max(0, contentWidth - gutter * (safeColumnCount - 1)) / safeColumnCount))
            : contentWidth;

        return {
            outerMarginX,
            outerMarginY,
            gutter,
            contentWidth,
            columnWidth,
            titleTop: boardBounds.top + clamp(Math.round(boardBounds.height * 0.08), 50, 120),
            subtitleTop: boardBounds.top + clamp(Math.round(boardBounds.height * 0.15), 86, 180),
            headingTop: boardBounds.top + clamp(Math.round(boardBounds.height * 0.23), 130, 240),
            contentTop: boardBounds.top + clamp(Math.round(boardBounds.height * 0.31), 170, 320),
            lineBottom: boardBounds.top + boardBounds.height - outerMarginY,
            titleFont: clamp(Math.round(boardBounds.width * 0.045), 32, 72),
            sectionFont: clamp(Math.round(boardBounds.width * 0.022), 18, 34),
            bodyFont: clamp(Math.round(boardBounds.width * 0.016), 14, 26),
            rowGap: clamp(Math.round(boardBounds.height * 0.018), 14, 32),
        };
    }

    function isAiPlaceholderTextValue(value) {
        const normalized = String(value || '')
            .trim()
            .toLowerCase()
            .replace(/\s+/g, ' ');

        if (!normalized) {
            return true;
        }

        return (
            [
                'new text',
                'placeholder',
                'placeholder text',
                'optional subtitle',
                'optional sub title',
                'subtitle',
                'subheader',
                'organization',
                'organization name',
                'school',
                'school name',
                'footer',
                'optional footer',
                'winners and achievements',
            ].includes(normalized) ||
            /^optional\s+(subtitle|subheader|organization|footer)$/.test(normalized)
        );
    }

    function isAiCleanupPlaceholderCandidate(object) {
        if (!object) return false;

        const meta = getAiObjectSemanticMeta(object);
        const rawText = String(object.text || object.value || object.label || '');
        const normalizedText = rawText.trim().toLowerCase().replace(/\s+/g, ' ');
        const normalizedTarget = String(
            object.aiTarget || object.name || object.editorRole || '',
        )
            .trim()
            .toLowerCase()
            .replace(/\s+/g, ' ');
        const metadataFlags = [
            object.aiGenerated,
            object.generatedByAi,
            object.placeholder,
            object.sample,
            meta.aiGenerated,
            meta.generatedByAi,
            meta.placeholder,
            meta.sample,
        ].some(Boolean);

        if (metadataFlags && isAiPlaceholderTextValue(normalizedText || normalizedTarget)) {
            return true;
        }

        if (metadataFlags && /\b(sample|placeholder|dummy|test|new text)\b/.test(`${normalizedTarget} ${normalizedText}`)) {
            return true;
        }

        if (['title-sub', 'title-organization', 'footer-copy'].includes(meta.aiTarget) && isAiPlaceholderTextValue(normalizedText)) {
            return true;
        }

        if (/^winner-row-\d+$/.test(meta.aiTarget) && /\b(winner name|award name|sample name|test name)\b/.test(normalizedText)) {
            return true;
        }

        return /\b(new text|optional subtitle|optional subheader|optional school name|optional organization name|sample text|placeholder text|winner name|award name|sample name|test name|placeholder|dummy|test)\b/.test(
            `${normalizedTarget} ${normalizedText}`,
        );
    }

    function findAiCleanupPlaceholderObjects() {
        if (!canvas) return [];

        const index = buildAiObjectIndex();
        const candidates = index.objects.filter((object) => {
            if (!object) return false;
            if (object.aiProtected) return false;
            return isEditableTextObject(object) && isAiCleanupPlaceholderCandidate(object);
        });

        return candidates;
    }

    function measureAiTextObjectBounds(object) {
        if (!object) return null;
        refreshTextObjectLayout(object);
        return getObjectBounds(object, true);
    }

    function placeAiCenteredTextObject(object, centerX, topY, width) {
        if (!object) return null;

        const nextWidth = Math.max(180, Number(width || 0));
        object.set({
            left: centerX,
            top: topY + 1200,
            width: nextWidth,
            originX: 'center',
            originY: 'center',
        });
        refreshTextObjectLayout(object);

        const measured = measureAiTextObjectBounds(object);
        const height = Math.max(
            1,
            Number(measured?.height || 0) ||
            Math.max(1, Math.round(Number(object.fontSize || 24) * 1.25)),
        );

        object.set({
            left: centerX,
            top: topY + (height / 2),
            width: nextWidth,
            originX: 'center',
            originY: 'center',
        });
        refreshTextObjectLayout(object);
        updateObjectCoords(object);

        return measureAiTextObjectBounds(object);
    }

    function placeAiLeftTextObject(object, left, topY, width) {
        if (!object) return null;

        const nextWidth = Math.max(120, Number(width || 0));
        object.set({
            left,
            top: topY,
            width: nextWidth,
            originX: 'left',
            originY: 'top',
        });
        refreshTextObjectLayout(object);
        updateObjectCoords(object);
        return measureAiTextObjectBounds(object);
    }

    function buildAiBoardLayout(boardBounds, columnCount = 3, options = {}) {
        const metrics = getAiHonourBoardLayoutMetrics(boardBounds, columnCount);
        const safeFrame = insetBounds(
            boardBounds,
            metrics.outerMarginX,
            metrics.outerMarginY,
        ) || boardBounds;

        return {
            metrics,
            safeFrame,
            columnCount: Math.max(1, Math.min(8, Number(columnCount || 3))),
            centerX: boardBounds.left + (boardBounds.width / 2),
            titleStartY: safeFrame.top + Math.max(6, Math.round(boardBounds.height * 0.015)),
            titleWidth: Math.round(safeFrame.width * 0.78),
            contentTop: safeFrame.top + Math.max(24, Math.round(boardBounds.height * 0.22)),
            contentLeft: safeFrame.left,
            contentWidth: safeFrame.width,
            contentBottom: safeFrame.top + safeFrame.height,
            titleToContentGap: Math.max(22, Math.round(boardBounds.height * 0.03)),
            titleGap: Math.max(10, Math.round(boardBounds.height * 0.012)),
            sectionGap: Math.max(18, Math.round(boardBounds.height * 0.022)),
            bodyGap: Math.max(12, Math.round(boardBounds.height * 0.016)),
            columnGutter: metrics.gutter,
            columnWidth: metrics.columnWidth,
            estimatedEntryCount: Math.max(0, Number(options.estimatedEntryCount || 0)),
        };
    }

    function createAiTextObject(action) {
        if (!canvas || !window.fabric) return null;

        const canonicalTarget = getAiCanonicalTarget(action.target);
        const bounds = getAiZoneBounds(canonicalTarget);
        const text = sanitizeAiTextValue(canonicalTarget, action.text);
        const textObject = new window.fabric.Textbox(text, {
            left: bounds.left + bounds.width / 2,
            top: bounds.top + bounds.height / 2,
            width: Math.max(180, bounds.width),
            originX: 'center',
            originY: 'center',
            fontFamily: 'Inter',
            fontSize: 34,
            fontWeight: '600',
            fill: '#111111',
            editable: true,
            textAlign: 'center',
            selectionColor: textSelectionTheme.highlight,
            editorRole: 'user-text',
            aiTarget: canonicalTarget,
            name:
                canonicalTarget === 'content'
                    ? 'ai-content-text'
                    : canonicalTarget,
            userCreated: true,
        });

        applyAiTextStyle(textObject, action.style || {}, {
            centerWithinBounds: bounds,
        });
        applyAiSemanticMetadataToObject(textObject, {
            aiTarget: canonicalTarget,
            aiRole: String(action.aiRole || textObject.aiRole || ''),
            aiLayer: String(action.aiLayer || textObject.aiLayer || ''),
            aiProtected: Boolean(action.aiProtected ?? textObject.aiProtected ?? false),
            semanticType: String(action.semanticType || textObject.semanticType || ''),
            year: String(action.year || textObject.year || ''),
            columnIndex: Number(action.columnIndex || textObject.columnIndex || 0) || 0,
            rowIndex: Number(action.rowIndex || textObject.rowIndex || 0) || 0,
            sectionName: String(action.sectionName || textObject.sectionName || ''),
            parentGroupId: String(action.parentGroupId || textObject.parentGroupId || ''),
            editableByAi: Boolean(action.editableByAi ?? textObject.editableByAi ?? true),
            aiGenerated: true,
            generatedByAi: true,
            placeholder: Boolean(action.placeholder ?? isAiPlaceholderTextValue(text)),
            sample: Boolean(action.sample ?? isAiPlaceholderTextValue(text)),
        });
        applySelectionControlThemeToObject(textObject);
        canvas.add(textObject);
        canvas.setActiveObject(textObject);
        textObject.setCoords();

        return textObject;
    }

    function getAiDefaultTextForTarget(target) {
        switch (getAiCanonicalTarget(target)) {
            case 'title-main':
                return 'Title';
            case 'title-sub':
                return 'Subtitle';
            case 'title-organization':
                return 'Organization';
            case 'footer-copy':
                return 'Footer';
            default:
                return 'Sample Text';
        }
    }

    async function applyAiTextAction(action, warnings) {
        const canonicalTarget = getAiCanonicalTarget(action.target);
        const existingObject =
            findPrimaryCanvasObjectByAiTarget(canonicalTarget);
        const preserveExisting = isAiPreserveExistingTextRequest();
        const runtimeContext = getAiRuntimeContext();
        const shouldCreateSeparateTextObject =
            action.type === 'add_text' &&
            existingObject &&
            canonicalTarget !== 'content';

        if (
            isAiColumnDataRequest() &&
            preserveExisting &&
            Array.isArray(runtimeContext?.additionEntries) &&
            runtimeContext.additionEntries.length &&
            (/^content$/.test(canonicalTarget) || /^names-column-\d+$/.test(canonicalTarget) || /^years-column-\d+$/.test(canonicalTarget))
        ) {
            return applyAiAppendBoardEntriesAction({
                type: 'append_board_entries',
                value: JSON.stringify({
                    entries: runtimeContext.additionEntries,
                    column: runtimeContext.explicitColumn || null,
                }),
            }, warnings);
        }

        const textObject =
            shouldCreateSeparateTextObject
                ? createAiTextObject(action)
                : existingObject ||
                  (action.type === 'add_text'
                      ? createAiTextObject({
                          ...action,
                          text: String(action.text || getAiDefaultTextForTarget(canonicalTarget)),
                      })
                      : null);

        if (!textObject) {
            warnings.push(
                `Could not find a text target for "${action.target}".`,
            );
            return false;
        }

        if (
            preserveExisting &&
            action.type === 'add_text' &&
            existingObject &&
            canonicalTarget === 'content'
        ) {
            const nextText = appendUniqueLine(existingObject.text, action.text);
            if (nextText === String(existingObject.text || '')) {
                warnings.push('That text is already present on the board.');
                return false;
            }
            existingObject.set({ text: nextText, aiTarget: canonicalTarget });
            refreshTextObjectLayout(existingObject);
            canvas.setActiveObject(existingObject);
            updateObjectCoords(existingObject);
            updateSelectionUI();
            return true;
        }

        const nextText =
            action.type === 'add_text'
                ? sanitizeAiTextValue(canonicalTarget, action.text)
                : String(action.text || '').trim() || String(textObject.text || '');
        const previousText = String(textObject.text || '');
        const previousFontSize = Number(textObject.fontSize || 0);
        const previousFontWeight = String(textObject.fontWeight || '');
        const previousTextAlign = String(textObject.textAlign || '');
        const previousFill = String(textObject.fill || '');
        const previousFontFamily = String(textObject.fontFamily || '');
        const previousLeft = Number(textObject.left || 0);
        const previousTop = Number(textObject.top || 0);
        const previousOriginX = String(textObject.originX || '');
        const previousOriginY = String(textObject.originY || '');

        textObject.set({
            text: nextText,
            aiTarget: canonicalTarget,
        });
        applyAiTextStyle(textObject, action.style || {}, {
            centerWithinBounds:
                existingObject || canonicalTarget === 'content'
                    ? null
                    : getAiZoneBounds(canonicalTarget),
        });
        canvas.setActiveObject(textObject);
        updateObjectCoords(textObject);
        updateSelectionUI();

        return (
            previousText !== String(textObject.text || '') ||
            previousFontSize !== Number(textObject.fontSize || 0) ||
            previousFontWeight !== String(textObject.fontWeight || '') ||
            previousTextAlign !== String(textObject.textAlign || '') ||
            previousFill !== String(textObject.fill || '') ||
            previousFontFamily !== String(textObject.fontFamily || '') ||
            previousLeft !== Number(textObject.left || 0) ||
            previousTop !== Number(textObject.top || 0) ||
            previousOriginX !== String(textObject.originX || '') ||
            previousOriginY !== String(textObject.originY || '')
        );
    }

    async function applyAiRemoveAction(action, warnings) {
        const object = findPrimaryCanvasObjectByAiTarget(action.target);
        const aiContext = getAiRuntimeContext();
        const cleanupMode = String(aiContext?.operationMode || '').toLowerCase() === 'cleanup_placeholders';

        if (!object) {
            warnings.push(`Could not find "${action.target}" to remove.`);
            return false;
        }

        if (!isSafeRemovableObject(object) && !(cleanupMode && isAiCleanupPlaceholderCandidate(object))) {
            warnings.push(
                `"${action.target}" is a protected board object and was not removed.`,
            );
            return false;
        }

        canvas.remove(object);
        canvas.discardActiveObject();
        canvas.requestRenderAll();
        updateSelectionUI();

        return true;
    }

    async function applyAiCleanupSampleTextAction(action, warnings) {
        if (!canvas) return false;

        const payload = action && typeof action.value === 'object' && action.value !== null
            ? action.value
            : {};
        const explicitTargets = Array.isArray(action.targets)
            ? action.targets
            : Array.isArray(payload.targets)
                ? payload.targets
                : String(action.target || payload.target || '')
                    .split(/[,\n;]/)
                    .map((target) => target.trim())
                    .filter(Boolean);

        const candidateObjects = [];
        const seen = new Set();

        const addCandidate = (object) => {
            if (!object || seen.has(object)) return;
            if (!isEditableTextObject(object)) return;
            if (!isAiCleanupPlaceholderCandidate(object)) return;
            seen.add(object);
            candidateObjects.push(object);
        };

        explicitTargets.forEach((target) => {
            const matches = findCanvasObjectsByAiTarget(target);
            if (matches.length) {
                matches.forEach(addCandidate);
                return;
            }

            const canonical = getAiCanonicalTarget(target);
            if (canonical !== target) {
                findCanvasObjectsByAiTarget(canonical).forEach(addCandidate);
            }
        });

        if (!candidateObjects.length) {
            findAiCleanupPlaceholderObjects().forEach(addCandidate);
        }

        if (!candidateObjects.length) {
            warnings.push('No sample/placeholder text was found to remove.');
            canvas.requestRenderAll();
            updateSelectionUI();
            action.__cleanupRemovedCount = 0;
            return false;
        }

        candidateObjects.forEach((object) => {
            canvas.remove(object);
        });

        canvas.discardActiveObject();
        canvas.requestRenderAll();
        updateSelectionUI();
        action.__cleanupRemovedCount = candidateObjects.length;

        return true;
    }

    async function applyAiMoveAction(action, warnings) {
        const object = findPrimaryCanvasObjectByAiTarget(action.target);

        if (!object) {
            warnings.push(`Could not find "${action.target}" to move.`);
            return false;
        }

        const boardBounds = getBoardRenderBounds() || {
            left: 0,
            top: 0,
            width: canvas.getWidth(),
            height: canvas.getHeight(),
        };
        const objectWidth =
            typeof object.getScaledWidth === 'function'
                ? object.getScaledWidth()
                : Number(object.width || 0);
        const objectHeight =
            typeof object.getScaledHeight === 'function'
                ? object.getScaledHeight()
                : Number(object.height || 0);
        const clampedX = clamp(
            Number(action.position?.x || 0),
            boardBounds.left,
            boardBounds.left + boardBounds.width - objectWidth,
        );
        const clampedY = clamp(
            Number(action.position?.y || 0),
            boardBounds.top,
            boardBounds.top + boardBounds.height - objectHeight,
        );

        object.set({
            left: clampedX,
            top: clampedY,
        });
        canvas.setActiveObject(object);
        updateObjectCoords(object);
        updateSelectionUI();

        return true;
    }

    async function applyAiArrangeLogoAction(action, warnings) {
        if (!canvas) return false;

        const mode = String(action.mode || '').trim().toLowerCase();
        const direction = String(action.direction || '').trim().toLowerCase();
        const logos = getPotentialLogoObjects().filter((object) => {
            const role = String(object.editorRole || '');
            return role === 'printed-logo' || role === 'vinyl-logo';
        });

        if (!logos.length) {
            warnings.push('No logo image was found to arrange.');
            return false;
        }

        const boardBounds = getBoardRenderBounds() || {
            left: 0,
            top: 0,
            width: canvas.getWidth(),
            height: canvas.getHeight(),
        };
        const title = getBoardObjectByRole('title-main') || findPrimaryCanvasObjectByAiTarget('title-main');
        const titleBounds = title ? getObjectBounds(title, true) : null;

        const scaleFactor = direction === 'smaller'
            ? 0.82
            : direction === 'larger'
                ? 1.18
                : 1.0;

        if (mode === 'scale') {
            logos.forEach((logo) => {
                logo.scaleX = Math.max(0.1, Number(logo.scaleX || 1) * scaleFactor);
                logo.scaleY = Math.max(0.1, Number(logo.scaleY || 1) * scaleFactor);
                updateObjectCoords(logo);
            });
            canvas.requestRenderAll();
            saveState();
            updateSelectionUI();
            return true;
        }

        if (mode === 'top_centre' || mode === 'top_of_board') {
            const logo = logos[0];
            const logoBounds = getObjectBounds(logo, true);
            const nextLeft = boardBounds.left + ((boardBounds.width - logoBounds.width) / 2);
            const nextTop = boardBounds.top + 18;
            logo.set({ left: nextLeft, top: nextTop });
            canvas.setActiveObject(logo);
            updateObjectCoords(logo);
            canvas.requestRenderAll();
            saveState();
            updateSelectionUI();
            return true;
        }

        if (mode === 'either_side_of_title') {
            let leftLogo = logos[0];
            let rightLogo = logos[1] || null;

            if (!rightLogo) {
                rightLogo = await new Promise((resolve) => {
                    if (!leftLogo || typeof leftLogo.clone !== 'function') {
                        resolve(null);
                        return;
                    }

                    leftLogo.clone((cloned) => {
                        if (!cloned) {
                            resolve(null);
                            return;
                        }

                        markDuplicatedObjectAsUserCreated(cloned);
                        cloned.set({
                            editorRole: String(leftLogo.editorRole || 'printed-logo'),
                            name: String(leftLogo.name || 'printed-logo'),
                            aiTarget: String(leftLogo.aiTarget || 'logo'),
                            userCreated: true,
                        });
                        canvas.add(cloned);
                        updateObjectCoords(cloned);
                        resolve(cloned);
                    });
                });

                if (!rightLogo) {
                    warnings.push('Could not duplicate the uploaded logo.');
                    return false;
                }
            }

            const leftBounds = getObjectBounds(leftLogo, true);
            const rightBounds = getObjectBounds(rightLogo, true);
            const titleBox = titleBounds || {
                left: boardBounds.left + boardBounds.width / 2,
                top: boardBounds.top + 40,
                width: 0,
                height: 0,
            };
            const logoY = Math.max(boardBounds.top + 18, titleBox.top + (titleBox.height / 2) - Math.max(leftBounds.height, rightBounds.height) / 2);
            const leftX = Math.max(boardBounds.left + 20, titleBox.left - leftBounds.width - 28);
            const rightX = Math.min(
                boardBounds.left + boardBounds.width - rightBounds.width - 20,
                titleBox.left + titleBox.width + 28,
            );

            leftLogo.set({ left: leftX, top: logoY });
            rightLogo.set({ left: rightX, top: logoY });
            canvas.setActiveObject(rightLogo);
            updateObjectCoords(leftLogo);
            updateObjectCoords(rightLogo);
            canvas.requestRenderAll();
            saveState();
            updateSelectionUI();
            return true;
        }

        warnings.push(`Unsupported logo arrangement mode "${mode}".`);
        return false;
    }

    function resolveDividerActionCount(action) {
        const rawCount = action?.count ?? action?.quantity ?? action?.value?.count ?? 1;
        const count = Number(rawCount);

        if (!Number.isFinite(count) || count <= 0) {
            return 1;
        }

        return Math.max(1, Math.min(10, Math.round(count)));
    }

    function resolveDividerActionMode(action, safeOrientation) {
        const placement = action && typeof action === 'object' && action.placement && typeof action.placement === 'object'
            ? action.placement
            : {};
        const mode = String(placement.mode || '').trim().toLowerCase();

        if (['between_columns', 'between_rows', 'after_item', 'before_item', 'under_heading', 'auto'].includes(mode)) {
            return mode;
        }

        if (safeOrientation === 'horizontal') {
            return 'under_heading';
        }

        return 'between_columns';
    }

    function getDividerColumnBoxesForAction(action) {
        const columnObjects = sortWinnerColumnsByHeading(getBoardColumnObjects());
        const boardBounds = getBoardRenderBounds();

        if (!boardBounds || columnObjects.length < 2) {
            return { fromBox: null, toBox: null };
        }

        const boxes = computeWinnerColumnBoxes(boardBounds, columnObjects.length);
        const placement = action && typeof action === 'object' && action.placement && typeof action.placement === 'object'
            ? action.placement
            : {};
        const fromColumn = Number(placement.fromColumn || placement.from_column || 1);
        const toColumn = Number(placement.toColumn || placement.to_column || fromColumn + 1);
        const safeFrom = Number.isFinite(fromColumn) ? Math.max(1, Math.min(columnObjects.length - 1, Math.round(fromColumn))) : 1;
        const safeTo = Number.isFinite(toColumn) ? Math.max(safeFrom + 1, Math.min(columnObjects.length, Math.round(toColumn))) : Math.min(columnObjects.length, safeFrom + 1);

        return {
            fromBox: boxes[safeFrom - 1] || null,
            toBox: boxes[safeTo - 1] || null,
        };
    }

    function resolveDividerLinePlacement(action, safeOrientation, index, totalCount) {
        const contentBounds = getBoardContentBounds() || getBoardRenderBounds() || {
            left: 0,
            top: 0,
            width: canvas?.getWidth?.() || 0,
            height: canvas?.getHeight?.() || 0,
        };
        const placement = action && typeof action === 'object' && action.placement && typeof action.placement === 'object'
            ? action.placement
            : {};
        const mode = resolveDividerActionMode(action, safeOrientation);
        const spread = totalCount > 1
            ? Math.min(18, Math.max(6, Math.round((safeOrientation === 'horizontal' ? contentBounds.height : contentBounds.width) * 0.012)))
            : 0;
        const offset = (index - ((totalCount - 1) / 2)) * spread;

        if (safeOrientation === 'vertical') {
            const dividerLength = Math.max(120, Math.round((contentBounds.height || 0) - 24));
            let left = Math.round((contentBounds.left || 0) + ((contentBounds.width || 0) / 2) + offset);
            let top = Math.round((contentBounds.top || 0) + 12);

            if (mode === 'between_columns') {
                const { fromBox, toBox } = getDividerColumnBoxesForAction(action);
                if (fromBox && toBox) {
                    const fromRight = Number(fromBox.left || 0) + Number(fromBox.width || 0);
                    const toLeft = Number(toBox.left || 0);
                    left = Math.round(((fromRight + toLeft) / 2) + offset);
                    top = Math.round(Number(fromBox.top || contentBounds.top || 0));
                    return {
                        left,
                        top,
                        length: Math.max(120, Math.round(Math.min(Number(fromBox.height || dividerLength), Number(toBox.height || dividerLength)))),
                    };
                }
            }

            return { left, top, length: dividerLength };
        }

        const dividerLength = Math.max(120, Math.round((contentBounds.width || 0) - 24));
        let left = Math.round((contentBounds.left || 0) + 12);
        let top = Math.round((contentBounds.top || 0) + Math.max(24, (contentBounds.height || 0) * 0.12) + offset);

        if (mode === 'under_heading') {
            const headingRule = getBoardObjectByRole('board-rule');
            const headingBounds = getObjectBounds(headingRule, true);
            if (headingBounds) {
                top = Math.round(headingBounds.top + headingBounds.height + 16 + offset);
            }
        } else if ((mode === 'after_item' || mode === 'before_item' || mode === 'between_rows') && filled(placement.targetText)) {
            const target = findCanvasObjectsByAiTarget(normalizeAiTarget(String(placement.targetText), String(placement.targetText)))[0] || null;
            const targetBounds = getObjectBounds(target, true);
            if (targetBounds) {
                if (mode === 'before_item') {
                    top = Math.round(targetBounds.top - 16 + offset);
                } else if (mode === 'between_rows') {
                    top = Math.round(targetBounds.top + targetBounds.height + 16 + offset);
                } else {
                    top = Math.round(targetBounds.top + targetBounds.height + 16 + offset);
                }
            }
        } else if (mode === 'between_rows') {
            const rowObjects = getBoardTextObjects().filter((object) => {
                const target = String(object?.aiTarget || object?.target || object?.name || '').toLowerCase();
                return !/title|subtitle|organization|footer/.test(target);
            });
            if (rowObjects.length >= 2) {
                const ordered = rowObjects
                    .map((object) => ({
                        object,
                        bounds: getObjectBounds(object, true),
                    }))
                    .filter((entry) => entry.bounds)
                    .sort((a, b) => Number(a.bounds.top || 0) - Number(b.bounds.top || 0));
                if (ordered.length >= 2) {
                    const lowerGap = Number(ordered[0].bounds.top || 0) + Number(ordered[0].bounds.height || 0);
                    const upperGap = Number(ordered[1].bounds.top || 0);
                    top = Math.round(((lowerGap + upperGap) / 2) + offset);
                }
            }
        }

        return { left, top, length: dividerLength };
    }

    async function applyAiDividerAction(action) {
        if (!canvas || !window.fabric) return false;

        const count = resolveDividerActionCount(action);
        const safeOrientation = action.orientation === 'horizontal' ? 'horizontal' : 'vertical';

        for (let index = 0; index < count; index += 1) {
            const placement = resolveDividerLinePlacement(action, safeOrientation, index, count);
            const divider = createDividerLineObject({
                orientation: safeOrientation,
                length: placement.length,
                stroke: '#D4B26A',
                strokeWidth: 2,
                name: `ai-divider-${safeOrientation}-${index + 1}`,
                aiTarget: normalizeAiTarget(
                    `divider-${action.target || safeOrientation}-${index + 1}`,
                    'divider',
                ),
                userCreated: true,
            });

            if (!divider) {
                continue;
            }

            divider.set({
                left: placement.left,
                top: placement.top,
                originX: 'left',
                originY: 'top',
            });

            applySelectionControlThemeToObject(divider);
            canvas.add(divider);
            updateObjectCoords(divider);
            canvas.setActiveObject(divider);
        }

        if (count > 0) {
            saveState();
            updateSelectionUI();
        }

        return true;
    }

    async function applyAiBoardTypeAction(action, warnings) {
        const allowedBoardTypes = Object.keys(
            getHonourBoardPrototypeConfig().boardTypes || {},
        );

        if (!allowedBoardTypes.includes(String(action.value || ''))) {
            warnings.push(`Unsupported board type "${action.value}".`);
            return false;
        }

        honourBoardPricingState.boardTypeKey = String(action.value || '');
        honourBoardPricingState.boardStyleKey = '';
        honourBoardPricingState.templateId = '';
        honourBoardPricingState.finishKey = '';
        honourBoardPricingState.extras = {};
        setupHonourBoardPricingPanel({ preserveCurrentSizeKey: true });
        renderTemplateSidebar();

        return true;
    }

    async function applyAiStyleAction(action, warnings) {
        honourBoardPricingState.boardStyleKey = String(action.value || '');
        honourBoardPricingState.finishKey = '';
        setupHonourBoardPricingPanel({ preserveCurrentSizeKey: true });
        renderTemplateSidebar();

        const loaded = await loadBoardVariantForCurrentSelection({
            allowPrototypeFallback: true,
        });

        if (!loaded) {
            warnings.push(
                `Could not find a template for style "${action.value}".`,
            );
            return false;
        }

        return true;
    }

    async function applyAiFinishAction(action, warnings) {
        const pricingData = getPricingData();
        const selectedFinishKey = String(action.value || '').trim();
        const resolvedFinishKey = resolveBoardFinishRawKey(
            selectedFinishKey,
            pricingData,
            selectedFinishKey || honourBoardPricingState.finishKey || '',
        );

        honourBoardPricingState.finishKey = resolvedFinishKey || '';
        const finishSync = syncBoardFinishPricingState({
            finishKey: honourBoardPricingState.finishKey,
            extras: honourBoardPricingState.extras,
            pricingData,
        });
        honourBoardPricingState.finishKey = finishSync.finishKey;
        honourBoardPricingState.extras = finishSync.extras;
        populatePricingSelectorsFromTemplates();
        renderIncludedList();
        renderExtrasList();
        syncPricingSummaryUI();
        syncDeliveryAddressUI();
        const loaded = await loadBoardVariantForCurrentSelection({
            allowPrototypeFallback: true,
        });
        if (!loaded) {
            warnings.push(
                `Could not load a template for finish "${action.value}".`,
            );
            return false;
        }

        return true;
    }

    async function applyAiBoardBackgroundFillAction(action, warnings) {
        if (!canvas) return false;

        replaceBoardBackgroundImagesWithEditableObjects();

        const target =
            getCurrentBoardFinishTarget() ||
            getBoardBackgroundObjects().find((object) => isFillableObject(object)) ||
            null;

        if (!target || !isFillableObject(target)) {
            warnings.push('Select or add a board shape before changing the background fill.');
            return false;
        }

        currentBoardFinishTargetId = ensureBoardFinishTargetId(target);
        target.boardFinishTarget = true;
        target.boardFinishRegisteredAt = target.boardFinishRegisteredAt || Date.now();
        target.editorFollowFinishAppearance = true;
        target.aiTarget = target.aiTarget || 'board-background';
        target.semanticType = target.semanticType || 'board-background';

        const promptText = String(
            action.prompt_text ||
            window.__creativeHonourEditorAiContext?.prompt ||
            '',
        ).toLowerCase();
        const inferredFillMode =
            action.fill_mode ||
            action.mode ||
            (/\bgradient\b/.test(promptText)
                ? 'gradient'
                : /\b(pattern|wood|oak|grain|stain|finish)\b/.test(promptText)
                    ? 'pattern'
                    : /\b(solid|plain|flat)\b/.test(promptText)
                        ? 'solid'
                        : null);
        const theme = resolveAiBoardThemePalette({
            ...action,
            fill_mode: inferredFillMode || action.fill_mode || action.mode || 'solid',
        });
        const fillMode = String(theme.fillMode || inferredFillMode || action.fill_mode || 'solid').trim() || 'solid';
        const fillConfig = {
            mode: fillMode,
            patternPreset: theme.patternPreset,
            patternScale: Number(action.pattern_scale || 1),
            solidColor: theme.solidColor,
            solidOpacity: Number(action.solid_opacity || 100),
            gradientType: theme.gradientType || action.gradient_type || 'linear',
            gradientAngle: Number(action.gradient_angle || theme.gradientAngle || 90) || 90,
            gradientStops: Array.isArray(theme.gradientStops) ? theme.gradientStops : [],
            followFinishAppearance: true,
        };

        applyObjectFillConfig(target, fillConfig, {
            silent: true,
            followFinishAppearance: fillMode === 'pattern',
            markUserCustomized: fillMode !== 'pattern',
        });

        if (fillMode === 'pattern') {
            setBoardFinish(fillConfig.patternPreset, 'ai-fill', {
                target,
                save: false,
                render: true,
            });
        } else {
            syncBoardFinishControls();
            renderIncludedList();
            renderExtrasList();
            syncPricingSummaryUI();
            syncDeliveryAddressUI();
            syncEditorWatermarkOverlay();
        }

        syncAdvancedFillPanel(target);
        canvas.requestRenderAll();
        updateSelectionUI();
        saveState();

        return true;
    }

    async function applyAiSizeAction(action, warnings) {
        const sizes = resolveSizeEntries();

        if (!sizes[String(action.value || '')]) {
            warnings.push(`Unsupported size "${action.value}".`);
            return false;
        }

        honourBoardPricingState.sizeKey = String(action.value || '');
        syncPricingSummaryUI();
        const loaded = await loadBoardVariantForCurrentSelection({
            allowPrototypeFallback: true,
        });
        if (!loaded) {
            warnings.push(`Could not load size "${action.value}".`);
            return false;
        }

        return true;
    }

    async function applyAiToggleExtraAction(action, warnings) {
        const extras = Array.isArray(getPricingData().extras)
            ? getPricingData().extras
            : Object.values(getPricingData().extras || {});
        const extra = extras.find((entry) => entry.key === action.key);

        if (!extra) {
            warnings.push(`Unsupported extra "${action.key}".`);
            return false;
        }

        if (AUTO_DERIVED_OPTIONAL_EXTRA_KEYS.has(action.key)) {
            warnings.push(
                `"${action.key}" is derived from editor content and cannot be toggled directly.`,
            );
            return false;
        }

        if (extra.type === 'quantity') {
            honourBoardPricingState.extras[action.key] =
                action.enabled === false
                    ? 0
                    : Math.max(0, Number(action.quantity || 1));
        } else {
            honourBoardPricingState.extras[action.key] = Boolean(
                action.enabled,
            );
        }

        honourBoardPricingState.extras = getSanitizedExtrasState(
            honourBoardPricingState.extras,
        );
        renderExtrasList();
        const finishSync = syncEditorDrivenOptionalExtras({
            render: action.key === 'pinstripeBorder' || action.key === 'border',
        });
        if (finishSync.finishChanged) {
            const loaded = await loadBoardVariantForCurrentSelection({
                allowPrototypeFallback: true,
            });
            if (!loaded) {
                warnings.push(
                    `Could not load a template after toggling finish "${action.key}".`,
                );
                return false;
            }
        }
        applyBoardFinishAppearance();

        if (action.key === 'border' && action.enabled === false) {
            const background =
                findAiBackgroundObject() ||
                findCanvasObjectsByAiTarget('board-background')[0] ||
                null;
            if (background) {
                background.set('stroke', 'rgba(0, 0, 0, 0)');
                background.set('strokeWidth', 0);
                canvas.requestRenderAll();
            }
        } else if (action.key === 'border' && action.enabled === true) {
            const background =
                findAiBackgroundObject() ||
                findCanvasObjectsByAiTarget('board-background')[0] ||
                null;
            if (background) {
                if (Number(background.strokeWidth || 0) <= 0) {
                    background.set('strokeWidth', 4);
                }
                if (
                    !String(background.stroke || '')
                        .trim() ||
                    String(background.stroke || '').toLowerCase() === 'rgba(0, 0, 0, 0)'
                ) {
                    background.set('stroke', '#6B4B2A');
                }
                canvas.requestRenderAll();
            }
        }

        return true;
    }

    async function applyAiDeliveryOptionAction(action, warnings) {
        const option = getDeliveryOptions().find(
            (entry) => String(entry.id) === String(action.value || ''),
        );

        if (!option) {
            warnings.push(`Unsupported delivery option "${action.value}".`);
            return false;
        }

        honourBoardPricingState.deliveryOptionId = String(option.id);
        syncDeliveryAddressUI();
        syncPricingSummaryUI();
        populateDeliveryOptionSelect();

        return true;
    }

    function getAiPreferredSizeKey(explicitSizeKey = '') {
        const sizes = resolveSizeEntries();
        if (explicitSizeKey && sizes[explicitSizeKey]) {
            return explicitSizeKey;
        }

        return resolvePreferredSizeKey(sizes) || honourBoardPricingState.sizeKey || '';
    }

    function createAiBoardBackgroundObject(profileKey, sizeKey = '', theme = null) {
        if (!canvas || !window.fabric) return null;

        const preferredSizeKey = normalizeBoardSizeKey(sizeKey) || getAiPreferredSizeKey(sizeKey);
        const sizeEntries = resolveSizeEntries();
        const parsed = parseBoardSizeDimensions(preferredSizeKey, sizeEntries[preferredSizeKey]?.label || preferredSizeKey) || { width: 1200, height: 1200 };
        const canvasWidth = canvas.getWidth();
        const canvasHeight = canvas.getHeight();
        const fitWidth = canvasWidth * 0.72;
        const fitHeight = canvasHeight * 0.74;
        const ratio = Math.max(0.4, Number(parsed.width || 1) / Math.max(1, Number(parsed.height || 1)));
        let renderWidth = fitWidth;
        let renderHeight = renderWidth / ratio;
        if (renderHeight > fitHeight) {
            renderHeight = fitHeight;
            renderWidth = renderHeight * ratio;
        }

        const left = (canvasWidth - renderWidth) / 2;
        const top = Math.max(70, (canvasHeight - renderHeight) / 2 - 20);
        const boardPath = getBoardShapePath(profileKey, renderWidth, renderHeight);
        const board = new window.fabric.Path(boardPath, {
            left,
            top,
            originX: 'left',
            originY: 'top',
            fill: getDefaultEditableBoardBackgroundFill(),
            stroke: '#6B4B2A',
            strokeWidth: 4,
            selectable: true,
            evented: true,
            editable: false,
            boardManaged: false,
            editorRole: 'board-background',
            name: 'editable-board-background',
            aiTarget: 'board-background',
            userCreated: false,
            boardSizeKey: preferredSizeKey,
            boardLogicalWidth: Number(parsed.width || 0),
            boardLogicalHeight: Number(parsed.height || 0),
            aiRole: 'background',
            aiLayer: 'background',
            semanticType: 'board-background',
            aiProtected: true,
            editableByAi: false,
        });

        const resolvedTheme = theme || resolveAiBoardThemePalette({});
            const boardFillConfig = resolvedTheme
            ? {
                mode: resolvedTheme.fillMode || 'pattern',
                patternPreset: resolvedTheme.patternPreset || 'light-oak',
                patternScale: 1,
                solidColor: resolvedTheme.solidColor || getDefaultEditableBoardBackgroundFill(),
                gradientType: 'linear',
                gradientAngle: resolvedTheme.gradientAngle || 90,
                gradientStops: resolvedTheme.gradientStops || [],
                followFinishAppearance: true,
            }
            : getDefaultBoardBackgroundFillConfig();

        applyObjectFillConfig(board, boardFillConfig, {
            silent: true,
            followFinishAppearance: true,
        });
        applySelectionControlThemeToObject(board);
        return board;
    }

    function createAiTemplateTextObject(target, text, style = {}, metadata = {}) {
        const created = createAiTextObject({
            target,
            text,
            style,
            ...metadata,
        });

        if (created) {
            created.set({
                userCreated: false,
                name: target,
                aiTarget: target,
            });
            applyAiSemanticMetadataToObject(created, {
                aiTarget: target,
                ...metadata,
            });
        }

        return created;
    }

    function normalizeAiColumnCount(action) {
        const columnCount = Number(action?.columns || action?.column_count || 0);
        if (Number.isFinite(columnCount) && columnCount > 0) {
            return Math.max(1, Math.min(8, Math.round(columnCount)));
        }

        const headingsCount = Array.isArray(action?.headings) ? action.headings.length : 0;
        if (headingsCount > 0) {
            return Math.max(1, Math.min(8, headingsCount));
        }

        const runtimeEntries = getAiRuntimeContext()?.additionEntries;
        if (Array.isArray(runtimeEntries) && runtimeEntries.length > 0) {
            return 3;
        }

        return 3;
    }

    function buildAiColumnHeadingLabels(action, columnCount) {
        const explicitHeadings = Array.isArray(action?.headings)
            ? action.headings.map((heading) => String(heading || '').trim()).filter(Boolean)
            : [];

        if (explicitHeadings.length >= columnCount) {
            return explicitHeadings.slice(0, columnCount);
        }

        const runtimeEntries = Array.isArray(action?.entries) && action.entries.length
            ? action.entries
            : Array.isArray(getAiRuntimeContext()?.additionEntries)
                ? getAiRuntimeContext().additionEntries
                : [];

        const years = Array.from(new Set(
            runtimeEntries
                .map((entry) => String(entry?.year || '').trim())
                .filter((year) => /^\d{4}$/.test(year))
                .sort(),
        ));

        if (!years.length) {
            return Array.from({ length: columnCount }, (_, index) => `Column ${index + 1}`);
        }

        const baseSize = Math.floor(years.length / columnCount);
        const remainder = years.length % columnCount;
        let offset = 0;

        return Array.from({ length: columnCount }, (_, index) => {
            const chunkSize = baseSize + (index < remainder ? 1 : 0);
            const chunk = years.slice(offset, offset + chunkSize);
            offset += chunkSize;
            if (!chunk.length) {
                return `Column ${index + 1}`;
            }
            if (chunk.length === 1) {
                return chunk[0];
            }
            return `${chunk[0]}-${chunk[chunk.length - 1]}`;
        });
    }

    function createAiHonourBoardColumns(action, boardBounds, theme = null, layout = null) {
        if (!canvas || !window.fabric) return [];

        const columnCount = normalizeAiColumnCount(action);
        const labels = buildAiColumnHeadingLabels(action, columnCount);
        const metrics = getAiHonourBoardLayoutMetrics(boardBounds, columnCount);
        const boardLayout = layout || buildAiBoardLayout(boardBounds, columnCount, {
            estimatedEntryCount: Array.isArray(action?.entries) ? action.entries.length : 0,
        });
        const resolvedTheme = theme || resolveAiBoardThemePalette(action);
        const headingFill = resolvedTheme.title || '#2F1B13';
        const bodyFill = resolvedTheme.body || '#1F140E';
        const mutedFill = resolvedTheme.muted || bodyFill;
        const dividerFill = resolvedTheme.divider || '#6B4B2A';
        const paddingX = metrics.outerMarginX;
        const columnWidth = boardLayout.columnWidth || metrics.columnWidth;
        const gutter = boardLayout.columnGutter || metrics.gutter;
        const innerGap = clamp(Math.round(columnWidth * 0.06), 12, 22);
        let yearsWidth = Math.max(96, Math.min(Math.round(columnWidth * 0.34), Math.max(96, columnWidth - 120)));
        let namesWidth = columnWidth - yearsWidth - innerGap;
        if (namesWidth < 110) {
            namesWidth = 110;
            yearsWidth = Math.max(80, columnWidth - innerGap - namesWidth);
        }
        const contentTop = Math.max(
            boardLayout.contentTop || boardLayout.titleStartY,
            boardLayout.titleStartY + boardLayout.titleToContentGap,
        );
        const contentBottom = Math.min(
            boardLayout.contentBottom || (boardBounds.top + boardBounds.height - metrics.outerMarginY),
            boardBounds.top + boardBounds.height - metrics.outerMarginY,
        );
        const headingWidth = columnWidth * 0.9;
        const headingTop = contentTop;
        const bodyTop = contentTop + Math.max(
            18,
            Math.round(boardBounds.height * 0.03),
        );
        const lineBottom = Math.max(bodyTop + 80, contentBottom);

        for (let index = 0; index < columnCount; index += 1) {
            const left = boardBounds.left + paddingX + index * (columnWidth + gutter);
            const centerX = left + columnWidth / 2;
            const heading = labels[index] || `Column ${index + 1}`;
            const dividerX = index < columnCount - 1
                ? left + columnWidth
                : null;

            createAiTemplateTextObject(
                `column-heading-${index + 1}`,
                heading,
                {
                    fontSize: metrics.sectionFont,
                    fontWeight: '700',
                    align: 'center',
                    fill: headingFill,
                    lineHeight: 1.08,
                },
                {
                    aiRole: 'column-heading',
                    aiLayer: 'content',
                    semanticType: 'column-heading',
                    columnIndex: index + 1,
                    sectionName: 'winners',
                    editableByAi: true,
                },
            );

            const headingObject = findPrimaryCanvasObjectByAiTarget(`column-heading-${index + 1}`);
            let headingBounds = null;
            if (headingObject) {
                headingBounds = placeAiCenteredTextObject(
                    headingObject,
                    centerX,
                    headingTop,
                    headingWidth,
                );
            }

            const resolvedBodyTop = Math.max(
                bodyTop,
                (headingBounds?.bottom || headingTop) + boardLayout.bodyGap,
            );

            createAiTemplateTextObject(
                `years-column-${index + 1}`,
                '',
                {
                    fontSize: metrics.bodyFont,
                    fontWeight: '500',
                    align: 'center',
                    fill: mutedFill,
                    lineHeight: 1.14,
                },
                {
                    aiRole: 'winner-year-column',
                    aiLayer: 'content',
                    semanticType: 'winner-column',
                    columnIndex: index + 1,
                    sectionName: 'winners',
                    editableByAi: true,
                },
            );

            const yearsObject = findPrimaryCanvasObjectByAiTarget(`years-column-${index + 1}`);
            if (yearsObject) {
                placeAiLeftTextObject(yearsObject, left, resolvedBodyTop, yearsWidth);
            }

            createAiTemplateTextObject(
                `names-column-${index + 1}`,
                '',
                {
                    fontSize: metrics.bodyFont,
                    fontWeight: '500',
                    align: 'left',
                    fill: bodyFill,
                    lineHeight: 1.14,
                },
                {
                    aiRole: 'winner-name-column',
                    aiLayer: 'content',
                    semanticType: 'winner-column',
                    columnIndex: index + 1,
                    sectionName: 'winners',
                    editableByAi: true,
                },
            );

            const namesObject = findPrimaryCanvasObjectByAiTarget(`names-column-${index + 1}`);
            if (namesObject) {
                placeAiLeftTextObject(
                    namesObject,
                    left + yearsWidth + innerGap,
                    resolvedBodyTop,
                    namesWidth,
                );
            }

            if (dividerX !== null) {
                canvas.add(new window.fabric.Line([
                    dividerX,
                    Math.max(headingBounds?.bottom || headingTop, resolvedBodyTop) + 6,
                    dividerX,
                    lineBottom,
                ], {
                    stroke: dividerFill,
                    strokeWidth: 2.5,
                    editorRole: 'board-divider',
                    name: `column-divider-${index + 1}`,
                    aiTarget: `column-divider-${index + 1}`,
                    userCreated: false,
                    aiRole: 'board-divider',
                    aiLayer: 'content',
                    semanticType: 'board-divider',
                    extraKey: 'dividingLine',
                    extraType: 'quantity',
                    chargeableExtraKey: 'dividingLine',
                    isDividingLine: true,
                    aiProtected: true,
                    editableByAi: false,
                }));
            }
        }

        return [];
    }

    async function applyAiCreateTemplateAction(action, warnings) {
        if (!canvas || !window.fabric) return false;

        const profile = String(action.board_profile || action.value || honourBoardPricingState.boardStyleKey || 'straight-top');
        honourBoardPricingState.boardStyleKey = profile;
        honourBoardPricingState.boardTypeKey = String(action.board_type_key || honourBoardPricingState.boardTypeKey || 'traditional-wooden');
        if (action.finish_key) honourBoardPricingState.finishKey = String(action.finish_key);
        const resolvedSizeKey = getAiPreferredSizeKey(action.size_key || honourBoardPricingState.sizeKey || '');
        if (resolvedSizeKey) {
            honourBoardPricingState.sizeKey = resolvedSizeKey;
        }

        clearCanvasBeforeTemplateLoad();
        resizeCanvasKeepComposition(1920, 1080, true);

        const theme = resolveAiBoardThemePalette(action);
        const board = createAiBoardBackgroundObject(profile, resolvedSizeKey, theme);
        if (!board) {
            warnings.push('Could not create a new board from scratch.');
            return false;
        }

        canvas.add(board);
        board.sendToBack();
        syncPinstripeBorderObject();
        populatePricingSelectorsFromTemplates();

        const boardBounds = getBoardRenderBounds() || {
            left: board.left || 0,
            top: board.top || 0,
            width: typeof board.getScaledWidth === 'function' ? board.getScaledWidth() : Number(board.width || 0),
            height: typeof board.getScaledHeight === 'function' ? board.getScaledHeight() : Number(board.height || 0),
        };
        const columnCount = normalizeAiColumnCount(action);
        const layout = buildAiBoardLayout(boardBounds, columnCount, {
            estimatedEntryCount: Array.isArray(action.entries) ? action.entries.length : 0,
        });
        const metrics = layout.metrics;
        const titleFill = theme.title || '#2F1B13';
        const bodyFill = theme.body || '#1F140E';
        const mutedFill = theme.muted || bodyFill;
        const centerX = layout.centerX;
        const titleWidth = layout.titleWidth;
        let cursorY = layout.titleStartY;
        const titleText = isAiPlaceholderTextValue(action.title)
            ? 'Honour Board'
            : String(action.title || 'Honour Board').trim();
        const organizationText = isAiPlaceholderTextValue(action.organization_name)
            ? ''
            : String(action.organization_name || '').trim();
        const subtitleText = isAiPlaceholderTextValue(action.subtitle)
            ? ''
            : String(action.subtitle || '').trim();

        if (organizationText) {
            createAiTemplateTextObject(
                'title-organization',
                organizationText,
                { fontSize: metrics.sectionFont, fontWeight: '600', align: 'center', fill: bodyFill, lineHeight: 1.12 },
            );
        }
        createAiTemplateTextObject(
            'title-main',
            titleText,
            { fontSize: metrics.titleFont, fontWeight: '700', align: 'center', fill: titleFill, lineHeight: 1.08 },
        );
        if (subtitleText) {
            createAiTemplateTextObject(
                'title-sub',
                subtitleText,
                { fontSize: Math.max(metrics.bodyFont, Math.round(metrics.sectionFont * 0.84)), fontWeight: '400', align: 'center', fill: bodyFill, lineHeight: 1.12 },
            );
        }

        const organizationObject = findPrimaryCanvasObjectByAiTarget('title-organization');
        if (organizationObject) {
            const organizationBounds = placeAiCenteredTextObject(
                organizationObject,
                centerX,
                cursorY,
                titleWidth,
            );
            cursorY = Math.max(cursorY, organizationBounds?.bottom || cursorY) + layout.titleGap;
        }

        const titleObject = findPrimaryCanvasObjectByAiTarget('title-main');
        if (titleObject) {
            const titleBounds = placeAiCenteredTextObject(
                titleObject,
                centerX,
                cursorY,
                Math.max(titleWidth, Math.round(boardBounds.width * 0.74)),
            );
            cursorY = Math.max(cursorY, titleBounds?.bottom || cursorY) + layout.titleGap;
        }

        const subtitleObject = findPrimaryCanvasObjectByAiTarget('title-sub');
        if (subtitleObject) {
            const subtitleBounds = placeAiCenteredTextObject(
                subtitleObject,
                centerX,
                cursorY,
                titleWidth,
            );
            cursorY = Math.max(cursorY, subtitleBounds?.bottom || cursorY) + layout.titleToContentGap;
        }

        layout.contentTop = Math.max(layout.contentTop, cursorY + layout.sectionGap);
        createAiHonourBoardColumns(action, boardBounds, theme, layout);
        if (Array.isArray(action.entries) && action.entries.length) {
            appendEntriesToBoardColumns(action.entries, {
                column: Number(action.column || 0) || null,
            }, warnings);
        }
        canvas.setActiveObject(board);
        if (typeof board.setCoords === 'function') {
            board.setCoords();
        }

        applySelectedBoardSize({ fitViewport: true });
        applyBoardFinishAppearance();
        canvas.requestRenderAll();
        updateSelectionUI();
        syncPricingSummaryUI();
        renderIncludedList();
        renderExtrasList();
        return true;
    }

    function replaceCanvasObjectPreservingStack(sourceObject, replacementObject) {
        if (!canvas || !sourceObject || !replacementObject) return replacementObject;

        const objects = canvas.getObjects();
        const objectIndex = objects.indexOf(sourceObject);
        canvas.remove(sourceObject);
        if (objectIndex >= 0 && typeof canvas.insertAt === 'function') {
            canvas.insertAt(replacementObject, objectIndex, false);
        } else {
            canvas.add(replacementObject);
        }

        if (typeof replacementObject.setCoords === 'function') {
            replacementObject.setCoords();
        }

        return replacementObject;
    }

    function refreshBoardObjectFillGeometry(object, options = {}) {
        if (!object || !isFillableObject(object)) return object;

        applyObjectFillConfig(object, getObjectFillConfig(object), {
            silent: options.silent !== false,
            followFinishAppearance: object.editorFollowFinishAppearance !== false,
        });

        return object;
    }

    function rebuildEditableBoardBackgroundPathObject(object, options = {}) {
        if (!canvas || !window.fabric || !object) return null;

        const bounds = options.bounds || getObjectBounds(object, true);
        if (!bounds || !bounds.width || !bounds.height) return null;
        const fillConfig = getObjectFillConfig(object);

        const profileKey =
            String(
                options.profileKey ||
                object.boardStyleKey ||
                honourBoardPricingState.boardStyleKey ||
                'straight-top',
            );
        const path = getBoardShapePath(profileKey, bounds.width, bounds.height);
        const replacement = new window.fabric.Path(path, {
            left: bounds.left,
            top: bounds.top,
            originX: 'left',
            originY: 'top',
            fill: object.fill || getDefaultEditableBoardBackgroundFill(),
            stroke: object.stroke || '#6B4B2A',
            strokeWidth: Number(object.strokeWidth || 0),
            selectable: object.selectable !== false,
            evented: object.evented !== false,
            editable: object.editable !== false,
            boardManaged: Boolean(object.boardManaged),
            editorRole: String(object.editorRole || 'board-background'),
            name: String(object.name || 'editable-board-background'),
            aiTarget: String(object.aiTarget || 'board-background'),
            userCreated: Boolean(object.userCreated),
            opacity: Number(object.opacity ?? 1),
            angle: Number(object.angle || 0),
            flipX: Boolean(object.flipX),
            flipY: Boolean(object.flipY),
            editorFollowFinishAppearance:
                object.editorFollowFinishAppearance !== false,
        });

        replacement.set({
            boardStyleKey: profileKey,
            boardSizeKey:
                options.boardSizeKey ||
                object.boardSizeKey ||
                honourBoardPricingState.sizeKey ||
                '',
            boardLogicalWidth:
                Number(options.boardLogicalWidth || object.boardLogicalWidth || 0) || 0,
            boardLogicalHeight:
                Number(options.boardLogicalHeight || object.boardLogicalHeight || 0) || 0,
        });

        applyObjectFillConfig(replacement, fillConfig, {
            silent: true,
            followFinishAppearance:
                options.followFinishAppearance ?? object.editorFollowFinishAppearance !== false,
        });
        return replaceCanvasObjectPreservingStack(object, replacement);
    }

    function replacePathLikeObject(object, profileKey) {
        if (!object) return null;
        const fillConfig = getObjectFillConfig(object);

        if (
            String(object.type || '') === 'path' &&
            isEditableBoardBackgroundObject(object)
        ) {
            return rebuildEditableBoardBackgroundPathObject(object, {
                profileKey,
            });
        }

        if (!canvas || !window.fabric) return null;
        const bounds = getObjectBounds(object, true);
        if (!bounds) return null;
        const path = getBoardShapePath(profileKey, bounds.width, bounds.height);
        const replacement = new window.fabric.Path(path, {
            left: bounds.left,
            top: bounds.top,
            originX: 'left',
            originY: 'top',
            fill: object.fill || getDefaultEditableBoardBackgroundFill(),
            stroke: object.stroke || '#6B4B2A',
            strokeWidth: Number(object.strokeWidth || 0),
            selectable: object.selectable !== false,
            evented: object.evented !== false,
            editable: object.editable !== false,
            boardManaged: Boolean(object.boardManaged),
            editorRole: String(object.editorRole || 'board-background'),
            name: String(object.name || 'editable-board-background'),
            aiTarget: String(object.aiTarget || 'board-background'),
            userCreated: Boolean(object.userCreated),
            opacity: Number(object.opacity ?? 1),
            editorFollowFinishAppearance: object.editorFollowFinishAppearance !== false,
        });

        applyObjectFillConfig(replacement, fillConfig, {
            silent: true,
            followFinishAppearance: object.editorFollowFinishAppearance !== false,
        });
        return replaceCanvasObjectPreservingStack(object, replacement);
    }

    async function applyAiBoardProfileAction(action, warnings) {
        if (!canvas) return false;
        honourBoardPricingState.boardStyleKey = String(action.value || action.board_profile || honourBoardPricingState.boardStyleKey || 'straight-top');
        replaceBoardBackgroundImagesWithEditableObjects();
        const boardObjects = getBoardBackgroundObjects();
        if (!boardObjects.length) {
            return applyAiCreateTemplateAction({ board_profile: honourBoardPricingState.boardStyleKey }, warnings);
        }
        boardObjects.forEach((object) => {
            if (['path', 'rect', 'polygon', 'image'].includes(String(object.type || ''))) {
                replacePathLikeObject(object, honourBoardPricingState.boardStyleKey);
            }
        });
        syncPinstripeBorderObject();
        applyBoardFinishAppearance();
        canvas.requestRenderAll();
        updateSelectionUI();
        return true;
    }

    function createAiShapeObject(action) {
        if (!canvas || !window.fabric) return null;
        const fillHex = normalizeHex(action.fill || '#D4B26A') || '#D4B26A';
        const strokeHex = normalizeHex(action.stroke || '#6B4B2A') || '#6B4B2A';
        const fill = rgbaFromHex(fillHex, Number(action.opacity || 100));
        const stroke = rgbaFromHex(strokeHex, 100);
        const strokeWidth = Number(action.stroke_width || 3);
        const radius = Number(action.radius || 0);
        const width = Number(action.width || 260);
        const height = Number(action.height || 180);
        let object = null;

        if (action.shape_type === 'rect') {
            object = new window.fabric.Rect({ width, height, fill, stroke, strokeWidth, rx: radius, ry: radius, editorRole: 'user-shape', name: 'user-shape-rect', userCreated: true });
        } else if (action.shape_type === 'circle') {
            object = new window.fabric.Circle({ radius: Math.max(20, Math.round(Math.min(width, height) / 2)), fill, stroke, strokeWidth, editorRole: 'user-shape', name: 'user-shape-circle', userCreated: true });
        } else if (action.shape_type === 'triangle') {
            object = new window.fabric.Triangle({ width, height, fill, stroke, strokeWidth, editorRole: 'user-shape', name: 'user-shape-triangle', userCreated: true });
        } else if (action.shape_type === 'trapezoid') {
            object = new window.fabric.Polygon([{ x: 40, y: 0 }, { x: width - 40, y: 0 }, { x: width, y: height }, { x: 0, y: height }], { fill, stroke, strokeWidth, editorRole: 'user-shape', name: 'user-shape-trapezoid', userCreated: true });
        } else if (action.shape_type === 'gable-panel') {
            object = new window.fabric.Path(getGablePanelPath(width, height), { fill, stroke, strokeWidth, editorRole: 'user-shape', name: 'user-shape-gable-panel', userCreated: true });
        } else if (action.shape_type === 'hill-panel') {
            object = new window.fabric.Path(getHillPanelPath(width, height), { fill, stroke, strokeWidth, editorRole: 'user-shape', name: 'user-shape-hill-panel', userCreated: true });
        } else if (action.shape_type === 'line') {
            object = new window.fabric.Line([0, 0, 0, height], { stroke, strokeWidth: Math.max(1, strokeWidth), editorRole: 'user-line', name: 'user-line', userCreated: true, extraKey: 'dividingLine', extraType: 'quantity', chargeableExtraKey: 'dividingLine', isDividingLine: true, semanticType: 'board-divider' });
        } else if (action.shape_type === 'modular-shape') {
            object = createModularShape(fill, stroke, strokeWidth);
            if (radius > 0) {
                applyModularShapePreset(object, 'rectangle');
            }
        }

        if (object) {
            const canonicalTarget = getAiCanonicalTarget(action.target || 'last-shape');
            object.aiTarget = normalizeAiTarget(action.target || `shape-${Date.now()}`, canonicalTarget);
            object.name = action.target ? normalizeAiTarget(action.target, object.name || 'shape-object') : object.name;
            applyAiSemanticMetadataToObject(object, {
                aiTarget: object.aiTarget,
                aiRole: String(action.aiRole || object.aiRole || 'user-shape'),
                aiLayer: String(action.aiLayer || object.aiLayer || 'content'),
                semanticType: String(action.semanticType || object.semanticType || 'user-shape'),
                aiProtected: Boolean(action.aiProtected ?? object.aiProtected ?? false),
                editableByAi: Boolean(action.editableByAi ?? object.editableByAi ?? true),
            });
            if (isFillableObject(object)) {
                applyObjectFillConfig(object, {
                    mode: 'solid',
                    solidColor: fillHex,
                    solidOpacity: Number(action.opacity || 100),
                }, { silent: true, followFinishAppearance: false });
            }
        }

        return object;
    }

    async function applyAiAddShapeAction(action, warnings) {
        if (!canvas || !window.fabric) return false;
        const object = createAiShapeObject(action);
        if (!object) {
            warnings.push(`Could not create shape type "${action.shape_type}".`);
            return false;
        }
        const bounds = getAiZoneBounds(action.target || 'content');
        canvas.add(object);
        canvas.centerObject(object);
        const desiredLeft = bounds.left + bounds.width / 2 - (typeof object.getScaledWidth === 'function' ? object.getScaledWidth() / 2 : (object.width || 0) / 2);
        const desiredTop = bounds.top + bounds.height / 2 - (typeof object.getScaledHeight === 'function' ? object.getScaledHeight() / 2 : (object.height || 0) / 2);
        object.set({ left: desiredLeft, top: desiredTop, originX: 'left', originY: 'top' });
        applySelectionControlThemeToObject(object);
        updateObjectCoords(object);
        canvas.setActiveObject(object);
        updateSelectionUI();
        return true;
    }

    async function applyAiVisualStyleAction(action, warnings) {
        const canonicalTarget = getAiCanonicalTarget(action.target);
        const objects = canonicalTarget === 'board-border'
            ? [findPrimaryCanvasObjectByAiTarget(canonicalTarget)].filter(Boolean)
            : findCanvasObjectsByAiTarget(canonicalTarget);
        let targetObjects = objects.length > 0 ? objects : [];

        if (!targetObjects.length) {
            warnings.push(`Could not find "${action.target}" to style.`);
            return false;
        }

        let changed = false;

        for (const object of targetObjects) {
            if (!object) continue;

            const isLineLikeTarget =
                String(canonicalTarget || '').includes('divider') ||
                String(canonicalTarget || '').includes('rule') ||
                String(canonicalTarget || '').includes('line') ||
                String(object?.type || '').toLowerCase() === 'line';
            const effectiveType = action.type === 'set_fill' && isLineLikeTarget
                ? 'set_stroke'
                : action.type;

            if (effectiveType === 'set_fill') {
                const nextFill = String(action.value || '').trim();
                if (!nextFill) {
                    warnings.push(`"${action.target}" needs a fill value.`);
                    return false;
                }

                if (
                    isEditableBoardBackgroundObject(object) ||
                    String(canonicalTarget || '').trim() === 'board-background'
                ) {
                    const applied = await applyAiBoardBackgroundFillAction({
                        ...action,
                        target: 'board-background',
                        prompt_text: promptText,
                        value: nextFill,
                        fill_mode: action.fill_mode || action.mode || null,
                        pattern_preset: action.pattern_preset || null,
                        solid_color: action.solid_color || nextFill,
                        gradient_type: action.gradient_type || null,
                        gradient_angle: action.gradient_angle || null,
                        gradient_stops: action.gradient_stops || null,
                        background_base_color: action.background_base_color || nextFill,
                    }, warnings);

                    if (applied) {
                        changed = true;
                        continue;
                    }
                }

                if (isEditableTextObject(object)) {
                    const previousFill = String(object.fill || '');
                    object.set('fill', nextFill);
                    updateObjectCoords(object);
                    changed = previousFill !== String(object.fill || '') || changed;
                    continue;
                }

                if (String(object.type || '') === 'line') {
                    const previousStroke = String(object.stroke || '');
                    object.set(
                        'stroke',
                        rgbaFromHex(
                            nextFill,
                            alphaFromColor(object.stroke || 'rgba(0,0,0,1)'),
                        ),
                    );
                    updateObjectCoords(object);
                    changed = previousStroke !== String(object.stroke || '') || changed;
                    continue;
                }

                if (!isFillableObject(object)) {
                    continue;
                }

                const currentConfig = getObjectFillConfig(object);
                applyObjectFillConfig(object, {
                    mode: 'solid',
                    solidColor: nextFill,
                    solidOpacity: currentConfig.solidOpacity || 100,
                }, { silent: true, followFinishAppearance: false, markUserCustomized: true });
                changed = true;
                continue;
            }

            if (effectiveType === 'set_stroke') {
                object.set('stroke', rgbaFromHex(action.value, alphaFromColor(object.stroke || 'rgba(0,0,0,1)')));
                changed = true;
                continue;
            }

            if (action.type === 'set_stroke_width') {
                const nextStrokeWidth = Number(action.value || 0);
                object.set('strokeWidth', nextStrokeWidth);
                if (
                    nextStrokeWidth === 0 &&
                    (
                        String(object?.editorRole || '') === 'board-background' ||
                        String(object?.aiTarget || '') === 'board-background' ||
                        String(object?.name || '') === 'editable-board-background' ||
                        /border/i.test(String(object?.name || ''))
                    )
                ) {
                    object.set('stroke', 'rgba(0, 0, 0, 0)');
                }
                changed = true;
                continue;
            }

            if (action.type === 'set_opacity') {
                object.set('opacity', clamp(Number(action.value || 100) / 100, 0, 1));
                if (isFillableObject(object)) {
                    const current = getObjectFillConfig(object);
                    if (current.mode === 'solid') {
                        applyObjectFillConfig(object, {
                            ...current,
                            solidOpacity: Number(action.value || 100),
                        }, { silent: true, followFinishAppearance: false, markUserCustomized: true });
                    }
                }
                changed = true;
                continue;
            }

            if (action.type === 'set_radius') {
                if (object.type === 'rect') {
                    object.set({ rx: Number(action.value || 0), ry: Number(action.value || 0) });
                    changed = true;
                }
                continue;
            }
        }

        if (!changed) {
            warnings.push(`Could not apply "${action.type}" to "${action.target}".`);
            return false;
        }

        const primaryObject = targetObjects[0];
        if (primaryObject) {
            updateObjectCoords(primaryObject);
            canvas.setActiveObject(primaryObject);
        }
        canvas.requestRenderAll();
        return true;
    }

    function getAiFabricPatchTextObjects() {
        if (!canvas) return [];

        return canvas.getObjects().filter((object) =>
            object &&
            object.visible !== false &&
            ['i-text', 'textbox', 'text'].includes(String(object.type || '')),
        );
    }

    function resolveAiFabricPatchSelector(selector) {
        if (!selector || typeof selector !== 'object') {
            return [];
        }

        const selectorType = String(selector.type || selector.selector_type || '').trim().toLowerCase();

        if (selectorType === 'all_text') {
            return getAiFabricPatchTextObjects();
        }

        if (selectorType === 'selected_object') {
            const selectedObject = getSelectionPrimaryObject() || getActiveObject();
            return selectedObject ? [selectedObject] : [];
        }

        const target = String(selector.target || selector.value || selector.name || selector.aiTarget || '').trim();
        if (target) {
            return findCanvasObjectsByAiTarget(target);
        }

        return [];
    }

    function applyAiFabricPatchProps(object, props = {}, warnings = []) {
        if (!object || !props || typeof props !== 'object') {
            warnings.push('AI patch props were invalid.');
            return false;
        }

        let changed = false;

        for (const [key, value] of Object.entries(props)) {
            if (key === 'text' && isEditableTextObject(object)) {
                changed = updateAiTextObjectValue(object, String(value ?? '')) || changed;
                continue;
            }

            if (typeof object.set === 'function') {
                object.set(key, value);
            } else {
                object[key] = value;
            }
            changed = true;
        }

        if (changed) {
            if (typeof object.setCoords === 'function') {
                object.setCoords();
            }

            if (isEditableTextObject(object)) {
                refreshTextObjectLayout(object);
            }
        }

        return changed;
    }

    function applyAiFabricPatchSetPropsBySelector(operation, warnings = []) {
        const targetObjects = resolveAiFabricPatchSelector(operation.selector);

        if (!targetObjects.length) {
            warnings.push('AI patch selector did not match any objects.');
            return false;
        }

        let changed = false;
        targetObjects.forEach((targetObject) => {
            changed = applyAiFabricPatchProps(targetObject, operation.props || {}, warnings) || changed;
        });

        return changed;
    }

    function enlivenFabricObjectFromJson(objectJson) {
        return new Promise((resolve, reject) => {
            const fabricUtil = window.fabric?.util;

            if (!fabricUtil || typeof fabricUtil.enlivenObjects !== 'function') {
                reject(new Error('Fabric object creation is unavailable.'));
                return;
            }

            fabricUtil.enlivenObjects([objectJson], (objects) => {
                resolve(Array.isArray(objects) ? objects[0] || null : null);
            });
        });
    }

    async function applyAiFabricPatch(patch = []) {
        const warnings = [];
        let appliedCount = 0;

        if (!canvas) {
            return {
                appliedCount,
                warnings: ['Editor canvas is not ready yet.'],
                ok: false,
            };
        }

        const beforeSnapshot = getAiSessionSnapshot();

        try {
            for (const operation of patch) {
                if (!operation || typeof operation !== 'object') {
                    throw new Error('AI patch operation was invalid.');
                }

                const op = String(operation.op || '').trim();
                if (!op) {
                    throw new Error('AI patch operation type was missing.');
                }

                let applied = false;

                if (op === 'set_props') {
                    const target = String(operation.target || '').trim();
                    const targetObjects = target ? findCanvasObjectsByAiTarget(target) : [];

                    if (!targetObjects.length) {
                        throw new Error(`Could not find object "${target || 'unknown'}" for the patch.`);
                    }

                    targetObjects.forEach((targetObject) => {
                        applied = applyAiFabricPatchProps(targetObject, operation.props || {}, warnings) || applied;
                    });
                } else if (op === 'set_props_by_selector') {
                    applied = applyAiFabricPatchSetPropsBySelector(operation, warnings);
                } else if (op === 'add_object') {
                    const objectJson = operation.object || null;
                    if (!objectJson || typeof objectJson !== 'object') {
                        throw new Error('AI patch add_object operation was missing an object payload.');
                    }

                    const created = await enlivenFabricObjectFromJson(objectJson);
                    if (!created) {
                        throw new Error('Fabric could not create the requested object.');
                    }

                    canvas.add(created);
                    if (typeof created.setCoords === 'function') {
                        created.setCoords();
                    }
                    applied = true;
                } else if (op === 'remove_object') {
                    const target = String(operation.target || '').trim();
                    const targetObjects = target ? findCanvasObjectsByAiTarget(target) : [];

                    if (!targetObjects.length) {
                        throw new Error(`Could not find object "${target || 'unknown'}" to remove.`);
                    }

                    targetObjects.forEach((targetObject) => {
                        canvas.remove(targetObject);
                    });
                    applied = targetObjects.length > 0;
                } else if (op === 'replace_canvas') {
                    if (!operation.canvas_json || typeof operation.canvas_json !== 'object') {
                        throw new Error('AI patch replace_canvas operation was missing canvas JSON.');
                    }

                    const replaced = await replaceAiCanvasJson(operation.canvas_json);
                    if (!replaced) {
                        throw new Error('The canvas replacement could not be applied safely.');
                    }

                    applied = true;
                } else {
                    throw new Error(`Unsupported AI patch operation "${op}".`);
                }

                if (!applied) {
                    throw new Error(`AI patch operation "${op}" could not be applied safely.`);
                }

                appliedCount += 1;
            }

            canvas.requestRenderAll();
            syncEditorDrivenOptionalExtras();
            syncPricingSummaryUI();
            syncEditorWatermarkOverlay();
            updateSelectionUI();
            saveState();

            return {
                appliedCount,
                warnings,
                ok: true,
            };
        } catch (error) {
            console.error('AI patch apply failed:', error);
            warnings.push(
                error instanceof Error && error.message
                    ? error.message
                    : 'The AI patch could not be applied safely.',
            );

            try {
                if (beforeSnapshot && window.__creativeHonourEditorAiBridge?.restoreSessionSnapshot) {
                    await window.__creativeHonourEditorAiBridge.restoreSessionSnapshot(beforeSnapshot);
                }
            } catch (rollbackError) {
                console.error('AI patch rollback failed:', rollbackError);
            }

            return {
                appliedCount: 0,
                warnings: Array.from(new Set(['The board patch could not be applied safely.', ...warnings])),
                ok: false,
            };
        }
    }

    async function applyAiLayerOrderAction(action, warnings) {
        const object = findPrimaryCanvasObjectByAiTarget(action.target);
        if (!object) {
            warnings.push(`Could not find "${action.target}" to reorder.`);
            return false;
        }

        if (action.value === 'front') canvas.bringObjectToFront ? canvas.bringObjectToFront(object) : object.bringToFront();
        else if (action.value === 'back') canvas.sendObjectToBack ? canvas.sendObjectToBack(object) : object.sendToBack();
        else if (action.value === 'forward') canvas.bringObjectForward ? canvas.bringObjectForward(object) : object.bringForward();
        else if (action.value === 'backward') canvas.sendObjectBackwards ? canvas.sendObjectBackwards(object) : object.sendBackwards();
        else return false;

        canvas.requestRenderAll();
        return true;
    }

    async function applyAiReplaceBoardBackgroundAction() {
        if (!canvas) return false;
        replaceBoardBackgroundImagesWithEditableObjects();
        applyBoardFinishAppearance();
        canvas.requestRenderAll();
        return true;
    }

    function shouldAiPreserveBoardTextOnTemplateCreate(action) {
        const ctx = getAiRuntimeContext();
        if (ctx?.preserveExistingText && ctx?.isColumnDataRequest) return true;
        const mode = String(action?.mode || '').toLowerCase();
        return mode === 'preserve' || mode === 'append';
    }

    async function applyAiTemplateCreateRespectingExistingText(action, warnings) {
        const shouldPreserve = shouldAiPreserveBoardTextOnTemplateCreate(action);
        if (!shouldPreserve) {
            return applyAiCreateTemplateAction(action, warnings);
        }

        const existingBoardObjects = getBoardBackgroundObjects();
        if (!existingBoardObjects.length) {
            return applyAiCreateTemplateAction(action, warnings);
        }

        const profileAction = {
            type: 'set_board_profile',
            board_profile: action.board_profile || action.value || honourBoardPricingState.boardStyleKey || 'straight-top',
        };

        let applied = await applyAiBoardProfileAction(profileAction, warnings);

        if (action.finish_key) {
            await applyAiFinishAction({ type: 'set_finish', value: action.finish_key }, warnings);
            applied = true;
        }
        if (action.size_key) {
            await applyAiSizeAction({ type: 'set_size', value: action.size_key }, warnings);
            applied = true;
        }

        const ctx = getAiRuntimeContext();
        if (Array.isArray(action.entries) && action.entries.length) {
            const appended = await applyAiAppendBoardEntriesAction({ type: 'append_board_entries', value: { entries: action.entries, column: action.column || null } }, warnings);
            applied = appended || applied;
        } else if (Array.isArray(ctx?.additionEntries) && ctx.additionEntries.length) {
            const appended = await applyAiAppendBoardEntriesAction({ type: 'append_board_entries', value: { entries: ctx.additionEntries, column: ctx.explicitColumn || action.column || null } }, warnings);
            applied = appended || applied;
        }

        return applied;
    }

    async function applyAiActions(actions = []) {
        const warnings = [];
        let appliedCount = 0;

        if (!canvas) {
            return {
                appliedCount,
                warnings: ['Editor canvas is not ready yet.'],
                ok: false,
            };
        }

        const safeFailureMessage =
            'AI could not confidently apply that request. Please try a more specific instruction.';
        ensureAiSemanticMetadata();
        const beforeSnapshot = getAiSessionSnapshot();
        const aiContext = window.__creativeHonourEditorAiContext || null;
        const operationMode = String(aiContext?.operationMode || '').trim().toLowerCase();
        const promptText = String(aiContext?.prompt || '').toLowerCase();

        const blockedCreateActions = new Set([
            'create_template_from_scratch',
            'create_honour_board',
            'modify_honour_board',
            'replace_board_background_with_shape_system',
            'change_board_theme',
            'change_board_finish',
            'change_board_profile',
            'set_finish',
            'set_size',
        ]);
        const styleActions = new Set([
            'update_text',
            'set_fill',
            'set_stroke',
            'set_stroke_width',
            'set_opacity',
            'set_radius',
            'move_object',
            'set_layer_order',
        ]);
        const contentActions = new Set([
            'append_board_entries',
            'add_text',
            'change_layout_columns',
            'add_dividing_line',
            'arrange_logo',
        ]);
        const shapeActions = new Set([
            'add_shape',
            'add_logo_placeholder',
        ]);

        const normalizedPromptText = String(promptText || '').toLowerCase();
        const explicitCreateOverride = /\b(create|build|design|make|generate)\b.*\b(board|honour board|honor board|template)\b|\bfrom scratch\b|\bnew honour board\b|\bnew honor board\b|\bturn this into\b|\bturn it into\b|\byes please\b|\bgo ahead\b|\bdo it\b|\bgenerate it\b|\bjust generate it\b|\bwhatever looks best\b|\bmake something professional\b|\bneed something for awards\b|\bcreate something for school\b|\buse placeholders\b|\buse dummy names\b|\brebuild\b|\breplace the whole board\b|\bstart over\b|\bcreate a new board\b|\bchange the background\b|\bchange the board finish\b|\bchange the board shape\b/.test(normalizedPromptText);
        const explicitDelete = /\b(delete|remove|clear)\b/.test(promptText);
        const explicitShape = /\b(shape|box|rectangle|rect|circle|line|border|frame)\b/.test(promptText);
        const explicitEntries = /\b(name|names|winner|winners|year|years|award|awards|entry|entries|honour roll|honor roll)\b/.test(promptText);
        const selectionReference = /\b(this|selected|current|that|it)\b/.test(promptText);

        const selectedObjectTarget = String(aiContext?.selectedObject?.aiTarget || aiContext?.selectedObject?.target || '').trim();

        const validateAction = (action) => {
            if (!action || typeof action !== 'object') {
                throw new Error('AI action payload was invalid.');
            }

            const type = String(action.type || '').trim();
            if (!type) {
                throw new Error('AI action type was missing.');
            }

            if (
                blockedCreateActions.has(type) &&
                operationMode !== 'create_new' &&
                !explicitCreateOverride
            ) {
                throw new Error(`Blocked unsafe AI action "${type}".`);
            }

            if (
                shapeActions.has(type) &&
                operationMode !== 'create_new' &&
                !explicitShape &&
                type !== 'add_logo_placeholder'
            ) {
                throw new Error(`Blocked unsafe AI action "${type}".`);
            }

            if (operationMode === 'unknown') {
                throw new Error(safeFailureMessage);
            }

            if (operationMode === 'delete_patch' && !explicitDelete) {
                throw new Error('Delete actions require an explicit delete or remove request.');
            }

            if (
                operationMode === 'content_patch' &&
                type === 'update_text' &&
                !action.target &&
                !(selectedObjectTarget && selectionReference)
            ) {
                throw new Error('Content edits need an explicit target.');
            }

            if (
                operationMode === 'style_existing' &&
                type === 'append_board_entries' &&
                !explicitEntries
            ) {
                throw new Error('Entry actions require an entries request.');
            }

            if (
                (type === 'update_text' || type === 'add_text') &&
                !action.target &&
                !(selectedObjectTarget && selectionReference)
            ) {
                throw new Error('Text actions need an explicit target.');
            }

            if (
                (type === 'set_fill' ||
                    type === 'set_stroke' ||
                    type === 'set_stroke_width' ||
                    type === 'set_opacity' ||
                    type === 'set_radius' ||
                    type === 'move_object' ||
                    type === 'set_layer_order') &&
                !action.target &&
                !(selectedObjectTarget && selectionReference)
            ) {
                throw new Error(`${type} action missing target.`);
            }

            if (
                operationMode === 'style_existing' &&
                type === 'set_layer_order' &&
                !/\b(front|back|forward|backward|bring to front|send to back)\b/.test(promptText)
            ) {
                throw new Error('Layer order changes need an explicit layering request.');
            }

            if (
                operationMode === 'content_patch' &&
                type === 'add_shape' &&
                !explicitShape
            ) {
                throw new Error('Shape actions are blocked for this request.');
            }
        };

        const rollbackBeforeSnapshot = async () => {
            if (beforeSnapshot && window.__creativeHonourEditorAiBridge?.restoreSessionSnapshot) {
                await window.__creativeHonourEditorAiBridge.restoreSessionSnapshot(beforeSnapshot);
            }
        };

        for (const action of actions) {
            let applied = false;

            try {
                validateAction(action);

                if (
                    action.type === 'update_text' ||
                    action.type === 'add_text' ||
                    action.type === 'update_board_text'
                ) {
                    applied = await applyAiTextAction(action, warnings);
                } else if (action.type === 'remove_object') {
                    applied = await applyAiRemoveAction(action, warnings);
                } else if (action.type === 'move_object') {
                    applied = await applyAiMoveAction(action, warnings);
                } else if (action.type === 'arrange_logo') {
                    applied = await applyAiArrangeLogoAction(action, warnings);
                } else if (action.type === 'set_board_type') {
                    applied = await applyAiBoardTypeAction(action, warnings);
                } else if (action.type === 'set_style') {
                    applied = await applyAiStyleAction(action, warnings);
                } else if (action.type === 'set_board_profile') {
                    applied = await applyAiBoardProfileAction(action, warnings);
                } else if (action.type === 'set_finish') {
                    applied = await applyAiFinishAction(action, warnings);
                } else if (action.type === 'set_size') {
                    applied = await applyAiSizeAction(action, warnings);
                } else if (action.type === 'create_template_from_scratch') {
                    applied = await applyAiTemplateCreateRespectingExistingText(action, warnings);
                } else if (action.type === 'create_honour_board') {
                    applied = await applyAiTemplateCreateRespectingExistingText({
                        ...action,
                        mode: action.mode || 'replace',
                    }, warnings);
                } else if (action.type === 'modify_honour_board') {
                    applied = await applyAiTemplateCreateRespectingExistingText({
                        ...action,
                        mode: action.mode || 'preserve',
                    }, warnings);
                } else if (action.type === 'replace_board_background_with_shape_system') {
                    applied = await applyAiReplaceBoardBackgroundAction(action, warnings);
                } else if (action.type === 'toggle_extra') {
                    applied = await applyAiToggleExtraAction(action, warnings);
                } else if (action.type === 'set_delivery_option') {
                    applied = await applyAiDeliveryOptionAction(
                        action,
                        warnings,
                    );
                } else if (action.type === 'add_dividing_line') {
                    applied = await applyAiDividerAction(action, warnings);
                } else if (action.type === 'append_board_entries') {
                    applied = await applyAiAppendBoardEntriesAction(action, warnings);
                } else if (action.type === 'replace_board_entries') {
                    applied = await applyAiReplaceBoardEntriesAction(action, warnings);
                } else if (action.type === 'remove_board_entries') {
                    applied = await applyAiRemoveBoardEntriesAction(action, warnings);
                } else if (action.type === 'cleanup_sample_text' || action.type === 'remove_placeholder_text') {
                    applied = await applyAiCleanupSampleTextAction(action, warnings);
                } else if (action.type === 'update_board_entry') {
                    applied = await applyAiUpdateBoardEntryAction(action, warnings);
                } else if (action.type === 'add_shape') {
                    applied = await applyAiAddShapeAction(action, warnings);
                } else if (action.type === 'add_logo_placeholder') {
                    if (action.mode) {
                        applied = await applyAiArrangeLogoAction(action, warnings);
                    } else {
                        applied = await applyAiAddShapeAction({
                            ...action,
                            shape_type: 'rect',
                            target: action.target || 'printed-logo',
                        }, warnings);
                    }
                } else if (action.type === 'arrange_logo') {
                    applied = await applyAiArrangeLogoAction(action, warnings);
                } else if (['set_fill', 'set_stroke', 'set_stroke_width', 'set_opacity', 'set_radius'].includes(action.type)) {
                    applied = await applyAiVisualStyleAction(action, warnings);
                } else if (action.type === 'set_layer_order') {
                    applied = await applyAiLayerOrderAction(action, warnings);
                } else if (action.type === 'change_layout_columns') {
                    applied = await applyAiChangeLayoutColumnsAction(action, warnings);
                } else if (action.type === 'change_board_profile') {
                    applied = await applyAiBoardProfileAction({ type: 'set_board_profile', value: action.value || action.board_profile }, warnings);
                } else if (action.type === 'change_board_finish') {
                    applied = await applyAiFinishAction({ type: 'set_finish', value: action.value || action.finish_key }, warnings);
                } else if (action.type === 'change_board_theme') {
                    if (action.board_profile || action.value) {
                        applied = await applyAiBoardProfileAction({ type: 'set_board_profile', value: action.board_profile || action.value }, warnings);
                    }
                    if (action.finish_key) {
                        const finishApplied = await applyAiFinishAction({ type: 'set_finish', value: action.finish_key }, warnings);
                        applied = finishApplied || applied;
                    }
                    if (
                        action.fill_mode ||
                        action.pattern_preset ||
                        action.solid_color ||
                        action.gradient_type ||
                        action.gradient_stops ||
                        action.gradient_angle ||
                        action.background_base_color
                    ) {
                        const fillApplied = await applyAiBoardBackgroundFillAction({
                            type: 'set_fill',
                            target: 'board-background',
                            prompt_text: promptText,
                            value:
                                action.solid_color ||
                                action.background_base_color ||
                                action.value ||
                                getDefaultEditableBoardBackgroundFill(),
                            fill_mode: action.fill_mode || action.mode || null,
                            pattern_preset: action.pattern_preset,
                            solid_color: action.solid_color,
                            gradient_type: action.gradient_type,
                            gradient_angle: action.gradient_angle,
                            gradient_stops: action.gradient_stops,
                            background_base_color: action.background_base_color,
                        }, warnings);
                        applied = fillApplied || applied;
                    }
                } else {
                    warnings.push(`Unsupported action type "${action.type}".`);
                }

                if (!applied) {
                    if (
                        (action.type === 'cleanup_sample_text' || action.type === 'remove_placeholder_text') &&
                        Number(action.__cleanupRemovedCount || 0) === 0
                    ) {
                        continue;
                    }

                    throw new Error(`AI action "${action.type}" could not be applied safely.`);
                }

                aiMutationToken += 1;
            } catch (error) {
                console.error('AI action apply failed:', action, error);
                warnings.push(
                    error instanceof Error && error.message
                        ? error.message
                        : `Failed to apply "${action.type}"${action.target ? ` for "${action.target}"` : ''}.`,
                );
                try {
                    await rollbackBeforeSnapshot();
                } catch (rollbackError) {
                    console.error('AI action rollback failed:', rollbackError);
                }

                return {
                    appliedCount: 0,
                    warnings: Array.from(new Set([safeFailureMessage, ...warnings])),
                    ok: false,
                };
            }

            if (applied) {
                appliedCount += 1;
            }
        }

        canvas.requestRenderAll();
        syncEditorDrivenOptionalExtras();
        syncPricingSummaryUI();
        syncEditorWatermarkOverlay();
        updateSelectionUI();
        saveState();
        persistAiPricingSnapshot();
        persistAiSessionSnapshot(getAiSessionSnapshot());
        persistAiActionLog(actions, aiContext);

        if (appliedCount > 0) {
            showStatus(
                `Applied ${appliedCount} AI change${appliedCount === 1 ? '' : 's'}.`,
                'success',
            );
        } else if (warnings.length) {
            showStatus(warnings[0], 'warning', true);
        }

        return {
            appliedCount,
            warnings,
            ok: true,
        };
    }

    function collectAiAvailableFinishKeys() {
        const pricingData = getPricingData() || {};
        const finishKeys = new Set();

        Object.keys(pricingData.finishes || {}).forEach((finishKey) => {
            if (typeof finishKey === 'string' && finishKey.trim() !== '') {
                finishKeys.add(finishKey);
            }
        });

        Object.keys(pricingData.sizes_by_finish || {}).forEach((finishKey) => {
            if (typeof finishKey === 'string' && finishKey.trim() !== '') {
                finishKeys.add(finishKey);
            }
        });

        [
            honourBoardPricingState.finishKey,
            currentPublishedTemplate?.default_finish_key,
            getSelectedTemplatePricing()?.defaultFinishKey,
        ].forEach((finishKey) => {
            if (typeof finishKey === 'string' && finishKey.trim() !== '') {
                finishKeys.add(finishKey);
            }
        });

        return Array.from(finishKeys);
    }

    function buildAiSnapshot() {
        const index = buildAiObjectIndex();
        const availableFinishes = collectAiAvailableFinishKeys();
        const currentTemplateCategory = currentPublishedTemplate?.category || currentPublishedTemplate?.category_slug || '';
        const aiTemplateCategorySlug = String(
            currentPublishedTemplate?.category_slug ||
                currentTemplateCategory ||
                currentTemplateCategorySlug ||
                editorConfig.draftTemplate?.category_slug ||
                '',
        ).trim();
        const isHonourBoardsTemplate = aiTemplateCategorySlug === 'honour-boards';
        const selectedTemplate = currentPublishedTemplate
            ? {
                id: currentPublishedTemplate.id || null,
                name: currentPublishedTemplate.name || '',
                description: currentPublishedTemplate.description || '',
                category_id: currentPublishedTemplate.category_id || null,
                category_slug: String(currentPublishedTemplate.category_slug || currentTemplateCategory || '').trim() || '',
                category_name: String(currentPublishedTemplate.category_name || '').trim() || '',
                category_data: cloneAiSessionData(currentPublishedTemplate.category_data || editorConfig.initialTemplate?.category_data || editorConfig.draftTemplate?.category_data || {}),
                board_type_key: isHonourBoardsTemplate ? honourBoardPricingState.boardTypeKey || '' : null,
                board_style_key: isHonourBoardsTemplate ? honourBoardPricingState.boardStyleKey || '' : null,
                board_size_key: isHonourBoardsTemplate ? honourBoardPricingState.sizeKey || '' : null,
                default_finish_key: isHonourBoardsTemplate ? honourBoardPricingState.finishKey || '' : null,
                variant_size_key: currentPublishedTemplate.variant_size_key || null,
                variant_size_label: currentPublishedTemplate.variant_size_label || null,
                price: typeof currentPublishedTemplate.price === 'number'
                    ? currentPublishedTemplate.price
                    : Number.isFinite(Number(currentPublishedTemplate.price))
                        ? Number(currentPublishedTemplate.price)
                        : null,
                price_on_application: Boolean(currentPublishedTemplate.price_on_application),
            }
            : null;

        return {
            mode: editorConfig.mode || 'slide',
            template_id: resolveActivePersistedTemplateId(),
            selected_template_id: resolveActivePersistedTemplateId(),
            category_id: currentPublishedTemplate?.category_id || editorConfig.draftTemplate?.category_id || null,
            category_slug: aiTemplateCategorySlug,
            category_name: String(currentPublishedTemplate?.category_name || editorConfig.draftTemplate?.category_name || '').trim() || '',
            category_data: cloneAiSessionData(currentPublishedTemplate?.category_data || editorConfig.initialTemplate?.category_data || editorConfig.draftTemplate?.category_data || {}),
            board_type_key: isHonourBoardsTemplate ? honourBoardPricingState.boardTypeKey || '' : null,
            board_style_key: isHonourBoardsTemplate ? honourBoardPricingState.boardStyleKey || '' : null,
            finish_key: isHonourBoardsTemplate ? honourBoardPricingState.finishKey || '' : null,
            size_key: isHonourBoardsTemplate ? honourBoardPricingState.sizeKey || '' : null,
            available_finishes: availableFinishes,
            delivery_option_id: honourBoardPricingState.deliveryOptionId
                ? Number(honourBoardPricingState.deliveryOptionId)
                : null,
            extras: getEffectiveExtrasState(),
            has_logo: getPotentialLogoObjects().length > 0,
            selected_object: getAiSelectedObjectSummary(),
            semantic_objects: getAiSemanticObjectsSummary(),
            object_index_summary: getAiObjectIndexSummary(index),
            text_objects: getAiTextObjectsSummary(),
            shape_objects: getAiShapeObjectsSummary(),
            selected_template: selectedTemplate,
        };
    }

    function cloneAiSessionData(value) {
        if (value == null) return value;

        try {
            if (typeof structuredClone === 'function') {
                return structuredClone(value);
            }
        } catch (_error) {
            // fall back to JSON clone
        }

        return JSON.parse(JSON.stringify(value));
    }

    function getAiSessionSnapshot() {
        if (!canvas) return null;

        ensureAiSemanticMetadata();

        const pricingState = cloneAiSessionData(honourBoardPricingState);
        const aiSnapshot = buildAiSnapshot();

        return {
            ...aiSnapshot,
            canvasJson: saveCanvasAsTemplate(),
            activeTemplateId,
            aiMutationToken,
            pricingState,
            currentPublishedSlide: cloneAiSessionData(currentPublishedSlide),
            currentPublishedTemplate: cloneAiSessionData(currentPublishedTemplate),
        };
    }

    async function restoreAiSessionSnapshot(snapshot) {
        if (!canvas || !snapshot?.canvasJson) {
            return false;
        }

        try {
            clearCanvasBeforeTemplateLoad();

            await loadCanvasJson(canvas, snapshot.canvasJson);

            replaceBoardBackgroundImagesWithEditableObjects();
            ensureTemplateTextLineBaselines(canvas);
            rehydrateAdvancedFills(canvas);
            ensureAiSemanticMetadata();

            activeTemplateId = snapshot.activeTemplateId || null;
            aiMutationToken = Number(snapshot.aiMutationToken || 0) || 0;

            if (snapshot.pricingState && typeof snapshot.pricingState === 'object') {
                honourBoardPricingState.templateId =
                    snapshot.pricingState.templateId || '';
                honourBoardPricingState.boardTypeKey =
                    snapshot.pricingState.boardTypeKey || '';
                honourBoardPricingState.boardStyleKey =
                    snapshot.pricingState.boardStyleKey || '';
                honourBoardPricingState.finishKey =
                    snapshot.pricingState.finishKey || '';
                honourBoardPricingState.sizeKey =
                    snapshot.pricingState.sizeKey || '';
                honourBoardPricingState.extras =
                    snapshot.pricingState.extras || {};
                honourBoardPricingState.deliveryOptionId =
                    snapshot.pricingState.deliveryOptionId || '';
                honourBoardPricingState.customerName =
                    snapshot.pricingState.customerName || '';
                honourBoardPricingState.organizationName =
                    snapshot.pricingState.organizationName || '';
                honourBoardPricingState.email =
                    snapshot.pricingState.email || '';
                honourBoardPricingState.deliveryAddress =
                    snapshot.pricingState.deliveryAddress || '';
            }

            currentPublishedSlide = snapshot.currentPublishedSlide || null;
            currentPublishedTemplate = snapshot.currentPublishedTemplate || null;

            renderTemplateSidebar();
            applySelectionControlTheme({}, { silent: true });
            canvas.renderAll();
            syncCanvasBackgroundField();
            setupHonourBoardPricingPanel();
            applySelectedBoardSize({ fitViewport: true });
            applyBoardFinishAppearance();
            syncEditorWatermarkOverlay();
            syncEditorDrivenOptionalExtras();
            saveState();
            persistAiSessionSnapshot(getAiSessionSnapshot());
            updateSelectionUI();
            updateOrientationButton();
            syncPublishButtonLabel();

            return true;
        } catch (error) {
            console.error('AI session restore failed:', error);
            return false;
        }
    }

    async function replaceAiCanvasJson(canvasJson) {
        if (!canvas || !canvasJson) {
            return false;
        }

        try {
            clearCanvasBeforeTemplateLoad();

            await loadCanvasJson(canvas, canvasJson);

            replaceBoardBackgroundImagesWithEditableObjects();
            ensureTemplateTextLineBaselines(canvas);
            rehydrateAdvancedFills(canvas);
            ensureAiSemanticMetadata();

            canvas.renderAll();
            syncCanvasBackgroundField();
            setupHonourBoardPricingPanel();
            applySelectedBoardSize({ fitViewport: true });
            applyBoardFinishAppearance();
            syncEditorWatermarkOverlay();
            syncEditorDrivenOptionalExtras();
            saveState();
            persistAiSessionSnapshot(getAiSessionSnapshot());
            updateSelectionUI();
            updateOrientationButton();
            syncPublishButtonLabel();

            return true;
        } catch (error) {
            console.error('AI canvas replacement failed:', error);
            return false;
        }
    }

    window.__creativeHonourEditorAiBridge = {
        getSnapshot() {
            return buildAiSnapshot();
        },
        getSessionSnapshot() {
            return getAiSessionSnapshot();
        },
        replaceCanvasJson(canvasJson) {
            return replaceAiCanvasJson(canvasJson);
        },
        restoreSessionSnapshot(snapshot) {
            return restoreAiSessionSnapshot(snapshot);
        },
        applyPatch(patch) {
            return applyAiFabricPatch(patch);
        },
        applyActions(actions) {
            return applyAiActions(actions);
        },
    };

    function getThreePreviewBoardSourceObject() {
        if (!canvas) return null;

        const activeObject =
            typeof canvas.getActiveObject === 'function'
                ? canvas.getActiveObject()
                : null;
        const boardBounds = getBoardRenderBounds();
        const boardArea = boardBounds
            ? Math.max(1, boardBounds.width * boardBounds.height)
            : 0;

        const coversBoardEnough = (object, threshold = 0.5) => {
            if (!object || !boardBounds) return false;
            const rect =
                typeof object.getBoundingRect === 'function'
                    ? object.getBoundingRect(true, true)
                    : null;
            if (!rect || !rect.width || !rect.height) return false;
            return (rect.width * rect.height) / Math.max(1, boardArea) >= threshold;
        };

        if (
            activeObject &&
            (isEditableBoardBackgroundObject(activeObject) ||
                isModularShapeObject(activeObject) ||
                isFillableObject(activeObject))
        ) {
            if (
                isEditableBoardBackgroundObject(activeObject) ||
                isModularShapeObject(activeObject) ||
                coversBoardEnough(activeObject, 0.4)
            ) {
                return activeObject;
            }
        }

        const allObjects = typeof canvas.getObjects === 'function' ? canvas.getObjects() : [];

        const rankedFillables = allObjects
            .filter((object) => {
                if (!object || object.visible === false) return false;
                if (!isFillableObject(object)) return false;
                if (object.boardManaged) return false;
                const role = String(object.editorRole || '');
                const name = String(object.name || '');
                return (
                    isModularShapeObject(object) ||
                    role === 'board-background' ||
                    role === 'board-managed-background' ||
                    name === 'board-background-fill' ||
                    name.includes('editable-board-background') ||
                    object.userCreated ||
                    coversBoardEnough(object, 0.45)
                );
            })
            .sort((a, b) => {
                const aScore = (isModularShapeObject(a) ? 100000000 : 0) + getObjectAreaForThreePreview(a);
                const bScore = (isModularShapeObject(b) ? 100000000 : 0) + getObjectAreaForThreePreview(b);
                return bScore - aScore;
            });

        if (rankedFillables.length) {
            return rankedFillables[0];
        }

        const boardObjects = getBoardBackgroundObjects();
        if (!boardObjects.length) {
            return activeObject && isFillableObject(activeObject)
                ? activeObject
                : null;
        }

        return (
            boardObjects.find((object) => isEditableBoardBackgroundObject(object)) ||
            boardObjects.find((object) => object && object.boardManaged) ||
            boardObjects[0] ||
            activeObject ||
            null
        );
    }

    function buildThreePreviewCaptureBounds(boardObject) {
        if (boardObject && typeof boardObject.getBoundingRect === 'function') {
            const rect = boardObject.getBoundingRect(true, true);
            if (rect && rect.width > 1 && rect.height > 1) {
                return rect;
            }
        }

        if (boardObject) {
            const width = Number(boardObject.width || 0) * Number(boardObject.scaleX || 1);
            const height = Number(boardObject.height || 0) * Number(boardObject.scaleY || 1);
            if (width > 1 && height > 1) {
                return {
                    left: Number(boardObject.left || 0),
                    top: Number(boardObject.top || 0),
                    width,
                    height,
                };
            }
        }

        const boardBounds = getBoardRenderBounds();
        if (boardBounds && boardBounds.width > 1 && boardBounds.height > 1) {
            return boardBounds;
        }

        if (!canvas) return null;

        return {
            left: 0,
            top: 0,
            width: Math.max(1, typeof canvas.getWidth === 'function' ? canvas.getWidth() : 0),
            height: Math.max(1, typeof canvas.getHeight === 'function' ? canvas.getHeight() : 0),
        };
    }

    function serializeThreePreviewShape(boardObject) {
        if (!boardObject) return null;

        const type = String(boardObject.type || '');

        if (type === 'path' && Array.isArray(boardObject.path) && boardObject.path.length) {
            const segments = boardObject.path
                .map((segment) => (Array.isArray(segment) ? [...segment] : null))
                .filter(Boolean);

            const coords = [];
            segments.forEach((segment) => {
                for (let i = 1; i < segment.length; i += 2) {
                    const x = Number(segment[i]);
                    const y = Number(segment[i + 1]);
                    if (Number.isFinite(x) && Number.isFinite(y)) {
                        coords.push({ x, y });
                    }
                }
            });

            if (coords.length) {
                const minX = Math.min(...coords.map((point) => point.x));
                const minY = Math.min(...coords.map((point) => point.y));
                const maxX = Math.max(...coords.map((point) => point.x));
                const maxY = Math.max(...coords.map((point) => point.y));
                return {
                    type: 'path',
                    width: Math.max(1, maxX - minX),
                    height: Math.max(1, maxY - minY),
                    path: segments.map((segment) => {
                        const next = [...segment];
                        for (let i = 1; i < next.length; i += 2) {
                            next[i] = Number(next[i]) - minX;
                            next[i + 1] = Number(next[i + 1]) - minY;
                        }
                        return next;
                    }),
                };
            }
        }

        if (type === 'polygon' && Array.isArray(boardObject.points) && boardObject.points.length) {
            const points = boardObject.points.map((point) => ({
                x: Number(point.x || 0),
                y: Number(point.y || 0),
            }));
            const minX = Math.min(...points.map((point) => point.x));
            const minY = Math.min(...points.map((point) => point.y));
            const maxX = Math.max(...points.map((point) => point.x));
            const maxY = Math.max(...points.map((point) => point.y));

            return {
                type: 'polygon',
                width: Math.max(1, maxX - minX),
                height: Math.max(1, maxY - minY),
                points: points.map((point) => ({
                    x: point.x - minX,
                    y: point.y - minY,
                })),
            };
        }

        const rect =
            typeof boardObject.getBoundingRect === 'function'
                ? boardObject.getBoundingRect(true, true)
                : null;
        const width = Math.max(1, Number(rect?.width || boardObject.width || 0));
        const height = Math.max(1, Number(rect?.height || boardObject.height || 0));

        return {
            type: 'rect',
            width,
            height,
            rx: Number(boardObject.rx || boardObject.radius || 0),
            ry: Number(boardObject.ry || boardObject.radius || 0),
        };
    }

    function buildThreePreviewPalette(boardObject) {
        const fill = String(boardObject?.fill || '').toLowerCase();
        const patternPreset = normalizePatternPreset(boardObject?.editorPatternPreset);
        const finishKey = String(honourBoardPricingState?.finishKey || '').toLowerCase();

        if (patternPreset.includes('dark') || fill.includes('7a5537') || finishKey.includes('dark')) {
            return {
                sideBase: '#6b3f22',
                sideLight: '#8a5431',
                backBase: '#5b341d',
                edgeLine: '#2e1a10',
                sheen: '#f6d7a4',
                roughness: 0.74,
                metalness: 0.03,
                bumpScale: 0.02,
            };
        }

        if (patternPreset.includes('red')) {
            return {
                sideBase: '#8b4b32',
                sideLight: '#ae6848',
                backBase: '#6b3827',
                edgeLine: '#422015',
                sheen: '#ffd7b5',
                roughness: 0.77,
                metalness: 0.02,
                bumpScale: 0.018,
            };
        }

        return {
            sideBase: '#a86e3a',
            sideLight: '#c78b53',
            backBase: '#8c582f',
            edgeLine: '#4f2b16',
            sheen: '#ffe2ad',
            roughness: 0.76,
            metalness: 0.02,
            bumpScale: 0.018,
        };
    }

    function buildThreePreviewMaskPath(context, shapePayload) {
        const type = String(shapePayload?.type || 'rect');
        const width = Math.max(1, Number(shapePayload?.width || 0));
        const height = Math.max(1, Number(shapePayload?.height || 0));

        context.beginPath();

        if (type === 'path' && Array.isArray(shapePayload.path) && shapePayload.path.length) {
            shapePayload.path.forEach((segment) => {
                const command = String(segment?.[0] || '').toUpperCase();
                if (command === 'M') {
                    context.moveTo(Number(segment[1] || 0), Number(segment[2] || 0));
                } else if (command === 'L') {
                    context.lineTo(Number(segment[1] || 0), Number(segment[2] || 0));
                } else if (command === 'Q') {
                    context.quadraticCurveTo(
                        Number(segment[1] || 0),
                        Number(segment[2] || 0),
                        Number(segment[3] || 0),
                        Number(segment[4] || 0),
                    );
                } else if (command === 'C') {
                    context.bezierCurveTo(
                        Number(segment[1] || 0),
                        Number(segment[2] || 0),
                        Number(segment[3] || 0),
                        Number(segment[4] || 0),
                        Number(segment[5] || 0),
                        Number(segment[6] || 0),
                    );
                } else if (command === 'Z') {
                    context.closePath();
                }
            });

            context.closePath();
            return;
        }

        if (type === 'polygon' && Array.isArray(shapePayload.points) && shapePayload.points.length) {
            shapePayload.points.forEach((point, index) => {
                const x = Number(point.x || 0);
                const y = Number(point.y || 0);
                if (index === 0) context.moveTo(x, y);
                else context.lineTo(x, y);
            });
            context.closePath();
            return;
        }

        if (type === 'ellipse' || type === 'circle') {
            const rx = Math.max(0, Math.min(Number(shapePayload?.rx || width / 2), width / 2));
            const ry = Math.max(0, Math.min(Number(shapePayload?.ry || height / 2), height / 2));
            if (typeof context.ellipse === 'function') {
                context.ellipse(width / 2, height / 2, rx || width / 2, ry || height / 2, 0, 0, Math.PI * 2);
            } else {
                context.save();
                context.translate(width / 2, height / 2);
                context.scale(rx || width / 2, ry || height / 2);
                context.arc(0, 0, 1, 0, Math.PI * 2);
                context.restore();
            }
            context.closePath();
            return;
        }

        const rx = Number(shapePayload?.rx || 0);
        const ry = Number(shapePayload?.ry || rx || 0);
        const radius = Math.max(0, Math.min(rx || ry || 0, width / 2, height / 2));

        if (radius > 0) {
            const r = radius;
            context.moveTo(r, 0);
            context.lineTo(width - r, 0);
            context.quadraticCurveTo(width, 0, width, r);
            context.lineTo(width, height - r);
            context.quadraticCurveTo(width, height, width - r, height);
            context.lineTo(r, height);
            context.quadraticCurveTo(0, height, 0, height - r);
            context.lineTo(0, r);
            context.quadraticCurveTo(0, 0, r, 0);
            context.closePath();
        } else {
            context.rect(0, 0, width, height);
        }
    }

    async function buildThreePreviewTextureDataUrl(boardObject, captureBounds, shapePayload, options = {}) {
        if (!canvas || !captureBounds) return null;
        const shouldApplyWatermark = options.applyWatermark !== false;

        const previousActiveObject =
            typeof canvas.getActiveObject === 'function'
                ? canvas.getActiveObject()
                : null;

        try {
            if (typeof canvas.discardActiveObject === 'function') {
                canvas.discardActiveObject();
            }
            canvas.renderAll();

            let source = null;
            if (typeof canvas.toCanvasElement === 'function') {
                source = canvas.toCanvasElement(2, {
                    left: captureBounds.left,
                    top: captureBounds.top,
                    width: captureBounds.width,
                    height: captureBounds.height,
                    enableRetinaScaling: true,
                    withoutTransform: false,
                    withoutShadow: false,
                });
            }

            if (!source) {
                const sourceCanvas =
                    canvas.lowerCanvasEl ||
                    (typeof canvas.getElement === 'function'
                        ? canvas.getElement()
                        : null);
                if (!sourceCanvas) return null;

                const logicalCanvasWidth = typeof canvas.getWidth === 'function' ? canvas.getWidth() : sourceCanvas.width;
                const logicalCanvasHeight = typeof canvas.getHeight === 'function' ? canvas.getHeight() : sourceCanvas.height;
                const scaleX = sourceCanvas.width / Math.max(1, logicalCanvasWidth);
                const scaleY = sourceCanvas.height / Math.max(1, logicalCanvasHeight);
                const sx = Math.max(0, Math.round(captureBounds.left * scaleX));
                const sy = Math.max(0, Math.round(captureBounds.top * scaleY));
                const sw = Math.max(2, Math.round(captureBounds.width * scaleX));
                const sh = Math.max(2, Math.round(captureBounds.height * scaleY));

                source = document.createElement('canvas');
                source.width = sw;
                source.height = sh;
                const sourceContext = source.getContext('2d');
                if (!sourceContext) return null;
                sourceContext.clearRect(0, 0, sw, sh);
                sourceContext.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
            }

            if (!source || !source.width || !source.height) return null;

            const sourceContext = source.getContext('2d');
            if (!sourceContext) return null;

            if (shouldApplyWatermark) {
                const watermarkBounds = {
                    left: 0,
                    top: 0,
                    width: source.width,
                    height: source.height,
                };

                await drawWatermarkGrid(
                    sourceContext,
                    source.width,
                    source.height,
                    watermarkBounds,
                    null,
                    'editor',
                );
            }

            if (!shapePayload) {
                return source.toDataURL('image/png');
            }

            const masked = document.createElement('canvas');
            masked.width = source.width;
            masked.height = source.height;
            const maskedContext = masked.getContext('2d');
            if (!maskedContext) return null;

            maskedContext.clearRect(0, 0, masked.width, masked.height);
            maskedContext.drawImage(source, 0, 0, masked.width, masked.height);

            const width = Math.max(1, Number(shapePayload.width || captureBounds.width));
            const height = Math.max(1, Number(shapePayload.height || captureBounds.height));
            maskedContext.globalCompositeOperation = 'destination-in';
            maskedContext.save();
            maskedContext.scale(masked.width / width, masked.height / height);
            buildThreePreviewMaskPath(maskedContext, shapePayload);
            maskedContext.fillStyle = '#ffffff';
            maskedContext.fill();
            maskedContext.restore();

            return masked.toDataURL('image/png');
        } catch (error) {
            console.error('Failed to build 3D preview texture:', error);
            return null;
        } finally {
            if (previousActiveObject && typeof canvas.setActiveObject === 'function') {
                canvas.setActiveObject(previousActiveObject);
            }
            canvas.renderAll();
        }
    }

    function inferThreePreviewShapeFromBounds(captureBounds) {
        if (!captureBounds) return null;

        const boardStyleKey = String(honourBoardPricingState.boardStyleKey || '').toLowerCase();
        const path = getBoardShapePath(boardStyleKey, captureBounds.width, captureBounds.height);
        return {
            type: 'path',
            width: Math.max(1, captureBounds.width),
            height: Math.max(1, captureBounds.height),
            path: getCompatibleFabricPathData(
                path,
                captureBounds.width,
                captureBounds.height,
            ),
        };
    }

    const OBJECT_DRIVEN_THREE_CATEGORY_SLUGS = new Set([
        'medals',
        'plaque',
        'trophies',
        'awards',
    ]);
    const OBJECT_DRIVEN_THREE_TEMPLATE_TYPES = new Set([
        'medal',
        'plaque',
        'trophy',
        'award',
        'corporate_award',
    ]);

    function isObjectDrivenThreePreviewTemplate() {
        const categorySlug = String(
            currentTemplateCategorySlug ||
                currentPublishedTemplate?.category_slug ||
                '',
        )
            .trim()
            .toLowerCase();
        const templateType = String(
            currentPublishedTemplate?.template_type ||
                currentPublishedTemplate?.templateType ||
                '',
        )
            .trim()
            .toLowerCase();

        return (
            OBJECT_DRIVEN_THREE_CATEGORY_SLUGS.has(categorySlug) ||
            OBJECT_DRIVEN_THREE_TEMPLATE_TYPES.has(templateType)
        );
    }

    function getPreview3DMetadata(object, index = 0) {
        const preview3d =
            object && typeof object.preview3d === 'object' && object.preview3d
                ? object.preview3d
                : {};
        const type = String(object?.type || '').toLowerCase();
        const name = String(object?.name || '').toLowerCase();
        const inferredRole = (() => {
            if (type === 'textbox' || type === 'text' || type === 'i-text') {
                return 'text';
            }
            if (type === 'image') {
                return 'logo';
            }
            if (name.includes('helper') || name.includes('label')) {
                return 'helper';
            }
            if (name.includes('logo')) {
                return 'logo';
            }
            if (name.includes('plate') || name.includes('panel')) {
                return 'plate';
            }
            if (
                name.includes('body') ||
                name.includes('base') ||
                name.includes('cup') ||
                name.includes('medal') ||
                name.includes('trophy') ||
                name.includes('award') ||
                name.includes('plaque')
            ) {
                return 'body';
            }
            return 'decoration';
        })();
        const role = String(preview3d.role || inferredRole).trim() || inferredRole;
        const depth = Number.isFinite(Number(preview3d.depth))
            ? Number(preview3d.depth)
            : role === 'body'
                ? 10
                : role === 'plate'
                    ? 4
                    : role === 'text'
                        ? 0.4
                        : role === 'logo'
                            ? 1
                            : 0.5;
        const material = String(
            preview3d.material ||
                (role === 'body'
                    ? 'metal'
                    : role === 'plate'
                        ? 'engraving'
                        : role === 'text'
                            ? 'engraving'
                            : role === 'logo'
                                ? 'decal'
                                : type === 'image'
                                    ? 'decal'
                                    : 'decal'),
        ).trim();
        const layer = Number.isFinite(Number(preview3d.layer))
            ? Number(preview3d.layer)
            : role === 'body'
                ? 1
                : role === 'decoration'
                    ? 3
                : role === 'plate'
                    ? 2
                    : role === 'logo'
                        ? 4
                : role === 'text'
                            ? 5
                            : 99;
        const render =
            typeof preview3d.render === 'boolean'
                ? preview3d.render
                : inferredRole === 'helper'
                    ? false
                    : true;

        return {
            role,
            depth,
            material,
            layer,
            render,
            source: preview3d,
            index,
        };
    }

    function getObjectDrivenSceneMetrics(sourceCanvasWidth, sourceCanvasHeight) {
        const sourceWidth = Math.max(1, Number(sourceCanvasWidth || 0));
        const sourceHeight = Math.max(1, Number(sourceCanvasHeight || 0));
        const aspect = sourceWidth / sourceHeight;
        const sceneHeight = aspect >= 1 ? 2.95 : 3.25;
        const sceneWidth = sceneHeight * aspect;
        const sceneScale = sceneHeight / sourceHeight;
        const smallLayerGap = Math.max(sceneScale * 0.28, 0.0012);

        return {
            sourceWidth,
            sourceHeight,
            aspect,
            sceneWidth,
            sceneHeight,
            sceneScale,
            smallLayerGap,
        };
    }

    function mapFabricObjectToSceneCoordinates(object, index, metrics, preview3d) {
        const fabricLeft = Number(object?.left || 0);
        const fabricTop = Number(object?.top || 0);
        const scaleX = Number(object?.scaleX || 1);
        const scaleY = Number(object?.scaleY || 1);
        const angle = Number(object?.angle || 0);
        const fabricWidth = Math.max(1, Number(object?.width || 0) * scaleX);
        const fabricHeight = Math.max(1, Number(object?.height || 0) * scaleY);
        const center = typeof object?.getCenterPoint === 'function'
            ? object.getCenterPoint()
            : {
                x: fabricLeft + fabricWidth / 2,
                y: fabricTop + fabricHeight / 2,
            };
        const sceneX = (Number(center?.x || 0) - metrics.sourceWidth / 2) * metrics.sceneScale;
        const sceneY = (metrics.sourceHeight / 2 - Number(center?.y || 0)) * metrics.sceneScale;
        const sceneZ = Number(preview3d.layer || 0) * metrics.smallLayerGap;
        const sceneWidth = fabricWidth * metrics.sceneScale;
        const sceneHeight = fabricHeight * metrics.sceneScale;

        return {
            name: String(object?.name || object?.id || `object-${index + 1}`),
            type: String(object?.type || 'rect'),
            fabricLeft,
            fabricTop,
            fabricWidth,
            fabricHeight,
            scaleX,
            scaleY,
            angle,
            sceneX,
            sceneY,
            sceneZ,
            sceneWidth,
            sceneHeight,
        };
    }

    function serializeObjectDrivenPreviewShape(object) {
        if (!object) return null;

        const type = String(object.type || '').toLowerCase();

        if (type === 'ellipse' || type === 'circle') {
            const rect =
                typeof object.getBoundingRect === 'function'
                    ? object.getBoundingRect(true, true)
                    : null;
            const width = Math.max(1, Number(rect?.width || object.width || 0));
            const height = Math.max(1, Number(rect?.height || object.height || 0));

            return {
                type: 'ellipse',
                width,
                height,
                rx: Number(object.rx || width / 2),
                ry: Number(object.ry || height / 2),
            };
        }

        if (type === 'polygon' && Array.isArray(object.points) && object.points.length) {
            const points = object.points.map((point) => ({
                x: Number(point.x || 0),
                y: Number(point.y || 0),
            }));
            const minX = Math.min(...points.map((point) => point.x));
            const minY = Math.min(...points.map((point) => point.y));
            const maxX = Math.max(...points.map((point) => point.x));
            const maxY = Math.max(...points.map((point) => point.y));

            return {
                type: 'polygon',
                width: Math.max(1, maxX - minX),
                height: Math.max(1, maxY - minY),
                points: points.map((point) => ({
                    x: point.x - minX,
                    y: point.y - minY,
                })),
            };
        }

        if (type === 'path' && Array.isArray(object.path) && object.path.length) {
            const segments = object.path
                .map((segment) => (Array.isArray(segment) ? [...segment] : null))
                .filter(Boolean);
            const coords = [];

            segments.forEach((segment) => {
                for (let i = 1; i < segment.length; i += 2) {
                    const x = Number(segment[i]);
                    const y = Number(segment[i + 1]);
                    if (Number.isFinite(x) && Number.isFinite(y)) {
                        coords.push({ x, y });
                    }
                }
            });

            if (coords.length) {
                const minX = Math.min(...coords.map((point) => point.x));
                const minY = Math.min(...coords.map((point) => point.y));
                const maxX = Math.max(...coords.map((point) => point.x));
                const maxY = Math.max(...coords.map((point) => point.y));

                return {
                    type: 'path',
                    width: Math.max(1, maxX - minX),
                    height: Math.max(1, maxY - minY),
                    path: segments.map((segment) => {
                        const next = [...segment];
                        for (let i = 1; i < next.length; i += 2) {
                            next[i] = Number(next[i]) - minX;
                            next[i + 1] = Number(next[i + 1]) - minY;
                        }
                        return next;
                    }),
                };
            }
        }

        const rect =
            typeof object.getBoundingRect === 'function'
                ? object.getBoundingRect(true, true)
                : null;
        const width = Math.max(1, Number(rect?.width || object.width || 0));
        const height = Math.max(1, Number(rect?.height || object.height || 0));

        return {
            type: 'rect',
            width,
            height,
            rx: Number(object.rx || object.radius || 0),
            ry: Number(object.ry || object.radius || 0),
        };
    }

    async function buildObjectDrivenThreePreviewLayer(object, index, metrics) {
        if (!object || object.visible === false) {
            return null;
        }

        const preview3d = getPreview3DMetadata(object, index);
        if (!preview3d.render) {
            return null;
        }

        const bounds = getObjectBounds(object, true) || {
            left: Number(object.left || 0),
            top: Number(object.top || 0),
            width: Math.max(1, Number(object.width || 0) * Number(object.scaleX || 1)),
            height: Math.max(1, Number(object.height || 0) * Number(object.scaleY || 1)),
        };
        const scene = mapFabricObjectToSceneCoordinates(object, index, metrics, preview3d);
        const shape = serializeObjectDrivenPreviewShape(object);
        const textureDataUrl = await buildThreePreviewTextureDataUrl(
            object,
            bounds,
            shape,
            { applyWatermark: false },
        );

        return {
            name: scene.name,
            type: scene.type,
            fabricIndex: index,
            role: preview3d.role,
            material: preview3d.material,
            depth: preview3d.depth,
            layer: preview3d.layer,
            fabricLeft: scene.fabricLeft,
            fabricTop: scene.fabricTop,
            fabricWidth: scene.fabricWidth,
            fabricHeight: scene.fabricHeight,
            scaleX: scene.scaleX,
            scaleY: scene.scaleY,
            angle: scene.angle,
            sceneX: scene.sceneX,
            sceneY: scene.sceneY,
            sceneZ: scene.sceneZ,
            sceneWidth: scene.sceneWidth,
            sceneHeight: scene.sceneHeight,
            left: Number(bounds.left || 0),
            top: Number(bounds.top || 0),
            width: Number(bounds.width || 1),
            height: Number(bounds.height || 1),
            fill: String(object.fill || ''),
            stroke: String(object.stroke || ''),
            strokeWidth: Number(object.strokeWidth || 0),
            rx: Number(object.rx || object.radius || 0),
            ry: Number(object.ry || object.radius || 0),
            shape,
            textureDataUrl,
            preview3d: cloneSerializableValue(preview3d.source || {}),
        };
    }

    function setObjectDrivenThreePreviewDebugState({
        enabled,
        sourceCanvasWidth,
        sourceCanvasHeight,
        objects = [],
        renderedObjects = [],
    }) {
        window.__creativeHonourObject3DDebug = {
            enabled: Boolean(enabled),
            cameraType: Boolean(enabled) ? 'orthographic' : 'perspective',
            activeTemplateType: String(
                currentPublishedTemplate?.template_type ||
                    currentTemplateCategorySlug ||
                    '',
            ),
            activeEditorMode: String(
                currentPublishedTemplate?.editor_mode ||
                    editorConfig.mode ||
                    '',
            ),
            sourceCanvasWidth: Number(sourceCanvasWidth || 0),
            sourceCanvasHeight: Number(sourceCanvasHeight || 0),
            objectCount: objects.length,
            renderedObjectCount: renderedObjects.length,
            skippedObjectCount: Math.max(0, objects.length - renderedObjects.length),
            objects: renderedObjects.map((object) => ({
                name: object.name,
                type: object.type,
                fabricIndex: object.fabricIndex,
                fabricLeft: object.fabricLeft,
                fabricTop: object.fabricTop,
                fabricWidth: object.fabricWidth,
                fabricHeight: object.fabricHeight,
                scaleX: object.scaleX,
                scaleY: object.scaleY,
                angle: object.angle,
                sceneX: object.sceneX,
                sceneY: object.sceneY,
                sceneZ: object.sceneZ,
                sceneWidth: object.sceneWidth,
                sceneHeight: object.sceneHeight,
                role: object.role,
                material: object.material,
                depth: object.depth,
                layer: object.layer,
                render: object.preview3d?.render !== false,
            })),
        };
    }

    async function buildObjectDrivenThreePreviewPayload() {
        if (!canvas) {
            setObjectDrivenThreePreviewDebugState({
                enabled: true,
                sourceCanvasWidth: 0,
                sourceCanvasHeight: 0,
            });
            return null;
        }

        const sourceCanvasWidth = Number(
            typeof canvas.getWidth === 'function' ? canvas.getWidth() : canvas.width || 0,
        );
        const sourceCanvasHeight = Number(
            typeof canvas.getHeight === 'function' ? canvas.getHeight() : canvas.height || 0,
        );
        const sceneMetrics = getObjectDrivenSceneMetrics(sourceCanvasWidth, sourceCanvasHeight);
        const allObjects = typeof canvas.getObjects === 'function' ? canvas.getObjects() : [];
        const eligibleObjects = allObjects
            .map((object, originalIndex) => ({ object, originalIndex }))
            .filter(
                ({ object }) =>
                    object &&
                    object.visible !== false &&
                    object.excludeFromExport !== true,
            );
        const sortedObjects = eligibleObjects
            .slice()
            .sort((a, b) => {
                const aMeta = getPreview3DMetadata(a.object, a.originalIndex);
                const bMeta = getPreview3DMetadata(b.object, b.originalIndex);
                if (aMeta.layer !== bMeta.layer) {
                    return aMeta.layer - bMeta.layer;
                }
                return a.originalIndex - b.originalIndex;
            });

        const renderedObjects = [];
        for (let index = 0; index < sortedObjects.length; index += 1) {
            const entry = sortedObjects[index];
            const layer = await buildObjectDrivenThreePreviewLayer(
                entry.object,
                entry.originalIndex,
                sceneMetrics,
            );
            if (layer) {
                renderedObjects.push(layer);
            }
        }

        setObjectDrivenThreePreviewDebugState({
            enabled: true,
            sourceCanvasWidth,
            sourceCanvasHeight,
            objects: eligibleObjects,
            renderedObjects,
        });

        return {
            mode: 'object-driven',
            title: String(
                currentPublishedTemplate?.name ||
                    currentPublishedSlide?.name ||
                    'Object Driven 3D Preview',
            ),
            sourceCanvasWidth,
            sourceCanvasHeight,
            sceneWidth: sceneMetrics.sceneWidth,
            sceneHeight: sceneMetrics.sceneHeight,
            sceneScale: sceneMetrics.sceneScale,
            cameraType: 'orthographic',
            backgroundColor: String(
                canvas?.backgroundColor ||
                    currentPublishedTemplate?.backgroundColor ||
                    '#f4ead9',
            ),
            objects: renderedObjects,
        };
    }

    async function buildThreePreviewPayload() {
        if (isObjectDrivenThreePreviewTemplate()) {
            return buildObjectDrivenThreePreviewPayload();
        }

        setObjectDrivenThreePreviewDebugState({
            enabled: false,
            sourceCanvasWidth:
                canvas && typeof canvas.getWidth === 'function'
                    ? canvas.getWidth()
                    : 0,
            sourceCanvasHeight:
                canvas && typeof canvas.getHeight === 'function'
                    ? canvas.getHeight()
                    : 0,
            objects: [],
            renderedObjects: [],
        });

        const boardObject = getThreePreviewBoardSourceObject();
        const captureBounds = buildThreePreviewCaptureBounds(boardObject);

        if (!captureBounds) {
            return null;
        }

        const shape = boardObject
            ? serializeThreePreviewShape(boardObject)
            : inferThreePreviewShapeFromBounds(captureBounds);

        if (!shape) {
            return null;
        }

        const textureDataUrl = await buildThreePreviewTextureDataUrl(boardObject, captureBounds, shape);
        if (!textureDataUrl) {
            return null;
        }

        return {
            mode: 'board',
            title: String(currentPublishedTemplate?.name || currentPublishedSlide?.name || 'Honour Board 3D Preview'),
            textureDataUrl,
            shape,
            palette: buildThreePreviewPalette(boardObject),
        };
    }

    window.__creativeHonourEditor3DBridge = Object.freeze({
        getPreviewPayload() {
            return buildThreePreviewPayload();
        },
    });

    function findLogoExtra(
        pricingData = getPricingData(),
        matcher = () => true,
    ) {
        const extras = Array.isArray(pricingData.extras)
            ? pricingData.extras
            : Object.values(pricingData.extras || {});
        return (
            extras.find(
                (extra) =>
                    (/logo/i.test(String(extra.key || '')) ||
                        /logo/i.test(String(extra.label || ''))) &&
                    matcher(extra),
            ) || null
        );
    }

    function findSpecificLogoExtra(key) {
        return findLogoExtra(
            getPricingData(),
            (extra) => String(extra.key || '') === key,
        );
    }

    function getEffectiveExtrasState(
        source = honourBoardPricingState.extras,
        options = {},
    ) {
        const finishSync = syncBoardFinishPricingState({
            finishKey: options.finishKey,
            extras: source,
        });
        const extras = { ...(finishSync.extras || source || {}) };
        const contentBounds = getBoardContentBounds();

        if (canvas && contentBounds) {
            extras.dividingLine = syncDividingLineExtrasFromCanvas(contentBounds);
            extras.extraEntries = canvas
                .getObjects()
                .reduce(
                    (total, object) =>
                        total +
                        getChargeableEntryCountForTextObject(
                            object,
                            contentBounds,
                        ),
                    0,
                );
        }

        if (canvas && options.skipLogoDerivation !== true) {
            const printedLogoExtra = findSpecificLogoExtra('printedLogo');
            const vinylLogoExtra = findSpecificLogoExtra('vinylLogo');
            const logoObjects = getPotentialLogoObjects();
            const explicitPrintedLogos = logoObjects.filter(
                (object) => String(object.editorRole || '') === 'printed-logo',
            );
            const explicitVinylLogos = logoObjects.filter(
                (object) => String(object.editorRole || '') === 'vinyl-logo',
            );

            if (!logoObjects.length) {
                if (printedLogoExtra) extras.printedLogo = false;
                if (vinylLogoExtra) extras.vinylLogo = false;
            } else if (explicitPrintedLogos.length > 0) {
                if (printedLogoExtra) extras.printedLogo = true;
                if (vinylLogoExtra) extras.vinylLogo = false;
            } else if (explicitVinylLogos.length > 0) {
                if (printedLogoExtra) extras.printedLogo = false;
                if (vinylLogoExtra) extras.vinylLogo = true;
            } else {
                if (printedLogoExtra) extras.printedLogo = true;
                if (vinylLogoExtra) extras.vinylLogo = false;
            }
        }

        const sanitizedExtras = getSanitizedExtrasState(extras);

        honourBoardPricingState.extras = sanitizedExtras;

        return sanitizedExtras;
    }

    function syncDividingLineExtrasFromCanvas(
        contentBounds = getBoardContentBounds(),
    ) {
        if (!canvas) return 0;

        const lineCount = canvas
            .getObjects()
            .filter((object) =>
                isChargeableDividerLine(object, contentBounds),
            ).length;

        honourBoardPricingState.extras = getSanitizedExtrasState({
            ...(honourBoardPricingState.extras || {}),
            dividingLine: lineCount,
        });

        return lineCount;
    }

    function getBoardObjectByRole(role) {
        if (!canvas) return null;

        return (
            canvas
                .getObjects()
                .find((object) => String(object?.editorRole || '') === role) ||
            null
        );
    }

    function getObjectBounds(object, absolute = true) {
        if (!object) return null;

        if (typeof object.getBoundingRect === 'function') {
            return object.getBoundingRect(absolute, absolute);
        }

        return {
            left: Number(object.left || 0),
            top: Number(object.top || 0),
            width: Number(object.width || 0) * Number(object.scaleX || 1),
            height: Number(object.height || 0) * Number(object.scaleY || 1),
        };
    }

    const SNAP_DISTANCE_THRESHOLD = 6;
    const PX_TO_CM = 2.54 / 96;
    let canvasSnapGuides = [];
    let snapGuideClearTimer = null;
    const snapGuidePointerState = {
        clickTarget: null,
        dragged: false,
    };

    function isCanvasGroupSelecting() {
        if (!canvas) return false;

        const selector = canvas._groupSelector || canvas.groupSelector;
        if (!selector) return false;

        return Boolean(selector.left || selector.top || selector.ex || selector.ey);
    }

    function clearCanvasSnapGuideOverlay() {
        if (isCanvasGroupSelecting()) return;
        if (canvas && canvas.contextTop) {
            canvas.clearContext(canvas.contextTop);
        }
    }

    function clearCanvasSnapGuides() {
        canvasSnapGuides = [];
        if (snapGuideClearTimer) {
            clearTimeout(snapGuideClearTimer);
            snapGuideClearTimer = null;
        }
        clearCanvasSnapGuideOverlay();
        if (canvas && typeof canvas.requestRenderAll === 'function') {
            canvas.requestRenderAll();
        }
    }


    function scheduleCanvasSnapGuideClear(delay = 120) {
        if (snapGuideClearTimer) {
            clearTimeout(snapGuideClearTimer);
        }
        snapGuideClearTimer = setTimeout(() => {
            canvasSnapGuides = [];
            clearCanvasSnapGuideOverlay();
            if (canvas && typeof canvas.requestRenderAll === 'function') {
                canvas.requestRenderAll();
            }
            snapGuideClearTimer = null;
        }, delay);
    }

    function formatSnapDistance(distancePx) {
        const valueCm = Math.max(0, Number(distancePx || 0)) * PX_TO_CM;
        return `${valueCm.toFixed(2)} cm`;
    }

    function rangesOverlap(startA, endA, startB, endB) {
        return Math.min(endA, endB) - Math.max(startA, startB) > 0;
    }

    function getBoundsEdges(bounds) {
        return {
            left: bounds.left,
            right: bounds.left + bounds.width,
            top: bounds.top,
            bottom: bounds.top + bounds.height,
            cx: bounds.left + bounds.width / 2,
            cy: bounds.top + bounds.height / 2,
        };
    }

    function addSnapLineGuide(x1, y1, x2, y2, color = '#00A3FF') {
        canvasSnapGuides.push({
            type: 'line',
            x1,
            y1,
            x2,
            y2,
            color,
        });
    }

    function addSnapMeasurementGuide(x1, y1, x2, y2, label, color = '#E05A2B') {
        canvasSnapGuides.push({
            type: 'measurement',
            x1,
            y1,
            x2,
            y2,
            color,
            label,
        });
    }

    function renderCanvasSnapGuides() {
        if (!canvas) return;

        const context = canvas.contextTop;
        if (!context) return;

        clearCanvasSnapGuideOverlay();
        if (!canvasSnapGuides.length) return;

        context.save();
        context.lineWidth = 1;
        context.setLineDash([]);

        canvasSnapGuides.forEach((guide) => {
            const { x1, y1, x2, y2, color = '#00A3FF', label = '' } = guide;
            const vertical = Math.abs(x1 - x2) < 0.5;
            const horizontal = Math.abs(y1 - y2) < 0.5;

            context.strokeStyle = color;
            context.fillStyle = color;

            if (guide.type === 'line') {
                context.setLineDash([4, 4]);
                context.beginPath();
                context.moveTo(x1, y1);
                context.lineTo(x2, y2);
                context.stroke();
                context.setLineDash([]);
                return;
            }

            if (guide.type === 'measurement') {
                const tickSize = 6;
                context.setLineDash([]);
                context.beginPath();
                context.moveTo(x1, y1);
                context.lineTo(x2, y2);
                context.stroke();

                if (vertical) {
                    context.beginPath();
                    context.moveTo(x1 - tickSize / 2, y1);
                    context.lineTo(x1 + tickSize / 2, y1);
                    context.moveTo(x2 - tickSize / 2, y2);
                    context.lineTo(x2 + tickSize / 2, y2);
                    context.stroke();
                } else if (horizontal) {
                    context.beginPath();
                    context.moveTo(x1, y1 - tickSize / 2);
                    context.lineTo(x1, y1 + tickSize / 2);
                    context.moveTo(x2, y2 - tickSize / 2);
                    context.lineTo(x2, y2 + tickSize / 2);
                    context.stroke();
                }

                if (label && label !== '0.00 cm') {
                    const paddingX = 6;
                    const paddingY = 3;
                    context.font = '12px sans-serif';
                    const textWidth = context.measureText(label).width;
                    const textHeight = 12;
                    const labelX = horizontal
                        ? (x1 + x2) / 2
                        : x1 + 10;
                    const labelY = horizontal
                        ? y1 - 10
                        : (y1 + y2) / 2;

                    context.save();
                    context.translate(labelX, labelY);
                    if (!horizontal) {
                        context.rotate(-Math.PI / 2);
                    }

                    context.fillStyle = 'rgba(255,255,255,0.92)';
                    context.fillRect(
                        -textWidth / 2 - paddingX,
                        -textHeight / 2 - paddingY,
                        textWidth + paddingX * 2,
                        textHeight + paddingY * 2,
                    );
                    context.strokeStyle = color;
                    context.strokeRect(
                        -textWidth / 2 - paddingX,
                        -textHeight / 2 - paddingY,
                        textWidth + paddingX * 2,
                        textHeight + paddingY * 2,
                    );
                    context.fillStyle = color;
                    context.textAlign = 'center';
                    context.textBaseline = 'middle';
                    context.fillText(label, 0, 0);
                    context.restore();
                }
            }
        });

        context.restore();
    }

    function applyCanvasSnappingAndMeasurements(target, options = {}) {
        if (!canvas || !target || target.type === 'activeSelection') {
            clearCanvasSnapGuides();
            return;
        }

        const allowSnapping = options.allowSnapping !== false;
        const clearDelay = Number.isFinite(Number(options.clearDelay))
            ? Number(options.clearDelay)
            : 120;
        canvasSnapGuides = [];
        target.setCoords();

        const objects = canvas
            .getObjects()
            .filter((object) => object !== target && object.visible !== false);

        let targetBounds = getObjectBounds(target, true);
        if (!targetBounds) {
            clearCanvasSnapGuides();
            return;
        }

        const targetEdges = getBoundsEdges(targetBounds);

        let bestSnapX = null;
        let bestSnapY = null;

        objects.forEach((object) => {
            const otherBounds = getObjectBounds(object, true);
            if (!otherBounds || !otherBounds.width || !otherBounds.height) return;

            const otherEdges = getBoundsEdges(otherBounds);
            const xPairs = [
                { targetKey: 'left', otherKey: 'left' },
                { targetKey: 'left', otherKey: 'right' },
                { targetKey: 'cx', otherKey: 'cx' },
                { targetKey: 'right', otherKey: 'left' },
                { targetKey: 'right', otherKey: 'right' },
            ];
            const yPairs = [
                { targetKey: 'top', otherKey: 'top' },
                { targetKey: 'top', otherKey: 'bottom' },
                { targetKey: 'cy', otherKey: 'cy' },
                { targetKey: 'bottom', otherKey: 'top' },
                { targetKey: 'bottom', otherKey: 'bottom' },
            ];

            xPairs.forEach(({ targetKey, otherKey }) => {
                const delta = otherEdges[otherKey] - targetEdges[targetKey];
                if (Math.abs(delta) <= SNAP_DISTANCE_THRESHOLD) {
                    if (!bestSnapX || Math.abs(delta) < Math.abs(bestSnapX.delta)) {
                        bestSnapX = {
                            delta,
                            x: otherEdges[otherKey],
                            y1: Math.min(targetEdges.top, otherEdges.top) - 12,
                            y2: Math.max(targetEdges.bottom, otherEdges.bottom) + 12,
                        };
                    }
                }
            });

            yPairs.forEach(({ targetKey, otherKey }) => {
                const delta = otherEdges[otherKey] - targetEdges[targetKey];
                if (Math.abs(delta) <= SNAP_DISTANCE_THRESHOLD) {
                    if (!bestSnapY || Math.abs(delta) < Math.abs(bestSnapY.delta)) {
                        bestSnapY = {
                            delta,
                            y: otherEdges[otherKey],
                            x1: Math.min(targetEdges.left, otherEdges.left) - 12,
                            x2: Math.max(targetEdges.right, otherEdges.right) + 12,
                        };
                    }
                }
            });
        });

        if (allowSnapping && bestSnapX && Math.abs(bestSnapX.delta) > 0.01) {
            target.left += bestSnapX.delta;
        }
        if (allowSnapping && bestSnapY && Math.abs(bestSnapY.delta) > 0.01) {
            target.top += bestSnapY.delta;
        }

        target.setCoords();
        targetBounds = getObjectBounds(target, true);
        const snappedEdges = getBoundsEdges(targetBounds);

        if (bestSnapX) {
            addSnapLineGuide(bestSnapX.x, bestSnapX.y1, bestSnapX.x, bestSnapX.y2, '#00A3FF');
        }
        if (bestSnapY) {
            addSnapLineGuide(bestSnapY.x1, bestSnapY.y, bestSnapY.x2, bestSnapY.y, '#00A3FF');
        }

        let nearestLeft = null;
        let nearestRight = null;
        let nearestTop = null;
        let nearestBottom = null;

        objects.forEach((object) => {
            const otherBounds = getObjectBounds(object, true);
            if (!otherBounds || !otherBounds.width || !otherBounds.height) return;
            const otherEdges = getBoundsEdges(otherBounds);

            if (rangesOverlap(snappedEdges.top, snappedEdges.bottom, otherEdges.top, otherEdges.bottom)) {
                const overlapTop = Math.max(snappedEdges.top, otherEdges.top);
                const overlapBottom = Math.min(snappedEdges.bottom, otherEdges.bottom);
                const midY = (overlapTop + overlapBottom) / 2;

                if (otherEdges.right <= snappedEdges.left) {
                    const distance = snappedEdges.left - otherEdges.right;
                    if (distance >= 0 && (!nearestLeft || distance < nearestLeft.distance)) {
                        nearestLeft = {
                            distance,
                            x1: otherEdges.right,
                            x2: snappedEdges.left,
                            y: midY,
                        };
                    }
                }

                if (otherEdges.left >= snappedEdges.right) {
                    const distance = otherEdges.left - snappedEdges.right;
                    if (distance >= 0 && (!nearestRight || distance < nearestRight.distance)) {
                        nearestRight = {
                            distance,
                            x1: snappedEdges.right,
                            x2: otherEdges.left,
                            y: midY,
                        };
                    }
                }
            }

            if (rangesOverlap(snappedEdges.left, snappedEdges.right, otherEdges.left, otherEdges.right)) {
                const overlapLeft = Math.max(snappedEdges.left, otherEdges.left);
                const overlapRight = Math.min(snappedEdges.right, otherEdges.right);
                const midX = (overlapLeft + overlapRight) / 2;

                if (otherEdges.bottom <= snappedEdges.top) {
                    const distance = snappedEdges.top - otherEdges.bottom;
                    if (distance >= 0 && (!nearestTop || distance < nearestTop.distance)) {
                        nearestTop = {
                            distance,
                            x: midX,
                            y1: otherEdges.bottom,
                            y2: snappedEdges.top,
                        };
                    }
                }

                if (otherEdges.top >= snappedEdges.bottom) {
                    const distance = otherEdges.top - snappedEdges.bottom;
                    if (distance >= 0 && (!nearestBottom || distance < nearestBottom.distance)) {
                        nearestBottom = {
                            distance,
                            x: midX,
                            y1: snappedEdges.bottom,
                            y2: otherEdges.top,
                        };
                    }
                }
            }
        });


        const nearestHorizontal = [nearestLeft, nearestRight]
            .filter((entry) => entry && entry.distance > 0)
            .sort((a, b) => a.distance - b.distance)[0] || null;

        const nearestVertical = [nearestTop, nearestBottom]
            .filter((entry) => entry && entry.distance > 0)
            .sort((a, b) => a.distance - b.distance)[0] || null;

        if (nearestHorizontal) {
            addSnapMeasurementGuide(
                nearestHorizontal.x1,
                nearestHorizontal.y,
                nearestHorizontal.x2,
                nearestHorizontal.y,
                formatSnapDistance(nearestHorizontal.distance),
                '#E05A2B',
            );
        }

        if (nearestVertical) {
            addSnapMeasurementGuide(
                nearestVertical.x,
                nearestVertical.y1,
                nearestVertical.x,
                nearestVertical.y2,
                formatSnapDistance(nearestVertical.distance),
                '#E05A2B',
            );
        }

        canvas.requestRenderAll();
        scheduleCanvasSnapGuideClear(clearDelay);

    }


    function getObjectCenter(object) {
        const bounds = getObjectBounds(object, true);
        if (!bounds) return null;

        return {
            x: bounds.left + bounds.width / 2,
            y: bounds.top + bounds.height / 2,
        };
    }

    function isBoundsInside(outer, inner) {
        if (!outer || !inner) return false;

        return (
            inner.left >= outer.left &&
            inner.top >= outer.top &&
            inner.left + inner.width <= outer.left + outer.width &&
            inner.top + inner.height <= outer.top + outer.height
        );
    }

    function countNonEmptyTextLines(text) {
        return String(text || '')
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean).length;
    }

    function isColumnSubtitleTextObject(object) {
        if (!object) return false;

        const name = String(object.name || object.aiTarget || '');
        const role = String(object.editorRole || object.aiRole || object.semanticType || '');
        const text = String(object.text || '').trim();

        return (
            /^column-heading-\d+$/i.test(name) ||
            role === 'column-heading' ||
            /^Sub Title [A-E]$/i.test(text)
        );
    }

    function collectTextStyleFills(styles) {
        const fills = [];

        if (Array.isArray(styles)) {
            styles.forEach((range) => {
                const fill = range?.style?.fill;
                if (fill) fills.push(String(fill));
            });
            return fills;
        }

        if (styles && typeof styles === 'object') {
            Object.values(styles).forEach((lineStyles) => {
                if (!lineStyles || typeof lineStyles !== 'object') return;
                Object.values(lineStyles).forEach((charStyle) => {
                    const fill = charStyle?.fill;
                    if (fill) fills.push(String(fill));
                });
            });
        }

        return fills;
    }

    function replaceTextStyleFills(styles, fill) {
        if (!styles || !fill) return false;

        if (Array.isArray(styles)) {
            let changed = false;
            styles.forEach((range) => {
                if (range?.style && range.style.fill !== fill) {
                    range.style.fill = fill;
                    changed = true;
                }
            });
            return changed;
        }

        if (typeof styles === 'object') {
            let changed = false;
            Object.values(styles).forEach((lineStyles) => {
                if (!lineStyles || typeof lineStyles !== 'object') return;
                Object.values(lineStyles).forEach((charStyle) => {
                    if (charStyle && typeof charStyle === 'object' && charStyle.fill !== fill) {
                        charStyle.fill = fill;
                        changed = true;
                    }
                });
            });
            return changed;
        }

        return false;
    }

    function normalizeColumnSubtitleTextObject(object) {
        if (!isColumnSubtitleTextObject(object)) return;

        object.set({
            selectable: true,
            evented: true,
            editable: object.editable !== false,
            lockMovementX: false,
            lockMovementY: false,
        });

        const objectFill = object.fill ? String(object.fill) : '';
        const styleFills = collectTextStyleFills(object.styles);
        const uniqueStyleFills = Array.from(new Set(styleFills.map((fill) => fill.toLowerCase())));

        if (
            objectFill &&
            uniqueStyleFills.length === 1 &&
            uniqueStyleFills[0] !== objectFill.toLowerCase()
        ) {
            replaceTextStyleFills(object.styles, objectFill);
        }

        refreshTextObjectLayout(object);
        if (typeof object.setCoords === 'function') object.setCoords();
    }

    function ensureTemplateTextLineBaselines(targetCanvas = canvas) {
        if (!targetCanvas) return;

        targetCanvas.getObjects().forEach((object) => {
            if (
                !object ||
                !['i-text', 'textbox', 'text'].includes(
                    String(object.type || ''),
                )
            ) {
                return;
            }

            if (object.textBaseline === 'alphabetical') {
                object.set('textBaseline', 'alphabetic');
            }

            normalizeColumnSubtitleTextObject(object);

            const role = String(object.editorRole || '');
            const hasTrackedBaseline = Number.isFinite(
                Number(object.templateBaseLineCount),
            );

            if (
                object.userCreated ||
                role === 'user-text' ||
                hasTrackedBaseline
            ) {
                return;
            }

            object.set(
                'templateBaseLineCount',
                countNonEmptyTextLines(object.text),
            );
        });
    }

    function getBoardContentBounds() {
        const boardBounds = getBoardRenderBounds();
        if (!boardBounds) return null;

        const headingRule = getBoardObjectByRole('board-rule');
        const footer = getBoardObjectByRole('board-footer');
        const headingBounds = getObjectBounds(headingRule, true);
        const footerBounds = getObjectBounds(footer, true);
        const verticalPadding = Math.max(20, boardBounds.height * 0.03);
        const horizontalPadding = Math.max(26, boardBounds.width * 0.06);
        const top = headingBounds
            ? headingBounds.top +
            headingBounds.height +
            Math.max(24, boardBounds.height * 0.04)
            : boardBounds.top + Math.max(120, boardBounds.height * 0.22);
        const bottom = footerBounds
            ? footerBounds.top - Math.max(18, boardBounds.height * 0.03)
            : boardBounds.top +
            boardBounds.height -
            Math.max(76, boardBounds.height * 0.1);

        return insetBounds(
            {
                left: boardBounds.left,
                top,
                width: boardBounds.width,
                height: Math.max(1, bottom - top),
            },
            horizontalPadding,
            verticalPadding * 0.2,
        );
    }

    function isChargeableDividerLine(
        object,
        contentBounds = getBoardContentBounds(),
    ) {
        if (!object || object.type !== 'line')
            return false;

        const role = String(object.editorRole || '');
        const semanticType = String(object.semanticType || '');
        const aiRole = String(object.aiRole || '');
        const name = String(object.name || '');
        const targetId = String(object.aiTarget || '');
        const extraKey = String(
            object.extraKey ||
                object.chargeableExtraKey ||
                object.extraType ||
                '',
        ).toLowerCase();

        if (
            object.isDividingLine ||
            object.isChargeableDividerLine ||
            extraKey === 'dividingline' ||
            extraKey === 'dividing-line'
        ) {
            return true;
        }

        if (
            semanticType === 'board-divider' ||
            role === 'board-divider' ||
            aiRole === 'board-divider'
        ) {
            return true;
        }

        if (/^column-divider-\d+$/i.test(name) || /^ai-divider-/i.test(name)) {
            return true;
        }

        if (
            /divider/i.test(name) &&
            !/(border|guide|rule|underline)/i.test(name)
        ) {
            return true;
        }

        if (
            (object.boardManaged && role === 'board-divider') ||
            (object.userCreated && role === 'user-line') ||
            (role === 'user-line' &&
                /divider/i.test(name) &&
                !/(border|guide|rule|underline)/i.test(name)) ||
            (targetId &&
                /divider/i.test(targetId) &&
                !/(border|guide|rule|underline)/i.test(targetId))
        ) {
            return true;
        }

        return false;
    }

    function isChargeableEntryTextObject(
        object,
        contentBounds = getBoardContentBounds(),
    ) {
        if (!object) return false;
        if (!['i-text', 'textbox', 'text'].includes(String(object.type || '')))
            return false;

        const role = String(object.editorRole || '');
        const hasTemplateBaseline = Number.isFinite(
            Number(object.templateBaseLineCount),
        );
        if (
            !(object.userCreated || role === 'user-text' || hasTemplateBaseline)
        )
            return false;

        const value = String(object.text || '').trim();
        if (!value) return false;

        return true;
    }

    function getChargeableEntryCountForTextObject(
        object,
        contentBounds = getBoardContentBounds(),
    ) {
        if (!isChargeableEntryTextObject(object, contentBounds)) return 0;

        const lineCount = countNonEmptyTextLines(object.text);
        const role = String(object.editorRole || '');

        if (object.userCreated || role === 'user-text') {
            return lineCount;
        }

        return Math.max(
            0,
            lineCount - Math.max(0, Number(object.templateBaseLineCount || 0)),
        );
    }

    function getPotentialLogoObjects() {
        if (!canvas) return [];

        return canvas.getObjects().filter((object) => {
            if (!object || object.type !== 'image' || object.boardManaged)
                return false;

            const role = String(object.editorRole || '');
            const isBoardImage =
                role === 'board-background' ||
                role === 'board-base' ||
                role === 'board-managed-background';
            const isUserManagedLogoImage =
                object.userCreated ||
                role === 'user-image' ||
                role === 'printed-logo' ||
                role === 'vinyl-logo';
            if (isBoardImage || !isUserManagedLogoImage) return false;

            return true;
        });
    }

    function syncLogoExtraSelection() {
        const currentExtras = honourBoardPricingState.extras || {};
        const nextExtras = getEffectiveExtrasState(currentExtras);
        const changed =
            Boolean(currentExtras.printedLogo) !==
            Boolean(nextExtras.printedLogo) ||
            Boolean(currentExtras.vinylLogo) !== Boolean(nextExtras.vinylLogo);

        honourBoardPricingState.extras = nextExtras;

        return changed;
    }

    function parseBoardSizeDimensions(value, fallbackLabel = '') {
        const source = `${value || ''} ${fallbackLabel || ''}`;
        const match = source.match(/(\d{3,4})\s*[xX]\s*(\d{3,4})/);
        if (!match) return null;

        return {
            width: Number(match[1]),
            height: Number(match[2]),
        };
    }

    function formatBoardSizeLabel(sizeKey) {
        const parsed = parseBoardSizeDimensions(sizeKey);
        return parsed ? `${parsed.width} x ${parsed.height}` : String(sizeKey || '');
    }

    const isTemplateSizeHydrationDebugEnabled =
        typeof window !== 'undefined' &&
        ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);

    function logTemplateSizeHydration(stage, details = {}) {
        if (!isTemplateSizeHydrationDebugEnabled) return;
        console.info(
            '[Editor][TemplateHydration]',
            stage,
            JSON.stringify(details),
        );
    }

    const isAdvancedFillDebugEnabled =
        typeof window !== 'undefined' &&
        ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);

    function logAdvancedFillHydration(stage, details = {}) {
        if (!isAdvancedFillDebugEnabled) return;
        console.info(
            '[Editor][AdvancedFill]',
            stage,
            JSON.stringify(details),
        );
    }

    function normalizeTemplateSizeKey(value) {
        return normalizeBoardSizeKey(value);
    }

    function extractTemplateSizeCandidate(source) {
        if (!source || typeof source !== 'object') return null;

        const explicitSizeKey = normalizeTemplateSizeKey(
            source.board_size_key ??
            source.boardSizeKey ??
            source.size_key ??
            source.sizeKey ??
            source.board_size ??
            source.boardSize ??
            source.board_size_id ??
            source.boardSizeId ??
            '',
        );
        const widthMm = Number(
            source.width_mm ??
            source.boardLogicalWidth ??
            source.widthMm ??
            source.board_width_mm ??
            source.boardWidthMm ??
            0,
        );
        const heightMm = Number(
            source.height_mm ??
            source.boardLogicalHeight ??
            source.heightMm ??
            source.board_height_mm ??
            source.boardHeightMm ??
            0,
        );

        if (!explicitSizeKey && !widthMm && !heightMm) {
            return null;
        }

        return {
            sizeKey: explicitSizeKey,
            widthMm: Number.isFinite(widthMm) && widthMm > 0 ? Math.round(widthMm) : null,
            heightMm: Number.isFinite(heightMm) && heightMm > 0 ? Math.round(heightMm) : null,
            source,
        };
    }

    function extractTemplateSizeFromPayload(payload) {
        if (!payload || typeof payload !== 'object') return null;

        const candidates = [
            extractTemplateSizeCandidate(payload),
            ...(Array.isArray(payload.objects)
                ? payload.objects.map((object) => extractTemplateSizeCandidate(object)).filter(Boolean)
                : []),
        ].filter(Boolean);

        return candidates[0] || null;
    }

    function findSizeKeyByDimensions(sizeEntries, widthMm, heightMm) {
        if (!widthMm || !heightMm || !sizeEntries) return '';

        for (const [key, entry] of Object.entries(sizeEntries)) {
            const parsed = parseBoardSizeDimensions(key, entry?.label || key);
            if (parsed && parsed.width === widthMm && parsed.height === heightMm) {
                return key;
            }
        }

        return '';
    }

    function resolveTemplateHydrationSize(templateMeta, payload, pricingData = null) {
        const templateSizeKey = normalizeTemplateSizeKey(
            templateMeta?.variantSizeKey ??
            templateMeta?.variant_size_key ??
            templateMeta?.boardSizeKey ??
            templateMeta?.board_size_key ??
            '',
        );
        const sizeEntries = mergePricingDataWithFallback(
            getFallbackPricingData(
                templateMeta?.boardTypeKey || templateMeta?.board_type_key || honourBoardPricingState.boardTypeKey,
                templateMeta?.boardStyleKey || templateMeta?.board_style_key || honourBoardPricingState.boardStyleKey,
            ),
            pricingData || templateMeta?.pricingData || templateMeta?.pricing_data || {},
        );
        const availableSizes = (() => {
            if (sizeEntries.sizes && typeof sizeEntries.sizes === 'object' && Object.keys(sizeEntries.sizes).length) {
                return sizeEntries.sizes;
            }

            const sizesByFinish = sizeEntries.sizes_by_finish || null;
            if (sizesByFinish && typeof sizesByFinish === 'object') {
                return sizesByFinish[templateMeta?.defaultFinishKey || templateMeta?.default_finish_key || honourBoardPricingState.finishKey] || Object.values(sizesByFinish)[0] || {};
            }

            return sizeEntries.sizes || {};
        })();
        const explicitEntry = templateSizeKey ? availableSizes[templateSizeKey] || null : null;
        const payloadSizeCandidate = extractTemplateSizeFromPayload(payload || templateMeta?.template_payload || null);
        const explicitWidthHeight = parseBoardSizeDimensions(
            templateSizeKey,
            explicitEntry?.label || '',
        );
        const candidateWidthHeight =
            payloadSizeCandidate?.widthMm && payloadSizeCandidate?.heightMm
                ? {
                    width: payloadSizeCandidate.widthMm,
                    height: payloadSizeCandidate.heightMm,
                }
                : null;
        const inferredFromDimensions = candidateWidthHeight
            ? findSizeKeyByDimensions(availableSizes, candidateWidthHeight.width, candidateWidthHeight.height)
            : '';
        const resolvedSizeKey =
            templateSizeKey ||
            payloadSizeCandidate?.sizeKey ||
            inferredFromDimensions ||
            '';
        const parsedResolvedSize = parseBoardSizeDimensions(
            resolvedSizeKey,
            availableSizes[resolvedSizeKey]?.label || explicitEntry?.label || '',
        ) || explicitWidthHeight || candidateWidthHeight || null;
        const resolvedWidthMm = parsedResolvedSize?.width || payloadSizeCandidate?.widthMm || null;
        const resolvedHeightMm = parsedResolvedSize?.height || payloadSizeCandidate?.heightMm || null;
        const source =
            templateSizeKey
                ? 'template-metadata'
                : payloadSizeCandidate?.sizeKey
                    ? 'template-payload-size-key'
                    : candidateWidthHeight
                        ? 'template-payload-dimensions'
                        : 'default';

        return {
            sizeKey: resolvedSizeKey,
            widthMm: resolvedWidthMm,
            heightMm: resolvedHeightMm,
            source,
            availableSizes,
        };
    }

    function syncPricingSummaryUI() {
        const quote = resolveQuoteTotals();
        const base = quote.isPOA ? 'POA' : formatCurrencyValue(quote.baseTotal);
        const extras = formatCurrencyValue(quote.extrasTotal);
        const delivery = formatCurrencyValue(quote.deliveryTotal);
        const total = quote.isPOA ? 'POA' : formatCurrencyValue(quote.total);
        const poaNote = document.getElementById('poaNote');

        [
            ['basePriceValue', base],
            ['extrasPriceValue', extras],
            ['deliveryPriceValue', delivery],
            ['totalPriceValue', total],
            ['footerBasePriceValue', base],
            ['footerExtrasPriceValue', extras],
            ['footerDeliveryPriceValue', delivery],
            ['footerTotalPriceValue', total],
        ].forEach(([id, value]) => {
            const node = document.getElementById(id);
            if (node) node.textContent = value;
        });

        if (poaNote) {
            poaNote.classList.toggle('hidden', !quote.isPOA);
        }
    }

    function getCanvasObjectsBounds(objects) {
        const items = Array.isArray(objects)
            ? objects.filter(
                (object) =>
                    object && typeof object.getBoundingRect === 'function',
            )
            : [];

        if (!items.length) return null;

        return items.reduce(
            (bounds, object) => {
                const rect = object.getBoundingRect(true, true);
                bounds.left = Math.min(bounds.left, rect.left);
                bounds.top = Math.min(bounds.top, rect.top);
                bounds.right = Math.max(bounds.right, rect.left + rect.width);
                bounds.bottom = Math.max(bounds.bottom, rect.top + rect.height);
                return bounds;
            },
            {
                left: Number.POSITIVE_INFINITY,
                top: Number.POSITIVE_INFINITY,
                right: Number.NEGATIVE_INFINITY,
                bottom: Number.NEGATIVE_INFINITY,
            },
        );
    }

    function getPrimaryCompositionBounds() {
        if (!canvas) return null;

        const boardObjects = getBoardBackgroundObjects();
        const primaryBounds = getCanvasObjectsBounds(boardObjects);
        if (primaryBounds) return primaryBounds;

        return getCanvasObjectsBounds(canvas.getObjects());
    }

    function ensurePrimaryCompositionVisible(padding = 48) {
        if (!canvas) return;

        const bounds = getPrimaryCompositionBounds();
        if (!bounds) return;

        canvas.requestRenderAll();
        if (guideManager) guideManager.refresh();
    }

    function centerViewportOnBounds(bounds, padding = 24) {
        if (!workspaceViewport || !bounds) return;

        const zoom = Math.max(0.01, Number(currentZoom || 1));
        const boundsCenterX = ((Number(bounds.left || 0) + Number(bounds.right || 0)) / 2) * zoom;
        const boundsCenterY = ((Number(bounds.top || 0) + Number(bounds.bottom || 0)) / 2) * zoom;
        const contentSize = getWorkspaceContentSize();
        const maxLeft = Math.max(0, contentSize.width - workspaceViewport.clientWidth);
        const maxTop = Math.max(0, contentSize.height - workspaceViewport.clientHeight);
        const nextLeft = clamp(boundsCenterX - workspaceViewport.clientWidth / 2, 0, maxLeft);
        const nextTop = clamp(boundsCenterY - workspaceViewport.clientHeight / 2, 0, maxTop);

        workspaceViewport.scrollLeft = clamp(nextLeft - padding, 0, maxLeft);
        workspaceViewport.scrollTop = clamp(nextTop - padding, 0, maxTop);
    }

    function fitCanvasToViewport(options = {}) {
        if (!workspaceViewport) return;

        const padding = Number.isFinite(Number(options.padding))
            ? Number(options.padding)
            : 72;
        const viewportWidth = Math.max(320, workspaceViewport.clientWidth - padding);
        const viewportHeight = Math.max(260, workspaceViewport.clientHeight - padding);
        const compositionBounds = options.fitToContent === false
            ? null
            : getPrimaryCompositionBounds();

        const targetWidth = compositionBounds
            ? Math.max(1, compositionBounds.right - compositionBounds.left)
            : Math.max(1, getCanvasBaseSize().width);
        const targetHeight = compositionBounds
            ? Math.max(1, compositionBounds.bottom - compositionBounds.top)
            : Math.max(1, getCanvasBaseSize().height);
        const fittedZoom = clamp(
            Math.min(
                viewportWidth / targetWidth,
                viewportHeight / targetHeight,
            ),
            0.2,
            1.1,
        );

        currentZoom = fittedZoom;
        const preserveCenter = options.preserveCenter !== false;
        applyCanvasZoom({ preserveCenter });

        if (!preserveCenter && compositionBounds) {
            centerViewportOnBounds(compositionBounds, Math.max(12, padding / 3));
        }
    }

    function getActiveBoardTypeConfig() {
        return getBoardTypeConfig(honourBoardPricingState.boardTypeKey);
    }

    function getBoardBackgroundObjects() {
        if (!canvas) return [];

        return canvas.getObjects().filter((object) => {
            const name = String(object?.name || '');
            const role = String(object?.editorRole || '');
            const semanticRole = String(
                object?.role ||
                    object?.aiRole ||
                    object?.semanticType ||
                    object?.aiTarget ||
                    '',
            );
            const isExplicitFinishTarget =
                object?.boardFinishTarget === true ||
                String(object?.boardFinishTargetId || '') !== '';
            const isBoardImage =
                object.type === 'image' &&
                (role === 'board-background' ||
                    role === 'board-managed-background' ||
                    role === 'board-base' ||
                    role === 'board' ||
                    name.includes('plaque-board-background') ||
                    name.includes('plaque-wood-background'));
            const isEditableBoardFill =
                (object.type === 'rect' ||
                    object.type === 'polygon' ||
                    object.type === 'path') &&
                (role === 'board-background' ||
                    role === 'board-managed-background' ||
                    name === 'board-background-fill' ||
                    name.includes('editable-board-background') ||
                    isExplicitFinishTarget ||
                    /\b(board|background|finish-target|template-background)\b/.test(
                        semanticRole,
                    ));

            return isBoardImage || isEditableBoardFill;
        });
    }

    function getDefaultEditableBoardBackgroundFill() {
        const boardType = getActiveBoardTypeConfig();
        const finishKey = getSelectedBoardFinishCanonicalKey();

        if (boardType?.material === 'glass') {
            return 'rgba(232, 240, 246, 0.82)';
        }

        switch (finishKey) {
            case 'mid-oak':
                return '#C99558';
            case 'dark-oak':
                return '#7A5537';
            default:
                return '#F4D3A7';
        }
    }

    function isFillableObject(object) {
        return Boolean(
            object &&
            ['rect', 'circle', 'triangle', 'polygon', 'path'].includes(
                String(object.type || ''),
            ),
        );
    }

    function isEditableBoardBackgroundObject(object) {
        if (!isFillableObject(object)) return false;
        const role = String(object.editorRole || '');
        const name = String(object.name || '');
        const semanticRole = String(
            object.role ||
                object.aiRole ||
                object.semanticType ||
                object.aiTarget ||
                '',
        );

        return (
            object.boardFinishTarget === true ||
            String(object.boardFinishTargetId || '') !== '' ||
            role === 'board-background' ||
            role === 'board-managed-background' ||
            name === 'board-background-fill' ||
            name.includes('editable-board-background') ||
            /\b(board|background|finish-target|template-background)\b/.test(
                semanticRole,
            )
        );
    }

    function getObjectArea(object) {
        const bounds = getObjectBounds(object, true);
        return bounds ? Math.max(0, bounds.width * bounds.height) : 0;
    }

    function isBoardLikeUserShape(object) {
        if (!object || !isFillableObject(object)) return false;

        const label = [
            object.name || '',
            object.editorRole || '',
            object.aiTarget || '',
            object.semanticType || '',
        ]
            .join(' ')
            .toLowerCase();

        return (
            isModularShapeObject(object) ||
            label.includes('gable') ||
            label.includes('hill') ||
            label.includes('straight') ||
            label.includes('board') ||
            label.includes('background') ||
            label.includes('finish-target') ||
            label.includes('user-shape-rect')
        );
    }

    function isLiveCanvasObject(object) {
        return Boolean(
            canvas &&
                object &&
                typeof canvas.getObjects === 'function' &&
                canvas.getObjects().includes(object),
        );
    }

    function ensureBoardFinishTargetId(object) {
        if (!object) return '';
        const existing = String(object.boardFinishTargetId || '').trim();
        if (existing) return existing;

        const id = `board-finish-${Date.now().toString(36)}-${Math.random()
            .toString(36)
            .slice(2, 8)}`;
        object.boardFinishTargetId = id;
        return id;
    }

    function registerBoardFinishTarget(object, options = {}) {
        if (!isLiveCanvasObject(object) || !isFillableObject(object)) {
            return null;
        }

        const id = ensureBoardFinishTargetId(object);
        currentBoardFinishTargetId = id;
        object.boardFinishTarget = true;
        object.boardFinishRegisteredAt =
            object.boardFinishRegisteredAt || Date.now();
        object.editorFollowFinishAppearance = true;
        object.aiTarget = object.aiTarget || 'board-background';
        object.semanticType = object.semanticType || 'board-background';

        if (
            !String(object.editorRole || '').trim() ||
            String(object.editorRole || '') === 'user-shape' ||
            String(object.editorRole || '') === 'modular-shape'
        ) {
            object.editorRole = 'board-background';
        }

        if (!String(object.name || '').trim()) {
            object.name = 'editable-board-background';
        }

        if (typeof object.setCoords === 'function') {
            object.setCoords();
        }

        if (options.applyFinish !== false) {
            setBoardFinish(
                honourBoardPricingState.selectedFinishKey ||
                    honourBoardPricingState.finishKey ||
                    'light-oak',
                options.source || 'register',
                {
                    save: options.save !== false,
                    render: options.render !== false,
                    target: object,
                },
            );
        }

        return object;
    }

    function clearBoardFinishTargetIfStale() {
        if (!currentBoardFinishTargetId || !canvas) return false;
        const exists = canvas
            .getObjects()
            .some(
                (object) =>
                    String(object?.boardFinishTargetId || '') ===
                    currentBoardFinishTargetId,
            );

        if (exists) return false;
        currentBoardFinishTargetId = '';
        return true;
    }

    function getCurrentBoardFinishTarget(options = {}) {
        if (!canvas) return null;

        clearBoardFinishTargetIfStale();

        const objects = canvas.getObjects().filter((object) => object?.visible !== false);
        const selected = getSelectionPrimaryObject((object) =>
            isEditableBoardBackgroundObject(object),
        );

        if (selected && options.allowSelected !== false) {
            return selected;
        }

        if (currentBoardFinishTargetId) {
            const stored = objects.find(
                (object) =>
                    String(object?.boardFinishTargetId || '') ===
                    currentBoardFinishTargetId,
            );
            if (stored && isFillableObject(stored)) {
                return stored;
            }
        }

        const explicit = objects
            .filter(
                (object) =>
                    isFillableObject(object) &&
                    (object.boardFinishTarget === true ||
                        String(object.boardFinishTargetId || '') !== ''),
            )
            .sort(
                (a, b) =>
                    Number(b.boardFinishRegisteredAt || 0) -
                    Number(a.boardFinishRegisteredAt || 0),
            )[0];
        if (explicit) return explicit;

        const metadataTarget = objects.find((object) =>
            isEditableBoardBackgroundObject(object),
        );
        if (metadataTarget) return metadataTarget;

        const boardLike = objects.filter(isBoardLikeUserShape);
        if (boardLike.length) return boardLike[boardLike.length - 1];

        const fillables = objects.filter(
            (object) =>
                isFillableObject(object) &&
                !['line', 'i-text', 'textbox', 'text', 'image'].includes(
                    String(object.type || ''),
                ),
        );

        if (fillables.length === 1) {
            return fillables[0];
        }

        const canvasArea = Math.max(
            1,
            getCanvasBaseSize().width * getCanvasBaseSize().height,
        );
        const largeBaseShapes = fillables.filter((object) => {
            const bounds = getObjectBounds(object, true);
            if (!bounds) return false;
            return (
                getObjectArea(object) / canvasArea >= 0.12 &&
                bounds.width >= getCanvasBaseSize().width * 0.25 &&
                bounds.height >= getCanvasBaseSize().height * 0.18
            );
        });

        if (largeBaseShapes.length === 1) {
            return largeBaseShapes[0];
        }

        return null;
    }

    function getFillableObjectSize(object) {
        return {
            width: Math.max(
                1,
                Number(object?.width || 0) * Number(object?.scaleX || 1 || 1),
            ),
            height: Math.max(
                1,
                Number(object?.height || 0) * Number(object?.scaleY || 1 || 1),
            ),
        };
    }

    function normalizeGradientStops(stops) {
        let rawStops = stops;

        if (typeof rawStops === 'string') {
            try {
                rawStops = JSON.parse(rawStops);
            } catch (_error) {
                rawStops = null;
            }
        }

        if (!Array.isArray(rawStops) || !rawStops.length) {
            rawStops = [
                { offset: 0, color: '#F7E3C1' },
                { offset: 100, color: '#EEC18D' },
            ];
        }

        const normalized = rawStops
            .map((stop, index) => {
                const rawOffset =
                    typeof stop?.offset === 'number'
                        ? stop.offset
                        : Number(stop?.offset);
                const offsetValue =
                    Number.isFinite(rawOffset) && rawOffset >= 0 && rawOffset <= 1
                        ? rawOffset * 100
                        : rawOffset;
                return {
                    offset: clamp(
                        Number.isFinite(offsetValue)
                            ? offsetValue
                            : index === 0
                                ? 0
                                : 100,
                        0,
                        100,
                    ),
                    color: normalizeHex(stop?.color || '#F4D3A7') || '#F4D3A7',
                };
            })
            .sort((left, right) => left.offset - right.offset);

        if (normalized.length === 1) {
            normalized.push({
                offset: normalized[0].offset === 0 ? 100 : 0,
                color: normalized[0].color,
            });
        }

        return normalized.slice(0, 8);
    }

    function normalizePatternPreset(preset) {
        const key = String(preset || '')
            .trim()
            .toLowerCase();

        if (CANONICAL_PATTERN_PRESET_MAP.has(key)) {
            return key;
        }

        const compactKey = key
            .replace(/[_\s]+/g, '-')
            .replace(/-+/g, '-');

        if (CANONICAL_PATTERN_PRESET_MAP.has(compactKey)) {
            return compactKey;
        }

        return PATTERN_PRESET_ALIASES[key] ||
            PATTERN_PRESET_ALIASES[compactKey] ||
            PATTERN_PRESET_FALLBACK;
    }

    function getPatternPreviewColor(preset) {
        return (
            CANONICAL_PATTERN_PRESET_MAP.get(normalizePatternPreset(preset))
                ?.preview || '#D8B07F'
        );
    }

    function getPatternPresetOptionsHtml() {
        return CANONICAL_PATTERN_PRESETS.filter((preset) =>
            ['light-oak', 'mid-oak', 'dark-oak'].includes(preset.key),
        ).map(
            (preset) => `<option value="${preset.key}">${preset.label}</option>`,
        ).join('');
    }

    function getDefaultBoardBackgroundFillConfig() {
        const boardType = getActiveBoardTypeConfig();
        const finishKey = getSelectedBoardFinishCanonicalKey();

        if (boardType?.material === 'glass') {
            return {
                mode: 'gradient',
                gradientType: 'linear',
                gradientAngle: 90,
                gradientStops: [
                    { offset: 0, color: '#F9FDFF' },
                    { offset: 45, color: '#E5EEF5' },
                    { offset: 100, color: '#C9D9E6' },
                ],
                followFinishAppearance: true,
            };
        }

        return {
            mode: 'pattern',
            patternPreset: finishKey,
            patternScale: 1,
            followFinishAppearance: true,
        };
    }

    function buildGradientFillForObject(object, config) {
        if (!window.fabric?.Gradient) {
            return rgbaFromHex(config.solidColor || '#F4D3A7', 100);
        }

        const size = getFillableObjectSize(object);
        const stops = normalizeGradientStops(config.gradientStops);
        const gradientType = String(config.gradientType || 'linear');
        const angle = ((Number(config.gradientAngle || 0) % 360) + 360) % 360;
        const centerX = size.width / 2;
        const centerY = size.height / 2;

        if (gradientType === 'radial') {
            return new window.fabric.Gradient({
                type: 'radial',
                coords: {
                    x1: centerX,
                    y1: centerY,
                    r1: 0,
                    x2: centerX,
                    y2: centerY,
                    r2: Math.max(size.width, size.height) / 2,
                },
                colorStops: stops.map((stop) => ({
                    offset: clamp(stop.offset / 100, 0, 1),
                    color: stop.color,
                })),
            });
        }

        const rad = (angle * Math.PI) / 180;
        const halfWidth = size.width / 2;
        const halfHeight = size.height / 2;
        const vectorX = Math.cos(rad);
        const vectorY = Math.sin(rad);

        return new window.fabric.Gradient({
            type: 'linear',
            coords: {
                x1: centerX - vectorX * halfWidth,
                y1: centerY - vectorY * halfHeight,
                x2: centerX + vectorX * halfWidth,
                y2: centerY + vectorY * halfHeight,
            },
            colorStops: stops.map((stop) => ({
                offset: clamp(stop.offset / 100, 0, 1),
                color: stop.color,
            })),
        });
    }


    function buildPatternTextureCanvas(width, height, preset, scale = 1) {
        const texture = document.createElement('canvas');
        const normalizedPreset = normalizePatternPreset(preset);
        const normalizedScale = clamp(Number(scale || 1), 0.5, 2.5);
        texture.width = Math.max(160, Math.round(width));
        texture.height = Math.max(160, Math.round(height));
        const context = texture.getContext('2d');
        const randomSeed = String(normalizedPreset || PATTERN_PRESET_FALLBACK)
            .split('')
            .reduce((total, character) => total + character.charCodeAt(0), 0);

        const randomValue = (index) => {
            const x = Math.sin(randomSeed * 0.11 + index * 12.9898) * 43758.5453;
            return x - Math.floor(x);
        };

        const fillWoodBase = (start, mid, end, highlight, line) => {
            const canvasWidth = texture.width;
            const canvasHeight = texture.height;
            const gradient = context.createLinearGradient(0, 0, canvasWidth, 0);
            gradient.addColorStop(0, start);
            gradient.addColorStop(0.46, mid);
            gradient.addColorStop(1, end);
            context.fillStyle = gradient;
            context.fillRect(0, 0, canvasWidth, canvasHeight);

            context.fillStyle = highlight;
            context.fillRect(0, 0, canvasWidth, canvasHeight);

            const plankCount = Math.max(4, Math.round(canvasWidth / (120 * normalizedScale)));
            const plankWidth = canvasWidth / plankCount;

            for (let plankIndex = 0; plankIndex < plankCount; plankIndex += 1) {
                const plankLeft = plankIndex * plankWidth;
                const bandWidth = plankWidth * (0.14 + randomValue(plankIndex + 18) * 0.14);
                const bandOffset = plankWidth * (0.08 + randomValue(plankIndex + 41) * 0.16);

                context.fillStyle =
                    plankIndex % 2 === 0
                        ? 'rgba(255,255,255,0.035)'
                        : 'rgba(0,0,0,0.02)';
                context.fillRect(plankLeft, 0, plankWidth, canvasHeight);

                context.fillStyle = 'rgba(255,255,255,0.05)';
                context.fillRect(plankLeft + bandOffset, 0, bandWidth, canvasHeight);

                const grainCount = Math.max(5, Math.round(plankWidth / (16 * normalizedScale)));
                for (let grainIndex = 0; grainIndex < grainCount; grainIndex += 1) {
                    const x =
                        plankLeft + ((grainIndex + 0.5) / grainCount) * plankWidth;
                    const swayA =
                        (randomValue(plankIndex * 31 + grainIndex + 5) - 0.5) *
                        (18 * normalizedScale);
                    const swayB =
                        (randomValue(plankIndex * 29 + grainIndex + 17) - 0.5) *
                        (24 * normalizedScale);

                    context.beginPath();
                    context.moveTo(x, -20);
                    context.bezierCurveTo(
                        x + swayA,
                        canvasHeight * 0.24,
                        x + swayB,
                        canvasHeight * 0.62,
                        x + swayA * 0.35,
                        canvasHeight + 20,
                    );
                    context.lineWidth = 1 + (grainIndex % 2);
                    context.strokeStyle = line.replace(
                        '{alpha}',
                        String(
                            (0.08 + randomValue(plankIndex * 13 + grainIndex + 9) * 0.1).toFixed(3),
                        ),
                    );
                    context.stroke();
                }

                context.strokeStyle = 'rgba(83, 51, 26, 0.10)';
                context.lineWidth = 1;
                context.beginPath();
                context.moveTo(plankLeft + 0.5, 0);
                context.lineTo(plankLeft + 0.5, canvasHeight);
                context.stroke();

                const knotCount = Math.max(1, Math.round(canvasHeight / (240 * normalizedScale)));
                for (let knotIndex = 0; knotIndex < knotCount; knotIndex += 1) {
                    const knotX =
                        plankLeft + plankWidth * (0.18 + randomValue(plankIndex * 7 + knotIndex + 90) * 0.64);
                    const knotY =
                        canvasHeight * (0.14 + randomValue(plankIndex * 11 + knotIndex + 120) * 0.72);
                    const knotRadius = 6 + randomValue(plankIndex * 13 + knotIndex + 140) * (14 * normalizedScale);

                    context.beginPath();
                    context.ellipse(
                        knotX,
                        knotY,
                        knotRadius,
                        knotRadius * 0.58,
                        0,
                        0,
                        Math.PI * 2,
                    );
                    context.strokeStyle = 'rgba(82, 46, 20, 0.16)';
                    context.lineWidth = 1.1;
                    context.stroke();
                }
            }
        };

        switch (normalizedPreset) {
            case 'dark-oak':
                fillWoodBase(
                    CANONICAL_WOOD_PATTERN_RECIPES['dark-oak'].start,
                    CANONICAL_WOOD_PATTERN_RECIPES['dark-oak'].mid,
                    CANONICAL_WOOD_PATTERN_RECIPES['dark-oak'].end,
                    CANONICAL_WOOD_PATTERN_RECIPES['dark-oak'].highlight,
                    CANONICAL_WOOD_PATTERN_RECIPES['dark-oak'].line,
                );
                break;
            case 'mid-oak':
                fillWoodBase(
                    CANONICAL_WOOD_PATTERN_RECIPES['mid-oak'].start,
                    CANONICAL_WOOD_PATTERN_RECIPES['mid-oak'].mid,
                    CANONICAL_WOOD_PATTERN_RECIPES['mid-oak'].end,
                    CANONICAL_WOOD_PATTERN_RECIPES['mid-oak'].highlight,
                    CANONICAL_WOOD_PATTERN_RECIPES['mid-oak'].line,
                );
                break;
            case 'glass-frost': {
                const canvasWidth = texture.width;
                const canvasHeight = texture.height;
                const gradient = context.createLinearGradient(0, 0, canvasWidth, canvasHeight);
                gradient.addColorStop(0, '#F8FDFF');
                gradient.addColorStop(0.5, '#E3EEF5');
                gradient.addColorStop(1, '#CDDCE6');
                context.fillStyle = gradient;
                context.fillRect(0, 0, canvasWidth, canvasHeight);
                const particleCount = Math.max(90, Math.round((canvasWidth * canvasHeight) / 1800));
                for (let i = 0; i < particleCount; i += 1) {
                    const x = randomValue(i + 1) * canvasWidth;
                    const y = randomValue(i + 2) * canvasHeight;
                    const radius = 1 + randomValue(i + 3) * 3;
                    context.beginPath();
                    context.fillStyle = `rgba(255,255,255,${(0.08 + randomValue(i + 4) * 0.12).toFixed(3)})`;
                    context.arc(x, y, radius, 0, Math.PI * 2);
                    context.fill();
                }
                break;
            }
            case 'light-oak':
            default:
                fillWoodBase(
                    CANONICAL_WOOD_PATTERN_RECIPES['light-oak'].start,
                    CANONICAL_WOOD_PATTERN_RECIPES['light-oak'].mid,
                    CANONICAL_WOOD_PATTERN_RECIPES['light-oak'].end,
                    CANONICAL_WOOD_PATTERN_RECIPES['light-oak'].highlight,
                    CANONICAL_WOOD_PATTERN_RECIPES['light-oak'].line,
                );
                break;
        }

        return texture;
    }

    function buildPatternTextureCanvasForObject(object, preset, scale = 1) {
        const objectSize = getFillableObjectSize(object);
        return buildPatternTextureCanvas(
            objectSize.width,
            objectSize.height,
            preset,
            scale,
        );
    }

    function getPatternPreviewDataUrl(preset, scale = 1) {
        const texture = buildPatternTextureCanvas(
            CANONICAL_PATTERN_TEXTURE_PREVIEW_SIZE,
            CANONICAL_PATTERN_TEXTURE_PREVIEW_SIZE,
            preset,
            scale,
        );
        return texture.toDataURL('image/png');
    }

    function buildPatternFillForObject(object, config) {
        if (!window.fabric?.Pattern) {
            return getPatternPreviewColor(config.patternPreset);
        }

        return new window.fabric.Pattern({
            source: buildPatternTextureCanvasForObject(
                object,
                normalizePatternPreset(config.patternPreset),
                config.patternScale,
            ),
            // Path-based board fills can extend outside the first pattern tile
            // depending on Fabric's local path coordinates, so let the texture
            // repeat across the full shape instead of leaving unpainted areas.
            repeat: 'repeat',
        });
    }


    function inferObjectFillMode(object) {
        const explicitMode = String(object?.editorFillMode || '').trim();
        if (explicitMode) {
            return explicitMode;
        }

        const fill = object?.fill;
        if (fill && typeof fill === 'object') {
            const fillType = String(fill.type || '').trim().toLowerCase();
            if (fillType === 'pattern' || fill.source || fill.repeat) {
                return 'pattern';
            }
            if (
                fillType === 'linear' ||
                fillType === 'radial' ||
                Array.isArray(fill.colorStops) ||
                fill.coords
            ) {
                return 'gradient';
            }
        }

        if (typeof fill === 'string' && fill.trim()) {
            return 'solid';
        }

        return '';
    }

    function getObjectFillConfig(object) {
        const mode = inferObjectFillMode(object);
        const patternPresetHint = normalizePatternPreset(
            object?.editorPatternPreset ||
                object?.patternPreset ||
                object?.boardFinishKey ||
                object?.board_finish_key,
        );
        const fill = object?.fill;

        if (mode === 'gradient') {
            return {
                mode: 'gradient',
                gradientType: String(
                    object.editorGradientType ||
                        fill?.type ||
                        'linear',
                ),
                gradientAngle: Number(object.editorGradientAngle || 90),
                gradientStops: normalizeGradientStops(
                    object.editorGradientStops || fill?.colorStops || [],
                ),
                followFinishAppearance:
                    object.editorFollowFinishAppearance !== false,
            };
        }

        if (
            mode === 'pattern' ||
            Boolean(object?.editorPatternPreset || object?.patternPreset)
        ) {
            return {
                mode: 'pattern',
                patternPreset: patternPresetHint,
                patternScale: clamp(
                    Number(object.editorPatternScale || 1),
                    0.5,
                    2.5,
                ),
                followFinishAppearance:
                    object.editorFollowFinishAppearance !== false,
            };
        }

        return {
            mode: 'solid',
            solidColor:
                normalizeHex(
                    object?.editorSolidColor || hexFromColor(fill),
                ) || '#F4D3A7',
            solidOpacity: clamp(
                Number(
                    object?.editorSolidOpacity ??
                    alphaFromColor(fill || 'rgba(244,211,167,1)'),
                ),
                0,
                100,
            ),
            followFinishAppearance:
                object?.editorFollowFinishAppearance !== false,
        };
    }

    function applyObjectFillConfig(object, config = {}, options = {}) {
        if (!object || !isFillableObject(object)) return;
        const normalizedMode = String(config.mode || 'solid').trim() || 'solid';
        const markUserCustomized = options.markUserCustomized === true;
        const followFinishAppearance =
            options.followFinishAppearance ??
            (markUserCustomized
                ? false
                : config.followFinishAppearance ?? object.editorFollowFinishAppearance);

        if (normalizedMode === 'gradient') {
            object.set(
                'fill',
                buildGradientFillForObject(object, {
                    gradientType: config.gradientType,
                    gradientAngle: config.gradientAngle,
                    gradientStops: config.gradientStops,
                }),
            );
            object.set({
                editorFillMode: 'gradient',
                editorGradientType:
                    String(config.gradientType || 'linear') === 'radial'
                        ? 'radial'
                        : 'linear',
                editorGradientAngle: Number(config.gradientAngle || 90),
                editorGradientStops: normalizeGradientStops(
                    config.gradientStops,
                ),
                editorPatternPreset: '',
                editorPatternScale: '',
                editorSolidColor:
                    normalizeHex(config.solidColor || '#F4D3A7') || '#F4D3A7',
                editorSolidOpacity: 100,
                editorFollowFinishAppearance:
                    followFinishAppearance !== false,
            });
        } else if (normalizedMode === 'pattern') {
            const normalizedPatternPreset = normalizePatternPreset(
                config.patternPreset,
            );
            object.set(
                'fill',
                buildPatternFillForObject(object, {
                    patternPreset: normalizedPatternPreset,
                    patternScale: config.patternScale,
                }),
            );
            object.set({
                editorFillMode: 'pattern',
                editorPatternPreset:
                    normalizedPatternPreset,
                editorPatternScale: clamp(
                    Number(config.patternScale || 1),
                    0.5,
                    2.5,
                ),
                editorGradientType: '',
                editorGradientAngle: '',
                editorGradientStops: [],
                editorSolidColor:
                    getPatternPreviewColor(normalizedPatternPreset) || '#D8B07F',
                editorSolidOpacity: 100,
                editorFollowFinishAppearance:
                    followFinishAppearance !== false,
            });

            setSwatch('fillColor', {
                color:
                    getPatternPreviewColor(normalizedPatternPreset) ||
                    '#D8B07F',
                image: getPatternPreviewDataUrl(
                    normalizedPatternPreset,
                    config.patternScale,
                ),
            });
        } else {
            const solidColor =
                normalizeHex(config.solidColor || '#F4D3A7') || '#F4D3A7';
            const solidOpacity = clamp(Number(config.solidOpacity || 100), 0, 100);

            object.set('fill', rgbaFromHex(solidColor, solidOpacity));
            object.set({
                editorFillMode: 'solid',
                editorSolidColor: solidColor,
                editorSolidOpacity: solidOpacity,
                editorGradientType: '',
                editorGradientAngle: '',
                editorGradientStops: [],
                editorPatternPreset: '',
                editorPatternScale: '',
                editorFollowFinishAppearance:
                    followFinishAppearance !== false,
            });
        }

        object.dirty = true;
        if (typeof object.setCoords === 'function') {
            object.setCoords();
        }

        if (!options.silent && canvas) {
            canvas.requestRenderAll();
        }
    }

    function rehydrateAdvancedFills(targetCanvas = canvas) {
        if (!targetCanvas) return;

        targetCanvas.getObjects().forEach((object) => {
            if (!isFillableObject(object)) return;
            if (
                !String(object.editorFillMode || '').trim() &&
                !object.editorPatternPreset &&
                !object.patternPreset
            ) {
                return;
            }

            applyObjectFillConfig(object, getObjectFillConfig(object), {
                silent: true,
                followFinishAppearance: object.editorFollowFinishAppearance !== false,
            });
        });

        targetCanvas.requestRenderAll();
    }

    function syncBoardFillToBoardGeometry() {
        if (!canvas) return false;

        let changed = false;
        const boardObjects = getBoardBackgroundObjects();

        boardObjects.forEach((object) => {
            if (!object) return;

            if (
                String(object.type || '') === 'path' &&
                isEditableBoardBackgroundObject(object)
            ) {
                const replacement = rebuildEditableBoardBackgroundPathObject(object, {
                    profileKey: honourBoardPricingState.boardStyleKey,
                    boardSizeKey: honourBoardPricingState.sizeKey,
                });
                if (replacement) {
                    changed = true;
                }
                return;
            }

            if (isFillableObject(object)) {
                refreshBoardObjectFillGeometry(object, { silent: true });
                changed = true;
            }
        });

        if (changed) {
            canvas.requestRenderAll();
        }

        return changed;
    }

    function renderAdvancedGradientStopRows(stops) {
        const panel =
            advancedFillControlsRoot?.isConnected
                ? advancedFillControlsRoot
                : document.getElementById('advancedFillControls');
        const list = panel?.querySelector('[data-advanced-fill-stop-list]');
        if (!list) return;

        const normalizedStops = normalizeGradientStops(stops);
        list.innerHTML = normalizedStops
            .map(
                (stop, index) => `
                    <div data-stop-row style="display:flex; gap:8px; align-items:center; margin-top:8px;">
                        <button
                            type="button"
                            data-stop-color-trigger="${index}"
                            style="width:44px; height:32px; padding:0; border:1px solid rgba(148,163,184,0.45); border-radius:8px; background:#fff; cursor:pointer; overflow:hidden; flex:0 0 auto;"
                        >
                            <span
                                data-stop-color-preview
                                style="display:block; width:100%; height:100%; background:${stop.color};"
                            ></span>
                        </button>
                        <input type="hidden" data-stop-color value="${stop.color}">
                        <input type="number" data-stop-offset min="0" max="100" step="1" value="${Math.round(stop.offset)}" style="flex:1; min-width:0; padding:6px 8px; border:1px solid rgba(148,163,184,0.45); border-radius:8px; background:#fff;">
                        <span style="font-size:12px; color:#475569;">%</span>
                        <button type="button" data-remove-stop="${index}" style="border:1px solid rgba(148,163,184,0.45); background:#fff; color:#334155; border-radius:8px; padding:6px 8px; cursor:pointer;">×</button>
                    </div>
                `,
            )
            .join('');
    }

    function syncAdvancedFillPanelVisibility(mode) {
        const panel = ensureAdvancedFillPanel();
        if (!panel) return;

        const gradientSection = panel.querySelector('[data-advanced-fill-gradient]');
        const patternSection = panel.querySelector('[data-advanced-fill-pattern-section]');

        if (gradientSection) {
            gradientSection.style.display = mode === 'gradient' ? 'block' : 'none';
        }
        if (patternSection) {
            patternSection.style.display = mode === 'pattern' ? 'block' : 'none';
        }
    }

    function readAdvancedFillConfigFromPanel() {
        const panel = ensureAdvancedFillPanel();
        if (!panel) return null;

        const mode =
            panel.querySelector('[data-advanced-fill-mode]')?.value || 'solid';
        const gradientType =
            panel.querySelector('[data-advanced-fill-gradient-type]')?.value ||
            'linear';
        const gradientAngle = Number(
            panel.querySelector('[data-advanced-fill-angle]')?.value || 90,
        );
        const patternPreset =
            normalizePatternPreset(
                panel.querySelector('[data-advanced-fill-pattern-preset]')?.value,
            );
        const patternScale = Number(
            panel.querySelector('[data-advanced-fill-scale]')?.value || 1,
        );
        const stops = Array.from(
            panel.querySelectorAll('[data-stop-row]'),
        ).map((row) => ({
            color:
                normalizeHex(
                    row.querySelector('[data-stop-color]')?.value || '#F4D3A7',
                ) || '#F4D3A7',
            offset: clamp(
                Number(row.querySelector('[data-stop-offset]')?.value || 0),
                0,
                100,
            ),
        }));

        return {
            mode,
            gradientType,
            gradientAngle,
            gradientStops: normalizeGradientStops(stops),
            patternPreset,
            patternScale,
        };
    }

    function syncAdvancedFillPanel(object = getActiveObject()) {
        const panel = ensureAdvancedFillPanel();
        if (!panel) return;

        if (!object || !isFillableObject(object)) {
            panel.style.display = 'none';
            return;
        }

        panel.style.display = 'block';
        const config = getObjectFillConfig(object);
        const modeField = panel.querySelector('[data-advanced-fill-mode]');
        const gradientTypeField = panel.querySelector(
            '[data-advanced-fill-gradient-type]',
        );
        const angleField = panel.querySelector('[data-advanced-fill-angle]');
        const angleOutput = panel.querySelector('[data-advanced-fill-angle-output]');
        const patternField = panel.querySelector('[data-advanced-fill-pattern-preset]');
        const scaleField = panel.querySelector('[data-advanced-fill-scale]');
        const scaleOutput = panel.querySelector('[data-advanced-fill-scale-output]');

        if (modeField) modeField.value = config.mode || 'solid';
        if (gradientTypeField) {
            gradientTypeField.value = config.gradientType || 'linear';
        }
        if (angleField) angleField.value = Number(config.gradientAngle || 90);
        if (angleOutput) {
            angleOutput.textContent = `${Math.round(Number(config.gradientAngle || 90))}°`;
        }
        if (patternField) {
            patternField.value = normalizePatternPreset(config.patternPreset);
        }
        if (scaleField) {
            scaleField.value = String(config.patternScale || 1);
        }
        if (scaleOutput) {
            scaleOutput.textContent = `${Number(config.patternScale || 1).toFixed(1)}x`;
        }

        renderAdvancedGradientStopRows(config.gradientStops);
        syncAdvancedFillPanelVisibility(config.mode || 'solid');
    }

    function applyAdvancedFillFromPanel(options = {}) {
        if (!canvas) return;
        const objects = getSelectedCanvasObjects().filter((object) =>
            isFillableObject(object),
        );
        if (!objects.length) return;

        const config = readAdvancedFillConfigFromPanel();
        if (!config) return;
        const boardTarget = getCurrentBoardFinishTarget();
        const appliesToBoardTarget = objects.some(
            (object) => object === boardTarget || isEditableBoardBackgroundObject(object),
        );

        objects.forEach((object) => {
            applyObjectFillConfig(object, config, {
                markUserCustomized:
                    options.markUserCustomized !== false &&
                    isEditableBoardBackgroundObject(object),
            });
        });

        if (
            config.mode === 'pattern' &&
            appliesToBoardTarget &&
            options.syncFinish !== false
        ) {
            setBoardFinish(config.patternPreset, 'advanced-fill', {
                target: boardTarget || objects[0],
                save: false,
                render: true,
            });
        }

        updateSelectionUI();
        canvas.requestRenderAll();
        if (options.save !== false) {
            saveState();
        }
    }

    function ensureAdvancedFillPanel() {
        if (advancedFillControlsRoot?.isConnected) {
            return advancedFillControlsRoot;
        }

        if (isBuildingAdvancedFillPanel) {
            return advancedFillControlsRoot || document.getElementById('advancedFillControls');
        }

        const fillColorField = document.getElementById('fillColor');
        if (!fillColorField) return null;

        const host =
            fillColorField.closest('.tab') ||
            fillColorField.closest('.tab-panel') ||
            fillColorField.closest('.sidebar-body') ||
            fillColorField.closest('.right-panel') ||
            fillColorField.closest('.side-panel') ||
            fillColorField.parentElement?.parentElement ||
            fillColorField.parentElement;

        if (!host) return null;

        isBuildingAdvancedFillPanel = true;

        try {
            const existingPanel = document.getElementById('advancedFillControls');
            if (existingPanel) {
                advancedFillControlsRoot = existingPanel;
                return existingPanel;
            }

            const panel = document.createElement('div');
            panel.id = 'advancedFillControls';
            panel.className = 'editor-themed-panel editor-advanced-fill-panel';
            panel.style.cssText =
                'display:none; margin-top:16px; width:100%; max-width:100%; box-sizing:border-box; clear:both;';
            panel.innerHTML = `
                <div class="editor-panel-header" style="display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:12px;">
                    <div>
                        <div class="editor-panel-title" style="font-size:13px; font-weight:700;">Advanced fill</div>
                        <div class="editor-panel-description" style="font-size:12px;">Solid, multi-stop gradient, or generated patterns.</div>
                    </div>
                </div>
                <label class="editor-field" style="display:block; margin-bottom:12px;">
                    <span class="editor-label" style="display:block; font-size:12px; font-weight:600; margin-bottom:6px;">Fill mode</span>
                    <select data-advanced-fill-mode class="editor-input" style="width:100%; padding:8px 10px; border-radius:10px;">
                        <option value="solid">Solid</option>
                        <option value="gradient">Gradient</option>
                        <option value="pattern">Pattern</option>
                    </select>
                </label>
                <div data-advanced-fill-gradient style="display:none;">
                    <label class="editor-field" style="display:block; margin-bottom:12px;">
                        <span class="editor-label" style="display:block; font-size:12px; font-weight:600; margin-bottom:6px;">Gradient type</span>
                        <select data-advanced-fill-gradient-type class="editor-input" style="width:100%; padding:8px 10px; border-radius:10px;">
                            <option value="linear">Linear</option>
                            <option value="radial">Radial</option>
                        </select>
                    </label>
                    <label class="editor-field" style="display:block; margin-bottom:12px;">
                        <span class="editor-label editor-label-row" style="display:flex; align-items:center; justify-content:space-between; font-size:12px; font-weight:600; margin-bottom:6px;">
                            <span>Angle</span>
                            <span data-advanced-fill-angle-output>90°</span>
                        </span>
                        <input type="range" min="0" max="360" step="1" value="90" data-advanced-fill-angle style="width:100%;">
                    </label>
                    <div class="editor-label" style="font-size:12px; font-weight:600;">Gradient stops</div>
                    <div data-advanced-fill-stop-list></div>
                    <button type="button" data-advanced-fill-add-stop class="editor-button editor-button-dashed" style="margin-top:10px; border-radius:10px; padding:8px 10px; cursor:pointer; width:100%;">Add color stop</button>
                </div>
                <div data-advanced-fill-pattern-section style="display:none;">
                    <label class="editor-field" style="display:block; margin-bottom:12px;">
                        <span class="editor-label" style="display:block; font-size:12px; font-weight:600; margin-bottom:6px;">Pattern preset</span>
                        <select data-advanced-fill-pattern-preset class="editor-input" style="width:100%; padding:8px 10px; border-radius:10px;">
                            ${getPatternPresetOptionsHtml()}
                        </select>
                    </label>
                    <label class="editor-field" style="display:block;">
                        <span class="editor-label editor-label-row" style="display:flex; align-items:center; justify-content:space-between; font-size:12px; font-weight:600; margin-bottom:6px;">
                            <span>Pattern scale</span>
                            <span data-advanced-fill-scale-output>1.0x</span>
                        </span>
                        <input type="range" min="0.5" max="2.5" step="0.1" value="1" data-advanced-fill-scale style="width:100%;">
                    </label>
                </div>
            `;

            host.appendChild(panel);
            advancedFillControlsRoot = panel;

            const modeField = panel.querySelector('[data-advanced-fill-mode]');
            const gradientTypeField = panel.querySelector('[data-advanced-fill-gradient-type]');
            const angleField = panel.querySelector('[data-advanced-fill-angle]');
            const patternField = panel.querySelector('[data-advanced-fill-pattern-preset]');
            const scaleField = panel.querySelector('[data-advanced-fill-scale]');
            const addStopButton = panel.querySelector('[data-advanced-fill-add-stop]');

            modeField?.addEventListener('change', () => {
                syncAdvancedFillPanelVisibility(modeField.value);
                applyAdvancedFillFromPanel();
            });
            gradientTypeField?.addEventListener('change', () => {
                applyAdvancedFillFromPanel();
            });
            angleField?.addEventListener('input', () => {
                const output = panel.querySelector('[data-advanced-fill-angle-output]');
                if (output) {
                    output.textContent = `${Math.round(Number(angleField.value || 0))}°`;
                }
                applyAdvancedFillFromPanel({ save: false });
            });
            angleField?.addEventListener('change', () => {
                applyAdvancedFillFromPanel();
            });
            patternField?.addEventListener('change', () => {
                const target = getCurrentBoardFinishTarget();
                const selectedObjects = getSelectedCanvasObjects();
                const appliesToBoardTarget =
                    target && selectedObjects.some((object) => object === target);

                if (appliesToBoardTarget) {
                    handleFinishPresetChange(patternField.value);
                    return;
                }

                applyAdvancedFillFromPanel({ syncFinish: false });
            });
            scaleField?.addEventListener('input', () => {
                const output = panel.querySelector('[data-advanced-fill-scale-output]');
                if (output) {
                    output.textContent = `${Number(scaleField.value || 1).toFixed(1)}x`;
                }
                applyAdvancedFillFromPanel({ save: false });
            });
            scaleField?.addEventListener('change', () => {
                applyAdvancedFillFromPanel();
            });
            addStopButton?.addEventListener('click', () => {
                const config = readAdvancedFillConfigFromPanel() || {
                    gradientStops: [
                        { offset: 0, color: '#F7E3C1' },
                        { offset: 100, color: '#EEC18D' },
                    ],
                };
                const nextStops = normalizeGradientStops(config.gradientStops);
                if (nextStops.length >= 8) return;
                const lastOffset = nextStops[nextStops.length - 1]?.offset ?? 100;
                nextStops.push({
                    offset: Math.min(100, lastOffset),
                    color:
                        nextStops[nextStops.length - 1]?.color || '#D79F65',
                });
                renderAdvancedGradientStopRows(nextStops);
                applyAdvancedFillFromPanel();
            });

            panel.addEventListener('input', (event) => {
                const target = event.target;
                if (
                    target?.matches('[data-stop-color]') ||
                    target?.matches('[data-stop-offset]')
                ) {
                    applyAdvancedFillFromPanel({ save: false });
                }
            });

            panel.addEventListener('change', (event) => {
                const target = event.target;
                if (
                    target?.matches('[data-stop-color]') ||
                    target?.matches('[data-stop-offset]')
                ) {
                    applyAdvancedFillFromPanel();
                }
            });

            panel.addEventListener('click', (event) => {
                const stopColorTrigger = event.target.closest(
                    '[data-stop-color-trigger]',
                );
                if (stopColorTrigger) {
                    event.preventDefault();
                    event.stopPropagation();
                    openPicker(
                        stopColorTrigger,
                        `gradient-stop:${stopColorTrigger.dataset.stopColorTrigger}`,
                    );
                    return;
                }

                const removeButton = event.target.closest('[data-remove-stop]');
                if (!removeButton) return;

                const config = readAdvancedFillConfigFromPanel();
                const nextStops = normalizeGradientStops(config?.gradientStops).filter(
                    (_stop, index) => index !== Number(removeButton.dataset.removeStop),
                );
                renderAdvancedGradientStopRows(nextStops);
                applyAdvancedFillFromPanel();
            });

            return panel;
        } finally {
            isBuildingAdvancedFillPanel = false;
        }
    }

    function replaceBoardBackgroundImagesWithEditableObjects() {
        if (!canvas || !window.fabric) return;

        const boardImages = canvas.getObjects().filter((object) => {
            const name = String(object?.name || '');
            const role = String(object?.editorRole || '');
            return (
                object?.type === 'image' &&
                (role === 'board-background' ||
                    role === 'board-managed-background' ||
                    role === 'board-base' ||
                    role === 'board' ||
                    name.includes('plaque-board-background') ||
                    name.includes('plaque-wood-background'))
            );
        });

        boardImages.forEach((imageObject) => {
            const bounds =
                typeof imageObject.getBoundingRect === 'function'
                    ? imageObject.getBoundingRect(true, true)
                    : {
                        left: Number(imageObject.left || 0),
                        top: Number(imageObject.top || 0),
                        width:
                            Number(imageObject.width || 0) *
                            Number(imageObject.scaleX || 1),
                        height:
                            Number(imageObject.height || 0) *
                            Number(imageObject.scaleY || 1),
                    };
            const objectIndex = canvas.getObjects().indexOf(imageObject);
            const boardPath = getBoardShapePath(
                honourBoardPricingState.boardStyleKey,
                bounds.width,
                bounds.height,
            );
            const editableBackground = new window.fabric.Path(boardPath, {
                left: bounds.left,
                top: bounds.top,
                originX: 'left',
                originY: 'top',
                fill: getDefaultEditableBoardBackgroundFill(),
                stroke: 'rgba(0,0,0,0)',
                strokeWidth: 0,
                selectable: true,
                evented: true,
                editable: false,
                boardManaged: false,
                editorRole: 'board-background',
                name: 'editable-board-background',
                userCreated: false,
            });

            applyObjectFillConfig(
                editableBackground,
                getDefaultBoardBackgroundFillConfig(),
                {
                    silent: true,
                    followFinishAppearance: true,
                },
            );

            canvas.remove(imageObject);
            if (objectIndex >= 0) {
                canvas.insertAt(editableBackground, objectIndex);
            } else {
                canvas.add(editableBackground);
                canvas.sendToBack(editableBackground);
            }
        });
    }

    function getBoardRenderBounds() {
        if (!canvas) return null;

        const boardObjects = getBoardBackgroundObjects();
        if (!boardObjects.length) {
            return null;
        }

        const bounds = boardObjects.reduce(
            (acc, object) => {
                const coords =
                    typeof object.getCoords === 'function'
                        ? object.getCoords()
                        : [];
                const points =
                    Array.isArray(coords) && coords.length
                        ? coords
                        : [
                            { x: object.left || 0, y: object.top || 0 },
                            {
                                x: (object.left || 0) + (object.width || 0),
                                y: (object.top || 0) + (object.height || 0),
                            },
                        ];

                const xs = points.map((point) => Number(point.x || 0));
                const ys = points.map((point) => Number(point.y || 0));
                const left = Math.min(...xs);
                const top = Math.min(...ys);
                const right = Math.max(...xs);
                const bottom = Math.max(...ys);

                acc.left = Math.min(acc.left, left);
                acc.top = Math.min(acc.top, top);
                acc.right = Math.max(acc.right, right);
                acc.bottom = Math.max(acc.bottom, bottom);
                return acc;
            },
            {
                left: Number.POSITIVE_INFINITY,
                top: Number.POSITIVE_INFINITY,
                right: Number.NEGATIVE_INFINITY,
                bottom: Number.NEGATIVE_INFINITY,
            },
        );

        if (!Number.isFinite(bounds.left)) {
            return null;
        }

        return {
            left: bounds.left,
            top: bounds.top,
            width: Math.max(1, bounds.right - bounds.left),
            height: Math.max(1, bounds.bottom - bounds.top),
        };
    }

    function insetBounds(bounds, paddingX, paddingY) {
        if (!bounds) return null;

        const nextPaddingX = Math.max(
            0,
            Math.min(paddingX, bounds.width * 0.2),
        );
        const nextPaddingY = Math.max(
            0,
            Math.min(paddingY, bounds.height * 0.2),
        );

        return {
            left: bounds.left + nextPaddingX,
            top: bounds.top + nextPaddingY,
            width: Math.max(1, bounds.width - nextPaddingX * 2),
            height: Math.max(1, bounds.height - nextPaddingY * 2),
        };
    }

    function getWatermarkTargetBounds() {
        const boardBounds = getBoardRenderBounds();
        if (!boardBounds) return null;

        return insetBounds(
            boardBounds,
            Math.max(18, boardBounds.width * 0.05),
            Math.max(18, boardBounds.height * 0.05),
        );
    }
    function getSmoothHillGeometry(width, height) {
        const w = Math.max(1, Number(width || 1));
        const h = Math.max(1, Number(height || 1));
        const legacyRise = Math.round(h * 0.27 * 1000) / 1000;
        const widthLimitedRise = Math.round(w * 0.14 * 1000) / 1000;
        const heightLimitedRise = Math.round(h * 0.18 * 1000) / 1000;
        const isSixHundredWidth = Math.abs(w - 600) <= 1;
        const shoulderY = Math.round(
            (isSixHundredWidth
                ? Math.min(h * 0.14, w * 0.2)
                : Math.min(legacyRise, widthLimitedRise, heightLimitedRise)) * 1000,
        ) / 1000;
        const sampleCount = Math.max(24, Math.min(32, Math.round(w / 50)));

        return {
            w,
            h,
            shoulderY,
            peakY: 0,
            sampleCount,
            leftControl1X: Math.round(w * 0.18 * 1000) / 1000,
            leftControl2X: Math.round(w * 0.28 * 1000) / 1000,
            rightControl1X: Math.round(w * 0.72 * 1000) / 1000,
            rightControl2X: Math.round(w * 0.82 * 1000) / 1000,
        };
    }
    function getBoardShapePath(styleKey, width, height) {
        const radius = 20;

        // Keep Hill Top under local control so the same corrected geometry
        // is used regardless of the external template utility.
        if (styleKey === 'hill-top') {
            return getHillPanelPath(width, height, radius);
        }

        const utils = window.HONOUR_BOARD_TEMPLATE_UTILS || {};
        if (typeof utils.createHonourBoardShapePath === 'function') {
            return utils.createHonourBoardShapePath(
                styleKey,
                width,
                height,
            );
        }

        if (styleKey === 'gable-top') {
            const roofBaseY = Math.round(height * 0.23);

            return `M 0 ${roofBaseY}
            L ${width / 2} 0
            L ${width} ${roofBaseY}
            L ${width} ${height - radius}
            Q ${width} ${height} ${width - radius} ${height}
            L ${radius} ${height}
            Q 0 ${height} 0 ${height - radius}
            Z`;
        }

        return `M ${radius} 0
        L ${width - radius} 0
        Q ${width} 0 ${width} ${radius}
        L ${width} ${height - radius}
        Q ${width} ${height} ${width - radius} ${height}
        L ${radius} ${height}
        Q 0 ${height} 0 ${height - radius}
        L 0 ${radius}
        Q 0 0 ${radius} 0
        Z`;
    }
    function getCanonicalModularShapePoints(styleKey, width, height) {
        const w = Math.max(1, Number(width || 1));
        const h = Math.max(1, Number(height || 1));

        /*
         * Hill must be handled locally.
         *
         * A Fabric Polygon cannot contain a real Bézier curve, so use enough
         * sampled points that the outline appears smooth while remaining editable.
         */
        if (styleKey === 'hill') {
            const {
                shoulderY,
                peakY,
                sampleCount,
                leftControl1X,
                leftControl2X,
                rightControl1X,
                rightControl2X,
            } = getSmoothHillGeometry(w, h);

            const roundPoint = (value) =>
                Math.round(value * 1000) / 1000;

            const sampleCubic = (
                start,
                control1,
                control2,
                end,
                t,
            ) => {
                const inverse = 1 - t;

                return {
                    x:
                        inverse ** 3 * start.x +
                        3 * inverse ** 2 * t * control1.x +
                        3 * inverse * t ** 2 * control2.x +
                        t ** 3 * end.x,
                    y:
                        inverse ** 3 * start.y +
                        3 * inverse ** 2 * t * control1.y +
                        3 * inverse * t ** 2 * control2.y +
                        t ** 3 * end.y,
                };
            };

            const segmentCount = sampleCount;

            const sampleCurve = (
                start,
                control1,
                control2,
                end,
            ) =>
                Array.from({ length: segmentCount }, (_, index) => {
                    const t = (index + 1) / segmentCount;
                    const point = sampleCubic(
                        start,
                        control1,
                        control2,
                        end,
                        t,
                    );

                    return {
                        x: roundPoint(point.x),
                        y: roundPoint(point.y),
                    };
                });

            const leftShoulder = {
                x: 0,
                y: shoulderY,
            };

            const centrePeak = {
                x: w * 0.5,
                y: peakY,
            };

            const rightShoulder = {
                x: w,
                y: shoulderY,
            };

            const leftCurve = sampleCurve(
                leftShoulder,
                {
                    x: leftControl1X,
                    y: shoulderY,
                },
                {
                    x: leftControl2X,
                    y: peakY,
                },
                centrePeak,
            );

            const rightCurve = sampleCurve(
                centrePeak,
                {
                    x: rightControl1X,
                    y: peakY,
                },
                {
                    x: rightControl2X,
                    y: shoulderY,
                },
                rightShoulder,
            );

            return [
                leftShoulder,
                ...leftCurve.slice(0, -1),
                centrePeak,
                ...rightCurve.slice(0, -1),
                rightShoulder,
                { x: w, y: h },
                { x: 0, y: h },
            ];
        }

        const utils = window.HONOUR_BOARD_TEMPLATE_UTILS || {};
        if (
            typeof utils.createHonourBoardModularShapePoints ===
            'function'
        ) {
            return utils.createHonourBoardModularShapePoints(
                styleKey,
                width,
                height,
            );
        }

        if (styleKey === 'gable') {
            const roofBaseY = Math.round(h * 0.23);

            return [
                { x: 0, y: roofBaseY },
                { x: Math.round(w / 2), y: 0 },
                { x: w, y: roofBaseY },
                { x: w, y: h },
                { x: 0, y: h },
            ];
        }

        return [
            { x: 0, y: 0 },
            { x: w, y: 0 },
            { x: w, y: h },
            { x: 0, y: h },
        ];
    }

    function getCompatibleFabricPathData(path, fallbackWidth = 1, fallbackHeight = 1) {
        const safeWidth = Math.max(1, Number(fallbackWidth || 1));
        const safeHeight = Math.max(1, Number(fallbackHeight || 1));
        const rectFallback = [
            ['M', 0, 0],
            ['L', safeWidth, 0],
            ['L', safeWidth, safeHeight],
            ['L', 0, safeHeight],
            ['Z'],
        ];

        if (!path || !window.fabric?.Path) {
            return rectFallback;
        }

        if (typeof window.fabric.Path.parsePath === 'function') {
            return window.fabric.Path.parsePath(path);
        }

        try {
            const tempPath = new window.fabric.Path(path);
            if (Array.isArray(tempPath?.path) && tempPath.path.length) {
                return tempPath.path;
            }
        } catch (error) {
            console.warn('Fabric path compatibility fallback failed:', error);
        }

        return rectFallback;
    }

    function findPinstripeBorderObject() {
        return getBoardObjectByRole('pinstripe-border');
    }

    function syncPinstripeBorderObject() {
        if (!canvas || !window.fabric) return false;

        const shouldShow = Boolean(
            honourBoardPricingState.extras?.pinstripeBorder,
        );
        const existing = findPinstripeBorderObject();

        if (!shouldShow) {
            if (existing) {
                canvas.remove(existing);
                canvas.requestRenderAll();
                return true;
            }

            return false;
        }

        const boardBounds = getBoardRenderBounds();
        if (!boardBounds) return false;

        const inset = Math.max(
            14,
            Math.min(boardBounds.width, boardBounds.height) * 0.024,
        );
        const width = Math.max(1, boardBounds.width - inset * 2);
        const height = Math.max(1, boardBounds.height - inset * 2);
        const path = getBoardShapePath(
            honourBoardPricingState.boardStyleKey,
            width,
            height,
        );
        const boardType = getActiveBoardTypeConfig();
        const stroke =
            boardType?.material === 'glass'
                ? 'rgba(255,255,255,0.82)'
                : '#F2D89A';
        const strokeWidth = Math.max(2, Math.min(width, height) * 0.0045);

        if (existing) {
            existing.set({
                left: boardBounds.left + inset,
                top: boardBounds.top + inset,
                fill: 'rgba(0,0,0,0)',
                stroke,
                strokeWidth,
                selectable: false,
                evented: false,
                hoverCursor: 'default',
                opacity: 0.98,
                name: 'pinstripe-border',
                boardManaged: true,
                editorRole: 'pinstripe-border',
                boardStyleKey: honourBoardPricingState.boardStyleKey || '',
                boardSizeKey: honourBoardPricingState.sizeKey || '',
                excludeFromExport: false,
            });
            if (typeof existing.setCoords === 'function') {
                existing.setCoords();
            }
            canvas.requestRenderAll();
            return true;
        }

        const border = new window.fabric.Path(path, {
            left: boardBounds.left + inset,
            top: boardBounds.top + inset,
            fill: 'rgba(0,0,0,0)',
            stroke,
            strokeWidth,
            selectable: false,
            evented: false,
            hoverCursor: 'default',
            opacity: 0.98,
            name: 'pinstripe-border',
            boardManaged: true,
            editorRole: 'pinstripe-border',
            boardStyleKey: honourBoardPricingState.boardStyleKey || '',
            boardSizeKey: honourBoardPricingState.sizeKey || '',
            excludeFromExport: false,
        });

        canvas.add(border);
        if (typeof border.moveTo === 'function') {
            border.moveTo(canvas.getObjects().length - 1);
        }
        canvas.requestRenderAll();
        return true;
    }

    function syncEditorDrivenOptionalExtras(options = {}) {
        const shouldRender = options.render !== false;
        const previousFinishKey = String(honourBoardPricingState.finishKey || '');
        const previousExtras = getSanitizedExtrasState(
            honourBoardPricingState.extras || {},
        );
        let changed = false;

        honourBoardPricingState.extras =
            getEffectiveExtrasState(previousExtras);
        if (
            JSON.stringify(previousExtras) !==
            JSON.stringify(honourBoardPricingState.extras)
        ) {
            changed = true;
        }

        const finishChanged =
            previousFinishKey !== String(honourBoardPricingState.finishKey || '');

        if (syncPinstripeBorderObject()) {
            changed = true;
        }

        if (finishChanged) {
            populatePricingSelectorsFromTemplates();
        }

        if (shouldRender && changed) {
            renderExtrasList();
        }

        if (changed || shouldRender || finishChanged) {
            syncPricingSummaryUI();
        }

        return {
            changed,
            finishChanged,
        };
    }

    function getOffsetWithinAncestor(element, ancestor) {
        if (!element || !ancestor) {
            return { left: 0, top: 0 };
        }

        let left = 0;
        let top = 0;
        let current = element;

        while (current && current !== ancestor) {
            left += current.offsetLeft || 0;
            top += current.offsetTop || 0;
            current = current.offsetParent;
        }

        if (current === ancestor) {
            return { left, top };
        }

        const elementRect = element.getBoundingClientRect();
        const ancestorRect = ancestor.getBoundingClientRect();

        return {
            left: elementRect.left - ancestorRect.left,
            top: elementRect.top - ancestorRect.top,
        };
    }

    function applyDarkOakFilterToBoardObject(object) {
        if (
            !window.fabric?.Image?.filters ||
            typeof object.applyFilters !== 'function'
        )
            return;

        object.filters = [
            new window.fabric.Image.filters.Brightness({ brightness: -0.18 }),
            new window.fabric.Image.filters.Contrast({ contrast: 0.22 }),
            new window.fabric.Image.filters.Saturation({ saturation: -0.14 }),
        ];

        if (window.fabric.Image.filters.BlendColor) {
            object.filters.push(
                new window.fabric.Image.filters.BlendColor({
                    color: '#2f1607',
                    mode: 'tint',
                    alpha: 0.32,
                }),
            );
        }

        object.applyFilters();
    }

    function applyBoardFinishAppearance() {
        if (!canvas) return;
        const boardType = getActiveBoardTypeConfig();
        const isWoodBoard = boardType?.material === 'wood';
        const finishKey = getSelectedBoardFinishCanonicalKey();

        getBoardBackgroundObjects().forEach((object) => {
            if (object?.type === 'image') {
                object.filters = [];

                if (isWoodBoard && finishKey === 'dark-oak') {
                    applyDarkOakFilterToBoardObject(object);
                } else if (typeof object.applyFilters === 'function') {
                    object.applyFilters();
                }
                return;
            }

            if (
                isFillableObject(object) &&
                object.editorFollowFinishAppearance !== false
            ) {
                const fillConfig = getObjectFillConfig(object);
                applyObjectFillConfig(
                    object,
                    fillConfig,
                    {
                        silent: true,
                        followFinishAppearance: true,
                    },
                );
            }
        });

        syncCanvasBackgroundField();
        canvas.requestRenderAll();
    }

    function getBoardFinishPricingOptions() {
        const configuredFinishPricing = Array.isArray(
            getExportSettings().finishPricing,
        )
            ? getExportSettings().finishPricing
            : [];
        const configuredByKey = Object.fromEntries(
            configuredFinishPricing.map((finish) => [
                normalizeBoardFinishKey(finish.key),
                finish,
            ]),
        );
        const extras = Array.isArray(getPricingData().extras)
            ? getPricingData().extras
            : Object.values(getPricingData().extras || {});
        const extraByKey = Object.fromEntries(
            extras.map((extra) => [String(extra.key || ''), extra]),
        );

        return BOARD_FINISH_CANONICAL_KEYS.map((finishKey) => {
            const extraKey = getBoardFinishExtraKey(finishKey);
            const configured = configuredByKey[finishKey] || null;
            const extra = extraKey ? extraByKey[extraKey] : null;
            const isIncluded = finishKey === 'light-oak';

            return {
                key: finishKey,
                extraKey,
                label: isIncluded
                    ? 'Light Oak'
                    : configured?.label || getBoardFinishDisplayLabel(finishKey),
                price: isIncluded
                    ? 0
                    : Number(configured?.price ?? extra?.price ?? 0),
                included: isIncluded,
                active: configured?.active !== false,
            };
        }).filter((finish) => finish.active !== false);
    }

    function syncBoardFinishControls() {
        const selectedFinishKey = getSelectedBoardFinishCanonicalKey();
        const boardFinishSelect = document.getElementById('boardFinishSelect');

        honourBoardPricingState.selectedFinishKey = selectedFinishKey;

        if (boardFinishSelect) {
            const rawFinishKey = resolveBoardFinishRawKey(
                selectedFinishKey,
                getPricingData(),
                honourBoardPricingState.finishKey,
            );
            if (
                Array.from(boardFinishSelect.options).some(
                    (option) => option.value === rawFinishKey,
                )
            ) {
                boardFinishSelect.value = rawFinishKey;
            }
        }

        document
            .querySelectorAll('[data-board-finish-choice]')
            .forEach((input) => {
                input.checked =
                    normalizeBoardFinishKey(input.value) === selectedFinishKey;
            });
    }

    function applyFinishPatternToBoardObjects(finishKey, options = {}) {
        if (!canvas) return false;

        replaceBoardBackgroundImagesWithEditableObjects();

        const normalizedFinishKey = normalizeBoardFinishKey(finishKey);
        const isWoodBoard = getActiveBoardTypeConfig()?.material === 'wood';
        if (!isWoodBoard || ['clear', 'frosted-green-edge'].includes(normalizedFinishKey)) {
            return false;
        }
        const target =
            options.target && isLiveCanvasObject(options.target)
                ? options.target
                : getCurrentBoardFinishTarget();
        const boardObjects = target ? [target] : [];
        let changed = false;

        if (!boardObjects.length) {
            showStatus(
                'Select or add a board shape before changing the board finish.',
                'info',
            );
            return false;
        }

        boardObjects.forEach((object) => {
            if (!object) return;

            if (isFillableObject(object)) {
                applyObjectFillConfig(
                    object,
                    {
                        mode: 'pattern',
                        patternPreset: normalizedFinishKey,
                        patternScale: Number(object.editorPatternScale || 1),
                        followFinishAppearance: true,
                    },
                    {
                        silent: true,
                        followFinishAppearance: true,
                    },
                );
                changed = true;
                return;
            }

            if (object?.type === 'image') {
                object.editorPatternPreset = normalizedFinishKey;
                object.editorFillMode = 'pattern';
                changed = true;
            }
        });

        if (changed) {
            canvas.requestRenderAll();
        }

        return changed;
    }

    function setBoardFinish(finishKey, source = 'unknown', options = {}) {
        const normalizedFinishKey = normalizeBoardFinishKey(finishKey);
        const pricingData = getPricingData();
        const target =
            options.target && isLiveCanvasObject(options.target)
                ? options.target
                : getCurrentBoardFinishTarget();

        if (!target && options.requireTarget !== false) {
            showStatus(
                'Select or add a board shape before changing the board finish.',
                'info',
            );
            return {
                changed: false,
                finishChanged: false,
                selectedFinishKey: getSelectedBoardFinishCanonicalKey(),
                finishKey: honourBoardPricingState.finishKey,
                extras: honourBoardPricingState.extras,
                source,
                patternChanged: false,
            };
        }

        if (target && isFillableObject(target)) {
            currentBoardFinishTargetId = ensureBoardFinishTargetId(target);
            target.boardFinishTarget = true;
            target.boardFinishRegisteredAt =
                target.boardFinishRegisteredAt || Date.now();
            target.editorFollowFinishAppearance = true;
            target.aiTarget = target.aiTarget || 'board-background';
            target.semanticType = target.semanticType || 'board-background';
        }

        const finishSync = syncBoardFinishPricingState({
            finishKey: resolveBoardFinishRawKey(
                normalizedFinishKey,
                pricingData,
                honourBoardPricingState.finishKey,
            ),
            extras: honourBoardPricingState.extras,
            pricingData,
        });

        honourBoardPricingState.selectedFinishKey = finishSync.selectedFinishKey;
        honourBoardPricingState.finishKey = finishSync.finishKey;
        honourBoardPricingState.extras = finishSync.extras;

        const shouldApplyPattern =
            source !== 'load' && options.applyPattern !== false;
        const patternChanged = shouldApplyPattern
            ? applyFinishPatternToBoardObjects(
                finishSync.selectedFinishKey,
                { target },
            )
            : false;

        syncBoardFinishControls();

        if (options.render !== false) {
            renderIncludedList();
            renderExtrasList();
            syncPricingSummaryUI();
            syncDeliveryAddressUI();
            syncEditorWatermarkOverlay();
        }

        if (canvas) {
            canvas.requestRenderAll();
            syncCanvasBackgroundField();
            if (typeof syncAdvancedFillPanel === 'function') {
                syncAdvancedFillPanel(
                    getBoardBackgroundObjects().find((object) =>
                        isFillableObject(object),
                    ) || getActiveObject(),
                );
            }
            updateSelectionUI();
        }

        if (options.save !== false && patternChanged) {
            saveState();
        }

        return {
            ...finishSync,
            source,
            patternChanged,
        };
    }

    function handleFinishPresetChange(finishKey) {
        return setBoardFinish(finishKey, 'preset');
    }

    function handleFinishSidebarChange(finishKey) {
        return setBoardFinish(finishKey, 'sidebar');
    }


    function resizeBoardObjectsToMatchSelectedSize(targetWidth, targetHeight) {
        if (!canvas || !window.fabric) return false;

        const boardObjects = getBoardBackgroundObjects();
        if (!boardObjects.length) return false;

        const currentBounds = getBoardRenderBounds();
        if (!currentBounds || !currentBounds.width || !currentBounds.height) {
            return false;
        }

        const currentCenterX = currentBounds.left + currentBounds.width / 2;
        const currentCenterY = currentBounds.top + currentBounds.height / 2;
        const scaleX = targetWidth / currentBounds.width;
        const scaleY = targetHeight / currentBounds.height;
        let changed = false;

        boardObjects.forEach((object) => {
            if (!object) return;

            if (object.type === 'path' && isEditableBoardBackgroundObject(object)) {
                const replacement = rebuildEditableBoardBackgroundPathObject(object, {
                    profileKey: honourBoardPricingState.boardStyleKey,
                    boardSizeKey: honourBoardPricingState.sizeKey,
                    boardLogicalWidth: targetWidth,
                    boardLogicalHeight: targetHeight,
                    bounds: {
                        left: currentCenterX - targetWidth / 2,
                        top: currentCenterY - targetHeight / 2,
                        width: targetWidth,
                        height: targetHeight,
                    },
                });
                if (replacement && typeof replacement.setCoords === 'function') {
                    replacement.setCoords();
                }
                changed = true;
                return;
            }

            if (object.type === 'rect' && isEditableBoardBackgroundObject(object)) {
                object.set({
                    width: targetWidth,
                    height: targetHeight,
                    scaleX: 1,
                    scaleY: 1,
                    left: currentCenterX - targetWidth / 2,
                    top: currentCenterY - targetHeight / 2,
                    originX: 'left',
                    originY: 'top',
                });
                refreshBoardObjectFillGeometry(object, { silent: true });
                if (typeof object.setCoords === 'function') object.setCoords();
                changed = true;
                return;
            }

            if (object.type === 'image') {
                const intrinsicWidth = Math.max(1, Number(object.width || targetWidth));
                const intrinsicHeight = Math.max(1, Number(object.height || targetHeight));
                object.set({
                    scaleX: targetWidth / intrinsicWidth,
                    scaleY: targetHeight / intrinsicHeight,
                    left: currentCenterX - targetWidth / 2,
                    top: currentCenterY - targetHeight / 2,
                    originX: 'left',
                    originY: 'top',
                });
                if (typeof object.setCoords === 'function') object.setCoords();
                changed = true;
                return;
            }

            if (isEditableBoardBackgroundObject(object)) {
                const baseWidth = Math.max(1, Number(object.width || targetWidth));
                const baseHeight = Math.max(1, Number(object.height || targetHeight));
                object.set({
                    scaleX: targetWidth / baseWidth,
                    scaleY: targetHeight / baseHeight,
                    left: currentCenterX - targetWidth / 2,
                    top: currentCenterY - targetHeight / 2,
                    originX: 'left',
                    originY: 'top',
                });
                refreshBoardObjectFillGeometry(object, { silent: true });
                if (typeof object.setCoords === 'function') object.setCoords();
                changed = true;
            }
        });

        if (changed) {
            syncPinstripeBorderObject();
            syncEditorWatermarkOverlay();
            canvas.requestRenderAll();
        }

        return changed;
    }

    function applySelectedBoardSize(options = {}) {
        if (!canvas) return;

        const sizeEntries = resolveSizeEntries();
        const sizeEntry = sizeEntries[honourBoardPricingState.sizeKey] || null;
        if (!sizeEntry) return;

        const parsed = parseBoardSizeDimensions(
            honourBoardPricingState.sizeKey,
            sizeEntry.label,
        );
        if (!parsed || !parsed.width || !parsed.height) return;

        const frameWidthInput = document.getElementById('frameW');
        const frameHeightInput = document.getElementById('frameH');
        if (frameWidthInput) frameWidthInput.value = parsed.width;
        if (frameHeightInput) frameHeightInput.value = parsed.height;
        const frameRatioField = document.getElementById('frameRatio');
        if (frameRatioField) {
            frameRatioField.value = 'custom';
        }

        const boardResized = resizeBoardObjectsToMatchSelectedSize(parsed.width, parsed.height);

        if (!boardResized) {
            console.warn('Board size change skipped because no editable board background object was found.');
        }

        ensurePrimaryCompositionVisible();

        if (options.fitViewport) {
            fitCanvasToViewport({ preserveCenter: false });
        }
    }

    function syncDeliveryAddressUI() {
        const section = document.getElementById('deliveryAddressSection');
        if (!section || !deliveryAddressInput) return;

        const hasDelivery = Boolean(honourBoardPricingState.deliveryOptionId);
        section.classList.toggle('hidden', !hasDelivery);
        deliveryAddressInput.value =
            honourBoardPricingState.deliveryAddress || '';
    }

    function renderIncludedList() {
        const list = document.getElementById('includedList');
        if (!list) return;

        const items =
            getBoardTypeConfig(honourBoardPricingState.boardTypeKey)
                ?.included ||
            getPricingData().included ||
            [];
        list.innerHTML = '';

        items.forEach((item) => {
            const row = document.createElement('li');
            row.textContent = item;
            list.appendChild(row);
        });
    }

    function renderExtrasList() {
        const list = document.getElementById('extrasList');
        if (!list) return;

        const allExtras = Array.isArray(getPricingData().extras)
            ? getPricingData().extras
            : Object.values(getPricingData().extras || {});
        const extras = allExtras.filter(
            (extra) => !getBoardFinishCanonicalFromExtraKey(extra.key),
        );
        const selectedFinishKey = getSelectedBoardFinishCanonicalKey();
        list.innerHTML = '';

        const finishGroup = document.createElement('div');
        finishGroup.className = 'extra-item board-finish-group';
        finishGroup.innerHTML = `
            <div class="extra-copy" style="margin-bottom:10px;">
                <span class="extra-label">Board finish</span>
            </div>
            <div class="board-finish-options" role="radiogroup" aria-label="Board finish">
                ${getBoardFinishPricingOptions()
                    .map(
                        (finish) => `
                            <label class="extra-toggle board-finish-option">
                                <input
                                    type="radio"
                                    name="boardFinish"
                                    data-board-finish-choice
                                    value="${finish.key}"
                                    ${finish.key === selectedFinishKey ? 'checked' : ''}
                                >
                                <span class="extra-copy">
                                    <span class="extra-label">${finish.label}</span>
                                    <span class="extra-price">${finish.included || finish.price <= 0 ? 'Included' : `+ ${formatCurrencyValue(finish.price)}`}</span>
                                </span>
                            </label>
                        `,
                    )
                    .join('')}
            </div>
        `;
        list.appendChild(finishGroup);

        finishGroup
            .querySelectorAll('[data-board-finish-choice]')
            .forEach((input) => {
                input.addEventListener('change', (event) => {
                    if (!event.currentTarget.checked) return;
                    handleFinishSidebarChange(event.currentTarget.value);
                });
            });

        extras.forEach((extra) => {
            const item = document.createElement('div');
            item.className = 'extra-item';
            const value = honourBoardPricingState.extras?.[extra.key];
            const isAutoDerived = AUTO_DERIVED_OPTIONAL_EXTRA_KEYS.has(
                extra.key,
            );
            const checked =
                extra.type === 'quantity'
                    ? Number(value || 0) > 0
                    : Boolean(value);
            item.innerHTML = `
                <label class="extra-toggle">
                    <input type="checkbox" data-extra-toggle="${extra.key}" ${checked ? 'checked' : ''} ${isAutoDerived ? 'disabled aria-disabled="true"' : ''}>
                    <span class="extra-copy">
                        <span class="extra-label">${extra.label}</span>
                        <span class="extra-price">+ ${formatCurrencyValue(extra.price)}${extra.type === 'quantity' ? ` per ${extra.unitLabel || 'unit'}` : ''}</span>
                    </span>
                </label>
                ${extra.type === 'quantity' ? `<div class="extra-qty-row"><input class="field" type="number" min="0" step="1" value="${Number(value || 0)}" data-extra-qty="${extra.key}" ${isAutoDerived ? 'readonly disabled aria-readonly="true" aria-disabled="true"' : ''}><span class="extra-unit">${extra.unitLabel === 'entry' ? 'entries' : `${extra.unitLabel || 'units'}s`}</span></div>` : ''}`;
            list.appendChild(item);
        });

        list.querySelectorAll('[data-extra-toggle]').forEach((input) => {
            input.addEventListener('change', (event) => {
                const key = event.currentTarget.dataset.extraToggle;
                const extra = extras.find((entry) => entry.key === key);
                if (!extra) return;
                if (AUTO_DERIVED_OPTIONAL_EXTRA_KEYS.has(key)) {
                    event.preventDefault();
                    renderExtrasList();
                    return;
                }
                if (extra.type === 'quantity') {
                    honourBoardPricingState.extras[key] = event.currentTarget
                        .checked
                        ? Math.max(
                            1,
                            Number(honourBoardPricingState.extras[key] || 1),
                        )
                        : 0;
                    renderExtrasList();
                } else {
                    honourBoardPricingState.extras[key] =
                        event.currentTarget.checked;
                }
                honourBoardPricingState.extras = getSanitizedExtrasState(
                    honourBoardPricingState.extras,
                );
                const finishSync = syncEditorDrivenOptionalExtras({
                    render: key === 'pinstripeBorder' || key === 'border',
                });
                if (finishSync.finishChanged) {
                    loadBoardVariantForCurrentSelection({
                        allowPrototypeFallback: true,
                    }).catch((error) => {
                        console.error(
                            'Template reload failed after finish extra change:',
                            error,
                        );
                    });
                }
                applyBoardFinishAppearance();
            });
        });

        list.querySelectorAll('[data-extra-qty]').forEach((input) => {
            input.addEventListener('input', (event) => {
                const key = event.currentTarget.dataset.extraQty;
                if (AUTO_DERIVED_OPTIONAL_EXTRA_KEYS.has(key)) {
                    event.currentTarget.value = Number(
                        honourBoardPricingState.extras?.[key] || 0,
                    );
                    return;
                }
                honourBoardPricingState.extras[key] = Math.max(
                    0,
                    Number(event.currentTarget.value || 0),
                );
                const toggle = list.querySelector(
                    `[data-extra-toggle="${key}"]`,
                );
                if (toggle)
                    toggle.checked =
                        Number(honourBoardPricingState.extras[key] || 0) > 0;
                honourBoardPricingState.extras = getSanitizedExtrasState(
                    honourBoardPricingState.extras,
                );
                const finishSync = syncEditorDrivenOptionalExtras({
                    render: false,
                });
                if (finishSync.finishChanged) {
                    loadBoardVariantForCurrentSelection({
                        allowPrototypeFallback: true,
                    }).catch((error) => {
                        console.error(
                            'Template reload failed after finish qty change:',
                            error,
                        );
                    });
                }
                applyBoardFinishAppearance();
            });
        });
    }

    function populateDeliveryOptionSelect() {
        const select = document.getElementById('deliveryOptionSelect');
        if (!select) return;
        const options = getDeliveryOptions();
        select.innerHTML = `<option value="">No delivery</option>${options.map((option) => `<option value="${option.id}">${option.name} - ${formatCurrencyValue(option.price)}</option>`).join('')}`;
        select.value = honourBoardPricingState.deliveryOptionId || '';
    }

    function populatePricingSelectorsFromTemplates(options = {}) {
        const preferredSizeKey = normalizeTemplateSizeKey(
            options.preferredSizeKey || '',
        );
        const preserveCurrentSizeKey = options.preserveCurrentSizeKey !== false;
        const boardTypeSelect = document.getElementById('boardTypeSelect');
        const boardStyleSelect = document.getElementById('boardStyleSelect');
        const boardFinishSelect = document.getElementById('boardFinishSelect');
        const boardFinishSection =
            document.getElementById('boardFinishSection');
        const boardSizeSelect = document.getElementById('boardSizeSelect');
        const templates = getAvailableTemplates();
        const boardTypes = Object.values(
            getHonourBoardPrototypeConfig().boardTypes || {},
        );
        const groupedTypes = boardTypes.length
            ? boardTypes.map((type) => type.id)
            : [
                ...new Set(
                    templates
                        .map((template) => template.boardTypeKey)
                        .filter(Boolean),
                ),
            ];

        if (boardTypeSelect) {
            if (!honourBoardPricingState.boardTypeKey && groupedTypes[0])
                honourBoardPricingState.boardTypeKey = groupedTypes[0];
            boardTypeSelect.innerHTML = groupedTypes
                .map(
                    (key) =>
                        `<option value="${key}">${getBoardTypeConfig(key)?.name || humanizeKey(key)}</option>`,
                )
                .join('');
            boardTypeSelect.value = honourBoardPricingState.boardTypeKey || '';
        }

        const styles = templates.filter(
            (template) =>
                template.boardTypeKey === honourBoardPricingState.boardTypeKey,
        );
        const boardTypeStyles = Object.values(
            getBoardTypeConfig(honourBoardPricingState.boardTypeKey)?.styles ||
            {},
        );
        const availableStyleKeys = new Set(
            styles
                .map((template) => template.boardStyleKey)
                .filter(Boolean),
        );
        const templateStyleEntries = styles.reduce((entries, template) => {
            if (!template.boardStyleKey || entries.has(template.boardStyleKey)) {
                return entries;
            }

            entries.set(template.boardStyleKey, {
                id: template.boardStyleKey,
                name: template.name,
            });

            return entries;
        }, new Map());
        const styleOptions = boardTypeStyles
            .filter((style) => availableStyleKeys.has(style.id))
            .map((style) => ({
                id: style.id,
                name: style.name,
            }))
            .concat(
                Array.from(templateStyleEntries.values()).filter(
                    (style) => !boardTypeStyles.some((boardStyle) => boardStyle.id === style.id),
                ),
            );
        if (boardStyleSelect) {
            if (
                !styleOptions.find(
                    (style) =>
                        style.id === honourBoardPricingState.boardStyleKey,
                ) &&
                styleOptions[0]
            ) {
                honourBoardPricingState.boardStyleKey =
                    styleOptions[0].id || '';
            }
            boardStyleSelect.innerHTML = styleOptions
                .map(
                    (style) =>
                        `<option value="${style.id}">${style.name}</option>`,
                )
                .join('');
            boardStyleSelect.value =
                honourBoardPricingState.boardStyleKey || '';
        }

        const boardVariants = getMatchingTemplateVariants({
            boardTypeKey: honourBoardPricingState.boardTypeKey,
            boardStyleKey: honourBoardPricingState.boardStyleKey,
        });
        const selectedTemplate =
            findTemplateVariantEntry(
                honourBoardPricingState.boardTypeKey,
                honourBoardPricingState.boardStyleKey,
                honourBoardPricingState.sizeKey,
                {
                    finishKey: honourBoardPricingState.finishKey,
                    allowLegacyFallback: true,
                },
            ) ||
            (!honourBoardPricingState.sizeKey
                ? boardVariants[0]
                : null) ||
            null;
        if (selectedTemplate) {
            honourBoardPricingState.templateId = selectedTemplate.id;
            if (!honourBoardPricingState.finishKey) {
                honourBoardPricingState.finishKey =
                    selectedTemplate.defaultFinishKey || '';
            }
        }

        const pricingData = getPricingData();
        const finishSync = syncBoardFinishPricingState({
            finishKey: honourBoardPricingState.finishKey,
            extras: honourBoardPricingState.extras,
            pricingData,
        });
        honourBoardPricingState.finishKey = finishSync.finishKey;
        honourBoardPricingState.extras = finishSync.extras;

        const variantFinishEntries = Array.from(
            new Map(
                styles
                    .filter(
                        (template) =>
                            template.boardStyleKey ===
                            honourBoardPricingState.boardStyleKey,
                    )
                    .map((template) => [
                        normalizeBoardFinishKey(template.defaultFinishKey || ''),
                        {
                            key: template.defaultFinishKey || '',
                            label:
                                getBoardFinishDisplayLabel(
                                    template.defaultFinishKey || '',
                                ) ||
                                template.defaultFinishKey ||
                                'Default',
                        },
                    ]),
            ).values(),
        ).filter((entry) => entry.key);
        const finishEntries = variantFinishEntries.length
            ? variantFinishEntries
            : getPricingFinishEntries(pricingData);
        if (boardFinishSelect && boardFinishSection) {
            if (!finishEntries.length) {
                boardFinishSection.classList.add('hidden');
                boardFinishSelect.innerHTML = '';
                honourBoardPricingState.finishKey = '';
            } else {
                boardFinishSection.classList.remove('hidden');
                boardFinishSelect.innerHTML = finishEntries
                    .map(
                        (entry) =>
                            `<option value="${entry.key}">${entry.label || entry.key}</option>`,
                    )
                    .join('');
                honourBoardPricingState.finishKey = resolveBoardFinishRawKey(
                    honourBoardPricingState.finishKey,
                    pricingData,
                    finishEntries[0]?.key || '',
                );
                if (
                    !finishEntries.find(
                        (entry) => entry.key === honourBoardPricingState.finishKey,
                    ) &&
                    finishEntries[0]
                ) {
                    honourBoardPricingState.finishKey = finishEntries[0].key;
                }
                boardFinishSelect.value =
                    honourBoardPricingState.finishKey || '';
            }
        }

        const sizes = resolveSizeEntries();
        const sizeEntries = Object.entries(sizes);
        if (boardSizeSelect) {
            const currentSizeKey = normalizeTemplateSizeKey(
                honourBoardPricingState.sizeKey,
            );
            honourBoardPricingState.sizeKey =
                preferredSizeKey ||
                (preserveCurrentSizeKey &&
                    currentSizeKey &&
                    sizes[currentSizeKey] &&
                    currentSizeKey) ||
                resolvePreferredSizeKey(sizes);
            const selectedVariant = findTemplateVariantEntry(
                honourBoardPricingState.boardTypeKey,
                honourBoardPricingState.boardStyleKey,
                honourBoardPricingState.sizeKey,
                {
                    finishKey: honourBoardPricingState.finishKey,
                    allowLegacyFallback: true,
                },
            );
            if (selectedVariant) {
                honourBoardPricingState.templateId = selectedVariant.id;
            }
            const renderedSizeEntries =
                honourBoardPricingState.sizeKey &&
                !sizes[honourBoardPricingState.sizeKey]
                    ? [
                        [
                            honourBoardPricingState.sizeKey,
                            {
                                label: formatBoardSizeLabel(
                                    honourBoardPricingState.sizeKey,
                                ),
                                price: 'POA',
                                templateId: '',
                            },
                        ],
                        ...sizeEntries,
                    ]
                    : sizeEntries;
            boardSizeSelect.innerHTML = renderedSizeEntries
                .map(
                    ([key, entry]) =>
                        `<option value="${key}" data-template-id="${entry.templateId || ''}">${entry.label || key}${entry.price === 'POA' ? ' - POA' : ` - ${formatCurrencyValue(entry.price)}`}</option>`,
                )
                .join('');
            boardSizeSelect.value = honourBoardPricingState.sizeKey || '';
        }
    }

    function syncEditorWatermarkOverlay() {
        if (!watermarkOverlay) return;
        const settings = normalizeExportSettings();
        if (
            !settings.showWatermarkInEditor ||
            (!settings.watermarkTextEnabled && !settings.watermarkLogoEnabled)
        ) {
            watermarkOverlay.innerHTML = '';
            return;
        }

        const boardBounds = getWatermarkTargetBounds();
        if (!boardBounds || !holder || !canvas) {
            watermarkOverlay.innerHTML = '';
            return;
        }

        const rows = settings.watermarkRows;
        const columns = settings.watermarkColumns;
        const cells = [];
        const textEnabled = settings.watermarkTextEnabled;
        const logoEnabled = settings.watermarkLogoEnabled;
        const opacity = settings.watermarkOpacity;
        const overlayParent =
            watermarkOverlay.offsetParent || stageShell || watermarkOverlay;
        const holderOffset = getOffsetWithinAncestor(holder, overlayParent);
        const displayWidth = Number(
            holder.dataset.displayWidth ||
            holder.clientWidth ||
            holder.offsetWidth ||
            canvas.getWidth(),
        );
        const displayHeight = Number(
            holder.dataset.displayHeight ||
            holder.clientHeight ||
            holder.offsetHeight ||
            canvas.getHeight(),
        );
        const scaleX = displayWidth / Math.max(1, canvas.getWidth());
        const scaleY = displayHeight / Math.max(1, canvas.getHeight());
        const left = holderOffset.left + boardBounds.left * scaleX;
        const top = holderOffset.top + boardBounds.top * scaleY;
        const width = boardBounds.width * scaleX;
        const height = boardBounds.height * scaleY;
        const cellGap = Math.max(8, Math.min(width, height) * 0.02);
        const cellPadding = Math.max(10, Math.min(width, height) * 0.025);

        for (let index = 0; index < rows * columns; index += 1) {
            cells.push(`
                <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-width:0;min-height:0;overflow:hidden;opacity:${opacity};transform:rotate(${settings.watermarkRotation}deg);white-space:normal;text-wrap:balance;">
                    ${logoEnabled ? `<img src="${settings.quoteLogoUrl}" alt="" style="max-width:min(100%, ${settings.watermarkLogoWidth}px);max-height:min(100%, ${settings.watermarkLogoHeight}px);object-fit:contain;">` : ''}
                    ${textEnabled ? `<div style="color:rgba(255,255,255,0.92);font-size:${settings.watermarkFontSize}px;font-weight:600;text-align:center;max-width:100%;overflow:hidden;">${settings.watermarkText}</div>` : ''}
                </div>
            `);
        }

        watermarkOverlay.innerHTML = `<div style="position:absolute;left:${left}px;top:${top}px;width:${width}px;height:${height}px;display:grid;grid-template-columns:repeat(${columns},1fr);grid-template-rows:repeat(${rows},1fr);gap:${cellGap}px;padding:${cellPadding}px;z-index:8;overflow:hidden;border-radius:18px;">${cells.join('')}</div>`;
    }

    function setupHonourBoardPricingPanel(options = {}) {
        populatePricingSelectorsFromTemplates(options);
        populateDeliveryOptionSelect();
        syncDeliveryAddressUI();
        renderIncludedList();
        renderExtrasList();
        syncPricingSummaryUI();
        syncEditorWatermarkOverlay();
        applyBoardFinishAppearance();
        syncEditorDrivenOptionalExtras();
    }

    function isValidExportEmail(value) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value || '').trim());
    }

    function setExportEmailError(message = '') {
        if (!exportEmailError) return;
        exportEmailError.textContent = message;
        exportEmailError.hidden = !message;
        if (exportEmailInput)
            exportEmailInput.setAttribute(
                'aria-invalid',
                message ? 'true' : 'false',
            );
    }

    function closeExportEmailModal() {
        if (!exportEmailModal) return;
        exportEmailModal.hidden = true;
        document.body.classList.remove('modal-open');
        exportEmailPending = false;
        setExportEmailError('');
    }

    function openExportEmailModal(format = 'pdf') {
        if (!exportEmailModal) {
            exportCurrentDesign(format);
            return;
        }

        exportEmailModal.hidden = false;
        document.body.classList.add('modal-open');
        exportEmailPending = true;
        pendingExportFormat = format;

        const savedEmail =
            window.localStorage.getItem(EXPORT_EMAIL_STORAGE_KEY) || '';
        if (exportCustomerInput) {
            exportCustomerInput.value =
                honourBoardPricingState.customerName || '';
        }
        if (exportEmailInput) {
            exportEmailInput.value =
                honourBoardPricingState.email || savedEmail;
        }
        if (exportOrgInput) {
            exportOrgInput.value =
                honourBoardPricingState.organizationName || '';
        }

        const submitButton = document.getElementById('exportEmailSubmit');
        if (submitButton) {
            submitButton.textContent =
                format === 'pdf'
                    ? 'Download quote PDF'
                    : `Download ${String(format).toUpperCase()}`;
        }

        setExportEmailError('');
        window.setTimeout(() => {
            exportCustomerInput?.focus();
        }, 0);
    }

    async function submitExportEmailGate() {
        if (activeExportPromise) {
            setExportEmailError('An export is already running. Please wait for it to finish.');
            return;
        }

        const customerNameValue = String(
            exportCustomerInput?.value || '',
        ).trim();
        const emailValue = String(exportEmailInput?.value || '').trim();
        if (!customerNameValue) {
            setExportEmailError('Please enter the customer name to continue.');
            exportCustomerInput?.focus();
            return;
        }
        if (!isValidExportEmail(emailValue)) {
            setExportEmailError(
                'Please enter a valid email address to continue.',
            );
            exportEmailInput?.focus();
            return;
        }
        if (
            honourBoardPricingState.deliveryOptionId &&
            !String(
                deliveryAddressInput?.value ||
                honourBoardPricingState.deliveryAddress ||
                '',
            ).trim()
        ) {
            setExportEmailError(
                'Please enter the delivery address before generating the PDF.',
            );
            closeExportEmailModal();
            syncDeliveryAddressUI();
            deliveryAddressInput?.focus();
            return;
        }

        honourBoardPricingState.customerName = customerNameValue;
        honourBoardPricingState.email = emailValue;
        honourBoardPricingState.organizationName = String(
            exportOrgInput?.value || '',
        ).trim();
        honourBoardPricingState.deliveryAddress = String(
            deliveryAddressInput?.value ||
            honourBoardPricingState.deliveryAddress ||
            '',
        ).trim();
        window.localStorage.setItem(EXPORT_EMAIL_STORAGE_KEY, emailValue);
        closeExportEmailModal();
        await exportCurrentDesign(pendingExportFormat || 'pdf');
    }

    function getNotificationTheme() {
        const isDarkMode = document.documentElement.classList.contains('dark');

        return {
            background: isDarkMode ? '#162623' : '#ffffff',
            color: isDarkMode ? '#e8f7ef' : '#1f2937',
        };
    }

    function getStatusIcon(type) {
        if (type === 'success') return 'success';
        if (type === 'error') return 'error';
        if (type === 'warning') return 'warning';
        return 'info';
    }

    function showNativeAlert(message) {
        if (
            typeof window !== 'undefined' &&
            typeof window.alert === 'function'
        ) {
            window.alert(message);
        }
    }

    const STATUS_MESSAGE_SUPPRESSION_PATTERNS = [
        /^Object modified\.?$/i,
        /^Selection controls updated\.?$/i,
        /^Text edit mode enabled\.?$/i,
        /^Object deleted\.?$/i,
        /^Object duplicated\.?$/i,
        /^Animation preview stopped\.?$/i,
        /^Loading “.*”\.\.\.$/i,
        /^Loaded template: .*$/i,
        /^Loaded slide: .*$/i,
        /^AI performed its task!?$/i,
        /^Canvas resized to .*$/i,
        /^Canvas reset successfully\.?$/i,
        /^Image crop unchanged\.?$/i,
        /^Added a .* point\..*$/i,
        /^Selected point removed\.?$/i,
        /^Selected shape converted to modular shape\.?$/i,
        /^.* preset applied\.?$/i,
        /^.* added to canvas\.?$/i,
        /^Loading Fabric\.js editor…$/i,
    ];

    const STATUS_MESSAGE_IMPORTANT_SUCCESS_PATTERNS = [
        /export/i,
        /publish/i,
        /save/i,
        /saved/i,
        /sent/i,
        /failed/i,
    ];

    function shouldSuppressStatusMessage(message, type = 'info', persist = false) {
        if (!message || persist || type === 'error' || type === 'warning') {
            return false;
        }

        const normalized = String(message).trim();

        if (STATUS_MESSAGE_SUPPRESSION_PATTERNS.some((pattern) => pattern.test(normalized))) {
            return true;
        }

        if (type === 'info') {
            return true;
        }

        if (type === 'success') {
            return !STATUS_MESSAGE_IMPORTANT_SUCCESS_PATTERNS.some((pattern) =>
                pattern.test(normalized),
            );
        }

        return false;
    }

    let activeStatusPersist = false;

    function notifyStatus(message, type = 'info', persist = false) {
        const notificationMessage = String(message || '').trim();
        const SwalLib = window.Swal;

        if (shouldSuppressStatusMessage(notificationMessage, type, persist)) {
            return;
        }

        if (!notificationMessage) {
            return;
        }

        if (!SwalLib || typeof SwalLib.fire !== 'function') {
            showNativeAlert(notificationMessage);
            return;
        }

        SwalLib.close();

        const theme = getNotificationTheme();
        const icon = getStatusIcon(type);

        if (type === 'success') {
            SwalLib.fire({
                icon,
                title: notificationMessage,
                position: 'center',
                showConfirmButton: false,
                showCloseButton: true,
                timer: persist ? undefined : 4000,
                timerProgressBar: !persist,
                allowOutsideClick: !persist,
                allowEscapeKey: true,
                background: theme.background,
                color: theme.color,
            });

            return;
        }

        SwalLib.fire({
            toast: true,
            icon,
            title: notificationMessage,
            position: 'top-end',
            showConfirmButton: false,
            showCloseButton: true,
            timer: persist ? undefined : 3500,
            timerProgressBar: !persist,
            allowEscapeKey: true,
            background: theme.background,
            color: theme.color,
            didOpen: (toast) => {
                if (!persist) {
                    toast.addEventListener('mouseenter', SwalLib.stopTimer);
                    toast.addEventListener('mouseleave', SwalLib.resumeTimer);
                }
            },
        });
    }

    function notifySuccess(message, persist = false) {
        notifyStatus(message, 'success', persist);
    }

    function notifyError(message, persist = false) {
        notifyStatus(message, 'error', persist);
    }

    function notifyInfo(message, persist = false) {
        notifyStatus(message, 'info', persist);
    }

    function notifyWarning(message, persist = false) {
        notifyStatus(message, 'warning', persist);
    }

    function showStatus(message, type = 'info', persist = false) {
        notifyStatus(message, type, persist);
    }

    function clearStatus() {
        activeStatusPersist = false;

        if (window.Swal && typeof window.Swal.close === 'function') {
            window.Swal.close();
        }
    }

    function buildSwatches() {
        const wrap = getOptionalElement('pickerSwatches');
        if (!wrap) return;
        wrap.innerHTML = '';
        presetColors.forEach((color) => {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'picker-chip';
            chip.style.background = color;
            chip.addEventListener('click', () => applyPickedColor(color));
            wrap.appendChild(chip);
        });
    }

    function clamp(n, min, max) {
        return Math.max(min, Math.min(max, n));
    }

    function normalizeHex(hex) {
        if (!hex) return '#000000';
        let value = String(hex).trim();
        if (!value.startsWith('#')) value = '#' + value;
        if (/^#[0-9A-Fa-f]{3}$/.test(value)) {
            value =
                '#' +
                value
                    .slice(1)
                    .split('')
                    .map((x) => x + x)
                    .join('');
        }
        return /^#[0-9A-Fa-f]{6}$/.test(value) ? value.toUpperCase() : null;
    }

    function setSwatch(targetId, color) {
        const swatch = document.getElementById('swatch-' + targetId);
        if (!swatch) return;

        if (color && typeof color === 'object') {
            swatch.style.backgroundColor = color.color || 'transparent';
            swatch.style.backgroundImage = color.image ? `url("${color.image}")` : 'none';
            swatch.style.backgroundRepeat = 'repeat';
            swatch.style.backgroundSize = 'cover';
            swatch.style.backgroundPosition = 'center';
            return;
        }

        swatch.style.backgroundImage = 'none';
        swatch.style.background = color || 'transparent';
    }

    function rgbaFromHex(hex, opacity) {
        const h = normalizeHex(hex) || '#000000';
        const r = parseInt(h.slice(1, 3), 16);
        const g = parseInt(h.slice(3, 5), 16);
        const b = parseInt(h.slice(5, 7), 16);
        return `rgba(${r}, ${g}, ${b}, ${opacity / 100})`;
    }

    function hexFromColor(color) {
        if (!color) return '#000000';
        if (typeof color !== 'string') return '#000000';
        if (color.startsWith('#')) return normalizeHex(color) || '#000000';
        const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
        if (!match) return '#000000';
        return (
            '#' +
            [match[1], match[2], match[3]]
                .map((v) => Number(v).toString(16).padStart(2, '0'))
                .join('')
                .toUpperCase()
        );
    }

    function alphaFromColor(color) {
        if (!color || typeof color !== 'string') return 100;
        const match = color.match(
            /rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/i,
        );
        if (!match) return 100;
        return Math.round(Number(match[4]) * 100);
    }

    function getContrastHex(hex) {
        const value = normalizeHex(hex) || '#000000';
        const { r, g, b } = hexToRgb(value);
        const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        return luminance > 0.58 ? '#111111' : '#FFFFFF';
    }

    function relativeLuminanceFromHex(hex) {
        const value = normalizeHex(hex) || '#000000';
        const { r, g, b } = hexToRgb(value);

        const channel = (component) => {
            const normalized = component / 255;
            return normalized <= 0.03928
                ? normalized / 12.92
                : ((normalized + 0.055) / 1.055) ** 2.4;
        };

        return (
            0.2126 * channel(r) +
            0.7152 * channel(g) +
            0.0722 * channel(b)
        );
    }

    function contrastRatioBetweenHex(left, right) {
        const lighter = Math.max(
            relativeLuminanceFromHex(left),
            relativeLuminanceFromHex(right),
        );
        const darker = Math.min(
            relativeLuminanceFromHex(left),
            relativeLuminanceFromHex(right),
        );

        return (lighter + 0.05) / (darker + 0.05);
    }

    function averageHexColor(hexColors) {
        const values = (Array.isArray(hexColors) ? hexColors : [])
            .map((value) => normalizeHex(value))
            .filter(Boolean);

        if (!values.length) {
            return '#7A5537';
        }

        const totals = values.reduce(
            (accumulator, value) => {
                const { r, g, b } = hexToRgb(value);
                accumulator.r += r;
                accumulator.g += g;
                accumulator.b += b;
                return accumulator;
            },
            { r: 0, g: 0, b: 0 },
        );

        const count = values.length;
        return (
            '#' +
            [totals.r, totals.g, totals.b]
                .map((component) =>
                    Math.round(component / count).toString(16).padStart(2, '0'),
                )
            .join('')
            .toUpperCase()
        );
    }

    function mixHexColors(left, right, ratio = 0.5) {
        const leftHex = normalizeHex(left) || '#000000';
        const rightHex = normalizeHex(right) || '#000000';
        const weight = clamp(Number(ratio || 0.5), 0, 1);
        const leftRgb = hexToRgb(leftHex);
        const rightRgb = hexToRgb(rightHex);
        const mix = (leftChannel, rightChannel) => Math.round(leftChannel * (1 - weight) + rightChannel * weight);
        return (
            '#' +
            [mix(leftRgb.r, rightRgb.r), mix(leftRgb.g, rightRgb.g), mix(leftRgb.b, rightRgb.b)]
                .map((component) => component.toString(16).padStart(2, '0'))
                .join('')
                .toUpperCase()
        );
    }

    function buildAiGradientStops(baseColor, gradientType = 'linear') {
        const normalizedBase = normalizeHex(baseColor) || '#4F84D8';
        const highlight = mixHexColors(normalizedBase, '#FFFFFF', gradientType === 'radial' ? 0.44 : 0.32);
        const shadow = mixHexColors(normalizedBase, '#111111', gradientType === 'radial' ? 0.22 : 0.14);

        return normalizeGradientStops([
            { offset: 0, color: highlight },
            { offset: 50, color: normalizedBase },
            { offset: 100, color: shadow },
        ]);
    }

    function resolveReadableTextColor(backgroundHex, candidates, minimumRatio = 4.5) {
        const normalizedBackground = normalizeHex(backgroundHex) || '#FFFFFF';
        const normalizedCandidates = (Array.isArray(candidates) ? candidates : [])
            .map((candidate) => normalizeHex(candidate))
            .filter(Boolean);

        let bestCandidate = normalizedCandidates[0] || '#111111';
        let bestRatio = 0;

        normalizedCandidates.forEach((candidate) => {
            const ratio = contrastRatioBetweenHex(candidate, normalizedBackground);
            if (ratio >= minimumRatio) {
                if (ratio > bestRatio) {
                    bestCandidate = candidate;
                    bestRatio = ratio;
                }
                return;
            }

            if (ratio > bestRatio) {
                bestCandidate = candidate;
                bestRatio = ratio;
            }
        });

        if (bestRatio >= minimumRatio) {
            return bestCandidate;
        }

        const fallbackCandidates = ['#111111', '#2F1B13', '#FFFFFF', '#F7EFC8'];
        let fallbackBest = bestCandidate;
        let fallbackRatio = bestRatio;

        fallbackCandidates.forEach((candidate) => {
            const ratio = contrastRatioBetweenHex(candidate, normalizedBackground);
            if (ratio > fallbackRatio) {
                fallbackBest = candidate;
                fallbackRatio = ratio;
            }
        });

        return fallbackBest;
    }

    function estimateAiThemeBackgroundHex(fillMode, patternPreset, solidColor, gradientStops, backgroundBaseColor) {
        const mode = String(fillMode || '').trim() || 'pattern';

        if (mode === 'gradient') {
            const stopColors = normalizeGradientStops(gradientStops).map((stop) => stop.color);
            return averageHexColor(stopColors);
        }

        if (mode === 'solid') {
            return normalizeHex(backgroundBaseColor || solidColor) || '#F4D3A7';
        }

        if (mode === 'pattern') {
                return normalizeHex(
                    backgroundBaseColor ||
                        solidColor ||
                    getPatternPreviewColor(patternPreset || 'light-oak'),
            ) || '#F4D3A7';
        }

        return normalizeHex(backgroundBaseColor || solidColor) || '#F4D3A7';
    }

    function resolveAiBoardThemePalette(action = {}) {
        const backgroundConfig = getDefaultBoardBackgroundFillConfig();
        const fillMode = String(
            action.fill_mode || backgroundConfig.mode || 'pattern',
        ).trim() || 'pattern';
        const finishPreset = normalizeBoardFinishKey(
            action.finish_key ||
            action.board_finish ||
            honourBoardPricingState.finishKey ||
            backgroundConfig.patternPreset ||
            'light-oak',
        );
        const patternPreset = String(
            action.pattern_preset ||
            backgroundConfig.patternPreset ||
            finishPreset,
        ).trim() || 'light-oak';
        const solidColor =
            normalizeHex(action.solid_color || getDefaultEditableBoardBackgroundFill()) ||
            getDefaultEditableBoardBackgroundFill();
        const gradientType = String(
            action.gradient_type ||
            backgroundConfig.gradientType ||
            'linear',
        ).trim() || 'linear';
        const gradientStops = normalizeGradientStops(
            action.gradient_stops || backgroundConfig.gradientStops || [],
        );
        const backgroundBaseColor =
            normalizeHex(
                action.background_base_color ||
                estimateAiThemeBackgroundHex(
                    fillMode,
                    patternPreset,
                    solidColor,
                    gradientStops,
                    action.background_base_color,
                ),
            ) || estimateAiThemeBackgroundHex(fillMode, patternPreset, solidColor, gradientStops, action.background_base_color);
        const resolvedGradientStops =
            fillMode === 'gradient' && gradientStops.length === 0
                ? buildAiGradientStops(backgroundBaseColor || solidColor, gradientType)
                : gradientStops;

        const palette = {
            title: '#2F1B13',
            body: '#1F140E',
            muted: '#4B3420',
            accent: '#8B5E34',
            divider: '#6B4B2A',
            backplate: null,
            shadow: null,
        };

        const textCandidates = {
            light: {
                title: ['#2F1B13', '#3A2718', '#111111'],
                body: ['#1F140E', '#2B1A11', '#111111'],
                muted: ['#5C4630', '#4B3420', '#6B4B2A'],
                accent: ['#8B5E34', '#A06B2F', '#6B4B2A'],
                divider: ['#6B4B2A', '#8B5E34', '#4B3420'],
            },
            dark: {
                title: ['#FFFFFF', '#F7EFC8', '#FFF6E8'],
                body: ['#F7EFC8', '#FFF6E8', '#FFFFFF'],
                muted: ['#D8C28A', '#E8D9B8', '#F1E4C0'],
                accent: ['#D4AF37', '#E6C15A', '#F7D97C'],
                divider: ['#D4AF37', '#E6C15A', '#F1D98F'],
            },
            mahogany: {
                title: ['#FFF6E8', '#F9EAD1', '#FFFFFF'],
                body: ['#F7EFC8', '#FFF6E8', '#FFFFFF'],
                muted: ['#E6D1A9', '#D8C28A', '#F4E8C8'],
                accent: ['#D4AF37', '#E6C15A', '#F7D97C'],
                divider: ['#E6C15A', '#D4AF37', '#B7892E'],
            },
        };

        const backgroundTone = (() => {
            if (fillMode === 'solid') {
                return relativeLuminanceFromHex(backgroundBaseColor) > 0.56
                    ? 'light'
                    : 'dark';
            }

            if (fillMode === 'gradient') {
                const tone = relativeLuminanceFromHex(backgroundBaseColor);
                if (tone > 0.62) {
                    return 'light';
                }
                if (tone < 0.38) {
                    return 'dark';
                }
                return 'mahogany';
            }

            if (['light-oak', 'mid-oak', 'linen-light', 'diagonal-stripes'].includes(patternPreset)) {
                return 'light';
            }

            if (['dark-oak', 'glass-frost'].includes(patternPreset)) {
                return 'dark';
            }

            return relativeLuminanceFromHex(backgroundBaseColor) > 0.56 ? 'light' : 'dark';
        })();

        const candidateSet = textCandidates[backgroundTone] || textCandidates.light;
        const paletteSource = action.recommended_text_palette || {};

        const titleColor = resolveReadableTextColor(
            backgroundBaseColor,
            [
                paletteSource.title,
                candidateSet.title[0],
                candidateSet.title[1],
                candidateSet.title[2],
            ],
            backgroundTone === 'light' ? 4.5 : 3,
        );
        const bodyColor = resolveReadableTextColor(
            backgroundBaseColor,
            [
                paletteSource.body,
                candidateSet.body[0],
                candidateSet.body[1],
                candidateSet.body[2],
            ],
            4.5,
        );
        const mutedColor = resolveReadableTextColor(
            backgroundBaseColor,
            [
                paletteSource.muted,
                candidateSet.muted[0],
                candidateSet.muted[1],
                candidateSet.muted[2],
            ],
            3,
        );
        const accentColor = resolveReadableTextColor(
            backgroundBaseColor,
            [
                paletteSource.accent,
                candidateSet.accent[0],
                candidateSet.accent[1],
                candidateSet.accent[2],
            ],
            backgroundTone === 'light' ? 3.5 : 3,
        );
        const dividerColor = resolveReadableTextColor(
            backgroundBaseColor,
            [
                candidateSet.divider[0],
                candidateSet.divider[1],
                candidateSet.divider[2],
            ],
            3,
        );

        if (backgroundTone === 'dark') {
            palette.backplate = 'rgba(31, 20, 14, 0.28)';
            palette.shadow = 'rgba(0, 0, 0, 0.34)';
        } else if (backgroundTone === 'mahogany') {
            palette.backplate = 'rgba(68, 32, 22, 0.22)';
            palette.shadow = 'rgba(35, 14, 10, 0.28)';
        } else {
            palette.backplate = 'rgba(255, 248, 236, 0.12)';
            palette.shadow = 'rgba(35, 20, 10, 0.22)';
        }

        return {
            fillMode,
            patternPreset,
            solidColor,
            gradientType,
            gradientStops: resolvedGradientStops,
            gradientAngle: Number(action.gradient_angle || backgroundConfig.gradientAngle || 90) || 90,
            backgroundBaseColor,
            themeName: String(action.theme_name || '').trim() || null,
            title: titleColor,
            body: bodyColor,
            muted: mutedColor,
            accent: accentColor,
            divider: dividerColor,
            backgroundTone,
            backplate: palette.backplate,
            shadow: palette.shadow,
        };
    }

    function syncSelectionControlInputs() {
        const controlColorField = document.getElementById('controlColor');
        const borderColorField = document.getElementById('controlBorderColor');
        if (controlColorField)
            controlColorField.value = selectionControlTheme.cornerColor;
        if (borderColorField)
            borderColorField.value = selectionControlTheme.borderColor;
        setSwatch('controlColor', selectionControlTheme.cornerColor);
        setSwatch('controlBorderColor', selectionControlTheme.borderColor);
    }
    function syncGuideInputs() {
        const horizontalGuideColorField = document.getElementById(
            'horizontalGuideColor',
        );
        const verticalGuideColorField =
            document.getElementById('verticalGuideColor');

        if (horizontalGuideColorField)
            horizontalGuideColorField.value = guideTheme.horizontal;
        if (verticalGuideColorField)
            verticalGuideColorField.value = guideTheme.vertical;

        setSwatch('horizontalGuideColor', guideTheme.horizontal);
        setSwatch('verticalGuideColor', guideTheme.vertical);
    }
    function formatGuideLabel(guide) {
        if (!guide) return '';
        const axis = guide.orientation === 'horizontal' ? 'Y' : 'X';
        return `${axis} ${Math.round(guide.value)} px`;
    }
    function renderGuideControls() {
        const guideList = document.getElementById('guideList');
        const guideCountChip = document.getElementById('guideCountChip');
        const visibilityButton = document.getElementById(
            'toggleGuidesVisibility',
        );
        const snapButton = document.getElementById('toggleGuideSnap');
        const clearButton = document.getElementById('clearAllGuides');

        if (
            !guideList ||
            !guideCountChip ||
            !visibilityButton ||
            !snapButton ||
            !clearButton
        )
            return;

        const guideState =
            guideManager && typeof guideManager.getState === 'function'
                ? guideManager.getState()
                : {
                    guides: [],
                    selectedGuideId: null,
                    showGuides: true,
                    snapEnabled: true,
                };

        guideCountChip.textContent = String(guideState.guides.length || 0);
        visibilityButton.textContent = guideState.showGuides
            ? 'Hide guides'
            : 'Show guides';
        snapButton.textContent = guideState.snapEnabled
            ? 'Snap On'
            : 'Snap Off';
        snapButton.title =
            'Toggle snapping while moving objects near visible guides';
        clearButton.disabled = !guideState.guides.length;

        guideList.innerHTML = '';

        if (!guideState.guides.length) {
            const empty = document.createElement('div');
            empty.className = 'guide-empty';
            empty.textContent =
                'No guides yet. Drag from the top ruler for horizontal guides or the left ruler for vertical guides.';
            guideList.appendChild(empty);
            return;
        }

        guideState.guides.forEach((guide) => {
            const row = document.createElement('div');
            row.className = `guide-row${guide.id === guideState.selectedGuideId ? ' is-active' : ''}${guide.visible === false ? ' is-hidden' : ''}${guide.locked ? ' is-locked' : ''}`;
            row.dataset.guideRow = guide.id;

            const head = document.createElement('div');
            head.className = 'guide-row-head';

            const main = document.createElement('div');
            main.className = 'guide-row-main';

            const orientation = document.createElement('span');
            orientation.className = 'guide-orientation';
            orientation.innerHTML =
                guide.orientation === 'horizontal'
                    ? '<i class="fa-solid fa-grip-lines"></i>'
                    : '<i class="fa-solid fa-grip-lines-vertical"></i>';

            const copy = document.createElement('div');
            copy.className = 'guide-row-copy';

            const title = document.createElement('span');
            title.className = 'guide-row-title';
            title.textContent =
                guide.orientation === 'horizontal'
                    ? 'Horizontal guide'
                    : 'Vertical guide';

            const meta = document.createElement('span');
            meta.className = 'guide-row-meta';
            meta.textContent = `${formatGuideLabel(guide)} - ${guide.style}`;

            copy.appendChild(title);
            copy.appendChild(meta);
            main.appendChild(orientation);
            main.appendChild(copy);

            const actions = document.createElement('div');
            actions.className = 'guide-row-actions';

            const visibilityToggle = document.createElement('button');
            visibilityToggle.type = 'button';
            visibilityToggle.className = `guide-toggle-btn${guide.visible !== false ? ' is-on' : ''}`;
            visibilityToggle.dataset.guideAction = 'toggle-visible';
            visibilityToggle.dataset.guideId = guide.id;
            visibilityToggle.title =
                guide.visible !== false ? 'Hide guide' : 'Show guide';
            visibilityToggle.innerHTML = `<i class="fa-solid ${guide.visible !== false ? 'fa-eye' : 'fa-eye-slash'}"></i>`;

            const lockToggle = document.createElement('button');
            lockToggle.type = 'button';
            lockToggle.className = `guide-toggle-btn${guide.locked ? ' is-on' : ''}`;
            lockToggle.dataset.guideAction = 'toggle-lock';
            lockToggle.dataset.guideId = guide.id;
            lockToggle.title = guide.locked ? 'Unlock guide' : 'Lock guide';
            lockToggle.innerHTML = `<i class="fa-solid ${guide.locked ? 'fa-lock' : 'fa-lock-open'}"></i>`;

            actions.appendChild(visibilityToggle);
            actions.appendChild(lockToggle);

            head.appendChild(main);
            head.appendChild(actions);

            const controls = document.createElement('div');
            controls.className = 'guide-row-controls';

            const colorButton = document.createElement('button');
            colorButton.type = 'button';
            colorButton.className = 'guide-row-color';
            colorButton.dataset.guideColorTrigger = guide.id;
            colorButton.title = guide.locked
                ? 'Unlock to change guide color'
                : 'Guide color';
            colorButton.disabled = Boolean(guide.locked);

            const colorSwatch = document.createElement('span');
            colorSwatch.className = 'guide-row-color-swatch';
            colorSwatch.style.background =
                normalizeHex(guide.color) || '#2F86FF';
            colorButton.appendChild(colorSwatch);

            const styleSelect = document.createElement('select');
            styleSelect.className = 'select guide-style-select';
            styleSelect.dataset.guideStyle = guide.id;
            styleSelect.disabled = Boolean(guide.locked);
            ['solid', 'dotted', 'dashed'].forEach((style) => {
                const option = document.createElement('option');
                option.value = style;
                option.textContent =
                    style.charAt(0).toUpperCase() + style.slice(1);
                option.selected = guide.style === style;
                styleSelect.appendChild(option);
            });

            const deleteButton = document.createElement('button');
            deleteButton.type = 'button';
            deleteButton.className = 'guide-delete-btn';
            deleteButton.dataset.guideAction = 'delete';
            deleteButton.dataset.guideId = guide.id;
            deleteButton.title = guide.locked
                ? 'Unlock to delete'
                : 'Delete guide';
            deleteButton.disabled = Boolean(guide.locked);
            deleteButton.innerHTML = '<i class="fa-solid fa-trash"></i>';

            controls.appendChild(colorButton);
            controls.appendChild(styleSelect);
            controls.appendChild(deleteButton);

            row.appendChild(head);
            row.appendChild(controls);
            guideList.appendChild(row);
        });
    }
    function applySelectionControlThemeToObject(obj) {
        if (!obj) return;
        obj.set({
            transparentCorners: false,
            cornerStyle: 'rect',
            cornerSize: 12,
            cornerColor: selectionControlTheme.cornerColor,
            cornerStrokeColor: selectionControlTheme.cornerStrokeColor,
            borderColor: selectionControlTheme.borderColor,
            borderScaleFactor: 1.5,
            padding: typeof obj.padding === 'number' ? obj.padding : 0,
        });
        applyTextSelectionThemeToObject(obj);
        syncCustomControlVisibilityForObject(obj);
        if (Array.isArray(obj._objects))
            obj._objects.forEach(applySelectionControlThemeToObject);
        obj.setCoords();
    }

    function applySelectionControlTheme(values = {}, options = {}) {
        const cornerColor =
            normalizeHex(
                values.cornerColor || selectionControlTheme.cornerColor,
            ) || selectionControlTheme.cornerColor;
        const borderColor =
            normalizeHex(
                values.borderColor || selectionControlTheme.borderColor,
            ) || selectionControlTheme.borderColor;
        const cornerStrokeColor =
            normalizeHex(
                values.cornerStrokeColor || getContrastHex(cornerColor),
            ) || getContrastHex(cornerColor);

        selectionControlTheme.cornerColor = cornerColor;
        selectionControlTheme.borderColor = borderColor;
        selectionControlTheme.cornerStrokeColor = cornerStrokeColor;
        syncSelectionControlInputs();

        if (
            typeof window.fabric !== 'undefined' &&
            window.fabric?.Object?.prototype
        ) {
            Object.assign(window.fabric.Object.prototype, {
                transparentCorners: false,
                cornerStyle: 'rect',
                cornerSize: 12,
                cornerColor,
                cornerStrokeColor,
                borderColor,
                borderScaleFactor: 1.5,
            });
        }


        if (canvas) {
            applyCanvasDragSelectionTheme();

            canvas.forEachObject((obj) => {
                applySelectionControlThemeToObject(obj);
                applyTextSelectionThemeToObject(obj);
            });

            const activeObject = canvas.getActiveObject();
            if (activeObject) {
                applySelectionControlThemeToObject(activeObject);
                applyTextSelectionThemeToObject(activeObject);
            }

            if (
                activeObject &&
                activeObject.type === 'activeSelection'
            ) {
                activeObject.set({
                    borderColor,
                    cornerColor,
                    cornerStrokeColor,
                    borderScaleFactor: 1.5,
                });

                if (Array.isArray(activeObject._objects)) {
                    activeObject._objects.forEach(applyTextSelectionThemeToObject);
                }
            }

            canvas.requestRenderAll();
        }

        if (!options.silent) {
            showStatus('Selection controls updated.', 'info');
        }
    }

    function applyLightSelectionControls() {
        applySelectionControlTheme({
            cornerColor: '#FFFFFF',
            borderColor: '#111111',
            cornerStrokeColor: '#111111',
        });
    }

    function applyDarkSelectionControls() {
        applySelectionControlTheme({
            cornerColor: '#111111',
            borderColor: '#FFFFFF',
            cornerStrokeColor: '#FFFFFF',
        });
    }

    function ensureControlTooltip() {
        if (controlTooltipState.element) return controlTooltipState.element;
        const el = document.createElement('div');
        el.className = 'fabric-control-tooltip';
        Object.assign(el.style, {
            position: 'fixed',
            left: '0',
            top: '0',
            transform: 'translate(-9999px, -9999px)',
            padding: '6px 8px',
            borderRadius: '6px',
            background: 'rgba(17, 24, 39, 0.94)',
            color: '#FFFFFF',
            fontSize: '12px',
            fontWeight: '600',
            lineHeight: '1.2',
            letterSpacing: '0.01em',
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
            zIndex: '9999',
            boxShadow: '0 6px 18px rgba(0, 0, 0, 0.22)',
            opacity: '0',
            transition: 'opacity 120ms ease',
        });
        document.body.appendChild(el);
        controlTooltipState.element = el;
        return el;
    }

    function hideControlTooltip() {
        const el = controlTooltipState.element;
        if (!el) return;
        controlTooltipState.visible = false;
        controlTooltipState.activeKey = '';
        controlTooltipState.activeText = '';
        el.style.opacity = '0';
        el.style.transform = 'translate(-9999px, -9999px)';
    }

    function positionControlTooltip(event) {
        const el = controlTooltipState.element;
        if (!el || !controlTooltipState.visible || !event) return;
        const offsetX = 14;
        const offsetY = 18;
        const viewportWidth =
            window.innerWidth || document.documentElement.clientWidth || 0;
        const viewportHeight =
            window.innerHeight || document.documentElement.clientHeight || 0;
        const rect = el.getBoundingClientRect();
        let left = event.clientX + offsetX;
        let top = event.clientY + offsetY;
        if (left + rect.width + 12 > viewportWidth)
            left = Math.max(8, event.clientX - rect.width - 12);
        if (top + rect.height + 12 > viewportHeight)
            top = Math.max(8, event.clientY - rect.height - 12);
        el.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
    }

    function showControlTooltip(text, event, controlKey) {
        if (!text) {
            hideControlTooltip();
            return;
        }
        const el = ensureControlTooltip();
        if (controlTooltipState.activeText !== text) {
            el.textContent = text;
            controlTooltipState.activeText = text;
        }
        controlTooltipState.visible = true;
        controlTooltipState.activeKey = controlKey || '';
        el.style.opacity = '1';
        positionControlTooltip(event);
    }

    function ensureHoverObjectLabel() {
        if (hoverLabelState.element) return hoverLabelState.element;
        const el = document.createElement('div');
        el.className = 'hover-object-label';
        document.body.appendChild(el);
        hoverLabelState.element = el;
        return el;
    }

    function hideHoverObjectLabel() {
        const el = hoverLabelState.element;
        if (!el) return;
        hoverLabelState.visible = false;
        hoverLabelState.activeKey = '';
        el.style.opacity = '0';
        el.style.transform = 'translate(-9999px, -9999px)';
    }

    function showHoverObjectLabel(text, event) {
        if (!text) {
            hideHoverObjectLabel();
            return;
        }

        const el = ensureHoverObjectLabel();
        const pointer = event?.e || event || {};
        const x = Number(pointer.clientX || pointer.pageX || 0);
        const y = Number(pointer.clientY || pointer.pageY || 0);
        hoverLabelState.visible = true;
        hoverLabelState.activeKey = text;
        el.textContent = text;
        el.style.opacity = '1';
        el.style.transform = `translate(${Math.round(x + 14)}px, ${Math.round(y + 14)}px)`;
    }

    function getHoverLabelForObject(object) {
        if (!object) return '';
        if (isEditableBoardBackgroundObject(object)) return 'Board background';
        if (isEditableTextObject(object)) return 'Text';
        if (String(object.type || '') === 'image') return 'Image';
        if (
            isShapeSelection(object) ||
            isFillableObject(object) ||
            String(object.type || '') === 'line'
        ) {
            return 'Shape';
        }
        return '';
    }

    function getTooltipForControl(target, controlKey) {
        if (!target || !controlKey) return '';
        const control = target.controls?.[controlKey];
        if (!control) return '';
        if (
            typeof control.getVisibility === 'function' &&
            !control.getVisibility(target, controlKey)
        )
            return '';
        return control.tooltip || '';
    }

    function getHoveredCustomControlInfo(event) {
        if (!canvas || !event || !window.fabric) return null;
        const fabric = window.fabric;
        const candidates = [];
        const activeObject = canvas.getActiveObject();
        const hoveredTarget =
            typeof canvas.findTarget === 'function'
                ? canvas.findTarget(event, false)
                : null;
        if (hoveredTarget) candidates.push(hoveredTarget);
        if (activeObject && !candidates.includes(activeObject))
            candidates.push(activeObject);
        for (const target of candidates) {
            if (!target || typeof target._findTargetCorner !== 'function')
                continue;
            let controlKey = target.__corner || '';
            if (!controlKey) {
                try {
                    const pointer = canvas.getPointer(event, true);
                    controlKey =
                        target._findTargetCorner(
                            pointer,
                            typeof fabric.util?.isTouchEvent === 'function'
                                ? fabric.util.isTouchEvent(event)
                                : false,
                        ) || '';
                } catch (error) {
                    controlKey = '';
                }
            }
            const tooltip = getTooltipForControl(target, controlKey);
            if (tooltip) {
                return { target, controlKey, tooltip };
            }
        }
        return null;
    }

    function handleCanvasControlTooltipMove(event) {
        const info = getHoveredCustomControlInfo(event?.e || event);
        if (!info) {
            hideControlTooltip();
            return;
        }
        showControlTooltip(info.tooltip, event?.e || event, info.controlKey);
    }

    function clamp(value, min, max) {
        return Math.min(Math.max(value, min), max);
    }

    function ensureImageCropModal() {
        if (cropModalState.overlay) return cropModalState.overlay;

        const overlay = document.createElement('div');
        overlay.className = 'image-crop-modal-overlay';
        Object.assign(overlay.style, {
            position: 'fixed',
            inset: '0',
            display: 'none',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            background: 'rgba(15, 23, 42, 0.58)',
            backdropFilter: 'blur(3px)',
            zIndex: '10000',
        });

        const dialog = document.createElement('div');
        dialog.className = 'image-crop-modal';
        Object.assign(dialog.style, {
            width: 'min(860px, calc(100vw - 40px))',
            maxHeight: 'min(760px, calc(100vh - 40px))',
            display: 'flex',
            flexDirection: 'column',
            background: '#FFFFFF',
            color: '#111827',
            borderRadius: '16px',
            boxShadow: '0 28px 80px rgba(15, 23, 42, 0.24)',
            overflow: 'hidden',
        });

        const header = document.createElement('div');
        Object.assign(header.style, {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            padding: '18px 22px 14px',
            borderBottom: '1px solid rgba(148, 163, 184, 0.22)',
        });

        const titleWrap = document.createElement('div');
        const title = document.createElement('div');
        title.textContent = 'Crop image';
        Object.assign(title.style, {
            fontSize: '18px',
            fontWeight: '700',
            letterSpacing: '0.01em',
        });
        const helper = document.createElement('div');
        helper.textContent =
            'Drag inside the box to move it, or drag the handles to adjust the crop area.';
        Object.assign(helper.style, {
            marginTop: '4px',
            color: '#64748B',
            fontSize: '13px',
            lineHeight: '1.35',
        });
        titleWrap.appendChild(title);
        titleWrap.appendChild(helper);

        const closeButton = document.createElement('button');
        closeButton.type = 'button';
        closeButton.setAttribute('aria-label', 'Close crop dialog');
        closeButton.textContent = '✕';
        Object.assign(closeButton.style, {
            width: '38px',
            height: '38px',
            border: 'none',
            borderRadius: '999px',
            background: '#F1F5F9',
            color: '#0F172A',
            fontSize: '18px',
            cursor: 'pointer',
            flex: '0 0 auto',
        });

        const body = document.createElement('div');
        Object.assign(body.style, {
            padding: '22px',
            overflow: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
        });

        const stageWrap = document.createElement('div');
        Object.assign(stageWrap.style, {
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            minHeight: '320px',
            padding: '8px',
            background: 'linear-gradient(135deg, #F8FAFC 0%, #EEF2F7 100%)',
            borderRadius: '14px',
            border: '1px solid rgba(148, 163, 184, 0.22)',
        });

        const stage = document.createElement('div');
        stage.className = 'image-crop-stage';
        Object.assign(stage.style, {
            position: 'relative',
            width: '320px',
            height: '200px',
            maxWidth: '100%',
            flex: '0 0 auto',
            borderRadius: '12px',
            overflow: 'hidden',
            boxShadow: '0 12px 28px rgba(15, 23, 42, 0.12)',
            background:
                'repeating-conic-gradient(#E5E7EB 0% 25%, #F8FAFC 0% 50%) 50% / 20px 20px',
            touchAction: 'none',
            userSelect: 'none',
        });

        const previewCanvas = document.createElement('canvas');
        Object.assign(previewCanvas.style, {
            display: 'block',
            width: '100%',
            height: '100%',
        });

        const selectionEl = document.createElement('div');
        selectionEl.className = 'image-crop-selection';
        Object.assign(selectionEl.style, {
            position: 'absolute',
            left: '0px',
            top: '0px',
            width: '100px',
            height: '100px',
            border: '2px solid #3B82F6',
            boxSizing: 'border-box',
            cursor: 'move',
            boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.46)',
            background: 'transparent',
        });

        const guides = document.createElement('div');
        Object.assign(guides.style, {
            position: 'absolute',
            inset: '0',
            backgroundImage: [
                'linear-gradient(to right, transparent 33.333%, rgba(255,255,255,0.65) 33.333%, rgba(255,255,255,0.65) calc(33.333% + 1px), transparent calc(33.333% + 1px), transparent 66.666%, rgba(255,255,255,0.65) 66.666%, rgba(255,255,255,0.65) calc(66.666% + 1px), transparent calc(66.666% + 1px))',
                'linear-gradient(to bottom, transparent 33.333%, rgba(255,255,255,0.65) 33.333%, rgba(255,255,255,0.65) calc(33.333% + 1px), transparent calc(33.333% + 1px), transparent 66.666%, rgba(255,255,255,0.65) 66.666%, rgba(255,255,255,0.65) calc(66.666% + 1px), transparent calc(66.666% + 1px))',
            ].join(','),
            pointerEvents: 'none',
        });
        selectionEl.appendChild(guides);

        const handlePositions = {
            nw: { left: '-6px', top: '-6px', cursor: 'nwse-resize' },
            n: {
                left: '50%',
                top: '-6px',
                transform: 'translateX(-50%)',
                cursor: 'ns-resize',
            },
            ne: { right: '-6px', top: '-6px', cursor: 'nesw-resize' },
            e: {
                right: '-6px',
                top: '50%',
                transform: 'translateY(-50%)',
                cursor: 'ew-resize',
            },
            se: { right: '-6px', bottom: '-6px', cursor: 'nwse-resize' },
            s: {
                left: '50%',
                bottom: '-6px',
                transform: 'translateX(-50%)',
                cursor: 'ns-resize',
            },
            sw: { left: '-6px', bottom: '-6px', cursor: 'nesw-resize' },
            w: {
                left: '-6px',
                top: '50%',
                transform: 'translateY(-50%)',
                cursor: 'ew-resize',
            },
        };
        Object.entries(handlePositions).forEach(([name, style]) => {
            const handle = document.createElement('div');
            handle.dataset.handle = name;
            Object.assign(handle.style, {
                position: 'absolute',
                width: '12px',
                height: '12px',
                borderRadius: '999px',
                background: '#FFFFFF',
                border: '2px solid #2563EB',
                boxSizing: 'border-box',
                boxShadow: '0 2px 8px rgba(15, 23, 42, 0.2)',
                ...style,
            });
            selectionEl.appendChild(handle);
        });

        stage.appendChild(previewCanvas);
        stage.appendChild(selectionEl);
        stageWrap.appendChild(stage);

        const infoBar = document.createElement('div');
        Object.assign(infoBar.style, {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
        });

        const info = document.createElement('div');
        info.textContent = 'Crop area: 0 × 0 px';
        Object.assign(info.style, {
            fontSize: '13px',
            color: '#334155',
            fontWeight: '600',
        });

        const footer = document.createElement('div');
        Object.assign(footer.style, {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: '10px',
            marginTop: '4px',
        });

        function createButton(label, variant) {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = label;
            Object.assign(button.style, {
                border: 'none',
                borderRadius: '10px',
                padding: '10px 16px',
                fontSize: '14px',
                fontWeight: '700',
                cursor: 'pointer',
                transition: 'transform 120ms ease, opacity 120ms ease',
                background:
                    variant === 'primary'
                        ? '#2563EB'
                        : variant === 'muted'
                            ? '#E2E8F0'
                            : '#F8FAFC',
                color: variant === 'primary' ? '#FFFFFF' : '#0F172A',
            });
            button.addEventListener('mouseenter', () => {
                button.style.transform = 'translateY(-1px)';
            });
            button.addEventListener('mouseleave', () => {
                button.style.transform = 'translateY(0)';
            });
            return button;
        }

        const resetButton = createButton('Reset', 'muted');
        const cancelButton = createButton('Cancel', 'default');
        const applyButton = createButton('Apply crop', 'primary');

        infoBar.appendChild(info);
        infoBar.appendChild(resetButton);
        footer.appendChild(cancelButton);
        footer.appendChild(applyButton);

        header.appendChild(titleWrap);
        header.appendChild(closeButton);
        body.appendChild(stageWrap);
        body.appendChild(infoBar);
        body.appendChild(footer);
        dialog.appendChild(header);
        dialog.appendChild(body);
        overlay.appendChild(dialog);
        document.body.appendChild(overlay);

        cropModalState.overlay = overlay;
        cropModalState.dialog = dialog;
        cropModalState.stage = stage;
        cropModalState.previewCanvas = previewCanvas;
        cropModalState.selectionEl = selectionEl;
        cropModalState.infoEl = info;
        cropModalState.applyButton = applyButton;
        cropModalState.resetButton = resetButton;
        cropModalState.closeButton = closeButton;
        cropModalState.titleEl = title;
        cropModalState.helperEl = helper;

        function eventPointWithinStage(event) {
            const rect = stage.getBoundingClientRect();
            return {
                x: clamp(event.clientX - rect.left, 0, rect.width),
                y: clamp(event.clientY - rect.top, 0, rect.height),
                width: rect.width,
                height: rect.height,
            };
        }

        function syncCropSelectionUI() {
            const selection = cropModalState.selection;
            if (!selection || !cropModalState.selectionEl) return;
            cropModalState.selectionEl.style.left = `${selection.left}px`;
            cropModalState.selectionEl.style.top = `${selection.top}px`;
            cropModalState.selectionEl.style.width = `${selection.width}px`;
            cropModalState.selectionEl.style.height = `${selection.height}px`;
            const sourceWidth = cropModalState.sourceWidth || 1;
            const sourceHeight = cropModalState.sourceHeight || 1;
            const displayWidth = cropModalState.displayWidth || 1;
            const displayHeight = cropModalState.displayHeight || 1;
            const cropWidth = Math.max(
                1,
                Math.round((selection.width * sourceWidth) / displayWidth),
            );
            const cropHeight = Math.max(
                1,
                Math.round((selection.height * sourceHeight) / displayHeight),
            );
            cropModalState.infoEl.textContent = `Crop area: ${cropWidth} × ${cropHeight} px`;
        }

        function setFullCropSelection() {
            cropModalState.selection = {
                left: 0,
                top: 0,
                width: cropModalState.displayWidth,
                height: cropModalState.displayHeight,
            };
            syncCropSelectionUI();
        }

        function closeImageCropModal() {
            if (!cropModalState.overlay || !cropModalState.visible) return;
            cropModalState.overlay.style.display = 'none';
            cropModalState.visible = false;
            cropModalState.imageTarget = null;
            cropModalState.dragMode = '';
            cropModalState.activeHandle = '';
            cropModalState.startPointer = null;
            cropModalState.startSelection = null;
            cropModalState.pointerId = null;
            if (cropModalState.previewCanvas) {
                const ctx = cropModalState.previewCanvas.getContext('2d');
                ctx.clearRect(
                    0,
                    0,
                    cropModalState.previewCanvas.width,
                    cropModalState.previewCanvas.height,
                );
            }
            hideControlTooltip();
        }

        function applyImageCropFromModal() {
            const target = cropModalState.imageTarget;
            if (!target || target.type !== 'image' || !canvas) {
                closeImageCropModal();
                return false;
            }
            const selection = cropModalState.selection;
            if (!selection) return false;
            const sourceWidth = cropModalState.sourceWidth;
            const sourceHeight = cropModalState.sourceHeight;
            const displayWidth = cropModalState.displayWidth || 1;
            const displayHeight = cropModalState.displayHeight || 1;
            let cropLeft = Math.round(
                (selection.left * sourceWidth) / displayWidth,
            );
            let cropTop = Math.round(
                (selection.top * sourceHeight) / displayHeight,
            );
            let nextWidth = Math.round(
                (selection.width * sourceWidth) / displayWidth,
            );
            let nextHeight = Math.round(
                (selection.height * sourceHeight) / displayHeight,
            );
            cropLeft = clamp(cropLeft, 0, Math.max(0, sourceWidth - 1));
            cropTop = clamp(cropTop, 0, Math.max(0, sourceHeight - 1));
            nextWidth = clamp(nextWidth, 1, sourceWidth - cropLeft);
            nextHeight = clamp(nextHeight, 1, sourceHeight - cropTop);
            if (nextWidth < 20 || nextHeight < 20) {
                showStatus(
                    'Crop area is too small. Please keep at least 20 × 20 pixels.',
                    'error',
                );
                return false;
            }
            const cropChanged =
                cropLeft !== 0 ||
                cropTop !== 0 ||
                nextWidth !== sourceWidth ||
                nextHeight !== sourceHeight;
            closeImageCropModal();
            if (!cropChanged) {
                showStatus('Image crop unchanged.', 'info');
                return false;
            }
            const scaledWidth = target.getScaledWidth();
            const scaledHeight = target.getScaledHeight();
            target.set({
                cropX: Number(cropModalState.originCropX || 0) + cropLeft,
                cropY: Number(cropModalState.originCropY || 0) + cropTop,
                width: nextWidth,
                height: nextHeight,
                scaleX: scaledWidth / nextWidth,
                scaleY: scaledHeight / nextHeight,
            });
            target.dirty = true;
            if (typeof target.setCoords === 'function') target.setCoords();
            canvas.setActiveObject(target);
            if (typeof canvas.requestRenderAll === 'function')
                canvas.requestRenderAll();
            if (typeof canvas.renderAll === 'function') canvas.renderAll();
            if (typeof target.fire === 'function') target.fire('modified');
            return commitVisualChange(target, 'Image crop applied.');
        }

        function updateSelectionFromInteraction(
            pointer,
            mode,
            handleName,
            startPointer,
            startSelection,
        ) {
            if (!startPointer || !startSelection) return;
            const minSize = 24;
            const stageWidth = cropModalState.displayWidth;
            const stageHeight = cropModalState.displayHeight;
            const dx = pointer.x - startPointer.x;
            const dy = pointer.y - startPointer.y;
            const next = { ...startSelection };

            if (mode === 'move') {
                next.left = clamp(
                    startSelection.left + dx,
                    0,
                    stageWidth - startSelection.width,
                );
                next.top = clamp(
                    startSelection.top + dy,
                    0,
                    stageHeight - startSelection.height,
                );
            } else if (mode === 'new') {
                const left = clamp(
                    Math.min(startPointer.x, pointer.x),
                    0,
                    stageWidth,
                );
                const top = clamp(
                    Math.min(startPointer.y, pointer.y),
                    0,
                    stageHeight,
                );
                const right = clamp(
                    Math.max(startPointer.x, pointer.x),
                    0,
                    stageWidth,
                );
                const bottom = clamp(
                    Math.max(startPointer.y, pointer.y),
                    0,
                    stageHeight,
                );
                next.left = left;
                next.top = top;
                next.width = Math.max(minSize, right - left);
                next.height = Math.max(minSize, bottom - top);
                if (next.left + next.width > stageWidth)
                    next.width = stageWidth - next.left;
                if (next.top + next.height > stageHeight)
                    next.height = stageHeight - next.top;
            } else if (mode === 'resize') {
                let left = startSelection.left;
                let top = startSelection.top;
                let right = startSelection.left + startSelection.width;
                let bottom = startSelection.top + startSelection.height;
                if (handleName.includes('w'))
                    left = clamp(startSelection.left + dx, 0, right - minSize);
                if (handleName.includes('e'))
                    right = clamp(
                        startSelection.left + startSelection.width + dx,
                        left + minSize,
                        stageWidth,
                    );
                if (handleName.includes('n'))
                    top = clamp(startSelection.top + dy, 0, bottom - minSize);
                if (handleName.includes('s'))
                    bottom = clamp(
                        startSelection.top + startSelection.height + dy,
                        top + minSize,
                        stageHeight,
                    );
                next.left = left;
                next.top = top;
                next.width = right - left;
                next.height = bottom - top;
            }

            cropModalState.selection = next;
            syncCropSelectionUI();
        }

        function handleStagePointerDown(event) {
            if (!cropModalState.visible) return;
            const point = eventPointWithinStage(event);
            const selection = cropModalState.selection;
            cropModalState.pointerId = event.pointerId;
            cropModalState.startPointer = point;
            cropModalState.startSelection = selection ? { ...selection } : null;
            const handle = event.target?.dataset?.handle || '';
            if (handle) {
                cropModalState.dragMode = 'resize';
                cropModalState.activeHandle = handle;
            } else if (
                selection &&
                event.target === cropModalState.selectionEl
            ) {
                cropModalState.dragMode = 'move';
                cropModalState.activeHandle = '';
            } else {
                cropModalState.dragMode = 'new';
                cropModalState.activeHandle = '';
                cropModalState.startSelection = {
                    left: point.x,
                    top: point.y,
                    width: 1,
                    height: 1,
                };
                cropModalState.selection = { ...cropModalState.startSelection };
                syncCropSelectionUI();
            }
            if (typeof cropModalState.stage.setPointerCapture === 'function') {
                try {
                    cropModalState.stage.setPointerCapture(event.pointerId);
                } catch (error) {}
            }
            event.preventDefault();
        }

        function handleStagePointerMove(event) {
            if (!cropModalState.visible) return;
            if (!cropModalState.dragMode) return;
            if (
                cropModalState.pointerId !== null &&
                event.pointerId !== cropModalState.pointerId
            )
                return;
            const point = eventPointWithinStage(event);
            updateSelectionFromInteraction(
                point,
                cropModalState.dragMode,
                cropModalState.activeHandle,
                cropModalState.startPointer,
                cropModalState.startSelection,
            );
            event.preventDefault();
        }

        function stopStageInteraction(event) {
            if (
                cropModalState.pointerId !== null &&
                event &&
                event.pointerId !== undefined &&
                event.pointerId !== cropModalState.pointerId
            )
                return;
            cropModalState.dragMode = '';
            cropModalState.activeHandle = '';
            cropModalState.startPointer = null;
            cropModalState.startSelection = null;
            cropModalState.pointerId = null;
        }

        stage.addEventListener('pointerdown', handleStagePointerDown);
        stage.addEventListener('pointermove', handleStagePointerMove);
        stage.addEventListener('pointerup', stopStageInteraction);
        stage.addEventListener('pointercancel', stopStageInteraction);
        stage.addEventListener('lostpointercapture', stopStageInteraction);

        overlay.addEventListener('mousedown', (event) => {
            if (event.target === overlay) closeImageCropModal();
        });
        closeButton.addEventListener('click', closeImageCropModal);
        cancelButton.addEventListener('click', closeImageCropModal);
        resetButton.addEventListener('click', setFullCropSelection);
        applyButton.addEventListener('click', applyImageCropFromModal);

        if (!cropModalState.keyHandlerBound) {
            addWindowListener(
                'keydown',
                (event) => {
                    if (!cropModalState.visible) return;
                    if (event.key === 'Escape') {
                        event.preventDefault();
                        closeImageCropModal();
                    }
                    if (
                        (event.key === 'Enter' ||
                            event.key === 'NumpadEnter') &&
                        (event.ctrlKey || event.metaKey)
                    ) {
                        event.preventDefault();
                        applyImageCropFromModal();
                    }
                },
                true,
            );
            cropModalState.keyHandlerBound = true;
        }

        ensureImageCropModal.syncSelectionUI = syncCropSelectionUI;
        ensureImageCropModal.setFullSelection = setFullCropSelection;
        ensureImageCropModal.closeModal = closeImageCropModal;
        ensureImageCropModal.applyModalCrop = applyImageCropFromModal;

        return overlay;
    }

    function openImageCropModal(target) {
        if (!target || target.type !== 'image') return false;
        const overlay = ensureImageCropModal();
        const sourceElement =
            typeof target.getElement === 'function'
                ? target.getElement()
                : target._element;
        if (!sourceElement) {
            showStatus(
                'Unable to read the selected image for cropping.',
                'error',
            );
            return false;
        }
        const sourceWidth = Math.max(
            1,
            Math.round(
                Number(
                    target.width ||
                    sourceElement.naturalWidth ||
                    sourceElement.width ||
                    0,
                ),
            ),
        );
        const sourceHeight = Math.max(
            1,
            Math.round(
                Number(
                    target.height ||
                    sourceElement.naturalHeight ||
                    sourceElement.height ||
                    0,
                ),
            ),
        );
        if (!sourceWidth || !sourceHeight) {
            showStatus(
                'Selected image is not ready for cropping yet.',
                'error',
            );
            return false;
        }
        const previewCanvas = cropModalState.previewCanvas;
        previewCanvas.width = sourceWidth;
        previewCanvas.height = sourceHeight;
        const ctx = previewCanvas.getContext('2d');
        ctx.clearRect(0, 0, sourceWidth, sourceHeight);
        try {
            ctx.drawImage(
                sourceElement,
                Number(target.cropX || 0),
                Number(target.cropY || 0),
                sourceWidth,
                sourceHeight,
                0,
                0,
                sourceWidth,
                sourceHeight,
            );
        } catch (error) {
            console.error('Crop preview render failed:', error);
            showStatus('Unable to open crop preview for this image.', 'error');
            return false;
        }

        const maxWidth = Math.min(window.innerWidth * 0.78, 760);
        const maxHeight = Math.min(window.innerHeight * 0.56, 500);
        const previewScale = Math.min(
            maxWidth / sourceWidth,
            maxHeight / sourceHeight,
            1.6,
        );
        const displayWidth = Math.max(
            220,
            Math.round(sourceWidth * previewScale),
        );
        const displayHeight = Math.max(
            160,
            Math.round(sourceHeight * previewScale),
        );
        cropModalState.stage.style.width = `${displayWidth}px`;
        cropModalState.stage.style.height = `${displayHeight}px`;
        cropModalState.displayWidth = displayWidth;
        cropModalState.displayHeight = displayHeight;
        cropModalState.sourceWidth = sourceWidth;
        cropModalState.sourceHeight = sourceHeight;
        cropModalState.originCropX = Number(target.cropX || 0);
        cropModalState.originCropY = Number(target.cropY || 0);
        cropModalState.imageTarget = target;
        cropModalState.visible = true;
        cropModalState.overlay.style.display = 'flex';
        cropModalState.selection = {
            left: 0,
            top: 0,
            width: displayWidth,
            height: displayHeight,
        };
        if (typeof ensureImageCropModal.syncSelectionUI === 'function')
            ensureImageCropModal.syncSelectionUI();
        cropModalState.applyButton.focus({ preventScroll: true });
        hideControlTooltip();
        return true;
    }

    function isEditableTextObject(obj) {
        if (!obj) return false;
        if (['i-text', 'textbox'].includes(obj.type)) return true;
        return (
            typeof obj.enterEditing === 'function' &&
            obj.editable !== false &&
            typeof obj.text === 'string'
        );
    }

    function markDuplicatedObjectAsUserCreated(cloned) {
        if (!cloned) return;

        if (['i-text', 'textbox', 'text'].includes(String(cloned.type || ''))) {
            cloned.set({
                userCreated: true,
                boardManaged: false,
                editorRole: 'user-text',
                name: 'user-text',
            });
            return;
        }

        cloned.set({
            userCreated: true,
        });
    }

    function syncCustomControlVisibilityForObject(obj) {
        if (!obj || typeof obj.setControlsVisibility !== 'function') return;
        const isSelection = obj.type === 'activeSelection';
        const isImage = obj.type === 'image';
        const isText = isEditableTextObject(obj);
        obj.setControlsVisibility({
            mtr: isSelection,
            deleteControl: !isSelection,
            duplicateControl: !isSelection,
            rotateControl: !isSelection,
            flipHControl: !isSelection,
            flipVControl: !isSelection,
            bringForwardControl: !isSelection,
            sendBackwardControl: !isSelection,
            cropControl: !isSelection && isImage,
            textEditControl: !isSelection && isText,
        });
    }

    function setupFabricCustomControls() {
        if (
            !canUseFabric() ||
            !window.fabric?.Control ||
            setupFabricCustomControls._ready
        )
            return;
        const fabric = window.fabric;
        const controlSize = 28;
        const ringStroke = 'rgba(255,255,255,0.28)';

        function drawButton(ctx, left, top, fabricObject, bgColor, drawIcon) {
            const size = this.cornerSize || controlSize;
            ctx.save();
            ctx.translate(left, top);
            ctx.rotate(fabric.util.degreesToRadians(fabricObject.angle || 0));
            ctx.beginPath();
            ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
            ctx.fillStyle = bgColor;
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = ringStroke;
            ctx.stroke();
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.strokeStyle = '#FFFFFF';
            ctx.fillStyle = '#FFFFFF';
            drawIcon(ctx, size * 0.56);
            ctx.restore();
        }

        function iconDelete(ctx, size) {
            const half = size * 0.26;
            ctx.beginPath();
            ctx.moveTo(-half, -half);
            ctx.lineTo(half, half);
            ctx.moveTo(half, -half);
            ctx.lineTo(-half, half);
            ctx.stroke();
        }

        function iconDuplicate(ctx, size) {
            const w = size * 0.34;
            const h = size * 0.34;
            ctx.strokeRect(-w * 0.2, -h * 0.2, w, h);
            ctx.strokeRect(-w * 0.55, -h * 0.55, w, h);
        }

        function iconRotate(ctx, size) {
            const r = size * 0.26;
            ctx.beginPath();
            ctx.arc(0, 0, r, Math.PI * 0.22, Math.PI * 1.55, true);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(r * 0.88, -r * 0.78);
            ctx.lineTo(r * 1.6, -r * 0.9);
            ctx.lineTo(r * 1.18, -r * 0.25);
            ctx.closePath();
            ctx.fill();
        }

        function iconFlipHorizontal(ctx, size) {
            const h = size * 0.4;
            ctx.beginPath();
            ctx.moveTo(0, -h);
            ctx.lineTo(0, h);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(-size * 0.38, 0);
            ctx.lineTo(-size * 0.08, -size * 0.2);
            ctx.lineTo(-size * 0.08, size * 0.2);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(size * 0.38, 0);
            ctx.lineTo(size * 0.08, -size * 0.2);
            ctx.lineTo(size * 0.08, size * 0.2);
            ctx.closePath();
            ctx.fill();
        }

        function iconFlipVertical(ctx, size) {
            const w = size * 0.4;
            ctx.beginPath();
            ctx.moveTo(-w, 0);
            ctx.lineTo(w, 0);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, -size * 0.38);
            ctx.lineTo(-size * 0.2, -size * 0.08);
            ctx.lineTo(size * 0.2, -size * 0.08);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(0, size * 0.38);
            ctx.lineTo(-size * 0.2, size * 0.08);
            ctx.lineTo(size * 0.2, size * 0.08);
            ctx.closePath();
            ctx.fill();
        }

        function iconBringForward(ctx, size) {
            const w = size * 0.32;
            const h = size * 0.26;
            ctx.strokeRect(-w * 0.95, -h * 0.2, w, h);
            ctx.strokeRect(-w * 0.15, -h * 0.7, w, h);
        }

        function iconSendBackward(ctx, size) {
            const w = size * 0.32;
            const h = size * 0.26;
            ctx.strokeRect(-w * 0.15, -h * 0.7, w, h);
            ctx.strokeRect(-w * 0.95, -h * 0.2, w, h);
        }

        function iconCrop(ctx, size) {
            const arm = size * 0.34;
            ctx.beginPath();
            ctx.moveTo(-arm, -arm * 0.2);
            ctx.lineTo(-arm, arm);
            ctx.lineTo(arm * 0.2, arm);
            ctx.moveTo(-arm * 0.1, -arm);
            ctx.lineTo(-arm * 0.1, arm * 0.1);
            ctx.lineTo(arm, arm * 0.1);
            ctx.stroke();
        }

        function iconTextEdit(ctx, size) {
            ctx.font = `700 ${Math.round(size * 0.55)}px Inter, Arial, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('T', -size * 0.08, -size * 0.03);
            ctx.beginPath();
            ctx.moveTo(size * 0.02, size * 0.18);
            ctx.lineTo(size * 0.28, -size * 0.08);
            ctx.lineTo(size * 0.36, 0);
            ctx.lineTo(size * 0.1, size * 0.26);
            ctx.closePath();
            ctx.fill();
        }

        function createRender(bgColor, drawIcon) {
            return function (ctx, left, top, styleOverride, fabricObject) {
                drawButton.call(
                    this,
                    ctx,
                    left,
                    top,
                    fabricObject,
                    bgColor,
                    drawIcon,
                );
            };
        }

        function commitVisualChange(target, message) {
            if (!target || !canvas) return false;
            updateObjectCoords(target);
            updateSelectionUI();
            saveState();
            if (message) showStatus(message, 'info');
            return true;
        }

        function deleteControlHandler(eventData, transform) {
            const target = transform?.target;
            if (!target || !canvas) return false;
            canvas.remove(target);
            canvas.discardActiveObject();
            canvas.requestRenderAll();
            updateSelectionUI();
            showStatus('Object deleted.', 'info');
            return true;
        }

        function duplicateControlHandler(eventData, transform) {
            const target = transform?.target;
            if (!target || !canvas) return false;
            target.clone((cloned) => {
                markDuplicatedObjectAsUserCreated(cloned);
                cloned.set({
                    left: (target.left || 0) + 36,
                    top: (target.top || 0) + 36,
                });
                applySelectionControlThemeToObject(cloned);
                canvas.add(cloned);
                canvas.setActiveObject(cloned);
                updateObjectCoords(cloned);
                updateSelectionUI();
                showStatus('Object duplicated.', 'info');
            });
            return true;
        }

        function flipHorizontalControlHandler(eventData, transform) {
            const target = transform?.target;
            if (!target) return false;
            target.set('flipX', !target.flipX);
            return commitVisualChange(target, 'Object flipped horizontally.');
        }

        function flipVerticalControlHandler(eventData, transform) {
            const target = transform?.target;
            if (!target) return false;
            target.set('flipY', !target.flipY);
            return commitVisualChange(target, 'Object flipped vertically.');
        }

        function bringForwardControlHandler(eventData, transform) {
            const target = transform?.target;
            if (!target || !canvas) return false;
            if (typeof canvas.bringForward === 'function')
                canvas.bringForward(target);
            else if (typeof target.bringForward === 'function')
                target.bringForward();
            return commitVisualChange(target, 'Object brought forward.');
        }

        function sendBackwardControlHandler(eventData, transform) {
            const target = transform?.target;
            if (!target || !canvas) return false;
            if (typeof canvas.sendBackwards === 'function')
                canvas.sendBackwards(target);
            else if (typeof target.sendBackwards === 'function')
                target.sendBackwards();
            return commitVisualChange(target, 'Object sent backward.');
        }

        function cropImageControlHandler(eventData, transform) {
            const target = transform?.target;
            if (!target || target.type !== 'image' || !canvas) return false;
            canvas.setActiveObject(target);
            return openImageCropModal(target);
        }

        function textEditControlHandler(eventData, transform) {
            const target = transform?.target;
            if (!target || typeof target.enterEditing !== 'function' || !canvas)
                return false;

            applyTextSelectionThemeToObject(target);
            canvas.setActiveObject(target);
            target.enterEditing();
            canvas.requestRenderAll();

            if (
                target.hiddenTextarea &&
                typeof target.hiddenTextarea.focus === 'function'
            ) {
                target.hiddenTextarea.focus();
                if (typeof target.hiddenTextarea.select === 'function')
                    target.hiddenTextarea.select();
            }

            showStatus('Text edit mode enabled.', 'info');
            return true;
        }

        const rotationActionHandler =
            fabric.controlsUtils?.rotationWithSnapping ||
            fabric.controlsUtils?.rotationStyleHandler;
        const rotationCursorStyleHandler =
            fabric.controlsUtils?.rotationStyleHandler;
        const sharedControls = {
            ...fabric.Object.prototype.controls,
            deleteControl: new fabric.Control({
                x: -0.5,
                y: -0.5,
                offsetX: -18,
                offsetY: -18,
                cornerSize: controlSize,
                touchSizeX: 42,
                touchSizeY: 42,
                cursorStyle: 'pointer',
                tooltip: 'Delete object',
                render: createRender('#E34D59', iconDelete),
                mouseUpHandler: deleteControlHandler,
            }),
            duplicateControl: new fabric.Control({
                x: 0.5,
                y: -0.5,
                offsetX: 18,
                offsetY: -18,
                cornerSize: controlSize,
                touchSizeX: 42,
                touchSizeY: 42,
                cursorStyle: 'pointer',
                tooltip: 'Duplicate object',
                render: createRender('#2F80ED', iconDuplicate),
                mouseUpHandler: duplicateControlHandler,
            }),
            rotateControl: new fabric.Control({
                x: 0.5,
                y: 0.5,
                offsetX: 18,
                offsetY: 18,
                cornerSize: controlSize,
                touchSizeX: 42,
                touchSizeY: 42,
                actionName: 'rotate',
                tooltip: 'Rotate object',
                render: createRender('#7C4DFF', iconRotate),
                actionHandler: rotationActionHandler,
                cursorStyleHandler: rotationCursorStyleHandler,
                withConnection: false,
            }),
            flipHControl: new fabric.Control({
                x: -0.5,
                y: 0.5,
                offsetX: -18,
                offsetY: 18,
                cornerSize: controlSize,
                touchSizeX: 42,
                touchSizeY: 42,
                cursorStyle: 'pointer',
                tooltip: 'Flip horizontal',
                render: createRender('#27AE60', iconFlipHorizontal),
                mouseUpHandler: flipHorizontalControlHandler,
            }),
            flipVControl: new fabric.Control({
                x: 0,
                y: 0.5,
                offsetY: 24,
                cornerSize: controlSize,
                touchSizeX: 42,
                touchSizeY: 42,
                cursorStyle: 'pointer',
                tooltip: 'Flip vertical',
                render: createRender('#16A085', iconFlipVertical),
                mouseUpHandler: flipVerticalControlHandler,
            }),
            bringForwardControl: new fabric.Control({
                x: 0.5,
                y: 0,
                offsetX: 24,
                cornerSize: controlSize,
                touchSizeX: 42,
                touchSizeY: 42,
                cursorStyle: 'pointer',
                tooltip: 'Bring forward',
                render: createRender('#F2994A', iconBringForward),
                mouseUpHandler: bringForwardControlHandler,
            }),
            sendBackwardControl: new fabric.Control({
                x: -0.5,
                y: 0,
                offsetX: -24,
                cornerSize: controlSize,
                touchSizeX: 42,
                touchSizeY: 42,
                cursorStyle: 'pointer',
                tooltip: 'Send backward',
                render: createRender('#4F4F4F', iconSendBackward),
                mouseUpHandler: sendBackwardControlHandler,
            }),
            cropControl: new fabric.Control({
                x: 0,
                y: -0.5,
                offsetY: -28,
                cornerSize: controlSize,
                touchSizeX: 42,
                touchSizeY: 42,
                cursorStyle: 'pointer',
                tooltip: 'Crop image',
                render: createRender('#8E5B3B', iconCrop),
                mouseUpHandler: cropImageControlHandler,
            }),
            textEditControl: new fabric.Control({
                x: 0,
                y: -0.5,
                offsetY: -28,
                cornerSize: controlSize,
                touchSizeX: 42,
                touchSizeY: 42,
                cursorStyle: 'pointer',
                tooltip: 'Edit text',
                render: createRender('#1F6FEB', iconTextEdit),
                mouseUpHandler: textEditControlHandler,
            }),
        };

        fabric.Object.prototype.controls = sharedControls;
        if (fabric.Image?.prototype)
            fabric.Image.prototype.controls = sharedControls;
        if (fabric.Textbox?.prototype)
            fabric.Textbox.prototype.controls = sharedControls;
        if (fabric.IText?.prototype)
            fabric.IText.prototype.controls = sharedControls;
        if (fabric.Text?.prototype)
            fabric.Text.prototype.controls = sharedControls;
        if (fabric.ActiveSelection?.prototype)
            fabric.ActiveSelection.prototype.controls = sharedControls;
        setupFabricCustomControls._ready = true;
    }

    function canUseFabric() {
        return (
            typeof window.fabric !== 'undefined' &&
            window.fabric &&
            typeof window.fabric.Canvas === 'function'
        );
    }
    function createGuideManager({ canvas }) {
        const stageFrame = document.getElementById('stageFrame');
        const guideOverlay = document.getElementById('guideOverlay');
        const snapOverlay = document.getElementById('snapOverlay');
        const topRuler = document.getElementById('topRuler');
        const leftRuler = document.getElementById('leftRuler');
        const editorRulers = document.getElementById('editorRulers');

        if (
            !stageFrame ||
            !guideOverlay ||
            !snapOverlay ||
            !topRuler ||
            !leftRuler ||
            !editorRulers ||
            !holder ||
            !workspaceViewport ||
            !stageShell
        ) {
            return {
                destroy() {},
                refresh() {},
                clearSnapPreview() {},
                handleKeydown() {
                    return false;
                },
                getState() {
                    return {
                        guides: [],
                        selectedGuideId: null,
                        showGuides: true,
                        snapEnabled: true,
                    };
                },
                selectGuide() {},
                updateGuide() {
                    return false;
                },
                removeGuide() {
                    return false;
                },
                clearAllGuides() {},
                setShowGuides() {},
                setSnapEnabled() {},
            };
        }

        const GUIDE_SNAP_TOLERANCE = 8;
        const RULER_SIZE = 24;

        const state = {
            guides: {
                vertical: [],
                horizontal: [],
            },
            dragGuide: null,
            selectedGuideId: null,
            showGuides: true,
            snapEnabled: true,
            snapPreview: {
                vertical: null,
                horizontal: null,
            },
        };

        function clampValue(value, min, max) {
            return Math.max(min, Math.min(max, value));
        }

        function getCanvasSize() {
            return {
                width: canvas.getWidth(),
                height: canvas.getHeight(),
            };
        }

        function getDisplayedCanvasRect() {
            return holder.getBoundingClientRect();
        }

        function getDisplaySize() {
            const rect = getDisplayedCanvasRect();
            const base = getCanvasSize();
            return {
                width:
                    rect.width ||
                    holder.clientWidth ||
                    Math.round(base.width * currentZoom),
                height:
                    rect.height ||
                    holder.clientHeight ||
                    Math.round(base.height * currentZoom),
            };
        }

        function getGuideOverlayRect() {
            return guideOverlay.getBoundingClientRect();
        }

        function getGuideOverlaySize() {
            const rect = getGuideOverlayRect();
            return {
                width: rect.width || guideOverlay.clientWidth || 0,
                height: rect.height || guideOverlay.clientHeight || 0,
            };
        }

        function getStageOffsetInGuideOverlay() {
            const stageRect = stageFrame.getBoundingClientRect();
            const overlayRect = getGuideOverlayRect();

            return {
                x: stageRect.left - overlayRect.left,
                y: stageRect.top - overlayRect.top,
            };
        }

        function getScale() {
            const base = getCanvasSize();
            const display = getDisplaySize();
            return {
                x: display.width / Math.max(base.width, 1),
                y: display.height / Math.max(base.height, 1),
            };
        }

        function displayToCanvasX(value) {
            return value / Math.max(getScale().x, 0.0001);
        }

        function displayToCanvasY(value) {
            return value / Math.max(getScale().y, 0.0001);
        }

        function canvasToDisplayX(value) {
            return value * getScale().x;
        }

        function canvasToDisplayY(value) {
            return value * getScale().y;
        }

        function getCanvasLocalPointFromClient(clientX, clientY) {
            const rect = getDisplayedCanvasRect();
            const display = getDisplaySize();
            return {
                x: clampValue(clientX - rect.left, 0, display.width),
                y: clampValue(clientY - rect.top, 0, display.height),
            };
        }

        function getCanvasValueFromClient(orientation, clientX, clientY) {
            const point = getCanvasLocalPointFromClient(clientX, clientY);

            return orientation === 'vertical'
                ? clampValue(displayToCanvasX(point.x), 0, canvas.getWidth())
                : clampValue(displayToCanvasY(point.y), 0, canvas.getHeight());
        }

        function getObjectSnapPoints(excludeTarget = null) {
            const points = {
                vertical: [],
                horizontal: [],
            };

            const { width, height } = getCanvasSize();

            points.vertical.push(0, width / 2, width);
            points.horizontal.push(0, height / 2, height);

            canvas.getObjects().forEach((obj) => {
                if (!obj || obj === excludeTarget || obj.visible === false)
                    return;

                obj.setCoords();
                const rect = obj.getBoundingRect();

                points.vertical.push(rect.left);
                points.vertical.push(rect.left + rect.width / 2);
                points.vertical.push(rect.left + rect.width);

                points.horizontal.push(rect.top);
                points.horizontal.push(rect.top + rect.height / 2);
                points.horizontal.push(rect.top + rect.height);
            });

            return points;
        }

        function findNearest(
            value,
            candidates,
            tolerance = GUIDE_SNAP_TOLERANCE,
        ) {
            let nearest = null;
            let minDistance = Infinity;

            candidates.forEach((candidate) => {
                const distance = Math.abs(candidate - value);
                if (distance <= tolerance && distance < minDistance) {
                    minDistance = distance;
                    nearest = candidate;
                }
            });

            return nearest;
        }

        function clearElement(el) {
            while (el.firstChild) el.removeChild(el.firstChild);
        }

        function syncRulerViewport() {
            const shellStyles = window.getComputedStyle(stageShell);
            const offsetX = parseFloat(shellStyles.paddingLeft) || 0;
            const offsetY = parseFloat(shellStyles.paddingTop) || 0;
            const translateX = Math.max(
                workspaceViewport.scrollLeft - offsetX,
                0,
            );
            const translateY = Math.max(
                workspaceViewport.scrollTop - offsetY,
                0,
            );

            editorRulers.style.transform = `translate(${translateX}px, ${translateY}px)`;
        }

        function emitGuideState() {
            renderGuideControls();
            if (
                activeColorField &&
                String(activeColorField).startsWith('guide:')
            ) {
                const guideId = activeColorField.split(':')[1];
                activePickerAnchor = document.querySelector(
                    `[data-guide-color-trigger="${guideId}"]`,
                );
                if (!activePickerAnchor) {
                    closePicker();
                } else if (picker && picker.style.display === 'block') {
                    positionPicker(activePickerAnchor);
                }
            }
        }

        function createGuideId(orientation) {
            return `${orientation}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        }

        function createGuideRecord(orientation, value, overrides = {}) {
            return {
                id:
                    overrides.id && overrides.id !== '__drag__'
                        ? overrides.id
                        : createGuideId(orientation),
                orientation,
                value: Math.round(value),
                color:
                    normalizeHex(overrides.color || guideTheme[orientation]) ||
                    guideTheme[orientation],
                style: ['solid', 'dotted', 'dashed'].includes(overrides.style)
                    ? overrides.style
                    : 'solid',
                visible: overrides.visible !== false,
                locked: Boolean(overrides.locked),
            };
        }

        function getAllGuides() {
            return [...state.guides.horizontal, ...state.guides.vertical].sort(
                (a, b) => {
                    if (a.orientation !== b.orientation)
                        return a.orientation.localeCompare(b.orientation);
                    return a.value - b.value;
                },
            );
        }

        function getGuideById(id) {
            return getAllGuides().find((guide) => guide.id === id) || null;
        }

        function getVisibleGuides(orientation) {
            const guides = orientation
                ? state.guides[orientation]
                : getAllGuides();
            return guides.filter((guide) => guide.visible !== false);
        }

        function createGuideLine(guide, extraClass = '') {
            const { orientation, value, id } = guide;
            const line = document.createElement('div');
            const classes = [
                'guide-line',
                `guide-line--${orientation}`,
                `guide-line--style-${guide.style || 'solid'}`,
                guide.locked ? 'is-locked' : '',
                extraClass,
            ]
                .filter(Boolean)
                .join(' ');

            line.className = classes;

            const color =
                normalizeHex(guide.color) ||
                (orientation === 'horizontal'
                    ? guideTheme.horizontal
                    : guideTheme.vertical);
            const display = getDisplaySize();
            const overlay = getGuideOverlaySize();
            const stageOffset = getStageOffsetInGuideOverlay();

            line.dataset.guideId = id;
            line.style.setProperty('--guide-color', color);

            if (orientation === 'vertical') {
                line.style.left = `${Math.round(stageOffset.x + canvasToDisplayX(value))}px`;
                line.style.top = '0';
                line.style.height = `${Math.round(overlay.height)}px`;
            } else {
                line.style.top = `${Math.round(stageOffset.y + canvasToDisplayY(value))}px`;
                line.style.left = '0';
                line.style.width = `${Math.round(overlay.width)}px`;
            }

            line.addEventListener('pointerdown', (event) => {
                event.preventDefault();
                event.stopPropagation();
                state.selectedGuideId = id;
                emitGuideState();

                if (!guide.locked) {
                    startExistingGuideDrag(guide, event);
                }
            });
            line.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                state.selectedGuideId = id;
                renderGuides();
                emitGuideState();
            });
            line.addEventListener('contextmenu', (event) => {
                event.preventDefault();
                event.stopPropagation();
                removeGuide(id);
            });

            return line;
        }

        function createSnapLine(orientation, value) {
            const line = document.createElement('div');
            line.className = `snap-line snap-line--${orientation}`;

            const selected = state.selectedGuideId
                ? getGuideById(state.selectedGuideId)
                : null;
            const color =
                selected && selected.orientation === orientation
                    ? normalizeHex(selected.color) ||
                    (orientation === 'horizontal'
                        ? guideTheme.horizontal
                        : guideTheme.vertical)
                    : orientation === 'horizontal'
                        ? guideTheme.horizontal
                        : guideTheme.vertical;
            const overlay = getGuideOverlaySize();
            const stageOffset = getStageOffsetInGuideOverlay();

            line.style.background = color;
            line.style.boxShadow = `0 0 0 1px ${rgbaFromHex(color, 18)}`;

            if (orientation === 'vertical') {
                line.style.left = `${Math.round(stageOffset.x + canvasToDisplayX(value))}px`;
                line.style.top = '0';
                line.style.height = `${Math.round(overlay.height)}px`;
            } else {
                line.style.top = `${Math.round(stageOffset.y + canvasToDisplayY(value))}px`;
                line.style.left = '0';
                line.style.width = `${Math.round(overlay.width)}px`;
            }

            return line;
        }

        function renderGuides() {
            clearElement(guideOverlay);

            if (state.showGuides) {
                state.guides.vertical.forEach((guide) => {
                    if (guide.visible === false) return;
                    if (state.dragGuide?.sourceGuideId === guide.id) return;
                    const classes =
                        guide.id === state.selectedGuideId ? 'is-selected' : '';
                    guideOverlay.appendChild(createGuideLine(guide, classes));
                });

                state.guides.horizontal.forEach((guide) => {
                    if (guide.visible === false) return;
                    if (state.dragGuide?.sourceGuideId === guide.id) return;
                    const classes =
                        guide.id === state.selectedGuideId ? 'is-selected' : '';
                    guideOverlay.appendChild(createGuideLine(guide, classes));
                });
            }

            if (state.dragGuide) {
                guideOverlay.appendChild(
                    createGuideLine(state.dragGuide, 'is-active'),
                );
            }
        }

        function renderSnapPreview() {
            clearElement(snapOverlay);

            if (state.snapPreview.vertical !== null) {
                snapOverlay.appendChild(
                    createSnapLine('vertical', state.snapPreview.vertical),
                );
            }

            if (state.snapPreview.horizontal !== null) {
                snapOverlay.appendChild(
                    createSnapLine('horizontal', state.snapPreview.horizontal),
                );
            }
        }

        function drawRuler(ctx, orientation) {
            if (!ctx) return;

            const dpr = window.devicePixelRatio || 1;
            const shellRect = stageShell.getBoundingClientRect();
            const stageRect = stageFrame.getBoundingClientRect();
            const rulerRect =
                orientation === 'horizontal'
                    ? topRuler.getBoundingClientRect()
                    : leftRuler.getBoundingClientRect();
            const logicalWidth =
                orientation === 'horizontal'
                    ? Math.max(Math.round(shellRect.width - RULER_SIZE), 1)
                    : RULER_SIZE;
            const logicalHeight =
                orientation === 'horizontal'
                    ? RULER_SIZE
                    : Math.max(Math.round(shellRect.height - RULER_SIZE), 1);

            ctx.canvas.width = Math.round(logicalWidth * dpr);
            ctx.canvas.height = Math.round(logicalHeight * dpr);
            ctx.canvas.style.width = `${logicalWidth}px`;
            ctx.canvas.style.height = `${logicalHeight}px`;

            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, logicalWidth, logicalHeight);
            ctx.fillStyle = '#f3f4f6';
            ctx.fillRect(0, 0, logicalWidth, logicalHeight);
            ctx.strokeStyle = '#9ca3af';
            ctx.fillStyle = '#4b5563';
            ctx.lineWidth = 1;
            ctx.font = '10px Arial';

            const scale = getScale();
            const axisScale = orientation === 'horizontal' ? scale.x : scale.y;
            const canvasLimit =
                orientation === 'horizontal'
                    ? canvas.getWidth()
                    : canvas.getHeight();
            const canvasOffset =
                orientation === 'horizontal'
                    ? stageRect.left - rulerRect.left
                    : stageRect.top - rulerRect.top;

            const majorStep = 100;
            let tickStep = 100;

            if (axisScale > 2.5) tickStep = 25;
            else if (axisScale > 1.5) tickStep = 50;

            const logicalSpan = orientation === 'horizontal' ? logicalWidth : logicalHeight;
            const safeAxisScale = Math.max(axisScale, 0.0001);
            const visibleCanvasStart = (0 - canvasOffset) / safeAxisScale;
            const visibleCanvasEnd = (logicalSpan - canvasOffset) / safeAxisScale;
            const startValue = Math.floor(Math.min(visibleCanvasStart, 0) / tickStep) * tickStep;
            const endValue = Math.ceil(Math.max(visibleCanvasEnd, canvasLimit) / tickStep) * tickStep;

            for (let value = startValue; value <= endValue; value += tickStep) {
                const pos =
                    orientation === 'horizontal'
                        ? canvasOffset + canvasToDisplayX(value)
                        : canvasOffset + canvasToDisplayY(value);

                if (pos < -tickStep * safeAxisScale || pos > logicalSpan + tickStep * safeAxisScale) {
                    continue;
                }

                const isMajor = value % majorStep === 0;

                if (orientation === 'horizontal') {
                    ctx.beginPath();
                    ctx.moveTo(pos + 0.5, 24);
                    ctx.lineTo(pos + 0.5, isMajor ? 8 : 14);
                    ctx.stroke();

                    if (isMajor) {
                        ctx.fillText(String(value), pos + 3, 10);
                    }
                } else {
                    ctx.beginPath();
                    ctx.moveTo(24, pos + 0.5);
                    ctx.lineTo(isMajor ? 8 : 14, pos + 0.5);
                    ctx.stroke();

                    if (isMajor) {
                        ctx.save();
                        ctx.translate(10, pos + 16);
                        ctx.rotate(-Math.PI / 2);
                        ctx.fillText(String(value), 0, 0);
                        ctx.restore();
                    }
                }
            }
        }

        function renderRulers() {
            syncRulerViewport();
            drawRuler(topRuler.getContext('2d'), 'horizontal');
            drawRuler(leftRuler.getContext('2d'), 'vertical');
        }

        function clearSnapPreview() {
            state.snapPreview.vertical = null;
            state.snapPreview.horizontal = null;
            renderSnapPreview();
        }

        function refresh() {
            renderRulers();
            renderGuides();
            renderSnapPreview();
            emitGuideState();
        }

        function addGuide(orientation, value, overrides = {}) {
            const bucket = state.guides[orientation];
            const max =
                orientation === 'vertical'
                    ? canvas.getWidth()
                    : canvas.getHeight();
            const rounded = Math.round(clampValue(value, 0, max));

            if (!bucket.some((guide) => guide.value === rounded)) {
                bucket.push(
                    createGuideRecord(orientation, rounded, {
                        color: overrides.color,
                        style: overrides.style,
                        visible: overrides.visible,
                        locked: overrides.locked,
                    }),
                );
                bucket.sort((a, b) => a.value - b.value);
            }

            state.selectedGuideId =
                bucket.find((guide) => guide.value === rounded)?.id || null;
            refresh();
        }

        function onGuidePointerMove(event) {
            if (!state.dragGuide) return;
            const snapPoints = getObjectSnapPoints();
            const orientation = state.dragGuide.orientation;
            let value = getCanvasValueFromClient(
                orientation,
                event.clientX,
                event.clientY,
            );

            if (orientation === 'vertical') {
                const snapped = findNearest(value, snapPoints.vertical);
                if (snapped !== null) value = snapped;
            } else {
                const snapped = findNearest(value, snapPoints.horizontal);
                if (snapped !== null) value = snapped;
            }

            state.dragGuide.value = Math.round(value);
            renderGuides();
        }

        function updateGuidePosition(id, value) {
            if (!id) return false;

            const rounded = Math.round(
                clampValue(
                    value,
                    0,
                    getGuideById(id)?.orientation === 'vertical'
                        ? canvas.getWidth()
                        : canvas.getHeight(),
                ),
            );

            let updated = false;

            ['vertical', 'horizontal'].forEach((orientation) => {
                state.guides[orientation] = state.guides[orientation]
                    .map((guide) => {
                        if (guide.id !== id) return guide;
                        if (guide.value === rounded) return guide;
                        updated = true;
                        return { ...guide, value: rounded };
                    })
                    .sort((a, b) => a.value - b.value);
            });

            if (updated) refresh();
            return updated;
        }

        function stopGuidePointerDrag(cancelled = false) {
            if (!state.dragGuide) return;

            if (!cancelled) {
                if (state.dragGuide.sourceGuideId) {
                    updateGuidePosition(
                        state.dragGuide.sourceGuideId,
                        state.dragGuide.value,
                    );
                    state.selectedGuideId = state.dragGuide.sourceGuideId;
                } else {
                    addGuide(
                        state.dragGuide.orientation,
                        state.dragGuide.value,
                        state.dragGuide,
                    );
                }
            }

            state.dragGuide = null;
            window.removeEventListener('pointermove', onGuidePointerMove);
            window.removeEventListener('pointerup', onGuidePointerUp);
            refresh();
        }

        function onGuidePointerUp() {
            stopGuidePointerDrag(false);
        }

        function startNewGuideDrag(orientation, event) {
            event.preventDefault();
            event.stopPropagation();
            state.selectedGuideId = null;
            state.dragGuide = createGuideRecord(orientation, 0, {
                id: '__drag__',
                color: guideTheme[orientation],
                style: 'solid',
            });

            onGuidePointerMove(event);
            window.addEventListener('pointermove', onGuidePointerMove);
            window.addEventListener('pointerup', onGuidePointerUp);
            emitGuideState();
        }

        function startExistingGuideDrag(guide, event) {
            state.dragGuide = {
                ...guide,
                sourceGuideId: guide.id,
            };

            window.addEventListener('pointermove', onGuidePointerMove);
            window.addEventListener('pointerup', onGuidePointerUp);
            onGuidePointerMove(event);
        }

        function removeGuide(id) {
            if (!id) return false;

            const guide = getGuideById(id);
            if (guide?.locked) return false;

            let removed = false;

            ['vertical', 'horizontal'].forEach((orientation) => {
                const nextGuides = state.guides[orientation].filter(
                    (guide) => guide.id !== id,
                );
                if (nextGuides.length !== state.guides[orientation].length) {
                    state.guides[orientation] = nextGuides;
                    removed = true;
                }
            });

            if (removed) {
                if (state.selectedGuideId === id) {
                    state.selectedGuideId = null;
                }
                refresh();
            }

            return removed;
        }

        function updateGuide(id, patch = {}) {
            if (!id) return false;

            let updated = false;

            ['vertical', 'horizontal'].forEach((orientation) => {
                state.guides[orientation] = state.guides[orientation].map(
                    (guide) => {
                        if (guide.id !== id) return guide;
                        if (guide.locked && patch.locked !== false)
                            return guide;

                        const nextGuide = {
                            ...guide,
                            ...(patch.color
                                ? {
                                    color:
                                        normalizeHex(patch.color) ||
                                        guide.color,
                                }
                                : {}),
                            ...(patch.style
                                ? {
                                    style: [
                                        'solid',
                                        'dotted',
                                        'dashed',
                                    ].includes(patch.style)
                                        ? patch.style
                                        : guide.style,
                                }
                                : {}),
                            ...(typeof patch.visible === 'boolean'
                                ? { visible: patch.visible }
                                : {}),
                            ...(typeof patch.locked === 'boolean'
                                ? { locked: patch.locked }
                                : {}),
                        };

                        if (
                            nextGuide.color === guide.color &&
                            nextGuide.style === guide.style &&
                            nextGuide.visible === guide.visible &&
                            nextGuide.locked === guide.locked
                        ) {
                            return guide;
                        }

                        updated = true;
                        return nextGuide;
                    },
                );
            });

            if (updated) refresh();
            return updated;
        }

        function removeSelectedGuide() {
            if (!state.selectedGuideId) return false;
            return removeGuide(state.selectedGuideId);
        }

        function selectGuide(id) {
            state.selectedGuideId = id && getGuideById(id) ? id : null;
            renderGuides();
            renderSnapPreview();
            emitGuideState();
        }

        function handlePanelPointerDown(event) {
            if (event.target?.closest('.guide-line')) return;
            state.selectedGuideId = null;
            renderGuides();
            emitGuideState();
        }

        function handleDocumentKeydown(event) {
            const activeElement = document.activeElement;
            const activeObject =
                typeof getActiveObject === 'function'
                    ? getActiveObject()
                    : null;
            const isTyping =
                isTextEntryElement(activeElement) ||
                Boolean(activeObject && activeObject.isEditing);

            if (event.key === 'Escape' && state.dragGuide) {
                event.preventDefault();
                stopGuidePointerDrag(true);
                return true;
            }

            if (
                (event.key === 'Delete' || event.key === 'Backspace') &&
                state.selectedGuideId &&
                !isTyping
            ) {
                event.preventDefault();
                return removeSelectedGuide();
            }

            return false;
        }

        function snapObjectToGuides(target) {
            if (!target) return;
            if (!state.snapEnabled) {
                clearSnapPreview();
                return;
            }

            target.setCoords();
            const rect = target.getBoundingRect();

            let bestDx = null;
            let bestDy = null;
            let bestGuideX = null;
            let bestGuideY = null;
            let minX = Infinity;
            let minY = Infinity;

            const xPoints = [
                rect.left,
                rect.left + rect.width / 2,
                rect.left + rect.width,
            ];

            const yPoints = [
                rect.top,
                rect.top + rect.height / 2,
                rect.top + rect.height,
            ];

            getVisibleGuides('vertical').forEach((guide) => {
                xPoints.forEach((point) => {
                    const diff = guide.value - point;
                    const distance = Math.abs(diff);
                    if (distance <= GUIDE_SNAP_TOLERANCE && distance < minX) {
                        minX = distance;
                        bestDx = diff;
                        bestGuideX = guide.value;
                    }
                });
            });

            getVisibleGuides('horizontal').forEach((guide) => {
                yPoints.forEach((point) => {
                    const diff = guide.value - point;
                    const distance = Math.abs(diff);
                    if (distance <= GUIDE_SNAP_TOLERANCE && distance < minY) {
                        minY = distance;
                        bestDy = diff;
                        bestGuideY = guide.value;
                    }
                });
            });

            if (bestDx !== null) {
                target.left += bestDx;
                state.snapPreview.vertical = bestGuideX;
            } else {
                state.snapPreview.vertical = null;
            }

            if (bestDy !== null) {
                target.top += bestDy;
                state.snapPreview.horizontal = bestGuideY;
            } else {
                state.snapPreview.horizontal = null;
            }

            target.setCoords();
            renderSnapPreview();
        }

        const onObjectMoving = (event) => {
            if (!event?.target) return;
            snapObjectToGuides(event.target);
        };

        const onCanvasMouseUp = () => {
            clearSnapPreview();
        };

        const onAfterRender = () => {
            renderGuides();
            renderRulers();
        };

        const onResize = () => {
            refresh();
        };
        const onWorkspaceScroll = () => {
            renderRulers();
        };

        const onTopRulerPointerDown = (event) =>
            startNewGuideDrag('horizontal', event);
        const onLeftRulerPointerDown = (event) =>
            startNewGuideDrag('vertical', event);

        topRuler.addEventListener('pointerdown', onTopRulerPointerDown);
        leftRuler.addEventListener('pointerdown', onLeftRulerPointerDown);
        workspaceViewport.addEventListener(
            'pointerdown',
            handlePanelPointerDown,
            true,
        );
        workspaceViewport.addEventListener('scroll', onWorkspaceScroll, {
            passive: true,
        });

        canvas.on('object:moving', onObjectMoving);
        canvas.on('mouse:up', onCanvasMouseUp);
        canvas.on('after:render', onAfterRender);
        window.addEventListener('resize', onResize);

        refresh();

        return {
            refresh,
            clearSnapPreview,
            handleKeydown: handleDocumentKeydown,
            getState() {
                return {
                    guides: getAllGuides().map((guide) => ({ ...guide })),
                    selectedGuideId: state.selectedGuideId,
                    showGuides: state.showGuides,
                    snapEnabled: state.snapEnabled,
                };
            },
            selectGuide,
            updateGuide,
            removeGuide,
            clearAllGuides() {
                state.guides.vertical = state.guides.vertical.filter(
                    (guide) => guide.locked,
                );
                state.guides.horizontal = state.guides.horizontal.filter(
                    (guide) => guide.locked,
                );
                state.selectedGuideId =
                    getGuideById(state.selectedGuideId)?.id || null;
                refresh();
            },
            setShowGuides(value) {
                state.showGuides = Boolean(value);
                renderGuides();
                emitGuideState();
            },
            setSnapEnabled(value) {
                state.snapEnabled = Boolean(value);
                if (!state.snapEnabled) clearSnapPreview();
                emitGuideState();
            },
            destroy() {
                stopGuidePointerDrag(true);
                window.removeEventListener('resize', onResize);
                topRuler.removeEventListener(
                    'pointerdown',
                    onTopRulerPointerDown,
                );
                leftRuler.removeEventListener(
                    'pointerdown',
                    onLeftRulerPointerDown,
                );
                workspaceViewport.removeEventListener(
                    'pointerdown',
                    handlePanelPointerDown,
                    true,
                );
                workspaceViewport.removeEventListener(
                    'scroll',
                    onWorkspaceScroll,
                );

                canvas.off('object:moving', onObjectMoving);
                canvas.off('mouse:up', onCanvasMouseUp);
                canvas.off('after:render', onAfterRender);

                state.dragGuide = null;
                state.selectedGuideId = null;
                clearElement(guideOverlay);
                clearElement(snapOverlay);
                emitGuideState();
            },
        };
    }
    function loadExternalScript(src) {
        return new Promise((resolve, reject) => {
            const existing = document.querySelector(
                `script[data-external-src="${src}"]`,
            );
            if (existing) {
                if (existing.dataset.loaded === 'true') {
                    resolve();
                    return;
                }
                existing.addEventListener('load', () => resolve(), {
                    once: true,
                });
                existing.addEventListener(
                    'error',
                    () => reject(new Error('Failed to load ' + src)),
                    {
                        once: true,
                    },
                );
                return;
            }

            const script = document.createElement('script');
            script.src = src;
            script.async = true;
            script.defer = true;
            script.dataset.externalSrc = src;
            script.onload = () => {
                script.dataset.loaded = 'true';
                resolve();
            };
            script.onerror = () => reject(new Error('Failed to load ' + src));
            document.head.appendChild(script);
        });
    }

    async function ensureFabricLoaded() {
        if (canUseFabric()) return window.fabric;

        let lastError = null;
        for (const src of fabricSources) {
            try {
                await loadExternalScript(src);
                if (canUseFabric()) return window.fabric;
            } catch (error) {
                lastError = error;
            }
        }

        throw lastError || new Error('Fabric.js could not be loaded.');
    }

    function canUseJsPdf() {
        return (
            typeof window.jspdf !== 'undefined' &&
            window.jspdf &&
            typeof window.jspdf.jsPDF === 'function'
        );
    }

    async function ensureJsPdfLoaded() {
        if (canUseJsPdf()) return window.jspdf;

        let lastError = null;
        for (const src of jsPdfSources) {
            try {
                await loadExternalScript(src);
                if (canUseJsPdf()) return window.jspdf;
            } catch (error) {
                lastError = error;
            }
        }

        throw lastError || new Error('jsPDF could not be loaded.');
    }

    function ensureExportMenu() {
        if (exportMenu) return exportMenu;
        exportMenu = document.createElement('div');
        exportMenu.id = 'exportMenu';
        exportMenu.className = 'export-menu';
        exportMenu.hidden = true;
        exportMenu.innerHTML = `
            <span class="export-menu-title">Export quote output</span>
            <button type="button" class="export-option" data-format="png"><span>PNG</span><small>Board image export</small></button>
            <button type="button" class="export-option" data-format="jpeg"><span>JPEG</span><small>Watermarked image export</small></button>
            <button type="button" class="export-option" data-format="pdf"><span>PDF</span><small>Quotation sheet with totals</small></button>
            <button type="button" class="export-option" data-format="webm"><span>WebM</span><small>Animated scene export</small></button>
        `;
        document.body.appendChild(exportMenu);

        exportMenu.addEventListener('click', async (event) => {
            const option = event.target.closest('[data-format]');
            if (!option) return;
            const { format } = option.dataset;
            hideExportMenu();
            if (format === 'webm') {
                await exportCurrentDesign(format);
                return;
            }

            pendingExportFormat = format;
            openExportEmailModal(format);
        });

        return exportMenu;
    }

    function positionExportMenu() {
        const menu = ensureExportMenu();
        if (!exportButton) return;
        menu.hidden = false;
        const rect = exportButton.getBoundingClientRect();
        const menuWidth = menu.offsetWidth || 180;
        const left = Math.min(
            window.innerWidth - menuWidth - 12,
            Math.max(12, rect.left),
        );
        const top = Math.min(
            window.innerHeight - menu.offsetHeight - 12,
            rect.bottom + 8,
        );
        menu.style.left = left + 'px';
        menu.style.top = top + 'px';
    }

    function showExportMenu() {
        positionExportMenu();
    }

    function hideExportMenu() {
        const menu = ensureExportMenu();
        menu.hidden = true;
    }

    function toggleExportMenu() {
        const menu = ensureExportMenu();
        if (menu.hidden) showExportMenu();
        else hideExportMenu();
    }

    function getExportBounds(padding = 0) {
        if (!canvas) return { left: 0, top: 0, width: 1, height: 1 };
        const objects = canvas
            .getObjects()
            .filter(
                (obj) =>
                    obj &&
                    obj.visible !== false &&
                    obj.excludeFromExport !== true &&
                    obj.opacity !== 0,
            );
        if (!objects.length) {
            return {
                left: 0,
                top: 0,
                width: canvas.getWidth(),
                height: canvas.getHeight(),
            };
        }

        let minLeft = Number.POSITIVE_INFINITY;
        let minTop = Number.POSITIVE_INFINITY;
        let maxRight = Number.NEGATIVE_INFINITY;
        let maxBottom = Number.NEGATIVE_INFINITY;

        objects.forEach((obj) => {
            const rect = obj.getBoundingRect(true, true);
            if (!rect) return;
            minLeft = Math.min(minLeft, rect.left);
            minTop = Math.min(minTop, rect.top);
            maxRight = Math.max(maxRight, rect.left + rect.width);
            maxBottom = Math.max(maxBottom, rect.top + rect.height);
        });

        if (
            !Number.isFinite(minLeft) ||
            !Number.isFinite(minTop) ||
            !Number.isFinite(maxRight) ||
            !Number.isFinite(maxBottom)
        ) {
            return {
                left: 0,
                top: 0,
                width: canvas.getWidth(),
                height: canvas.getHeight(),
            };
        }

        const left = clamp(Math.floor(minLeft - padding), 0, canvas.getWidth());
        const top = clamp(Math.floor(minTop - padding), 0, canvas.getHeight());
        const right = clamp(
            Math.ceil(maxRight + padding),
            0,
            canvas.getWidth(),
        );
        const bottom = clamp(
            Math.ceil(maxBottom + padding),
            0,
            canvas.getHeight(),
        );

        return {
            left,
            top,
            width: Math.max(1, right - left),
            height: Math.max(1, bottom - top),
        };
    }

    function getTimestampedFilename(extension) {
        return `creative-design-${Date.now()}.${extension}`;
    }

    function createExportTimingTrace(label = 'export') {
        const start = performance.now();
        let previous = start;
        const rows = [];

        const emit = (step, data = {}) => {
            const now = performance.now();
            const entry = {
                step,
                stepMs: Math.round((now - previous) * 10) / 10,
                totalMs: Math.round((now - start) * 10) / 10,
                ...data,
            };
            previous = now;
            rows.push(entry);
            console.info(
                `[PDF export timing] ${label}: ${step} ${JSON.stringify(entry)}`,
            );
            return entry;
        };

        emit('user click/export flow started');

        return {
            mark: emit,
            end(step = 'export flow finished', data = {}) {
                emit(step, data);
                if (typeof console.table === 'function') {
                    console.table(rows);
                }
            },
            fail(error) {
                emit('export flow failed', {
                    message: error?.message || String(error || 'Unknown error'),
                });
                if (typeof console.table === 'function') {
                    console.table(rows);
                }
            },
        };
    }

    async function normalizePdfUploadFile(pdfSource, filename) {
        if (!pdfSource) {
            throw new Error('PDF export did not produce a file.');
        }

        if (typeof File !== 'undefined' && pdfSource instanceof File) {
            if (pdfSource.type === 'application/pdf') {
                return pdfSource;
            }

            const buffer = await pdfSource.arrayBuffer();
            return new File([buffer], pdfSource.name || filename, {
                type: 'application/pdf',
            });
        }

        if (typeof Blob !== 'undefined' && pdfSource instanceof Blob) {
            const buffer = await pdfSource.arrayBuffer();

            if (typeof File !== 'undefined') {
                return new File([buffer], filename, {
                    type: 'application/pdf',
                });
            }

            const blob = new Blob([buffer], { type: 'application/pdf' });
            blob.name = filename;
            return blob;
        }

        if (pdfSource instanceof ArrayBuffer) {
            if (typeof File !== 'undefined') {
                return new File([pdfSource], filename, {
                    type: 'application/pdf',
                });
            }

            const blob = new Blob([pdfSource], { type: 'application/pdf' });
            blob.name = filename;
            return blob;
        }

        throw new Error('PDF export produced an unsupported file payload.');
    }

    async function dataUrlToUploadFile(dataUrl, filename, fallbackType = 'image/png') {
        if (!String(dataUrl || '').startsWith('data:')) {
            throw new Error('Export preview did not produce a valid image.');
        }

        let blob = null;
        if (fallbackType === 'image/jpeg') {
            blob = await new Promise((resolve, reject) => {
                const image = new Image();
                image.onload = () => {
                    const maxWidth = 1200;
                    const scale = Math.min(1, maxWidth / Math.max(1, image.naturalWidth));
                    const targetWidth = Math.max(1, Math.round(image.naturalWidth * scale));
                    const targetHeight = Math.max(1, Math.round(image.naturalHeight * scale));
                    const tempCanvas = document.createElement('canvas');
                    tempCanvas.width = targetWidth;
                    tempCanvas.height = targetHeight;
                    const context = tempCanvas.getContext('2d');
                    if (!context) {
                        reject(new Error('Could not prepare export preview upload.'));
                        return;
                    }
                    context.fillStyle = '#FFFFFF';
                    context.fillRect(0, 0, targetWidth, targetHeight);
                    context.drawImage(image, 0, 0, targetWidth, targetHeight);
                    tempCanvas.toBlob(
                        (result) => result
                            ? resolve(result)
                            : reject(new Error('Could not encode export preview upload.')),
                        'image/jpeg',
                        0.82,
                    );
                };
                image.onerror = () => reject(new Error('Export preview could not be loaded.'));
                image.src = dataUrl;
            });
        }

        if (!blob) {
            const response = await fetch(dataUrl);
            blob = await response.blob();
        }
        const type = blob.type || fallbackType;

        if (typeof File !== 'undefined') {
            return new File([blob], filename, { type });
        }

        blob.name = filename;
        return blob;
    }

    function dataUrlToDownload(dataUrl, filename) {
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
    }

    function blobToDownload(blob, filename) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1200);
    }

    function getSupportedRecorderMimeType() {
        if (typeof window.MediaRecorder === 'undefined') return null;
        const candidates = [
            'video/webm;codecs=vp9',
            'video/webm;codecs=vp8',
            'video/webm',
        ];

        for (const mimeType of candidates) {
            if (
                typeof window.MediaRecorder.isTypeSupported === 'function' &&
                window.MediaRecorder.isTypeSupported(mimeType)
            ) {
                return mimeType;
            }
        }

        return '';
    }

    function sanitizeCanvasJsonBeforeLoad(value) {
        if (typeof value === 'string') {
            try {
                return sanitizeCanvasJsonBeforeLoad(JSON.parse(value));
            } catch {
                return value;
            }
        }

        if (Array.isArray(value)) {
            return value.map((entry) => sanitizeCanvasJsonBeforeLoad(entry));
        }

        if (!value || typeof value !== 'object') {
            return value;
        }

        const sanitized = {};
        const objectType = String(value.type || '').toLowerCase();
        const isTextObject = ['text', 'i-text', 'textbox'].includes(objectType);

        Object.entries(value).forEach(([key, entry]) => {
            if (key === 'textBaseline' && entry === 'alphabetical') {
                sanitized[key] = 'alphabetic';
                return;
            }

            if (isTextObject && key === 'styles') {
                if (!entry || Array.isArray(entry) || typeof entry !== 'object') {
                    sanitized[key] = {};
                    return;
                }
            }

            sanitized[key] = sanitizeCanvasJsonBeforeLoad(entry);
        });

        if (isTextObject && !Object.prototype.hasOwnProperty.call(sanitized, 'styles')) {
            sanitized.styles = {};
        }

        return sanitized;
    }

    function normalizeCanvasTextStylesForSerialization(targetCanvas) {
        if (!targetCanvas?.getObjects) {
            return;
        }

        const visit = (object) => {
            if (!object || typeof object !== 'object') {
                return;
            }

            const objectType = String(object.type || '').toLowerCase();
            if (['text', 'i-text', 'textbox'].includes(objectType)) {
                if (!object.styles || Array.isArray(object.styles) || typeof object.styles !== 'object') {
                    object.styles = {};
                }

                if (object.textBaseline === 'alphabetical') {
                    object.set?.('textBaseline', 'alphabetic');
                }
            }

            if (Array.isArray(object._objects)) {
                object._objects.forEach(visit);
            }
        };

        targetCanvas.getObjects().forEach(visit);
    }

    function patchFabricTextBaselineHandling() {
        const textPrototype = window.fabric?.Text?.prototype;

        if (!textPrototype || textPrototype.__creativeHonourTextBaselinePatched) {
            return;
        }

        textPrototype._setTextStyles = function _setTextStyles(
            ctx,
            charStyle,
            forMeasuring,
        ) {
            ctx.textBaseline = 'alphabetic';
            if (this.path) {
                switch (this.pathAlign) {
                    case 'center':
                        ctx.textBaseline = 'middle';
                        break;
                    case 'ascender':
                        ctx.textBaseline = 'top';
                        break;
                    case 'descender':
                        ctx.textBaseline = 'bottom';
                        break;
                    default:
                        break;
                }
            }
            ctx.font = this._getFontDeclaration(charStyle, forMeasuring);
        };

        textPrototype.__creativeHonourTextBaselinePatched = true;
    }

    function loadCanvasJson(targetCanvas, json) {
        return new Promise((resolve, reject) => {
            try {
                targetCanvas.loadFromJSON(sanitizeCanvasJsonBeforeLoad(json), () => {
                    rehydrateAdvancedFills(targetCanvas);
                    targetCanvas.renderAll();
                    resolve(targetCanvas);
                });
            } catch (error) {
                reject(error);
            }
        });
    }

    function getAnimationExportObjects(targetCanvas) {
        if (!targetCanvas) return [];
        return targetCanvas
            .getObjects()
            .filter(
                (obj) =>
                    obj &&
                    obj.visible !== false &&
                    obj.excludeFromExport !== true &&
                    obj.opacity !== 0,
            );
    }

    function getAnimationPlaybackSummary(
        objects,
        options,
        useSceneStagger = false,
    ) {
        const sorted = [...objects].sort(
            (a, b) =>
                (a.top || 0) - (b.top || 0) || (a.left || 0) - (b.left || 0),
        );
        let totalDuration = 0;

        sorted.forEach((obj, index) => {
            const cfg = { ...options, ...(obj.editorAnimation || {}) };
            const delay =
                (cfg.delay || 0) +
                (useSceneStagger
                    ? index *
                    (cfg.stagger ??
                        options.stagger ??
                        DEFAULT_ANIMATION.stagger)
                    : 0);
            const duration = cfg.duration || DEFAULT_ANIMATION.duration;
            totalDuration = Math.max(totalDuration, delay + duration);
        });

        return {
            sorted,
            duration: Math.max(300, totalDuration + 220),
        };
    }

    function runAnimationPlaybackOnCanvas(
        targetCanvas,
        objects,
        options,
        useSceneStagger = false,
    ) {
        return new Promise((resolve) => {
            if (!targetCanvas || !objects.length) {
                resolve();
                return;
            }

            const { sorted } = getAnimationPlaybackSummary(
                objects,
                options,
                useSceneStagger,
            );
            const rafIds = new Set();
            const bases = new Map();
            let remaining = sorted.length;

            const queue = (callback) => {
                const id = requestAnimationFrame((timestamp) => {
                    rafIds.delete(id);
                    callback(timestamp);
                });
                rafIds.add(id);
            };

            const finish = () => {
                rafIds.forEach((id) => cancelAnimationFrame(id));
                rafIds.clear();
                bases.forEach((base, obj) => {
                    obj.set(base);
                    obj.setCoords();
                });
                targetCanvas.renderAll();
                resolve();
            };

            sorted.forEach((obj, index) => {
                const cfg = { ...options, ...(obj.editorAnimation || {}) };
                const ease = easingFns[cfg.easing] || easingFns.easeOutCubic;
                const duration = cfg.duration || DEFAULT_ANIMATION.duration;
                const delay =
                    (cfg.delay || 0) +
                    (useSceneStagger
                        ? index *
                        (cfg.stagger ??
                            options.stagger ??
                            DEFAULT_ANIMATION.stagger)
                        : 0);
                const base = {
                    left: obj.left || 0,
                    top: obj.top || 0,
                    scaleX: obj.scaleX || 1,
                    scaleY: obj.scaleY || 1,
                    angle: obj.angle || 0,
                    opacity: typeof obj.opacity === 'number' ? obj.opacity : 1,
                };
                bases.set(obj, base);
                const startTime = performance.now() + delay;

                const step = (now) => {
                    if (now < startTime) {
                        queue(step);
                        return;
                    }

                    const rawT = clamp((now - startTime) / duration, 0, 1);
                    const easedT = ease(rawT);
                    applyAnimationFrame(
                        obj,
                        base,
                        cfg.preset || options.preset,
                        rawT,
                        easedT,
                    );
                    targetCanvas.renderAll();

                    if (rawT < 1) {
                        queue(step);
                        return;
                    }

                    obj.set(base);
                    obj.setCoords();
                    targetCanvas.renderAll();
                    remaining -= 1;
                    if (remaining === 0) finish();
                };

                queue(step);
            });
        });
    }

    function rasterizeDataUrl(dataUrl, format = 'png', quality = 0.95) {
        return new Promise((resolve, reject) => {
            const image = new Image();
            image.onload = () => {
                const tempCanvas = document.createElement('canvas');
                tempCanvas.width = image.naturalWidth;
                tempCanvas.height = image.naturalHeight;
                const context = tempCanvas.getContext('2d');
                if (!context) {
                    reject(new Error('Could not create export context.'));
                    return;
                }
                if (format === 'jpeg') {
                    context.fillStyle = '#FFFFFF';
                    context.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
                } else {
                    context.clearRect(
                        0,
                        0,
                        tempCanvas.width,
                        tempCanvas.height,
                    );
                }
                context.drawImage(image, 0, 0);
                resolve(tempCanvas.toDataURL(`image/${format}`, quality));
            };
            image.onerror = () =>
                reject(new Error('Export image conversion failed.'));
            image.src = dataUrl;
        });
    }

    async function fetchImageAsDataUrl(source, trace = null) {
        if (!source) return null;

        const normalizedSource = normalizeSameOriginAssetUrl(source);

        if (String(normalizedSource).startsWith('data:')) {
            return normalizedSource;
        }

        if (exportAssetDataUrlCache.has(normalizedSource)) {
            trace?.mark?.('asset data URL cache hit', { source: normalizedSource });
            return await exportAssetDataUrlCache.get(normalizedSource);
        }

        const promise = (async () => {
            trace?.mark?.('asset fetch started', { source: normalizedSource });
            const response = await fetch(normalizedSource, {
                credentials: 'same-origin',
                headers: {
                    'X-Requested-With': 'XMLHttpRequest',
                },
            });

            if (!response.ok) {
                throw new Error('Watermark logo could not be loaded.');
            }

            const blob = await response.blob();
            trace?.mark?.('asset fetch/blob complete', {
                source: normalizedSource,
                bytes: blob.size,
            });

            return await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => {
                    trace?.mark?.('asset converted to data URL', {
                        source: normalizedSource,
                    });
                    resolve(String(reader.result || ''));
                };
                reader.onerror = () =>
                    reject(new Error('Watermark logo could not be converted.'));
                reader.readAsDataURL(blob);
            });
        })();

        exportAssetDataUrlCache.set(normalizedSource, promise);

        try {
            return await promise;
        } catch (error) {
            exportAssetDataUrlCache.delete(normalizedSource);
            throw error;
        }
    }

    function loadImageForWatermark(source, trace = null) {
        if (!source) return Promise.resolve(null);

        if (exportImageElementCache.has(source)) {
            trace?.mark?.('image element cache hit');
            return exportImageElementCache.get(source);
        }

        const promise = new Promise((resolve, reject) => {
            if (!source) {
                resolve(null);
                return;
            }

            const image = new Image();
            trace?.mark?.('image decode started');
            image.onload = () => {
                trace?.mark?.('image decode complete', {
                    width: image.naturalWidth || image.width || 0,
                    height: image.naturalHeight || image.height || 0,
                });
                resolve(image);
            };
            image.onerror = () =>
                reject(new Error('Watermark logo could not be loaded.'));
            image.src = source;
        });

        exportImageElementCache.set(source, promise);

        promise.catch(() => {
            exportImageElementCache.delete(source);
        });

        return promise;
    }

    async function drawWatermarkGrid(context, width, height, bounds = null, trace = null, mode = 'export') {
        const settings = normalizeExportSettings();
        const shouldRender = mode === 'editor'
            ? settings.showWatermarkInEditor
            : settings.showWatermarkInExport;
        if (
            !shouldRender ||
            (!settings.watermarkTextEnabled && !settings.watermarkLogoEnabled)
        )
            return;

        const rows = settings.watermarkRows;
        const columns = settings.watermarkColumns;
        const targetBounds = bounds
            ? insetBounds(
                bounds,
                Math.max(18, bounds.width * 0.05),
                Math.max(18, bounds.height * 0.05),
            )
            : { left: 0, top: 0, width, height };
        const cellWidth = targetBounds.width / columns;
        const cellHeight = targetBounds.height / rows;
        const textEnabled = settings.watermarkTextEnabled;
        const logoEnabled = settings.watermarkLogoEnabled;
        let logoImage = null;

        if (logoEnabled) {
            try {
                const safeLogoSource = await fetchImageAsDataUrl(
                    settings.quoteLogoUrl,
                    trace,
                );
                logoImage = await loadImageForWatermark(safeLogoSource, trace);
            } catch (error) {
                console.warn(error);
            }
        }

        context.save();
        context.beginPath();
        context.rect(
            targetBounds.left,
            targetBounds.top,
            targetBounds.width,
            targetBounds.height,
        );
        context.clip();
        context.fillStyle = `rgba(255, 255, 255, ${settings.watermarkOpacity})`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.font = `600 ${settings.watermarkFontSize}px Inter, sans-serif`;

        for (let row = 0; row < rows; row += 1) {
            for (let column = 0; column < columns; column += 1) {
                const x =
                    targetBounds.left + cellWidth * column + cellWidth / 2;
                const y = targetBounds.top + cellHeight * row + cellHeight / 2;
                context.save();
                context.translate(x, y);
                context.rotate((Math.PI / 180) * settings.watermarkRotation);
                if (logoImage) {
                    const maxLogoWidth = Math.min(
                        Math.max(20, cellWidth - 24),
                        settings.watermarkLogoWidth,
                    );
                    const logoRatio =
                        logoImage.naturalWidth /
                        Math.max(1, logoImage.naturalHeight);
                    const logoWidth = maxLogoWidth;
                    const logoHeight = Math.min(
                        Math.max(20, cellHeight - 24),
                        settings.watermarkLogoHeight,
                        logoWidth / Math.max(logoRatio, 0.1),
                    );
                    context.globalAlpha = settings.watermarkOpacity;
                    context.drawImage(
                        logoImage,
                        -logoWidth / 2,
                        textEnabled ? -logoHeight - 10 : -logoHeight / 2,
                        logoWidth,
                        logoHeight,
                    );
                    context.globalAlpha = 1;
                }
                if (textEnabled) {
                    context.fillText(
                        settings.watermarkText,
                        0,
                        logoImage ? 28 : 0,
                        Math.max(24, cellWidth - 24),
                    );
                }
                context.restore();
            }
        }

        context.restore();
    }

    async function renderExportData(format = 'png', options = {}) {
        if (!canvas) throw new Error('Canvas is not ready.');
        const trace = options.trace || null;
        const exportBounds = getExportBounds(0);
        const boardBounds = getBoardRenderBounds();
        const isPdfExport = format === 'pdf';
        const multiplier = isPdfExport ? 1.25 : 2;
        const sourceFormat = 'png';
        const sourceQuality = 1;
        trace?.mark?.('canvas/export bounds resolved', {
            format,
            left: exportBounds.left,
            top: exportBounds.top,
            width: exportBounds.width,
            height: exportBounds.height,
            multiplier,
        });

        const activeObject = canvas.getActiveObject();
        const originalBackgroundColor = canvas.backgroundColor;
        const originalOverlayColor = canvas.overlayColor;
        let sourceDataUrl = '';

        try {
            if (activeObject) canvas.discardActiveObject();
            if (isPdfExport) {
                canvas.backgroundColor = 'rgba(0,0,0,0)';
                canvas.overlayColor = null;
            }
            canvas.renderAll();
            trace?.mark?.('canvas render requested before raster export', {
                backgroundCleared: isPdfExport,
            });

            sourceDataUrl = canvas.toDataURL({
                format: sourceFormat,
                left: exportBounds.left,
                top: exportBounds.top,
                width: exportBounds.width,
                height: exportBounds.height,
                multiplier,
                quality: sourceQuality,
            });
            trace?.mark?.('fabric canvas toDataURL complete', {
                format: sourceFormat,
                approxBytes: Math.round((sourceDataUrl.length * 3) / 4),
            });
        } finally {
            if (activeObject) {
                canvas.setActiveObject(activeObject);
            }
            if (isPdfExport) {
                canvas.backgroundColor = originalBackgroundColor;
                canvas.overlayColor = originalOverlayColor;
            }
            canvas.renderAll();
        }

        const exportWidth = Math.max(
            1,
            Math.round(exportBounds.width * multiplier),
        );
        const exportHeight = Math.max(
            1,
            Math.round(exportBounds.height * multiplier),
        );

        const image = await new Promise((resolve, reject) => {
            const renderedImage = new Image();
            renderedImage.onload = () => resolve(renderedImage);
            renderedImage.onerror = () =>
                reject(new Error('Could not prepare the export image.'));
            renderedImage.src = sourceDataUrl;
        });
        trace?.mark?.('raster image hydrated from canvas export', {
            width: image.naturalWidth || image.width || 0,
            height: image.naturalHeight || image.height || 0,
        });

        const output = document.createElement('canvas');
        output.width = exportWidth;
        output.height = exportHeight;
        const context = output.getContext('2d');

        if (!context) {
            throw new Error('Could not create export context.');
        }

        if (format === 'jpeg') {
            context.fillStyle = '#FFFFFF';
            context.fillRect(0, 0, output.width, output.height);
        } else {
            context.clearRect(0, 0, output.width, output.height);
        }

        context.drawImage(image, 0, 0, output.width, output.height);
        trace?.mark?.('export raster drawn to output canvas', {
            width: output.width,
            height: output.height,
        });

        const exportWatermarkBounds = boardBounds
            ? {
                left: Math.max(
                    0,
                    Math.round(
                        (boardBounds.left - exportBounds.left) * multiplier,
                    ),
                ),
                top: Math.max(
                    0,
                    Math.round(
                        (boardBounds.top - exportBounds.top) * multiplier,
                    ),
                ),
                width: Math.max(
                    1,
                    Math.round(boardBounds.width * multiplier),
                ),
                height: Math.max(
                    1,
                    Math.round(boardBounds.height * multiplier),
                ),
            }
            : null;

        await drawWatermarkGrid(
            context,
            output.width,
            output.height,
            exportWatermarkBounds,
            trace,
        );
        trace?.mark?.('watermark/background overlay rendered');

        if (format === 'png') {
            return {
                dataUrl: output.toDataURL('image/png'),
                width: exportWidth,
                height: exportHeight,
            };
        }

        if (format === 'jpeg') {
            return {
                dataUrl: output.toDataURL('image/jpeg', 0.95),
                width: exportWidth,
                height: exportHeight,
            };
        }

        if (format === 'pdf') {
            const dataUrl = output.toDataURL('image/png');
            trace?.mark?.('pdf preview canvas toDataURL complete', {
                format: 'image/png',
                approxBytes: Math.round((dataUrl.length * 3) / 4),
            });

            return {
                dataUrl,
                imageFormat: 'PNG',
                width: exportWidth,
                height: exportHeight,
            };
        }

        throw new Error('Unsupported export format: ' + format);
    }

    function getQuoteSummaryRows() {
        const totals = resolveQuoteTotals();
        const selectedTemplate = getSelectedTemplatePricing();
        const selectedSize = totals.size;

        return [
            ['Template', selectedTemplate?.name || 'Custom board'],
            [
                'Board type',
                humanizeKey(honourBoardPricingState.boardTypeKey) ||
                'Not selected',
            ],
            [
                'Board style',
                humanizeKey(honourBoardPricingState.boardStyleKey) ||
                'Not selected',
            ],
            [
                'Finish',
                getBoardFinishDisplayLabel(honourBoardPricingState.finishKey) ||
                'Not selected',
            ],
            [
                'Size',
                selectedSize?.label ||
                honourBoardPricingState.sizeKey ||
                'Not selected',
            ],
            ['Delivery', totals.deliveryOption?.name || 'No delivery'],
            [
                'Base price',
                totals.isPOA ? 'POA' : formatCurrencyValue(totals.baseTotal),
            ],
            [
                'Extras',
                totals.extrasBreakdown.length
                    ? totals.extrasBreakdown
                        .map(
                            (extra) =>
                                `${extra.label}${extra.quantity > 1 ? ` x${extra.quantity}` : ''}`,
                        )
                        .join(', ')
                    : 'None',
            ],
            ['Extras total', formatCurrencyValue(totals.extrasTotal)],
            ['Delivery total', formatCurrencyValue(totals.deliveryTotal)],
            [
                'Total order price',
                totals.isPOA ? 'POA' : formatCurrencyValue(totals.total),
            ],
        ];
    }

    async function uploadPublicQuotePdf(pdfBlob, previewImageData, trace = null) {
        if (!editorConfig.quoteExportUrl) {
            throw new Error('Public quote export endpoint is not configured.');
        }

        trace?.mark?.('frontend upload preparation started');
        const payload = buildQuotePayload();
        const formData = new FormData();
        const filename = getTimestampedFilename('pdf');
        const pdfFile = await normalizePdfUploadFile(pdfBlob, filename);
        const previewFile = await dataUrlToUploadFile(
            previewImageData,
            filename.replace(/\.pdf$/i, '-preview.png'),
            'image/png',
        );
        const uploadMeta = {
            name: pdfFile.name || filename,
            type: pdfFile.type || 'application/octet-stream',
            size: Number(pdfFile.size || 0),
            previewSize: Number(previewFile.size || 0),
        };

        console.info('Uploading public quote PDF', uploadMeta);
        trace?.mark?.('frontend upload files prepared', uploadMeta);

        formData.append('template_id', String(payload.template_id || ''));
        formData.append('board_type_key', payload.board_type_key || '');
        formData.append('board_style_key', payload.board_style_key || '');
        formData.append('finish_key', payload.finish_key || '');
        formData.append('size_key', payload.size_key || '');
        formData.append(
            'delivery_option_id',
            String(payload.delivery_option_id || ''),
        );
        formData.append('customer_name', payload.customer_name || '');
        formData.append('customer_email', payload.email || '');
        formData.append('organization_name', payload.organization_name || '');
        formData.append('delivery_address', payload.delivery_address || '');
        formData.append('extras', JSON.stringify(payload.extras || {}));
        formData.append('quote_payload', JSON.stringify(payload));
        formData.append('preview_image_file', previewFile, previewFile.name || 'quote-preview.jpg');
        formData.append('pdf_file', pdfFile, pdfFile.name || filename);

        trace?.mark?.('frontend request starts', {
            url: editorConfig.quoteExportUrl,
            pdfBytes: uploadMeta.size,
            previewBytes: uploadMeta.previewSize,
        });
        const response = await fetch(editorConfig.quoteExportUrl, {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                ...(editorConfig.csrfToken
                    ? { 'X-CSRF-TOKEN': editorConfig.csrfToken }
                    : {}),
            },
            body: formData,
        });
        trace?.mark?.('response received by browser', {
            status: response.status,
            ok: response.ok,
        });

        if (!response.ok) {
            let message = `PDF export failed with status ${response.status}.`;
            try {
                const errorPayload = await response.json();
                message =
                    errorPayload.message ||
                    Object.values(errorPayload.errors || {})
                        .flat()
                        .join(' ') ||
                    message;
            } catch (error) {
                // Fall back to the generic message.
            }

            throw new Error(
                `${message} (name: ${uploadMeta.name}, type: ${uploadMeta.type}, size: ${uploadMeta.size} bytes)`,
            );
        }

        const responsePayload = await response.json();
        trace?.mark?.('response JSON parsed');

        return {
            ...responsePayload,
            uploadMeta,
        };
    }

    async function exportQuotePdf(trace = null) {
        trace?.mark?.('ensure jsPDF start');
        await ensureJsPdfLoaded();
        trace?.mark?.('ensure jsPDF complete');
        const { jsPDF } = window.jspdf;
        const rendered = await renderExportData('pdf', { trace });
        trace?.mark?.('template/slide data loading start');
        const quotePayload = buildQuotePayload();
        const exportSettings = normalizeExportSettings();
        trace?.mark?.('template/slide data loading complete');
        trace?.mark?.('jsPDF creation start');
        const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'pt',
            format: 'a4',
            compress: true,
        });
        trace?.mark?.('jsPDF creation complete');

        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        const margin = 42;
        const headerSidePadding = 24;
        const headerTextWidth = Math.max(
            120,
            pageWidth - ((margin + headerSidePadding) * 2),
        );
        const summaryCardHeight = 54;
        const summaryBottomSpacing = 28;
        const footerSpacing = 20;
        let cursorY = 60;
        const rawLogoSource = exportSettings.quoteLogoUrl
            ? await fetchImageAsDataUrl(exportSettings.quoteLogoUrl, trace)
            : null;
        const logoSource = rawLogoSource
            ? await rasterizeDataUrl(rawLogoSource, 'png')
            : null;
        const logoImage = logoSource
            ? await loadImageForWatermark(logoSource, trace)
            : null;
        trace?.mark?.('image/background/pattern/font loading complete', {
            logoLoaded: Boolean(logoImage),
        });

        // Match the existing app theme direction from resources/css/app.css:
        // --brand-gradient / --brand-page use #baf8b7, #50c299, and #bef9c8.
        pdf.setFillColor('#EFFFF3');
        pdf.rect(0, 0, pageWidth, pageHeight, 'F');
        pdf.setFillColor('#D8F7DB');
        pdf.rect(0, 0, pageWidth, 150, 'F');
        pdf.setFillColor('#BEF9C8');
        pdf.circle(72, 82, 86, 'F');
        pdf.setFillColor('#50C299');
        pdf.circle(pageWidth - 68, 92, 118, 'F');
        pdf.setFillColor('#BAF8B7');
        pdf.circle(pageWidth / 2, pageHeight - 54, 150, 'F');

        if (logoSource && logoImage) {
            try {
                const maxLogoWidth = 190;
                const maxLogoHeight = 74;
                const logoScale = Math.min(
                    maxLogoWidth / Math.max(1, logoImage.width || 1),
                    maxLogoHeight / Math.max(1, logoImage.height || 1),
                );
                const logoWidth = Math.max(
                    1,
                    Math.round((logoImage.width || 1) * logoScale),
                );
                const logoHeight = Math.max(
                    1,
                    Math.round((logoImage.height || 1) * logoScale),
                );

                trace?.mark?.('jsPDF addImage logo start');
                pdf.addImage(
                    logoSource,
                    'PNG',
                    (pageWidth - logoWidth) / 2,
                    cursorY,
                    logoWidth,
                    logoHeight,
                    undefined,
                    'FAST',
                );
                trace?.mark?.('jsPDF addImage logo complete');
                cursorY += logoHeight + 26;
            } catch (error) {
                cursorY += 12;
            }
        }

        pdf.setFont('helvetica', 'bold');
        pdf.setTextColor('#24313A');
        pdf.setFontSize(22);
        const titleLines = pdf.splitTextToSize(
            String(exportSettings.pdfTitle || 'Quotation'),
            headerTextWidth,
        );
        pdf.text(
            titleLines,
            pageWidth / 2,
            cursorY,
            { align: 'center' },
        );
        cursorY += Math.max(30, titleLines.length * 27);

        if (exportSettings.pdfSubtitle) {
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(11);
            pdf.setTextColor('#5A6B73');
            const subtitleLines = pdf.splitTextToSize(
                String(exportSettings.pdfSubtitle),
                headerTextWidth,
            );
            pdf.text(
                subtitleLines,
                pageWidth / 2,
                cursorY,
                { align: 'center' },
            );
            cursorY += Math.max(24, subtitleLines.length * 16);
        }

        pdf.setDrawColor(156, 214, 184);
        pdf.line(margin, cursorY, pageWidth - margin, cursorY);
        cursorY += 30;

        const previewFrameX = 54;
        const previewFrameY = cursorY;
        const previewFrameWidth = pageWidth - 108;
        const previewFrameHeight = 306;
        const previewInnerPadding = 18;

        pdf.setFillColor('#F7FFF7');
        pdf.roundedRect(
            previewFrameX,
            previewFrameY,
            previewFrameWidth,
            previewFrameHeight,
            24,
            24,
            'F',
        );
        pdf.setDrawColor(158, 221, 186);
        pdf.roundedRect(
            previewFrameX,
            previewFrameY,
            previewFrameWidth,
            previewFrameHeight,
            24,
            24,
        );

        const availableWidth = previewFrameWidth - previewInnerPadding * 2;
        const availableHeight = previewFrameHeight - previewInnerPadding * 2;
        const imageScale = Math.min(
            availableWidth / Math.max(1, rendered.width || 1),
            availableHeight / Math.max(1, rendered.height || 1),
        );
        const imageWidth = Math.max(
            1,
            Math.round((rendered.width || 1) * imageScale),
        );
        const imageHeight = Math.max(
            1,
            Math.round((rendered.height || 1) * imageScale),
        );
        const imageX = previewFrameX + (previewFrameWidth - imageWidth) / 2;
        const imageY = previewFrameY + (previewFrameHeight - imageHeight) / 2;

        trace?.mark?.('jsPDF addImage board preview start', {
            imageFormat: rendered.imageFormat || 'PNG',
            sourceWidth: rendered.width,
            sourceHeight: rendered.height,
        });
        pdf.addImage(
            rendered.dataUrl,
            rendered.imageFormat || 'PNG',
            imageX,
            imageY,
            imageWidth,
            imageHeight,
            undefined,
            'FAST',
        );
        trace?.mark?.('jsPDF addImage board preview complete');
        cursorY += previewFrameHeight + 30;

        const totals = resolveQuoteTotals();
        const summaryCards = [
            {
                label: 'BASE PRICE',
                value: totals.isPOA
                    ? 'POA'
                    : formatCurrencyValue(totals.baseTotal),
            },
            {
                label: 'EXTRAS TOTAL',
                value: formatCurrencyValue(totals.extrasTotal),
            },
            {
                label: 'DELIVERY',
                value: formatCurrencyValue(totals.deliveryTotal),
            },
            {
                label: 'TOTAL',
                value: totals.isPOA ? 'POA' : formatCurrencyValue(totals.total),
                highlight: true,
            },
        ];

        const summaryGap = 12;
        const summaryWidth =
            (pageWidth - margin * 2 - summaryGap * (summaryCards.length - 1)) /
            summaryCards.length;
        const maxSummaryY = pageHeight - summaryBottomSpacing - summaryCardHeight;
        const summaryY = Math.min(cursorY, maxSummaryY);
        summaryCards.forEach((card, index) => {
            const x = margin + index * (summaryWidth + summaryGap);
            if (card.highlight) {
                pdf.setFillColor('#E6F0FB');
                pdf.setDrawColor(176, 199, 230);
            } else {
                pdf.setFillColor('#FFFFFF');
                pdf.setDrawColor(222, 232, 225);
            }
            pdf.roundedRect(x, summaryY, summaryWidth, 54, 14, 14, 'FD');
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(9);
            pdf.setTextColor(card.highlight ? '#446280' : '#6A7880');
            pdf.text(card.label, x + 14, summaryY + 18);
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(14);
            pdf.setTextColor('#24313A');
            pdf.text(card.value, x + 14, summaryY + 38);
        });

        if (exportSettings.quoteFooter) {
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(9);
            pdf.setTextColor('#50606A');
            const wrappedFooter = pdf.splitTextToSize(
                String(exportSettings.quoteFooter),
                pageWidth - 96,
            );
            const footerY = Math.min(
                summaryY + summaryCardHeight + footerSpacing,
                pageHeight - 30,
            );
            pdf.text(
                wrappedFooter,
                48,
                footerY,
            );
        }

        const fileName = getTimestampedFilename('pdf');
        trace?.mark?.('jsPDF output blob start');
        const pdfBlob = pdf.output('blob');
        trace?.mark?.('jsPDF output blob complete', {
            bytes: pdfBlob.size,
        });
        const pdfFile = await normalizePdfUploadFile(pdfBlob, fileName);
        trace?.mark?.('PDF file normalization complete', {
            bytes: pdfFile.size || pdfBlob.size,
        });

        return {
            blob: pdfBlob,
            file: pdfFile,
            fileName,
            previewImageData: rendered.dataUrl,
            quotePayload,
        };
    }

    async function exportAnimationAsWebM() {
        if (!canvas) return;
        if (
            typeof HTMLCanvasElement === 'undefined' ||
            typeof HTMLCanvasElement.prototype.captureStream !== 'function'
        ) {
            throw new Error(
                'This browser does not support canvas video capture.',
            );
        }

        const recorderMimeType = getSupportedRecorderMimeType();
        if (recorderMimeType === null) {
            throw new Error('MediaRecorder is not available in this browser.');
        }

        const fabricLib = await ensureFabricLoaded();
        const exportBounds = getExportBounds(0);
        const sourceJson = canvas.toJSON(SERIALIZE_PROPS);
        const multiplier = 1;
        const renderWidth = Math.max(
            1,
            Math.round(exportBounds.width * multiplier),
        );
        const renderHeight = Math.max(
            1,
            Math.round(exportBounds.height * multiplier),
        );
        const recordingElement = document.createElement('canvas');
        recordingElement.width = renderWidth;
        recordingElement.height = renderHeight;
        const recordingCanvas = new fabricLib.StaticCanvas(recordingElement, {
            width: renderWidth,
            height: renderHeight,
            enableRetinaScaling: false,
            renderOnAddRemove: false,
            backgroundColor: canvas.backgroundColor || null,
        });

        await loadCanvasJson(recordingCanvas, sourceJson);
        recordingCanvas.setDimensions({
            width: renderWidth,
            height: renderHeight,
        });
        recordingCanvas.setViewportTransform([
            multiplier,
            0,
            0,
            multiplier,
            -exportBounds.left * multiplier,
            -exportBounds.top * multiplier,
        ]);
        recordingCanvas.renderAll();

        const objects = getAnimationExportObjects(recordingCanvas);
        if (!objects.length) {
            recordingCanvas.dispose();
            throw new Error(
                'Add at least one visible layer before exporting animation.',
            );
        }

        const sceneSettings = {
            ...DEFAULT_ANIMATION,
            ...getAnimationSettingsFromUI(),
        };
        const stream = recordingElement.captureStream(30);
        const chunks = [];
        const recorderOptions = recorderMimeType
            ? { mimeType: recorderMimeType, videoBitsPerSecond: 8_000_000 }
            : { videoBitsPerSecond: 8_000_000 };

        const blob = await new Promise((resolve, reject) => {
            let recorder;
            try {
                recorder = new MediaRecorder(stream, recorderOptions);
            } catch (error) {
                reject(
                    new Error(
                        'WebM recording is not supported with the current browser settings.',
                    ),
                );
                return;
            }

            recorder.ondataavailable = (event) => {
                if (event.data && event.data.size > 0) chunks.push(event.data);
            };
            recorder.onerror = (event) => {
                reject(event.error || new Error('Animation recording failed.'));
            };
            recorder.onstop = () => {
                const blobType =
                    recorder.mimeType || recorderMimeType || 'video/webm';
                resolve(new Blob(chunks, { type: blobType }));
            };

            recorder.start(160);
            runAnimationPlaybackOnCanvas(
                recordingCanvas,
                objects,
                sceneSettings,
                true,
            )
                .then(() => {
                    window.setTimeout(() => {
                        if (recorder.state !== 'inactive') recorder.stop();
                    }, 220);
                })
                .catch(reject);
        });

        stream.getTracks().forEach((track) => track.stop());
        recordingCanvas.dispose();
        blobToDownload(blob, getTimestampedFilename('webm'));
    }

    async function exportCurrentDesign(format = 'png') {
        if (!canvas) return;
        const normalizedFormat =
            format === 'jpg' ? 'jpeg' : String(format || 'png').toLowerCase();
        if (activeExportPromise) {
            showStatus('An export is already running. Please wait for it to finish.', 'info', true);
            return activeExportPromise;
        }

        const exportLabel = normalizedFormat.toUpperCase();
        const trace =
            normalizedFormat === 'pdf'
                ? createExportTimingTrace('quote PDF')
                : null;
        activeExportPromise = Promise.resolve(true);
        showStatus(`Preparing ${exportLabel} export…`, 'info', true);

        try {
            if (normalizedFormat === 'webm') {
                await exportAnimationAsWebM();
            } else if (normalizedFormat === 'pdf') {
                const result = await exportQuotePdf(trace);
                if (isPublicMode) {
                    await uploadPublicQuotePdf(
                        result.file || result.blob,
                        result.previewImageData,
                        trace,
                    );
                }
                trace?.mark?.('save/download response generation start');
                blobToDownload(result.blob, result.fileName);
                trace?.end?.('save/download response generation complete', {
                    fileName: result.fileName,
                });
            } else {
                const rendered = await renderExportData(normalizedFormat);
                dataUrlToDownload(
                    rendered.dataUrl,
                    getTimestampedFilename(
                        normalizedFormat === 'jpeg' ? 'jpg' : normalizedFormat,
                    ),
                );
            }

            showStatus(`${exportLabel} exported successfully.`, 'success');
            if (!isPublicMode) {
                activateToolbar('btnExport');
            }
            activeExportPromise = null;
        } catch (error) {
            trace?.fail?.(error);
            console.error('Export failed:', error);
            showStatus(`Export failed: ${error.message}`, 'error', true);
            activeExportPromise = null;
        }
    }

    function isFreshTemplateCreateRoute() {
        return Boolean(
            isTemplateMode &&
            typeof window !== 'undefined' &&
            /\/editor\/templates\/create\/?$/.test(window.location?.pathname || ''),
        );
    }

    function getEditorRouteContext() {
        const path = typeof window !== 'undefined' ? window.location?.pathname || '' : '';

        return {
            mode: String(editorConfig.mode || ''),
            path,
            templateId: isTemplateMode
                ? String(initialTemplateRouteId || currentPublishedTemplate?.id || '')
                : '',
            slideId: currentPublishedSlide?.id ? String(currentPublishedSlide.id) : '',
        };
    }

    function routeContextsMatch(currentContext, persistedContext) {
        if (!currentContext || !persistedContext) return false;

        return (
            String(currentContext.mode || '') === String(persistedContext.mode || '') &&
            String(currentContext.path || '') === String(persistedContext.path || '') &&
            String(currentContext.templateId || '') === String(persistedContext.templateId || '') &&
            String(currentContext.slideId || '') === String(persistedContext.slideId || '')
        );
    }

    function saveState() {
        if (!canvas || isRestoring || window.__creativeHonourEditorRestoringAiState) return;
        const json = JSON.stringify(canvas.toJSON(SERIALIZE_PROPS));
        if (historyIndex < history.length - 1)
            history = history.slice(0, historyIndex + 1);
        if (history[history.length - 1] === json) return;
        history.push(json);
        if (history.length > HISTORY_LIMIT) history.shift();
        historyIndex = history.length - 1;
        try {
            window.localStorage.setItem(
                'creativeHonourEditorHistory:v1',
                JSON.stringify({
                    history,
                    historyIndex,
                    routeContext: getEditorRouteContext(),
                }),
            );
        } catch (error) {
            try {
                history = [json];
                historyIndex = 0;
                window.localStorage.setItem(
                    'creativeHonourEditorHistory:v1',
                    JSON.stringify({
                        history,
                        historyIndex,
                        routeContext: getEditorRouteContext(),
                    }),
                );
            } catch (compactError) {
                console.warn('Unable to persist editor history:', compactError);
            }
        }
    }

    const AI_SESSION_STORAGE_KEY = 'quoteEditorAiSessionSnapshot:v1';
    const AI_PRICING_SNAPSHOT_STORAGE_KEY = 'quoteEditorAiPricingSnapshot:v1';
    const AI_ACTION_LOG_STORAGE_KEY = 'quoteEditorAiActionLog:v1';

    function prepareAiSessionSnapshotForStorage(snapshot) {
        if (!snapshot || typeof snapshot !== 'object') return null;

        return {
            snapshot_kind: 'action_log_only',
            activeTemplateId: snapshot.activeTemplateId || null,
            aiMutationToken: Number(snapshot.aiMutationToken || 0) || 0,
            pricingState: cloneAiSessionData(snapshot.pricingState || null),
            currentPublishedSlide: cloneAiSessionData(snapshot.currentPublishedSlide || null),
            currentPublishedTemplate: cloneAiSessionData(snapshot.currentPublishedTemplate || null),
            canvasJson: null,
        };
    }

    function persistAiSessionSnapshot(snapshot) {
        if (!snapshot || window.__creativeHonourEditorRestoringAiState) return;

        try {
            const storageSnapshot = prepareAiSessionSnapshotForStorage(snapshot);
            if (!storageSnapshot) return;

            window.localStorage.setItem(
                AI_SESSION_STORAGE_KEY,
                JSON.stringify(storageSnapshot),
            );
        } catch (error) {
            console.warn('Unable to persist AI session snapshot:', error);
        }
    }

    async function restorePersistedAiSessionSnapshot() {
        try {
            const raw = window.localStorage.getItem(AI_SESSION_STORAGE_KEY);
            if (!raw) return false;

            const snapshot = JSON.parse(raw);
            if (!snapshot || typeof snapshot !== 'object') return false;

            if (!window.__creativeHonourEditorAiBridge?.restoreSessionSnapshot) {
                return false;
            }

            return await window.__creativeHonourEditorAiBridge.restoreSessionSnapshot(snapshot);
        } catch (error) {
            console.warn('Unable to restore AI session snapshot:', error);
            return false;
        }
    }

    function persistAiPricingSnapshot() {
        if (window.__creativeHonourEditorRestoringAiState) return;
        try {
            window.localStorage.setItem(
                AI_PRICING_SNAPSHOT_STORAGE_KEY,
                JSON.stringify({
                    pricingState: cloneAiSessionData(honourBoardPricingState),
                    activeTemplateId,
                    aiMutationToken,
                    timestamp: Date.now(),
                }),
            );
        } catch (error) {
            console.warn('Unable to persist AI pricing snapshot:', error);
        }
    }

    function restorePersistedAiPricingSnapshot() {
        try {
            const raw = window.localStorage.getItem(AI_PRICING_SNAPSHOT_STORAGE_KEY);
            if (!raw) return false;

            const snapshot = JSON.parse(raw);
            if (!snapshot || typeof snapshot !== 'object' || !snapshot.pricingState) {
                return false;
            }

            const pricingState = snapshot.pricingState;
            honourBoardPricingState.templateId = String(pricingState.templateId || '');
            honourBoardPricingState.boardTypeKey = String(pricingState.boardTypeKey || '');
            honourBoardPricingState.boardStyleKey = String(pricingState.boardStyleKey || '');
            honourBoardPricingState.selectedFinishKey = String(pricingState.selectedFinishKey || pricingState.finishKey || '');
            honourBoardPricingState.finishKey = String(pricingState.finishKey || '');
            honourBoardPricingState.sizeKey = String(pricingState.sizeKey || '');
            honourBoardPricingState.extras = pricingState.extras || {};
            honourBoardPricingState.deliveryOptionId = String(pricingState.deliveryOptionId || '');
            honourBoardPricingState.customerName = String(pricingState.customerName || '');
            honourBoardPricingState.organizationName = String(pricingState.organizationName || '');
            honourBoardPricingState.email = String(pricingState.email || '');
            honourBoardPricingState.deliveryAddress = String(pricingState.deliveryAddress || '');

            setupHonourBoardPricingPanel({ preserveCurrentSizeKey: true });
            syncPricingSummaryUI();
            applySelectedBoardSize({ fitViewport: true });
            applyBoardFinishAppearance();
            syncEditorDrivenOptionalExtras();
            saveState();
            return true;
        } catch (error) {
            console.warn('Unable to restore AI pricing snapshot:', error);
            return false;
        }
    }

    function persistAiActionLog(actions, aiContext = null) {
        if (!Array.isArray(actions) || !actions.length || window.__creativeHonourEditorRestoringAiState) return;

        try {
            let existing = null;
            try {
                existing = JSON.parse(window.localStorage.getItem(AI_ACTION_LOG_STORAGE_KEY) || 'null');
            } catch {
                existing = null;
            }

            const batches = Array.isArray(existing?.batches)
                ? existing.batches.filter((batch) => batch && Array.isArray(batch.actions) && batch.actions.length)
                : Array.isArray(existing?.actions)
                    ? [{
                        actions: existing.actions,
                        operationMode: String(existing.operationMode || '').trim(),
                        prompt: String(existing.prompt || ''),
                        timestamp: Number(existing.timestamp || Date.now()),
                    }]
                    : [];

            batches.push({
                actions,
                operationMode: String(aiContext?.operationMode || '').trim(),
                prompt: String(aiContext?.prompt || ''),
                aiMutationToken: Number(aiMutationToken || 0) || 0,
                timestamp: Date.now(),
            });

            window.localStorage.setItem(
                AI_ACTION_LOG_STORAGE_KEY,
                JSON.stringify({
                    batches: batches.slice(-20),
                    timestamp: Date.now(),
                }),
            );
        } catch (error) {
            console.warn('Unable to persist AI action log:', error);
        }
    }

    async function restorePersistedAiActionLog() {
        try {
            const raw = window.localStorage.getItem(AI_ACTION_LOG_STORAGE_KEY);
            if (!raw) return false;

            const payload = JSON.parse(raw);
            const batches = Array.isArray(payload?.batches)
                ? payload.batches
                : Array.isArray(payload?.actions)
                    ? [payload]
                    : [];

            if (!batches.length) {
                return false;
            }

            const bridge = window.__creativeHonourEditorAiBridge;
            if (!bridge?.applyActions) return false;

            const restoredSnapshot = bridge.getSessionSnapshot?.();
            const restoredToken = Number(restoredSnapshot?.aiMutationToken || 0) || 0;
            const pendingBatches = batches.filter((batch) => {
                const batchToken = Number(batch?.aiMutationToken || 0) || 0;
                return batchToken > restoredToken || batchToken === 0;
            });

            if (!pendingBatches.length) {
                return true;
            }

            const previousRestoreFlag = Boolean(window.__creativeHonourEditorRestoringAiState);
            window.__creativeHonourEditorRestoringAiState = true;

            try {
                for (let i = 0; i < 50; i += 1) {
                    const snapshot = bridge.getSnapshot?.();
                    if ((snapshot?.object_index_summary?.total_objects ?? 0) > 0) {
                        break;
                    }
                    // Wait for the initial canvas load to finish before replaying AI batches.
                    // eslint-disable-next-line no-await-in-loop
                    await new Promise((resolve) => window.setTimeout(resolve, 100));
                }

                let totalApplied = 0;
                for (const batch of pendingBatches) {
                    const previousContext = window.__creativeHonourEditorAiContext || null;
                    window.__creativeHonourEditorAiContext = {
                        operationMode: String(batch.operationMode || '').trim(),
                        prompt: String(batch.prompt || ''),
                    };

                    try {
                        const result = await bridge.applyActions(batch.actions);
                        totalApplied += Number(result?.appliedCount || 0);
                    } finally {
                        window.__creativeHonourEditorAiContext = previousContext;
                    }
                }

                return totalApplied > 0;
            } finally {
                window.__creativeHonourEditorRestoringAiState = previousRestoreFlag;
            }
        } catch (error) {
            console.warn('Unable to restore AI action log:', error);
            return false;
        }
    }

    function restorePersistedState() {
        try {
            if (!canvas) {
                return false;
            }

            if (isFreshTemplateCreateRoute()) {
                return false;
            }

            const raw = window.localStorage.getItem('creativeHonourEditorHistory:v1');
            if (!raw) return false;

            const payload = JSON.parse(raw);
            if (!payload || !Array.isArray(payload.history) || !payload.history.length) {
                return false;
            }

            const persistedRouteContext = payload.routeContext || null;
            if (!persistedRouteContext) {
                return false;
            }

            const currentRouteContext = getEditorRouteContext();
            if (!routeContextsMatch(currentRouteContext, persistedRouteContext)) {
                return false;
            }

            history = payload.history
                .filter((entry) => typeof entry === 'string' && entry.trim() !== '');
            historyIndex = Math.min(
                Math.max(0, Number(payload.historyIndex || 0)),
                history.length - 1,
            );

            if (!history.length) return false;

            restoreState(historyIndex);
            return true;
        } catch (error) {
            console.warn('Unable to restore editor history:', error);
            return false;
        }
    }

    function restoreState(index) {
        if (!canvas || index < 0 || index >= history.length) return;
        isRestoring = true;
        historyIndex = index;
        canvas.loadFromJSON(sanitizeCanvasJsonBeforeLoad(history[index]), () => {
            ensureTemplateTextLineBaselines(canvas);
            rehydrateAdvancedFills(canvas);
            canvas.renderAll();
            isRestoring = false;
            updateSelectionUI();
            syncCanvasBackgroundField();
            syncEditorDrivenOptionalExtras();
        });
    }

    function undo() {
        restoreState(historyIndex - 1);
    }

    function redo() {
        restoreState(historyIndex + 1);
    }

    function getCanvasBaseSize() {
        if (Number.isFinite(designWidth) && Number.isFinite(designHeight)) {
            return { width: designWidth, height: designHeight };
        }
        if (canvas) {
            return { width: canvas.getWidth(), height: canvas.getHeight() };
        }
        const domCanvas = document.getElementById('canvas');
        return {
            width: Number(
                domCanvas?.getAttribute('width') ||
                holder?.dataset.baseWidth ||
                1920,
            ),
            height: Number(
                domCanvas?.getAttribute('height') ||
                holder?.dataset.baseHeight ||
                1080,
            ),
        };
    }

    function setDesignCanvasSize(width, height) {
        const nextWidth = Math.max(1, Math.round(Number(width || 0)));
        const nextHeight = Math.max(1, Math.round(Number(height || 0)));

        if (!Number.isFinite(nextWidth) || !Number.isFinite(nextHeight)) {
            return;
        }

        designWidth = nextWidth;
        designHeight = nextHeight;
        designOrientation = nextWidth >= nextHeight ? 'landscape' : 'portrait';

        if (holder) {
            holder.dataset.designWidth = String(nextWidth);
            holder.dataset.designHeight = String(nextHeight);
            holder.dataset.designOrientation = designOrientation;
        }
    }

    function getZoomViewportTransform() {
        const zoom = Math.max(0.01, Number(currentZoom || 1));
        return [zoom, 0, 0, zoom, 0, 0];
    }


    function syncCanvasSizeInputs() {
        const size = getCanvasBaseSize();
        const widthInput = document.getElementById('canvasWidthInput');
        const heightInput = document.getElementById('canvasHeightInput');
        if (widthInput) widthInput.value = String(Math.round(size.width));
        if (heightInput) heightInput.value = String(Math.round(size.height));
    }

    function setCanvasBaseSize(width, height, preserveCenter = true) {
        const nextWidth = Math.max(320, Math.round(Number(width || 0)));
        const nextHeight = Math.max(240, Math.round(Number(height || 0)));
        if (!canvas || !Number.isFinite(nextWidth) || !Number.isFinite(nextHeight)) return;

        setDesignCanvasSize(nextWidth, nextHeight);
        canvas.setWidth(nextWidth);
        canvas.setHeight(nextHeight);

        if (holder) {
            holder.dataset.baseWidth = String(nextWidth);
            holder.dataset.baseHeight = String(nextHeight);
        }

        applyCanvasZoom({ preserveCenter });
        canvas.requestRenderAll();
        if (guideManager) guideManager.refresh();
        syncCanvasSizeInputs();
        showStatus(`Canvas resized to ${nextWidth} × ${nextHeight}.`, 'info');
    }

    function fitCanvasToContent(padding = 40) {
        if (!canvas) return;

        let maxRight = 0;
        let maxBottom = 0;

        canvas.getObjects().forEach((object) => {
            if (!object || typeof object.getBoundingRect !== 'function') return;
            const rect = object.getBoundingRect(true, true);
            maxRight = Math.max(maxRight, rect.left + rect.width);
            maxBottom = Math.max(maxBottom, rect.top + rect.height);
        });

        const currentSize = getCanvasBaseSize();
        const nextWidth = Math.max(currentSize.width, Math.ceil(maxRight + padding));
        const nextHeight = Math.max(currentSize.height, Math.ceil(maxBottom + padding));

        setCanvasBaseSize(nextWidth, nextHeight, false);
    }

    function ensureCanvasSizePanel() {
        let panel = document.getElementById('canvasSizePanel');
        if (panel) return panel;

        const parent =
            document.querySelector('.right-panel') ||
            document.querySelector('.sidebar') ||
            document.querySelector('.sidebar-body') ||
            document.body;

        if (!parent) return null;

        panel = document.createElement('div');
        panel.id = 'canvasSizePanel';
        panel.className = 'editor-themed-panel editor-canvas-size-panel';
        panel.style.cssText = [
            'margin-top:12px',
            'width:100%',
            'box-sizing:border-box'
        ].join(';');

        panel.innerHTML = `
            <div class="editor-panel-title" style="font-size:13px;font-weight:700;margin-bottom:4px;">Canvas size</div>
            <div class="editor-panel-description" style="font-size:12px;margin-bottom:10px;">Increase the working area when your board needs more space.</div>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:8px;">
                <label class="editor-field" style="display:block;">
                    <span class="editor-label" style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">Width</span>
                    <input type="number" min="320" step="10" id="canvasWidthInput" class="editor-input" style="width:100%;padding:8px 10px;border-radius:10px;box-sizing:border-box;" />
                </label>
                <label class="editor-field" style="display:block;">
                    <span class="editor-label" style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">Height</span>
                    <input type="number" min="240" step="10" id="canvasHeightInput" class="editor-input" style="width:100%;padding:8px 10px;border-radius:10px;box-sizing:border-box;" />
                </label>
            </div>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
                <button type="button" id="applyCanvasSizeBtn" class="editor-button" style="padding:9px 10px;border-radius:10px;cursor:pointer;">Apply</button>
                <button type="button" id="fitCanvasToContentBtn" class="editor-button" style="padding:9px 10px;border-radius:10px;cursor:pointer;">Fit to content</button>
            </div>
        `;

        parent.appendChild(panel);

        document.getElementById('applyCanvasSizeBtn')?.addEventListener('click', () => {
            const width = Number(document.getElementById('canvasWidthInput')?.value || 0);
            const height = Number(document.getElementById('canvasHeightInput')?.value || 0);
            setCanvasBaseSize(width, height);
        });

        document.getElementById('fitCanvasToContentBtn')?.addEventListener('click', () => {
            fitCanvasToContent();
        });

        syncCanvasSizeInputs();
        return panel;
    }


    function getWorkspaceContentSize() {
        if (stageShell) {
            return {
                width: stageShell.scrollWidth || stageShell.offsetWidth || 0,
                height: stageShell.scrollHeight || stageShell.offsetHeight || 0,
            };
        }
        return {
            width: holder?.scrollWidth || holder?.offsetWidth || 0,
            height: holder?.scrollHeight || holder?.offsetHeight || 0,
        };
    }

    function syncCanvasDisplaySize() {
        if (!holder) return;
        const { width: baseWidth, height: baseHeight } = getCanvasBaseSize();
        const zoom = Math.max(0.01, Number(currentZoom || 1));
        const displayWidth = Math.max(1, Math.round(baseWidth * zoom));
        const displayHeight = Math.max(1, Math.round(baseHeight * zoom));

        holder.style.transform = 'none';
        holder.style.width = displayWidth + 'px';
        holder.style.height = displayHeight + 'px';
        holder.dataset.baseWidth = String(baseWidth);
        holder.dataset.baseHeight = String(baseHeight);
        holder.dataset.displayWidth = String(displayWidth);
        holder.dataset.displayHeight = String(displayHeight);
        if (stageShell) {
            stageShell.style.setProperty(
                '--stage-display-width',
                `${displayWidth}px`,
            );
            stageShell.style.setProperty(
                '--stage-display-height',
                `${displayHeight}px`,
            );
        }

        if (canvas) {
            if (canvas.wrapperEl) {
                canvas.wrapperEl.style.width = displayWidth + 'px';
                canvas.wrapperEl.style.height = displayHeight + 'px';
            }
            if (canvas.lowerCanvasEl) {
                canvas.lowerCanvasEl.style.width = displayWidth + 'px';
                canvas.lowerCanvasEl.style.height = displayHeight + 'px';
            }
            if (canvas.upperCanvasEl) {
                canvas.upperCanvasEl.style.width = displayWidth + 'px';
                canvas.upperCanvasEl.style.height = displayHeight + 'px';
            }
            canvas.calcOffset();
        }
    }

    function applyCanvasZoom(options = {}) {
        const zoom = Math.max(0.01, Number(currentZoom || 1));

        if (canvas && typeof canvas.setViewportTransform === 'function') {
            canvas.setViewportTransform(getZoomViewportTransform());
        } else if (canvas && typeof canvas.setZoom === 'function') {
            canvas.setZoom(zoom);
        }

        syncCanvasDisplaySize();
        zoomLabel.textContent = Math.round(currentZoom * 100) + '%';

        if (canvas) canvas.requestRenderAll();
        if (guideManager) guideManager.refresh();
        syncCanvasSizeInputs();
        syncEditorWatermarkOverlay();
        scheduleFloatingToolbarUpdate(getActiveObject());
        updateUxDebugState('zoom');
    }

    function activateTab(name) {
        document
            .querySelectorAll('.tab')
            .forEach((tab) =>
                tab.classList.toggle('active', tab.dataset.tab === name),
            );
        document
            .querySelectorAll('.panel-body')
            .forEach((panel) =>
                panel.classList.toggle('active', panel.id === 'panel-' + name),
            );
    }

    function getCurrentActiveTab() {
        return (
            document.querySelector('.tab.active')?.dataset?.tab ||
            'design'
        );
    }

    function isUserEditingSidebarField() {
        const activeElement = document.activeElement;
        if (!activeElement) return false;
        const rightPanel = activeElement.closest?.('.right-panel');
        if (!rightPanel) return false;
        return isTextEntryElement(activeElement);
    }

    function isMultiSelection(selection = getActiveObject()) {
        const selectedObjects = getSelectedCanvasObjects();
        if (selectedObjects.length > 1) return true;
        return Boolean(
            selection &&
                selection.type === 'activeSelection' &&
                typeof selection.getObjects === 'function' &&
                selection.getObjects().filter(Boolean).length > 1,
        );
    }

    function isTextSelection(selection = getActiveObject()) {
        if (!selection || isMultiSelection(selection)) return false;
        return isEditableTextObject(selection);
    }

    function isImageSelection(selection = getActiveObject()) {
        if (!selection || isMultiSelection(selection)) return false;
        return String(selection.type || '') === 'image';
    }

    function isShapeSelection(selection = getActiveObject()) {
        if (!selection || isMultiSelection(selection)) return false;
        return Boolean(
            isModularShapeObject(selection) ||
                isFillableObject(selection) ||
                ['line'].includes(String(selection.type || '')),
        );
    }

    function getRecommendedPanelForSelection(selection = getActiveObject()) {
        const selectedObjects = getSelectedCanvasObjects();
        if (!selectedObjects.length) return 'design';
        if (selectedObjects.length > 1 || isMultiSelection(selection)) {
            return 'design';
        }
        if (isTextSelection(selection)) return 'text';
        if (isImageSelection(selection)) return 'image';
        if (isShapeSelection(selection)) return 'shape';
        return 'design';
    }

    function setSelectionEmptyStateVisible(visible) {
        const emptyState = document.getElementById('selectionEmptyState');
        if (!emptyState) return;
        emptyState.hidden = !visible;
    }

    function setPanelContextHint(panelName, text) {
        const hintMap = {
            design: 'panelDesignHint',
            text: 'panelTextHint',
            image: 'panelImageHint',
            shape: 'panelShapeHint',
            guides: 'panelGuidesHint',
        };
        const hint = document.getElementById(hintMap[panelName]);
        if (!hint) return;
        hint.textContent = text || '';
        hint.hidden = !text;
    }

    function focusSidebarControl(controlId) {
        const control = document.getElementById(controlId);
        if (!control) return false;
        if (typeof control.focus === 'function') {
            control.focus({ preventScroll: true });
        }
        if (typeof control.scrollIntoView === 'function') {
            control.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        return true;
    }

    function activateContextualPanel(reason = '') {
        const selection = getActiveObject();
        const selectedObjects = getSelectedCanvasObjects();
        const isEmpty = !selectedObjects.length;
        const panelName = getRecommendedPanelForSelection(selection);
        const isEditingSelection = Boolean(selection && selection.isEditing);
        const normalizedReason = reason || (isEmpty ? 'no-selection' : 'selection-change');

        lastContextSwitchReason = normalizedReason;
        setSelectionEmptyStateVisible(isEmpty);
        setPanelContextHint(
            'design',
            isEmpty
                ? 'Canvas / Background controls appear here when nothing is selected.'
                : selectedObjects.length > 1
                    ? 'Multiple items selected. Use alignment, position, duplicate, or delete.'
                    : 'Canvas / Background controls stay here for workspace-wide adjustments.',
        );
        setPanelContextHint(
            'text',
            isTextSelection(selection)
                ? 'Editing text. Use these controls to change font, size, color, and alignment.'
                : 'Select a text object to edit font, color, spacing, and alignment.',
        );
        setPanelContextHint(
            'image',
            isImageSelection(selection)
                ? 'Editing image. Replace, crop, resize, or adjust image filters here.'
                : 'Select an image to replace it, crop it, or tune filters.',
        );
        setPanelContextHint(
            'shape',
            isShapeSelection(selection)
                ? 'Editing shape. Change fill, border, radius, and position here.'
                : 'Select a shape or line to adjust fill, stroke, radius, and size.',
        );
        setPanelContextHint(
            'guides',
            'Drag from the rulers to create guides. Use guides to align text, images, and shapes.',
        );
        updateContextualSelectionToolbars(selection);

        if (
            isEditingSelection ||
            isUserEditingSidebarField() ||
            (reason && reason.includes('manual-tab'))
        ) {
            renderEditingAssistant();
            updateUxDebugState();
            return panelName;
        }

        if (panelName && getCurrentActiveTab() !== panelName) {
            activateTab(panelName);
        }

        renderEditingAssistant();
        updateUxDebugState();
        return panelName;
    }

    function getSelectionModeKey(selection = getActiveObject()) {
        const selectedObjects = getSelectedCanvasObjects();
        if (!selectedObjects.length) return 'canvas';
        if (selectedObjects.length > 1 || isMultiSelection(selection)) {
            return 'multi';
        }
        if (isTextSelection(selection)) return 'text';
        if (isImageSelection(selection)) return 'image';
        if (isShapeSelection(selection)) return 'shape';
        if (selection?.type === 'guide') return 'guide';
        return 'canvas';
    }

    function getSelectionModeLabel(selection = getActiveObject()) {
        const key = getSelectionModeKey(selection);
        return {
            canvas: 'Canvas',
            text: 'Text selected',
            image: 'Image selected',
            shape: 'Shape selected',
            multi: 'Multiple items selected',
            guide: 'Guide selected',
        }[key];
    }

    function getSelectedObjectName(selection = getActiveObject()) {
        const object = selection || getActiveObject();
        if (!object) return '';
        if (isMultiSelection(object)) return 'Multiple items';
        return String(
            object.name ||
                object.editorRole ||
                object.semanticType ||
                object.type ||
                '',
        )
            .replace(/[-_]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .replace(/\b\w/g, (char) => char.toUpperCase());
    }

    function getSidebarCollapsedState() {
        return {
            left: leftSidebarCollapsed,
            right: rightSidebarCollapsed,
        };
    }

    function loadSidebarLayoutState() {
        try {
            const raw = window.localStorage.getItem(sidebarLayoutStorageKey);
            if (!raw) {
                if (isResponsiveDrawerLayout()) {
                    leftSidebarCollapsed = true;
                    rightSidebarCollapsed = true;
                }
                return;
            }
            const parsed = JSON.parse(raw);
            leftSidebarCollapsed = Boolean(parsed?.left);
            rightSidebarCollapsed = Boolean(parsed?.right);
        } catch {
            leftSidebarCollapsed = isResponsiveDrawerLayout();
            rightSidebarCollapsed = isResponsiveDrawerLayout();
        }
    }

    function isResponsiveDrawerLayout() {
        return window.matchMedia?.('(max-width: 1100px)').matches || false;
    }

    function persistSidebarLayoutState() {
        try {
            window.localStorage.setItem(
                sidebarLayoutStorageKey,
                JSON.stringify(getSidebarCollapsedState()),
            );
        } catch {
            // ignore
        }
    }

    function syncSidebarToggleButtons() {
        const leftButton = document.getElementById('toggleLeftSidebar');
        const rightButton = document.getElementById('toggleRightSidebar');
        const leftRestoreButton = document.getElementById('restoreLeftSidebar');
        const rightRestoreButton = document.getElementById('restoreRightSidebar');
        const leftPanel = document.querySelector('.left-panel');
        const rightPanel = document.querySelector('.right-panel');
        const appRoot = document.querySelector('.app');

        if (leftPanel) {
            leftPanel.classList.toggle('is-collapsed', leftSidebarCollapsed);
        }
        if (rightPanel) {
            rightPanel.classList.toggle('is-collapsed', rightSidebarCollapsed);
        }
        if (appRoot) {
            appRoot.classList.toggle('left-sidebar-collapsed', leftSidebarCollapsed);
            appRoot.classList.toggle('right-sidebar-collapsed', rightSidebarCollapsed);
        }

        if (leftButton) {
            leftButton.title = leftSidebarCollapsed
                ? 'Expand left sidebar'
                : 'Collapse left sidebar';
            leftButton.setAttribute(
                'aria-label',
                leftSidebarCollapsed
                    ? 'Expand left sidebar'
                    : 'Collapse left sidebar',
            );
        }
        if (rightButton) {
            rightButton.title = rightSidebarCollapsed
                ? 'Expand right sidebar'
                : 'Collapse right sidebar';
            rightButton.setAttribute(
                'aria-label',
                rightSidebarCollapsed
                    ? 'Expand right sidebar'
                    : 'Collapse right sidebar',
            );
        }
        if (leftRestoreButton) {
            leftRestoreButton.hidden = !leftSidebarCollapsed;
            leftRestoreButton.setAttribute(
                'aria-expanded',
                String(!leftSidebarCollapsed),
            );
        }
        if (rightRestoreButton) {
            rightRestoreButton.hidden = !rightSidebarCollapsed;
            rightRestoreButton.setAttribute(
                'aria-expanded',
                String(!rightSidebarCollapsed),
            );
        }
        toolbarState.contextualToolbarVisible = false;
    }

    function applySidebarLayoutState({ persist = true } = {}) {
        syncSidebarToggleButtons();
        if (persist) {
            persistSidebarLayoutState();
        }
        window.requestAnimationFrame(() => {
            canvas?.calcOffset?.();
            guideManager?.refresh?.();
            scheduleFloatingToolbarUpdate(getActiveObject());
        });
        updateUxDebugState();
    }

    function setSidebarCollapsed(side, collapsed) {
        if (side === 'left') {
            leftSidebarCollapsed = Boolean(collapsed);
        } else if (side === 'right') {
            rightSidebarCollapsed = Boolean(collapsed);
        }
        applySidebarLayoutState();
    }

    function toggleSidebar(side) {
        if (side === 'left') {
            setSidebarCollapsed('left', !leftSidebarCollapsed);
            setLastToolbarAction(
                leftSidebarCollapsed ? 'expand-left-sidebar' : 'collapse-left-sidebar',
            );
        } else if (side === 'right') {
            setSidebarCollapsed('right', !rightSidebarCollapsed);
            setLastToolbarAction(
                rightSidebarCollapsed
                    ? 'expand-right-sidebar'
                    : 'collapse-right-sidebar',
            );
        }
    }

    function setLastToolbarAction(action) {
        toolbarState.lastToolbarAction = action || '';
        updateUxDebugState();
    }

    function getToolbarFieldValue(field) {
        return document.getElementById(field)?.value;
    }

    function getToolbarFieldOptions(field) {
        switch (field) {
            case 'fontFamily':
                return ['Inter', 'Arial', 'Helvetica', 'Georgia', 'Verdana', 'Times New Roman'];
            case 'fontWeight':
                return ['400', '500', '600', '700'];
            default:
                return [];
        }
    }

    function getSelectionToolbarMode(selection = getActiveObject()) {
        const mode = getSelectionModeKey(selection);
        return {
            canvas: 'canvas',
            text: 'text',
            image: 'image',
            shape: 'shape',
            multi: 'multi',
            guide: 'guide',
        }[mode] || 'canvas';
    }

    function getToolbarIconClass(action) {
        return {
            'add-text': 'fa-solid fa-font',
            'upload-image': 'fa-regular fa-image',
            'replace-image': 'fa-solid fa-arrow-up-from-bracket',
            'add-shape': 'fa-regular fa-square',
            background: 'fa-solid fa-fill-drip',
            guides: 'fa-solid fa-ruler-combined',
            templates: 'fa-regular fa-clone',
            'edit-text': 'fa-solid fa-pen',
            'text-color': 'fa-solid fa-palette',
            'fill-color': 'fa-solid fa-fill-drip',
            'stroke-color': 'fa-regular fa-circle',
            duplicate: 'fa-regular fa-copy',
            delete: 'fa-regular fa-trash-can',
            more: 'fa-solid fa-ellipsis',
            crop: 'fa-solid fa-crop-simple',
            'align-menu': 'fa-solid fa-align-center',
            'align-left': 'fa-solid fa-align-left',
            'align-center': 'fa-solid fa-align-center',
            'align-right': 'fa-solid fa-align-right',
            'align-top': 'fa-solid fa-grip-lines',
            'center-horizontal': 'fa-solid fa-arrows-left-right',
            'center-vertical': 'fa-solid fa-arrows-up-down',
            'bring-front': 'fa-solid fa-up-long',
            'send-back': 'fa-solid fa-down-long',
            position: 'fa-solid fa-up-down-left-right',
            animation: 'fa-solid fa-wand-magic-sparkles',
            assistant: 'fa-solid fa-sparkles',
            filters: 'fa-solid fa-sliders',
            opacity: 'fa-solid fa-circle-half-stroke',
            radius: 'fa-solid fa-border-top-left',
            'stroke-width': 'fa-solid fa-minus',
            'font-controls': 'fa-solid fa-text-height',
        }[action] || 'fa-solid fa-circle';
    }

    function getToolbarActionLabel(action) {
        return {
            'add-text': 'Add Text',
            'upload-image': 'Upload Image',
            'replace-image': 'Replace Image',
            'add-shape': 'Add Shape',
            background: 'Background',
            guides: 'Guides',
            templates: 'Templates',
            'edit-text': 'Edit Text',
            'text-color': 'Text Color',
            'fill-color': 'Fill Color',
            'stroke-color': 'Border Color',
            duplicate: 'Duplicate',
            delete: 'Delete',
            more: 'More',
            crop: 'Crop',
            'align-menu': 'Align',
            position: 'Size and Position',
            animation: 'Animate',
            assistant: 'Ask AI Assistant',
            filters: 'Filters and Adjustments',
            opacity: 'Opacity',
            radius: 'Radius',
            'stroke-width': 'Stroke Width',
            'font-controls': 'Font Controls',
        }[action] || toTitleCase(action);
    }

    function getToolbarMenuActions(selection = getActiveObject(), menuMode = 'floating') {
        const mode = getSelectionToolbarMode(selection);
        const actions = [];
        const push = (label, action, visible = true) => {
            if (visible) actions.push({ label, action, icon: getToolbarIconClass(action) });
        };

        if (mode === 'canvas' || menuMode === 'contextual') {
            push('Templates', 'templates');
            push('Guides', 'guides');
            return actions;
        }

        if (mode === 'text') {
            push('Size & Position', 'position');
            push('Font Controls', 'font-controls');
            push('Align', 'align-menu');
        }

        if (mode === 'image') {
            push('Filters / Adjust', 'filters');
            push('Opacity', 'opacity');
            push('Position', 'position');
        }

        if (mode === 'shape') {
            push('Radius', 'radius');
            push('Stroke Width', 'stroke-width');
            push('Position', 'position');
        }

        if (mode === 'multi') {
            push('Align Left', 'align-left');
            push('Align Center', 'align-center');
            push('Align Right', 'align-right');
            push('Bring Front', 'bring-front');
            push('Send Back', 'send-back');
            push('Size & Position', 'position');
        }

        push('Animate', 'animation', mode !== 'guide');
        push(
            'Ask AI Assistant',
            'assistant',
            Boolean(document.getElementById('editingAssistantCard')),
        );

        return actions;
    }

    function getContextualToolbarConfig(selection = getActiveObject()) {
        const mode = getSelectionToolbarMode(selection);

        if (mode !== 'canvas') {
            return {
                mode,
                badge: '',
                controls: [],
                more: [],
            };
        }

        return {
            mode: 'canvas',
            badge: 'Canvas',
            controls: [
                { kind: 'button', label: 'Add Text', shortLabel: 'Text', action: 'add-text' },
                { kind: 'button', label: 'Upload Image', shortLabel: 'Image', action: 'upload-image' },
                { kind: 'button', label: 'Add Shape', shortLabel: 'Shape', action: 'add-shape' },
                { kind: 'button', label: 'Background', shortLabel: 'Background', action: 'background' },
                { kind: 'button', label: 'Guides', shortLabel: 'Guides', action: 'guides' },
                { kind: 'button', label: 'Templates', shortLabel: 'Templates', action: 'templates' },
            ],
            more: getToolbarMenuActions(selection, 'contextual'),
        };
    }

    function renderToolbarControl(control) {
        if (!control) return '';

        if (control.kind === 'select') {
            return `
                <label class="contextual-toolbar-field">
                    <span>${control.label}</span>
                    <select data-toolbar-field="${control.field}" aria-label="${control.label}">
                        ${control.options
                            .map(
                                (option) =>
                                    `<option value="${option}" ${String(option) === String(control.value) ? 'selected' : ''}>${option}</option>`,
                            )
                            .join('')}
                    </select>
                </label>
            `;
        }

        if (control.kind === 'input') {
            return `
                <label class="contextual-toolbar-field">
                    <span>${control.label}</span>
                    <input data-toolbar-field="${control.field}" type="${control.type || 'text'}" value="${control.value ?? ''}" aria-label="${control.label}">
                </label>
            `;
        }

        return `
            <button
                type="button"
                class="contextual-toolbar-button"
                data-toolbar-action="${control.action}"
                title="${control.label}"
                aria-label="${control.label}"
            ><i class="${getToolbarIconClass(control.action)}" aria-hidden="true"></i><span>${control.shortLabel || control.label}</span></button>
        `;
    }

    function renderToolbarMenuAction(action) {
        return `
            <button
                type="button"
                class="contextual-toolbar-menu-item"
                data-toolbar-action="${action.action}"
                title="${action.label}"
                aria-label="${action.label}"
            ><i class="${action.icon || getToolbarIconClass(action.action)}" aria-hidden="true"></i><span>${action.label}</span></button>
        `;
    }

    function renderContextualToolbar(selection = getActiveObject()) {
        if (!ENABLE_CONTEXTUAL_TOOLBAR) {
            toolbarState.contextualToolbarVisible = false;
            return;
        }
    }

    function hideContextualToolbarMenu() {
        const menu = document.getElementById('contextualToolbarMenu');
        const floatingMenu = document.getElementById('floatingObjectToolbarMenu');
        if (menu) {
            menu.hidden = true;
        }
        if (floatingMenu) {
            floatingMenu.hidden = true;
        }
        activeToolbarMenu = null;
    }

    function toggleContextualToolbarMenu() {
        if (!ENABLE_CONTEXTUAL_TOOLBAR) return;
        const menu = document.getElementById('contextualToolbarMenu');
        if (!menu) return;
        const willShow = menu.hidden;
        menu.hidden = !willShow;
        activeToolbarMenu = willShow ? 'contextual' : null;
    }

    function toggleFloatingToolbarMenu() {
        const menu = document.getElementById('floatingObjectToolbarMenu');
        const toolbar = document.getElementById('floatingObjectToolbar');
        if (!menu || !toolbar) return;

        const willShow = menu.hidden;
        menu.hidden = !willShow;
        activeToolbarMenu = willShow ? 'floating' : null;

        if (!willShow) return;

        const toolbarRect = toolbar.getBoundingClientRect();
        const menuRect = menu.getBoundingClientRect();
        const viewportWidth = window.innerWidth || document.documentElement.clientWidth || 0;
        const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
        const left = Math.max(
            12,
            Math.min(toolbarRect.right - menuRect.width, viewportWidth - menuRect.width - 12),
        );
        const top = Math.max(
            12,
            Math.min(toolbarRect.bottom + 8, viewportHeight - menuRect.height - 12),
        );

        menu.style.left = `${Math.round(left)}px`;
        menu.style.top = `${Math.round(top)}px`;
    }

    function ensureFloatingToolbarPortal() {
        if (floatingToolbarPortalReady) return;
        if (!document.body) return;

        const toolbar = document.getElementById('floatingObjectToolbar');
        const menu = document.getElementById('floatingObjectToolbarMenu');
        if (!toolbar || !menu) return;

        if (toolbar.parentElement !== document.body) {
            document.body.appendChild(toolbar);
        }
        if (menu.parentElement !== document.body) {
            document.body.appendChild(menu);
        }

        toolbar.classList.add('is-body-portal');
        menu.classList.add('is-body-portal');
        floatingToolbarPortalReady = true;
    }

    function getCanvasViewportScale(canvasElement) {
        if (!canvas || !canvasElement) {
            return { scaleX: 1, scaleY: 1 };
        }

        const canvasRect = canvasElement.getBoundingClientRect();
        const width = Number(canvasElement.width || canvas.getWidth?.() || 1) || 1;
        const height = Number(canvasElement.height || canvas.getHeight?.() || 1) || 1;

        return {
            scaleX: canvasRect.width / width || 1,
            scaleY: canvasRect.height / height || 1,
        };
    }

    function transformCanvasPoint(point, viewportTransform) {
        const transform = Array.isArray(viewportTransform)
            ? viewportTransform
            : [1, 0, 0, 1, 0, 0];
        const x = Number(point?.x || 0);
        const y = Number(point?.y || 0);

        return {
            x: x * transform[0] + y * transform[2] + transform[4],
            y: x * transform[1] + y * transform[3] + transform[5],
        };
    }

    function getSelectionCanvasBounds(selection = getActiveObject()) {
        if (!canvas || !selection) return null;

        const selectedObjects = getSelectedCanvasObjects();
        const sourceObjects = selectedObjects.length > 1 ? selectedObjects : [selection];
        const bounds = sourceObjects.reduce(
            (acc, object) => {
                if (!object) return acc;

                const coordsList =
                    typeof object.getCoords === 'function'
                        ? object.getCoords()
                        : null;
                const fromCoords = Array.isArray(coordsList) && coordsList.length
                    ? {
                          left: Math.min(...coordsList.map((point) => Number(point?.x || 0))),
                          top: Math.min(...coordsList.map((point) => Number(point?.y || 0))),
                          right: Math.max(...coordsList.map((point) => Number(point?.x || 0))),
                          bottom: Math.max(...coordsList.map((point) => Number(point?.y || 0))),
                      }
                    : null;
                const raw =
                    typeof object.getBoundingRect === 'function'
                        ? object.getBoundingRect(true, true)
                        : null;
                const coords = fromCoords || raw
                    ? {
                          left: Number((fromCoords || raw).left || 0),
                          top: Number((fromCoords || raw).top || 0),
                          right: Number(
                              (fromCoords || raw).right ??
                                  Number((fromCoords || raw).left || 0) +
                                      Number((fromCoords || raw).width || 0),
                          ),
                          bottom: Number(
                              (fromCoords || raw).bottom ??
                                  Number((fromCoords || raw).top || 0) +
                                      Number((fromCoords || raw).height || 0),
                          ),
                      }
                    : null;
                if (!coords) return acc;

                acc.left = Math.min(acc.left, coords.left);
                acc.top = Math.min(acc.top, coords.top);
                acc.right = Math.max(acc.right, coords.right);
                acc.bottom = Math.max(acc.bottom, coords.bottom);
                return acc;
            },
            {
                left: Number.POSITIVE_INFINITY,
                top: Number.POSITIVE_INFINITY,
                right: Number.NEGATIVE_INFINITY,
                bottom: Number.NEGATIVE_INFINITY,
            },
        );

        if (
            !Number.isFinite(bounds.left) ||
            !Number.isFinite(bounds.top) ||
            !Number.isFinite(bounds.right) ||
            !Number.isFinite(bounds.bottom)
        ) {
            return null;
        }

        return bounds;
    }

    function getSelectionScreenBounds(selection = getActiveObject()) {
        if (!canvas) return null;

        const canvasElement = canvas.upperCanvasEl || canvas.lowerCanvasEl;
        const canvasBounds = getSelectionCanvasBounds(selection);
        if (!canvasElement || !canvasBounds) return null;

        const canvasRect = canvasElement.getBoundingClientRect();
        const viewportTransform = canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
        const { scaleX, scaleY } = getCanvasViewportScale(canvasElement);
        const corners = [
            { x: canvasBounds.left, y: canvasBounds.top },
            { x: canvasBounds.right, y: canvasBounds.top },
            { x: canvasBounds.right, y: canvasBounds.bottom },
            { x: canvasBounds.left, y: canvasBounds.bottom },
        ]
            .map((point) => transformCanvasPoint(point, viewportTransform))
            .map((point) => ({
                x: canvasRect.left + point.x * scaleX,
                y: canvasRect.top + point.y * scaleY,
            }));

        return corners.reduce(
            (acc, point) => ({
                left: Math.min(acc.left, point.x),
                top: Math.min(acc.top, point.y),
                right: Math.max(acc.right, point.x),
                bottom: Math.max(acc.bottom, point.y),
            }),
            {
                left: Number.POSITIVE_INFINITY,
                top: Number.POSITIVE_INFINITY,
                right: Number.NEGATIVE_INFINITY,
                bottom: Number.NEGATIVE_INFINITY,
            },
        );
    }

    function syncFloatingToolbarDebugOverlay(
        objectScreenBox,
        toolbarScreenBox,
        gapPx,
    ) {
        const enabled = Boolean(window.__floatingToolbarDebug);
        const objectOverlayId = 'floatingToolbarDebugObjectBox';
        const toolbarOverlayId = 'floatingToolbarDebugToolbarBox';

        if (!enabled) {
            document.getElementById(objectOverlayId)?.remove();
            document.getElementById(toolbarOverlayId)?.remove();
            window.__floatingToolbarDebugState = {
                enabled: false,
                objectScreenBox: null,
                toolbarScreenBox: null,
                gapPx: null,
                portalToBody: false,
            };
            return;
        }

        const ensureOverlay = (id, color) => {
            let element = document.getElementById(id);
            if (!element) {
                element = document.createElement('div');
                element.id = id;
                element.style.position = 'fixed';
                element.style.pointerEvents = 'none';
                element.style.zIndex = '999999';
                element.style.border = `2px solid ${color}`;
                element.style.borderRadius = '10px';
                element.style.boxSizing = 'border-box';
                element.style.background = 'transparent';
                document.body.appendChild(element);
            }
            return element;
        };

        const objectOverlay = ensureOverlay(objectOverlayId, '#ff4d4f');
        const toolbarOverlay = ensureOverlay(toolbarOverlayId, '#2f86ff');
        const applyBox = (element, box) => {
            if (!box) {
                element.style.display = 'none';
                return;
            }

            element.style.display = 'block';
            element.style.left = `${Math.round(box.left)}px`;
            element.style.top = `${Math.round(box.top)}px`;
            element.style.width = `${Math.max(0, Math.round(box.right - box.left))}px`;
            element.style.height = `${Math.max(0, Math.round(box.bottom - box.top))}px`;
        };

        applyBox(objectOverlay, objectScreenBox);
        applyBox(toolbarOverlay, toolbarScreenBox);
        window.__floatingToolbarDebugState = {
            enabled: true,
            objectScreenBox,
            toolbarScreenBox,
            gapPx,
            portalToBody: Boolean(
                document.getElementById('floatingObjectToolbar')?.parentElement === document.body,
            ),
        };
    }

    function scheduleFloatingToolbarUpdate(selection = getActiveObject()) {
        if (floatingToolbarUpdateRafId) {
            window.cancelAnimationFrame(floatingToolbarUpdateRafId);
        }

        floatingToolbarUpdateRafId = window.requestAnimationFrame(() => {
            floatingToolbarUpdateRafId = null;
            updateFloatingToolbarPosition(selection);
        });
    }

    function renderFloatingToolbar(selection = getActiveObject()) {
        ensureFloatingToolbarPortal();
        const toolbar = document.getElementById('floatingObjectToolbar');
        const label = document.getElementById('floatingObjectToolbarLabel');
        const actions = document.getElementById('floatingObjectToolbarActions');
        const menu = document.getElementById('floatingObjectToolbarMenu');
        if (!toolbar || !label || !actions || !menu) return;

        const mode = getSelectionToolbarMode(selection);
        const config = {
            canvas: {
                label: 'Canvas',
                controls: [],
            },
            text: {
                label: 'Text',
                controls: [
                    { action: 'edit-text' },
                    { action: 'text-color' },
                    { action: 'duplicate' },
                    { action: 'delete' },
                    { action: 'more' },
                ],
            },
            image: {
                label: 'Image',
                controls: [
                    { action: 'replace-image' },
                    { action: 'crop' },
                    { action: 'duplicate' },
                    { action: 'delete' },
                    { action: 'more' },
                ],
            },
            shape: {
                label: 'Shape',
                controls: [
                    { action: 'fill-color' },
                    { action: 'stroke-color' },
                    { action: 'duplicate' },
                    { action: 'delete' },
                    { action: 'more' },
                ],
            },
            multi: {
                label: 'Multiple',
                controls: [
                    { action: 'align-menu' },
                    { action: 'duplicate' },
                    { action: 'delete' },
                    { action: 'more' },
                ],
            },
            guide: {
                label: 'Guide',
                controls: [
                    { action: 'guide-toggle-visible' },
                    { action: 'guide-toggle-snap' },
                    { action: 'guide-clear' },
                    { action: 'more' },
                ],
            },
        }[mode];

        if (!config || !config.controls.length || (selection && selection.isEditing)) {
            toolbar.hidden = true;
            menu.hidden = true;
            toolbarState.floatingToolbarVisible = false;
            syncFloatingToolbarDebugOverlay(null, null, null);
            updateUxDebugState();
            return;
        }

        label.textContent = config.label;
        actions.innerHTML = config.controls
            .map(
                (item) => {
                    const labelText = item.label || getToolbarActionLabel(item.action);
                    return `
                    <button
                        type="button"
                        class="floating-toolbar-button"
                        data-toolbar-action="${item.action}"
                        title="${labelText}"
                        aria-label="${labelText}"
                    ><i class="${getToolbarIconClass(item.action)}" aria-hidden="true"></i></button>
                `;
                },
            )
            .join('');
        menu.innerHTML = getToolbarMenuActions(selection, 'floating')
            .map(renderToolbarMenuAction)
            .join('');
        toolbar.hidden = false;
        toolbarState.floatingToolbarVisible = true;
        scheduleFloatingToolbarUpdate(selection);
        updateUxDebugState();
    }

    function updateFloatingToolbarPosition(selection = getActiveObject()) {
        ensureFloatingToolbarPortal();
        const toolbar = document.getElementById('floatingObjectToolbar');
        if (!toolbar || toolbar.hidden || !canvas) return;

        const selectedObjects = getSelectedCanvasObjects();
        if (!selectedObjects.length || selection?.isEditing) {
            toolbar.hidden = true;
            toolbarState.floatingToolbarVisible = false;
            syncFloatingToolbarDebugOverlay(null, null, null);
            return;
        }

        const objectScreenBox = getSelectionScreenBounds(selection || selectedObjects[0]);
        if (!objectScreenBox) {
            toolbar.hidden = true;
            toolbarState.floatingToolbarVisible = false;
            syncFloatingToolbarDebugOverlay(null, null, null);
            return;
        }

        const canvasElement = canvas.upperCanvasEl || canvas.lowerCanvasEl;
        if (!canvasElement) return;

        const toolbarRect = toolbar.getBoundingClientRect();
        const viewportWidth = window.innerWidth || document.documentElement.clientWidth || 0;
        const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
        const selectionWidth = Math.max(0, objectScreenBox.right - objectScreenBox.left);
        const toolbarWidth = toolbarRect.width || 0;
        const toolbarHeight = toolbarRect.height || 0;
        const gapPx = 12;
        const centeredLeft = objectScreenBox.left + selectionWidth / 2 - toolbarWidth / 2;
        const above = objectScreenBox.top - toolbarHeight - gapPx;
        const below = objectScreenBox.bottom + gapPx;
        const nextScreenLeft = Math.max(
            12,
            Math.min(centeredLeft, viewportWidth - toolbarWidth - 12),
        );
        const nextScreenTop = above >= 12
            ? Math.max(12, Math.min(above, viewportHeight - toolbarHeight - 12))
            : Math.max(12, Math.min(below, viewportHeight - toolbarHeight - 12));

        toolbar.style.left = `${Math.round(nextScreenLeft)}px`;
        toolbar.style.top = `${Math.round(nextScreenTop)}px`;
        toolbar.style.right = 'auto';
        toolbar.style.bottom = 'auto';
        toolbarState.floatingToolbarX = Math.round(nextScreenLeft);
        toolbarState.floatingToolbarY = Math.round(nextScreenTop);
        toolbarState.floatingToolbarVisible = !toolbar.hidden;
        syncFloatingToolbarDebugOverlay(
            objectScreenBox,
            {
                left: Math.round(nextScreenLeft),
                top: Math.round(nextScreenTop),
                right: Math.round(nextScreenLeft + toolbarWidth),
                bottom: Math.round(nextScreenTop + toolbarHeight),
            },
            gapPx,
        );
        if (activeToolbarMenu === 'floating') {
            const menu = document.getElementById('floatingObjectToolbarMenu');
            if (menu && !menu.hidden) {
                toggleFloatingToolbarMenu();
                toggleFloatingToolbarMenu();
            }
        }
        updateUxDebugState();
    }

    function updateContextualSelectionToolbars(selection = getActiveObject()) {
        renderFloatingToolbar(selection);
    }

    function runToolbarAction(action, source = 'contextual-toolbar') {
        const selection = getActiveObject();
        setLastToolbarAction(action);

        switch (action) {
            case 'add-text':
                addText();
                break;
            case 'upload-image':
                getOptionalElement('btnImage')?.click();
                break;
            case 'replace-image':
                activateTab('image');
                getOptionalElement('uploadImageBtn')?.click();
                break;
            case 'add-shape':
                activateTab('shape');
                focusSidebarControl('addRect');
                break;
            case 'background':
                activateTab('design');
                focusSidebarControl('canvasBg');
                break;
            case 'guides':
                activateTab('guides');
                focusSidebarControl('guideList');
                break;
            case 'templates':
                document
                    .getElementById('templateGrid')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                break;
            case 'edit-text':
                activateTab('text');
                focusSidebarControl('fontFamily');
                break;
            case 'text-color':
                activateTab('text');
                document.querySelector('[data-target="textColor"]')?.click();
                break;
            case 'fill-color':
                activateTab('shape');
                document.querySelector('[data-target="fillColor"]')?.click();
                break;
            case 'stroke-color':
                activateTab('shape');
                document.querySelector('[data-target="strokeColor"]')?.click();
                break;
            case 'brightness':
                activateTab('image');
                focusSidebarControl('brightness');
                break;
            case 'contrast':
                activateTab('image');
                focusSidebarControl('contrast');
                break;
            case 'saturation':
                activateTab('image');
                focusSidebarControl('saturation');
                break;
            case 'blur':
                activateTab('image');
                focusSidebarControl('blur');
                break;
            case 'flip':
                forEachSelectedCanvasObject((obj) => {
                    if (!obj) return false;
                    obj.set('flipX', !obj.flipX);
                    updateObjectCoords(obj);
                    return true;
                });
                if (canvas) {
                    canvas.requestRenderAll();
                    saveState();
                    updateSelectionUI();
                }
                break;
            case 'align-menu':
                activateTab('design');
                focusSidebarControl('alignCenter');
                break;
            case 'duplicate':
                duplicateActiveObject();
                break;
            case 'delete':
                deleteActiveObject();
                break;
            case 'position':
                activateTab('design');
                focusSidebarControl('posX');
                break;
            case 'font-controls':
                activateTab('text');
                focusSidebarControl('fontFamily');
                break;
            case 'filters':
                activateTab('image');
                focusSidebarControl('brightness');
                break;
            case 'opacity':
                activateTab('design');
                focusSidebarControl('opacity');
                break;
            case 'radius':
                activateTab('shape');
                focusSidebarControl('radius');
                break;
            case 'stroke-width':
                activateTab('shape');
                focusSidebarControl('strokeWidth');
                break;
            case 'align':
                activateTab('design');
                focusSidebarControl('alignCenter');
                break;
            case 'align-left':
                getOptionalElement('alignLeft')?.click();
                break;
            case 'align-center':
                getOptionalElement('alignCenter')?.click();
                break;
            case 'align-right':
                getOptionalElement('alignRight')?.click();
                break;
            case 'align-top':
                getOptionalElement('alignTop')?.click();
                break;
            case 'center-horizontal':
                getOptionalElement('centerHorizontal')?.click();
                break;
            case 'center-vertical':
                getOptionalElement('centerVertical')?.click();
                break;
            case 'bring-front':
                getOptionalElement('bringFront')?.click();
                break;
            case 'send-back':
                getOptionalElement('sendBack')?.click();
                break;
            case 'guide-toggle-visible':
                getOptionalElement('toggleGuidesVisibility')?.click();
                break;
            case 'guide-toggle-snap':
                getOptionalElement('toggleGuideSnap')?.click();
                break;
            case 'guide-clear':
                getOptionalElement('clearAllGuides')?.click();
                break;
            case 'crop':
                if (selection?.type === 'image') {
                    openImageCropModal(selection);
                }
                break;
            case 'animation':
                activateTab('design');
                focusSidebarControl('animPreset');
                break;
            case 'assistant':
                document.getElementById('editingAssistantCard')?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                });
                break;
            case 'more':
                if (source === 'floating-toolbar') {
                    toggleFloatingToolbarMenu();
                } else {
                    toggleContextualToolbarMenu();
                }
                break;
            default:
                break;
        }

        if (action !== 'more') {
            hideContextualToolbarMenu();
        }

        updateContextualSelectionToolbars(getActiveObject());
        if (source === 'floating-toolbar') {
            scheduleFloatingToolbarUpdate(getActiveObject());
        }
        updateUxDebugState(`toolbar:${action}`);
    }

    function handleToolbarFieldChange(field, value) {
        const selection = getActiveObject();

        switch (field) {
            case 'fontFamily':
                updateActiveObject('fontFamily', value);
                break;
            case 'fontSize':
                handleFontSizeInput(value);
                break;
            case 'strokeWidth':
                updateActiveObject('strokeWidth', Number(value || 0));
                break;
            case 'radius':
                forEachSelectedCanvasObject((obj) => {
                    if (!obj || !['rect', 'circle', 'triangle', 'polygon', 'path'].includes(String(obj.type || ''))) {
                        return false;
                    }
                    const nextRadius = Number(value || 0);
                    if (obj.type === 'circle') {
                        obj.set({ radius: Math.max(1, nextRadius) });
                    } else {
                        obj.set({
                            rx: nextRadius,
                            ry: nextRadius,
                        });
                    }
                    updateObjectCoords(obj);
                    return true;
                });
                break;
            default:
                break;
        }

        setLastToolbarAction(`field:${field}`);
        updateContextualSelectionToolbars(selection);
        updateSelectionUI();
    }

    function getAssistantConfig(selection = getActiveObject()) {
        const key = getSelectionModeKey(selection);
        const selectedObjects = getSelectedCanvasObjects();

        switch (key) {
            case 'text':
                return {
                    title: 'Text selected',
                    copy: 'Use the text panel to edit font, size, color, alignment, and spacing.',
                    actions: [
                        { label: 'Edit Text', run: () => { activateTab('text'); focusSidebarControl('fontFamily'); } },
                        { label: 'Change Color', run: () => { activateTab('text'); focusSidebarControl('textColor'); } },
                        { label: 'Size & Position', run: () => { activateTab('design'); focusSidebarControl('objW'); } },
                        { label: 'Duplicate', run: () => duplicateActiveObject() },
                        { label: 'Delete', run: () => deleteActiveObject() },
                    ],
                };
            case 'image':
                return {
                    title: 'Image selected',
                    copy: 'Use the images panel to replace, crop, resize, or tweak filters.',
                    actions: [
                        { label: 'Replace Image', run: () => { activateTab('image'); getOptionalElement('uploadImageBtn')?.click(); } },
                        { label: 'Crop', run: () => {
                            activateTab('image');
                            const image = getSelectionPrimaryObject((obj) => obj.type === 'image');
                            if (image) openImageCropModal(image);
                        } },
                        { label: 'Filters', run: () => { activateTab('image'); focusSidebarControl('brightness'); } },
                        { label: 'Size & Position', run: () => { activateTab('design'); focusSidebarControl('objW'); } },
                        { label: 'Delete', run: () => deleteActiveObject() },
                    ],
                };
            case 'shape':
                return {
                    title: 'Shape selected',
                    copy: 'Use the shapes panel to edit fill, border, size, and position.',
                    actions: [
                        { label: 'Fill Color', run: () => { activateTab('shape'); focusSidebarControl('fillColor'); } },
                        { label: 'Border', run: () => { activateTab('shape'); focusSidebarControl('strokeColor'); } },
                        { label: 'Size & Position', run: () => { activateTab('design'); focusSidebarControl('objW'); } },
                        { label: 'Duplicate', run: () => duplicateActiveObject() },
                        { label: 'Delete', run: () => deleteActiveObject() },
                    ],
                };
            case 'multi':
                return {
                    title: 'Multiple items selected',
                    copy: 'Use alignment and positioning tools to arrange the selected items together.',
                    actions: [
                        { label: 'Align Center', run: () => { getOptionalElement('alignCenter')?.click(); } },
                        { label: 'Bring Front', run: () => { getOptionalElement('bringFront')?.click(); } },
                        { label: 'Send Back', run: () => { getOptionalElement('sendBack')?.click(); } },
                        { label: 'Duplicate', run: () => duplicateActiveObject() },
                        { label: 'Delete', run: () => deleteActiveObject() },
                    ],
                };
            case 'guide':
                return {
                    title: 'Guide selected',
                    copy: 'Use guide controls to hide, lock, delete, or change guide styling.',
                    actions: [
                        { label: 'Hide / Show', run: () => { activateTab('guides'); getOptionalElement('toggleGuidesVisibility')?.click(); } },
                        { label: 'Snap On/Off', run: () => { activateTab('guides'); getOptionalElement('toggleGuideSnap')?.click(); } },
                        { label: 'Clear Guides', run: () => { activateTab('guides'); getOptionalElement('clearAllGuides')?.click(); } },
                    ],
                };
            default:
                return {
                    title: 'Start editing',
                    copy: 'Select something on the board or choose an action below.',
                    actions: [
                        { label: 'Add Text', run: () => { getOptionalElement('addTextBtn')?.click(); } },
                        { label: 'Upload Image', run: () => { getOptionalElement('btnImage')?.click(); } },
                        { label: 'Add Shape', run: () => { activateTab('shape'); focusSidebarControl('addRect'); } },
                        { label: 'Change Background', run: () => { activateTab('design'); focusSidebarControl('canvasBg'); } },
                        { label: 'Guides / Alignment', run: () => { activateTab('guides'); focusSidebarControl('guideList'); } },
                    ],
                };
        }
    }

    function renderEditingAssistant(selection = getActiveObject()) {
        const card = document.getElementById('editingAssistantCard');
        const modeEl = document.getElementById('editingAssistantMode');
        const copyEl = document.getElementById('editingAssistantCopy');
        const actionsEl = document.getElementById('editingAssistantActions');
        if (!card || !modeEl || !copyEl || !actionsEl) return;

        const config = getAssistantConfig(selection);
        modeEl.textContent = config.title;
        copyEl.textContent = config.copy;
        actionsEl.innerHTML = '';
        config.actions.slice(0, 5).forEach((action) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'editing-assistant-action';
            button.textContent = action.label;
            button.addEventListener('click', () => {
                if (typeof action.run === 'function') {
                    action.run();
                    updateUxDebugState(`assistant:${action.label}`);
                }
            });
            actionsEl.appendChild(button);
        });
    }

    function getCurrentSelectionType() {
        return getSelectionModeLabel();
    }

    function updateUxDebugState(reason = lastContextSwitchReason) {
        const lowerCanvasEl = canvas?.lowerCanvasEl || null;
        const upperCanvasEl = canvas?.upperCanvasEl || null;
        const viewportTransform = Array.isArray(canvas?.viewportTransform)
            ? canvas.viewportTransform.slice()
            : null;

        window.__creativeHonourEditorUxDebug = {
            assetVersion:
                window.EDITOR_APP_CONFIG?.scriptUrl ||
                window.EDITOR_APP_CONFIG?.stylesUrl ||
                'unknown',
            get currentActiveTab() {
                return getCurrentActiveTab();
            },
            get currentSelectionType() {
                return getCurrentSelectionType();
            },
            get activeSidebarTab() {
                return getCurrentActiveTab();
            },
            get contextualToolbarVisible() {
                return toolbarState.contextualToolbarVisible;
            },
            get floatingToolbarVisible() {
                return toolbarState.floatingToolbarVisible;
            },
            get floatingToolbarX() {
                return toolbarState.floatingToolbarX;
            },
            get floatingToolbarY() {
                return toolbarState.floatingToolbarY;
            },
            get floatingToolbarPortalToBody() {
                const toolbar = document.getElementById('floatingObjectToolbar');
                return Boolean(toolbar && toolbar.parentElement === document.body);
            },
            get currentZoom() {
                return currentZoom;
            },
            get rightSidebarCollapsed() {
                return rightSidebarCollapsed;
            },
            get leftSidebarCollapsed() {
                return leftSidebarCollapsed;
            },
            get selectedObjectType() {
                return getSelectionModeKey();
            },
            get selectedObjectName() {
                return getSelectedObjectName();
            },
            get lastToolbarAction() {
                return toolbarState.lastToolbarAction;
            },
            get isMobileLayout() {
                return window.matchMedia?.('(max-width: 700px)').matches || false;
            },
            get isTabletLayout() {
                return window.matchMedia?.('(min-width: 701px) and (max-width: 1100px)').matches || false;
            },
            lastContextSwitchReason: reason,
            get hasEditingAssistantCard() {
                return Boolean(document.getElementById('editingAssistantCard'));
            },
            get hasGuidePanel() {
                return Boolean(document.getElementById('panel-guides'));
            },
        };

        window.__creativeHonourEditorZoomDebug = {
            designWidth,
            designHeight,
            designOrientation,
            currentZoom,
            fabricZoom: Number(canvas?.getZoom?.() || currentZoom || 1),
            canvasWidth: Number(canvas?.getWidth?.() || designWidth || 0),
            canvasHeight: Number(canvas?.getHeight?.() || designHeight || 0),
            lowerCanvasWidth: Number(
                lowerCanvasEl?.width ||
                    lowerCanvasEl?.getAttribute?.('width') ||
                    0,
            ),
            lowerCanvasHeight: Number(
                lowerCanvasEl?.height ||
                    lowerCanvasEl?.getAttribute?.('height') ||
                    0,
            ),
            upperCanvasWidth: Number(
                upperCanvasEl?.width ||
                    upperCanvasEl?.getAttribute?.('width') ||
                    0,
            ),
            upperCanvasHeight: Number(
                upperCanvasEl?.height ||
                    upperCanvasEl?.getAttribute?.('height') ||
                    0,
            ),
            viewportTransform,
            activeTemplateType: String(
                currentPublishedTemplate?.category_slug ||
                    currentPublishedTemplate?.template_type ||
                    currentTemplateCategorySlug ||
                    '',
            ).trim(),
            activeEditorMode: String(editorConfig.mode || ''),
        };
    }

    function activateToolbar(btnId) {
        document
            .querySelectorAll('.tool')
            .forEach((b) => b.classList.remove('active'));
        const btn = document.getElementById(btnId);
        if (btn) {
            btn.classList.add('active');
            setTimeout(() => btn.classList.remove('active'), 350);
        }
    }

    function getActiveObject() {
        return canvas ? canvas.getActiveObject() : null;
    }


    function getSelectedCanvasObjects() {
        if (!canvas) return [];
        const activeObject = canvas.getActiveObject();
        if (!activeObject) return [];

        if (
            activeObject.type === 'activeSelection' &&
            typeof activeObject.getObjects === 'function'
        ) {
            return activeObject.getObjects().filter(Boolean);
        }

        return [activeObject];
    }

    function getSelectionPrimaryObject(predicate = null) {
        const objects = getSelectedCanvasObjects();
        if (!objects.length) return null;
        if (typeof predicate !== 'function') return objects[0] || null;
        return objects.find((object) => predicate(object)) || null;
    }

    function forEachSelectedCanvasObject(callback, options = {}) {
        if (!canvas || typeof callback !== 'function') return [];
        const selectedObjects = getSelectedCanvasObjects();
        if (!selectedObjects.length) return [];

        let changed = false;
        selectedObjects.forEach((object, index) => {
            if (!object) return;
            const result = callback(object, index, selectedObjects);
            if (result !== false) {
                changed = true;
            }
        });

        const activeObject = canvas.getActiveObject();
        if (activeObject && typeof activeObject.setCoords === 'function') {
            activeObject.setCoords();
        }

        if (changed) {
            canvas.requestRenderAll();
            if (options.save !== false) {
                saveState();
            }
            if (options.updateUI !== false) {
                updateSelectionUI();
            }
        }

        return selectedObjects;
    }


    function updateObjectCoords(obj) {
        if (!canvas || !obj) return;
        obj.setCoords();
        canvas.requestRenderAll();
    }

    function refreshTextObjectLayout(obj) {
        if (
            !obj ||
            !['i-text', 'textbox', 'text'].includes(String(obj.type || ''))
        )
            return;

        obj.dirty = true;
        if (typeof obj.initDimensions === 'function') obj.initDimensions();
        if (typeof obj.setCoords === 'function') obj.setCoords();
    }

    function isTextEntryElement(element) {
        if (!element) return false;
        const tag = element.tagName;
        return (
            ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) ||
            element.isContentEditable
        );
    }

    function moveSelectedObjectsBy(dx, dy) {
        if (!canvas) return false;
        const activeObjects = canvas.getActiveObjects();
        if (!activeObjects || !activeObjects.length) return false;

        let moved = false;
        activeObjects.forEach((obj) => {
            if (!obj) return;
            const canMoveX = dx !== 0 && !obj.lockMovementX;
            const canMoveY = dy !== 0 && !obj.lockMovementY;
            if (!canMoveX && !canMoveY) return;

            if (canMoveX) obj.set('left', (obj.left || 0) + dx);
            if (canMoveY) obj.set('top', (obj.top || 0) + dy);
            obj.setCoords();
            moved = true;
        });

        if (!moved) return false;

        const activeObject = canvas.getActiveObject();
        if (activeObject) activeObject.setCoords();
        canvas.requestRenderAll();
        updateSelectionUI();
        saveState();
        return true;
    }

    function syncCanvasBackgroundField() {
        if (!canvas) return;
        const color = hexFromColor(canvas.backgroundColor || '#ffffff');
        document.getElementById('canvasBg').value = color;
        document.getElementById('canvasBgOpacity').value = alphaFromColor(
            canvas.backgroundColor || 'rgba(255,255,255,1)',
        );
        setSwatch('canvasBg', color);
    }


    function isModularShapeObject(object) {
        return !!(
            object &&
            object.type === 'polygon' &&
            (object.editorRole === 'modular-shape' ||
                object.name === 'user-shape-modular')
        );
    }

    function createModularShape(fill, stroke, strokeWidth) {
        const polygon = new window.fabric.Polygon(
            [
                { x: 0, y: 0 },
                { x: 260, y: 0 },
                { x: 260, y: 180 },
                { x: 0, y: 180 },
            ],
            {
                fill,
                stroke,
                strokeWidth,
                objectCaching: false,
                transparentCorners: false,
                cornerStyle: 'circle',
                cornerColor: '#7c3aed',
                cornerStrokeColor: '#ffffff',
                editorRole: 'modular-shape',
                name: 'user-shape-modular',
                userCreated: true,
                modularEditMode: false,
                selectedPointIndex: null,
            },
        );

        setModularPolygonEditMode(polygon, false);
        return polygon;
    }

    function getModularPolygonLocalBounds(polygon) {
        const xs = polygon.points.map((point) => point.x);
        const ys = polygon.points.map((point) => point.y);

        return {
            minX: Math.min(...xs),
            maxX: Math.max(...xs),
            minY: Math.min(...ys),
            maxY: Math.max(...ys),
            width: Math.max(...xs) - Math.min(...xs),
            height: Math.max(...ys) - Math.min(...ys),
        };
    }


    function normalizeModularPolygonPoints(polygon) {
        if (
            !isModularShapeObject(polygon) ||
            !Array.isArray(polygon.points) ||
            !polygon.points.length
        ) {
            return;
        }

        const bounds = getModularPolygonLocalBounds(polygon);
        const minX = Number(bounds.minX || 0);
        const minY = Number(bounds.minY || 0);

        if (Math.abs(minX) < 0.001 && Math.abs(minY) < 0.001) {
            if (typeof polygon._setPositionDimensions === 'function') {
                polygon._setPositionDimensions({});
            }
            polygon.dirty = true;
            polygon.setCoords();
            return;
        }

        polygon.set(
            'points',
            polygon.points.map((point) => ({
                x: Number(point.x || 0) - minX,
                y: Number(point.y || 0) - minY,
            })),
        );

        const angle = window.fabric.util.degreesToRadians(
            Number(polygon.angle || 0),
        );
        const scaleX = Number(polygon.scaleX || 1) * (polygon.flipX ? -1 : 1);
        const scaleY = Number(polygon.scaleY || 1) * (polygon.flipY ? -1 : 1);

        const translatedX = minX * scaleX;
        const translatedY = minY * scaleY;

        const offsetX =
            translatedX * Math.cos(angle) - translatedY * Math.sin(angle);
        const offsetY =
            translatedX * Math.sin(angle) + translatedY * Math.cos(angle);

        polygon.left = Number(polygon.left || 0) + offsetX;
        polygon.top = Number(polygon.top || 0) + offsetY;

        if (typeof polygon._setPositionDimensions === 'function') {
            polygon._setPositionDimensions({});
        }

        polygon.dirty = true;
        polygon.setCoords();
    }


    function refreshModularPolygonAppearance(polygon) {
        if (
            !isModularShapeObject(polygon) ||
            !isFillableObject(polygon)
        ) {
            return;
        }

        polygon.set({
            strokeLineJoin: 'round',
            strokeLineCap: 'round',
        });

        const fillConfig = getObjectFillConfig(polygon);

        applyObjectFillConfig(polygon, fillConfig, {
            silent: true,
            followFinishAppearance:
                polygon.editorFollowFinishAppearance !== false,
        });

        polygon.dirty = true;

        if (polygon.canvas) {
            polygon.canvas.requestRenderAll();
        }
    }

    function getModularPolygonBaseSize(polygon) {
        if (!polygon) {
            return { x: 1, y: 1 };
        }

        if (typeof polygon._getNonTransformedDimensions === 'function') {
            return polygon._getNonTransformedDimensions();
        }

        return {
            x: polygon.width || 1,
            y: polygon.height || 1,
        };
    }

    function getModularPolygonSizeWithStroke(polygon) {
        const strokeWidth = polygon.strokeWidth || 0;
        const strokeUniform = polygon.strokeUniform;
        const scaleX = strokeUniform ? 1 : polygon.scaleX || 1;
        const scaleY = strokeUniform ? 1 : polygon.scaleY || 1;

        return new window.fabric.Point(
            (polygon.width || 1) + strokeWidth * scaleX,
            (polygon.height || 1) + strokeWidth * scaleY,
        );
    }

    function preserveModularPolygonPosition(polygon, mutator) {
        if (!isModularShapeObject(polygon) || typeof mutator !== 'function') return;

        const center = polygon.getCenterPoint
            ? polygon.getCenterPoint()
            : new window.fabric.Point(
                (polygon.left || 0) + ((polygon.width || 0) * (polygon.scaleX || 1)) / 2,
                (polygon.top || 0) + ((polygon.height || 0) * (polygon.scaleY || 1)) / 2,
            );

        mutator();

        if (typeof polygon._setPositionDimensions === 'function') {
            polygon._setPositionDimensions({});
        }

        polygon.setPositionByOrigin(center, 'center', 'center');
        polygon.dirty = true;
        polygon.setCoords();
    }

    function modularPointControlRenderer(ctx, left, top, _styleOverride, polygon) {
        const pointIndex = this.pointIndex;
        const isSelected = !!polygon && polygon.selectedPointIndex === pointIndex;
        const radius = isSelected ? 8 : 7;

        ctx.save();
        ctx.beginPath();
        ctx.arc(left, top, radius, 0, Math.PI * 2);
        ctx.fillStyle = isSelected ? '#f97316' : '#7c3aed';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    function getModularPolygonPointIndex(control, polygon) {
        const pointIndex = Number(control?.pointIndex);
        if (!Number.isInteger(pointIndex) || pointIndex < 0) return -1;
        if (!Array.isArray(polygon?.points) || pointIndex >= polygon.points.length) return -1;
        return pointIndex;
    }

    function getModularPolygonCanvasPoint(polygon, point, finalMatrix) {
        if (!polygon || !point) {
            return new window.fabric.Point(0, 0);
        }

        const fabric = window.fabric;
        const util = fabric?.util;
        const calcTransformMatrix =
            typeof polygon.calcTransformMatrix === 'function'
                ? polygon.calcTransformMatrix.bind(polygon)
                : null;
        const pathOffset = polygon.pathOffset || { x: 0, y: 0 };
        const canvas = polygon.canvas;
        const viewportTransform = Array.isArray(canvas?.viewportTransform)
            ? canvas.viewportTransform
            : [1, 0, 0, 1, 0, 0];

        if (
            !util ||
            typeof util.transformPoint !== 'function' ||
            typeof util.multiplyTransformMatrices !== 'function' ||
            !calcTransformMatrix
        ) {
            return new window.fabric.Point(
                Number(point.x || 0) - Number(pathOffset.x || 0),
                Number(point.y || 0) - Number(pathOffset.y || 0),
            );
        }

        const transformMatrix =
            Array.isArray(finalMatrix) && finalMatrix.length === 6
                ? finalMatrix
                : util.multiplyTransformMatrices(
                    viewportTransform,
                    calcTransformMatrix(),
                );

        if (!Array.isArray(transformMatrix)) {
            return new window.fabric.Point(0, 0);
        }

        return util.transformPoint(
            {
                x: Number(point.x || 0) - Number(pathOffset.x || 0),
                y: Number(point.y || 0) - Number(pathOffset.y || 0),
            },
            transformMatrix,
        );
    }

    function modularPolygonPositionHandler(dim, finalMatrix, polygon) {
        const pointIndex = getModularPolygonPointIndex(this, polygon);
        if (pointIndex < 0) {
            return new window.fabric.Point(0, 0);
        }

        return getModularPolygonCanvasPoint(polygon, polygon.points[pointIndex], finalMatrix);
    }

    function modularPolygonActionHandler(eventData, transform, x, y) {
        const polygon = transform?.target;
        if (
            !polygon ||
            !Array.isArray(polygon.points) ||
            !polygon.controls ||
            typeof polygon.toLocalPoint !== 'function' ||
            typeof polygon._getTransformedDimensions !== 'function'
        ) {
            return false;
        }

        const currentControl = polygon.controls[polygon.__corner];
        const currentPointIndex = getModularPolygonPointIndex(currentControl, polygon);
        if (!currentControl || currentPointIndex < 0) return false;

        polygon.selectedPointIndex = currentPointIndex;

        const mouseLocalPosition = polygon.toLocalPoint(
            new window.fabric.Point(x, y),
            'center',
            'center',
        );
        const polygonBaseSize = getModularPolygonSizeWithStroke(polygon);
        const polygonTransformedSize = polygon._getTransformedDimensions(
            0,
            0,
        );
        const finalPointPosition = {
            x:
                (mouseLocalPosition.x * polygonBaseSize.x) /
                polygonTransformedSize.x +
                polygon.pathOffset.x,
            y:
                (mouseLocalPosition.y * polygonBaseSize.y) /
                polygonTransformedSize.y +
                polygon.pathOffset.y,
        };

        const nextPoints = polygon.points.map((point, pointIndex) =>
            pointIndex === currentPointIndex
                ? finalPointPosition
                : { x: Number(point.x || 0), y: Number(point.y || 0) },
        );
        polygon.set('points', nextPoints);
        normalizeModularPolygonPoints(polygon);
        if (typeof polygon._setPositionDimensions === 'function') {
            polygon._setPositionDimensions({});
        }
        polygon.dirty = true;
        polygon.setCoords();
        refreshModularPolygonAppearance(polygon);
        if (polygon.canvas) polygon.canvas.requestRenderAll();
        syncModularShapePanel(polygon);
        return true;
    }

    function modularPolygonAnchorWrapper(anchorIndex, fn) {
        return function (eventData, transform, x, y) {
            const polygon = transform?.target;
            if (!polygon || !Array.isArray(polygon.points) || !polygon.points[anchorIndex]) {
                return false;
            }

            const absolutePoint = getModularPolygonCanvasPoint(polygon, polygon.points[anchorIndex]);
            const actionPerformed = fn(eventData, transform, x, y);
            if (!actionPerformed || !Array.isArray(polygon.points) || !polygon.points[anchorIndex]) {
                return actionPerformed;
            }

            if (typeof polygon._setPositionDimensions === 'function') {
                polygon._setPositionDimensions({});
            }

            const polygonBaseSize = getModularPolygonSizeWithStroke(polygon);
            const newX =
                (polygon.points[anchorIndex].x - polygon.pathOffset.x) /
                polygonBaseSize.x;
            const newY =
                (polygon.points[anchorIndex].y - polygon.pathOffset.y) /
                polygonBaseSize.y;

            polygon.setPositionByOrigin(
                absolutePoint,
                newX + 0.5,
                newY + 0.5,
            );

            polygon.dirty = true;
            polygon.setCoords();
            return actionPerformed;
        };
    }

    function refreshModularPolygonControls(polygon) {
        if (!isModularShapeObject(polygon) || !Array.isArray(polygon.points)) return;

        if (!polygon.modularEditMode) {
            polygon.controls = window.fabric.Object.prototype.controls;
            polygon.hasControls = true;
            polygon.hasBorders = true;
            polygon.lockMovementX = false;
            polygon.lockMovementY = false;
            polygon.objectCaching = false;
            polygon.setCoords();
            if (polygon.canvas) polygon.canvas.requestRenderAll();
            return;
        }

        const lastPointIndex = polygon.points.length - 1;
        const controls = {};

        polygon.points.forEach((point, pointIndex) => {
            controls[`p${pointIndex}`] = new window.fabric.Control({
                pointIndex,
                positionHandler: modularPolygonPositionHandler,
                actionHandler: modularPolygonAnchorWrapper(
                    pointIndex > 0 ? pointIndex - 1 : lastPointIndex,
                    modularPolygonActionHandler,
                ),
                actionName: 'modifyPolygon',
                cursorStyle: 'pointer',
                render: modularPointControlRenderer,
                cornerSize: 14,
            });
        });

        polygon.controls = controls;
        polygon.hasControls = true;
        polygon.hasBorders = false;
        polygon.lockMovementX = true;
        polygon.lockMovementY = true;
        polygon.objectCaching = false;
        polygon.setCoords();

        if (polygon.canvas) {
            polygon.canvas.setActiveObject(polygon);
            polygon.canvas.requestRenderAll();
        }
    }

    function setModularPolygonEditMode(polygon, editMode) {
        if (!isModularShapeObject(polygon)) return;

        polygon.modularEditMode = !!editMode;
        if (!polygon.modularEditMode) {
            polygon.selectedPointIndex = null;
        }
        refreshModularPolygonControls(polygon);
        syncModularShapePanel(polygon);
    }

    function toggleModularPolygonEditMode(polygon) {
        if (!isModularShapeObject(polygon)) return;

        const nextMode = !polygon.modularEditMode;
        setModularPolygonEditMode(polygon, nextMode);

        if (nextMode) {
            showStatus(
                'Point edit enabled. Drag the purple points to reshape the board.',
                'info',
            );
        } else {
            showStatus('Point edit disabled.', 'info');
        }
    }
    function findModularPolygonPointIndexAtPointer(polygon, pointer, threshold = 14) {
        if (!isModularShapeObject(polygon) || !Array.isArray(polygon.points) || !polygon.canvas) return -1;

        const canvasPoint = { x: pointer.x, y: pointer.y };

        for (let pointIndex = 0; pointIndex < polygon.points.length; pointIndex += 1) {
            const polygonPoint = getModularPolygonCanvasPoint(
                polygon,
                polygon.points[pointIndex],
            );
            if (
                Math.hypot(
                    canvasPoint.x - polygonPoint.x,
                    canvasPoint.y - polygonPoint.y,
                ) <= threshold
            ) {
                return pointIndex;
            }
        }

        return -1;
    }

    function selectModularPolygonPointAtPointer(polygon, pointer) {
        if (!isModularShapeObject(polygon)) return false;

        const pointIndex = findModularPolygonPointIndexAtPointer(polygon, pointer);
        if (pointIndex < 0) return false;

        polygon.selectedPointIndex = pointIndex;
        refreshModularPolygonControls(polygon);
        syncModularShapePanel(polygon);

        if (polygon.canvas) {
            polygon.canvas.setActiveObject(polygon);
            polygon.canvas.requestRenderAll();
        }

        return true;
    }

    function insertModularPolygonPointAtIndex(polygon, insertIndex, point) {
        if (!isModularShapeObject(polygon)) return;

        preserveModularPolygonPosition(polygon, () => {
            const nextPoints = polygon.points.map((item) => ({
                x: Number(item.x || 0),
                y: Number(item.y || 0),
            }));
            nextPoints.splice(insertIndex, 0, point);
            polygon.set('points', nextPoints);
            polygon.selectedPointIndex = insertIndex;
            refreshModularPolygonControls(polygon);
        });

        refreshModularPolygonAppearance(polygon);
        if (polygon.canvas) {
            polygon.canvas.setActiveObject(polygon);
            polygon.canvas.requestRenderAll();
        }

        syncModularShapePanel(polygon);
    }

    function insertModularPolygonPointOnSide(polygon, side) {
        if (!isModularShapeObject(polygon) || !Array.isArray(polygon.points) || polygon.points.length < 2) return;

        let chosenEdgeIndex = -1;
        let bestScore = null;

        for (let pointIndex = 0; pointIndex < polygon.points.length; pointIndex += 1) {
            const nextPointIndex = (pointIndex + 1) % polygon.points.length;
            const pointA = polygon.points[pointIndex];
            const pointB = polygon.points[nextPointIndex];
            const midpoint = {
                x: (pointA.x + pointB.x) / 2,
                y: (pointA.y + pointB.y) / 2,
            };

            let score = null;
            if (side === 'top') score = midpoint.y;
            if (side === 'bottom') score = -midpoint.y;
            if (side === 'left') score = midpoint.x;
            if (side === 'right') score = -midpoint.x;

            if (bestScore === null || score < bestScore) {
                bestScore = score;
                chosenEdgeIndex = pointIndex;
            }
        }

        if (chosenEdgeIndex < 0) return;

        const nextPointIndex = (chosenEdgeIndex + 1) % polygon.points.length;
        const pointA = polygon.points[chosenEdgeIndex];
        const pointB = polygon.points[nextPointIndex];

        insertModularPolygonPointAtIndex(
            polygon,
            nextPointIndex,
            {
                x: (pointA.x + pointB.x) / 2,
                y: (pointA.y + pointB.y) / 2,
            },
        );
        showStatus(`Added a ${side} point. Drag it where you need.`, 'info');
        saveState();
        updateSelectionUI();
    }

    function removeSelectedModularPolygonPoint(polygon) {
        if (
            !isModularShapeObject(polygon) ||
            !Array.isArray(polygon.points) ||
            polygon.selectedPointIndex === null ||
            polygon.selectedPointIndex < 0 ||
            polygon.points.length <= 3
        ) {
            return;
        }

        preserveModularPolygonPosition(polygon, () => {
            const nextPoints = polygon.points
                .map((item) => ({
                    x: Number(item.x || 0),
                    y: Number(item.y || 0),
                }))
                .filter((_, index) => index !== polygon.selectedPointIndex);
            polygon.set('points', nextPoints);
            polygon.selectedPointIndex = null;
            refreshModularPolygonControls(polygon);
        });

        refreshModularPolygonAppearance(polygon);
        if (polygon.canvas) {
            polygon.canvas.setActiveObject(polygon);
            polygon.canvas.requestRenderAll();
        }

        showStatus('Selected point removed.', 'info');
        saveState();
        updateSelectionUI();
    }

    function applyModularShapePreset(polygon, preset) {
        if (!isModularShapeObject(polygon)) return;

        const bounds = getModularPolygonLocalBounds(polygon);
        const width = Math.max(bounds.width, 120);
        const height = Math.max(bounds.height, 90);

        if (preset === 'rectangle') {
            polygon.set('points', [
                { x: 0, y: 0 },
                { x: width, y: 0 },
                { x: width, y: height },
                { x: 0, y: height },
            ]);
        } else if (preset === 'gable') {
            polygon.set('points', getCanonicalModularShapePoints('gable', width, height));
        } else if (preset === 'hill') {
            polygon.set('points', getCanonicalModularShapePoints('hill', width, height));
        }

        preserveModularPolygonPosition(polygon, () => {
            polygon.selectedPointIndex = null;
            refreshModularPolygonControls(polygon);
        });

        refreshModularPolygonAppearance(polygon);
        if (polygon.canvas) {
            polygon.canvas.setActiveObject(polygon);
            polygon.canvas.requestRenderAll();
        }

        showStatus(`${preset} preset applied.`, 'info');
        saveState();
        updateSelectionUI();
    }



    function keepObjectWithinCanvasBounds(object, padding = 0) {
        if (!canvas || !object || typeof object.getBoundingRect !== 'function') {
            return;
        }

        const rect = object.getBoundingRect(true, true);
        const canvasWidth = canvas.getWidth();
        const canvasHeight = canvas.getHeight();
        let deltaX = 0;
        let deltaY = 0;

        if (rect.left < padding) {
            deltaX = padding - rect.left;
        } else if (rect.left + rect.width > canvasWidth - padding) {
            deltaX = canvasWidth - padding - (rect.left + rect.width);
        }

        if (rect.top < padding) {
            deltaY = padding - rect.top;
        } else if (rect.top + rect.height > canvasHeight - padding) {
            deltaY = canvasHeight - padding - (rect.top + rect.height);
        }

        if (deltaX || deltaY) {
            object.left = Number(object.left || 0) + deltaX;
            object.top = Number(object.top || 0) + deltaY;
            updateObjectCoords(object);
        }
    }

    function ensureModularShapePanelStyles() {
        if (document.getElementById('modularShapePanelStyles')) return;

        const style = document.createElement('style');
        style.id = 'modularShapePanelStyles';
        style.textContent = `
        .editor-themed-panel {
            --editor-panel-bg: var(--brand-surface);
            --editor-panel-border: color-mix(in srgb, var(--border) 82%, transparent);
            --editor-panel-title: var(--card-foreground);
            --editor-panel-text: var(--muted-foreground);
            --editor-panel-label: var(--foreground);
            --editor-panel-input-bg: color-mix(in srgb, var(--card) 94%, var(--background) 6%);
            --editor-panel-input-border: color-mix(in srgb, var(--input) 86%, var(--border) 14%);
            --editor-panel-input-text: var(--foreground);
            --editor-panel-button-bg: color-mix(in srgb, var(--card) 92%, var(--background) 8%);
            --editor-panel-button-border: color-mix(in srgb, var(--border) 84%, transparent);
            --editor-panel-button-text: var(--foreground);
            --editor-panel-button-hover: var(--accent);
            --editor-panel-danger-border: color-mix(in srgb, var(--destructive) 42%, transparent);
            --editor-panel-danger-text: var(--destructive);
            --editor-panel-dashed-border: color-mix(in srgb, var(--border) 72%, var(--primary) 28%);
            background: var(--editor-panel-bg);
            border: 1px solid var(--editor-panel-border);
            border-radius: 12px;
            padding: 12px;
            color: var(--editor-panel-title);
            box-shadow: 0 12px 30px color-mix(in srgb, var(--primary) 10%, transparent);
            backdrop-filter: blur(10px);
        }

        .editor-themed-panel .editor-panel-title {
            color: var(--editor-panel-title);
        }

        .editor-themed-panel .editor-panel-description,
        .editor-themed-panel .editor-label {
            color: var(--editor-panel-text);
        }

        .editor-themed-panel .editor-label {
            color: var(--editor-panel-label);
        }

        .editor-themed-panel .editor-input,
        .editor-themed-panel select,
        .editor-themed-panel input[type='number'],
        .editor-themed-panel input[type='text'] {
            border: 1px solid var(--editor-panel-input-border);
            background: var(--editor-panel-input-bg);
            color: var(--editor-panel-input-text);
            border-radius: 10px;
            transition:
                border-color 0.18s ease,
                box-shadow 0.18s ease,
                background-color 0.18s ease;
        }

        .editor-themed-panel .editor-input:focus,
        .editor-themed-panel select:focus,
        .editor-themed-panel input[type='number']:focus,
        .editor-themed-panel input[type='text']:focus {
            outline: none;
            border-color: var(--ring);
            box-shadow: 0 0 0 3px color-mix(in srgb, var(--ring) 22%, transparent);
        }

        .editor-themed-panel .editor-input::placeholder,
        .editor-themed-panel input::placeholder {
            color: color-mix(in srgb, var(--muted-foreground) 78%, transparent);
        }

        .editor-themed-panel .editor-button {
            border: 1px solid var(--editor-panel-button-border);
            background: var(--editor-panel-button-bg);
            color: var(--editor-panel-button-text);
            border-radius: 10px;
            transition:
                background-color 0.16s ease,
                border-color 0.16s ease,
                color 0.16s ease,
                box-shadow 0.16s ease,
                transform 0.16s ease;
        }

        .editor-themed-panel .editor-button:hover {
            background: var(--editor-panel-button-hover);
            border-color: color-mix(in srgb, var(--primary) 40%, var(--border) 60%);
        }

        .editor-themed-panel .editor-button:focus-visible {
            outline: none;
            box-shadow: 0 0 0 3px color-mix(in srgb, var(--ring) 22%, transparent);
        }

        .editor-themed-panel .editor-button-dashed {
            border-style: dashed;
            border-color: var(--editor-panel-dashed-border);
        }

        .editor-themed-panel .editor-button-danger {
            border-color: var(--editor-panel-danger-border);
            color: var(--editor-panel-danger-text);
        }

        .editor-themed-panel .editor-button-danger:hover {
            background: color-mix(in srgb, var(--destructive) 10%, var(--card) 90%);
            border-color: color-mix(in srgb, var(--destructive) 58%, transparent);
        }

        .editor-themed-panel select option {
            background: var(--card);
            color: var(--card-foreground);
        }

        #advancedFillControls {
            border-radius: 14px;
            padding: 14px;
        }

        #canvasSizePanel .editor-panel-description {
            margin-bottom: 10px;
        }

        #modularShapePanel {
            --modular-panel-bg: var(--brand-surface);
            --modular-panel-border: color-mix(in srgb, var(--border) 82%, transparent);
            --modular-panel-title: var(--card-foreground);
            --modular-panel-text: var(--muted-foreground);
            --modular-btn-bg: color-mix(in srgb, var(--card) 92%, var(--background) 8%);
            --modular-btn-border: color-mix(in srgb, var(--border) 84%, transparent);
            --modular-btn-color: var(--foreground);
            --modular-btn-hover: var(--accent);
            --modular-btn-accent-border: color-mix(in srgb, var(--primary) 56%, var(--border) 44%);
            --modular-btn-accent-color: var(--primary);
            --modular-btn-danger-border: color-mix(in srgb, var(--destructive) 42%, transparent);
            --modular-btn-danger-color: var(--destructive);
            background: var(--modular-panel-bg);
            border: 1px solid var(--modular-panel-border);
            border-radius: 12px;
            padding: 12px;
            margin-top: 12px;
            color: var(--modular-panel-title);
            box-shadow: 0 12px 30px color-mix(in srgb, var(--primary) 10%, transparent);
            backdrop-filter: blur(10px);
        }

        #modularShapePanel .modular-panel-title {
            font-weight: 600;
            margin-bottom: 4px;
            color: var(--modular-panel-title);
        }

        #modularShapePanel .modular-panel-description,
        #modularShapePanel .modular-panel-subtitle,
        #modularShapePanel .modular-panel-status {
            font-size: 12px;
            color: var(--modular-panel-text);
        }

        #modularShapePanel .modular-panel-grid {
            display: grid;
            gap: 8px;
        }

        #modularShapePanel .modular-button-grid-2,
        #modularShapePanel .modular-button-grid-3 {
            display: grid;
            gap: 8px;
        }

        #modularShapePanel .modular-button-grid-2 {
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }

        #modularShapePanel .modular-button-grid-3 {
            grid-template-columns: repeat(3, minmax(0, 1fr));
        }

        #modularShapePanel .modular-action-btn {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            min-height: 42px;
            padding: 8px 10px;
            border-radius: 10px;
            border: 1px solid var(--modular-btn-border);
            background: var(--modular-btn-bg);
            color: var(--modular-btn-color);
            cursor: pointer;
            text-align: center;
            font-size: 13px;
            line-height: 1.2;
            white-space: normal;
            overflow-wrap: anywhere;
            transition:
                background-color 0.16s ease,
                border-color 0.16s ease,
                color 0.16s ease,
                box-shadow 0.16s ease,
                transform 0.16s ease;
        }

        #modularShapePanel .modular-action-btn:hover:not(:disabled) {
            background: var(--modular-btn-hover);
            border-color: color-mix(in srgb, var(--primary) 40%, var(--border) 60%);
        }

        #modularShapePanel .modular-action-btn:focus-visible {
            outline: none;
            box-shadow: 0 0 0 3px color-mix(in srgb, var(--ring) 22%, transparent);
        }

        #modularShapePanel .modular-action-btn:disabled {
            opacity: 0.45;
            cursor: not-allowed;
        }

        #modularShapePanel .modular-action-btn--accent {
            border-color: var(--modular-btn-accent-border);
            color: var(--modular-btn-accent-color);
        }

        #modularShapePanel .modular-action-btn--accent:hover:not(:disabled) {
            background: color-mix(in srgb, var(--primary) 12%, var(--card) 88%);
            border-color: var(--primary);
        }

        #modularShapePanel .modular-action-btn--danger {
            border-color: var(--modular-btn-danger-border);
            color: var(--modular-btn-danger-color);
        }

        #modularShapePanel .modular-action-btn--danger:hover:not(:disabled) {
            background: color-mix(in srgb, var(--destructive) 10%, var(--card) 90%);
            border-color: color-mix(in srgb, var(--destructive) 58%, transparent);
        }

        #modularShapePanel .modular-shape-btn {
            flex-direction: column;
            gap: 6px;
            min-height: 56px;
            padding: 8px 6px;
        }

        #modularShapePanel .modular-shape-btn svg,
        #modularShapePanel .modular-point-btn svg,
        #modularShapePanel .modular-action-btn .modular-shape-icon {
            display: block;
            width: 26px;
            height: 18px;
            flex: 0 0 auto;
        }

        #modularShapePanel .modular-shape-btn span,
        #modularShapePanel .modular-point-btn span {
            font-size: 12px;
            line-height: 1.15;
        }

        #modularShapePanel .modular-point-btn {
            flex-direction: column;
            gap: 4px;
            min-height: 54px;
            padding: 8px 6px;
        }

        #modularShapePanel .modular-point-btn svg {
            width: 34px;
            height: 18px;
        }

        #modularShapePanel .modular-point-btn path,
        #modularShapePanel .modular-shape-btn path,
        #modularShapePanel .modular-point-btn line,
        #modularShapePanel .modular-shape-btn line,
        #modularShapePanel .modular-point-btn rect,
        #modularShapePanel .modular-shape-btn rect,
        #modularShapePanel .modular-point-btn polygon,
        #modularShapePanel .modular-shape-btn polygon,
        #modularShapePanel .modular-point-btn circle,
        #modularShapePanel .modular-shape-btn circle {
            vector-effect: non-scaling-stroke;
        }
    `;

        document.head.appendChild(style);
    }

    function getModularButtonIcon(type) {
        switch (type) {
            case 'rectangle':
                return `
                    <svg viewBox="0 0 32 20" aria-hidden="true">
                        <rect x="5" y="4" width="22" height="12" fill="none" stroke="currentColor" stroke-width="2" rx="1"></rect>
                    </svg>
                `;
            case 'gable':
                return `
                    <svg viewBox="0 0 32 20" aria-hidden="true">
                        <path d="M4 16V9h9L16 4l3 5h9v7Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"></path>
                    </svg>
                `;
            case 'hill':
                return `
                    <svg viewBox="0 0 32 20" aria-hidden="true">
                        <path d="M4 16V10c3 0 4-6 12-6s9 6 12 6v6Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"></path>
                    </svg>
                `;
            case 'add-top':
                return `
                    <svg viewBox="0 0 34 18" aria-hidden="true">
                        <line x1="4" y1="13" x2="30" y2="13" stroke="currentColor" stroke-width="2"></line>
                        <circle cx="17" cy="5" r="3" fill="currentColor"></circle>
                        <line x1="17" y1="7" x2="17" y2="11" stroke="currentColor" stroke-width="2"></line>
                    </svg>
                `;
            case 'add-bottom':
                return `
                    <svg viewBox="0 0 34 18" aria-hidden="true">
                        <line x1="4" y1="5" x2="30" y2="5" stroke="currentColor" stroke-width="2"></line>
                        <circle cx="17" cy="13" r="3" fill="currentColor"></circle>
                        <line x1="17" y1="7" x2="17" y2="11" stroke="currentColor" stroke-width="2"></line>
                    </svg>
                `;
            case 'add-left':
                return `
                    <svg viewBox="0 0 34 18" aria-hidden="true">
                        <line x1="27" y1="4" x2="27" y2="14" stroke="currentColor" stroke-width="2"></line>
                        <circle cx="9" cy="9" r="3" fill="currentColor"></circle>
                        <line x1="12" y1="9" x2="24" y2="9" stroke="currentColor" stroke-width="2"></line>
                    </svg>
                `;
            case 'add-right':
                return `
                    <svg viewBox="0 0 34 18" aria-hidden="true">
                        <line x1="7" y1="4" x2="7" y2="14" stroke="currentColor" stroke-width="2"></line>
                        <circle cx="25" cy="9" r="3" fill="currentColor"></circle>
                        <line x1="10" y1="9" x2="22" y2="9" stroke="currentColor" stroke-width="2"></line>
                    </svg>
                `;
            default:
                return '';
        }
    }


    function ensureModularShapePanel() {
        let panel = document.getElementById('modularShapePanel');
        if (panel) return panel;

        ensureModularShapePanelStyles();

        const anchorField =
            document.getElementById('shapeRadius') ||
            document.getElementById('strokeWidth') ||
            document.getElementById('fillColor');
        const anchorGroup = anchorField?.closest('.control-group, .field, .form-group, .tab-panel, .tab-content, .panel-body');
        const parent =
            anchorGroup?.parentElement ||
            document.querySelector('.tab-panel[data-tab="shape"]') ||
            document.querySelector('.tab-content[data-tab="shape"]') ||
            document.querySelector('.right-panel') ||
            document.querySelector('.sidebar') ||
            document.body;

        panel = document.createElement('div');
        panel.id = 'modularShapePanel';
        panel.style.display = 'none';
        panel.innerHTML = `
            <div class="modular-panel-title">Modular shape</div>
            <div class="modular-panel-description" style="margin-bottom:10px;">
                Convert a board/shape to modular, or add a new modular shape and edit its points.
            </div>
            <div class="modular-panel-grid">
                <button type="button" id="modularConvertSelected" class="modular-action-btn modular-action-btn--accent">Convert selected shape to modular</button>
                <button type="button" id="modularToggleEdit" class="modular-action-btn">Edit points</button>
                <div class="modular-button-grid-3">
                    <button type="button" id="modularPresetRectangle" class="modular-action-btn modular-shape-btn">
                        ${getModularButtonIcon('rectangle')}
                        <span>Rectangle</span>
                    </button>
                    <button type="button" id="modularPresetGable" class="modular-action-btn modular-shape-btn">
                        ${getModularButtonIcon('gable')}
                        <span>Gable top</span>
                    </button>
                    <button type="button" id="modularPresetHill" class="modular-action-btn modular-shape-btn">
                        ${getModularButtonIcon('hill')}
                        <span>Hill top</span>
                    </button>
                </div>
                <div class="modular-panel-subtitle">Add points</div>
                <div class="modular-button-grid-2">
                    <button type="button" id="modularAddTopPoint" class="modular-action-btn modular-point-btn">
                        ${getModularButtonIcon('add-top')}
                        <span>Add top point</span>
                    </button>
                    <button type="button" id="modularAddBottomPoint" class="modular-action-btn modular-point-btn">
                        ${getModularButtonIcon('add-bottom')}
                        <span>Add bottom point</span>
                    </button>
                    <button type="button" id="modularAddLeftPoint" class="modular-action-btn modular-point-btn">
                        ${getModularButtonIcon('add-left')}
                        <span>Add left point</span>
                    </button>
                    <button type="button" id="modularAddRightPoint" class="modular-action-btn modular-point-btn">
                        ${getModularButtonIcon('add-right')}
                        <span>Add right point</span>
                    </button>
                </div>
                <button type="button" id="modularRemovePoint" class="modular-action-btn modular-action-btn--danger">Remove selected point</button>
                <div id="modularShapeStatus" class="modular-panel-status"></div>
            </div>
        `;

        parent.appendChild(panel);

        document
            .getElementById('modularConvertSelected')
            ?.addEventListener('click', () => {
                const target = getActiveObject();
                if (!target) return;
                if (isModularShapeObject(target)) {
                    showStatus('This shape is already modular.', 'info');
                    return;
                }
                if (!isFillableObject(target)) {
                    showStatus('Select a board/shape first.', 'warning');
                    return;
                }
                convertObjectToModularShape(target);
            });

        document.getElementById('modularToggleEdit')?.addEventListener('click', () => {
            const polygon = getActiveObject();
            if (!isModularShapeObject(polygon)) {
                showStatus('Convert the selected shape to modular first.', 'info');
                return;
            }
            toggleModularPolygonEditMode(polygon);
            updateSelectionUI();
        });

        document
            .getElementById('modularPresetRectangle')
            ?.addEventListener('click', () => {
                const polygon = getActiveObject();
                if (!isModularShapeObject(polygon)) return;
                applyModularShapePreset(polygon, 'rectangle');
            });

        document
            .getElementById('modularPresetGable')
            ?.addEventListener('click', () => {
                const polygon = getActiveObject();
                if (!isModularShapeObject(polygon)) return;
                applyModularShapePreset(polygon, 'gable');
            });

        document
            .getElementById('modularPresetHill')
            ?.addEventListener('click', () => {
                const polygon = getActiveObject();
                if (!isModularShapeObject(polygon)) return;
                applyModularShapePreset(polygon, 'hill');
            });

        document
            .getElementById('modularAddTopPoint')
            ?.addEventListener('click', () => {
                const polygon = getActiveObject();
                if (!isModularShapeObject(polygon)) return;
                if (!polygon.modularEditMode) setModularPolygonEditMode(polygon, true);
                insertModularPolygonPointOnSide(polygon, 'top');
            });

        document
            .getElementById('modularAddBottomPoint')
            ?.addEventListener('click', () => {
                const polygon = getActiveObject();
                if (!isModularShapeObject(polygon)) return;
                if (!polygon.modularEditMode) setModularPolygonEditMode(polygon, true);
                insertModularPolygonPointOnSide(polygon, 'bottom');
            });

        document
            .getElementById('modularAddLeftPoint')
            ?.addEventListener('click', () => {
                const polygon = getActiveObject();
                if (!isModularShapeObject(polygon)) return;
                if (!polygon.modularEditMode) setModularPolygonEditMode(polygon, true);
                insertModularPolygonPointOnSide(polygon, 'left');
            });

        document
            .getElementById('modularAddRightPoint')
            ?.addEventListener('click', () => {
                const polygon = getActiveObject();
                if (!isModularShapeObject(polygon)) return;
                if (!polygon.modularEditMode) setModularPolygonEditMode(polygon, true);
                insertModularPolygonPointOnSide(polygon, 'right');
            });

        document
            .getElementById('modularRemovePoint')
            ?.addEventListener('click', () => {
                const polygon = getActiveObject();
                if (!isModularShapeObject(polygon)) return;
                removeSelectedModularPolygonPoint(polygon);
            });

        return panel;
    }

    function syncModularShapePanel(obj = null) {
        const panel = ensureModularShapePanel();
        const target = obj || getActiveObject();
        const isModular = isModularShapeObject(target);
        const isConvertible = Boolean(target && isFillableObject(target));

        panel.style.display = isConvertible ? 'block' : 'none';

        if (!isConvertible) return;

        const convertButton = document.getElementById('modularConvertSelected');
        const toggleButton = document.getElementById('modularToggleEdit');
        const removeButton = document.getElementById('modularRemovePoint');
        const status = document.getElementById('modularShapeStatus');
        const detailButtons = [
            'modularPresetRectangle',
            'modularPresetGable',
            'modularPresetHill',
            'modularAddTopPoint',
            'modularAddBottomPoint',
            'modularAddLeftPoint',
            'modularAddRightPoint',
            'modularRemovePoint',
            'modularToggleEdit',
        ]
            .map((id) => document.getElementById(id))
            .filter(Boolean);

        if (convertButton) {
            convertButton.disabled = isModular;
        }

        detailButtons.forEach((button) => {
            button.style.display = isModular ? '' : 'none';
        });

        if (!isModular) {
            if (status) {
                status.textContent =
                    'Convert the selected board/shape to modular to edit points and presets.';
            }
            return;
        }

        if (toggleButton) {
            toggleButton.textContent = target.modularEditMode
                ? 'Finish editing'
                : 'Edit points';
            toggleButton.style.background = target.modularEditMode
                ? document.documentElement.classList.contains('dark')
                    ? '#3b0764'
                    : '#ede9fe'
                : '';
            toggleButton.style.borderColor = target.modularEditMode
                ? '#8b5cf6'
                : '';
            toggleButton.style.color = target.modularEditMode
                ? document.documentElement.classList.contains('dark')
                    ? '#f3e8ff'
                    : '#6d28d9'
                : '';
        }

        if (removeButton) {
            const canRemove =
                target.selectedPointIndex !== null &&
                target.selectedPointIndex >= 0 &&
                target.points.length > 3;
            removeButton.disabled = !canRemove;
        }

        if (status) {
            const pointCount = target.points.length;
            const selectedLabel =
                target.selectedPointIndex !== null &&
                target.selectedPointIndex >= 0
                    ? `Selected point: ${target.selectedPointIndex + 1}/${pointCount}`
                    : 'No point selected';
            status.textContent = target.modularEditMode
                ? `${selectedLabel}. Drag points to change the outline.`
                : `${selectedLabel}. Double-click or use “Edit points” for manual editing.`;
        }
    }





    function getModularPresetPointsForSize(width, height, preset) {
        const safeWidth = Math.max(120, Number(width || 0));
        const safeHeight = Math.max(90, Number(height || 0));
        const shoulderY = Math.round(safeHeight * 0.24);

        if (preset === 'gable') {
            return [
                { x: 0, y: shoulderY },
                { x: safeWidth * 0.38, y: shoulderY },
                { x: safeWidth * 0.5, y: 0 },
                { x: safeWidth * 0.62, y: shoulderY },
                { x: safeWidth, y: shoulderY },
                { x: safeWidth, y: safeHeight },
                { x: 0, y: safeHeight },
            ];
        }

        if (preset === 'hill') {
            return getCanonicalModularShapePoints(
                'hill',
                safeWidth,
                safeHeight,
            );
        }

        return [
            { x: 0, y: 0 },
            { x: safeWidth, y: 0 },
            { x: safeWidth, y: safeHeight },
            { x: 0, y: safeHeight },
        ];
    }

    function detectModularPresetFromObject(object) {
        const label = [
            object?.name || '',
            object?.editorRole || '',
            object?.aiTarget || '',
        ]
            .join(' ')
            .toLowerCase();

        if (label.includes('hill')) return 'hill';
        if (label.includes('gable')) return 'gable';

        if (object?.type === 'path' && Array.isArray(object.path)) {
            const commands = object.path
                .map((segment) => String(segment?.[0] || '').toUpperCase())
                .join(' ');

            if (commands.includes('C')) return 'hill';
            if ((commands.match(/L/g) || []).length >= 5) return 'gable';
        }

        return 'rectangle';
    }

    function copyAdvancedFillConfigBetweenObjects(source, target) {
        if (!source || !target || !isFillableObject(target)) return;

        if (isFillableObject(source) && typeof getObjectFillConfig === 'function') {
            applyObjectFillConfig(
                target,
                getObjectFillConfig(source),
                {
                    silent: true,
                    followFinishAppearance:
                        source.editorFollowFinishAppearance !== false,
                },
            );
            return;
        }

        if (source.fill) {
            target.set('fill', source.fill);
        }
    }

    function convertObjectToModularShape(source) {
        if (!canvas || !window.fabric || !source) return null;
        if (!isFillableObject(source) || isModularShapeObject(source)) return null;

        const bounds = getObjectBounds(source, true);
        if (!bounds || !bounds.width || !bounds.height) return null;

        const fill = source.fill || rgbaFromHex('#A80000', 100);
        const stroke = source.stroke || rgbaFromHex('#111111', 100);
        const strokeWidth = Number(source.strokeWidth || 0);
        const preset = detectModularPresetFromObject(source);
        const sourceWasFinishTarget =
            source.boardFinishTarget === true ||
            String(source.boardFinishTargetId || '') ===
                currentBoardFinishTargetId ||
            isEditableBoardBackgroundObject(source);
        const hadBoardFinishTarget = Boolean(
            getCurrentBoardFinishTarget({ allowSelected: false }),
        );

        const modular = createModularShape(fill, stroke, strokeWidth);
        modular.set(
            'points',
            getModularPresetPointsForSize(
                bounds.width,
                bounds.height,
                preset,
            ),
        );

        if (typeof modular._setPositionDimensions === 'function') {
            modular._setPositionDimensions({});
        }

        modular.originX = 'center';
        modular.originY = 'center';
        modular.left = bounds.left + bounds.width / 2;
        modular.top = bounds.top + bounds.height / 2;
        modular.angle = Number(source.angle || 0);
        modular.scaleX = 1;
        modular.scaleY = 1;
        modular.flipX = false;
        modular.flipY = false;
        modular.opacity = source.opacity;
        modular.userCreated = true;
        modular.boardManaged = false;
        modular.editorFollowFinishAppearance = source.editorFollowFinishAppearance;
        modular.dirty = true;
        modular.setCoords();

        copyAdvancedFillConfigBetweenObjects(source, modular);

        const objects = canvas.getObjects();
        const sourceIndex = objects.indexOf(source);

        canvas.remove(source);
        if (sourceIndex >= 0 && typeof canvas.insertAt === 'function') {
            canvas.insertAt(modular, sourceIndex, false);
        } else {
            canvas.add(modular);
        }

        applySelectionControlThemeToObject(modular);
        canvas.setActiveObject(modular);
        updateObjectCoords(modular);
        refreshModularPolygonAppearance(modular);
        setModularPolygonEditMode(modular, true);
        if (sourceWasFinishTarget || !hadBoardFinishTarget) {
            registerBoardFinishTarget(modular, {
                source: 'modular-convert',
                save: false,
                render: true,
            });
        }
        syncModularShapePanel(modular);
        canvas.requestRenderAll();
        saveState();
        updateSelectionUI();
        showStatus('Selected shape converted to modular shape.', 'success');

        return modular;
    }

    function getDisplayObjectDimensions(object) {
        if (!object) {
            return { width: 0, height: 0 };
        }

        return {
            width: Number(object.width || 0) * Number(object.scaleX || 1),
            height: Number(object.height || 0) * Number(object.scaleY || 1),
        };
    }

    function updateSelectionUI() {
        const obj = getActiveObject();
        const selectedObjects = getSelectedCanvasObjects();
        if (!obj) {
            Object.values(inputIds).forEach((el) => {
                if (el) el.value = '';
            });
            syncAdvancedFillPanel(null);
            syncAnimationPanel(null);
            syncModularShapePanel(null);
            activateContextualPanel('no-selection');
            return;
        }

        syncCustomControlVisibilityForObject(obj);
        syncModularShapePanel(obj);

        const primaryTextObject = isEditableTextObject(obj)
            ? obj
            : getSelectionPrimaryObject((item) => isEditableTextObject(item));
        const primaryFillObject =
            isFillableObject(obj) || obj.type === 'line'
                ? obj
                : getSelectionPrimaryObject(
                    (item) => isFillableObject(item) || item.type === 'line',
                );

        setOptionalElementValue(inputIds.posX, Math.round(obj.left || 0));
        setOptionalElementValue(inputIds.posY, Math.round(obj.top || 0));
        const displayDimensions = getDisplayObjectDimensions(obj);
        setOptionalElementValue(
            inputIds.objW,
            Math.round(displayDimensions.width || 0),
        );
        setOptionalElementValue(
            inputIds.objH,
            Math.round(displayDimensions.height || 0),
        );
        setOptionalElementValue(
            inputIds.rotation,
            Math.round(obj.angle || 0),
        );
        setOptionalElementValue(
            inputIds.radius,
            Math.round(
            primaryFillObject?.rx || primaryFillObject?.radius || 0,
            ),
        );

        if (primaryTextObject) {
            setOptionalElementValue(
                'fontFamily',
                primaryTextObject.fontFamily || 'Inter',
            );
            setOptionalElementValue('fontWeight', String(
                primaryTextObject.fontWeight || 400,
            ));
            setOptionalElementValue(
                'fontSize',
                primaryTextObject.fontSize || 48,
            );
            setOptionalElementValue(
                'charSpacing',
                primaryTextObject.charSpacing || 0,
            );
            const fill = primaryTextObject.fill || '#000000';
            setOptionalElementValue('textColor', hexFromColor(fill));
            setOptionalElementValue('textOpacity', alphaFromColor(fill));
            setSwatch('textColor', hexFromColor(fill));
        }

        if (primaryFillObject) {
            const fillConfig = isFillableObject(primaryFillObject)
                ? getObjectFillConfig(primaryFillObject)
                : null;
            const fillHex = fillConfig
                ? fillConfig.mode === 'gradient'
                    ? fillConfig.gradientStops[0]?.color || '#A80000'
                    : fillConfig.mode === 'pattern'
                        ? getPatternPreviewColor(fillConfig.patternPreset)
                        : fillConfig.solidColor
                : hexFromColor(primaryFillObject.fill || '#A80000');
            const fillOpacity = fillConfig
                ? fillConfig.mode === 'solid'
                    ? fillConfig.solidOpacity
                    : 100
                : alphaFromColor(primaryFillObject.fill || 'rgba(168,0,0,1)');
            const stroke = primaryFillObject.stroke || '#FFFFFF';

            setOptionalElementValue('fillColor', fillHex);
            setOptionalElementValue('fillOpacity', fillOpacity);
            setOptionalElementValue('strokeColor', hexFromColor(stroke));
            setOptionalElementValue(
                'strokeOpacity',
                alphaFromColor(stroke),
            );
            setOptionalElementValue(
                'strokeWidth',
                primaryFillObject.strokeWidth || 0,
            );
            setOptionalElementValue(
                'shapeRadius',
                primaryFillObject?.rx || primaryFillObject?.radius || 0,
            );

            setSwatch(
                'fillColor',
                fillConfig?.mode === 'pattern'
                    ? {
                        color:
                            getPatternPreviewColor(fillConfig.patternPreset) ||
                            '#D8B07F',
                        image: getPatternPreviewDataUrl(
                            fillConfig.patternPreset,
                            fillConfig.patternScale,
                        ),
                    }
                    : fillHex,
            );
            setSwatch('strokeColor', hexFromColor(stroke));
            syncAdvancedFillPanel(primaryFillObject);
        } else {
            syncAdvancedFillPanel(null);
        }

        if (obj.type === 'image') {
            const previewImg = document.getElementById('previewImg');
            if (previewImg && obj.getSrc) {
                const src = obj.getSrc();
                if (src) previewImg.src = src;
            }
        }

        syncAnimationPanel(obj);
        if (selectedObjects.length > 1) {
            setSelectionEmptyStateVisible(false);
        }
        activateContextualPanel();
    }

    function centerNewObject(obj) {
        if (!canvas || !obj) return;
        obj.set({
            originX: 'left',
            originY: 'top',
        });
        applySelectionControlThemeToObject(obj);
        canvas.add(obj);
        canvas.centerObject(obj);
        canvas.setActiveObject(obj);
        updateObjectCoords(obj);
        saveState();
        updateSelectionUI();
    }

    function createDividerLineObject({
        orientation = 'vertical',
        length = 220,
        stroke = '#D4B26A',
        strokeWidth = 2,
        name = 'user-line',
        aiTarget = null,
        userCreated = true,
    } = {}) {
        if (!canvas || !window.fabric) return null;

        const safeOrientation = orientation === 'horizontal' ? 'horizontal' : 'vertical';
        const safeLength = Math.max(40, Math.round(Number(length || 0)) || 220);
        const points = safeOrientation === 'horizontal'
            ? [0, 0, safeLength, 0]
            : [0, 0, 0, safeLength];

        const line = new window.fabric.Line(points, {
            stroke,
            strokeWidth: Math.max(1, Number(strokeWidth || 0) || 2),
            editorRole: 'user-line',
            name,
            userCreated,
            extraKey: 'dividingLine',
            extraType: 'quantity',
            chargeableExtraKey: 'dividingLine',
            isDividingLine: true,
            semanticType: 'board-divider',
            aiRole: 'board-divider',
            aiLayer: 'content',
            aiProtected: true,
            editableByAi: false,
        });

        if (aiTarget) {
            line.aiTarget = normalizeAiTarget(aiTarget, 'divider');
        }

        return line;
    }

    function addText() {
        if (!canvas || !window.fabric) return;
        const text = new window.fabric.IText('Double click to edit', {
            left: 400,
            top: 300,
            fontFamily: 'Inter',
            fontSize: 52,
            fontWeight: 600,
            fill: '#000000',
            charSpacing: 0,
            editable: true,
            selectionColor: textSelectionTheme.highlight,
            editorRole: 'user-text',
            name: 'user-text',
            userCreated: true,
        });
        centerNewObject(text);
        activateToolbar('btnText');
        activateTab('text');
    }

    function addShape(type) {
        if (!canvas || !window.fabric) return;
        const hadBoardFinishTarget = Boolean(
            getCurrentBoardFinishTarget({ allowSelected: false }),
        );
        const fill = rgbaFromHex(
            document.getElementById('fillColor').value,
            Number(document.getElementById('fillOpacity').value || 100),
        );
        const stroke = rgbaFromHex(
            document.getElementById('strokeColor').value,
            Number(document.getElementById('strokeOpacity').value || 100),
        );
        const strokeWidth = Number(
            document.getElementById('strokeWidth').value || 0,
        );
        const radius = Number(
            document.getElementById('shapeRadius').value || 0,
        );
        let obj = null;

        if (type === 'rect')
            obj = new window.fabric.Rect({
                width: 260,
                height: 160,
                fill,
                stroke,
                strokeWidth,
                rx: radius,
                ry: radius,
                editorRole: 'user-shape',
                name: 'user-shape-rect',
                userCreated: true,
            });
        if (type === 'circle')
            obj = new window.fabric.Circle({
                radius: 90,
                fill,
                stroke,
                strokeWidth,
                editorRole: 'user-shape',
                name: 'user-shape-circle',
                userCreated: true,
            });
        if (type === 'triangle')
            obj = new window.fabric.Triangle({
                width: 200,
                height: 180,
                fill,
                stroke,
                strokeWidth,
                editorRole: 'user-shape',
                name: 'user-shape-triangle',
                userCreated: true,
            });
        if (type === 'trapezoid')
            obj = new window.fabric.Polygon(
                [
                    { x: 50, y: 0 },
                    { x: 210, y: 0 },
                    { x: 260, y: 180 },
                    { x: 0, y: 180 },
                ],
                {
                    fill,
                    stroke,
                    strokeWidth,
                    editorRole: 'user-shape',
                    name: 'user-shape-trapezoid',
                    userCreated: true,
                },
            );
        if (type === 'gable-panel')
            obj = new window.fabric.Path(
                getGablePanelPath(260, 220),
                {
                    fill,
                    stroke,
                    strokeWidth,
                    editorRole: 'user-shape',
                    name: 'user-shape-gable-panel',
                    userCreated: true,
                },
            );
        if (type === 'hill-panel')
            obj = new window.fabric.Path(
                getHillPanelPath(260, 220),
                {
                    fill,
                    stroke,
                    strokeWidth,
                    editorRole: 'user-shape',
                    name: 'user-shape-hill-panel',
                    userCreated: true,
                },
            );
        if (type === 'line')
            obj = createDividerLineObject({
                orientation: 'vertical',
                length: 220,
                stroke,
                strokeWidth: Math.max(1, strokeWidth || 4),
                name: 'user-line',
                userCreated: true,
            });
        if (type === 'modular-shape')
            obj = createModularShape(fill, stroke, strokeWidth);

        if (obj && isFillableObject(obj)) {
            applyObjectFillConfig(
                obj,
                {
                    mode: 'solid',
                    solidColor: hexFromColor(fill),
                    solidOpacity: alphaFromColor(fill),
                },
                {
                    silent: true,
                    followFinishAppearance: false,
                },
            );
        }

        centerNewObject(obj);
        if (
            obj &&
            ['rect', 'gable-panel', 'hill-panel', 'modular-shape'].includes(type) &&
            !hadBoardFinishTarget
        ) {
            registerBoardFinishTarget(obj, {
                source: 'shape-added',
                save: true,
                render: true,
            });
        }
        activateToolbar('btnShapes');
        activateTab('shape');
    }

    function isFabricTextObject(object) {
        return Boolean(
            object &&
            ['i-text', 'textbox', 'text'].includes(String(object.type || '')),
        );
    }

    function applyTextColorToObject(object, fill) {
        if (!object) return false;

        if (
            ['activeSelection', 'group'].includes(String(object.type || '')) &&
            typeof object.getObjects === 'function'
        ) {
            return object
                .getObjects()
                .filter(Boolean)
                .reduce(
                    (changed, child) => applyTextColorToObject(child, fill) || changed,
                    false,
                );
        }

        if (!isFabricTextObject(object)) {
            return false;
        }

        const previousFill = String(object.fill || '');
        object.set('fill', fill);

        if (object.isEditing && typeof object.setSelectionStyles === 'function') {
            object.setSelectionStyles({ fill });
        }

        if (object.styles && typeof object.styles === 'object') {
            Object.values(object.styles).forEach((lineStyles) => {
                if (!lineStyles || typeof lineStyles !== 'object') return;
                Object.values(lineStyles).forEach((charStyle) => {
                    if (charStyle && typeof charStyle === 'object') {
                        charStyle.fill = fill;
                    }
                });
            });
        }

        refreshTextObjectLayout(object);
        updateObjectCoords(object);

        return previousFill !== String(object.fill || '') || Boolean(object.styles);
    }

    function applyColorToTarget(targetId, hex, opacity = null) {
        const color = normalizeHex(hex);
        if (!color) return;

        if (String(targetId).startsWith('gradient-stop:')) {
            const stopIndex = Number(targetId.split(':')[1]);
            const panel =
                advancedFillControlsRoot?.isConnected
                    ? advancedFillControlsRoot
                    : document.getElementById('advancedFillControls');
            const stopRows = Array.from(
                panel?.querySelectorAll('[data-stop-row]') || [],
            );
            const stopRow = stopRows[stopIndex];
            if (!stopRow) return;

            const stopField = stopRow.querySelector('[data-stop-color]');
            const stopPreview = stopRow.querySelector(
                '[data-stop-color-preview]',
            );

            if (stopField) {
                stopField.value = color;
            }
            if (stopPreview) {
                stopPreview.style.background = color;
            }

            applyAdvancedFillFromPanel({ save: false });
            return;
        }

        if (String(targetId).startsWith('guide:')) {
            const guideId = targetId.split(':')[1];
            if (guideManager) {
                guideManager.updateGuide(guideId, { color });
            }
            return;
        }

        const targetField = document.getElementById(targetId);
        if (targetField) targetField.value = color;
        setSwatch(targetId, color);

        if (targetId === 'controlColor') {
            applySelectionControlTheme({
                cornerColor: color,
                cornerStrokeColor: getContrastHex(color),
            });
            return;
        }

        if (targetId === 'controlBorderColor') {
            applySelectionControlTheme(
                { borderColor: color },
                { silent: false },
            );
            return;
        }

        if (targetId === 'horizontalGuideColor') {
            guideTheme.horizontal =
                normalizeHex(color) || guideTheme.horizontal;
            syncGuideInputs();
            if (guideManager) guideManager.refresh();
            return;
        }

        if (targetId === 'verticalGuideColor') {
            guideTheme.vertical = normalizeHex(color) || guideTheme.vertical;
            syncGuideInputs();
            if (guideManager) guideManager.refresh();
            return;
        }

        if (!canvas) return;
        const selectedObjects = getSelectedCanvasObjects();
        const opacityValue =
            opacity !== null
                ? Number(opacity)
                : Number(
                    document.getElementById(targetId + 'Opacity')?.value ||
                    100,
                );
        const rgba = rgbaFromHex(color, clamp(opacityValue, 0, 100));

        const opField = document.getElementById(targetId + 'Opacity');
        if (opField && opacity !== null)
            opField.value = clamp(opacityValue, 0, 100);

        if (targetId === 'canvasBg') {
            canvas.setBackgroundColor(rgba, canvas.renderAll.bind(canvas));
            saveState();
            return;
        }

        if (!selectedObjects.length) return;

        let changed = false;
        selectedObjects.forEach((obj) => {
            if (targetId === 'textColor') {
                changed = applyTextColorToObject(obj, rgba) || changed;
            }
            if (targetId === 'fillColor' && isFillableObject(obj)) {
                applyObjectFillConfig(
                    obj,
                    {
                        mode: 'solid',
                        solidColor: color,
                        solidOpacity: clamp(opacityValue, 0, 100),
                    },
                    {
                        silent: true,
                        markUserCustomized: isEditableBoardBackgroundObject(obj),
                    },
                );
                changed = true;
            }
            if (
                targetId === 'strokeColor' &&
                (isFillableObject(obj) || ['line'].includes(obj.type))
            ) {
                obj.set('stroke', rgba);
                updateObjectCoords(obj);
                changed = true;
            }
        });

        if (!changed) return;

        syncAdvancedFillPanel(
            getSelectionPrimaryObject((object) => isFillableObject(object)),
        );
        canvas.requestRenderAll();
        saveState();
        updateSelectionUI();
    }

    function hexToRgb(hex) {
        const value = normalizeHex(hex) || '#000000';
        return {
            r: parseInt(value.slice(1, 3), 16),
            g: parseInt(value.slice(3, 5), 16),
            b: parseInt(value.slice(5, 7), 16),
        };
    }

    function rgbToHsv(r, g, b) {
        r /= 255;
        g /= 255;
        b /= 255;
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const d = max - min;
        let h = 0;
        const s = max === 0 ? 0 : d / max;
        const v = max;

        if (d !== 0) {
            switch (max) {
                case r:
                    h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
                    break;
                case g:
                    h = ((b - r) / d + 2) * 60;
                    break;
                default:
                    h = ((r - g) / d + 4) * 60;
                    break;
            }
        }

        return { h, s: s * 100, v: v * 100 };
    }

    function hsvToRgb(h, s, v) {
        const sat = clamp(s, 0, 100) / 100;
        const val = clamp(v, 0, 100) / 100;
        const c = val * sat;
        const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
        const m = val - c;
        let r = 0,
            g = 0,
            b = 0;

        if (h >= 0 && h < 60) {
            r = c;
            g = x;
        } else if (h < 120) {
            r = x;
            g = c;
        } else if (h < 180) {
            g = c;
            b = x;
        } else if (h < 240) {
            g = x;
            b = c;
        } else if (h < 300) {
            r = x;
            b = c;
        } else {
            r = c;
            b = x;
        }

        return {
            r: Math.round((r + m) * 255),
            g: Math.round((g + m) * 255),
            b: Math.round((b + m) * 255),
        };
    }

    function hsvToHex(h, s, v) {
        const { r, g, b } = hsvToRgb((h + 360) % 360, s, v);
        return (
            '#' +
            [r, g, b]
                .map((value) => value.toString(16).padStart(2, '0'))
                .join('')
                .toUpperCase()
        );
    }

    function syncPickerVisuals() {
        const hueHex = hsvToHex(pickerState.h, 100, 100);
        const target = document.getElementById('pickerTarget');
        const hue = document.getElementById('pickerHue');
        const gradient = document.getElementById('pickerGradient');
        if (!target || !hue || !gradient) return;
        gradient.style.background = `linear-gradient(to top, #000 0%, transparent 100%), linear-gradient(to right, #fff 0%, ${hueHex} 100%)`;
        hue.value = Math.round(pickerState.h);
        target.style.left = pickerState.s + '%';
        target.style.top = 100 - pickerState.v + '%';
    }

    function syncPickerFromHex(hex) {
        const { r, g, b } = hexToRgb(hex);
        const hsv = rgbToHsv(r, g, b);
        pickerState.h = hsv.h;
        pickerState.s = hsv.s;
        pickerState.v = hsv.v;
        syncPickerVisuals();
    }

    function samplePickerPoint(clientX, clientY) {
        const gradient = document.getElementById('pickerGradient');
        if (!gradient) return;
        const rect = gradient.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = clamp(clientX - rect.left, 0, rect.width);
        const y = clamp(clientY - rect.top, 0, rect.height);
        pickerState.s = clamp((x / rect.width) * 100, 0, 100);
        pickerState.v = clamp(100 - (y / rect.height) * 100, 0, 100);
        syncPickerVisuals();
        applyPickedColor(hsvToHex(pickerState.h, pickerState.s, pickerState.v));
    }

    function positionPicker(anchorEl = activePickerAnchor) {
        if (!picker || !anchorEl || picker.style.display !== 'block') return;

        const margin = 12;
        const gap = 10;
        const rect = anchorEl.getBoundingClientRect();

        picker.style.visibility = 'hidden';
        picker.style.maxHeight = `calc(100vh - ${margin * 2}px)`;
        const pickerWidth = picker.offsetWidth;
        const pickerHeight = Math.min(
            picker.offsetHeight,
            window.innerHeight - margin * 2,
        );

        const spaceBelow = window.innerHeight - rect.bottom - gap - margin;
        const spaceAbove = rect.top - gap - margin;

        let top = rect.bottom + gap;
        if (spaceBelow < pickerHeight && spaceAbove > spaceBelow) {
            top = rect.top - pickerHeight - gap;
        }

        let left = rect.left;
        if (left + pickerWidth > window.innerWidth - margin) {
            left = rect.right - pickerWidth;
        }

        top = clamp(
            top,
            margin,
            Math.max(margin, window.innerHeight - pickerHeight - margin),
        );
        left = clamp(
            left,
            margin,
            Math.max(margin, window.innerWidth - pickerWidth - margin),
        );

        picker.style.top = `${top}px`;
        picker.style.left = `${left}px`;
        picker.style.visibility = 'visible';
    }

    function openPicker(anchorEl, targetId) {
        if (!picker || !pickerHex || !pickerOpacity || !pickerOpacityText || !nativeColorInput) {
            return;
        }
        activeColorField = targetId;
        activePickerAnchor = anchorEl;
        let hex = '#000000';
        let op = 100;

        if (String(targetId).startsWith('guide:')) {
            const guideId = targetId.split(':')[1];
            const guideState =
                guideManager && typeof guideManager.getState === 'function'
                    ? guideManager.getState()
                    : null;
            const guide = guideState?.guides?.find(
                (item) => item.id === guideId,
            );
            hex = normalizeHex(guide?.color || '#000000') || '#000000';
        } else if (String(targetId).startsWith('gradient-stop:')) {
            const stopIndex = Number(targetId.split(':')[1]);
            const panel =
                advancedFillControlsRoot?.isConnected
                    ? advancedFillControlsRoot
                    : document.getElementById('advancedFillControls');
            const stopRows = Array.from(
                panel?.querySelectorAll('[data-stop-row]') || [],
            );
            const stopRow = stopRows[stopIndex];
            const stopField = stopRow?.querySelector('[data-stop-color]');
            hex = normalizeHex(stopField?.value || '#000000') || '#000000';
        } else {
            const field = document.getElementById(targetId);
            const opacityField = document.getElementById(targetId + 'Opacity');
            hex = normalizeHex(field?.value || '#000000') || '#000000';
            op = Number(opacityField?.value || 100);
        }
        pickerHex.value = hex;
        pickerOpacity.value = op;
        pickerOpacityText.value = op;
        nativeColorInput.value = hex;
        syncPickerFromHex(hex);

        picker.style.display = 'block';
        positionPicker(anchorEl);
    }

    function closePicker() {
        if (!picker) {
            pickerState.dragging = false;
            activeColorField = null;
            activePickerAnchor = null;
            return;
        }
        picker.style.display = 'none';
        picker.style.visibility = 'visible';
        pickerState.dragging = false;
        activeColorField = null;
        activePickerAnchor = null;
    }

    function applyPickedColor(color) {
        if (!activeColorField || !pickerHex || !nativeColorInput || !pickerOpacity) return;
        const normalized = normalizeHex(color) || color;
        pickerHex.value = normalized;
        nativeColorInput.value = normalized;
        applyColorToTarget(activeColorField, normalized, pickerOpacity.value);
    }

    function resolveImageSource(candidates) {
        const urls = Array.isArray(candidates)
            ? candidates.filter(Boolean)
            : [candidates].filter(Boolean);
        return new Promise((resolve, reject) => {
            const tryNext = (index) => {
                if (index >= urls.length) {
                    reject(new Error('No valid image source found.'));
                    return;
                }
                const testImage = new Image();
                testImage.onload = () => resolve(urls[index]);
                testImage.onerror = () => tryNext(index + 1);
                testImage.src = urls[index];
            };
            tryNext(0);
        });
    }

    function preloadImageElement(url) {
        return new Promise((resolve, reject) => {
            const image = new Image();
            const resolvedUrl = new URL(String(url), window.location.href);
            const isCrossOrigin = resolvedUrl.origin !== window.location.origin;
            if (!String(url).startsWith('data:') && isCrossOrigin) {
                image.crossOrigin = 'anonymous';
            }
            image.onload = () => resolve(image);
            image.onerror = () =>
                reject(new Error('The selected image could not be loaded.'));
            image.src = url;
        });
    }

    async function detectUploadedLogoRole(source) {
        const image = await preloadImageElement(source);
        const sampleCanvas = document.createElement('canvas');
        const maxDimension = 48;
        const scale = Math.min(
            maxDimension / Math.max(1, image.naturalWidth || image.width || 1),
            maxDimension /
            Math.max(1, image.naturalHeight || image.height || 1),
            1,
        );
        const width = Math.max(
            1,
            Math.round((image.naturalWidth || image.width || 1) * scale),
        );
        const height = Math.max(
            1,
            Math.round((image.naturalHeight || image.height || 1) * scale),
        );
        sampleCanvas.width = width;
        sampleCanvas.height = height;

        const context = sampleCanvas.getContext('2d', {
            willReadFrequently: true,
        });
        if (!context) {
            return 'printed-logo';
        }

        context.drawImage(image, 0, 0, width, height);
        const { data } = context.getImageData(0, 0, width, height);
        const hueBuckets = new Set();
        let opaquePixels = 0;

        for (let index = 0; index < data.length; index += 16) {
            const alpha = data[index + 3];
            if (alpha < 24) continue;

            const red = data[index];
            const green = data[index + 1];
            const blue = data[index + 2];
            const max = Math.max(red, green, blue);
            const min = Math.min(red, green, blue);
            const delta = max - min;
            const saturation = max === 0 ? 0 : delta / max;

            opaquePixels += 1;

            if (saturation < 0.14 || delta < 12) {
                continue;
            }

            let hue = 0;
            if (max === red) {
                hue = ((green - blue) / Math.max(delta, 1)) % 6;
            } else if (max === green) {
                hue = (blue - red) / Math.max(delta, 1) + 2;
            } else {
                hue = (red - green) / Math.max(delta, 1) + 4;
            }

            hueBuckets.add(Math.round(((hue * 60 + 360) % 360) / 24));

            if (hueBuckets.size > 1) {
                return 'printed-logo';
            }
        }

        return opaquePixels > 0 ? 'vinyl-logo' : 'printed-logo';
    }

    async function confirmEditorAction(options) {
        if (!window.Swal) {
            return window.confirm(
                options.text || options.title || 'Are you sure?',
            );
        }

        const result = await window.Swal.fire({
            title: options.title || 'Please confirm',
            text: options.text || '',
            icon: options.icon || 'warning',
            showCancelButton: true,
            confirmButtonText: options.confirmButtonText || 'Continue',
            cancelButtonText: options.cancelButtonText || 'Cancel',
            reverseButtons: true,
            background: document.documentElement.classList.contains('dark')
                ? '#162623'
                : '#ffffff',
            color: document.documentElement.classList.contains('dark')
                ? '#e8f7ef'
                : '#23262f',
            confirmButtonColor: options.confirmButtonColor || '#50c299',
            cancelButtonColor: options.cancelButtonColor || '#8d8f95',
        });

        return result.isConfirmed;
    }

    async function promptForDocumentDetails(defaultValues = {}) {
        const defaults = {
            name: defaultValues.name || '',
            description: defaultValues.description || '',
        };

        if (!window.Swal) {
            const fallbackValue = window.prompt(
                isTemplateMode ? 'Template name' : 'Slide name',
                defaults.name,
            );
            return {
                confirmed: Boolean(fallbackValue && fallbackValue.trim()),
                name: fallbackValue ? fallbackValue.trim() : '',
                description: defaults.description,
            };
        }

        const entityLabel = isTemplateMode ? 'template' : 'slide';
        const result = await window.Swal.fire({
            title: isTemplateMode ? 'Save this template' : 'Name this slide',
            html: `
                <div style="display:grid;gap:14px;text-align:left;">
                    <div>
                        <label for="editorEntityName" style="display:block;margin-bottom:6px;font-size:0.9rem;font-weight:600;">${isTemplateMode ? 'Template name' : 'Slide name'}</label>
                        <input id="editorEntityName" class="swal2-input" style="margin:0;width:100%;" placeholder="${isTemplateMode ? 'Enter template name' : 'Enter slide name'}" value="${String(defaults.name).replace(/"/g, '&quot;')}">
                    </div>
                    ${
                isTemplateMode
                    ? `
                        <div>
                            <label for="editorEntityDescription" style="display:block;margin-bottom:6px;font-size:0.9rem;font-weight:600;">Description</label>
                            <textarea id="editorEntityDescription" class="swal2-textarea" style="margin:0;width:100%;min-height:120px;" placeholder="Optional notes about this template">${String(defaults.description || '').replace(/</g, '&lt;')}</textarea>
                        </div>
                    `
                    : ''
            }
                </div>
            `,
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: isTemplateMode ? 'Save template' : 'Continue',
            cancelButtonText: 'Cancel',
            reverseButtons: true,
            focusConfirm: false,
            background: document.documentElement.classList.contains('dark')
                ? '#162623'
                : '#ffffff',
            color: document.documentElement.classList.contains('dark')
                ? '#e8f7ef'
                : '#23262f',
            confirmButtonColor: '#50c299',
            cancelButtonColor: '#8d8f95',
            preConfirm: () => {
                const nameField = document.getElementById('editorEntityName');
                const descriptionField = document.getElementById(
                    'editorEntityDescription',
                );
                const name = nameField
                    ? String(nameField.value || '').trim()
                    : '';
                const description = descriptionField
                    ? String(descriptionField.value || '').trim()
                    : '';

                if (!name) {
                    window.Swal.showValidationMessage(
                        `Please enter a ${entityLabel} name.`,
                    );
                    return false;
                }

                return { name, description };
            },
        });

        return {
            confirmed: result.isConfirmed,
            name: result.value ? String(result.value.name || '').trim() : '',
            description: result.value
                ? String(result.value.description || '').trim()
                : '',
        };
    }

    function updateImagePreview(url) {
        const preview = document.getElementById('previewImg');
        if (preview && url) preview.src = url;
    }

    function loadImageFromCandidates(candidates, label = 'stock image') {
        resolveImageSource(candidates)
            .then(async (resolvedUrl) => {
                const editorRole = await detectUploadedLogoRole(resolvedUrl);
                await loadImageFromData(resolvedUrl, {
                    editorRole,
                    name:
                        editorRole === 'vinyl-logo'
                            ? 'vinyl-logo'
                            : 'printed-logo',
                });
                updateImagePreview(resolvedUrl);
                showStatus(`${label} added to canvas.`, 'success');
            })
            .catch(() => {
                showStatus(
                    `Unable to load ${label}. Check the images folder and file names.`,
                    'error',
                );
            });
    }

    function renderStockImageLibrary() {
        const stockGrid = document.getElementById('stockGrid');
        if (!stockGrid) return;
        stockGrid.innerHTML = '';

        getAvailableStockImages().forEach((item) => {
            const card = document.createElement('button');
            card.type = 'button';
            card.className = 'stock-card';
            card.title = item.label;

            const thumb = document.createElement('img');
            thumb.className = 'stock-thumb';
            thumb.alt = item.label;
            thumb.loading = 'lazy';
            let candidateIndex = 0;
            thumb.src = item.candidates[candidateIndex];
            thumb.onerror = () => {
                candidateIndex += 1;
                if (candidateIndex < item.candidates.length) {
                    thumb.src = item.candidates[candidateIndex];
                    return;
                }
                thumb.onerror = null;
                thumb.removeAttribute('src');
                thumb.alt = `${item.label} missing`;
                thumb.classList.add('stock-thumb-missing');
                thumb.replaceWith(
                    Object.assign(document.createElement('div'), {
                        className: 'stock-thumb stock-thumb-missing',
                        textContent: 'Missing image',
                    }),
                );
            };

            const label = document.createElement('span');
            label.className = 'stock-card-label';
            label.textContent = item.label;

            card.appendChild(thumb);
            card.appendChild(label);
            card.addEventListener('click', () =>
                loadImageFromCandidates(item.candidates, item.label),
            );
            stockGrid.appendChild(card);
        });
    }

    function toggleStockLibrary(forceOpen = null) {
        const stockLibrary = document.getElementById('stockLibrary');
        const toggleButton = document.getElementById('toggleStockBtn');
        if (!stockLibrary || !toggleButton) return;
        const shouldOpen =
            typeof forceOpen === 'boolean'
                ? forceOpen
                : stockLibrary.classList.contains('hidden');
        stockLibrary.classList.toggle('hidden', !shouldOpen);
        toggleButton.classList.toggle('active', shouldOpen);
        toggleButton.setAttribute(
            'aria-expanded',
            shouldOpen ? 'true' : 'false',
        );
        if (shouldOpen) renderStockImageLibrary();
    }

    function loadImageFromData(url, options = {}) {
        if (!window.fabric)
            return Promise.reject(new Error('Fabric is not available.'));

        return preloadImageElement(url).then((sourceImage) => {
            if (!canvas) {
                throw new Error('Canvas is not available.');
            }

            const sourceWidth =
                sourceImage.naturalWidth || sourceImage.width || 1;
            const sourceHeight =
                sourceImage.naturalHeight || sourceImage.height || 1;

            if (!sourceWidth || !sourceHeight) {
                throw new Error('The selected image has invalid dimensions.');
            }

            const img = new window.fabric.Image(sourceImage, {
                originX: 'left',
                originY: 'top',
            });

            const maxWidth = canvas.width * 0.68;
            const maxHeight = canvas.height * 0.68;
            const minWidth = Math.min(canvas.width * 0.38, 760);
            const minHeight = Math.min(canvas.height * 0.32, 460);
            const fitScale = Math.min(
                maxWidth / sourceWidth,
                maxHeight / sourceHeight,
            );
            const visibleScale = Math.max(
                minWidth / sourceWidth,
                minHeight / sourceHeight,
            );
            const scale = Math.max(
                Math.min(fitScale, 8),
                Math.min(visibleScale, 8),
                0.35,
            );

            img.set({
                scaleX: scale,
                scaleY: scale,
                editorRole:
                    options.editorRole || img.editorRole || 'user-image',
                name: options.name || img.name || 'user-image',
                userCreated: options.userCreated !== false,
            });

            applySelectionControlThemeToObject(img);
            canvas.add(img);
            canvas.centerObject(img);
            img.setCoords();

            const rect = img.getBoundingRect(true, true);
            const minVisibleWidth = 300;
            const minVisibleHeight = 220;
            const growFactor = Math.max(
                rect.width > 0 ? minVisibleWidth / rect.width : 1,
                rect.height > 0 ? minVisibleHeight / rect.height : 1,
                1,
            );

            if (growFactor > 1.02) {
                img.scaleX *= growFactor;
                img.scaleY *= growFactor;
                canvas.centerObject(img);
                img.setCoords();
            }

            canvas.setActiveObject(img);
            updateObjectCoords(img);
            saveState();
            updateSelectionUI();
            document.getElementById('previewImg').src = url;
            activateToolbar('btnImage');
            activateTab('image');

            return img;
        });
    }

    function applyImageFilters() {
        const obj = getActiveObject();
        if (!obj || obj.type !== 'image' || !window.fabric) return;
        const brightness = Number(
            document.getElementById('brightness').value || 0,
        );
        const contrast = Number(document.getElementById('contrast').value || 0);
        const saturation = Number(
            document.getElementById('saturation').value || 0,
        );
        const blur = Number(document.getElementById('blur').value || 0);

        obj.filters = [
            new window.fabric.Image.filters.Brightness({
                brightness: brightness / 100,
            }),
            new window.fabric.Image.filters.Contrast({
                contrast: contrast / 100,
            }),
            new window.fabric.Image.filters.Saturation({
                saturation: saturation / 100,
            }),
            new window.fabric.Image.filters.Blur({
                blur: blur / 10,
            }),
        ];
        obj.applyFilters();
        ['brightness', 'contrast', 'saturation', 'blur'].forEach((id) => {
            const label = document.getElementById(id + 'Val');
            if (label) label.textContent = document.getElementById(id).value;
        });
        canvas.requestRenderAll();
    }

    function updateActiveObject(prop, value) {
        const textOnlyProps = new Set([
            'fontFamily',
            'fontWeight',
            'fontSize',
            'charSpacing',
            'textAlign',
            'fontStyle',
            'underline',
        ]);

        forEachSelectedCanvasObject((obj) => {
            if (textOnlyProps.has(prop) && !isEditableTextObject(obj)) {
                return false;
            }
            obj.set(prop, value);
            refreshTextObjectLayout(obj);
            updateObjectCoords(obj);
            return true;
        });
    }

    function handleFontSizeInput(value) {
        const nextValue = Number(value || 0);
        if (!Number.isFinite(nextValue) || nextValue <= 0) return;
        updateActiveObject('fontSize', nextValue);
    }

    function resizeActiveObject(kind, value) {
        const val = Number(value || 0);
        if (!val) return;

        forEachSelectedCanvasObject((obj) => {
            if (!obj || !obj.width || !obj.height) return false;
            if (kind === 'w') obj.scaleX = val / obj.width;
            if (kind === 'h') obj.scaleY = val / obj.height;
            if (obj.type === 'image') {
                normalizeObjectIntoVisibleBounds(obj);
            }
            updateObjectCoords(obj);
            return true;
        });
    }

    function deleteActiveObject() {
        if (!canvas) return;
        const selectedObjects = getSelectedCanvasObjects();
        if (!selectedObjects.length) return;

        selectedObjects.forEach((obj) => {
            canvas.remove(obj);
        });
        canvas.discardActiveObject();
        canvas.requestRenderAll();
        saveState();
        updateSelectionUI();
    }

    function duplicateActiveObject() {
        if (!canvas || !window.fabric) return;
        const selectedObjects = getSelectedCanvasObjects();
        if (!selectedObjects.length) return;

        const clones = [];
        let pending = selectedObjects.length;

        selectedObjects.forEach((obj) => {
            obj.clone((cloned) => {
                markDuplicatedObjectAsUserCreated(cloned);
                cloned.set({
                    left: (obj.left || 0) + 40,
                    top: (obj.top || 0) + 40,
                });
                canvas.add(cloned);
                updateObjectCoords(cloned);
                clones.push(cloned);
                pending -= 1;

                if (pending === 0) {
                    if (clones.length === 1) {
                        canvas.setActiveObject(clones[0]);
                    } else {
                        const selection = new window.fabric.ActiveSelection(clones, {
                            canvas,
                        });
                        canvas.setActiveObject(selection);
                    }
                    canvas.requestRenderAll();
                    saveState();
                    updateSelectionUI();
                }
            });
        });
    }

    function alignObject(mode) {
        if (!canvas) return;
        const selectedObjects = getSelectedCanvasObjects();
        if (!selectedObjects.length) return;

        const boardBounds = getBoardRenderBounds() || {
            left: 0,
            top: 0,
            width: Number(canvas.width || 0),
            height: Number(canvas.height || 0),
        };
        const activeObject = getActiveObject();
        const alignmentTarget =
            activeObject &&
            activeObject.type === 'activeSelection' &&
            typeof activeObject.getBoundingRect === 'function'
                ? activeObject.getBoundingRect(true, true)
                : selectedObjects[0]?.getBoundingRect?.(true, true) ||
                  (selectedObjects[0]
                      ? {
                          left: Number(selectedObjects[0].left || 0),
                          top: Number(selectedObjects[0].top || 0),
                          width: selectedObjects[0].getScaledWidth(),
                          height: selectedObjects[0].getScaledHeight(),
                      }
                      : null);

        if (!alignmentTarget) return;

        const targetRect = {
            left: alignmentTarget.left,
            top: alignmentTarget.top,
        };

        if (mode === 'left') targetRect.left = boardBounds.left;
        if (mode === 'right') targetRect.left = boardBounds.left + boardBounds.width - alignmentTarget.width;
        if (mode === 'top') targetRect.top = boardBounds.top;
        if (mode === 'bottom') targetRect.top = boardBounds.top + boardBounds.height - alignmentTarget.height;
        if (mode === 'centerX') targetRect.left = boardBounds.left + (boardBounds.width - alignmentTarget.width) / 2;
        if (mode === 'centerY') targetRect.top = boardBounds.top + (boardBounds.height - alignmentTarget.height) / 2;

        const deltaX = targetRect.left - alignmentTarget.left;
        const deltaY = targetRect.top - alignmentTarget.top;

        forEachSelectedCanvasObject((obj) => {
            if (deltaX) obj.left = (obj.left || 0) + deltaX;
            if (deltaY) obj.top = (obj.top || 0) + deltaY;
            updateObjectCoords(obj);
            return true;
        });
        canvas.requestRenderAll();
        saveState();
        updateSelectionUI();
    }

    function fitContent() {
        if (!canvas) return;
        const objects = canvas.getObjects();
        if (!objects.length || !window.fabric) return;
        const selection = new window.fabric.ActiveSelection(objects, {
            canvas,
        });
        const bounds = selection.getBoundingRect();
        if (!bounds.width || !bounds.height) return;
        const margin = 80;
        const scale = Math.min(
            (canvas.width - margin * 2) / bounds.width,
            (canvas.height - margin * 2) / bounds.height,
            1,
        );
        objects.forEach((obj) => {
            obj.scaleX *= scale;
            obj.scaleY *= scale;
            obj.left = (obj.left - bounds.left) * scale + margin;
            obj.top = (obj.top - bounds.top) * scale + margin;
            obj.setCoords();
        });
        canvas.discardActiveObject();
        canvas.requestRenderAll();
        saveState();
    }

    async function resetCanvas() {
        if (!canvas) return;
        const confirmed = await confirmEditorAction({
            title: 'Reset editor?',
            text: 'This will remove all objects from the current canvas.',
            confirmButtonText: 'Reset canvas',
            cancelButtonText: 'Keep editing',
            icon: 'warning',
        });
        if (!confirmed) return;
        canvas.clear();
        canvas.setBackgroundColor('#ffffff', canvas.renderAll.bind(canvas));
        syncCanvasBackgroundField();
        saveState();
        showStatus('Canvas reset successfully.', 'success');
    }

    function setFrameRatio(value) {
        if (!canvas) return;
        let w = 1920,
            h = 1080;
        if (value === 'custom') {
            w = Number(document.getElementById('frameW').value || 1920);
            h = Number(document.getElementById('frameH').value || 1080);
        }
        if (value === '4:3') {
            w = 1600;
            h = 1200;
        }
        if (value === '1:1') {
            w = 1200;
            h = 1200;
        }
        if (value === '9:16') {
            w = 1080;
            h = 1920;
        }
        canvas.setDimensions({
            width: w,
            height: h,
        });
        document.getElementById('frameW').value = w;
        document.getElementById('frameH').value = h;
        canvas.requestRenderAll();
        fitCanvasToViewport();
        saveState();
    }

    function renderTemplateSidebar() {
        const grid = document.getElementById('templateGrid');
        if (!grid) return;
        const templatesByStyle = new Map();
        getAvailableTemplates().forEach((template) => {
            if (
                honourBoardPricingState.boardTypeKey &&
                template.boardTypeKey !== honourBoardPricingState.boardTypeKey
            ) {
                return;
            }

            const key = `${template.boardTypeKey}::${template.boardStyleKey}`;
            const existing = templatesByStyle.get(key);
            const templateSize = normalizeBoardSizeKey(template.boardSizeKey);
            const activeSize = normalizeBoardSizeKey(
                honourBoardPricingState.sizeKey,
            );
            const templateScore =
                templateSize === activeSize ? 3 : templateSize === null ? 2 : 1;
            const existingSize = existing
                ? normalizeBoardSizeKey(existing.boardSizeKey)
                : null;
            const existingScore =
                existingSize === activeSize ? 3 : existingSize === null ? 2 : 1;

            if (!existing || templateScore > existingScore) {
                templatesByStyle.set(key, template);
            }
        });
        const templates = Array.from(templatesByStyle.values());
        grid.innerHTML = '';

        if (!templates.length) {
            const emptyState = document.createElement('div');
            emptyState.style.padding = '12px';
            emptyState.innerHTML = `
                <div style="border:1px dashed rgba(255,255,255,0.25);border-radius:18px;background:rgba(255,255,255,0.06);padding:16px;color:#ffffff;">
                    <h4 style="margin:0 0 8px;font-size:14px;font-weight:700;">${editorConfig.templateLibraryUrl ? 'Loading templates…' : 'No templates available'}</h4>
                    <p style="margin:0;font-size:12px;line-height:1.5;color:rgba(255,255,255,0.72);">${editorConfig.templateLibraryUrl ? 'We are refreshing the board library. Your saved template cards will appear here once the list is ready.' : 'No matching templates were found for the current board selection.'}</p>
                </div>
            `;
            grid.appendChild(emptyState);

            const addBtn = document.getElementById('addTemplate');
            if (addBtn) {
                delete addBtn.dataset.defaultTemplateId;
            }

            return;
        }

        templates.forEach((template, index) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className =
                'template-card' +
                (template.id === activeTemplateId ? ' active' : '');
            button.dataset.templateId = template.id;
            button.innerHTML = `
                <span class="template-card-thumb"><img src="${template.thumbnail}" alt="${template.name}"></span>
                    <span class="template-card-body">
                        <span class="template-card-title">${template.name}</span>
                    <span class="template-card-meta">${String(template.category || 'template').replace('-', ' ')}</span>
                </span>`;
            button.addEventListener('click', () => loadTemplate(template));
            grid.appendChild(button);
        });

        const first = templates[0] || getAvailableTemplates()[0];
        const addBtn = document.getElementById('addTemplate');
        if (addBtn && first) {
            addBtn.dataset.defaultTemplateId = first.id;
        }
    }

    function clearCanvasBeforeTemplateLoad() {
        if (!canvas) return;
        stopAnimationPreview(true);
        canvas.discardActiveObject();
        canvas.clear();
        canvas.setBackgroundColor('#ffffff', canvas.renderAll.bind(canvas));
    }

    async function loadTemplate(templateRef, options = {}) {
        if (!canvas || !window.fabric) return;
        const template =
            typeof templateRef === 'string'
                ? getAvailableTemplates().find((item) => item.id === templateRef)
                : templateRef;
        if (!template || typeof template.getCanvasJSON !== 'function') return;

        // Suppress routine template-loading toast; it is noisy and obvious.
        activeTemplateId = template.id;
        honourBoardPricingState.templateId = template.id;
        honourBoardPricingState.boardTypeKey =
            template.boardTypeKey || honourBoardPricingState.boardTypeKey;
        honourBoardPricingState.boardStyleKey =
            template.boardStyleKey || honourBoardPricingState.boardStyleKey;
        honourBoardPricingState.sizeKey =
            template.boardSizeKey || honourBoardPricingState.sizeKey;
        const templateLevelFinishKey = detectBoardFinishFromTemplateMeta(template);
        if (templateLevelFinishKey && templateLevelFinishKey !== 'light-oak') {
            honourBoardPricingState.finishKey = templateLevelFinishKey;
            honourBoardPricingState.selectedFinishKey = templateLevelFinishKey;
        }
        const shouldUseCurrentTemplatePayload = Boolean(
            isTemplateMode &&
            currentPublishedTemplate &&
            currentPublishedTemplate.template_payload &&
            (
                currentPublishedTemplate.id === template.persistedTemplateId ||
                `db-template-${currentPublishedTemplate.id}` === template.id
            ),
        );
        const sizeHydration = resolveTemplateHydrationSize(
            shouldUseCurrentTemplatePayload ? currentPublishedTemplate : template,
            shouldUseCurrentTemplatePayload
                ? currentPublishedTemplate.template_payload
                : template.template_payload,
            template.pricingData || currentPublishedTemplate?.pricing_data || null,
        );
        logTemplateSizeHydration('template-selected', {
            templateId: template.persistedTemplateId || template.id,
            templateName: template.name,
            savedSizeKey: sizeHydration.sizeKey || '',
            savedWidthMm: sizeHydration.widthMm || null,
            savedHeightMm: sizeHydration.heightMm || null,
            source: sizeHydration.source,
        });
        honourBoardPricingState.sizeKey =
            sizeHydration.sizeKey || honourBoardPricingState.sizeKey || '';
        populatePricingSelectorsFromTemplates({
            preferredSizeKey: sizeHydration.sizeKey,
            preserveCurrentSizeKey: true,
        });
        renderTemplateSidebar();
        clearCanvasBeforeTemplateLoad();
        const templatePayloadForLoad = shouldUseCurrentTemplatePayload
            ? currentPublishedTemplate.template_payload
            : template.template_payload;
        const productTemplateForLoad = getProductPanelDefinition(
            shouldUseCurrentTemplatePayload ? currentPublishedTemplate : template,
        )
            ? shouldUseCurrentTemplatePayload ? currentPublishedTemplate : template
            : null;
        const productCanvasWidth = Number(templatePayloadForLoad?.width || 0);
        const productCanvasHeight = Number(templatePayloadForLoad?.height || 0);
        resizeCanvasKeepComposition(
            productTemplateForLoad && productCanvasWidth > 0
                ? productCanvasWidth
                : 1920,
            productTemplateForLoad && productCanvasHeight > 0
                ? productCanvasHeight
                : 1080,
            true,
        );

        try {
            const json = shouldUseCurrentTemplatePayload
                ? currentPublishedTemplate.template_payload
                : await template.getCanvasJSON(window.fabric, {
                    sizeKey: honourBoardPricingState.sizeKey,
                    finishKey:
                        templateLevelFinishKey ||
                        honourBoardPricingState.finishKey ||
                        'light-oak',
                });
            const normalizedJson = await restoreMissingPrototypeBoardFrameObjects(
                shouldUseCurrentTemplatePayload ? currentPublishedTemplate : template,
                json,
            );
            const loadedTemplateFillObject =
                normalizedJson?.objects?.find((object) =>
                    isEditableBoardBackgroundObject(object),
                ) ||
                normalizedJson?.objects?.find((object) =>
                    isFillableObject(object) &&
                    String(object?.editorRole || '') === 'board-background',
                ) ||
                null;
            const loadedTemplateFillConfig = loadedTemplateFillObject
                ? getObjectFillConfig(loadedTemplateFillObject)
                : null;
            logAdvancedFillHydration('template-load-raw', {
                templateId: template.persistedTemplateId || template.id,
                templateName: template.name,
                rawSavedFillMode: loadedTemplateFillConfig?.mode || '',
                solidColor: loadedTemplateFillConfig?.solidColor || '',
                gradientType: loadedTemplateFillConfig?.gradientType || '',
                gradientStops: loadedTemplateFillConfig?.gradientStops || [],
                patternPreset: loadedTemplateFillConfig?.patternPreset || '',
                objectFillType:
                    loadedTemplateFillObject?.fill?.type ||
                    typeof loadedTemplateFillObject?.fill ||
                    '',
            });
            canvas.loadFromJSON(
                sanitizeCanvasJsonBeforeLoad(normalizedJson),
                () => {
                replaceBoardBackgroundImagesWithEditableObjects();
                syncBoardFillToBoardGeometry();
                ensureTemplateTextLineBaselines(canvas);
                rehydrateAdvancedFills(canvas);
                const boardFinishTarget = getCurrentBoardFinishTarget();
                const loadedFillConfig = boardFinishTarget
                    ? getObjectFillConfig(boardFinishTarget)
                    : null;
                const detectedFinishKey = resolveLoadedTemplateFinishKey(
                    shouldUseCurrentTemplatePayload ? currentPublishedTemplate : template,
                    normalizedJson,
                    boardFinishTarget,
                );
                logAdvancedFillHydration('template-load-final', {
                    templateId: template.persistedTemplateId || template.id,
                    templateName: template.name,
                    finalAppliedFillMode: loadedFillConfig?.mode || '',
                    finalSolidColor: loadedFillConfig?.solidColor || '',
                    finalGradientType: loadedFillConfig?.gradientType || '',
                    finalGradientStops: loadedFillConfig?.gradientStops || [],
                    finalPatternPreset: loadedFillConfig?.patternPreset || '',
                    objectFillType:
                        boardFinishTarget?.fill?.type ||
                        typeof boardFinishTarget?.fill ||
                        '',
                    uiFillMode:
                        document.querySelector(
                            '#advancedFillControls [data-advanced-fill-mode]',
                        )?.value || '',
                });
                honourBoardPricingState.finishKey = detectedFinishKey;
                honourBoardPricingState.selectedFinishKey = detectedFinishKey;
                setBoardFinish(detectedFinishKey, 'load', {
                    render: false,
                    save: false,
                    applyPattern: false,
                    target: boardFinishTarget || undefined,
                });
                setDesignCanvasSize(canvas.getWidth(), canvas.getHeight());
                if (isTemplateMode) {
                    currentPublishedTemplate = template.persistedTemplateId
                        ? {
                            ...(currentPublishedTemplate || {}),
                            id: template.persistedTemplateId,
                            name: template.name,
                            description: template.description || '',
                            category_id:
                                template.categoryId ||
                                template.category_id ||
                                currentPublishedTemplate?.category_id ||
                                null,
                            category_slug:
                                template.categorySlug ||
                                template.category_slug ||
                                currentTemplateCategorySlug ||
                                currentPublishedTemplate?.category_slug ||
                                null,
                            category_name:
                                template.categoryName ||
                                template.category_name ||
                                currentPublishedTemplate?.category_name ||
                                '',
                            is_global: template.category === 'shared',
                            thumbnail_url: template.thumbnail || null,
                            template_payload: normalizedJson,
                            board_type_key: template.boardTypeKey || null,
                            board_style_key: template.boardStyleKey || null,
                            board_size_key:
                                sizeHydration.sizeKey ||
                                template.boardSizeKey ||
                                null,
                            width_mm:
                                sizeHydration.widthMm ||
                                template.widthMm ||
                                null,
                            height_mm:
                                sizeHydration.heightMm ||
                                template.heightMm ||
                                null,
                            variant_size_key:
                                sizeHydration.sizeKey ||
                                template.variantSizeKey ||
                                template.boardSizeKey ||
                                null,
                            variant_size_label:
                                template.variantSizeLabel ||
                                formatBoardSizeLabel(
                                    sizeHydration.sizeKey ||
                                    template.variantSizeKey ||
                                    template.boardSizeKey ||
                                    '',
                                ),
                            default_finish_key:
                                detectedFinishKey || template.defaultFinishKey || null,
                            price:
                                Number.isFinite(Number(template.price))
                                    ? Number(template.price)
                                    : null,
                            price_on_application:
                                Boolean(template.priceOnApplication),
                            pricing_data: template.pricingData || {},
                        }
                        : null;
                    syncTemplateEditorUrl(template.persistedTemplateId);
                }
                currentPublishedSlide = currentPublishedSlide
                    ? {
                        ...currentPublishedSlide,
                        template_id: template.persistedTemplateId || null,
                    }
                    : currentPublishedSlide;
                applySelectionControlTheme({}, { silent: true });
                canvas.renderAll();
                syncCanvasBackgroundField();
                ensurePrimaryCompositionVisible();
                applySelectedBoardSize({
                    fitViewport: options.fitViewport !== false,
                });
                if (isTemplateMode && currentPublishedTemplate) {
                    currentPublishedTemplate = {
                        ...currentPublishedTemplate,
                        template_payload: saveCanvasAsTemplate(),
                    };
                }
                logTemplateSizeHydration('canvas-applied', {
                    templateId: template.persistedTemplateId || template.id,
                    templateName: template.name,
                    sizeKey: honourBoardPricingState.sizeKey || '',
                    canvasWidth: canvas?.getWidth?.() || null,
                    canvasHeight: canvas?.getHeight?.() || null,
                });
                applyBoardFinishAppearance();
                syncEditorWatermarkOverlay();
                syncEditorDrivenOptionalExtras();
                logAdvancedFillHydration('template-load-settled', {
                    templateId: template.persistedTemplateId || template.id,
                    templateName: template.name,
                    fillMode:
                        (getObjectFillConfig(
                            getBoardBackgroundObjects().find((object) =>
                                isEditableBoardBackgroundObject(object),
                            ) || getCurrentBoardFinishTarget(),
                        ) || {}).mode || '',
                    patternPreset:
                        (getObjectFillConfig(
                            getBoardBackgroundObjects().find((object) =>
                                isEditableBoardBackgroundObject(object),
                            ) || getCurrentBoardFinishTarget(),
                        ) || {}).patternPreset || '',
                    solidColor:
                        (getObjectFillConfig(
                            getBoardBackgroundObjects().find((object) =>
                                isEditableBoardBackgroundObject(object),
                            ) || getCurrentBoardFinishTarget(),
                        ) || {}).solidColor || '',
                    gradientType:
                        (getObjectFillConfig(
                            getBoardBackgroundObjects().find((object) =>
                                isEditableBoardBackgroundObject(object),
                            ) || getCurrentBoardFinishTarget(),
                        ) || {}).gradientType || '',
                    uiFillMode:
                        document.querySelector(
                            '#advancedFillControls [data-advanced-fill-mode]',
                        )?.value || '',
                });
                saveState();
                updateSelectionUI();
                updateOrientationButton();
                syncPublishButtonLabel();
                window.setTimeout(() => {
                    logTemplateSizeHydration('final-selection', {
                        templateId: template.persistedTemplateId || template.id,
                        templateName: template.name,
                        sizeKey: honourBoardPricingState.sizeKey || '',
                        boardSizeSelect: document.getElementById('boardSizeSelect')?.value || '',
                        canvasWidth: canvas?.getWidth?.() || null,
                        canvasHeight: canvas?.getHeight?.() || null,
                    });
                }, 0);
                showStatus(`Loaded template: ${template.name}`, 'info');
            });
        } catch (error) {
            console.error('Template load failed:', error);
            showStatus(
                'Template failed to load. Check console for details.',
                'error',
                true,
            );
        }
    }

    function saveCanvasAsTemplate() {
        if (!canvas) return null;
        normalizeCanvasTextStylesForSerialization(canvas);
        const serialized = canvas.toJSON(SERIALIZE_PROPS);
        const productTemplate = getProductPanelDefinition(
            currentPublishedTemplate || editorConfig.initialTemplate || {},
        )
            ? currentPublishedTemplate || editorConfig.initialTemplate
            : null;
        const originalPayload = productTemplate?.template_payload;
        const originalWidth = Number(originalPayload?.width || 0);
        const originalHeight = Number(originalPayload?.height || 0);

        if (originalWidth > 0 && originalHeight > 0) {
            serialized.width = originalWidth;
            serialized.height = originalHeight;
        }

        return serialized;
    }

    function resolveActivePersistedTemplateId() {
        const template = getAvailableTemplates().find(
            (item) => item.id === activeTemplateId,
        );
        return template && Number.isInteger(template.persistedTemplateId)
            ? template.persistedTemplateId
            : null;
    }

    function inferSlideName() {
        const activeTemplate = getAvailableTemplates().find(
            (item) => item.id === activeTemplateId,
        );

        return (
            (currentPublishedSlide && currentPublishedSlide.name) ||
            (activeTemplate && activeTemplate.name) ||
            'Honour Board Slide'
        );
    }

    function inferTemplateDetails() {
        const activeTemplate = getAvailableTemplates().find(
            (item) => item.id === activeTemplateId,
        );

        return {
            name:
                (currentPublishedTemplate && currentPublishedTemplate.name) ||
                (editorConfig.draftTemplate &&
                    editorConfig.draftTemplate.name) ||
                (activeTemplate && activeTemplate.name) ||
                'Honour Board Template',
            description:
                (currentPublishedTemplate &&
                    currentPublishedTemplate.description) ||
                (editorConfig.draftTemplate &&
                    editorConfig.draftTemplate.description) ||
                '',
        };
    }

    function syncTemplateEditorUrl(templateId) {
        if (
            !isTemplateMode ||
            !templateId ||
            typeof window === 'undefined' ||
            !window.location?.pathname
        ) {
            return;
        }

        const nextPath = `/editor/templates/${templateId}/edit`;
        if (window.location.pathname === nextPath) {
            return;
        }

        const nextUrl = `${nextPath}${window.location.search || ''}${window.location.hash || ''}`;
        window.history.replaceState(window.history.state, '', nextUrl);
    }

    function loadInitialSlide() {
        if (
            !canvas ||
            !currentPublishedSlide ||
            !currentPublishedSlide.slide_payload
        )
            return false;

        showStatus(
            `Loading slide “${currentPublishedSlide.name}”…`,
            'info',
            true,
        );
        clearCanvasBeforeTemplateLoad();

        canvas.loadFromJSON(
            sanitizeCanvasJsonBeforeLoad(currentPublishedSlide.slide_payload),
            () => {
            replaceBoardBackgroundImagesWithEditableObjects();
            syncBoardFillToBoardGeometry();
            ensureTemplateTextLineBaselines(canvas);
            rehydrateAdvancedFills(canvas);
            setBoardFinish(honourBoardPricingState.finishKey, 'load', {
                render: false,
                save: false,
            });
            setDesignCanvasSize(canvas.getWidth(), canvas.getHeight());
            const persistedTemplateId = currentPublishedSlide
                ? currentPublishedSlide.template_id
                : null;
            const matchedTemplate = getAvailableTemplates().find(
                (item) => item.persistedTemplateId === persistedTemplateId,
            );
            activeTemplateId = matchedTemplate ? matchedTemplate.id : null;
            honourBoardPricingState.templateId =
                activeTemplateId || honourBoardPricingState.templateId;
            renderTemplateSidebar();
            applySelectionControlTheme({}, { silent: true });
            canvas.renderAll();
            syncCanvasBackgroundField();
            setupHonourBoardPricingPanel();
            applySelectedBoardSize({ fitViewport: true });
            syncEditorDrivenOptionalExtras();
            saveState();
            updateSelectionUI();
            updateOrientationButton();
            syncPublishButtonLabel();
            showStatus(`Loaded slide: ${currentPublishedSlide.name}`, 'info');
        });

        return true;
    }

    async function loadInitialTemplate() {
        if (!canvas || !currentPublishedTemplate) return false;

        const exactTemplateEntry = createRemoteTemplateEntry(currentPublishedTemplate);
        if (exactTemplateEntry) {
            isInitialTemplateBootstrapPending = true;
            window.__editorBootstrapState = `initial-template:route:${initialTemplateRouteId || exactTemplateEntry.persistedTemplateId || exactTemplateEntry.id}`;

            try {
                const initialSizeHydration = resolveTemplateHydrationSize(
                    currentPublishedTemplate,
                    currentPublishedTemplate.template_payload,
                    currentPublishedTemplate.pricing_data || null,
                );
                honourBoardPricingState.boardTypeKey = String(
                    currentPublishedTemplate.board_type_key ||
                    exactTemplateEntry.boardTypeKey ||
                    honourBoardPricingState.boardTypeKey ||
                    '',
                );
                honourBoardPricingState.boardStyleKey = String(
                    currentPublishedTemplate.board_style_key ||
                    exactTemplateEntry.boardStyleKey ||
                    honourBoardPricingState.boardStyleKey ||
                    '',
                );
                honourBoardPricingState.sizeKey = String(
                    initialSizeHydration.sizeKey ||
                    currentPublishedTemplate.board_size_key ||
                    exactTemplateEntry.boardSizeKey ||
                    honourBoardPricingState.sizeKey ||
                    '',
                );
                honourBoardPricingState.finishKey = String(
                    currentPublishedTemplate.default_finish_key ||
                    exactTemplateEntry.defaultFinishKey ||
                    honourBoardPricingState.finishKey ||
                    '',
                );
                honourBoardPricingState.templateId = exactTemplateEntry.id;
                activeTemplateId = exactTemplateEntry.id;

                setupHonourBoardPricingPanel({
                    preferredSizeKey: honourBoardPricingState.sizeKey,
                    preserveCurrentSizeKey: true,
                });
                renderTemplateSidebar();

                await loadTemplate(exactTemplateEntry, {
                    fitViewport: true,
                });

                hasLoadedInitialTemplate = true;
                return true;
            } catch (error) {
                console.error('Initial route template load failed:', error);
                return false;
            } finally {
                isInitialTemplateBootstrapPending = false;
                window.__editorBootstrapState = hasLoadedInitialTemplate
                    ? 'initial-template:loaded'
                    : 'initial-template:failed';
            }
        }

        if (
            currentPublishedTemplate.board_type_key &&
            currentPublishedTemplate.board_style_key
        ) {
            const initialSizeHydration = resolveTemplateHydrationSize(
                currentPublishedTemplate,
                currentPublishedTemplate.template_payload,
                currentPublishedTemplate.pricing_data || null,
            );
            logTemplateSizeHydration('initial-template', {
                templateId: currentPublishedTemplate.id,
                templateName: currentPublishedTemplate.name,
                savedSizeKey: initialSizeHydration.sizeKey || '',
                savedWidthMm: initialSizeHydration.widthMm || null,
                savedHeightMm: initialSizeHydration.heightMm || null,
                source: initialSizeHydration.source,
            });
            honourBoardPricingState.boardTypeKey =
                currentPublishedTemplate.board_type_key;
            honourBoardPricingState.boardStyleKey =
                currentPublishedTemplate.board_style_key;
            honourBoardPricingState.sizeKey =
                initialSizeHydration.sizeKey ||
                String(currentPublishedTemplate.board_size_key || '');
            honourBoardPricingState.finishKey =
                currentPublishedTemplate.default_finish_key || '';
            honourBoardPricingState.templateId = `db-template-${currentPublishedTemplate.id}`;
            activeTemplateId = honourBoardPricingState.templateId;

            const preferredVariant = findTemplateVariantEntry(
                honourBoardPricingState.boardTypeKey,
                honourBoardPricingState.boardStyleKey,
                honourBoardPricingState.sizeKey,
                { allowLegacyFallback: true },
            );

            if (
                preferredVariant &&
                preferredVariant.persistedTemplateId &&
                preferredVariant.persistedTemplateId !== currentPublishedTemplate.id
            ) {
                honourBoardPricingState.sizeKey =
                    honourBoardPricingState.sizeKey ||
                    initialSizeHydration.sizeKey ||
                    '';
                loadTemplate(preferredVariant, {
                    fitViewport: true,
                }).catch((error) => {
                    console.error('Initial preferred template variant load failed:', error);
                });
                return true;
            }
        }

        if (
            !currentPublishedTemplate.template_payload &&
            currentPublishedTemplate.board_type_key &&
            currentPublishedTemplate.board_style_key
        ) {
            const initialSizeHydration = resolveTemplateHydrationSize(
                currentPublishedTemplate,
                currentPublishedTemplate.template_payload,
                currentPublishedTemplate.pricing_data || null,
            );
            logTemplateSizeHydration('initial-template-variant', {
                templateId: currentPublishedTemplate.id,
                templateName: currentPublishedTemplate.name,
                savedSizeKey: initialSizeHydration.sizeKey || '',
                savedWidthMm: initialSizeHydration.widthMm || null,
                savedHeightMm: initialSizeHydration.heightMm || null,
                source: initialSizeHydration.source,
            });
            honourBoardPricingState.boardTypeKey =
                currentPublishedTemplate.board_type_key;
            honourBoardPricingState.boardStyleKey =
                currentPublishedTemplate.board_style_key;
            honourBoardPricingState.sizeKey =
                initialSizeHydration.sizeKey ||
                String(currentPublishedTemplate.board_size_key || '');
            honourBoardPricingState.finishKey =
                currentPublishedTemplate.default_finish_key || '';
            loadBoardVariantForCurrentSelection({
                allowLegacyFallback: true,
            }).catch((error) => {
                console.error('Initial board variant load failed:', error);
            });
            return true;
        }

        if (!currentPublishedTemplate.template_payload) return false;

        showStatus(
            `Loading template “${currentPublishedTemplate.name}”…`,
            'info',
            true,
        );
        clearCanvasBeforeTemplateLoad();

        restoreMissingPrototypeBoardFrameObjects(
            currentPublishedTemplate,
            currentPublishedTemplate.template_payload,
        ).then((normalizedPayload) => {
            const hydratedFillObject =
                normalizedPayload?.objects?.find((object) =>
                    isEditableBoardBackgroundObject(object),
                ) ||
                normalizedPayload?.objects?.find((object) =>
                    isFillableObject(object) &&
                    String(object?.editorRole || '') === 'board-background',
                ) ||
                null;
            const hydratedFillConfig = hydratedFillObject
                ? getObjectFillConfig(hydratedFillObject)
                : null;
            logAdvancedFillHydration('initial-template-payload', {
                templateId: currentPublishedTemplate.id,
                templateName: currentPublishedTemplate.name,
                rawSavedFillMode: hydratedFillConfig?.mode || '',
                solidColor: hydratedFillConfig?.solidColor || '',
                gradientType: hydratedFillConfig?.gradientType || '',
                gradientStops: hydratedFillConfig?.gradientStops || [],
                patternPreset: hydratedFillConfig?.patternPreset || '',
                objectFillType:
                    hydratedFillObject?.fill?.type ||
                    typeof hydratedFillObject?.fill ||
                    '',
            });
            const initialSizeHydration = resolveTemplateHydrationSize(
                currentPublishedTemplate,
                normalizedPayload,
                currentPublishedTemplate.pricing_data || null,
            );
            logTemplateSizeHydration('initial-template-payload', {
                templateId: currentPublishedTemplate.id,
                templateName: currentPublishedTemplate.name,
                savedSizeKey: initialSizeHydration.sizeKey || '',
                savedWidthMm: initialSizeHydration.widthMm || null,
                savedHeightMm: initialSizeHydration.heightMm || null,
                source: initialSizeHydration.source,
            });
            honourBoardPricingState.sizeKey =
                initialSizeHydration.sizeKey ||
                String(currentPublishedTemplate.board_size_key || '');
            canvas.loadFromJSON(
                sanitizeCanvasJsonBeforeLoad(normalizedPayload),
                () => {
                currentPublishedTemplate.template_payload = normalizedPayload;
                replaceBoardBackgroundImagesWithEditableObjects();
                syncBoardFillToBoardGeometry();
                ensureTemplateTextLineBaselines(canvas);
                rehydrateAdvancedFills(canvas);
                const boardFinishTarget = getCurrentBoardFinishTarget();
                const loadedFillConfig = boardFinishTarget
                    ? getObjectFillConfig(boardFinishTarget)
                    : null;
                const detectedFinishKey = resolveLoadedTemplateFinishKey(
                    currentPublishedTemplate,
                    normalizedPayload,
                    boardFinishTarget,
                );
                logAdvancedFillHydration('initial-template-final', {
                    templateId: currentPublishedTemplate.id,
                    templateName: currentPublishedTemplate.name,
                    finalAppliedFillMode: loadedFillConfig?.mode || '',
                    finalSolidColor: loadedFillConfig?.solidColor || '',
                    finalGradientType: loadedFillConfig?.gradientType || '',
                    finalGradientStops: loadedFillConfig?.gradientStops || [],
                    finalPatternPreset: loadedFillConfig?.patternPreset || '',
                    objectFillType:
                        boardFinishTarget?.fill?.type ||
                        typeof boardFinishTarget?.fill ||
                        '',
                    uiFillMode:
                        document.querySelector(
                            '#advancedFillControls [data-advanced-fill-mode]',
                        )?.value || '',
                });
                honourBoardPricingState.finishKey = detectedFinishKey;
                honourBoardPricingState.selectedFinishKey = detectedFinishKey;
                setBoardFinish(detectedFinishKey, 'load', {
                    render: false,
                    save: false,
                    applyPattern: false,
                    target: boardFinishTarget || undefined,
                });
                setDesignCanvasSize(canvas.getWidth(), canvas.getHeight());
                activeTemplateId = currentPublishedTemplate
                    ? `db-template-${currentPublishedTemplate.id}`
                    : null;
                honourBoardPricingState.templateId =
                    activeTemplateId || honourBoardPricingState.templateId;
                renderTemplateSidebar();
                applySelectionControlTheme({}, { silent: true });
                canvas.renderAll();
                syncCanvasBackgroundField();
                setupHonourBoardPricingPanel({
                    preferredSizeKey: honourBoardPricingState.sizeKey,
                    preserveCurrentSizeKey: true,
                });
                fitCanvasToViewport({ preserveCenter: false });
                syncEditorDrivenOptionalExtras();
                logAdvancedFillHydration('initial-template-settled', {
                    templateId: currentPublishedTemplate.id,
                    templateName: currentPublishedTemplate.name,
                    fillMode:
                        (getObjectFillConfig(
                            getBoardBackgroundObjects().find((object) =>
                                isEditableBoardBackgroundObject(object),
                            ) || getCurrentBoardFinishTarget(),
                        ) || {}).mode || '',
                    patternPreset:
                        (getObjectFillConfig(
                            getBoardBackgroundObjects().find((object) =>
                                isEditableBoardBackgroundObject(object),
                            ) || getCurrentBoardFinishTarget(),
                        ) || {}).patternPreset || '',
                    solidColor:
                        (getObjectFillConfig(
                            getBoardBackgroundObjects().find((object) =>
                                isEditableBoardBackgroundObject(object),
                            ) || getCurrentBoardFinishTarget(),
                        ) || {}).solidColor || '',
                    gradientType:
                        (getObjectFillConfig(
                            getBoardBackgroundObjects().find((object) =>
                                isEditableBoardBackgroundObject(object),
                            ) || getCurrentBoardFinishTarget(),
                        ) || {}).gradientType || '',
                    uiFillMode:
                        document.querySelector(
                            '#advancedFillControls [data-advanced-fill-mode]',
                        )?.value || '',
                });
                saveState();
                updateSelectionUI();
                updateOrientationButton();
                syncPublishButtonLabel();
                window.setTimeout(() => {
                    logTemplateSizeHydration('final-selection', {
                        templateId: currentPublishedTemplate.id,
                        templateName: currentPublishedTemplate.name,
                        sizeKey: honourBoardPricingState.sizeKey || '',
                        boardSizeSelect: document.getElementById('boardSizeSelect')?.value || '',
                        canvasWidth: canvas?.getWidth?.() || null,
                        canvasHeight: canvas?.getHeight?.() || null,
                    });
                }, 0);
                showStatus(
                    `Loaded template: ${currentPublishedTemplate.name}`,
                    'info',
                );
            });
        });

        return true;
    }

    async function publishCurrentSlide() {
        if (!canvas) return;

        const defaults = isTemplateMode
            ? inferTemplateDetails()
            : { name: inferSlideName(), description: '' };
        const details =
            isTemplateMode &&
            currentPublishedTemplate &&
            String(currentPublishedTemplate.template_type || '').trim() ===
                'plaque'
                ? { confirmed: true, ...defaults }
                : await promptForDocumentDetails(defaults);

        if (!details.confirmed || !details.name) return;

        const publishButton = document.getElementById('btnPublish');
        const previousLabel = publishButton ? publishButton.textContent : '';

        if (publishButton) {
            publishButton.disabled = true;
            publishButton.textContent = isTemplateMode
                ? currentPublishedTemplate
                    ? 'Updating template…'
                    : 'Saving template…'
                : currentPublishedSlide
                    ? 'Updating…'
                    : 'Publishing…';
        }

        try {
            syncEditorDrivenOptionalExtras({ render: false });
            const previewImageData = canvas.toDataURL({
                format: 'png',
                multiplier: 0.25,
                enableRetinaScaling: false,
            });
            const boardSizeSelect = document.getElementById('boardSizeSelect');
            const currentCanvasSizeKey =
                honourBoardPricingState.sizeKey ||
                boardSizeSelect?.value ||
                '';
            const saveBoardObject =
                getBoardBackgroundObjects().find((object) =>
                    isEditableBoardBackgroundObject(object),
                ) || getCurrentBoardFinishTarget();
            const saveFillConfig = saveBoardObject
                ? getObjectFillConfig(saveBoardObject)
                : null;

            const payload = isTemplateMode
                ? (() => {
                    const sizeEntries = resolveSizeEntries();
                    const selectedSizeEntry =
                        sizeEntries[honourBoardPricingState.sizeKey] || null;
                    const parsedSize =
                        parseBoardSizeDimensions(
                            honourBoardPricingState.sizeKey,
                            selectedSizeEntry?.label || '',
                        ) || {};

                    return {
                    name: details.name,
                    description: details.description || '',
                    template_payload: saveCanvasAsTemplate(),
                    thumbnail_data: previewImageData,
                    board_type_key:
                        honourBoardPricingState.boardTypeKey || null,
                    board_style_key:
                        honourBoardPricingState.boardStyleKey || null,
                    board_size_key:
                        honourBoardPricingState.sizeKey || null,
                    width_mm:
                        parsedSize.width || selectedSizeEntry?.widthMm || null,
                    height_mm:
                        parsedSize.height ||
                        selectedSizeEntry?.heightMm ||
                        null,
                    variant_size_key:
                        honourBoardPricingState.sizeKey || null,
                    variant_size_label:
                        selectedSizeEntry?.label ||
                        formatBoardSizeLabel(
                            honourBoardPricingState.sizeKey || '',
                        ) ||
                        null,
                    default_finish_key:
                        getSelectedBoardFinishCanonicalKey() || null,
                    price:
                        selectedSizeEntry?.price === 'POA'
                            ? null
                            : selectedSizeEntry?.price ?? null,
                    price_on_application:
                        selectedSizeEntry?.price === 'POA' ||
                        Boolean(selectedSizeEntry?.priceOnApplication),
                    pricing_data: getPricingData(),
                    };
                })()
                : {
                    name: details.name,
                    template_id: resolveActivePersistedTemplateId(),
                    duration:
                        currentPublishedSlide &&
                        currentPublishedSlide.duration
                            ? currentPublishedSlide.duration
                            : 10,
                    slide_payload: saveCanvasAsTemplate(),
                    preview_image_data: previewImageData,
                    quote_payload: buildQuotePayload(),
                };

            if (isTemplateMode) {
                logTemplateSizeHydration('template-save-request', {
                    templateId: currentPublishedTemplate?.id || null,
                    templateName: details.name,
                    boardTypeKey:
                        honourBoardPricingState.boardTypeKey || '',
                    boardStyleKey:
                        honourBoardPricingState.boardStyleKey || '',
                    boardSizeKey:
                        payload.board_size_key || currentCanvasSizeKey,
                    editorSizeKey: honourBoardPricingState.sizeKey || '',
                    canvasSizeKey: currentCanvasSizeKey,
                    canvasWidth: canvas?.getWidth?.() || null,
                    canvasHeight: canvas?.getHeight?.() || null,
                });
                logAdvancedFillHydration('template-save-request', {
                    templateId: currentPublishedTemplate?.id || null,
                    templateName: details.name,
                    boardTypeKey: honourBoardPricingState.boardTypeKey || '',
                    fillMode: saveFillConfig?.mode || '',
                    solidColor: saveFillConfig?.solidColor || '',
                    gradientType: saveFillConfig?.gradientType || '',
                    gradientStops: saveFillConfig?.gradientStops || [],
                    patternPreset: saveFillConfig?.patternPreset || '',
                    objectFillType:
                        saveBoardObject?.fill?.type ||
                        typeof saveBoardObject?.fill ||
                        '',
                });
            }

            const url = isTemplateMode
                ? currentPublishedTemplate
                    ? `${editorConfig.templateUpdateBaseUrl}/${currentPublishedTemplate.id}`
                    : editorConfig.templateStoreUrl
                : currentPublishedSlide
                    ? `${editorConfig.publishUpdateBaseUrl}/${currentPublishedSlide.id}`
                    : editorConfig.publishStoreUrl;
            const method = (
                isTemplateMode
                    ? currentPublishedTemplate
                    : currentPublishedSlide
            )
                ? 'PUT'
                : 'POST';
            const response = await requestJson(url, { method, body: payload });

            if (response && response.data) {
                if (isTemplateMode) {
                    currentPublishedTemplate = {
                        ...(currentPublishedTemplate || {}),
                        ...response.data,
                        category_id:
                            response.data.category_id ||
                            currentPublishedTemplate?.category_id ||
                            null,
                        category_slug:
                            response.data.category_slug ||
                            currentPublishedTemplate?.category_slug ||
                            currentTemplateCategorySlug ||
                            null,
                        category_name:
                            response.data.category_name ||
                            currentPublishedTemplate?.category_name ||
                            '',
                    };
                    currentPublishedTemplate.name = details.name;
                    currentPublishedTemplate.description =
                        details.description || '';
                    currentPublishedTemplate.template_payload = payload.template_payload;
                    activeTemplateId = `db-template-${currentPublishedTemplate.id}`;
                    syncTemplateEditorUrl(currentPublishedTemplate.id);
                    logTemplateSizeHydration('template-save-response', {
                        templateId: currentPublishedTemplate.id,
                        templateName: currentPublishedTemplate.name,
                        boardTypeKey:
                            currentPublishedTemplate.board_type_key || '',
                        boardStyleKey:
                            currentPublishedTemplate.board_style_key || '',
                        boardSizeKey:
                            currentPublishedTemplate.board_size_key || '',
                        editorSizeKey: honourBoardPricingState.sizeKey || '',
                        canvasSizeKey:
                            boardSizeSelect?.value ||
                            honourBoardPricingState.sizeKey ||
                            '',
                        canvasWidth: canvas?.getWidth?.() || null,
                        canvasHeight: canvas?.getHeight?.() || null,
                    });
                    logAdvancedFillHydration('template-save-response', {
                        templateId: currentPublishedTemplate.id,
                        templateName: currentPublishedTemplate.name,
                        boardTypeKey:
                            currentPublishedTemplate.board_type_key || '',
                        boardStyleKey:
                            currentPublishedTemplate.board_style_key || '',
                        boardSizeKey:
                            currentPublishedTemplate.board_size_key || '',
                        fillMode: saveFillConfig?.mode || '',
                        solidColor: saveFillConfig?.solidColor || '',
                        gradientType: saveFillConfig?.gradientType || '',
                        gradientStops: saveFillConfig?.gradientStops || [],
                        patternPreset: saveFillConfig?.patternPreset || '',
                        objectFillType:
                            saveBoardObject?.fill?.type ||
                            typeof saveBoardObject?.fill ||
                            '',
                    });
                    await syncRemoteTemplates();
                    renderTemplateSidebar();
                    showStatus(
                        `Template ${method === 'POST' ? 'saved' : 'updated'} successfully.`,
                        'success',
                    );
                } else {
                    currentPublishedSlide = response.data;
                    currentPublishedSlide.name = details.name;
                    showStatus(
                        `Slide ${method === 'POST' ? 'published' : 'updated'} successfully.`,
                        'success',
                    );
                }

                syncPublishButtonLabel();
            }
        } catch (error) {
            console.error(
                isTemplateMode ? 'Template save failed:' : 'Publish failed:',
                error,
            );
            showStatus(
                error.message ||
                (isTemplateMode
                    ? 'Template save failed. Please try again.'
                    : 'Publish failed. Please try again.'),
                'error',
                true,
            );
        } finally {
            if (publishButton) {
                publishButton.disabled = false;
                publishButton.textContent = previousLabel;
                syncPublishButtonLabel();
            }
        }
    }

    function resizeCanvasKeepComposition(
        newWidth,
        newHeight,
        skipScale = false,
        preserveObjectScale = false,
    ) {
        if (!canvas) return;
        const oldWidth = canvas.width;
        const oldHeight = canvas.height;
        const objects = canvas.getObjects();

        if (objects.length) {
            if (!skipScale && oldWidth && oldHeight && !preserveObjectScale) {
                const scale = Math.min(
                    newWidth / oldWidth,
                    newHeight / oldHeight,
                );
                const offsetX = (newWidth - oldWidth * scale) / 2;
                const offsetY = (newHeight - oldHeight * scale) / 2;

                objects.forEach((obj) => {
                    obj.scaleX = (obj.scaleX || 1) * scale;
                    obj.scaleY = (obj.scaleY || 1) * scale;
                    obj.left = (obj.left || 0) * scale + offsetX;
                    obj.top = (obj.top || 0) * scale + offsetY;
                    obj.setCoords();
                });
            } else if (preserveObjectScale) {
                const bounds = objects.reduce(
                    (acc, obj) => {
                        const rect =
                            typeof obj.getBoundingRect === 'function'
                                ? obj.getBoundingRect(true, true)
                                : {
                                    left: obj.left || 0,
                                    top: obj.top || 0,
                                    width: obj.getScaledWidth
                                        ? obj.getScaledWidth()
                                        : obj.width || 0,
                                    height: obj.getScaledHeight
                                        ? obj.getScaledHeight()
                                        : obj.height || 0,
                                };

                        acc.left = Math.min(acc.left, rect.left);
                        acc.top = Math.min(acc.top, rect.top);
                        acc.right = Math.max(acc.right, rect.left + rect.width);
                        acc.bottom = Math.max(
                            acc.bottom,
                            rect.top + rect.height,
                        );

                        return acc;
                    },
                    {
                        left: Number.POSITIVE_INFINITY,
                        top: Number.POSITIVE_INFINITY,
                        right: Number.NEGATIVE_INFINITY,
                        bottom: Number.NEGATIVE_INFINITY,
                    },
                );

                const compositionCenterX = Number.isFinite(bounds.left)
                    ? (bounds.left + bounds.right) / 2
                    : oldWidth / 2;
                const compositionCenterY = Number.isFinite(bounds.top)
                    ? (bounds.top + bounds.bottom) / 2
                    : oldHeight / 2;
                const offsetX = newWidth / 2 - compositionCenterX;
                const offsetY = newHeight / 2 - compositionCenterY;

                objects.forEach((obj) => {
                    obj.left = (obj.left || 0) + offsetX;
                    obj.top = (obj.top || 0) + offsetY;
                    obj.setCoords();
                });
            }
        }

        canvas.setDimensions({ width: newWidth, height: newHeight });
        setDesignCanvasSize(newWidth, newHeight);
        document.getElementById('frameW').value = newWidth;
        document.getElementById('frameH').value = newHeight;
        canvas.requestRenderAll();
        applyCanvasZoom();
        updateOrientationButton();
    }

    function updateOrientationButton() {
        if (!canvas) return;
        const isLandscape = designOrientation !== 'portrait';
        const label = document.getElementById('orientationLabel');
        const button = document.getElementById('btnOrientation');
        if (label) label.textContent = isLandscape ? 'Landscape' : 'Portrait';
        if (button)
            button.title = isLandscape
                ? 'Switch to portrait mode'
                : 'Switch to landscape mode';
    }

    function toggleOrientation() {
        if (!canvas) return;
        stopAnimationPreview(true);
        if (designOrientation !== 'portrait') {
            resizeCanvasKeepComposition(1080, 1920, false, true);
            document.getElementById('frameRatio').value = '9:16';
        } else {
            resizeCanvasKeepComposition(1920, 1080, false, true);
            document.getElementById('frameRatio').value = '16:9';
        }
        saveState();
    }

    function getAnimationSettingsFromUI() {
        return {
            preset:
                document.getElementById('animPreset')?.value ||
                DEFAULT_ANIMATION.preset,
            easing:
                document.getElementById('animEasing')?.value ||
                DEFAULT_ANIMATION.easing,
            duration: clamp(
                Number(
                    document.getElementById('animDuration')?.value ||
                    DEFAULT_ANIMATION.duration,
                ),
                100,
                10000,
            ),
            delay: clamp(
                Number(
                    document.getElementById('animDelay')?.value ||
                    DEFAULT_ANIMATION.delay,
                ),
                0,
                15000,
            ),
            stagger: clamp(
                Number(
                    document.getElementById('animStagger')?.value ||
                    DEFAULT_ANIMATION.stagger,
                ),
                0,
                5000,
            ),
        };
    }

    function syncAnimationPanel(obj) {
        const note = document.getElementById('animAssignmentNote');
        if (!obj) {
            if (note)
                note.textContent =
                    'Select an object to assign an animation preset. Scene preview staggers all visible layers without changing the saved layout.';
            return;
        }
        const cfg = obj.editorAnimation || DEFAULT_ANIMATION;
        document.getElementById('animPreset').value =
            cfg.preset || DEFAULT_ANIMATION.preset;
        document.getElementById('animEasing').value =
            cfg.easing || DEFAULT_ANIMATION.easing;
        document.getElementById('animDuration').value =
            cfg.duration || DEFAULT_ANIMATION.duration;
        document.getElementById('animDelay').value =
            cfg.delay || DEFAULT_ANIMATION.delay;
        document.getElementById('animStagger').value =
            cfg.stagger || DEFAULT_ANIMATION.stagger;
        if (note)
            note.textContent = obj.editorAnimation
                ? `Assigned: ${obj.editorAnimation.preset.replace('-', ' ')} animation.`
                : 'No animation is assigned to this object yet. Use Assign to save the current preset.';
    }

    function getAnimationTargets(obj) {
        if (!obj) return [];
        if (
            obj.type === 'activeSelection' &&
            typeof obj.getObjects === 'function'
        )
            return obj.getObjects();
        return [obj];
    }

    function rememberAnimationBase(obj) {
        if (!animationRuntime.items.has(obj)) {
            animationRuntime.items.set(obj, {
                left: obj.left || 0,
                top: obj.top || 0,
                scaleX: obj.scaleX || 1,
                scaleY: obj.scaleY || 1,
                angle: obj.angle || 0,
                opacity: typeof obj.opacity === 'number' ? obj.opacity : 1,
            });
        }
        return animationRuntime.items.get(obj);
    }

    function restoreAnimationPreview() {
        animationRuntime.items.forEach((base, obj) => {
            obj.set(base);
            obj.setCoords();
        });
        animationRuntime.items.clear();
        if (canvas) canvas.requestRenderAll();
    }

    function stopAnimationPreview(silent = false) {
        animationRuntime.token += 1;
        animationRuntime.rafIds.forEach((id) => cancelAnimationFrame(id));
        animationRuntime.rafIds.clear();
        animationRuntime.playing = false;
        restoreAnimationPreview();
        if (!silent) showStatus('Animation preview stopped.', 'info');
    }

    function queueFrame(callback) {
        const id = requestAnimationFrame((timestamp) => {
            animationRuntime.rafIds.delete(id);
            callback(timestamp);
        });
        animationRuntime.rafIds.add(id);
        return id;
    }

    const easingFns = {
        linear: (t) => t,
        easeOutCubic: (t) => 1 - Math.pow(1 - t, 3),
        easeInOutCubic: (t) =>
            t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
        easeOutBack: (t) => {
            const c1 = 1.70158;
            const c3 = c1 + 1;
            return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
        },
        easeOutElastic: (t) => {
            const c4 = (2 * Math.PI) / 3;
            return t === 0
                ? 0
                : t === 1
                    ? 1
                    : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
        },
        easeOutBounce: (t) => {
            const n1 = 7.5625;
            const d1 = 2.75;
            if (t < 1 / d1) return n1 * t * t;
            if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
            if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
            return n1 * (t -= 2.625 / d1) * t + 0.984375;
        },
    };

    function applyAnimationFrame(obj, base, preset, rawT, easedT) {
        const distance = Math.max(
            50,
            Math.min(canvas.width, canvas.height) * 0.08,
        );
        obj.set(base);

        switch (preset) {
            case 'fade-in':
                obj.opacity = base.opacity * easedT;
                break;
            case 'slide-up':
                obj.top = base.top + (1 - easedT) * distance;
                obj.opacity = base.opacity * Math.min(1, rawT * 1.25);
                break;
            case 'slide-down':
                obj.top = base.top - (1 - easedT) * distance;
                obj.opacity = base.opacity * Math.min(1, rawT * 1.25);
                break;
            case 'slide-left':
                obj.left = base.left + (1 - easedT) * distance;
                obj.opacity = base.opacity * Math.min(1, rawT * 1.25);
                break;
            case 'slide-right':
                obj.left = base.left - (1 - easedT) * distance;
                obj.opacity = base.opacity * Math.min(1, rawT * 1.25);
                break;
            case 'zoom-in':
                obj.scaleX = base.scaleX * (0.35 + 0.65 * easedT);
                obj.scaleY = base.scaleY * (0.35 + 0.65 * easedT);
                obj.opacity = base.opacity * Math.min(1, rawT * 1.2);
                break;
            case 'pop-in': {
                const overshoot =
                    rawT < 0.7
                        ? 0.35 + 0.85 * (rawT / 0.7)
                        : 1.2 - 0.2 * ((rawT - 0.7) / 0.3);
                obj.scaleX = base.scaleX * overshoot;
                obj.scaleY = base.scaleY * overshoot;
                obj.opacity = base.opacity * Math.min(1, rawT * 1.3);
                break;
            }
            case 'rotate-in':
                obj.angle = base.angle - (1 - easedT) * 35;
                obj.scaleX = base.scaleX * (0.9 + 0.1 * easedT);
                obj.scaleY = base.scaleY * (0.9 + 0.1 * easedT);
                obj.opacity = base.opacity * Math.min(1, rawT * 1.2);
                break;
            case 'bounce':
                obj.top =
                    base.top -
                    Math.sin(rawT * Math.PI) *
                    distance *
                    0.28 *
                    (1 - rawT * 0.25);
                break;
            case 'pulse': {
                const pulse = 1 + Math.sin(rawT * Math.PI) * 0.08;
                obj.scaleX = base.scaleX * pulse;
                obj.scaleY = base.scaleY * pulse;
                break;
            }
            case 'wiggle':
                obj.angle =
                    base.angle +
                    Math.sin(rawT * Math.PI * 4) * (1 - rawT * 0.2) * 10;
                break;
            case 'float':
                obj.top =
                    base.top - Math.sin(rawT * Math.PI * 2) * distance * 0.12;
                obj.opacity =
                    base.opacity * (0.92 + 0.08 * Math.sin(rawT * Math.PI));
                break;
            case 'flip-in':
                obj.scaleX = base.scaleX * (0.08 + 0.92 * easedT);
                obj.opacity = base.opacity * Math.min(1, rawT * 1.35);
                break;
            default:
                obj.opacity = base.opacity * easedT;
                break;
        }
        obj.setCoords();
    }

    function previewAnimationOnObjects(
        objects,
        options,
        useSceneStagger = false,
    ) {
        if (!canvas || !objects.length) return;
        stopAnimationPreview(true);
        animationRuntime.playing = true;
        const token = ++animationRuntime.token;
        const sorted = [...objects].sort(
            (a, b) =>
                (a.top || 0) - (b.top || 0) || (a.left || 0) - (b.left || 0),
        );
        let remaining = sorted.length;

        sorted.forEach((obj, index) => {
            const cfg = { ...options, ...(obj.editorAnimation || {}) };
            const ease = easingFns[cfg.easing] || easingFns.easeOutCubic;
            const base = rememberAnimationBase(obj);
            const duration = cfg.duration || DEFAULT_ANIMATION.duration;
            const delay =
                (cfg.delay || 0) +
                (useSceneStagger
                    ? index *
                    (cfg.stagger ??
                        options.stagger ??
                        DEFAULT_ANIMATION.stagger)
                    : 0);
            const startTime = performance.now() + delay;

            const step = (now) => {
                if (token !== animationRuntime.token) return;
                if (now < startTime) {
                    queueFrame(step);
                    return;
                }
                const rawT = clamp((now - startTime) / duration, 0, 1);
                const easedT = ease(rawT);
                applyAnimationFrame(
                    obj,
                    base,
                    cfg.preset || options.preset,
                    rawT,
                    easedT,
                );
                canvas.requestRenderAll();

                if (rawT < 1) {
                    queueFrame(step);
                } else {
                    obj.set(base);
                    obj.setCoords();
                    canvas.requestRenderAll();
                    remaining -= 1;
                    if (remaining === 0 && token === animationRuntime.token) {
                        animationRuntime.playing = false;
                        restoreAnimationPreview();
                    }
                }
            };

            queueFrame(step);
        });
    }

    function previewSelectedAnimation(useAssigned = false) {
        const active = getActiveObject();
        const targets = getAnimationTargets(active);
        if (!targets.length) {
            showStatus(
                'Select an object first to preview its animation.',
                'info',
            );
            return;
        }
        const cfg =
            useAssigned && active && active.editorAnimation
                ? { ...DEFAULT_ANIMATION, ...active.editorAnimation }
                : { ...DEFAULT_ANIMATION, ...getAnimationSettingsFromUI() };
        previewAnimationOnObjects(targets, cfg, false);
    }

    function previewSceneAnimation() {
        if (!canvas) return;
        const objects = canvas
            .getObjects()
            .filter((obj) => obj.visible !== false);
        if (!objects.length) {
            showStatus(
                'Add some layers to preview the scene animation.',
                'info',
            );
            return;
        }
        previewAnimationOnObjects(
            objects,
            { ...DEFAULT_ANIMATION, ...getAnimationSettingsFromUI() },
            true,
        );
    }

    function assignAnimationToSelection() {
        const active = getActiveObject();
        const targets = getAnimationTargets(active);
        if (!targets.length) {
            showStatus(
                'Select an object first to assign an animation preset.',
                'info',
            );
            return;
        }
        const cfg = { ...getAnimationSettingsFromUI() };
        targets.forEach((obj) => {
            obj.editorAnimation = cfg;
        });
        saveState();
        syncAnimationPanel(targets[0]);
        showStatus(
            `Animation preset “${cfg.preset.replace('-', ' ')}” assigned.`,
            'info',
        );
    }

    function clearAnimationFromSelection() {
        const active = getActiveObject();
        const targets = getAnimationTargets(active);
        if (!targets.length) {
            showStatus(
                'Select an object first to clear its animation.',
                'info',
            );
            return;
        }
        targets.forEach((obj) => {
            delete obj.editorAnimation;
        });
        saveState();
        syncAnimationPanel(targets[0] || null);
        showStatus('Animation removed from selected object.', 'info');
    }

    window.renderTemplateSidebar = renderTemplateSidebar;
    window.loadTemplate = loadTemplate;
    window.clearCanvasBeforeTemplateLoad = clearCanvasBeforeTemplateLoad;
    window.saveCanvasAsTemplate = saveCanvasAsTemplate;


    function ensureShapeActionButton(buttonId, label, options = {}) {
        const existing = document.getElementById(buttonId);
        if (existing) return existing;

        const anchor = document.getElementById(options.anchorId || 'addTriangle')
            || document.getElementById('addLine')
            || document.getElementById('addRect')
            || document.getElementById('addCircle');
        const container = anchor?.parentElement;
        if (!anchor || !container) return null;

        const button = anchor.cloneNode(true);
        button.id = buttonId;
        button.textContent = label;
        button.removeAttribute('data-shape');
        button.removeAttribute('aria-pressed');
        button.disabled = false;

        const beforeId = options.beforeId || null;
        const beforeEl = beforeId ? document.getElementById(beforeId) : null;
        if (beforeEl && beforeEl.parentElement === container) {
            container.insertBefore(button, beforeEl);
        } else {
            container.appendChild(button);
        }
        return button;
    }

    function ensureShapeButtonIconStyles() {
        if (document.getElementById('shapeButtonIconStyles')) return;

        const style = document.createElement('style');
        style.id = 'shapeButtonIconStyles';
        style.textContent = `
            .shape-icon-button {
                display: flex !important;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 6px;
                min-height: 48px;
                line-height: 1.15;
                text-align: center;
                white-space: normal;
            }

            .shape-icon-button .shape-button-icon {
                width: 28px;
                height: 20px;
                display: block;
                flex: 0 0 auto;
            }

            .shape-icon-button .shape-button-icon svg {
                width: 100%;
                height: 100%;
                display: block;
                overflow: visible;
            }

            .shape-icon-button .shape-button-icon svg * {
                vector-effect: non-scaling-stroke;
            }

            .shape-icon-button .shape-button-label {
                font-size: 12px;
                line-height: 1.1;
            }
        `;
        document.head.appendChild(style);
    }

    function getShapeButtonIcon(name) {
        switch (name) {
            case 'rectangle':
                return `
                    <svg viewBox="0 0 32 20" aria-hidden="true">
                        <rect x="5" y="4" width="22" height="12" rx="1" fill="none" stroke="currentColor" stroke-width="2"></rect>
                    </svg>
                `;
            case 'circle':
                return `
                    <svg viewBox="0 0 32 20" aria-hidden="true">
                        <circle cx="16" cy="10" r="6.5" fill="none" stroke="currentColor" stroke-width="2"></circle>
                    </svg>
                `;
            case 'triangle':
                return `
                    <svg viewBox="0 0 32 20" aria-hidden="true">
                        <polygon points="16,3 27,17 5,17" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"></polygon>
                    </svg>
                `;
            case 'trapezoid':
                return `
                    <svg viewBox="0 0 32 20" aria-hidden="true">
                        <polygon points="10,4 22,4 27,17 5,17" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"></polygon>
                    </svg>
                `;
            case 'gable':
                return `
                    <svg viewBox="0 0 100 40" aria-hidden="true">
                        <path
                            d="M5 30 L50 10 L95 30"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2.5"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                        />
                    </svg>
                `;
            case 'hill':
                return `
                    <svg viewBox="0 0 120 40" aria-hidden="true">
    <path
        d="M0 28
           C6 28, 12 27, 19 22
           C29 15, 41 7, 56 5
           C66 4, 75 6, 83 11
           C94 17, 101 25, 109 27
           C113 28, 116 28, 120 28"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
    />
</svg>
                `;
            case 'modular':
                return `
                    <svg viewBox="0 0 32 20" aria-hidden="true">
                        <path d="M5 16V8l5-4 6 3 5-3 6 4v8Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"></path>
                        <circle cx="5" cy="16" r="1.6" fill="currentColor"></circle>
                        <circle cx="5" cy="8" r="1.6" fill="currentColor"></circle>
                        <circle cx="10" cy="4" r="1.6" fill="currentColor"></circle>
                        <circle cx="16" cy="7" r="1.6" fill="currentColor"></circle>
                        <circle cx="21" cy="4" r="1.6" fill="currentColor"></circle>
                        <circle cx="27" cy="8" r="1.6" fill="currentColor"></circle>
                        <circle cx="27" cy="16" r="1.6" fill="currentColor"></circle>
                    </svg>
                `;
            case 'line':
                return `
                    <svg viewBox="0 0 32 20" aria-hidden="true">
                        <line x1="5" y1="15" x2="27" y2="5" stroke="currentColor" stroke-width="2" stroke-linecap="round"></line>
                    </svg>
                `;
            default:
                return '';
        }
    }

    function setShapeActionButtonGraphic(buttonId, label, iconName) {
        const button = document.getElementById(buttonId);
        if (!button) return;
        ensureShapeButtonIconStyles();
        button.classList.add('shape-icon-button');
        button.innerHTML = `
            <span class="shape-button-icon">${getShapeButtonIcon(iconName)}</span>
            <span class="shape-button-label">${label}</span>
        `;
        button.setAttribute('aria-label', label);
        button.title = label;
    }

    function applyShapePaletteGraphics() {
        setShapeActionButtonGraphic('addRect', 'Rectangle', 'rectangle');
        setShapeActionButtonGraphic('addCircle', 'Circle', 'circle');
        setShapeActionButtonGraphic('addTriangle', 'Triangle', 'triangle');
        setShapeActionButtonGraphic('addTrapezoid', 'Trapezoid', 'trapezoid');
        setShapeActionButtonGraphic('addGablePanel', 'Gable panel', 'gable');
        setShapeActionButtonGraphic('addHillPanel', 'Hill panel', 'hill');
        setShapeActionButtonGraphic('addModularShape', 'Modular shape', 'modular');
        setShapeActionButtonGraphic('addLine', 'Line', 'line');
    }

    function getGablePanelPath(width, height, bottomRadius = 20) {
        const w = Math.max(1, Number(width || 1));
        const h = Math.max(1, Number(height || 1));
        const r = Math.max(0, Math.min(Number(bottomRadius || 0), w * 0.12, h * 0.12));

        // Client-style gable: clean angled roof from left shoulder to centre peak to right shoulder.
        const roofBaseY = Math.round(h * 0.23);
        const apexX = w / 2;
        const apexY = 0;

        return `M 0 ${roofBaseY}
        L ${apexX} ${apexY}
        L ${w} ${roofBaseY}
        L ${w} ${h - r}
        Q ${w} ${h} ${w - r} ${h}
        L ${r} ${h}
        Q 0 ${h} 0 ${h - r}
        Z`;
    }

    function getHillPanelPath(width, height, bottomRadius = 20) {
        const {
            w,
            h,
            shoulderY,
            peakY,
            leftControl1X,
            leftControl2X,
            rightControl1X,
            rightControl2X,
        } = getSmoothHillGeometry(width, height);

        const r = Math.max(
            0,
            Math.min(Number(bottomRadius || 0), w * 0.12, h * 0.12),
        );

        return `M 0 ${shoulderY}
        C ${leftControl1X} ${shoulderY},
          ${leftControl2X} ${peakY},
          ${w * 0.5} ${peakY}
        C ${rightControl1X} ${peakY},
          ${rightControl2X} ${shoulderY},
          ${w} ${shoulderY}
        L ${w} ${h - r}
        Q ${w} ${h} ${w - r} ${h}
        L ${r} ${h}
        Q 0 ${h} 0 ${h - r}
        Z`;
    }



    function bindCommonEvents() {
        document.querySelectorAll('.tab').forEach((tab) => {
            tab.addEventListener('click', () => activateTab(tab.dataset.tab));
        });

        addOptionalElementListener(
            'btnApplyAnim',
            'click',
            assignAnimationToSelection,
        );
        addOptionalElementListener('btnPreviewSelectedAnim', 'click', () =>
            previewSelectedAnimation(false),
        );
        addOptionalElementListener(
            'btnPreviewSceneAnim',
            'click',
            previewSceneAnimation,
        );
        addOptionalElementListener(
            'btnClearAnim',
            'click',
            clearAnimationFromSelection,
        );
        addOptionalElementListener('btnStopAnim', 'click', () =>
            stopAnimationPreview(false),
        );

        addOptionalElementListener('btnUndo', 'click', () => {
            undo();
            activateToolbar('btnUndo');
        });
        addOptionalElementListener('btnRedo', 'click', () => {
            redo();
            activateToolbar('btnRedo');
        });
        addOptionalElementListener('btnText', 'click', addText);
        addOptionalElementListener('addTextBtn', 'click', addText);
        addOptionalElementListener('btnShapes', 'click', () => {
            activateToolbar('btnShapes');
            activateTab('shape');
        });
        addOptionalElementListener('emptyAddText', 'click', () => {
            const addTextButton = getOptionalElement('addTextBtn');
            const toolbarTextButton = getOptionalElement('btnText');
            if (addTextButton) {
                addTextButton.click();
                return;
            }
            if (toolbarTextButton) {
                toolbarTextButton.click();
                return;
            }
            addText();
        });
        addOptionalElementListener('emptyUploadImage', 'click', () => {
            const toolbarImageButton = getOptionalElement('btnImage');
            const uploadInput = getOptionalElement('imageUpload');
            if (toolbarImageButton) {
                toolbarImageButton.click();
                return;
            }
            uploadInput?.click();
        });
        addOptionalElementListener('emptyAddShape', 'click', () => {
            activateToolbar('btnShapes');
            activateTab('shape');
        });
        addOptionalElementListener('emptyChangeBackground', 'click', () => {
            activateTab('design');
            focusSidebarControl('canvasBg');
        });
        addOptionalElementListener('emptyOpenGuides', 'click', () => {
            activateTab('guides');
            focusSidebarControl('guideList');
        });
        addOptionalElementListener('btnImage', 'click', () =>
            getOptionalElement('imageUpload')?.click(),
        );
        addOptionalElementListener('uploadImageBtn', 'click', () =>
            getOptionalElement('imageUpload')?.click(),
        );
        addOptionalElementListener('toggleStockBtn', 'click', () => {
            activateToolbar('btnImage');
            activateTab('image');
            toggleStockLibrary();
        });
        addOptionalElementListener('btnReset', 'click', resetCanvas);
        addOptionalElementListener('btnZoomIn', 'click', () => {
                currentZoom = clamp(currentZoom + 0.1, 0.2, 2.0);
            applyCanvasZoom();
            activateToolbar('btnZoomIn');
        });
        addOptionalElementListener('btnZoomOut', 'click', () => {
                currentZoom = clamp(currentZoom - 0.1, 0.2, 2.0);
            applyCanvasZoom();
            activateToolbar('btnZoomOut');
        });

        if (exportButton) {
            exportButton.addEventListener('click', (event) => {
                event.stopPropagation();
                toggleExportMenu();
                activateToolbar('btnExport');
            });
        }

        if (exportEmailForm) {
            exportEmailForm.addEventListener('submit', async (event) => {
                event.preventDefault();
                await submitExportEmailGate();
            });
        }

        [exportEmailCancel, exportEmailClose].forEach((button) => {
            button?.addEventListener('click', closeExportEmailModal);
        });

        exportEmailModal?.addEventListener('click', (event) => {
            if (event.target === exportEmailModal) {
                closeExportEmailModal();
            }
        });

        addOptionalElementListener('toggleLeftSidebar', 'click', () =>
            toggleSidebar('left'),
        );
        addOptionalElementListener('toggleRightSidebar', 'click', () =>
            toggleSidebar('right'),
        );
        addOptionalElementListener('restoreLeftSidebar', 'click', () =>
            toggleSidebar('left'),
        );
        addOptionalElementListener('restoreRightSidebar', 'click', () =>
            toggleSidebar('right'),
        );

        const floatingToolbarActions = document.getElementById(
            'floatingObjectToolbarActions',
        );
        const floatingToolbarMenu = document.getElementById(
            'floatingObjectToolbarMenu',
        );

        const resolveToolbarAction = (target) => {
            const action = target?.closest?.('[data-toolbar-action]')?.dataset
                ?.toolbarAction;
            if (action) {
                return action;
            }

            const field = target?.closest?.('[data-toolbar-field]')?.dataset
                ?.toolbarField;
            if (field) {
                return field;
            }

            return '';
        };

        floatingToolbarActions?.addEventListener('click', (event) => {
            const action = resolveToolbarAction(event.target);
            if (!action) return;
            event.preventDefault();
            event.stopPropagation();
            runToolbarAction(action, 'floating-toolbar');
        });

        floatingToolbarMenu?.addEventListener('click', (event) => {
            const action = resolveToolbarAction(event.target);
            if (!action) return;
            event.preventDefault();
            event.stopPropagation();
            runToolbarAction(action, 'floating-toolbar');
        });

        document.addEventListener('click', (event) => {
            const target = event.target;
            if (
                !target?.closest?.('#floatingObjectToolbar') &&
                !target?.closest?.('#floatingObjectToolbarMenu')
            ) {
                hideContextualToolbarMenu();
            }
        });

        const boardTypeSelect = document.getElementById('boardTypeSelect');
        const boardStyleSelect = document.getElementById('boardStyleSelect');
        const boardFinishSelect = document.getElementById('boardFinishSelect');
        const boardSizeSelect = document.getElementById('boardSizeSelect');
        const deliveryOptionSelect = document.getElementById(
            'deliveryOptionSelect',
        );
        const addTemplateButton = document.getElementById('addTemplate');

        boardTypeSelect?.addEventListener('change', async (event) => {
            honourBoardPricingState.boardTypeKey = event.target.value;
            honourBoardPricingState.boardStyleKey = '';
            honourBoardPricingState.templateId = '';
            honourBoardPricingState.finishKey = '';
            honourBoardPricingState.extras = {};
            setupHonourBoardPricingPanel({ preserveCurrentSizeKey: true });
            renderTemplateSidebar();
            await syncRemoteTemplates();
        });

        boardStyleSelect?.addEventListener('change', async (event) => {
            honourBoardPricingState.boardStyleKey = event.target.value;
            honourBoardPricingState.finishKey = '';
            setupHonourBoardPricingPanel({ preserveCurrentSizeKey: true });
            renderTemplateSidebar();
            await syncRemoteTemplates();
            await loadBoardVariantForCurrentSelection({
                allowPrototypeFallback: true,
            }).catch((error) => {
                console.error(
                    'Template load failed after style change:',
                    error,
                );
            });
        });

        boardFinishSelect?.addEventListener('change', (event) => {
            const nextFinishKey = String(event.target.value || '');
            setBoardFinish(nextFinishKey, 'board-select');
            loadBoardVariantForCurrentSelection({
                finishKey: nextFinishKey,
                allowPrototypeFallback: true,
            }).catch((error) => {
                console.error(
                    'Template reload failed after finish change:',
                    error,
                );
            });
        });

        boardSizeSelect?.addEventListener('change', async (event) => {
            honourBoardPricingState.sizeKey = event.target.value;
            logTemplateSizeHydration('board-size-change', {
                boardTypeKey: honourBoardPricingState.boardTypeKey || '',
                boardStyleKey: honourBoardPricingState.boardStyleKey || '',
                boardSizeKey: honourBoardPricingState.sizeKey || '',
            });
            syncPricingSummaryUI();
            renderTemplateSidebar();
            await syncRemoteTemplates();
            await loadBoardVariantForCurrentSelection({
                allowPrototypeFallback: true,
            }).catch((error) => {
                console.error(
                    'Template reload failed after size change:',
                    error,
                );
            });
        });

        deliveryOptionSelect?.addEventListener('change', (event) => {
            honourBoardPricingState.deliveryOptionId = event.target.value;
            honourBoardPricingState.deliveryAddress = '';
            syncDeliveryAddressUI();
            syncPricingSummaryUI();
        });

        deliveryAddressInput?.addEventListener('input', (event) => {
            honourBoardPricingState.deliveryAddress = String(
                event.target.value || '',
            ).trim();
        });

        addTemplateButton?.addEventListener('click', async () => {
            const templateId =
                honourBoardPricingState.templateId ||
                addTemplateButton.dataset.defaultTemplateId ||
                '';
            if (
                !honourBoardPricingState.boardTypeKey ||
                !honourBoardPricingState.boardStyleKey
            ) {
                showStatus(
                    isTemplateMode
                        ? 'Select a board type and template style first.'
                        : 'Select a board type and style first.',
                    'info',
                );
                return;
            }

            const loaded = await loadBoardVariantForCurrentSelection({
                allowPrototypeFallback: true,
            });

            if (!loaded) {
                await loadTemplate(templateId);
            }
        });

        if (!isPublicMode) {
            addDocumentListener('click', (event) => {
                const menu = ensureExportMenu();
                if (menu.hidden) return;
                if (
                    event.target.closest('#exportMenu') ||
                    event.target.closest('#btnExport')
                )
                    return;
                hideExportMenu();
            });
        }

        addOptionalElementListener('btnPreview', 'click', () => {
            if (getActiveObject()) previewSelectedAnimation(true);
            else previewSceneAnimation();
        });
        if (!isPublicMode) {
            addOptionalElementListener(
                'btnOrientation',
                'click',
                toggleOrientation,
            );
            addOptionalElementListener(
                'btnPublish',
                'click',
                publishCurrentSlide,
            );
        } else {
            addOptionalElementListener('btnQuotePdf', 'click', () =>
                openExportEmailModal('pdf'),
            );
        }

        ensureShapeActionButton('addTrapezoid', 'Trapezoid', {
            anchorId: 'addTriangle',
            beforeId: 'addLine',
        });
        ensureShapeActionButton('addGablePanel', 'Gable panel', {
            anchorId: 'addTriangle',
            beforeId: 'addLine',
        });
        ensureShapeActionButton('addHillPanel', 'Hill panel', {
            anchorId: 'addTriangle',
            beforeId: 'addLine',
        });
        ensureShapeActionButton('addModularShape', 'Modular shape', {
            anchorId: 'addTriangle',
            beforeId: 'addLine',
        });
        applyShapePaletteGraphics();

        addOptionalElementListener('addRect', 'click', () => addShape('rect'));
        addOptionalElementListener('addCircle', 'click', () =>
            addShape('circle'),
        );
        addOptionalElementListener('addTriangle', 'click', () =>
            addShape('triangle'),
        );
        addOptionalElementListener('addTrapezoid', 'click', () =>
            addShape('trapezoid'),
        );
        addOptionalElementListener('addGablePanel', 'click', () =>
            addShape('gable-panel'),
        );
        addOptionalElementListener('addHillPanel', 'click', () =>
            addShape('hill-panel'),
        );
        addOptionalElementListener('addModularShape', 'click', () =>
            addShape('modular-shape'),
        );
        addOptionalElementListener('addLine', 'click', () => addShape('line'));
        addOptionalElementListener('selectionQuickAddText', 'click', addText);
        addOptionalElementListener('selectionQuickUploadImage', 'click', () =>
            getOptionalElement('btnImage')?.click(),
        );
        addOptionalElementListener('selectionQuickAddShape', 'click', () => {
            activateTab('shape');
            focusSidebarControl('addRect');
        });
        addOptionalElementListener('selectionQuickOpenGuides', 'click', () => {
            activateTab('guides');
            focusSidebarControl('guideList');
        });

        ensureCanvasSizePanel();
        ensureModularShapePanel();

        addOptionalElementListener('imageUpload', 'change', (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = async (event) => {
                    try {
                        const source = event.target.result;
                        const editorRole = await detectUploadedLogoRole(source);
                        await loadImageFromData(source, {
                            editorRole,
                            name:
                                editorRole === 'vinyl-logo'
                                    ? 'vinyl-logo'
                                    : 'printed-logo',
                        });
                        syncEditorDrivenOptionalExtras();
                    } catch (error) {
                        console.error('Image upload failed:', error);
                        showStatus(
                            error.message ||
                            'Unable to place the selected image on the canvas.',
                            'error',
                            true,
                        );
                    } finally {
                        e.target.value = '';
                    }
                };
                reader.readAsDataURL(file);
            });

        document
            .querySelectorAll('#brightness, #contrast, #saturation, #blur')
            .forEach((el) => el.addEventListener('input', applyImageFilters));
        addOptionalElementListener('resetImage', 'click', () => {
            ['brightness', 'contrast', 'saturation', 'blur'].forEach((id) => {
                const field = getOptionalElement(id);
                if (field) field.value = 0;
            });
            applyImageFilters();
            saveState();
        });
        addOptionalElementListener(
            'deleteImage',
            'click',
            deleteActiveObject,
        );
        addOptionalElementListener(
            'duplicateImage',
            'click',
            duplicateActiveObject,
        );

        addOptionalElementListener('posX', 'change', (e) =>
            updateActiveObject('left', Number(e.target.value || 0)),
        );
        addOptionalElementListener('posY', 'change', (e) =>
            updateActiveObject('top', Number(e.target.value || 0)),
        );
        addOptionalElementListener('rotation', 'change', (e) =>
            updateActiveObject('angle', Number(e.target.value || 0)),
        );
        addOptionalElementListener('objW', 'change', (e) =>
            resizeActiveObject('w', e.target.value),
        );
        addOptionalElementListener('objH', 'change', (e) =>
            resizeActiveObject('h', e.target.value),
        );
        addOptionalElementListener('radius', 'change', (e) => {
            const value = Number(e.target.value || 0);
            forEachSelectedCanvasObject((obj) => {
                if (obj.type === 'rect') {
                    obj.set({
                        rx: value,
                        ry: value,
                    });
                    updateObjectCoords(obj);
                    return true;
                }
                if (obj.type === 'circle') {
                    obj.set({
                        radius: Math.max(1, value),
                    });
                    updateObjectCoords(obj);
                    return true;
                }
                return false;
            });
        });

        addOptionalElementListener('fontFamily', 'change', (e) =>
            updateActiveObject('fontFamily', e.target.value),
        );
        addOptionalElementListener('fontWeight', 'change', (e) =>
            updateActiveObject('fontWeight', e.target.value),
        );
        addOptionalElementListener('fontSize', 'input', (e) =>
            handleFontSizeInput(e.target.value),
        );
        addOptionalElementListener('fontSize', 'change', (e) =>
            handleFontSizeInput(e.target.value),
        );
        addOptionalElementListener('charSpacing', 'change', (e) =>
            updateActiveObject('charSpacing', Number(e.target.value || 0)),
        );

        addOptionalElementListener('txtAlignLeft', 'click', () =>
            updateActiveObject('textAlign', 'left'),
        );
        addOptionalElementListener('txtAlignCenter', 'click', () =>
            updateActiveObject('textAlign', 'center'),
        );
        addOptionalElementListener('txtAlignRight', 'click', () =>
            updateActiveObject('textAlign', 'right'),
        );
        addOptionalElementListener('toggleBold', 'click', () => {
            const primaryTextObject = getSelectionPrimaryObject((obj) =>
                ['i-text', 'textbox', 'text'].includes(obj.type),
            );
            if (!primaryTextObject) return;
            const nextWeight =
                String(primaryTextObject.fontWeight) === '700' ? '400' : '700';
            forEachSelectedCanvasObject((obj) => {
                if (!['i-text', 'textbox', 'text'].includes(obj.type)) return false;
                obj.set('fontWeight', nextWeight);
                refreshTextObjectLayout(obj);
                updateObjectCoords(obj);
                return true;
            });
        });
        addOptionalElementListener('toggleItalic', 'click', () => {
            const primaryTextObject = getSelectionPrimaryObject((obj) =>
                ['i-text', 'textbox', 'text'].includes(obj.type),
            );
            if (!primaryTextObject) return;
            const nextStyle =
                primaryTextObject.fontStyle === 'italic' ? 'normal' : 'italic';
            forEachSelectedCanvasObject((obj) => {
                if (!['i-text', 'textbox', 'text'].includes(obj.type)) return false;
                obj.set('fontStyle', nextStyle);
                refreshTextObjectLayout(obj);
                updateObjectCoords(obj);
                return true;
            });
        });
        addOptionalElementListener('toggleUnderline', 'click', () => {
            const primaryTextObject = getSelectionPrimaryObject((obj) =>
                ['i-text', 'textbox', 'text'].includes(obj.type),
            );
            if (!primaryTextObject) return;
            const nextUnderline = !primaryTextObject.underline;
            forEachSelectedCanvasObject((obj) => {
                if (!['i-text', 'textbox', 'text'].includes(obj.type)) return false;
                obj.set('underline', nextUnderline);
                refreshTextObjectLayout(obj);
                updateObjectCoords(obj);
                return true;
            });
        });

        addOptionalElementListener('shapeRadius', 'change', (e) => {
            const value = Number(e.target.value || 0);
            forEachSelectedCanvasObject((obj) => {
                if (obj.type !== 'rect') return false;
                obj.set({
                    rx: value,
                    ry: value,
                });
                updateObjectCoords(obj);
                return true;
            });
        });
        addOptionalElementListener('strokeWidth', 'change', (e) =>
            updateActiveObject('strokeWidth', Number(e.target.value || 0)),
        );
        addOptionalElementListener('strokeDash', 'change', (e) => {
            const dashValue = e.target.value === 'dash' ? [12, 6] : null;
            forEachSelectedCanvasObject((obj) => {
                if (
                    !['rect', 'circle', 'triangle', 'line', 'polygon', 'path'].includes(obj.type)
                )
                    return false;
                obj.set('strokeDashArray', dashValue);
                updateObjectCoords(obj);
                return true;
            });
        });

        addOptionalElementListener('alignLeft', 'click', () =>
            alignObject('left'),
        );
        addOptionalElementListener('alignCenter', 'click', () =>
            alignObject('centerX'),
        );
        addOptionalElementListener('alignRight', 'click', () =>
            alignObject('right'),
        );
        addOptionalElementListener('alignTop', 'click', () =>
            alignObject('top'),
        );
        addOptionalElementListener('centerVertical', 'click', () =>
            alignObject('centerY'),
        );
        addOptionalElementListener('alignBottom', 'click', () =>
            alignObject('bottom'),
        );
        addOptionalElementListener('centerHorizontal', 'click', () =>
            alignObject('centerX'),
        );
        addOptionalElementListener('bringFront', 'click', () => {
            if (!canvas) return;
            const selectedObjects = getSelectedCanvasObjects();
            if (!selectedObjects.length) return;
            selectedObjects.forEach((obj) => obj.bringToFront());
            canvas.requestRenderAll();
            saveState();
            updateSelectionUI();
        });
        addOptionalElementListener('sendBack', 'click', () => {
            if (!canvas) return;
            const selectedObjects = getSelectedCanvasObjects();
            if (!selectedObjects.length) return;
            selectedObjects
                .slice()
                .reverse()
                .forEach((obj) => obj.sendToBack());
            canvas.requestRenderAll();
            saveState();
            updateSelectionUI();
        });

        addOptionalElementListener('moveDown', 'click', () => {
            moveSelectedObjectsBy(0, 10);
        });
        addOptionalElementListener('moveRight', 'click', () => {
            moveSelectedObjectsBy(10, 0);
        });
        addOptionalElementListener('moveReset', 'click', () => {
            forEachSelectedCanvasObject((obj) => {
                obj.left = 0;
                obj.top = 0;
                updateObjectCoords(obj);
                return true;
            });
        });
        addOptionalElementListener('contentFit', 'click', fitContent);
        addOptionalElementListener('frameRatio', 'change', (e) =>
            setFrameRatio(e.target.value),
        );
        addOptionalElementListener('frameW', 'change', () =>
            setFrameRatio('custom'),
        );
        addOptionalElementListener('frameH', 'change', () =>
            setFrameRatio('custom'),
        );
        addOptionalElementListener('overflow', 'change', (e) => {
            holder.style.overflow = e.target.checked ? 'visible' : 'hidden';
        });

        document.querySelectorAll('.js-color-trigger').forEach((btn) => {
            btn.addEventListener('click', () =>
                openPicker(btn, btn.dataset.target),
            );
        });

        document.querySelectorAll('.js-color-hex').forEach((input) => {
            input.addEventListener('change', () => {
                const id = input.id;
                const valid = normalizeHex(input.value);
                if (!valid) return;
                applyColorToTarget(id, valid);
            });
        });

        ['textColor', 'fillColor', 'strokeColor', 'canvasBg'].forEach((id) => {
            const opField = getOptionalElement(id + 'Opacity');
            if (opField)
                opField.addEventListener('change', () =>
                    applyColorToTarget(
                        id,
                        getOptionalElement(id)?.value,
                        opField.value,
                    ),
                );
        });

        document.querySelectorAll('[data-clear]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const target = btn.dataset.clear;
                if (target === 'strokeColor')
                    applyColorToTarget(target, '#FFFFFF', 0);
                if (target === 'fillColor')
                    applyColorToTarget(target, '#000000', 0);
                if (target === 'textColor')
                    applyColorToTarget(target, '#000000', 100);
                if (target === 'canvasBg')
                    applyColorToTarget(target, '#FFFFFF', 100);
            });
        });

        addOptionalElementListener(
            'applyLightControls',
            'click',
            applyLightSelectionControls,
        );
        addOptionalElementListener(
            'applyDarkControls',
            'click',
            applyDarkSelectionControls,
        );

        const guideList = document.getElementById('guideList');
        const toggleGuidesVisibilityButton = document.getElementById(
            'toggleGuidesVisibility',
        );
        const toggleGuideSnapButton =
            document.getElementById('toggleGuideSnap');
        const clearAllGuidesButton = document.getElementById('clearAllGuides');

        if (guideList) {
            guideList.addEventListener('click', (event) => {
                const colorTrigger = event.target.closest(
                    '[data-guide-color-trigger]',
                );
                if (colorTrigger) {
                    event.preventDefault();
                    event.stopPropagation();
                    openPicker(
                        colorTrigger,
                        `guide:${colorTrigger.dataset.guideColorTrigger}`,
                    );
                    return;
                }

                const actionButton = event.target.closest(
                    '[data-guide-action]',
                );
                if (actionButton) {
                    event.preventDefault();
                    event.stopPropagation();

                    if (!guideManager) return;

                    const guideId = actionButton.dataset.guideId;
                    const action = actionButton.dataset.guideAction;
                    const state = guideManager.getState();
                    const guide = state.guides.find(
                        (item) => item.id === guideId,
                    );

                    if (action === 'toggle-visible' && guide) {
                        guideManager.updateGuide(guideId, {
                            visible: guide.visible === false,
                        });
                        return;
                    }

                    if (action === 'toggle-lock' && guide) {
                        guideManager.updateGuide(guideId, {
                            locked: !guide.locked,
                        });
                        return;
                    }

                    if (action === 'delete') {
                        guideManager.removeGuide(guideId);
                    }

                    return;
                }

                const row = event.target.closest('[data-guide-row]');
                if (row && guideManager) {
                    guideManager.selectGuide(row.dataset.guideRow);
                }
            });

            guideList.addEventListener('change', (event) => {
                const styleSelect = event.target.closest('[data-guide-style]');
                if (!styleSelect || !guideManager) return;
                guideManager.updateGuide(styleSelect.dataset.guideStyle, {
                    style: styleSelect.value,
                });
            });
        }

        if (toggleGuidesVisibilityButton) {
            toggleGuidesVisibilityButton.addEventListener('click', () => {
                if (!guideManager) return;
                const state = guideManager.getState();
                guideManager.setShowGuides(!state.showGuides);
            });
        }

        if (toggleGuideSnapButton) {
            toggleGuideSnapButton.addEventListener('click', () => {
                if (!guideManager) return;
                const state = guideManager.getState();
                guideManager.setSnapEnabled(!state.snapEnabled);
            });
        }

        if (clearAllGuidesButton) {
            clearAllGuidesButton.addEventListener('click', () => {
                if (!guideManager) return;
                guideManager.clearAllGuides();
            });
        }

        const pickerCloseButton = document.getElementById('pickerClose');
        const pickerGradient = document.getElementById('pickerGradient');
        const pickerHue = document.getElementById('pickerHue');

        if (pickerHex && pickerOpacity && pickerOpacityText && nativeColorInput) {
            pickerHex.addEventListener('change', () => {
                const valid = normalizeHex(pickerHex.value);
                if (!valid) return;
                pickerHex.value = valid;
                nativeColorInput.value = valid;
                syncPickerFromHex(valid);
                applyPickedColor(valid);
            });
            pickerOpacity.addEventListener('input', () => {
                pickerOpacityText.value = pickerOpacity.value;
                if (activeColorField)
                    applyColorToTarget(
                        activeColorField,
                        pickerHex.value,
                        pickerOpacity.value,
                    );
            });
            pickerOpacityText.addEventListener('change', () => {
                pickerOpacity.value = clamp(
                    Number(pickerOpacityText.value || 100),
                    0,
                    100,
                );
                pickerOpacityText.value = pickerOpacity.value;
                if (activeColorField)
                    applyColorToTarget(
                        activeColorField,
                        pickerHex.value,
                        pickerOpacity.value,
                    );
            });
        }

        pickerCloseButton?.addEventListener('click', closePicker);
        pickerGradient?.addEventListener('dblclick', () => nativeColorInput?.click());
        pickerHue?.addEventListener('input', (e) => {
            pickerState.h = Number(e.target.value || 0);
            syncPickerVisuals();
            applyPickedColor(
                hsvToHex(pickerState.h, pickerState.s, pickerState.v),
            );
        });
        pickerGradient?.addEventListener('mousedown', (e) => {
            pickerState.dragging = true;
            samplePickerPoint(e.clientX, e.clientY);
        });
        addDocumentListener('mousemove', (e) => {
            if (!picker || !pickerState.dragging || picker.style.display !== 'block')
                return;
            samplePickerPoint(e.clientX, e.clientY);
        });
        addDocumentListener('mouseup', () => {
            pickerState.dragging = false;
        });
        nativeColorInput?.addEventListener('input', (e) => {
            const value = normalizeHex(e.target.value) || '#000000';
            syncPickerFromHex(value);
            applyPickedColor(value);
        });

        addDocumentListener('mousedown', (e) => {
            if (!picker || picker.style.display !== 'block') return;
            if (
                picker.contains(e.target) ||
                e.target.closest('.js-color-trigger') ||
                e.target.closest('[data-stop-color-trigger]')
            )
                return;
            closePicker();
        });

        renderTemplateSidebar();
        document.getElementById('addTemplate')?.addEventListener('click', () => {
            const defaultId =
                document.getElementById('addTemplate')?.dataset
                    .defaultTemplateId;
            if (defaultId) loadTemplate(defaultId);
        });

        addDocumentListener('keydown', (e) => {
            const activeElement = document.activeElement;
            const activeObject = getActiveObject();
            const isTypingInCanvasText = Boolean(
                activeObject && activeObject.isEditing,
            );

            if (
                guideManager &&
                typeof guideManager.handleKeydown === 'function' &&
                guideManager.handleKeydown(e)
            ) {
                return;
            }
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
                e.preventDefault();
                e.shiftKey ? redo() : undo();
                return;
            }
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
                e.preventDefault();
                redo();
                return;
            }
            if (
                (e.key === 'Delete' || e.key === 'Backspace') &&
                !isTextEntryElement(activeElement) &&
                !isTypingInCanvasText
            ) {
                deleteActiveObject();
                return;
            }
            if (
                ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(
                    e.key,
                ) &&
                !isTextEntryElement(activeElement) &&
                !isTypingInCanvasText &&
                !e.altKey &&
                !e.ctrlKey &&
                !e.metaKey
            ) {
                const step = e.shiftKey ? 10 : 1;
                const direction = {
                    ArrowUp: [0, -step],
                    ArrowDown: [0, step],
                    ArrowLeft: [-step, 0],
                    ArrowRight: [step, 0],
                }[e.key];
                if (
                    direction &&
                    moveSelectedObjectsBy(direction[0], direction[1])
                ) {
                    e.preventDefault();
                }
            }
        });

        const logoutButton = document.getElementById('editorLogout');
        const logoutForm = document.getElementById('editorLogoutForm');
        if (logoutButton && logoutForm) {
            logoutButton.addEventListener('click', () => logoutForm.submit());
        }
    }

    function bindCanvasEvents() {
        if (!canvas) return;
        canvas.on('after:render', () => {
            renderCanvasSnapGuides();
            scheduleFloatingToolbarUpdate();
        });
        canvas.on('selection:created', () => {
            clearCanvasSnapGuides();
            updateSelectionUI();
            scheduleFloatingToolbarUpdate();
        });
        canvas.on('selection:updated', () => {
            clearCanvasSnapGuides();
            updateSelectionUI();
            scheduleFloatingToolbarUpdate();
        });
        canvas.on('selection:cleared', () => {
            hideControlTooltip();
            hideHoverObjectLabel();
            hideContextualToolbarMenu();
            const floatingToolbar = document.getElementById('floatingObjectToolbar');
            if (floatingToolbar) {
                floatingToolbar.hidden = true;
            }
            syncFloatingToolbarDebugOverlay(null, null, null);
            toolbarState.floatingToolbarVisible = false;
            clearCanvasSnapGuides();
            if (canvas) canvas.defaultCursor = 'default';
            updateSelectionUI();
        });
        canvas.on('mouse:move', (event) => {
            handleCanvasControlTooltipMove(event);

            if (
                event?.target &&
                isModularShapeObject(event.target) &&
                !event.target.modularEditMode
            ) {
                showControlTooltip(
                    'Double-click to edit points',
                    event?.e || event,
                    'modular-shape-hint',
                );
                return;
            }

            if (!event?.target || !isModularShapeObject(event.target)) {
                hideControlTooltip();
            }

            if (event?.target && hoverLabelState.visible) {
                const label = getHoverLabelForObject(event.target);
                if (label) {
                    showHoverObjectLabel(label, event);
                }
            }
        });
        canvas.on('mouse:down', (event) => {
            hideControlTooltip();
            hideHoverObjectLabel();
            if (!event?.target) {
                applyCanvasDragSelectionTheme();
            }

            const target = event?.target;
            snapGuidePointerState.clickTarget = target || null;
            snapGuidePointerState.dragged = false;
            if (target) {
                clearCanvasSnapGuides();
            }
            if (
                isModularShapeObject(target) &&
                target.modularEditMode &&
                event?.e &&
                typeof canvas.getPointer === 'function'
            ) {
                const pointer = canvas.getPointer(event.e);
                selectModularPolygonPointAtPointer(target, pointer);
            }
        });
        canvas.on('mouse:up', () => {
            const clickedTarget = snapGuidePointerState.clickTarget;
            const dragged = snapGuidePointerState.dragged;
            snapGuidePointerState.clickTarget = null;
            snapGuidePointerState.dragged = false;

            if (!clickedTarget || dragged) {
                return;
            }

            const activeObject = typeof canvas.getActiveObject === 'function'
                ? canvas.getActiveObject()
                : null;
            const clickedObjectIsSelected =
                activeObject === clickedTarget ||
                (activeObject &&
                    activeObject.type === 'activeSelection' &&
                    typeof activeObject.contains === 'function' &&
                    activeObject.contains(clickedTarget));

            if (!clickedObjectIsSelected) {
                return;
            }

            clearCanvasSnapGuides();
            applyCanvasSnappingAndMeasurements(clickedTarget, {
                allowSnapping: false,
                clearDelay: 120,
            });
            scheduleFloatingToolbarUpdate(clickedTarget || getActiveObject());
        });
        canvas.on('mouse:out', () => {
            hideControlTooltip();
            hideHoverObjectLabel();
            snapGuidePointerState.clickTarget = null;
            snapGuidePointerState.dragged = false;
            clearCanvasSnapGuides();
            if (canvas) canvas.defaultCursor = 'default';
        });
        canvas.on('mouse:over', (event) => {
            if (isModularShapeObject(event?.target) && !event.target.modularEditMode) {
                canvas.defaultCursor = 'pointer';
                showControlTooltip(
                    'Double-click to edit points',
                    event?.e || event,
                    'modular-shape-hint',
                );
                hideHoverObjectLabel();
                return;
            }

            const label = getHoverLabelForObject(event?.target);
            if (label) {
                canvas.defaultCursor = 'default';
                showHoverObjectLabel(label, event);
            }
        });
        canvas.on('mouse:dblclick', (event) => {
            if (isModularShapeObject(event?.target)) {
                hideControlTooltip();
                hideHoverObjectLabel();
                canvas.setActiveObject(event.target);
                toggleModularPolygonEditMode(event.target);
                updateSelectionUI();
            }
        });
        canvas.on('object:moving', (event) => {
            hideControlTooltip();
            if (event && event.target) {
                snapGuidePointerState.dragged = true;
                keepObjectWithinCanvasBounds(event.target);
                applyCanvasSnappingAndMeasurements(event.target);
                keepObjectWithinCanvasBounds(event.target);
                scheduleFloatingToolbarUpdate(event.target);
            }
        });
        canvas.on('object:scaling', () => {
            hideControlTooltip();
            snapGuidePointerState.dragged = true;
            clearCanvasSnapGuides();
            scheduleFloatingToolbarUpdate();
        });
        canvas.on('object:rotating', () => {
            hideControlTooltip();
            snapGuidePointerState.dragged = true;
            clearCanvasSnapGuides();
            scheduleFloatingToolbarUpdate();
        });
        canvas.on('before:transform', () => {
            hideControlTooltip();
            hideHoverObjectLabel();
            clearCanvasSnapGuides();
        });
        canvas.on('object:modified', () => {
            snapGuidePointerState.clickTarget = null;
            snapGuidePointerState.dragged = false;
            clearCanvasSnapGuides();
            hideControlTooltip();
            const activeObject = canvas.getActiveObject();
            if (activeObject?.type === 'image') {
                normalizeObjectIntoVisibleBounds(activeObject);
            }
            saveState();
            updateSelectionUI();
            scheduleFloatingToolbarUpdate(activeObject);
            syncEditorDrivenOptionalExtras();
            syncEditorWatermarkOverlay();
        });
        canvas.on('text:changed', () => {
            syncEditorDrivenOptionalExtras();
        });
        canvas.on('object:added', (event) => {
            if (event?.target) applySelectionControlThemeToObject(event.target);
            if (!isRestoring) {
                saveState();
                syncEditorDrivenOptionalExtras();
                syncEditorWatermarkOverlay();
            }
        });
        canvas.on('object:removed', (event) => {
            hideControlTooltip();
            if (
                event?.target &&
                String(event.target.boardFinishTargetId || '') ===
                    currentBoardFinishTargetId
            ) {
                currentBoardFinishTargetId = '';
            }
            clearBoardFinishTargetIfStale();
            if (!isRestoring) {
                saveState();
                syncEditorDrivenOptionalExtras();
                syncEditorWatermarkOverlay();
            }
        });
        if (canvas.upperCanvasEl) {
            canvas.upperCanvasEl.addEventListener(
                'mouseleave',
                hideControlTooltip,
            );
            canvas.upperCanvasEl.addEventListener(
                'mousedown',
                hideControlTooltip,
            );
        }
    }

    function runSelfTests() {
        const tests = [];

        function test(name, fn) {
            try {
                fn();
                tests.push({
                    name,
                    pass: true,
                });
            } catch (error) {
                tests.push({
                    name,
                    pass: false,
                    error,
                });
            }
        }

        test('normalizeHex expands 3-digit hex', () => {
            if (normalizeHex('#abc') !== '#AABBCC')
                throw new Error('Expected #AABBCC');
        });
        test('normalizeHex keeps valid 6-digit hex', () => {
            if (normalizeHex('a80000') !== '#A80000')
                throw new Error('Expected #A80000');
        });
        test('rgbaFromHex returns expected rgba string', () => {
            if (rgbaFromHex('#FF0000', 50) !== 'rgba(255, 0, 0, 0.5)')
                throw new Error('Incorrect rgba output');
        });
        test('hexFromColor parses rgba', () => {
            if (hexFromColor('rgba(168, 0, 0, 0.5)') !== '#A80000')
                throw new Error('Expected #A80000');
        });
        test('fabric availability check is boolean-safe', () => {
            const result = canUseFabric();
            if (typeof result !== 'boolean')
                throw new Error('Expected boolean');
        });

        const failed = tests.filter((t) => !t.pass);
        if (failed.length) {
            console.error('Self tests failed:', failed);
            showStatus(
                `Loaded with ${failed.length} self-test failure(s). Check console for details.`,
                'error',
                true,
            );
        } else {
            console.info(
                'Self tests passed:',
                tests.map((t) => t.name),
            );
        }
    }

    async function initCanvasApp() {
        try {
            showStatus('Loading Fabric.js editor…', 'info', true);
            await ensureFabricLoaded();
            clearStatus();
            patchFabricTextBaselineHandling();
            setupFabricCustomControls();
            ensureFloatingToolbarPortal();

            canvas = new window.fabric.Canvas('canvas', {
                width: 1920,
                height: 1080,
                backgroundColor: '#ffffff',
                preserveObjectStacking: true,
                selection: true,
            });
            setDesignCanvasSize(canvas.getWidth(), canvas.getHeight());
            applyCanvasDragSelectionTheme();

            guideManager = createGuideManager({ canvas });

            holder.dataset.baseWidth = String(canvas.getWidth());
            holder.dataset.baseHeight = String(canvas.getHeight());
            syncCanvasSizeInputs();
            buildSwatches();
            renderTemplateSidebar();
            renderStockImageLibrary();
            setupHonourBoardPricingPanel();
            syncCanvasBackgroundField();
            syncSelectionControlInputs();
            syncGuideInputs();
            applySelectionControlTheme({}, { silent: true });
            loadSidebarLayoutState();
            applySidebarLayoutState({ persist: false });
            updateContextualSelectionToolbars();
            fitCanvasToViewport({ preserveCenter: false });
            bindCanvasEvents();
            if (workspaceViewport) {
                const handleWorkspaceScroll = () => {
                    scheduleFloatingToolbarUpdate();
                };
                workspaceViewport.addEventListener('scroll', handleWorkspaceScroll, {
                    passive: true,
                });
                cleanupTasks.push(() => {
                    workspaceViewport.removeEventListener('scroll', handleWorkspaceScroll);
                });
            }
            addWindowListener('resize', () => {
                scheduleFloatingToolbarUpdate();
            });
            updateOrientationButton();
            syncPublishButtonLabel();
            await Promise.all([syncRemoteTemplates(), syncRemoteImages()]);
            if (isTemplateMode) {
                await loadInitialTemplate();
            } else {
                loadInitialSlide();
            }
            let restoredPersistedHistory = false;
            window.setTimeout(() => {
                if (!restoredPersistedHistory) {
                    restoredPersistedHistory = restorePersistedState();
                }
            }, 250);
            window.setTimeout(() => {
                if (!restoredPersistedHistory) {
                    saveState();
                }
            }, 3000);
            restorePersistedAiPricingSnapshot();
            await restorePersistedAiActionLog();
            window.setTimeout(() => {
                restorePersistedAiPricingSnapshot();
            }, 250);
            window.setTimeout(() => {
                restorePersistedAiPricingSnapshot();
            }, 3000);
            runSelfTests();
        } catch (error) {
            console.error('Editor failed to initialize:', error);
            showStatus(
                'Fabric.js failed to load in this environment. The UI is ready, but canvas editing is unavailable until the library can be loaded.',
                'error',
                true,
            );
        }
    }

    function cleanupEditorApp() {
        delete window.__creativeHonourEditorAiBridge;
        animationRuntime.rafIds.forEach((id) => cancelAnimationFrame(id));
        animationRuntime.rafIds.clear();
        animationRuntime.items.clear();
        animationRuntime.playing = false;

        if (guideManager && typeof guideManager.destroy === 'function') {
            guideManager.destroy();
            guideManager = null;
        }
        renderGuideControls();

        if (canvas && typeof canvas.dispose === 'function') {
            canvas.dispose();
        }

        if (exportMenu) {
            exportMenu.remove();
            exportMenu = null;
        }

        if (cropModalState.overlay) {
            cropModalState.overlay.remove();
        }

        if (controlTooltipState.element) {
            controlTooltipState.element.remove();
            controlTooltipState.element = null;
        }

        while (cleanupTasks.length > 0) {
            const cleanup = cleanupTasks.pop();
            if (cleanup) {
                cleanup();
            }
        }
    }
    bindCommonEvents();
    renderEditingAssistant();
    updateUxDebugState('boot');
    ensureAdvancedFillPanel();
    ensureExportMenu();
    buildSwatches();
    renderGuideControls();
    syncSelectionControlInputs();
    applyCanvasZoom({ preserveCenter: false });
    addWindowListener('resize', () => {
        applyCanvasZoom();
        hideExportMenu();
        positionPicker();
    });

    addWindowListener(
        'scroll',
        () => {
            positionPicker();
        },
        true,
    );
    runSelfTests();
    initCanvasApp();
    window.__creativeHonourEditorCleanup = cleanupEditorApp;
    return cleanupEditorApp;
};

if (document.getElementById('canvas')) {
    window.__creativeHonourEditorCleanup = window.mountCreativeHonourEditor();
}
