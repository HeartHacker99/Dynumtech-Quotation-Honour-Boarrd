(function() {
    const statusBanner = document.getElementById('statusBanner');
    const holder = document.getElementById('canvasHolder');
    const workspaceViewport = document.querySelector('.center-panel');
    const stageShell = document.querySelector('.stage-shell');
    const editorRulers = document.getElementById('editorRulers');
    const topRuler = document.getElementById('topRuler');
    const leftRuler = document.getElementById('leftRuler');
    const guidesOverlay = document.getElementById('guidesOverlay');
    const zoomLabel = document.getElementById('zoomLabel');
    const picker = document.getElementById('floatingPicker');
    const pickerHex = document.getElementById('pickerHex');
    const pickerOpacity = document.getElementById('pickerOpacity');
    const pickerOpacityText = document.getElementById('pickerOpacityText');
    const nativeColorInput = document.getElementById('nativeColorInput');
    const exportButton = document.getElementById('btnExport');
    const watermarkedExportButton = document.getElementById('btnExportt');
    const exportEmailModal = document.getElementById('exportEmailModal');
    const exportEmailForm = document.getElementById('exportEmailForm');
    const exportEmailInput = document.getElementById('exportEmailInput');
    const exportEmailError = document.getElementById('exportEmailError');
    const exportEmailCancel = document.getElementById('exportEmailCancel');
    const exportEmailClose = document.getElementById('exportEmailClose');
    const exportEmailSubmit = document.getElementById('exportEmailSubmit');
    let exportMenu = null;
    let watermarkImagePromise = null;
    let exportEmailPending = false;
    const EXPORT_EMAIL_STORAGE_KEY = 'chb_export_email';

    let canvas = null;
    let currentZoom = 0.5;
    let history = [];
    let historyIndex = -1;
    let isRestoring = false;
    let activeColorField = null;
    let activeTemplateId = null;
    const honourBoardPricingState = { boardTypeId: 'traditional-wooden', styleId: '', finishKey: '', sizeKey: '', extras: {} };
    const animationRuntime = { token: 0, items: new Map(), rafIds: new Set(), playing: false };
    const selectionControlTheme = { cornerColor: '#FFFFFF', borderColor: '#111111', cornerStrokeColor: '#111111' };
    const controlTooltipState = { element: null, visible: false, activeKey: '', activeText: '' };
    const cropModalState = { overlay: null, dialog: null, stage: null, previewCanvas: null, selectionEl: null, infoEl: null, applyButton: null, resetButton: null, closeButton: null, titleEl: null, helperEl: null, visible: false, imageTarget: null, sourceWidth: 0, sourceHeight: 0, displayWidth: 0, displayHeight: 0, originCropX: 0, originCropY: 0, selection: null, dragMode: '', activeHandle: '', startPointer: null, startSelection: null, pointerId: null, keyHandlerBound: false };
    const pickerState = { h: 0, s: 100, v: 100, dragging: false };
    const guidelineState = { guides: [], hidden: false, snap: true, selectedId: '', defaults: { horizontal: { color: '#2d7ff9', style: 'solid' }, vertical: { color: '#2d7ff9', style: 'solid' } }, drag: null, idCounter: 0 };
    let activePickerAnchor = null;
    const HISTORY_LIMIT = 60;
    const SERIALIZE_PROPS = Array.from(new Set([...(window.EDITOR_TEMPLATE_PROPS || []), 'selectable', 'name', 'editable', 'evented', 'editorAnimation']));
    const DEFAULT_ANIMATION = { preset: 'slide-up', duration: 900, delay: 0, stagger: 120, easing: 'easeOutCubic' };

    const inputIds = {
        posX: document.getElementById('posX'),
        posY: document.getElementById('posY'),
        objW: document.getElementById('objW'),
        objH: document.getElementById('objH'),
        rotation: document.getElementById('rotation'),
        radius: document.getElementById('radius')
    };

    const presetColors = [
        '#FFFFFF', '#F3F3F3', '#E4E4E4', '#D8D8D8', '#C5C5C5', '#9A9A9A', '#6F6F6F', '#4E4E4E',
        '#333333', '#111111', '#000000', '#F59E0B', '#424242', '#6B7280', '#F59E0B', '#26A269',
        '#F27D16', '#E96B72', '#F1B64C', '#E8C04C', '#32A852', '#53B567', '#4A90E2', '#3795D2', '#8E58D6'
    ];

    const fabricSources = [
        'https://cdnjs.cloudflare.com/ajax/libs/fabric.js/5.3.1/fabric.min.js',
        'https://cdn.jsdelivr.net/npm/fabric@5.3.1/dist/fabric.min.js',
        'https://unpkg.com/fabric@5.3.1/dist/fabric.min.js'
    ];

    const jsPdfSources = [
        'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
        'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',
        'https://unpkg.com/jspdf@2.5.1/dist/jspdf.umd.min.js'
    ];
    const stockImages = Array.from({ length: 10 }, (_, index) => {
        const number = index + 1;
        return {
            id: `stock-${number}`,
            label: `Stock image ${number}`,
            candidates: [
                `images/image-${number}.png`,
                `Images/image-${number}.png`
            ]
        };
    });


    function showStatus(message, type = 'info', persist = false) {
        statusBanner.textContent = message;
        statusBanner.className = `status-banner ${type}`;
        statusBanner.style.display = 'block';
        if (!persist) {
            window.clearTimeout(showStatus._timer);
            showStatus._timer = window.setTimeout(() => {
                statusBanner.style.display = 'none';
            }, 3500);
        }
    }

    function clearStatus() {
        statusBanner.style.display = 'none';
    }

    function buildSwatches() {
        const wrap = document.getElementById('pickerSwatches');
        wrap.innerHTML = '';
        presetColors.forEach(color => {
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
            value = '#' + value.slice(1).split('').map(x => x + x).join('');
        }
        return /^#[0-9A-Fa-f]{6}$/.test(value) ? value.toUpperCase() : null;
    }

    function setSwatch(targetId, color) {
        const swatch = document.getElementById('swatch-' + targetId);
        if (swatch) swatch.style.background = color || 'transparent';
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
        return '#' + [match[1], match[2], match[3]].map(v => Number(v).toString(16).padStart(2, '0')).join('').toUpperCase();
    }

    function alphaFromColor(color) {
        if (!color || typeof color !== 'string') return 100;
        const match = color.match(/rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/i);
        if (!match) return 100;
        return Math.round(Number(match[4]) * 100);
    }

    function getContrastHex(hex) {
        const value = normalizeHex(hex) || '#000000';
        const { r, g, b } = hexToRgb(value);
        const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        return luminance > 0.58 ? '#111111' : '#FFFFFF';
    }

    function syncSelectionControlInputs() {
        const controlColorField = document.getElementById('controlColor');
        const borderColorField = document.getElementById('controlBorderColor');
        if (controlColorField) controlColorField.value = selectionControlTheme.cornerColor;
        if (borderColorField) borderColorField.value = selectionControlTheme.borderColor;
        setSwatch('controlColor', selectionControlTheme.cornerColor);
        setSwatch('controlBorderColor', selectionControlTheme.borderColor);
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
            padding: typeof obj.padding === 'number' ? obj.padding : 0
        });
        syncCustomControlVisibilityForObject(obj);
        if (Array.isArray(obj._objects)) obj._objects.forEach(applySelectionControlThemeToObject);
        obj.setCoords();
    }

    function applySelectionControlTheme(values = {}, options = {}) {
        const cornerColor = normalizeHex(values.cornerColor || selectionControlTheme.cornerColor) || selectionControlTheme.cornerColor;
        const borderColor = normalizeHex(values.borderColor || selectionControlTheme.borderColor) || selectionControlTheme.borderColor;
        const cornerStrokeColor = normalizeHex(values.cornerStrokeColor || getContrastHex(cornerColor)) || getContrastHex(cornerColor);

        selectionControlTheme.cornerColor = cornerColor;
        selectionControlTheme.borderColor = borderColor;
        selectionControlTheme.cornerStrokeColor = cornerStrokeColor;
        syncSelectionControlInputs();

        if (typeof window.fabric !== 'undefined' && window.fabric?.Object?.prototype) {
            Object.assign(window.fabric.Object.prototype, {
                transparentCorners: false,
                cornerStyle: 'rect',
                cornerSize: 12,
                cornerColor,
                cornerStrokeColor,
                borderColor,
                borderScaleFactor: 1.5
            });
        }

        if (canvas) {
            canvas.selectionColor = rgbaFromHex(borderColor, 12);
            canvas.selectionBorderColor = borderColor;
            canvas.selectionLineWidth = 2;
            canvas.forEachObject(applySelectionControlThemeToObject);
            const activeObject = canvas.getActiveObject();
            if (activeObject) applySelectionControlThemeToObject(activeObject);
            canvas.requestRenderAll();
        }

        if (!options.silent) {
            showStatus('Selection controls updated.', 'info');
        }
    }

    function applyLightSelectionControls() {
        applySelectionControlTheme({ cornerColor: '#FFFFFF', borderColor: '#111111', cornerStrokeColor: '#111111' });
    }

    function applyDarkSelectionControls() {
        applySelectionControlTheme({ cornerColor: '#111111', borderColor: '#FFFFFF', cornerStrokeColor: '#FFFFFF' });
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
            transition: 'opacity 120ms ease'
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
        const viewportWidth = window.innerWidth || document.documentElement.clientWidth || 0;
        const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
        const rect = el.getBoundingClientRect();
        let left = event.clientX + offsetX;
        let top = event.clientY + offsetY;
        if (left + rect.width + 12 > viewportWidth) left = Math.max(8, event.clientX - rect.width - 12);
        if (top + rect.height + 12 > viewportHeight) top = Math.max(8, event.clientY - rect.height - 12);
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

    function getTooltipForControl(target, controlKey) {
        if (!target || !controlKey) return '';
        const control = target.controls?.[controlKey];
        if (!control) return '';
        if (typeof control.getVisibility === 'function' && !control.getVisibility(target, controlKey)) return '';
        return control.tooltip || '';
    }

    function getHoveredCustomControlInfo(event) {
        if (!canvas || !event || !window.fabric) return null;
        const fabric = window.fabric;
        const candidates = [];
        const activeObject = canvas.getActiveObject();
        const hoveredTarget = typeof canvas.findTarget === 'function' ? canvas.findTarget(event, false) : null;
        if (hoveredTarget) candidates.push(hoveredTarget);
        if (activeObject && !candidates.includes(activeObject)) candidates.push(activeObject);
        for (const target of candidates) {
            if (!target || typeof target._findTargetCorner !== 'function') continue;
            let controlKey = target.__corner || '';
            if (!controlKey) {
                try {
                    const pointer = canvas.getPointer(event, true);
                    controlKey = target._findTargetCorner(pointer, typeof fabric.util?.isTouchEvent === 'function' ? fabric.util.isTouchEvent(event) : false) || '';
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
            zIndex: '10000'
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
            overflow: 'hidden'
        });

        const header = document.createElement('div');
        Object.assign(header.style, {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            padding: '18px 22px 14px',
            borderBottom: '1px solid rgba(148, 163, 184, 0.22)'
        });

        const titleWrap = document.createElement('div');
        const title = document.createElement('div');
        title.textContent = 'Crop image';
        Object.assign(title.style, {
            fontSize: '18px',
            fontWeight: '700',
            letterSpacing: '0.01em'
        });
        const helper = document.createElement('div');
        helper.textContent = 'Drag inside the box to move it, or drag the handles to adjust the crop area.';
        Object.assign(helper.style, {
            marginTop: '4px',
            color: '#64748B',
            fontSize: '13px',
            lineHeight: '1.35'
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
            flex: '0 0 auto'
        });

        const body = document.createElement('div');
        Object.assign(body.style, {
            padding: '22px',
            overflow: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px'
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
            border: '1px solid rgba(148, 163, 184, 0.22)'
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
            background: 'repeating-conic-gradient(#E5E7EB 0% 25%, #F8FAFC 0% 50%) 50% / 20px 20px',
            touchAction: 'none',
            userSelect: 'none'
        });

        const previewCanvas = document.createElement('canvas');
        Object.assign(previewCanvas.style, {
            display: 'block',
            width: '100%',
            height: '100%'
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
            background: 'transparent'
        });

        const guides = document.createElement('div');
        Object.assign(guides.style, {
            position: 'absolute',
            inset: '0',
            backgroundImage: [
                'linear-gradient(to right, transparent 33.333%, rgba(255,255,255,0.65) 33.333%, rgba(255,255,255,0.65) calc(33.333% + 1px), transparent calc(33.333% + 1px), transparent 66.666%, rgba(255,255,255,0.65) 66.666%, rgba(255,255,255,0.65) calc(66.666% + 1px), transparent calc(66.666% + 1px))',
                'linear-gradient(to bottom, transparent 33.333%, rgba(255,255,255,0.65) 33.333%, rgba(255,255,255,0.65) calc(33.333% + 1px), transparent calc(33.333% + 1px), transparent 66.666%, rgba(255,255,255,0.65) 66.666%, rgba(255,255,255,0.65) calc(66.666% + 1px), transparent calc(66.666% + 1px))'
            ].join(','),
            pointerEvents: 'none'
        });
        selectionEl.appendChild(guides);

        const handlePositions = {
            nw: { left: '-6px', top: '-6px', cursor: 'nwse-resize' },
            n: { left: '50%', top: '-6px', transform: 'translateX(-50%)', cursor: 'ns-resize' },
            ne: { right: '-6px', top: '-6px', cursor: 'nesw-resize' },
            e: { right: '-6px', top: '50%', transform: 'translateY(-50%)', cursor: 'ew-resize' },
            se: { right: '-6px', bottom: '-6px', cursor: 'nwse-resize' },
            s: { left: '50%', bottom: '-6px', transform: 'translateX(-50%)', cursor: 'ns-resize' },
            sw: { left: '-6px', bottom: '-6px', cursor: 'nesw-resize' },
            w: { left: '-6px', top: '50%', transform: 'translateY(-50%)', cursor: 'ew-resize' }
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
                ...style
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
            flexWrap: 'wrap'
        });

        const info = document.createElement('div');
        info.textContent = 'Crop area: 0 × 0 px';
        Object.assign(info.style, {
            fontSize: '13px',
            color: '#334155',
            fontWeight: '600'
        });

        const footer = document.createElement('div');
        Object.assign(footer.style, {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: '10px',
            marginTop: '4px'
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
                background: variant === 'primary' ? '#2563EB' : variant === 'muted' ? '#E2E8F0' : '#F8FAFC',
                color: variant === 'primary' ? '#FFFFFF' : '#0F172A'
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
                height: rect.height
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
            const cropWidth = Math.max(1, Math.round(selection.width * sourceWidth / displayWidth));
            const cropHeight = Math.max(1, Math.round(selection.height * sourceHeight / displayHeight));
            cropModalState.infoEl.textContent = `Crop area: ${cropWidth} × ${cropHeight} px`;
        }

        function setFullCropSelection() {
            cropModalState.selection = {
                left: 0,
                top: 0,
                width: cropModalState.displayWidth,
                height: cropModalState.displayHeight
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
                ctx.clearRect(0, 0, cropModalState.previewCanvas.width, cropModalState.previewCanvas.height);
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
            let cropLeft = Math.round(selection.left * sourceWidth / displayWidth);
            let cropTop = Math.round(selection.top * sourceHeight / displayHeight);
            let nextWidth = Math.round(selection.width * sourceWidth / displayWidth);
            let nextHeight = Math.round(selection.height * sourceHeight / displayHeight);
            cropLeft = clamp(cropLeft, 0, Math.max(0, sourceWidth - 1));
            cropTop = clamp(cropTop, 0, Math.max(0, sourceHeight - 1));
            nextWidth = clamp(nextWidth, 1, sourceWidth - cropLeft);
            nextHeight = clamp(nextHeight, 1, sourceHeight - cropTop);
            if (nextWidth < 20 || nextHeight < 20) {
                showStatus('Crop area is too small. Please keep at least 20 × 20 pixels.', 'error');
                return false;
            }
            const cropChanged = cropLeft !== 0 || cropTop !== 0 || nextWidth !== sourceWidth || nextHeight !== sourceHeight;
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
                scaleY: scaledHeight / nextHeight
            });
            target.dirty = true;
            if (typeof target.setCoords === 'function') target.setCoords();
            canvas.setActiveObject(target);
            if (typeof canvas.requestRenderAll === 'function') canvas.requestRenderAll();
            if (typeof canvas.renderAll === 'function') canvas.renderAll();
            if (typeof target.fire === 'function') target.fire('modified');
            return commitVisualChange(target, 'Image crop applied.');
        }

        function updateSelectionFromInteraction(pointer, mode, handleName, startPointer, startSelection) {
            if (!startPointer || !startSelection) return;
            const minSize = 24;
            const stageWidth = cropModalState.displayWidth;
            const stageHeight = cropModalState.displayHeight;
            const dx = pointer.x - startPointer.x;
            const dy = pointer.y - startPointer.y;
            const next = { ...startSelection };

            if (mode === 'move') {
                next.left = clamp(startSelection.left + dx, 0, stageWidth - startSelection.width);
                next.top = clamp(startSelection.top + dy, 0, stageHeight - startSelection.height);
            } else if (mode === 'new') {
                const left = clamp(Math.min(startPointer.x, pointer.x), 0, stageWidth);
                const top = clamp(Math.min(startPointer.y, pointer.y), 0, stageHeight);
                const right = clamp(Math.max(startPointer.x, pointer.x), 0, stageWidth);
                const bottom = clamp(Math.max(startPointer.y, pointer.y), 0, stageHeight);
                next.left = left;
                next.top = top;
                next.width = Math.max(minSize, right - left);
                next.height = Math.max(minSize, bottom - top);
                if (next.left + next.width > stageWidth) next.width = stageWidth - next.left;
                if (next.top + next.height > stageHeight) next.height = stageHeight - next.top;
            } else if (mode === 'resize') {
                let left = startSelection.left;
                let top = startSelection.top;
                let right = startSelection.left + startSelection.width;
                let bottom = startSelection.top + startSelection.height;
                if (handleName.includes('w')) left = clamp(startSelection.left + dx, 0, right - minSize);
                if (handleName.includes('e')) right = clamp(startSelection.left + startSelection.width + dx, left + minSize, stageWidth);
                if (handleName.includes('n')) top = clamp(startSelection.top + dy, 0, bottom - minSize);
                if (handleName.includes('s')) bottom = clamp(startSelection.top + startSelection.height + dy, top + minSize, stageHeight);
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
            } else if (selection && event.target === cropModalState.selectionEl) {
                cropModalState.dragMode = 'move';
                cropModalState.activeHandle = '';
            } else {
                cropModalState.dragMode = 'new';
                cropModalState.activeHandle = '';
                cropModalState.startSelection = {
                    left: point.x,
                    top: point.y,
                    width: 1,
                    height: 1
                };
                cropModalState.selection = { ...cropModalState.startSelection };
                syncCropSelectionUI();
            }
            if (typeof cropModalState.stage.setPointerCapture === 'function') {
                try { cropModalState.stage.setPointerCapture(event.pointerId); } catch (error) {}
            }
            event.preventDefault();
        }

        function handleStagePointerMove(event) {
            if (!cropModalState.visible) return;
            if (!cropModalState.dragMode) return;
            if (cropModalState.pointerId !== null && event.pointerId !== cropModalState.pointerId) return;
            const point = eventPointWithinStage(event);
            updateSelectionFromInteraction(point, cropModalState.dragMode, cropModalState.activeHandle, cropModalState.startPointer, cropModalState.startSelection);
            event.preventDefault();
        }

        function stopStageInteraction(event) {
            if (cropModalState.pointerId !== null && event && event.pointerId !== undefined && event.pointerId !== cropModalState.pointerId) return;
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
            window.addEventListener('keydown', (event) => {
                if (!cropModalState.visible) return;
                if (event.key === 'Escape') {
                    event.preventDefault();
                    closeImageCropModal();
                }
                if ((event.key === 'Enter' || event.key === 'NumpadEnter') && (event.ctrlKey || event.metaKey)) {
                    event.preventDefault();
                    applyImageCropFromModal();
                }
            }, true);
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
        const sourceElement = typeof target.getElement === 'function' ? target.getElement() : target._element;
        if (!sourceElement) {
            showStatus('Unable to read the selected image for cropping.', 'error');
            return false;
        }
        const sourceWidth = Math.max(1, Math.round(Number(target.width || sourceElement.naturalWidth || sourceElement.width || 0)));
        const sourceHeight = Math.max(1, Math.round(Number(target.height || sourceElement.naturalHeight || sourceElement.height || 0)));
        if (!sourceWidth || !sourceHeight) {
            showStatus('Selected image is not ready for cropping yet.', 'error');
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
                sourceHeight
            );
        } catch (error) {
            console.error('Crop preview render failed:', error);
            showStatus('Unable to open crop preview for this image.', 'error');
            return false;
        }

        const maxWidth = Math.min(window.innerWidth * 0.78, 760);
        const maxHeight = Math.min(window.innerHeight * 0.56, 500);
        const previewScale = Math.min(maxWidth / sourceWidth, maxHeight / sourceHeight, 1.6);
        const displayWidth = Math.max(220, Math.round(sourceWidth * previewScale));
        const displayHeight = Math.max(160, Math.round(sourceHeight * previewScale));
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
        cropModalState.selection = { left: 0, top: 0, width: displayWidth, height: displayHeight };
        if (typeof ensureImageCropModal.syncSelectionUI === 'function') ensureImageCropModal.syncSelectionUI();
        cropModalState.applyButton.focus({ preventScroll: true });
        hideControlTooltip();
        return true;
    }

    function isEditableTextObject(obj) {
        if (!obj) return false;
        if (['i-text', 'textbox'].includes(obj.type)) return true;
        return typeof obj.enterEditing === 'function' && obj.editable !== false && typeof obj.text === 'string';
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
            textEditControl: !isSelection && isText
        });
    }

    function setupFabricCustomControls() {
        if (!canUseFabric() || !window.fabric?.Control || setupFabricCustomControls._ready) return;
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
            return function(ctx, left, top, styleOverride, fabricObject) {
                drawButton.call(this, ctx, left, top, fabricObject, bgColor, drawIcon);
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
                cloned.set({
                    left: (target.left || 0) + 36,
                    top: (target.top || 0) + 36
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
            if (typeof canvas.bringForward === 'function') canvas.bringForward(target);
            else if (typeof target.bringForward === 'function') target.bringForward();
            return commitVisualChange(target, 'Object brought forward.');
        }

        function sendBackwardControlHandler(eventData, transform) {
            const target = transform?.target;
            if (!target || !canvas) return false;
            if (typeof canvas.sendBackwards === 'function') canvas.sendBackwards(target);
            else if (typeof target.sendBackwards === 'function') target.sendBackwards();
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
            if (!target || typeof target.enterEditing !== 'function' || !canvas) return false;
            canvas.setActiveObject(target);
            target.enterEditing();
            canvas.requestRenderAll();
            if (target.hiddenTextarea && typeof target.hiddenTextarea.focus === 'function') {
                target.hiddenTextarea.focus();
                if (typeof target.hiddenTextarea.select === 'function') target.hiddenTextarea.select();
            }
            showStatus('Text edit mode enabled.', 'info');
            return true;
        }

        const rotationActionHandler = fabric.controlsUtils?.rotationWithSnapping || fabric.controlsUtils?.rotationStyleHandler;
        const rotationCursorStyleHandler = fabric.controlsUtils?.rotationStyleHandler;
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
                mouseUpHandler: deleteControlHandler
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
                mouseUpHandler: duplicateControlHandler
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
                withConnection: false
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
                mouseUpHandler: flipHorizontalControlHandler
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
                mouseUpHandler: flipVerticalControlHandler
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
                mouseUpHandler: bringForwardControlHandler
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
                mouseUpHandler: sendBackwardControlHandler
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
                mouseUpHandler: cropImageControlHandler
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
                mouseUpHandler: textEditControlHandler
            })
        };

        fabric.Object.prototype.controls = sharedControls;
        if (fabric.Image?.prototype) fabric.Image.prototype.controls = sharedControls;
        if (fabric.Textbox?.prototype) fabric.Textbox.prototype.controls = sharedControls;
        if (fabric.IText?.prototype) fabric.IText.prototype.controls = sharedControls;
        if (fabric.Text?.prototype) fabric.Text.prototype.controls = sharedControls;
        if (fabric.ActiveSelection?.prototype) fabric.ActiveSelection.prototype.controls = sharedControls;
        setupFabricCustomControls._ready = true;
    }

    function canUseFabric() {
        return typeof window.fabric !== 'undefined' && window.fabric && typeof window.fabric.Canvas === 'function';
    }

    function loadExternalScript(src) {
        return new Promise((resolve, reject) => {
            const existing = document.querySelector(`script[data-external-src="${src}"]`);
            if (existing) {
                if (existing.dataset.loaded === 'true') {
                    resolve();
                    return;
                }
                existing.addEventListener('load', () => resolve(), {
                    once: true
                });
                existing.addEventListener('error', () => reject(new Error('Failed to load ' + src)), {
                    once: true
                });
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
        return typeof window.jspdf !== 'undefined' && window.jspdf && typeof window.jspdf.jsPDF === 'function';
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
            <span class="export-menu-title">Export design only</span>
            <button type="button" class="export-option" data-format="png"><span>PNG</span><small>Transparent support</small></button>
            <button type="button" class="export-option" data-format="jpeg"><span>JPEG</span><small>Smaller file</small></button>
            <button type="button" class="export-option" data-format="pdf"><span>PDF</span><small>Print-ready export</small></button>
            <button type="button" class="export-option" data-format="webm"><span>WebM</span><small>Animated scene export</small></button>
        `;
        document.body.appendChild(exportMenu);

        exportMenu.addEventListener('click', async (event) => {
            const option = event.target.closest('[data-format]');
            if (!option) return;
            const { format } = option.dataset;
            hideExportMenu();
            await exportCurrentDesign(format);
        });

        return exportMenu;
    }

    function positionExportMenu() {
        const menu = ensureExportMenu();
        if (!exportButton) return;
        menu.hidden = false;
        const rect = exportButton.getBoundingClientRect();
        const menuWidth = menu.offsetWidth || 180;
        const left = Math.min(window.innerWidth - menuWidth - 12, Math.max(12, rect.left));
        const top = Math.min(window.innerHeight - menu.offsetHeight - 12, rect.bottom + 8);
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
        const objects = canvas.getObjects().filter(obj => obj && obj.visible !== false && obj.excludeFromExport !== true && obj.opacity !== 0);
        if (!objects.length) {
            return { left: 0, top: 0, width: canvas.getWidth(), height: canvas.getHeight() };
        }

        let minLeft = Number.POSITIVE_INFINITY;
        let minTop = Number.POSITIVE_INFINITY;
        let maxRight = Number.NEGATIVE_INFINITY;
        let maxBottom = Number.NEGATIVE_INFINITY;

        objects.forEach(obj => {
            const rect = obj.getBoundingRect(true, true);
            if (!rect) return;
            minLeft = Math.min(minLeft, rect.left);
            minTop = Math.min(minTop, rect.top);
            maxRight = Math.max(maxRight, rect.left + rect.width);
            maxBottom = Math.max(maxBottom, rect.top + rect.height);
        });

        if (!Number.isFinite(minLeft) || !Number.isFinite(minTop) || !Number.isFinite(maxRight) || !Number.isFinite(maxBottom)) {
            return { left: 0, top: 0, width: canvas.getWidth(), height: canvas.getHeight() };
        }

        const left = clamp(Math.floor(minLeft - padding), 0, canvas.getWidth());
        const top = clamp(Math.floor(minTop - padding), 0, canvas.getHeight());
        const right = clamp(Math.ceil(maxRight + padding), 0, canvas.getWidth());
        const bottom = clamp(Math.ceil(maxBottom + padding), 0, canvas.getHeight());

        return {
            left,
            top,
            width: Math.max(1, right - left),
            height: Math.max(1, bottom - top)
        };
    }

    function getTimestampedFilename(extension) {
        return `creative-design-${Date.now()}.${extension}`;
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


    function loadWatermarkImage() {
        if (watermarkImagePromise) return watermarkImagePromise;
        watermarkImagePromise = new Promise((resolve, reject) => {
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = () => reject(new Error('Watermark logo could not be loaded.'));
            image.src = 'data:image/png;base64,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';
        });
        return watermarkImagePromise;
    }

    async function renderWatermarkedJpegData() {
        const rendered = await renderExportData('jpeg');
        const watermark = await loadWatermarkImage();
        const baseImage = await new Promise((resolve, reject) => {
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = () => reject(new Error('Could not read the exported image.'));
            image.src = rendered.dataUrl;
        });

        const output = document.createElement('canvas');
        output.width = rendered.width;
        output.height = rendered.height;
        const context = output.getContext('2d');
        if (!context) throw new Error('Could not create watermark export canvas.');

        context.fillStyle = '#FFFFFF';
        context.fillRect(0, 0, output.width, output.height);
        context.drawImage(baseImage, 0, 0, output.width, output.height);

        const maxLogoWidth = output.width * 0.24;
        const maxLogoHeight = output.height * 0.16;
        const rawScale = Math.min(maxLogoWidth / watermark.naturalWidth, maxLogoHeight / watermark.naturalHeight);
        const scale = Number.isFinite(rawScale) && rawScale > 0 ? rawScale : 1;
        const logoWidth = watermark.naturalWidth * scale;
        const logoHeight = watermark.naturalHeight * scale;
        const marginX = Math.max(24, output.width * 0.04);
        const marginY = Math.max(24, output.height * 0.04);

        const placements = [
            { x: marginX, y: marginY },
            { x: output.width - logoWidth - marginX, y: marginY },
            { x: marginX, y: output.height - logoHeight - marginY },
            { x: output.width - logoWidth - marginX, y: output.height - logoHeight - marginY },
            { x: (output.width - logoWidth * 1.12) / 2, y: (output.height - logoHeight * 1.12) / 2, scale: 1.12 }
        ];

        context.save();
        context.globalAlpha = 0.16;
        placements.forEach(({ x, y, scale: localScale = 1 }) => {
            const width = logoWidth * localScale;
            const height = logoHeight * localScale;
            context.drawImage(watermark, x, y, width, height);
        });
        context.restore();

        return output.toDataURL('image/jpeg', 0.95);
    }

    async function exportWatermarkedJpeg() {
        if (!canvas) return;
        showStatus('Preparing watermarked JPEG export…', 'info', true);
        try {
            const dataUrl = await renderWatermarkedJpegData();
            dataUrlToDownload(dataUrl, getTimestampedFilename('jpg'));
            showStatus('Watermarked JPEG exported successfully.', 'success');
            activateToolbar('btnExportt');
        } catch (error) {
            console.error('Watermarked export failed:', error);
            showStatus(`Watermarked export failed: ${error.message}`, 'error', true);
        }
    }


    function isValidExportEmail(value) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value || '').trim());
    }

    function setExportEmailError(message = '') {
        if (!exportEmailError) return;
        exportEmailError.textContent = message;
        exportEmailError.hidden = !message;
        if (exportEmailInput) exportEmailInput.setAttribute('aria-invalid', message ? 'true' : 'false');
    }

    function closeExportEmailModal() {
        if (!exportEmailModal) return;
        exportEmailModal.hidden = true;
        document.body.classList.remove('modal-open');
        exportEmailPending = false;
        setExportEmailError('');
    }

    function openExportEmailModal() {
        if (!exportEmailModal) {
            exportWatermarkedJpeg();
            return;
        }
        exportEmailModal.hidden = false;
        document.body.classList.add('modal-open');
        exportEmailPending = true;
        const savedEmail = window.localStorage.getItem(EXPORT_EMAIL_STORAGE_KEY) || '';
        if (exportEmailInput) {
            exportEmailInput.value = savedEmail;
            window.setTimeout(() => {
                exportEmailInput.focus();
                exportEmailInput.select();
            }, 0);
        }
        setExportEmailError('');
    }

    async function submitExportEmailGate() {
        const emailValue = String(exportEmailInput?.value || '').trim();
        if (!isValidExportEmail(emailValue)) {
            setExportEmailError('Please enter a valid email address to continue.');
            exportEmailInput?.focus();
            return;
        }
        window.localStorage.setItem(EXPORT_EMAIL_STORAGE_KEY, emailValue);
        closeExportEmailModal();
        await exportWatermarkedJpeg();
    }

    function getSupportedRecorderMimeType() {
        if (typeof window.MediaRecorder === 'undefined') return null;
        const candidates = [
            'video/webm;codecs=vp9',
            'video/webm;codecs=vp8',
            'video/webm'
        ];

        for (const mimeType of candidates) {
            if (typeof window.MediaRecorder.isTypeSupported === 'function' && window.MediaRecorder.isTypeSupported(mimeType)) {
                return mimeType;
            }
        }

        return '';
    }

    function loadCanvasJson(targetCanvas, json) {
        return new Promise((resolve, reject) => {
            try {
                targetCanvas.loadFromJSON(json, () => {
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
        return targetCanvas.getObjects().filter(obj => obj && obj.visible !== false && obj.excludeFromExport !== true && obj.opacity !== 0);
    }

    function getAnimationPlaybackSummary(objects, options, useSceneStagger = false) {
        const sorted = [...objects].sort((a, b) => (a.top || 0) - (b.top || 0) || (a.left || 0) - (b.left || 0));
        let totalDuration = 0;

        sorted.forEach((obj, index) => {
            const cfg = { ...options, ...(obj.editorAnimation || {}) };
            const delay = (cfg.delay || 0) + (useSceneStagger ? index * (cfg.stagger ?? options.stagger ?? DEFAULT_ANIMATION.stagger) : 0);
            const duration = cfg.duration || DEFAULT_ANIMATION.duration;
            totalDuration = Math.max(totalDuration, delay + duration);
        });

        return {
            sorted,
            duration: Math.max(300, totalDuration + 220)
        };
    }

    function runAnimationPlaybackOnCanvas(targetCanvas, objects, options, useSceneStagger = false) {
        return new Promise((resolve) => {
            if (!targetCanvas || !objects.length) {
                resolve();
                return;
            }

            const { sorted } = getAnimationPlaybackSummary(objects, options, useSceneStagger);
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
                rafIds.forEach(id => cancelAnimationFrame(id));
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
                const delay = (cfg.delay || 0) + (useSceneStagger ? index * (cfg.stagger ?? options.stagger ?? DEFAULT_ANIMATION.stagger) : 0);
                const base = {
                    left: obj.left || 0,
                    top: obj.top || 0,
                    scaleX: obj.scaleX || 1,
                    scaleY: obj.scaleY || 1,
                    angle: obj.angle || 0,
                    opacity: typeof obj.opacity === 'number' ? obj.opacity : 1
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
                    applyAnimationFrame(obj, base, cfg.preset || options.preset, rawT, easedT);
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
                    context.clearRect(0, 0, tempCanvas.width, tempCanvas.height);
                }
                context.drawImage(image, 0, 0);
                resolve(tempCanvas.toDataURL(`image/${format}`, quality));
            };
            image.onerror = () => reject(new Error('Export image conversion failed.'));
            image.src = dataUrl;
        });
    }

    async function renderExportData(format = 'png') {
        if (!canvas) throw new Error('Canvas is not ready.');
        const exportBounds = getExportBounds(0);
        const multiplier = 2;

        const activeObject = canvas.getActiveObject();
        if (activeObject) canvas.discardActiveObject();
        canvas.requestRenderAll();

        const pngDataUrl = canvas.toDataURL({
            format: 'png',
            left: exportBounds.left,
            top: exportBounds.top,
            width: exportBounds.width,
            height: exportBounds.height,
            multiplier,
            quality: 1
        });

        if (activeObject) {
            canvas.setActiveObject(activeObject);
            canvas.requestRenderAll();
        }

        const exportWidth = Math.max(1, Math.round(exportBounds.width * multiplier));
        const exportHeight = Math.max(1, Math.round(exportBounds.height * multiplier));

        if (format === 'png') {
            return {
                dataUrl: pngDataUrl,
                width: exportWidth,
                height: exportHeight
            };
        }

        if (format === 'jpeg') {
            return {
                dataUrl: await rasterizeDataUrl(pngDataUrl, 'jpeg', 0.95),
                width: exportWidth,
                height: exportHeight
            };
        }

        if (format === 'pdf') {
            return {
                dataUrl: pngDataUrl,
                width: exportWidth,
                height: exportHeight
            };
        }

        throw new Error('Unsupported export format: ' + format);
    }

    async function exportAnimationAsWebM() {
        if (!canvas) return;
        if (typeof HTMLCanvasElement === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') {
            throw new Error('This browser does not support canvas video capture.');
        }

        const recorderMimeType = getSupportedRecorderMimeType();
        if (recorderMimeType === null) {
            throw new Error('MediaRecorder is not available in this browser.');
        }

        const fabricLib = await ensureFabricLoaded();
        const exportBounds = getExportBounds(0);
        const sourceJson = canvas.toJSON(SERIALIZE_PROPS);
        const multiplier = 1;
        const renderWidth = Math.max(1, Math.round(exportBounds.width * multiplier));
        const renderHeight = Math.max(1, Math.round(exportBounds.height * multiplier));
        const recordingElement = document.createElement('canvas');
        recordingElement.width = renderWidth;
        recordingElement.height = renderHeight;
        const recordingCanvas = new fabricLib.StaticCanvas(recordingElement, {
            width: renderWidth,
            height: renderHeight,
            enableRetinaScaling: false,
            renderOnAddRemove: false,
            backgroundColor: canvas.backgroundColor || null
        });

        await loadCanvasJson(recordingCanvas, sourceJson);
        recordingCanvas.setDimensions({ width: renderWidth, height: renderHeight });
        recordingCanvas.setViewportTransform([
            multiplier,
            0,
            0,
            multiplier,
            -exportBounds.left * multiplier,
            -exportBounds.top * multiplier
        ]);
        recordingCanvas.renderAll();

        const objects = getAnimationExportObjects(recordingCanvas);
        if (!objects.length) {
            recordingCanvas.dispose();
            throw new Error('Add at least one visible layer before exporting animation.');
        }

        const sceneSettings = { ...DEFAULT_ANIMATION, ...getAnimationSettingsFromUI() };
        const stream = recordingElement.captureStream(30);
        const chunks = [];
        const recorderOptions = recorderMimeType ? { mimeType: recorderMimeType, videoBitsPerSecond: 8_000_000 } : { videoBitsPerSecond: 8_000_000 };

        const blob = await new Promise((resolve, reject) => {
            let recorder;
            try {
                recorder = new MediaRecorder(stream, recorderOptions);
            } catch (error) {
                reject(new Error('WebM recording is not supported with the current browser settings.'));
                return;
            }

            recorder.ondataavailable = (event) => {
                if (event.data && event.data.size > 0) chunks.push(event.data);
            };
            recorder.onerror = (event) => {
                reject(event.error || new Error('Animation recording failed.'));
            };
            recorder.onstop = () => {
                const blobType = recorder.mimeType || recorderMimeType || 'video/webm';
                resolve(new Blob(chunks, { type: blobType }));
            };

            recorder.start(160);
            runAnimationPlaybackOnCanvas(recordingCanvas, objects, sceneSettings, true)
                .then(() => {
                    window.setTimeout(() => {
                        if (recorder.state !== 'inactive') recorder.stop();
                    }, 220);
                })
                .catch(reject);
        });

        stream.getTracks().forEach(track => track.stop());
        recordingCanvas.dispose();
        blobToDownload(blob, getTimestampedFilename('webm'));
    }

    async function exportCurrentDesign(format = 'png') {
        if (!canvas) return;
        const normalizedFormat = format === 'jpg' ? 'jpeg' : String(format || 'png').toLowerCase();
        const exportLabel = normalizedFormat.toUpperCase();
        showStatus(`Preparing ${exportLabel} export…`, 'info', true);

        try {
            if (normalizedFormat === 'webm') {
                await exportAnimationAsWebM();
            } else {
                const rendered = await renderExportData(normalizedFormat);
                if (normalizedFormat === 'pdf') {
                    await ensureJsPdfLoaded();
                    const { jsPDF } = window.jspdf;
                    const orientation = rendered.width >= rendered.height ? 'landscape' : 'portrait';
                    const pdf = new jsPDF({
                        orientation,
                        unit: 'pt',
                        format: [rendered.width, rendered.height],
                        compress: true
                    });
                    pdf.addImage(rendered.dataUrl, 'PNG', 0, 0, rendered.width, rendered.height, undefined, 'FAST');
                    pdf.save(getTimestampedFilename('pdf'));
                } else {
                    dataUrlToDownload(rendered.dataUrl, getTimestampedFilename(normalizedFormat === 'jpeg' ? 'jpg' : normalizedFormat));
                }
            }

            showStatus(`${exportLabel} exported successfully.`, 'success');
            activateToolbar('btnExport');
        } catch (error) {
            console.error('Export failed:', error);
            showStatus(`Export failed: ${error.message}`, 'error', true);
        }
    }

    function saveState() {
        if (!canvas || isRestoring) return;
        const json = JSON.stringify(canvas.toJSON(SERIALIZE_PROPS));
        if (historyIndex < history.length - 1) history = history.slice(0, historyIndex + 1);
        if (history[history.length - 1] === json) return;
        history.push(json);
        if (history.length > HISTORY_LIMIT) history.shift();
        historyIndex = history.length - 1;
    }

    function restoreState(index) {
        if (!canvas || index < 0 || index >= history.length) return;
        isRestoring = true;
        historyIndex = index;
        canvas.loadFromJSON(history[index], () => {
            canvas.renderAll();
            isRestoring = false;
            updateSelectionUI();
            syncCanvasBackgroundField();
        });
    }

    function undo() {
        restoreState(historyIndex - 1);
    }

    function redo() {
        restoreState(historyIndex + 1);
    }

    function nextGuideId() {
        guidelineState.idCounter += 1;
        return `guide-${Date.now()}-${guidelineState.idCounter}`;
    }

    function getGuideStylePattern(style) {
        if (style === 'dashed') return 'dashed';
        if (style === 'dotted') return 'dotted';
        return 'solid';
    }

    function getGuidePositionLabel(guide) {
        const axis = guide.orientation === 'horizontal' ? 'Y' : 'X';
        return `${axis} ${Math.round(guide.position)} px · ${guide.style}`;
    }

    function getGuideCanvasPosition(orientation, clientX, clientY) {
        if (!holder) return 0;
        const holderRect = holder.getBoundingClientRect();
        const base = getCanvasBaseSize();
        if (orientation === 'horizontal') {
            return clamp((clientY - holderRect.top) / currentZoom, 0, base.height);
        }
        return clamp((clientX - holderRect.left) / currentZoom, 0, base.width);
    }

    function ensureGuidelinesPanel() {
        const panelDesign = document.getElementById('panel-design');
        if (!panelDesign) return null;
        let existing = document.getElementById('guidelinesBlock');
        if (existing) return existing;
        const block = document.createElement('div');
        block.className = 'block guidelines-block';
        block.id = 'guidelinesBlock';
        block.innerHTML = `
            <div class="block-head"><span>Guidelines</span><span class="muted" id="guideCountBadge">0</span></div>
            <div class="guide-toolbar">
                <button type="button" class="ghost-btn" id="toggleGuidesVisibility">Hide guides</button>
                <button type="button" class="ghost-btn" id="toggleGuideSnap">Snap On</button>
                <button type="button" class="ghost-btn" id="clearAllGuides">Clear all</button>
            </div>
            <div class="guide-defaults">
                <div class="guide-default-card">
                    <div><strong>New horizontal</strong><small>Used for new guides from the top ruler.</small></div>
                    <input type="color" class="guide-color" id="defaultHorizontalGuideColor" value="#2d7ff9">
                    <select class="select guide-style-select" id="defaultHorizontalGuideStyle">
                        <option value="solid">Solid</option>
                        <option value="dashed">Dashed</option>
                        <option value="dotted">Dotted</option>
                    </select>
                </div>
                <div class="guide-default-card">
                    <div><strong>New vertical</strong><small>Used for new guides from the left ruler.</small></div>
                    <input type="color" class="guide-color" id="defaultVerticalGuideColor" value="#2d7ff9">
                    <select class="select guide-style-select" id="defaultVerticalGuideStyle">
                        <option value="solid">Solid</option>
                        <option value="dashed">Dashed</option>
                        <option value="dotted">Dotted</option>
                    </select>
                </div>
            </div>
            <div class="guides-list" id="guidesList"></div>
            <p class="guide-note">Drag from the top ruler to create a horizontal guide or from the left ruler to create a vertical guide. Guides never appear in exports.</p>
        `;
        panelDesign.appendChild(block);
        const toggleVisibility = block.querySelector('#toggleGuidesVisibility');
        const toggleSnap = block.querySelector('#toggleGuideSnap');
        const clearAll = block.querySelector('#clearAllGuides');
        toggleVisibility?.addEventListener('click', () => {
            guidelineState.hidden = !guidelineState.hidden;
            renderGuidelinesPanel();
            renderGuidesOverlay();
        });
        toggleSnap?.addEventListener('click', () => {
            guidelineState.snap = !guidelineState.snap;
            renderGuidelinesPanel();
        });
        clearAll?.addEventListener('click', () => {
            guidelineState.guides = [];
            guidelineState.selectedId = '';
            renderGuidelinesPanel();
            renderGuidesOverlay();
        });
        block.querySelector('#defaultHorizontalGuideColor')?.addEventListener('input', (event) => {
            guidelineState.defaults.horizontal.color = normalizeHex(event.target.value) || '#2d7ff9';
        });
        block.querySelector('#defaultVerticalGuideColor')?.addEventListener('input', (event) => {
            guidelineState.defaults.vertical.color = normalizeHex(event.target.value) || '#2d7ff9';
        });
        block.querySelector('#defaultHorizontalGuideStyle')?.addEventListener('change', (event) => {
            guidelineState.defaults.horizontal.style = event.target.value || 'solid';
        });
        block.querySelector('#defaultVerticalGuideStyle')?.addEventListener('change', (event) => {
            guidelineState.defaults.vertical.style = event.target.value || 'solid';
        });
        const guidesList = block.querySelector('#guidesList');
        guidesList?.addEventListener('pointerdown', (event) => {
            if (event.target.closest('[data-guide-color], [data-guide-style]')) {
                event.stopPropagation();
            }
        });
        guidesList?.addEventListener('mousedown', (event) => {
            if (event.target.closest('[data-guide-color], [data-guide-style]')) {
                event.stopPropagation();
            }
        });
        guidesList?.addEventListener('click', (event) => {
            const actionBtn = event.target.closest('[data-guide-action]');
            const item = event.target.closest('[data-guide-id]');
            if (!item) return;
            const id = item.dataset.guideId;
            const guide = guidelineState.guides.find(entry => entry.id === id);
            if (!guide) return;
            if (event.target.closest('[data-guide-color], [data-guide-style], input, select, option, label')) {
                guidelineState.selectedId = id;
                return;
            }
            guidelineState.selectedId = id;
            if (actionBtn) {
                const action = actionBtn.dataset.guideAction;
                if (action === 'toggle-visibility') guide.hidden = !guide.hidden;
                if (action === 'toggle-lock') guide.locked = !guide.locked;
                if (action === 'delete') {
                    guidelineState.guides = guidelineState.guides.filter(entry => entry.id !== id);
                    if (guidelineState.selectedId === id) guidelineState.selectedId = '';
                }
                renderGuidelinesPanel();
                renderGuidesOverlay();
                return;
            }
            renderGuidelinesPanel();
            renderGuidesOverlay();
        });
        const handleGuideListFieldChange = (event) => {
            const item = event.target.closest('[data-guide-id]');
            if (!item) return;
            const guide = guidelineState.guides.find(entry => entry.id === item.dataset.guideId);
            if (!guide) return;
            guidelineState.selectedId = guide.id;
            if (event.target.matches('[data-guide-style]')) {
                guide.style = event.target.value || 'solid';
                renderGuidelinesPanel();
                renderGuidesOverlay();
                return;
            }
            if (event.target.matches('[data-guide-color]')) {
                guide.color = normalizeHex(event.target.value) || guide.color;
                renderGuidesOverlay();
                if (event.type === 'change') {
                    renderGuidelinesPanel();
                }
            }
        };
        guidesList?.addEventListener('input', handleGuideListFieldChange);
        guidesList?.addEventListener('change', handleGuideListFieldChange);
        return block;
    }

    function renderGuidelinesPanel() {
        const block = ensureGuidelinesPanel();
        if (!block) return;
        const badge = block.querySelector('#guideCountBadge');
        const toggleVisibility = block.querySelector('#toggleGuidesVisibility');
        const toggleSnap = block.querySelector('#toggleGuideSnap');
        const list = block.querySelector('#guidesList');
        const horizontalColor = block.querySelector('#defaultHorizontalGuideColor');
        const verticalColor = block.querySelector('#defaultVerticalGuideColor');
        const horizontalStyle = block.querySelector('#defaultHorizontalGuideStyle');
        const verticalStyle = block.querySelector('#defaultVerticalGuideStyle');
        if (badge) badge.textContent = String(guidelineState.guides.length);
        if (toggleVisibility) toggleVisibility.textContent = guidelineState.hidden ? 'Show guides' : 'Hide guides';
        if (toggleSnap) toggleSnap.textContent = guidelineState.snap ? 'Snap On' : 'Snap Off';
        if (horizontalColor) horizontalColor.value = guidelineState.defaults.horizontal.color;
        if (verticalColor) verticalColor.value = guidelineState.defaults.vertical.color;
        if (horizontalStyle) horizontalStyle.value = guidelineState.defaults.horizontal.style;
        if (verticalStyle) verticalStyle.value = guidelineState.defaults.vertical.style;
        if (!list) return;
        if (!guidelineState.guides.length) {
            list.innerHTML = '<p class="guide-empty">No guides yet. Drag from a ruler to create one.</p>';
            return;
        }
        list.innerHTML = guidelineState.guides.map((guide) => `
            <div class="guide-item ${guide.id === guidelineState.selectedId ? 'selected' : ''} ${guide.hidden ? 'is-hidden' : ''}" data-guide-id="${guide.id}">
                <div class="guide-item-header">
                    <div class="guide-item-title">
                        <strong>${guide.orientation === 'horizontal' ? 'Horizontal guide' : 'Vertical guide'}</strong>
                        <span>${getGuidePositionLabel(guide)}</span>
                    </div>
                    <div class="guide-item-actions">
                        <button type="button" class="guide-action-btn ${guide.hidden ? '' : 'is-active'}" data-guide-action="toggle-visibility" title="Toggle visibility"><i class="fa-solid ${guide.hidden ? 'fa-eye-slash' : 'fa-eye'}"></i></button>
                        <button type="button" class="guide-action-btn ${guide.locked ? 'is-active' : ''}" data-guide-action="toggle-lock" title="Toggle lock"><i class="fa-solid ${guide.locked ? 'fa-lock' : 'fa-lock-open'}"></i></button>
                        <button type="button" class="guide-action-btn delete" data-guide-action="delete" title="Delete guide"><i class="fa-solid fa-trash"></i></button>
                    </div>
                </div>
                <div class="guide-item-controls">
                    <input type="color" class="guide-color" data-guide-color value="${guide.color}">
                    <select class="select guide-style-select" data-guide-style>
                        <option value="solid" ${guide.style === 'solid' ? 'selected' : ''}>Solid</option>
                        <option value="dashed" ${guide.style === 'dashed' ? 'selected' : ''}>Dashed</option>
                        <option value="dotted" ${guide.style === 'dotted' ? 'selected' : ''}>Dotted</option>
                    </select>
                </div>
            </div>
        `).join('');
    }

    function renderGuidesOverlay() {
        if (!guidesOverlay || !stageShell || !holder) return;
        const stageWidth = Math.max(stageShell.scrollWidth || 0, stageShell.offsetWidth || 0);
        const stageHeight = Math.max(stageShell.scrollHeight || 0, stageShell.offsetHeight || 0);
        guidesOverlay.style.width = `${stageWidth}px`;
        guidesOverlay.style.height = `${stageHeight}px`;
        const holderLeft = holder.offsetLeft;
        const holderTop = holder.offsetTop;
        const overlayGuides = guidelineState.hidden ? [] : guidelineState.guides.filter(guide => !guide.hidden);
        const items = guidelineState.drag && !guidelineState.hidden ? [...overlayGuides, guidelineState.drag.previewGuide] : overlayGuides;
        guidesOverlay.innerHTML = '';
        items.forEach((guide) => {
            if (!guide) return;
            const line = document.createElement('div');
            line.className = `guide-line ${guide.orientation}${guide.id === guidelineState.selectedId ? ' selected' : ''}${guide.isPreview ? ' preview' : ''}${guide.locked ? ' locked' : ''}`;
            line.dataset.guideId = guide.id;
            line.dataset.orientation = guide.orientation;
            if (guide.orientation === 'horizontal') {
                const top = holderTop + guide.position * currentZoom;
                line.style.top = `${top - 6}px`;
                line.style.width = `${stageWidth}px`;
                line.style.height = '12px';
                line.style.borderTopColor = guide.color;
                line.style.borderTopStyle = getGuideStylePattern(guide.style);
                line.style.borderTopWidth = '2px';
            } else {
                const left = holderLeft + guide.position * currentZoom;
                line.style.left = `${left - 6}px`;
                line.style.height = `${stageHeight}px`;
                line.style.width = '12px';
                line.style.borderLeftColor = guide.color;
                line.style.borderLeftStyle = getGuideStylePattern(guide.style);
                line.style.borderLeftWidth = '2px';
            }
            guidesOverlay.appendChild(line);
        });
    }

    function addGuideline(orientation, position) {
        const defaults = guidelineState.defaults[orientation] || guidelineState.defaults.horizontal;
        const guide = { id: nextGuideId(), orientation, position, color: defaults.color, style: defaults.style, hidden: false, locked: false };
        guidelineState.guides.push(guide);
        guidelineState.selectedId = guide.id;
        renderGuidelinesPanel();
        renderGuidesOverlay();
    }

    function startGuideDrag(orientation, event) {
        if (!holder || !stageShell) return;
        event.preventDefault();
        event.stopPropagation();
        const defaults = guidelineState.defaults[orientation] || guidelineState.defaults.horizontal;
        guidelineState.drag = {
            mode: 'create',
            orientation,
            previewGuide: { id: 'guide-preview', orientation, position: getGuideCanvasPosition(orientation, event.clientX, event.clientY), color: defaults.color, style: defaults.style, isPreview: true }
        };
        renderGuidesOverlay();
    }

    function startExistingGuideDrag(id, event) {
        const guide = guidelineState.guides.find(entry => entry.id === id);
        if (!guide) return;
        guidelineState.selectedId = id;
        renderGuidelinesPanel();
        renderGuidesOverlay();
        if (guide.locked) return;
        event.preventDefault();
        event.stopPropagation();
        guidelineState.drag = {
            mode: 'move',
            guideId: id,
            orientation: guide.orientation,
            previewGuide: { ...guide, isPreview: true }
        };
        renderGuidesOverlay();
    }

    function updateGuideDrag(event) {
        if (!guidelineState.drag) return;
        guidelineState.drag.previewGuide.position = getGuideCanvasPosition(guidelineState.drag.orientation, event.clientX, event.clientY);
        renderGuidesOverlay();
    }

    function endGuideDrag() {
        if (!guidelineState.drag) return;
        const drag = guidelineState.drag;
        const preview = drag.previewGuide;
        guidelineState.drag = null;
        if (drag.mode === 'move' && drag.guideId) {
            const guide = guidelineState.guides.find(entry => entry.id === drag.guideId);
            if (guide) {
                guide.position = preview.position;
                guidelineState.selectedId = guide.id;
            }
            renderGuidelinesPanel();
            renderGuidesOverlay();
            return;
        }
        addGuideline(preview.orientation, preview.position);
    }

    function handleGuideOverlayPointerDown(event) {
        const line = event.target.closest('.guide-line[data-guide-id]');
        if (!line || line.dataset.guideId === 'guide-preview') return;
        startExistingGuideDrag(line.dataset.guideId, event);
    }

    function setupGuidelineInteractions() {

        ensureGuidelinesPanel();
        renderGuidelinesPanel();
        renderGuidesOverlay();
        if (topRuler && !topRuler.dataset.guidesBound) {
            topRuler.dataset.guidesBound = '1';
            topRuler.addEventListener('mousedown', (event) => startGuideDrag('horizontal', event));
        }
        if (leftRuler && !leftRuler.dataset.guidesBound) {
            leftRuler.dataset.guidesBound = '1';
            leftRuler.addEventListener('mousedown', (event) => startGuideDrag('vertical', event));
        }
        if (guidesOverlay && !guidesOverlay.dataset.guidesBound) {
            guidesOverlay.dataset.guidesBound = '1';
            guidesOverlay.addEventListener('mousedown', handleGuideOverlayPointerDown);
        }
        if (!document.body.dataset.guidesGlobalBound) {
            document.body.dataset.guidesGlobalBound = '1';
            document.addEventListener('mousemove', updateGuideDrag);
            document.addEventListener('mouseup', () => {
                if (guidelineState.drag) endGuideDrag();
            });
        }
    }

    function applyGuideSnapping(target) {
        if (!target || !canvas || !guidelineState.snap) return;
        const activeGuides = guidelineState.guides.filter(guide => !guide.hidden && !guide.locked);
        if (!activeGuides.length) return;
        const bounds = target.getBoundingRect(true, true);
        const threshold = Math.max(6, 12 / Math.max(currentZoom, 0.25));
        let shiftX = 0;
        let shiftY = 0;
        let bestX = threshold + 1;
        let bestY = threshold + 1;
        const left = bounds.left;
        const centerX = bounds.left + bounds.width / 2;
        const right = bounds.left + bounds.width;
        const top = bounds.top;
        const centerY = bounds.top + bounds.height / 2;
        const bottom = bounds.top + bounds.height;
        activeGuides.forEach((guide) => {
            if (guide.orientation === 'vertical') {
                [[Math.abs(left - guide.position), guide.position - left], [Math.abs(centerX - guide.position), guide.position - centerX], [Math.abs(right - guide.position), guide.position - right]].forEach(([distance, delta]) => {
                    if (distance < bestX && distance <= threshold) {
                        bestX = distance;
                        shiftX = delta;
                    }
                });
            } else {
                [[Math.abs(top - guide.position), guide.position - top], [Math.abs(centerY - guide.position), guide.position - centerY], [Math.abs(bottom - guide.position), guide.position - bottom]].forEach(([distance, delta]) => {
                    if (distance < bestY && distance <= threshold) {
                        bestY = distance;
                        shiftY = delta;
                    }
                });
            }
        });
        if (shiftX || shiftY) {
            target.left += shiftX;
            target.top += shiftY;
            target.setCoords();
        }
    }

    function getCanvasBaseSize() {
        if (canvas) {
            return { width: canvas.getWidth(), height: canvas.getHeight() };
        }
        const domCanvas = document.getElementById('canvas');
        return {
            width: Number(domCanvas?.getAttribute('width') || holder?.dataset.baseWidth || 1920),
            height: Number(domCanvas?.getAttribute('height') || holder?.dataset.baseHeight || 1080)
        };
    }

    function getWorkspaceContentSize() {
        if (stageShell) {
            return {
                width: stageShell.scrollWidth || stageShell.offsetWidth || 0,
                height: stageShell.scrollHeight || stageShell.offsetHeight || 0
            };
        }
        return {
            width: holder?.scrollWidth || holder?.offsetWidth || 0,
            height: holder?.scrollHeight || holder?.offsetHeight || 0
        };
    }

    function centerCanvasInViewport() {
        if (!workspaceViewport || !holder) return;
        const contentWidth = Math.max(stageShell?.scrollWidth || 0, stageShell?.offsetWidth || 0, workspaceViewport.scrollWidth || 0);
        const contentHeight = Math.max(stageShell?.scrollHeight || 0, stageShell?.offsetHeight || 0, workspaceViewport.scrollHeight || 0);
        const targetLeft = holder.offsetLeft + holder.offsetWidth / 2 - workspaceViewport.clientWidth / 2;
        const targetTop = holder.offsetTop + holder.offsetHeight / 2 - workspaceViewport.clientHeight / 2;
        workspaceViewport.scrollLeft = clamp(targetLeft, 0, Math.max(0, contentWidth - workspaceViewport.clientWidth));
        workspaceViewport.scrollTop = clamp(targetTop, 0, Math.max(0, contentHeight - workspaceViewport.clientHeight));
        syncRulerViewport();
    }

    function getRulerSize() {
        if (!workspaceViewport) return 28;
        const size = parseFloat(window.getComputedStyle(workspaceViewport).getPropertyValue('--ruler-size'));
        return Number.isFinite(size) && size > 0 ? size : 28;
    }

    function syncRulerViewport() {
        if (!editorRulers || !workspaceViewport) return;
        editorRulers.style.transform = 'none';
    }

    function getRulerStepUnits() {
        const candidates = [10, 20, 25, 50, 100, 200, 250, 500, 1000];
        const targetPixels = 64;
        for (const unit of candidates) {
            if (unit * currentZoom >= targetPixels) return unit;
        }
        return candidates[candidates.length - 1];
    }

    function drawTopRuler(ctx, width, height, rulerSize, canvasRect, viewportRect, baseWidth, majorStepUnits, minorStepUnits) {
        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = '#dfe4e9';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = '#eef2f5';
        const canvasStart = canvasRect.left - viewportRect.left - rulerSize;
        const canvasWidth = canvasRect.width;
        if (canvasWidth > 0) {
            ctx.fillRect(canvasStart, 0, canvasWidth, height);
        }
        ctx.strokeStyle = 'rgba(110, 123, 140, 0.35)';
        ctx.beginPath();
        ctx.moveTo(0, height - 0.5);
        ctx.lineTo(width, height - 0.5);
        ctx.stroke();

        ctx.font = '10px Inter, sans-serif';
        ctx.fillStyle = '#6b7280';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.strokeStyle = 'rgba(125, 137, 152, 0.78)';
        ctx.lineWidth = 1;

        for (let unit = 0; unit <= baseWidth; unit += minorStepUnits) {
            const x = canvasStart + unit * currentZoom;
            if (x < -2 || x > width + 2) continue;
            const isMajor = unit % majorStepUnits === 0;
            const tickHeight = isMajor ? height - 8 : height - 14;
            ctx.beginPath();
            ctx.moveTo(Math.round(x) + 0.5, height - 0.5);
            ctx.lineTo(Math.round(x) + 0.5, tickHeight);
            ctx.stroke();
            if (isMajor) {
                let labelX = x;
                if (labelX < 16) labelX = 16;
                if (labelX > width - 16) labelX = width - 16;
                ctx.fillText(String(unit), labelX, 3);
            }
        }
    }

    function drawLeftRuler(ctx, width, height, rulerSize, canvasRect, viewportRect, baseHeight, majorStepUnits, minorStepUnits) {
        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = '#dfe4e9';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = '#eef2f5';
        const canvasStart = canvasRect.top - viewportRect.top - rulerSize;
        const canvasHeight = canvasRect.height;
        if (canvasHeight > 0) {
            ctx.fillRect(0, canvasStart, width, canvasHeight);
        }
        ctx.strokeStyle = 'rgba(110, 123, 140, 0.35)';
        ctx.beginPath();
        ctx.moveTo(width - 0.5, 0);
        ctx.lineTo(width - 0.5, height);
        ctx.stroke();

        ctx.font = '10px Inter, sans-serif';
        ctx.fillStyle = '#6b7280';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = 'rgba(125, 137, 152, 0.78)';
        ctx.lineWidth = 1;

        for (let unit = 0; unit <= baseHeight; unit += minorStepUnits) {
            const y = canvasStart + unit * currentZoom;
            if (y < -2 || y > height + 2) continue;
            const isMajor = unit % majorStepUnits === 0;
            const tickStart = isMajor ? 0 : 8;
            ctx.beginPath();
            ctx.moveTo(width - 0.5, Math.round(y) + 0.5);
            ctx.lineTo(tickStart, Math.round(y) + 0.5);
            ctx.stroke();
            if (isMajor) {
                ctx.save();
                ctx.translate(10, y);
                ctx.rotate(-Math.PI / 2);
                ctx.fillText(String(unit), 0, 0);
                ctx.restore();
            }
        }
    }

    function refreshEditorRulers() {
        if (!editorRulers || !topRuler || !leftRuler || !workspaceViewport || !holder) return;
        const rulerSize = getRulerSize();
        const viewportWidth = Math.max(0, workspaceViewport.clientWidth);
        const viewportHeight = Math.max(0, workspaceViewport.clientHeight);

        const horizontalWidth = Math.max(0, viewportWidth - rulerSize);
        const verticalHeight = Math.max(0, viewportHeight - rulerSize);
        topRuler.style.width = `${horizontalWidth}px`;
        topRuler.style.height = `${rulerSize}px`;
        leftRuler.style.width = `${rulerSize}px`;
        leftRuler.style.height = `${verticalHeight}px`;

        const dpr = window.devicePixelRatio || 1;
        topRuler.width = Math.max(1, Math.round(horizontalWidth * dpr));
        topRuler.height = Math.max(1, Math.round(rulerSize * dpr));
        leftRuler.width = Math.max(1, Math.round(rulerSize * dpr));
        leftRuler.height = Math.max(1, Math.round(verticalHeight * dpr));

        const topCtx = topRuler.getContext('2d');
        const leftCtx = leftRuler.getContext('2d');
        topCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        leftCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

        syncRulerViewport();

        const viewportRect = workspaceViewport.getBoundingClientRect();
        const canvasRect = holder.getBoundingClientRect();
        const { width: baseWidth, height: baseHeight } = getCanvasBaseSize();
        const majorStepUnits = getRulerStepUnits();
        const minorStepUnits = Math.max(1, Math.round(majorStepUnits / 5));

        drawTopRuler(topCtx, horizontalWidth, rulerSize, rulerSize, canvasRect, viewportRect, baseWidth, majorStepUnits, minorStepUnits);
        drawLeftRuler(leftCtx, rulerSize, verticalHeight, rulerSize, canvasRect, viewportRect, baseHeight, majorStepUnits, minorStepUnits);
        renderGuidesOverlay();
    }

    function syncCanvasDisplaySize() {
        if (!holder) return;
        const { width: baseWidth, height: baseHeight } = getCanvasBaseSize();
        const displayWidth = Math.max(1, Math.round(baseWidth * currentZoom));
        const displayHeight = Math.max(1, Math.round(baseHeight * currentZoom));

        holder.style.transform = 'none';
        holder.style.width = displayWidth + 'px';
        holder.style.height = displayHeight + 'px';
        holder.dataset.baseWidth = String(baseWidth);
        holder.dataset.baseHeight = String(baseHeight);
        holder.dataset.displayWidth = String(displayWidth);
        holder.dataset.displayHeight = String(displayHeight);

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
        const preserveCenter = options.preserveCenter !== false;
        let centerRatioX = 0.5;
        let centerRatioY = 0.5;

        if (preserveCenter && workspaceViewport) {
            const oldSize = getWorkspaceContentSize();
            if (oldSize.width > 0) {
                centerRatioX = (workspaceViewport.scrollLeft + workspaceViewport.clientWidth / 2) / oldSize.width;
            }
            if (oldSize.height > 0) {
                centerRatioY = (workspaceViewport.scrollTop + workspaceViewport.clientHeight / 2) / oldSize.height;
            }
        }

        syncCanvasDisplaySize();
        zoomLabel.textContent = Math.round(currentZoom * 100) + '%';

        if (workspaceViewport) {
            if (preserveCenter) {
                const newSize = getWorkspaceContentSize();
                const nextLeft = centerRatioX * newSize.width - workspaceViewport.clientWidth / 2;
                const nextTop = centerRatioY * newSize.height - workspaceViewport.clientHeight / 2;
                const maxLeft = Math.max(0, newSize.width - workspaceViewport.clientWidth);
                const maxTop = Math.max(0, newSize.height - workspaceViewport.clientHeight);
                workspaceViewport.scrollLeft = clamp(nextLeft, 0, maxLeft);
                workspaceViewport.scrollTop = clamp(nextTop, 0, maxTop);
            } else {
                centerCanvasInViewport();
            }
        }

        refreshEditorRulers();
        if (canvas) canvas.requestRenderAll();
    }

    function activateTab(name) {
        document.querySelectorAll('.tab').forEach(tab => tab.classList.toggle('active', tab.dataset.tab === name));
        document.querySelectorAll('.panel-body').forEach(panel => panel.classList.toggle('active', panel.id === 'panel-' + name));
    }

    function activateToolbar(btnId) {
        document.querySelectorAll('.tool').forEach(b => b.classList.remove('active'));
        const btn = document.getElementById(btnId);
        if (btn) {
            btn.classList.add('active');
            setTimeout(() => btn.classList.remove('active'), 350);
        }
    }

    function getActiveObject() {
        return canvas ? canvas.getActiveObject() : null;
    }

    function updateObjectCoords(obj) {
        if (!canvas || !obj) return;
        obj.setCoords();
        canvas.requestRenderAll();
    }

    function isTextEntryElement(element) {
        if (!element) return false;
        const tag = element.tagName;
        return ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || element.isContentEditable;
    }

    function moveSelectedObjectsBy(dx, dy) {
        if (!canvas) return false;
        const activeObjects = canvas.getActiveObjects();
        if (!activeObjects || !activeObjects.length) return false;

        let moved = false;
        activeObjects.forEach(obj => {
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
        document.getElementById('canvasBgOpacity').value = alphaFromColor(canvas.backgroundColor || 'rgba(255,255,255,1)');
        setSwatch('canvasBg', color);
    }

    function updateSelectionUI() {
        const obj = getActiveObject();
        if (!obj) {
            Object.values(inputIds).forEach(el => {
                el.value = '';
            });
            syncAnimationPanel(null);
            return;
        }

        syncCustomControlVisibilityForObject(obj);

        inputIds.posX.value = Math.round(obj.left || 0);
        inputIds.posY.value = Math.round(obj.top || 0);
        inputIds.objW.value = Math.round((obj.width || 0) * (obj.scaleX || 1));
        inputIds.objH.value = Math.round((obj.height || 0) * (obj.scaleY || 1));
        inputIds.rotation.value = Math.round(obj.angle || 0);
        inputIds.radius.value = Math.round(obj.rx || obj.radius || 0);

        if (obj.type === 'i-text' || obj.type === 'textbox' || obj.type === 'text') {
            document.getElementById('fontFamily').value = obj.fontFamily || 'Inter';
            document.getElementById('fontWeight').value = String(obj.fontWeight || 400);
            document.getElementById('fontSize').value = obj.fontSize || 48;
            document.getElementById('charSpacing').value = obj.charSpacing || 0;
            const fill = obj.fill || '#000000';
            document.getElementById('textColor').value = hexFromColor(fill);
            document.getElementById('textOpacity').value = alphaFromColor(fill);
            setSwatch('textColor', hexFromColor(fill));
        }

        if (['rect', 'circle', 'triangle', 'line'].includes(obj.type)) {
            const fill = obj.fill || '#A80000';
            const stroke = obj.stroke || '#FFFFFF';
            document.getElementById('fillColor').value = hexFromColor(fill);
            document.getElementById('fillOpacity').value = alphaFromColor(fill);
            document.getElementById('strokeColor').value = hexFromColor(stroke);
            document.getElementById('strokeOpacity').value = alphaFromColor(stroke);
            document.getElementById('strokeWidth').value = obj.strokeWidth || 0;
            document.getElementById('shapeRadius').value = obj.rx || obj.radius || 0;
            setSwatch('fillColor', hexFromColor(fill));
            setSwatch('strokeColor', hexFromColor(stroke));
        }

        if (obj.type === 'image') {
            const previewImg = document.getElementById('previewImg');
            if (previewImg && obj.getSrc) {
                const src = obj.getSrc();
                if (src) previewImg.src = src;
            }
        }

        syncAnimationPanel(obj);
    }

    function centerNewObject(obj) {
        if (!canvas || !obj) return;
        obj.set({
            left: canvas.width / 2 - ((obj.width || 120) * (obj.scaleX || 1)) / 2,
            top: canvas.height / 2 - ((obj.height || 60) * (obj.scaleY || 1)) / 2
        });
        applySelectionControlThemeToObject(obj);
        canvas.add(obj);
        canvas.setActiveObject(obj);
        updateObjectCoords(obj);
        saveState();
        updateSelectionUI();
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
            editable: true
        });
        centerNewObject(text);
        activateToolbar('btnText');
        activateTab('text');
    }

    function addShape(type) {
        if (!canvas || !window.fabric) return;
        const fill = rgbaFromHex(document.getElementById('fillColor').value, Number(document.getElementById('fillOpacity').value || 100));
        const stroke = rgbaFromHex(document.getElementById('strokeColor').value, Number(document.getElementById('strokeOpacity').value || 100));
        const strokeWidth = Number(document.getElementById('strokeWidth').value || 0);
        const radius = Number(document.getElementById('shapeRadius').value || 0);
        let obj = null;

        if (type === 'rect') obj = new window.fabric.Rect({
            width: 260,
            height: 160,
            fill,
            stroke,
            strokeWidth,
            rx: radius,
            ry: radius
        });
        if (type === 'circle') obj = new window.fabric.Circle({
            radius: 90,
            fill,
            stroke,
            strokeWidth
        });
        if (type === 'triangle') obj = new window.fabric.Triangle({
            width: 200,
            height: 180,
            fill,
            stroke,
            strokeWidth
        });
        if (type === 'line') obj = new window.fabric.Line([0, 0, 220, 0], {
            stroke,
            strokeWidth: Math.max(1, strokeWidth || 4)
        });

        centerNewObject(obj);
        activateToolbar('btnShapes');
        activateTab('shape');
    }

    function applyColorToTarget(targetId, hex, opacity = null) {
        const color = normalizeHex(hex);
        if (!color) return;

        const targetField = document.getElementById(targetId);
        if (targetField) targetField.value = color;
        setSwatch(targetId, color);

        if (targetId === 'controlColor') {
            applySelectionControlTheme({
                cornerColor: color,
                cornerStrokeColor: getContrastHex(color)
            });
            return;
        }

        if (targetId === 'controlBorderColor') {
            applySelectionControlTheme({ borderColor: color }, { silent: false });
            return;
        }

        if (!canvas) return;
        const obj = getActiveObject();
        const opacityValue = opacity !== null ? Number(opacity) : Number(document.getElementById(targetId + 'Opacity')?.value || 100);
        const rgba = rgbaFromHex(color, clamp(opacityValue, 0, 100));

        const opField = document.getElementById(targetId + 'Opacity');
        if (opField && opacity !== null) opField.value = clamp(opacityValue, 0, 100);

        if (targetId === 'canvasBg') {
            canvas.setBackgroundColor(rgba, canvas.renderAll.bind(canvas));
            saveState();
            return;
        }

        if (!obj) return;
        if (targetId === 'textColor' && ['i-text', 'textbox', 'text'].includes(obj.type)) obj.set('fill', rgba);
        if (targetId === 'fillColor' && ['rect', 'circle', 'triangle'].includes(obj.type)) obj.set('fill', rgba);
        if (targetId === 'strokeColor' && ['rect', 'circle', 'triangle', 'line'].includes(obj.type)) obj.set('stroke', rgba);

        canvas.requestRenderAll();
        saveState();
    }

    function hexToRgb(hex) {
        const value = normalizeHex(hex) || '#000000';
        return {
            r: parseInt(value.slice(1, 3), 16),
            g: parseInt(value.slice(3, 5), 16),
            b: parseInt(value.slice(5, 7), 16)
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
        let r = 0, g = 0, b = 0;

        if (h >= 0 && h < 60) { r = c; g = x; }
        else if (h < 120) { r = x; g = c; }
        else if (h < 180) { g = c; b = x; }
        else if (h < 240) { g = x; b = c; }
        else if (h < 300) { r = x; b = c; }
        else { r = c; b = x; }

        return {
            r: Math.round((r + m) * 255),
            g: Math.round((g + m) * 255),
            b: Math.round((b + m) * 255)
        };
    }

    function hsvToHex(h, s, v) {
        const { r, g, b } = hsvToRgb((h + 360) % 360, s, v);
        return '#' + [r, g, b].map(value => value.toString(16).padStart(2, '0')).join('').toUpperCase();
    }

    function syncPickerVisuals() {
        const hueHex = hsvToHex(pickerState.h, 100, 100);
        const target = document.getElementById('pickerTarget');
        const hue = document.getElementById('pickerHue');
        const gradient = document.getElementById('pickerGradient');
        gradient.style.background = `linear-gradient(to top, #000 0%, transparent 100%), linear-gradient(to right, #fff 0%, ${hueHex} 100%)`;
        hue.value = Math.round(pickerState.h);
        target.style.left = pickerState.s + '%';
        target.style.top = (100 - pickerState.v) + '%';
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
        const rect = gradient.getBoundingClientRect();
        const x = clamp(clientX - rect.left, 0, rect.width);
        const y = clamp(clientY - rect.top, 0, rect.height);
        pickerState.s = clamp((x / rect.width) * 100, 0, 100);
        pickerState.v = clamp(100 - (y / rect.height) * 100, 0, 100);
        syncPickerVisuals();
        applyPickedColor(hsvToHex(pickerState.h, pickerState.s, pickerState.v));
    }

    function positionPicker(anchorEl = activePickerAnchor) {
        if (!anchorEl || picker.style.display !== 'block') return;

        const margin = 12;
        const gap = 10;
        const rect = anchorEl.getBoundingClientRect();

        picker.style.visibility = 'hidden';
        picker.style.maxHeight = `calc(100vh - ${margin * 2}px)`;
        const pickerWidth = picker.offsetWidth;
        const pickerHeight = Math.min(picker.offsetHeight, window.innerHeight - (margin * 2));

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

        top = clamp(top, margin, Math.max(margin, window.innerHeight - pickerHeight - margin));
        left = clamp(left, margin, Math.max(margin, window.innerWidth - pickerWidth - margin));

        picker.style.top = `${top}px`;
        picker.style.left = `${left}px`;
        picker.style.visibility = 'visible';
    }

    function openPicker(anchorEl, targetId) {
        activeColorField = targetId;
        activePickerAnchor = anchorEl;
        const field = document.getElementById(targetId);
        const opacityField = document.getElementById(targetId + 'Opacity');
        const hex = normalizeHex(field?.value || '#000000') || '#000000';
        const op = Number(opacityField?.value || 100);
        pickerHex.value = hex;
        pickerOpacity.value = op;
        pickerOpacityText.value = op;
        nativeColorInput.value = hex;
        syncPickerFromHex(hex);

        picker.style.display = 'block';
        positionPicker(anchorEl);
    }

    function closePicker() {
        picker.style.display = 'none';
        picker.style.visibility = 'visible';
        pickerState.dragging = false;
        activeColorField = null;
        activePickerAnchor = null;
    }

    function applyPickedColor(color) {
        if (!activeColorField) return;
        const normalized = normalizeHex(color) || color;
        pickerHex.value = normalized;
        nativeColorInput.value = normalized;
        applyColorToTarget(activeColorField, normalized, pickerOpacity.value);
    }

    function resolveImageSource(candidates) {
        const urls = Array.isArray(candidates) ? candidates.filter(Boolean) : [candidates].filter(Boolean);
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

    function updateImagePreview(url) {
        const preview = document.getElementById('previewImg');
        if (preview && url) preview.src = url;
    }

    function loadImageFromCandidates(candidates, label = 'stock image') {
        resolveImageSource(candidates).then((resolvedUrl) => {
            loadImageFromData(resolvedUrl);
            updateImagePreview(resolvedUrl);
            showStatus(`${label} added to canvas.`, 'success');
        }).catch(() => {
            showStatus(`Unable to load ${label}. Check the images folder and file names.`, 'error');
        });
    }

    function renderStockImageLibrary() {
        const stockGrid = document.getElementById('stockGrid');
        if (!stockGrid) return;
        stockGrid.innerHTML = '';

        stockImages.forEach((item) => {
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
                thumb.replaceWith(Object.assign(document.createElement('div'), {
                    className: 'stock-thumb stock-thumb-missing',
                    textContent: 'Missing image'
                }));
            };

            const label = document.createElement('span');
            label.className = 'stock-card-label';
            label.textContent = item.label;

            card.appendChild(thumb);
            card.appendChild(label);
            card.addEventListener('click', () => loadImageFromCandidates(item.candidates, item.label));
            stockGrid.appendChild(card);
        });
    }

    function toggleStockLibrary(forceOpen = null) {
        const stockLibrary = document.getElementById('stockLibrary');
        const toggleButton = document.getElementById('toggleStockBtn');
        if (!stockLibrary || !toggleButton) return;
        const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : stockLibrary.classList.contains('hidden');
        stockLibrary.classList.toggle('hidden', !shouldOpen);
        toggleButton.classList.toggle('active', shouldOpen);
        toggleButton.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
        if (shouldOpen) renderStockImageLibrary();
    }

    function loadImageFromData(url) {
        if (!window.fabric) return;
        window.fabric.Image.fromURL(url, (img) => {
            if (!canvas) return;
            const scale = Math.min((canvas.width * 0.72) / img.width, (canvas.height * 0.72) / img.height, 1);
            img.scale(scale);
            centerNewObject(img);
            document.getElementById('previewImg').src = url;
            activateToolbar('btnImage');
            activateTab('image');
        }, {
            crossOrigin: 'anonymous'
        });
    }

    function applyImageFilters() {
        const obj = getActiveObject();
        if (!obj || obj.type !== 'image' || !window.fabric) return;
        const brightness = Number(document.getElementById('brightness').value || 0);
        const contrast = Number(document.getElementById('contrast').value || 0);
        const saturation = Number(document.getElementById('saturation').value || 0);
        const blur = Number(document.getElementById('blur').value || 0);

        obj.filters = [
            new window.fabric.Image.filters.Brightness({
                brightness: brightness / 100
            }),
            new window.fabric.Image.filters.Contrast({
                contrast: contrast / 100
            }),
            new window.fabric.Image.filters.Saturation({
                saturation: saturation / 100
            }),
            new window.fabric.Image.filters.Blur({
                blur: blur / 10
            })
        ];
        obj.applyFilters();
        ['brightness', 'contrast', 'saturation', 'blur'].forEach(id => {
            const label = document.getElementById(id + 'Val');
            if (label) label.textContent = document.getElementById(id).value;
        });
        canvas.requestRenderAll();
    }

    function updateActiveObject(prop, value) {
        const obj = getActiveObject();
        if (!obj) return;
        obj.set(prop, value);
        updateObjectCoords(obj);
        saveState();
        updateSelectionUI();
    }

    function resizeActiveObject(kind, value) {
        const obj = getActiveObject();
        if (!obj || !obj.width || !obj.height) return;
        const val = Number(value || 0);
        if (!val) return;
        if (kind === 'w') obj.scaleX = val / obj.width;
        if (kind === 'h') obj.scaleY = val / obj.height;
        updateObjectCoords(obj);
        saveState();
        updateSelectionUI();
    }

    function deleteActiveObject() {
        const obj = getActiveObject();
        if (!obj || !canvas) return;
        canvas.remove(obj);
        canvas.discardActiveObject();
        canvas.requestRenderAll();
        saveState();
        updateSelectionUI();
    }

    function duplicateActiveObject() {
        const obj = getActiveObject();
        if (!obj || !canvas) return;
        obj.clone((cloned) => {
            cloned.set({
                left: (obj.left || 0) + 40,
                top: (obj.top || 0) + 40
            });
            canvas.add(cloned);
            canvas.setActiveObject(cloned);
            updateObjectCoords(cloned);
            canvas.requestRenderAll();
            saveState();
        });
    }

    function alignObject(mode) {
        const obj = getActiveObject();
        if (!obj || !canvas) return;
        if (mode === 'left') obj.left = 0;
        if (mode === 'right') obj.left = canvas.width - obj.getScaledWidth();
        if (mode === 'top') obj.top = 0;
        if (mode === 'bottom') obj.top = canvas.height - obj.getScaledHeight();
        if (mode === 'centerX') obj.left = (canvas.width - obj.getScaledWidth()) / 2;
        if (mode === 'centerY') obj.top = (canvas.height - obj.getScaledHeight()) / 2;
        updateObjectCoords(obj);
        saveState();
        updateSelectionUI();
    }

    function fitContent() {
        if (!canvas) return;
        const objects = canvas.getObjects();
        if (!objects.length || !window.fabric) return;
        const selection = new window.fabric.ActiveSelection(objects, {
            canvas
        });
        const bounds = selection.getBoundingRect();
        if (!bounds.width || !bounds.height) return;
        const margin = 80;
        const scale = Math.min((canvas.width - margin * 2) / bounds.width, (canvas.height - margin * 2) / bounds.height, 1);
        objects.forEach(obj => {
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

    function resetCanvas() {
        if (!canvas) return;
        if (!confirm('Reset editor and remove all objects?')) return;
        canvas.clear();
        canvas.setBackgroundColor('#ffffff', canvas.renderAll.bind(canvas));
        syncCanvasBackgroundField();
        saveState();
    }

    function setFrameRatio(value) {
        if (!canvas) return;
        let w = 1920,
            h = 1080;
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
            height: h
        });
        document.getElementById('frameW').value = w;
        document.getElementById('frameH').value = h;
        canvas.requestRenderAll();
        applyCanvasZoom();
        saveState();
    }


    function getHonourBoardConfig() {
        return window.HONOUR_BOARD_PDF_CONFIG || { styles: {}, extras: {}, included: [] };
    }

    function formatCurrencyValue(value) {
        return `£${Number(value || 0).toFixed(2)}`;
    }

    function getTemplateById(templateId) {
        const templates = (Array.isArray(window.EDITOR_TEMPLATES) ? window.EDITOR_TEMPLATES : []).filter(template => template.boardTypeKey === honourBoardPricingState.boardTypeId);
        return templates.find(item => item.id === templateId) || null;
    }

    function getHonourBoardTemplateUtils() {
        return window.HONOUR_BOARD_TEMPLATE_UTILS || {};
    }

    function getBoardTypeConfig(boardTypeId) {
        return getHonourBoardConfig().boardTypes?.[boardTypeId] || null;
    }

    function getBoardStyleConfig(boardTypeId, styleId) {
        return getBoardTypeConfig(boardTypeId)?.styles?.[styleId] || null;
    }

    function getBoardSizes(boardTypeId, styleId, finishKey) {
        const utils = getHonourBoardTemplateUtils();
        if (typeof utils.getBoardSizes === 'function') return utils.getBoardSizes(boardTypeId, styleId, finishKey);
        const style = getBoardStyleConfig(boardTypeId, styleId);
        if (!style) return {};
        return style.sizes || {};
    }

    function getActiveBoardTemplate() {
        const templates = Array.isArray(window.EDITOR_TEMPLATES) ? window.EDITOR_TEMPLATES : [];
        return templates.find(template => template.boardTypeKey === honourBoardPricingState.boardTypeId && template.boardStyleKey === honourBoardPricingState.styleId) || null;
    }

    function resetExtrasForBoardType() {
        honourBoardPricingState.extras = {};
    }

    function isBoardManagedObject(obj) {
        if (!obj) return false;
        if (obj.boardManaged) return true;
        const name = String(obj.name || '');
        return /^(plaque-wood-background|title-organization|title-main|title-sub|heading-rule|footer-copy|column-heading-\d+|years-column-\d+|names-column-\d+|column-divider-\d+)$/.test(name);
    }

    function isBoardBackgroundObject(obj) {
        return Boolean(obj) && (obj.editorRole === 'board-background' || obj.name === 'plaque-wood-background');
    }

    function getCurrentBoardBounds() {
        if (!canvas) return null;
        const background = canvas.getObjects().find(isBoardBackgroundObject);
        if (!background) return null;
        return {
            left: Number(background.left || 0),
            top: Number(background.top || 0),
            width: Number(typeof background.getScaledWidth === 'function' ? background.getScaledWidth() : background.width || 0),
            height: Number(typeof background.getScaledHeight === 'function' ? background.getScaledHeight() : background.height || 0)
        };
    }

    function splitTextLines(text) {
        return String(text || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    }

    function getBoardTextValue(name, fallback = '') {
        if (!canvas) return fallback;
        const obj = canvas.getObjects().find(item => item && item.name === name);
        if (!obj) return fallback;
        return typeof obj.text === 'string' && obj.text.trim() ? obj.text : fallback;
    }

    function createFallbackBoardRows(startYear = 2005, count = 20) {
        return Array.from({ length: count }, (_, index) => ({
            year: String(startYear + index),
            name: index === count - 1 ? 'Your Name Here' : `Winner ${index + 1}`
        }));
    }

    function collectHonourBoardRows() {
        if (!canvas) return [];
        const years = canvas.getObjects()
            .filter(obj => /^years-column-\d+$/.test(String(obj?.name || '')))
            .sort((a, b) => Number(String(a.name).split('-').pop()) - Number(String(b.name).split('-').pop()));
        const names = canvas.getObjects()
            .filter(obj => /^names-column-\d+$/.test(String(obj?.name || '')))
            .sort((a, b) => Number(String(a.name).split('-').pop()) - Number(String(b.name).split('-').pop()));

        const rows = [];
        years.forEach((yearObj, index) => {
            const yearLines = splitTextLines(yearObj.text);
            const nameLines = splitTextLines(names[index]?.text || '');
            const length = Math.max(yearLines.length, nameLines.length);
            for (let i = 0; i < length; i += 1) {
                const year = yearLines[i] || '';
                const name = nameLines[i] || '';
                if (!year && !name) continue;
                rows.push({ year, name });
            }
        });
        return rows;
    }

    function collectHonourBoardModel(styleId, sizeKey) {
        const rows = collectHonourBoardRows();
        return {
            styleId,
            sizeKey,
            organization: getBoardTextValue('title-organization', 'Quote Client Boards'),
            title: getBoardTextValue('title-main', 'Honour Board'),
            subtitle: getBoardTextValue('title-sub', 'Editable traditional honour board template'),
            footer: getBoardTextValue('footer-copy', 'Custom Web Development By DYNUMTECH.COM'),
            rows: rows.length ? rows : createFallbackBoardRows(2005, 20)
        };
    }

    function splitRowsIntoColumns(rows, columnCount) {
        const normalized = Array.isArray(rows) && rows.length ? rows : createFallbackBoardRows(2005, 20);
        const count = Math.max(1, Number(columnCount || 1));
        const perColumn = Math.ceil(normalized.length / count);
        const groups = [];
        for (let index = 0; index < count; index += 1) {
            const group = normalized.slice(index * perColumn, (index + 1) * perColumn);
            if (group.length) groups.push(group);
        }
        return groups.length ? groups : [normalized];
    }

    function loadFabricImageObject(src) {
        return new Promise((resolve, reject) => {
            if (!window.fabric?.Image?.fromURL) {
                reject(new Error('Fabric image loader is unavailable.'));
                return;
            }
            window.fabric.Image.fromURL(src, image => {
                if (!image) {
                    reject(new Error('Board image could not be created.'));
                    return;
                }
                resolve(image);
            }, { crossOrigin: 'anonymous' });
        });
    }

    function markBoardObjectRuntime(object, role, styleId, sizeKey, name) {
        if (!object || typeof object.set !== 'function') return object;
        object.set({
            boardManaged: true,
            editorRole: role || object.editorRole || object.name || 'board-object',
            boardStyleKey: styleId || object.boardStyleKey || '',
            boardSizeKey: sizeKey || object.boardSizeKey || ''
        });
        if (name) object.name = name;
        return object;
    }

    function getColumnHeadingLabel(group) {
        if (!Array.isArray(group) || !group.length) return 'Entries';
        const first = String(group[0]?.year || '').trim();
        const last = String(group[group.length - 1]?.year || '').trim();
        return first && last ? `${first}–${last}` : 'Entries';
    }

    async function createBoardManagedObjectsFromModel(styleId, sizeKey, model, boardTypeId = honourBoardPricingState.boardTypeId, finishKey = honourBoardPricingState.finishKey) {
        const utils = getHonourBoardTemplateUtils();
        const fabric = window.fabric;
        if (!fabric || typeof utils.createBoardLayoutSpec !== 'function' || typeof utils.createBoardBaseSvg !== 'function') {
            throw new Error('Board layout utilities are unavailable.');
        }

        const layout = utils.createBoardLayoutSpec(styleId, sizeKey);
        const isGlassBoard = boardTypeId === 'glass-effect';
        const titleFill = isGlassBoard ? '#274456' : '#3B2B1E';
        const subFill = isGlassBoard ? '#4B6E80' : '#6C573E';
        const orgFill = isGlassBoard ? '#527D94' : '#5A4631';
        const dividerStroke = isGlassBoard ? '#5C8FA8' : '#5A4631';
        const bodyFill = isGlassBoard ? '#2E4B5D' : '#3B2B1E';
        const footerFill = isGlassBoard ? '#527D94' : '#5A4631';
        const background = await loadFabricImageObject(utils.createBoardBaseSvg(boardTypeId, styleId, layout.plaqueWidth, layout.plaqueHeight, finishKey));
        background.set({ left: layout.left, top: layout.top, selectable: true, name: 'plaque-board-background' });
        background.boardTypeKey = boardTypeId;
        background.boardFinishKey = finishKey || '';

        const objects = [markBoardObjectRuntime(background, 'board-background', styleId, layout.sizeKey, 'plaque-wood-background')];
        const bodyFontSize = Math.max(13, layout.bodyFontSize - Math.max(0, Math.ceil(((model.rows?.length || 20) - 20) / 8)));
        const columnGroups = splitRowsIntoColumns(model.rows, layout.columnCount);
        const usableWidth = layout.plaqueWidth - layout.sidePadding * 2;
        const columnWidth = usableWidth / columnGroups.length;

        const organization = new fabric.IText(model.organization || 'Quote Client Boards', {
            left: layout.left + layout.plaqueWidth / 2,
            top: layout.top + Math.round(layout.plaqueHeight * 0.05),
            originX: 'center',
            fontFamily: 'Georgia',
            fontSize: layout.orgFontSize,
            fontWeight: '600',
            fill: orgFill,
            editable: true
        });
        objects.push(markBoardObjectRuntime(organization, 'board-organization', styleId, layout.sizeKey, 'title-organization'));

        const title = new fabric.IText(model.title || 'Honour Board', {
            left: layout.left + layout.plaqueWidth / 2,
            top: layout.top + layout.headerTop,
            originX: 'center',
            fontFamily: 'Georgia',
            fontSize: layout.titleFontSize,
            fontWeight: '700',
            fill: titleFill,
            editable: true
        });
        objects.push(markBoardObjectRuntime(title, 'board-title', styleId, layout.sizeKey, 'title-main'));

        const subtitle = new fabric.IText(model.subtitle || 'Editable traditional honour board template', {
            left: layout.left + layout.plaqueWidth / 2,
            top: layout.top + layout.headerTop + layout.subtitleGap,
            originX: 'center',
            fontFamily: 'Georgia',
            fontSize: layout.subtitleFontSize,
            fontWeight: '400',
            fill: subFill,
            editable: true
        });
        objects.push(markBoardObjectRuntime(subtitle, 'board-subtitle', styleId, layout.sizeKey, 'title-sub'));

        const headingRule = new fabric.Line([
            layout.left + layout.plaqueWidth * 0.22,
            layout.top + layout.ruleTop,
            layout.left + layout.plaqueWidth * 0.78,
            layout.top + layout.ruleTop
        ], {
            stroke: dividerStroke,
            strokeWidth: 2,
            selectable: true
        });
        objects.push(markBoardObjectRuntime(headingRule, 'board-rule', styleId, layout.sizeKey, 'heading-rule'));

        columnGroups.forEach((group, index) => {
            const colLeft = layout.left + layout.sidePadding + columnWidth * index;
            const heading = new fabric.IText(getColumnHeadingLabel(group), {
                left: colLeft + columnWidth / 2,
                top: layout.top + layout.columnsTop - Math.round(Math.max(42, layout.plaqueHeight * 0.05)),
                originX: 'center',
                fontFamily: 'Georgia',
                fontSize: layout.headingFontSize,
                fontWeight: '700',
                fill: dividerStroke,
                editable: true
            });
            objects.push(markBoardObjectRuntime(heading, 'board-column-heading', styleId, layout.sizeKey, `column-heading-${index + 1}`));

            const yearLeft = colLeft + Math.max(6, Math.round(columnWidth * 0.03));
            const namesLeft = colLeft + Math.min(Math.max(84, Math.round(columnWidth * 0.28)), Math.round(columnWidth * 0.42));

            const yearsText = new fabric.IText(group.map(row => row.year || '').join('\n'), {
                left: yearLeft,
                top: layout.top + layout.columnsTop,
                fontFamily: 'Georgia',
                fontSize: bodyFontSize,
                lineHeight: 1.56,
                fill: bodyFill,
                editable: true
            });
            objects.push(markBoardObjectRuntime(yearsText, 'board-years', styleId, layout.sizeKey, `years-column-${index + 1}`));

            const namesText = new fabric.IText(group.map(row => row.name || '').join('\n'), {
                left: namesLeft,
                top: layout.top + layout.columnsTop,
                fontFamily: 'Georgia',
                fontSize: bodyFontSize,
                lineHeight: 1.56,
                fill: bodyFill,
                editable: true
            });
            objects.push(markBoardObjectRuntime(namesText, 'board-names', styleId, layout.sizeKey, `names-column-${index + 1}`));

            if (index < columnGroups.length - 1) {
                const divider = new fabric.Line([
                    colLeft + columnWidth,
                    layout.top + layout.dividerTop,
                    colLeft + columnWidth,
                    layout.top + layout.dividerBottom
                ], {
                    stroke: dividerStroke,
                    strokeWidth: 2.2,
                    selectable: true
                });
                objects.push(markBoardObjectRuntime(divider, 'board-divider', styleId, layout.sizeKey, `column-divider-${index + 1}`));
            }
        });

        if (isGlassBoard) {
            const fixingColor = finishKey === 'frosted-green-edge' ? '#B38A3A' : '#A8B8C6';
            [[layout.left + 44, layout.top + 44],[layout.left + layout.plaqueWidth - 44, layout.top + 44],[layout.left + 44, layout.top + layout.plaqueHeight - 44],[layout.left + layout.plaqueWidth - 44, layout.top + layout.plaqueHeight - 44]].forEach((pos, idx) => {
                const fixing = new fabric.Circle({ left: pos[0]-10, top: pos[1]-10, radius: 10, fill: fixingColor, stroke: '#EAF6FF', strokeWidth: 2, selectable: true });
                objects.push(markBoardObjectRuntime(fixing, 'board-fixing', styleId, layout.sizeKey, `glass-fixing-${idx + 1}`));
            });
        }

        const footer = new fabric.Textbox(model.footer || 'Custom Web Development By DYNUMTECH.COM', {
            left: layout.left + layout.sidePadding,
            top: layout.top + layout.footerTop,
            width: layout.plaqueWidth - layout.sidePadding * 2,
            textAlign: 'center',
            fontFamily: 'Inter',
            fontSize: layout.footerFontSize,
            fontWeight: '700',
            fill: footerFill,
            editable: true
        });
        objects.push(markBoardObjectRuntime(footer, 'board-footer', styleId, layout.sizeKey, 'footer-copy'));

        objects.forEach(obj => { obj.boardTypeKey = boardTypeId; obj.boardFinishKey = finishKey || ''; applySelectionControlThemeToObject(obj); });
        return { layout, objects };
    }

    function objectCenterIsInsideBounds(obj, bounds) {
        if (!obj || !bounds) return false;
        const rect = typeof obj.getBoundingRect === 'function' ? obj.getBoundingRect(true, true) : null;
        if (!rect) return false;
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        return centerX >= bounds.left && centerX <= bounds.left + bounds.width && centerY >= bounds.top && centerY <= bounds.top + bounds.height;
    }

    function transformObjectIntoBoardBounds(obj, oldBounds, newBounds) {
        if (!obj || !oldBounds || !newBounds || !oldBounds.width || !oldBounds.height) return;
        const scaleX = newBounds.width / oldBounds.width;
        const scaleY = newBounds.height / oldBounds.height;
        const left = Number(obj.left || 0);
        const top = Number(obj.top || 0);

        obj.left = newBounds.left + (left - oldBounds.left) * scaleX;
        obj.top = newBounds.top + (top - oldBounds.top) * scaleY;
        obj.scaleX = Number(obj.scaleX || 1) * scaleX;
        obj.scaleY = Number(obj.scaleY || 1) * scaleY;
        obj.setCoords();
    }

    async function applyHonourBoardLayoutChange(styleId, sizeKey, options = {}) {
        if (!canvas || !window.fabric) return false;
        const utils = getHonourBoardTemplateUtils();
        if (typeof utils.createBoardLayoutSpec !== 'function' || typeof utils.createBoardBaseSvg !== 'function') {
            const active = getActiveBoardTemplate();
            await loadTemplate(active ? active.id : styleId, { silentStatus: true, syncPricing: false, sizeKey, finishKey: honourBoardPricingState.finishKey });
            return true;
        }

        const currentBounds = getCurrentBoardBounds();
        const existingManaged = canvas.getObjects().filter(isBoardManagedObject);
        if (!existingManaged.length || !currentBounds) {
            const active = getActiveBoardTemplate();
            await loadTemplate(active ? active.id : styleId, { silentStatus: true, syncPricing: false, sizeKey, finishKey: honourBoardPricingState.finishKey });
            return true;
        }

        const model = collectHonourBoardModel(styleId, sizeKey);
        const futureLayout = utils.createBoardLayoutSpec(styleId, sizeKey);
        const newBounds = {
            left: futureLayout.left,
            top: futureLayout.top,
            width: futureLayout.plaqueWidth,
            height: futureLayout.plaqueHeight
        };

        canvas.discardActiveObject();
        canvas.getObjects().filter(obj => !isBoardManagedObject(obj) && objectCenterIsInsideBounds(obj, currentBounds)).forEach(obj => {
            transformObjectIntoBoardBounds(obj, currentBounds, newBounds);
        });

        existingManaged.forEach(obj => canvas.remove(obj));

        const built = await createBoardManagedObjectsFromModel(styleId, sizeKey, model, honourBoardPricingState.boardTypeId, honourBoardPricingState.finishKey);
        built.objects.forEach((obj, index) => {
            canvas.insertAt(obj, index, false);
        });

        const active = getActiveBoardTemplate();
        activeTemplateId = active ? active.id : styleId;
        renderTemplateSidebar();
        canvas.requestRenderAll();
        syncCanvasBackgroundField();
        updateSelectionUI();
        updateOrientationButton();
        saveState();
        if (!options.silentStatus) showStatus(`Updated board to ${getActiveBoardTemplate()?.name || styleId} — ${sizeKey.replace('x', ' × ')}.`, 'info');
        return true;
    }


    function buildHonourBoardQuote() {
        const boardType = getBoardTypeConfig(honourBoardPricingState.boardTypeId);
        const style = getBoardStyleConfig(honourBoardPricingState.boardTypeId, honourBoardPricingState.styleId);
        if (!boardType || !style) {
            return { boardType: null, style: null, size: null, extrasTotal: 0, total: null, isPOA: false, extrasBreakdown: [] };
        }
        const sizes = getBoardSizes(honourBoardPricingState.boardTypeId, honourBoardPricingState.styleId, honourBoardPricingState.finishKey);
        const size = sizes?.[honourBoardPricingState.sizeKey] || null;
        const extrasBreakdown = [];
        let extrasTotal = 0;

        Object.values(boardType.extras || {}).forEach(extra => {
            const rawValue = honourBoardPricingState.extras?.[extra.key];
            const enabled = extra.type === 'quantity' ? Number(rawValue || 0) > 0 : Boolean(rawValue);
            if (!enabled) return;
            const quantity = extra.type === 'quantity' ? Math.max(0, Number(rawValue || 0)) : 1;
            const lineTotal = Number(extra.price || 0) * quantity;
            extrasTotal += lineTotal;
            extrasBreakdown.push({ extra, quantity, lineTotal });
        });

        if (!size) return { boardType, style, size: null, extrasTotal, total: null, isPOA: false, extrasBreakdown };
        if (size.price === 'POA') return { boardType, style, size, extrasTotal, total: null, isPOA: true, extrasBreakdown };
        const basePrice = Number(size.price || 0);
        return { boardType, style, size, extrasTotal, total: basePrice + extrasTotal, isPOA: false, extrasBreakdown };
    }

    function syncPricingSummaryUI() {
        const baseEl = document.getElementById('basePriceValue');
        const extrasEl = document.getElementById('extrasPriceValue');
        const totalEl = document.getElementById('totalPriceValue');
        const footerBaseEl = document.getElementById('footerBasePriceValue');
        const footerExtrasEl = document.getElementById('footerExtrasPriceValue');
        const footerTotalEl = document.getElementById('footerTotalPriceValue');
        const poaNote = document.getElementById('poaNote');
        if (!baseEl || !extrasEl || !totalEl || !poaNote) return;

        const setPriceDisplays = ({ base = '—', extras = formatCurrencyValue(0), total = '—' } = {}) => {
            baseEl.textContent = base;
            extrasEl.textContent = extras;
            totalEl.textContent = total;
            if (footerBaseEl) footerBaseEl.textContent = base;
            if (footerExtrasEl) footerExtrasEl.textContent = extras;
            if (footerTotalEl) footerTotalEl.textContent = total;
        };

        const quote = buildHonourBoardQuote();
        if (!quote.style || !quote.size) {
            setPriceDisplays();
            poaNote.classList.add('hidden');
            return;
        }

        setPriceDisplays({
            base: quote.isPOA ? 'POA' : formatCurrencyValue(quote.size.price),
            extras: formatCurrencyValue(quote.extrasTotal),
            total: quote.isPOA ? 'POA' : formatCurrencyValue(quote.total)
        });
        poaNote.classList.toggle('hidden', !quote.isPOA);
    }

    function renderIncludedList() {
        const boardType = getBoardTypeConfig(honourBoardPricingState.boardTypeId);
        const list = document.getElementById('includedList');
        if (!list) return;
        list.innerHTML = '';
        ((boardType && boardType.included) || []).forEach(item => {
            const li = document.createElement('li');
            li.textContent = item;
            list.appendChild(li);
        });
    }

    function renderExtrasList() {
        const boardType = getBoardTypeConfig(honourBoardPricingState.boardTypeId);
        const list = document.getElementById('extrasList');
        if (!list) return;
        list.innerHTML = '';

        Object.values((boardType && boardType.extras) || {}).forEach(extra => {
            const item = document.createElement('div');
            item.className = 'extra-item';
            const checked = extra.type === 'quantity' ? Number(honourBoardPricingState.extras?.[extra.key] || 0) > 0 : Boolean(honourBoardPricingState.extras?.[extra.key]);
            item.innerHTML = `
                <label class="extra-toggle">
                    <input type="checkbox" data-extra-toggle="${extra.key}" ${checked ? 'checked' : ''}>
                    <span class="extra-copy">
                        <span class="extra-label">${extra.label}</span>
                        <span class="extra-price">+ ${formatCurrencyValue(extra.price)}${extra.type === 'quantity' ? ` per ${extra.unitLabel}` : ''}</span>
                    </span>
                </label>
                ${extra.type === 'quantity' ? `<div class="extra-qty-row"><input class="field" type="number" min="0" step="1" value="${Number(honourBoardPricingState.extras?.[extra.key] || 0)}" data-extra-qty="${extra.key}"><span class="extra-unit">${extra.unitLabel}${extra.unitLabel === 'entry' ? 'ies' : 's'}</span></div>` : ''}`;
            list.appendChild(item);
        });

        list.querySelectorAll('[data-extra-toggle]').forEach(input => {
            input.addEventListener('change', event => {
                const key = event.currentTarget.dataset.extraToggle;
                const extra = boardType?.extras?.[key];
                if (!extra) return;
                if (extra.type === 'quantity') {
                    honourBoardPricingState.extras[key] = event.currentTarget.checked ? Math.max(1, Number(honourBoardPricingState.extras[key] || 1)) : 0;
                    renderExtrasList();
                } else {
                    honourBoardPricingState.extras[key] = event.currentTarget.checked;
                }
                syncPricingSummaryUI();
            });
        });

        list.querySelectorAll('[data-extra-qty]').forEach(input => {
            input.addEventListener('input', event => {
                const key = event.currentTarget.dataset.extraQty;
                const quantity = Math.max(0, Number(event.currentTarget.value || 0));
                honourBoardPricingState.extras[key] = quantity;
                const toggle = list.querySelector(`[data-extra-toggle="${key}"]`);
                if (toggle) toggle.checked = quantity > 0;
                syncPricingSummaryUI();
            });
        });
    }

    function populateBoardTypeSelect() {
        const select = document.getElementById('boardTypeSelect');
        if (!select) return;
        const boardTypes = Object.values(getHonourBoardConfig().boardTypes || {});
        select.innerHTML = boardTypes.map(type => `<option value="${type.id}">${type.name}</option>`).join('');
        if (!getBoardTypeConfig(honourBoardPricingState.boardTypeId) && boardTypes[0]) honourBoardPricingState.boardTypeId = boardTypes[0].id;
        select.value = honourBoardPricingState.boardTypeId || '';
    }

    function populateBoardStyleSelect() {
        const select = document.getElementById('boardStyleSelect');
        if (!select) return;
        const boardType = getBoardTypeConfig(honourBoardPricingState.boardTypeId);
        const styles = Object.values(boardType?.styles || {});
        select.innerHTML = styles.map(style => `<option value="${style.id}">${style.name}</option>`).join('');
        if (!getBoardStyleConfig(honourBoardPricingState.boardTypeId, honourBoardPricingState.styleId) && styles[0]) honourBoardPricingState.styleId = styles[0].id;
        select.value = honourBoardPricingState.styleId || '';
    }

    function populateBoardFinishSelect() {
        const section = document.getElementById('boardFinishSection');
        const select = document.getElementById('boardFinishSelect');
        if (!section || !select) return;
        const boardType = getBoardTypeConfig(honourBoardPricingState.boardTypeId);
        const finishes = Object.values(boardType?.finishes || {});
        if (!finishes.length) {
            section.classList.add('hidden');
            select.innerHTML = '';
            honourBoardPricingState.finishKey = '';
            return;
        }
        section.classList.remove('hidden');
        select.innerHTML = finishes.map(finish => `<option value="${finish.id}">${finish.name}</option>`).join('');
        if (!boardType.finishes?.[honourBoardPricingState.finishKey] && finishes[0]) honourBoardPricingState.finishKey = finishes[0].id;
        select.value = honourBoardPricingState.finishKey || '';
    }

    function populateBoardSizeSelect() {
        const select = document.getElementById('boardSizeSelect');
        if (!select) return;
        const sizes = getBoardSizes(honourBoardPricingState.boardTypeId, honourBoardPricingState.styleId, honourBoardPricingState.finishKey);
        const entries = Object.entries(sizes || {});
        if (!sizes?.[honourBoardPricingState.sizeKey]) {
            const style = getBoardStyleConfig(honourBoardPricingState.boardTypeId, honourBoardPricingState.styleId);
            honourBoardPricingState.sizeKey = style?.defaultSize && sizes[style.defaultSize] ? style.defaultSize : (entries[0] ? entries[0][0] : '');
        }
        select.innerHTML = entries.map(([key, size]) => `<option value="${key}">${size.label} — ${size.price === 'POA' ? 'POA' : formatCurrencyValue(size.price)}</option>`).join('');
        select.value = honourBoardPricingState.sizeKey || '';
    }

    function syncBoardStyleFromTemplate(templateId, options = {}) {
        const template = getTemplateById(templateId);
        if (!template) return;
        honourBoardPricingState.boardTypeId = template.boardTypeKey || honourBoardPricingState.boardTypeId;
        honourBoardPricingState.styleId = template.boardStyleKey || template.id;
        if (template.defaultFinishKey && !honourBoardPricingState.finishKey) honourBoardPricingState.finishKey = template.defaultFinishKey;
        populateBoardTypeSelect();
        populateBoardStyleSelect();
        populateBoardFinishSelect();
        populateBoardSizeSelect();
        renderTemplateSidebar();
        renderIncludedList();
        renderExtrasList();
        syncPricingSummaryUI();
        if (!options.silent) showStatus(`${template.name} pricing loaded from PDF configuration.`, 'info');
    }

    function setupHonourBoardPricingPanel() {
        const config = getHonourBoardConfig();
        if (!config.boardTypes || !Object.keys(config.boardTypes).length) return;
        populateBoardTypeSelect();
        populateBoardStyleSelect();
        populateBoardFinishSelect();
        populateBoardSizeSelect();
        renderIncludedList();
        renderExtrasList();
        syncPricingSummaryUI();

        const boardTypeSelect = document.getElementById('boardTypeSelect');
        const styleSelect = document.getElementById('boardStyleSelect');
        const finishSelect = document.getElementById('boardFinishSelect');
        const sizeSelect = document.getElementById('boardSizeSelect');
        if (boardTypeSelect && !boardTypeSelect.dataset.boundPricing) {
            boardTypeSelect.dataset.boundPricing = 'true';
            boardTypeSelect.addEventListener('change', event => {
                honourBoardPricingState.boardTypeId = event.currentTarget.value;
                honourBoardPricingState.styleId = '';
                honourBoardPricingState.finishKey = '';
                honourBoardPricingState.sizeKey = '';
                resetExtrasForBoardType();
                populateBoardStyleSelect();
                populateBoardFinishSelect();
                populateBoardSizeSelect();
                renderTemplateSidebar();
                renderIncludedList();
                renderExtrasList();
                syncPricingSummaryUI();
            });
        }
        if (styleSelect && !styleSelect.dataset.boundPricing) {
            styleSelect.dataset.boundPricing = 'true';
            styleSelect.addEventListener('change', async event => {
                honourBoardPricingState.styleId = event.currentTarget.value;
                honourBoardPricingState.sizeKey = '';
                populateBoardSizeSelect();
                renderTemplateSidebar();
                syncPricingSummaryUI();
                const active = getActiveBoardTemplate();
                if (active) await loadTemplate(active.id, { silentStatus: true, syncPricing: false, sizeKey: honourBoardPricingState.sizeKey, finishKey: honourBoardPricingState.finishKey });
            });
        }
        if (finishSelect && !finishSelect.dataset.boundPricing) {
            finishSelect.dataset.boundPricing = 'true';
            finishSelect.addEventListener('change', async event => {
                honourBoardPricingState.finishKey = event.currentTarget.value;
                honourBoardPricingState.sizeKey = '';
                populateBoardSizeSelect();
                syncPricingSummaryUI();
                const active = getActiveBoardTemplate();
                if (active) await loadTemplate(active.id, { silentStatus: true, syncPricing: false, sizeKey: honourBoardPricingState.sizeKey, finishKey: honourBoardPricingState.finishKey });
            });
        }
        if (sizeSelect && !sizeSelect.dataset.boundPricing) {
            sizeSelect.dataset.boundPricing = 'true';
            sizeSelect.addEventListener('change', event => {
                honourBoardPricingState.sizeKey = event.currentTarget.value;
                syncPricingSummaryUI();
                const active = getActiveBoardTemplate();
                if (!active) return;
                loadTemplate(active.id, { silentStatus: true, syncPricing: false, sizeKey: honourBoardPricingState.sizeKey, finishKey: honourBoardPricingState.finishKey }).catch(error => {
                    console.error('Board resize failed:', error);
                    showStatus('Board resize failed. Check console for details.', 'error', true);
                });
            });
        }
    }

    function renderTemplateSidebar() {
        const grid = document.getElementById('templateGrid');
        if (!grid) return;
        const templates = (Array.isArray(window.EDITOR_TEMPLATES) ? window.EDITOR_TEMPLATES : []).filter(template => template.boardTypeKey === honourBoardPricingState.boardTypeId);
        grid.innerHTML = '';

        templates.forEach((template, index) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'template-card' + (template.id === activeTemplateId ? ' active' : '');
            button.dataset.templateId = template.id;
            button.innerHTML = `
                <span class="template-card-thumb"><img src="${template.thumbnail}" alt="${template.name}"></span>
                <span class="template-card-body">
                    <span class="template-card-title">${template.name}</span>
                    <span class="template-card-meta">${typeof template.startingPrice === 'number' ? `Starts from ${formatCurrencyValue(template.startingPrice)}` : (template.description || template.category.replace('-', ' '))}</span>
                </span>`;
            button.addEventListener('click', () => loadTemplate(template.id));
            grid.appendChild(button);
        });

        const first = templates[0];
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

    async function loadTemplate(templateId, options = {}) {
        if (!canvas || !window.fabric) return;
        const templates = Array.isArray(window.EDITOR_TEMPLATES) ? window.EDITOR_TEMPLATES : [];
        const template = templates.find(item => item.id === templateId);
        if (!template || typeof template.getCanvasJSON !== 'function') return;
        if (template.boardTypeKey && template.boardTypeKey !== honourBoardPricingState.boardTypeId) {
            honourBoardPricingState.boardTypeId = template.boardTypeKey;
        }

        // Loading template toast suppressed to avoid noisy persistent notification.
        activeTemplateId = template.id;
        renderTemplateSidebar();
        if (options.syncPricing !== false) syncBoardStyleFromTemplate(template.id, { silent: true });
        clearCanvasBeforeTemplateLoad();
        resizeCanvasKeepComposition(1920, 1080, true);

        try {
            const json = await template.getCanvasJSON(window.fabric, { sizeKey: options.sizeKey || honourBoardPricingState.sizeKey, finishKey: options.finishKey || honourBoardPricingState.finishKey });
            canvas.loadFromJSON(json, () => {
                applySelectionControlTheme({}, { silent: true });
                canvas.renderAll();
                syncCanvasBackgroundField();
                saveState();
                updateSelectionUI();
                updateOrientationButton();
                centerCanvasInViewport();
                refreshEditorRulers();
                showStatus(`Loaded template: ${template.name}`, 'info');
            });
        } catch (error) {
            console.error('Template load failed:', error);
            showStatus('Template failed to load. Check console for details.', 'error', true);
        }
    }

    function saveCanvasAsTemplate() {
        if (!canvas) return null;
        return canvas.toJSON(SERIALIZE_PROPS);
    }

    function resizeCanvasKeepComposition(newWidth, newHeight, skipScale = false) {
        if (!canvas) return;
        const oldWidth = canvas.width;
        const oldHeight = canvas.height;
        const objects = canvas.getObjects();

        if (!skipScale && oldWidth && oldHeight && objects.length) {
            const scale = Math.min(newWidth / oldWidth, newHeight / oldHeight);
            const offsetX = (newWidth - oldWidth * scale) / 2;
            const offsetY = (newHeight - oldHeight * scale) / 2;

            objects.forEach(obj => {
                obj.scaleX = (obj.scaleX || 1) * scale;
                obj.scaleY = (obj.scaleY || 1) * scale;
                obj.left = (obj.left || 0) * scale + offsetX;
                obj.top = (obj.top || 0) * scale + offsetY;
                obj.setCoords();
            });
        }

        canvas.setDimensions({ width: newWidth, height: newHeight });
        document.getElementById('frameW').value = newWidth;
        document.getElementById('frameH').value = newHeight;
        canvas.requestRenderAll();
        applyCanvasZoom();
        updateOrientationButton();
    }

    function updateOrientationButton() {
        if (!canvas) return;
        const isLandscape = canvas.width >= canvas.height;
        const label = document.getElementById('orientationLabel');
        const button = document.getElementById('btnOrientation');
        if (label) label.textContent = isLandscape ? 'Landscape' : 'Portrait';
        if (button) button.title = isLandscape ? 'Switch to portrait mode' : 'Switch to landscape mode';
    }

    function toggleOrientation() {
        if (!canvas) return;
        stopAnimationPreview(true);
        if (canvas.width >= canvas.height) {
            resizeCanvasKeepComposition(1080, 1920);
            document.getElementById('frameRatio').value = '9:16';
        } else {
            resizeCanvasKeepComposition(1920, 1080);
            document.getElementById('frameRatio').value = '16:9';
        }
        saveState();
    }

    function getAnimationSettingsFromUI() {
        return {
            preset: document.getElementById('animPreset')?.value || DEFAULT_ANIMATION.preset,
            easing: document.getElementById('animEasing')?.value || DEFAULT_ANIMATION.easing,
            duration: clamp(Number(document.getElementById('animDuration')?.value || DEFAULT_ANIMATION.duration), 100, 10000),
            delay: clamp(Number(document.getElementById('animDelay')?.value || DEFAULT_ANIMATION.delay), 0, 15000),
            stagger: clamp(Number(document.getElementById('animStagger')?.value || DEFAULT_ANIMATION.stagger), 0, 5000)
        };
    }

    function syncAnimationPanel(obj) {
        const note = document.getElementById('animAssignmentNote');
        if (!obj) {
            if (note) note.textContent = 'Select an object to assign an animation preset. Scene preview staggers all visible layers without changing the saved layout.';
            return;
        }
        const cfg = obj.editorAnimation || DEFAULT_ANIMATION;
        document.getElementById('animPreset').value = cfg.preset || DEFAULT_ANIMATION.preset;
        document.getElementById('animEasing').value = cfg.easing || DEFAULT_ANIMATION.easing;
        document.getElementById('animDuration').value = cfg.duration || DEFAULT_ANIMATION.duration;
        document.getElementById('animDelay').value = cfg.delay || DEFAULT_ANIMATION.delay;
        document.getElementById('animStagger').value = cfg.stagger || DEFAULT_ANIMATION.stagger;
        if (note) note.textContent = obj.editorAnimation
            ? `Assigned: ${obj.editorAnimation.preset.replace('-', ' ')} animation.`
            : 'No animation is assigned to this object yet. Use Assign to save the current preset.';
    }

    function getAnimationTargets(obj) {
        if (!obj) return [];
        if (obj.type === 'activeSelection' && typeof obj.getObjects === 'function') return obj.getObjects();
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
                opacity: typeof obj.opacity === 'number' ? obj.opacity : 1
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
        refreshEditorRulers();
        if (canvas) canvas.requestRenderAll();
    }

    function stopAnimationPreview(silent = false) {
        animationRuntime.token += 1;
        animationRuntime.rafIds.forEach(id => cancelAnimationFrame(id));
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
        easeInOutCubic: (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
        easeOutBack: (t) => {
            const c1 = 1.70158;
            const c3 = c1 + 1;
            return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
        },
        easeOutElastic: (t) => {
            const c4 = (2 * Math.PI) / 3;
            return t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
        },
        easeOutBounce: (t) => {
            const n1 = 7.5625;
            const d1 = 2.75;
            if (t < 1 / d1) return n1 * t * t;
            if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
            if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
            return n1 * (t -= 2.625 / d1) * t + 0.984375;
        }
    };

    function applyAnimationFrame(obj, base, preset, rawT, easedT) {
        const distance = Math.max(50, Math.min(canvas.width, canvas.height) * 0.08);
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
                const overshoot = rawT < 0.7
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
                obj.top = base.top - Math.sin(rawT * Math.PI) * distance * 0.28 * (1 - rawT * 0.25);
                break;
            case 'pulse': {
                const pulse = 1 + Math.sin(rawT * Math.PI) * 0.08;
                obj.scaleX = base.scaleX * pulse;
                obj.scaleY = base.scaleY * pulse;
                break;
            }
            case 'wiggle':
                obj.angle = base.angle + Math.sin(rawT * Math.PI * 4) * (1 - rawT * 0.2) * 10;
                break;
            case 'float':
                obj.top = base.top - Math.sin(rawT * Math.PI * 2) * distance * 0.12;
                obj.opacity = base.opacity * (0.92 + 0.08 * Math.sin(rawT * Math.PI));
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

    function previewAnimationOnObjects(objects, options, useSceneStagger = false) {
        if (!canvas || !objects.length) return;
        stopAnimationPreview(true);
        animationRuntime.playing = true;
        const token = ++animationRuntime.token;
        const sorted = [...objects].sort((a, b) => (a.top || 0) - (b.top || 0) || (a.left || 0) - (b.left || 0));
        let remaining = sorted.length;

        sorted.forEach((obj, index) => {
            const cfg = { ...options, ...(obj.editorAnimation || {}) };
            const ease = easingFns[cfg.easing] || easingFns.easeOutCubic;
            const base = rememberAnimationBase(obj);
            const duration = cfg.duration || DEFAULT_ANIMATION.duration;
            const delay = (cfg.delay || 0) + (useSceneStagger ? index * (cfg.stagger ?? options.stagger ?? DEFAULT_ANIMATION.stagger) : 0);
            const startTime = performance.now() + delay;

            const step = (now) => {
                if (token !== animationRuntime.token) return;
                if (now < startTime) {
                    queueFrame(step);
                    return;
                }
                const rawT = clamp((now - startTime) / duration, 0, 1);
                const easedT = ease(rawT);
                applyAnimationFrame(obj, base, cfg.preset || options.preset, rawT, easedT);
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
            showStatus('Select an object first to preview its animation.', 'info');
            return;
        }
        const cfg = useAssigned && active && active.editorAnimation ? { ...DEFAULT_ANIMATION, ...active.editorAnimation } : { ...DEFAULT_ANIMATION, ...getAnimationSettingsFromUI() };
        previewAnimationOnObjects(targets, cfg, false);
    }

    function previewSceneAnimation() {
        if (!canvas) return;
        const objects = canvas.getObjects().filter(obj => obj.visible !== false);
        if (!objects.length) {
            showStatus('Add some layers to preview the scene animation.', 'info');
            return;
        }
        previewAnimationOnObjects(objects, { ...DEFAULT_ANIMATION, ...getAnimationSettingsFromUI() }, true);
    }

    function assignAnimationToSelection() {
        const active = getActiveObject();
        const targets = getAnimationTargets(active);
        if (!targets.length) {
            showStatus('Select an object first to assign an animation preset.', 'info');
            return;
        }
        const cfg = { ...getAnimationSettingsFromUI() };
        targets.forEach(obj => {
            obj.editorAnimation = cfg;
        });
        saveState();
        syncAnimationPanel(targets[0]);
        showStatus(`Animation preset “${cfg.preset.replace('-', ' ')}” assigned.`, 'info');
    }

    function clearAnimationFromSelection() {
        const active = getActiveObject();
        const targets = getAnimationTargets(active);
        if (!targets.length) {
            showStatus('Select an object first to clear its animation.', 'info');
            return;
        }
        targets.forEach(obj => {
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

    function bindCommonEvents() {
        document.querySelectorAll('.tab').forEach(tab => {
            tab.addEventListener('click', () => activateTab(tab.dataset.tab));
        });

        document.getElementById('btnApplyAnim').addEventListener('click', assignAnimationToSelection);
        document.getElementById('btnPreviewSelectedAnim').addEventListener('click', () => previewSelectedAnimation(false));
        document.getElementById('btnPreviewSceneAnim').addEventListener('click', previewSceneAnimation);
        document.getElementById('btnClearAnim').addEventListener('click', clearAnimationFromSelection);
        document.getElementById('btnStopAnim').addEventListener('click', () => stopAnimationPreview(false));

        document.getElementById('btnUndo').addEventListener('click', () => {
            undo();
            activateToolbar('btnUndo');
        });
        document.getElementById('btnRedo').addEventListener('click', () => {
            redo();
            activateToolbar('btnRedo');
        });
        document.getElementById('btnText').addEventListener('click', addText);
        document.getElementById('addTextBtn').addEventListener('click', addText);
        document.getElementById('btnShapes').addEventListener('click', () => {
            activateToolbar('btnShapes');
            activateTab('shape');
        });
        document.getElementById('btnImage').addEventListener('click', () => document.getElementById('imageUpload').click());
        document.getElementById('uploadImageBtn').addEventListener('click', () => document.getElementById('imageUpload').click());
        document.getElementById('toggleStockBtn').addEventListener('click', () => {
            activateToolbar('btnImage');
            activateTab('image');
            toggleStockLibrary();
        });
        document.getElementById('btnReset').addEventListener('click', resetCanvas);
        document.getElementById('btnZoomIn').addEventListener('click', () => {
            currentZoom = clamp(currentZoom + 0.1, 0.2, 1.4);
            applyCanvasZoom();
            activateToolbar('btnZoomIn');
        });
        document.getElementById('btnZoomOut').addEventListener('click', () => {
            currentZoom = clamp(currentZoom - 0.1, 0.2, 1.4);
            applyCanvasZoom();
            activateToolbar('btnZoomOut');
        });

        exportButton.addEventListener('click', (event) => {
            event.stopPropagation();
            toggleExportMenu();
            activateToolbar('btnExport');
        });

        document.addEventListener('click', (event) => {
            const menu = ensureExportMenu();
            if (menu.hidden) return;
            if (event.target.closest('#exportMenu') || event.target.closest('#btnExport')) return;
            hideExportMenu();
        });

        document.getElementById('btnPreview').addEventListener('click', () => {
            if (getActiveObject()) previewSelectedAnimation(true);
            else previewSceneAnimation();
        });
        document.getElementById('btnOrientation').addEventListener('click', toggleOrientation);

        if (watermarkedExportButton) {
            watermarkedExportButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                openExportEmailModal();
            });
        }
        if (exportEmailCancel) exportEmailCancel.addEventListener('click', closeExportEmailModal);
        if (exportEmailClose) exportEmailClose.addEventListener('click', closeExportEmailModal);
        if (exportEmailModal) {
            exportEmailModal.addEventListener('mousedown', (event) => {
                if (event.target === exportEmailModal) closeExportEmailModal();
            });
        }
        if (exportEmailInput) {
            exportEmailInput.addEventListener('input', () => {
                if (exportEmailError && !exportEmailError.hidden) setExportEmailError('');
            });
        }
        if (exportEmailForm) {
            exportEmailForm.addEventListener('submit', async (event) => {
                event.preventDefault();
                if (exportEmailPending) await submitExportEmailGate();
            });
        }
        window.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && exportEmailModal && !exportEmailModal.hidden) closeExportEmailModal();
        });
        document.getElementById('addRect').addEventListener('click', () => addShape('rect'));
        document.getElementById('addCircle').addEventListener('click', () => addShape('circle'));
        document.getElementById('addTriangle').addEventListener('click', () => addShape('triangle'));
        document.getElementById('addLine').addEventListener('click', () => addShape('line'));

        document.getElementById('imageUpload').addEventListener('change', (e) => {
            const file = e.target.files ?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = event => loadImageFromData(event.target.result);
            reader.readAsDataURL(file);
            e.target.value = '';
        });

        document.querySelectorAll('#brightness, #contrast, #saturation, #blur').forEach(el => el.addEventListener('input', applyImageFilters));
        document.getElementById('resetImage').addEventListener('click', () => {
            ['brightness', 'contrast', 'saturation', 'blur'].forEach(id => {
                document.getElementById(id).value = 0;
            });
            applyImageFilters();
            saveState();
        });
        document.getElementById('deleteImage').addEventListener('click', deleteActiveObject);
        document.getElementById('duplicateImage').addEventListener('click', duplicateActiveObject);

        document.getElementById('posX').addEventListener('change', e => updateActiveObject('left', Number(e.target.value || 0)));
        document.getElementById('posY').addEventListener('change', e => updateActiveObject('top', Number(e.target.value || 0)));
        document.getElementById('rotation').addEventListener('change', e => updateActiveObject('angle', Number(e.target.value || 0)));
        document.getElementById('objW').addEventListener('change', e => resizeActiveObject('w', e.target.value));
        document.getElementById('objH').addEventListener('change', e => resizeActiveObject('h', e.target.value));
        document.getElementById('radius').addEventListener('change', e => {
            const obj = getActiveObject();
            if (!obj) return;
            const value = Number(e.target.value || 0);
            if (obj.type === 'rect') obj.set({
                rx: value,
                ry: value
            });
            if (obj.type === 'circle') obj.set({
                radius: Math.max(1, value)
            });
            updateObjectCoords(obj);
            saveState();
        });

        document.getElementById('fontFamily').addEventListener('change', e => updateActiveObject('fontFamily', e.target.value));
        document.getElementById('fontWeight').addEventListener('change', e => updateActiveObject('fontWeight', e.target.value));
        document.getElementById('fontSize').addEventListener('change', e => updateActiveObject('fontSize', Number(e.target.value || 48)));
        document.getElementById('charSpacing').addEventListener('change', e => updateActiveObject('charSpacing', Number(e.target.value || 0)));

        document.getElementById('txtAlignLeft').addEventListener('click', () => updateActiveObject('textAlign', 'left'));
        document.getElementById('txtAlignCenter').addEventListener('click', () => updateActiveObject('textAlign', 'center'));
        document.getElementById('txtAlignRight').addEventListener('click', () => updateActiveObject('textAlign', 'right'));
        document.getElementById('toggleBold').addEventListener('click', () => {
            const obj = getActiveObject();
            if (!obj || !['i-text', 'textbox', 'text'].includes(obj.type)) return;
            obj.set('fontWeight', String(obj.fontWeight) === '700' ? '400' : '700');
            canvas.requestRenderAll();
            saveState();
            updateSelectionUI();
        });
        document.getElementById('toggleItalic').addEventListener('click', () => {
            const obj = getActiveObject();
            if (!obj || !['i-text', 'textbox', 'text'].includes(obj.type)) return;
            obj.set('fontStyle', obj.fontStyle === 'italic' ? 'normal' : 'italic');
            canvas.requestRenderAll();
            saveState();
        });
        document.getElementById('toggleUnderline').addEventListener('click', () => {
            const obj = getActiveObject();
            if (!obj || !['i-text', 'textbox', 'text'].includes(obj.type)) return;
            obj.set('underline', !obj.underline);
            canvas.requestRenderAll();
            saveState();
        });

        document.getElementById('shapeRadius').addEventListener('change', e => {
            const obj = getActiveObject();
            if (!obj || obj.type !== 'rect') return;
            obj.set({
                rx: Number(e.target.value || 0),
                ry: Number(e.target.value || 0)
            });
            canvas.requestRenderAll();
            saveState();
        });
        document.getElementById('strokeWidth').addEventListener('change', e => updateActiveObject('strokeWidth', Number(e.target.value || 0)));
        document.getElementById('strokeDash').addEventListener('change', e => {
            const obj = getActiveObject();
            if (!obj || !['rect', 'circle', 'triangle', 'line'].includes(obj.type)) return;
            obj.set('strokeDashArray', e.target.value === 'dash' ? [12, 6] : null);
            canvas.requestRenderAll();
            saveState();
        });

        document.getElementById('alignLeft').addEventListener('click', () => alignObject('left'));
        document.getElementById('alignCenter').addEventListener('click', () => alignObject('centerX'));
        document.getElementById('alignRight').addEventListener('click', () => alignObject('right'));
        document.getElementById('alignTop').addEventListener('click', () => alignObject('top'));
        document.getElementById('centerVertical').addEventListener('click', () => alignObject('centerY'));
        document.getElementById('centerHorizontal').addEventListener('click', () => alignObject('centerX'));
        document.getElementById('bringFront').addEventListener('click', () => {
            const obj = getActiveObject();
            if (obj) {
                obj.bringToFront();
                canvas.requestRenderAll();
                saveState();
            }
        });
        document.getElementById('sendBack').addEventListener('click', () => {
            const obj = getActiveObject();
            if (obj) {
                obj.sendToBack();
                canvas.requestRenderAll();
                saveState();
            }
        });

        document.getElementById('moveDown').addEventListener('click', () => {
            const obj = getActiveObject();
            if (obj) {
                obj.top += 10;
                updateObjectCoords(obj);
                saveState();
                updateSelectionUI();
            }
        });
        document.getElementById('moveRight').addEventListener('click', () => {
            const obj = getActiveObject();
            if (obj) {
                obj.left += 10;
                updateObjectCoords(obj);
                saveState();
                updateSelectionUI();
            }
        });
        document.getElementById('moveReset').addEventListener('click', () => {
            const obj = getActiveObject();
            if (obj) {
                obj.left = 0;
                obj.top = 0;
                updateObjectCoords(obj);
                saveState();
                updateSelectionUI();
            }
        });
        document.getElementById('contentFit').addEventListener('click', fitContent);
        document.getElementById('frameRatio').addEventListener('change', e => setFrameRatio(e.target.value));
        document.getElementById('frameW').addEventListener('change', () => setFrameRatio('custom'));
        document.getElementById('frameH').addEventListener('change', () => setFrameRatio('custom'));
        document.getElementById('overflow').addEventListener('change', e => {
            holder.style.overflow = e.target.checked ? 'visible' : 'hidden';
        });

        document.querySelectorAll('.js-color-trigger').forEach(btn => {
            btn.addEventListener('click', () => openPicker(btn, btn.dataset.target));
        });

        document.querySelectorAll('.js-color-hex').forEach(input => {
            input.addEventListener('change', () => {
                const id = input.id;
                const valid = normalizeHex(input.value);
                if (!valid) return;
                applyColorToTarget(id, valid);
            });
        });

        ['textColor', 'fillColor', 'strokeColor', 'canvasBg'].forEach(id => {
            const opField = document.getElementById(id + 'Opacity');
            if (opField) opField.addEventListener('change', () => applyColorToTarget(id, document.getElementById(id).value, opField.value));
        });

        document.querySelectorAll('[data-clear]').forEach(btn => {
            btn.addEventListener('click', () => {
                const target = btn.dataset.clear;
                if (target === 'strokeColor') applyColorToTarget(target, '#FFFFFF', 0);
                if (target === 'fillColor') applyColorToTarget(target, '#000000', 0);
                if (target === 'textColor') applyColorToTarget(target, '#000000', 100);
                if (target === 'canvasBg') applyColorToTarget(target, '#FFFFFF', 100);
            });
        });

        document.getElementById('applyLightControls').addEventListener('click', applyLightSelectionControls);
        document.getElementById('applyDarkControls').addEventListener('click', applyDarkSelectionControls);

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
            if (activeColorField) applyColorToTarget(activeColorField, pickerHex.value, pickerOpacity.value);
        });
        pickerOpacityText.addEventListener('change', () => {
            pickerOpacity.value = clamp(Number(pickerOpacityText.value || 100), 0, 100);
            pickerOpacityText.value = pickerOpacity.value;
            if (activeColorField) applyColorToTarget(activeColorField, pickerHex.value, pickerOpacity.value);
        });
        document.getElementById('pickerClose').addEventListener('click', closePicker);
        document.getElementById('pickerGradient').addEventListener('dblclick', () => nativeColorInput.click());
        document.getElementById('pickerHue').addEventListener('input', (e) => {
            pickerState.h = Number(e.target.value || 0);
            syncPickerVisuals();
            applyPickedColor(hsvToHex(pickerState.h, pickerState.s, pickerState.v));
        });
        document.getElementById('pickerGradient').addEventListener('mousedown', (e) => {
            pickerState.dragging = true;
            samplePickerPoint(e.clientX, e.clientY);
        });
        document.addEventListener('mousemove', (e) => {
            if (!pickerState.dragging || picker.style.display !== 'block') return;
            samplePickerPoint(e.clientX, e.clientY);
        });
        document.addEventListener('mouseup', () => {
            pickerState.dragging = false;
        });
        nativeColorInput.addEventListener('input', e => {
            const value = normalizeHex(e.target.value) || '#000000';
            syncPickerFromHex(value);
            applyPickedColor(value);
        });

        document.addEventListener('mousedown', (e) => {
            if (picker.style.display !== 'block') return;
            if (picker.contains(e.target) || e.target.closest('.js-color-trigger')) return;
            closePicker();
        });

        renderTemplateSidebar();
        setupHonourBoardPricingPanel();
        setupGuidelineInteractions();
        document.getElementById('addTemplate').addEventListener('click', () => {
            const defaultId = document.getElementById('addTemplate').dataset.defaultTemplateId;
            if (defaultId) loadTemplate(defaultId);
        });

        document.addEventListener('keydown', (e) => {
            const activeElement = document.activeElement;
            const activeObject = getActiveObject();
            const isTypingInCanvasText = Boolean(activeObject && activeObject.isEditing);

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
            if ((e.key === 'Delete' || e.key === 'Backspace') && !isTextEntryElement(activeElement) && !isTypingInCanvasText) {
                deleteActiveObject();
                return;
            }
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && !isTextEntryElement(activeElement) && !isTypingInCanvasText && !e.altKey && !e.ctrlKey && !e.metaKey) {
                const step = e.shiftKey ? 10 : 1;
                const direction = {
                    ArrowUp: [0, -step],
                    ArrowDown: [0, step],
                    ArrowLeft: [-step, 0],
                    ArrowRight: [step, 0]
                }[e.key];
                if (direction && moveSelectedObjectsBy(direction[0], direction[1])) {
                    e.preventDefault();
                }
            }
        });
    }

    function bindCanvasEvents() {
        if (!canvas) return;
        canvas.on('selection:created', updateSelectionUI);
        canvas.on('selection:updated', updateSelectionUI);
        canvas.on('selection:cleared', () => {
            hideControlTooltip();
            updateSelectionUI();
        });
        canvas.on('mouse:move', handleCanvasControlTooltipMove);
        canvas.on('mouse:down', hideControlTooltip);
        canvas.on('mouse:out', hideControlTooltip);
        canvas.on('object:moving', (event) => {
            hideControlTooltip();
            if (event?.target) applyGuideSnapping(event.target);
        });
        canvas.on('object:scaling', hideControlTooltip);
        canvas.on('object:rotating', hideControlTooltip);
        canvas.on('before:transform', hideControlTooltip);
        canvas.on('object:modified', () => {
            hideControlTooltip();
            saveState();
            updateSelectionUI();
        });
        canvas.on('object:added', (event) => {
            if (event?.target) applySelectionControlThemeToObject(event.target);
            if (!isRestoring) saveState();
        });
        canvas.on('object:removed', () => {
            hideControlTooltip();
            if (!isRestoring) saveState();
        });
        if (canvas.upperCanvasEl) {
            canvas.upperCanvasEl.addEventListener('mouseleave', hideControlTooltip);
            canvas.upperCanvasEl.addEventListener('mousedown', hideControlTooltip);
        }
    }

    function runSelfTests() {
        const tests = [];

        function test(name, fn) {
            try {
                fn();
                tests.push({
                    name,
                    pass: true
                });
            } catch (error) {
                tests.push({
                    name,
                    pass: false,
                    error
                });
            }
        }

        test('normalizeHex expands 3-digit hex', () => {
            if (normalizeHex('#abc') !== '#AABBCC') throw new Error('Expected #AABBCC');
        });
        test('normalizeHex keeps valid 6-digit hex', () => {
            if (normalizeHex('a80000') !== '#A80000') throw new Error('Expected #A80000');
        });
        test('rgbaFromHex returns expected rgba string', () => {
            if (rgbaFromHex('#FF0000', 50) !== 'rgba(255, 0, 0, 0.5)') throw new Error('Incorrect rgba output');
        });
        test('hexFromColor parses rgba', () => {
            if (hexFromColor('rgba(168, 0, 0, 0.5)') !== '#A80000') throw new Error('Expected #A80000');
        });
        test('fabric availability check is boolean-safe', () => {
            const result = canUseFabric();
            if (typeof result !== 'boolean') throw new Error('Expected boolean');
        });

        const failed = tests.filter(t => !t.pass);
        if (failed.length) {
            console.error('Self tests failed:', failed);
            showStatus(`Loaded with ${failed.length} self-test failure(s). Check console for details.`, 'error', true);
        } else {
            console.info('Self tests passed:', tests.map(t => t.name));
        }
    }

    async function initCanvasApp() {
        try {
            showStatus('Loading Fabric.js editor…', 'info', true);
            await ensureFabricLoaded();
            clearStatus();
            setupFabricCustomControls();

            canvas = new window.fabric.Canvas('canvas', {
                width: 1920,
                height: 1080,
                backgroundColor: '#ffffff',
                preserveObjectStacking: true,
                selection: true
            });

            holder.dataset.baseWidth = String(canvas.getWidth());
            holder.dataset.baseHeight = String(canvas.getHeight());
            buildSwatches();
            renderTemplateSidebar();
            setupHonourBoardPricingPanel();
            renderStockImageLibrary();
            syncCanvasBackgroundField();
            syncSelectionControlInputs();
            applySelectionControlTheme({}, { silent: true });
            applyCanvasZoom({ preserveCenter: false });
            bindCanvasEvents();
            updateOrientationButton();
            saveState();
            runSelfTests();
        } catch (error) {
            console.error('Editor failed to initialize:', error);
            showStatus('Fabric.js failed to load in this environment. The UI is ready, but canvas editing is unavailable until the library can be loaded.', 'error', true);
        }
    }

    bindCommonEvents();
    ensureExportMenu();
    buildSwatches();
    syncSelectionControlInputs();
    applyCanvasZoom({ preserveCenter: false });
    window.addEventListener('resize', () => {
        applyCanvasZoom();
        hideExportMenu();
        positionPicker();
    });

    if (workspaceViewport) {
        workspaceViewport.addEventListener('scroll', () => {
            syncRulerViewport();
            refreshEditorRulers();
        }, { passive: true });
    }

    window.addEventListener('scroll', () => {
        positionPicker();
    }, true);
    runSelfTests();
    initCanvasApp();
})();
