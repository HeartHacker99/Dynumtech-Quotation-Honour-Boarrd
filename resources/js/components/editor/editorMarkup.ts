export type EditorConfig = {
    mode: 'slide' | 'template' | 'public';
    csrfToken: string;
    templateLibraryUrl: string;
    imageLibraryUrl: string | null;
    publishStoreUrl: string | null;
    publishUpdateBaseUrl: string | null;
    aiPlanUrl: string | null;
    templateStoreUrl: string | null;
    templateUpdateBaseUrl: string | null;
    slidesIndexUrl: string | null;
    templatesIndexUrl: string | null;
    panelReturnUrl: string | null;
    logoutUrl: string | null;
    assetBaseUrl: string;
    logoUrl: string;
    logoHref: string;
    stylesUrl: string;
    scriptUrl: string;
    prototypeScriptUrls: string[];
    fallbackTemplateThumbnail: string;
    publishButtonLabel: string;
    quoteExportUrl: string | null;
    deliveryOptions: Array<{
        id: number;
        name: string;
        distance_label: string | null;
        description: string | null;
        price: number;
    }>;
    templateCategories: Record<string, {
        slug: string;
        name: string;
        setup_label: string;
        description: string;
        fields: Array<{
            key: string;
            label: string;
            input: string;
            binding: string;
        }>;
    }>;
    exportSettings: {
        quote_title: string;
        quote_subtitle: string | null;
        pdf_title: string;
        pdf_subtitle: string | null;
        quote_footer: string | null;
        quote_logo_url: string | null;
        watermark_enabled: boolean;
        watermark_text_enabled: boolean;
        watermark_logo_enabled: boolean;
        watermark_text: string;
        watermark_rows: number;
        watermark_columns: number;
        watermark_opacity: number;
        watermark_rotation: number;
        watermark_font_size: number;
        watermark_include_in_editor: boolean;
        watermark_include_in_exports: boolean;
        optional_extras: Record<
            string,
            {
                label: string;
                price: number;
                type: string;
                unit_label: string | null;
                setting_field: string;
            }
        >;
    };
    currentUser: {
        id: number;
        name: string;
        is_super_admin: boolean;
    } | null;
    draftTemplate: {
        name: string;
        description: string;
        category_id: number | null;
        category_slug: string | null;
        category_name: string | null;
        category_data: Record<string, unknown>;
    };
    initialTemplate: {
        id: number;
        name: string;
        description: string | null;
        is_global: boolean;
        updated_at: string | null;
        thumbnail_url: string | null;
        template_payload: string | Record<string, unknown> | null;
        category_id: number | null;
        category_slug: string | null;
        category_name: string | null;
        board_type_key: string | null;
        board_style_key: string | null;
        board_size_key: string | null;
        default_finish_key: string | null;
        category_data: Record<string, unknown> | null;
        pricing_data: Record<string, unknown> | null;
    } | null;
    initialTemplateId: number | null;
    initialSlide: {
        id: number;
        name: string;
        duration: number;
        template_id: number | null;
        template_name: string | null;
        template_category_slug: string | null;
        template: Record<string, unknown> | null;
        preview_image_url: string | null;
        slide_payload: string | Record<string, unknown> | null;
        quote_payload: Record<string, unknown> | null;
    } | null;
};

export const buildEditorMarkup = (editorConfig: EditorConfig) => {
    const isTemplateMode = editorConfig.mode === 'template';
    const isPublicMode = editorConfig.mode === 'public';

    return `
<div class="app">
  <header class="topbar">
    <div class="brand" aria-label="Quote Client Boards">
        <a href="${editorConfig.logoHref}" class="brand-logo"><img src="${editorConfig.logoUrl}" alt="Quote Client Boards" class="brand-logo"></a>
    </div>
    <div class="toolbar">
      <button class="tool" id="btnUndo"><i class="fa-solid fa-rotate-left"></i><span>Undo</span></button>
      <button class="tool" id="btnText"><i class="fa-solid fa-t"></i><span>Text</span></button>
      <button class="tool" id="btnImage"><i class="fa-regular fa-image"></i><span>Image</span></button>
      <button class="tool" id="btnShapes"><i class="fa-regular fa-square"></i><span>Shapes</span></button>
      <div class="divider"></div>
      <button class="tool" id="btnZoomIn"><i class="fa-solid fa-magnifying-glass-plus"></i><span>Zoom In</span></button>
      <button class="tool" id="btnZoomOut"><i class="fa-solid fa-magnifying-glass-minus"></i><span>Zoom Out</span></button>
      <div class="divider"></div>
      <button class="tool" id="btnRedo"><i class="fa-solid fa-rotate-right"></i><span>Redo</span></button>
      ${isPublicMode ? '' : '<button class="tool" id="btnExport"><i class="fa-solid fa-file-export"></i><span>Export</span></button>'}
      <button class="tool" id="btnReset"><i class="fa-solid fa-recycle"></i><span>Reset</span></button>
      ${isPublicMode ? '' : '<button class="tool tool-switch" id="btnOrientation" type="button" title="Switch to portrait mode"><i class="fa-solid fa-tablet-screen-button"></i><span id="orientationLabel">Landscape</span></button>'}
    </div>
    <div class="top-actions">
      ${isPublicMode ? '' : `<a class="panel-back" href="${editorConfig.panelReturnUrl || '#'}"><span>&larr;</span><b>Back</b></a>`}
      ${isPublicMode ? '<button class="publish" id="btnQuotePdf">PDF</button>' : `<button class="publish" id="btnPublish">${editorConfig.publishButtonLabel}</button>`}
      <button class="play-btn" id="btnPreview" title="Preview"><i class="fa-solid fa-play"></i></button>
      <button class="play-btn" id="btnThreePreview" title="3D Preview"><i class="fa-solid fa-cube"></i></button>
      <label class="zoom-chip" for="zoomPresetSelect">
        <span id="zoomLabel">100%</span>
        <select id="zoomPresetSelect" aria-label="Zoom level">
          <option value="50">50%</option>
          <option value="70">70%</option>
          <option value="100" selected>100%</option>
          <option value="125">125%</option>
        </select>
      </label>
    </div>
  </header>
  <main class="workspace">
    <aside class="panel left-panel">
      <div class="sidebar-head">
        <h3>${isTemplateMode ? 'Template Settings' : 'Quotation Builder'}</h3>
        <button class="sidebar-toggle" id="toggleLeftSidebar" type="button" title="Collapse left sidebar" aria-label="Collapse left sidebar"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i><span class="sr-only">Collapse left sidebar</span></button>
      </div>
      <div class="pricing-panel" id="pricingPanel">
        <div class="pricing-panel-head"><h4 id="pricingPanelTitle">Template preset</h4></div>
        <p class="muted" id="pricingPanelCopy" style="margin: 0 0 12px; font-size: 12px; line-height: 1.5;">Choose a category, then load a template preset.</p>
        <div class="pricing-section">
          <label class="pricing-label" for="templateCategorySelect">Category</label>
          <select class="select" id="templateCategorySelect"></select>
        </div>
        <div class="pricing-section" id="templateFilterControls"></div>
        <div class="pricing-section">
          <label class="pricing-label" id="boardTypeLabel" for="boardTypeSelect">Type</label>
          <select class="select" id="boardTypeSelect"></select>
        </div>
        ${isTemplateMode ? '' : `<div class="pricing-section">
          <label class="pricing-label" id="boardStyleLabel" for="boardStyleSelect">Style</label>
          <select class="select" id="boardStyleSelect"></select>
        </div>`}
        <div class="pricing-section hidden" id="boardFinishSection">
          <label class="pricing-label" id="boardFinishLabel" for="boardFinishSelect">Finish</label>
          <select class="select" id="boardFinishSelect"></select>
        </div>
        <div class="pricing-section" id="boardSizeSection">
          <label class="pricing-label" id="boardSizeLabel" for="boardSizeSelect">Size</label>
          <select class="select" id="boardSizeSelect"></select>
        </div>
        ${isTemplateMode ? '' : `<div class="pricing-section">
          <label class="pricing-label" for="deliveryOptionSelect">Delivery option</label>
          <select class="select" id="deliveryOptionSelect"></select>
        </div>
        <div class="pricing-section hidden" id="deliveryAddressSection">
          <label class="pricing-label" for="deliveryAddressInput">Delivery address</label>
          <textarea class="field pricing-textarea" id="deliveryAddressInput" rows="3" placeholder="Delivery address"></textarea>
        </div>`}
      </div>
      <button class="template-btn" id="addTemplate">${isTemplateMode ? 'Load selected template' : 'Load selected category template'}</button>
      <div class="templates" id="templateGrid"></div>
      ${isTemplateMode ? '' : `<div class="pricing-panel" id="pricingSummaryPanel">
        <div class="pricing-summary-card">
          <div class="pricing-row"><span>Base price</span><strong id="basePriceValue">-</strong></div>
          <div class="pricing-row"><span>Extras total</span><strong id="extrasPriceValue">£0.00</strong></div>
          <div class="pricing-row"><span>Delivery</span><strong id="deliveryPriceValue">£0.00</strong></div>
          <div class="pricing-row total"><span>Total</span><strong id="totalPriceValue">-</strong></div>
          <p class="pricing-poa-note hidden" id="poaNote">Selected size is POA. Numeric total is not calculated for this size.</p>
        </div>
        <div class="pricing-section">
          <div class="pricing-subtitle">Optional extras</div>
          <div id="extrasList" class="extras-list"></div>
        </div>
        <div class="pricing-section">
          <div class="pricing-subtitle">Included in standard price</div>
          <ul id="includedList" class="included-list"></ul>
        </div>
      </div>`}
    </aside>
      <section class="panel center-panel">
      <div class="stage-shell">
        <div class="editor-rulers" id="editorRulers">
          <div class="ruler-corner"></div>
          <canvas id="topRuler" class="ruler ruler-horizontal" height="24"></canvas>
          <canvas id="leftRuler" class="ruler ruler-vertical" width="24"></canvas>
        </div>

        <div class="guide-overlay" id="guideOverlay"></div>
        <div class="snap-overlay" id="snapOverlay"></div>
        <div id="editorWatermarkOverlay" style="position:absolute;inset:0;pointer-events:none;z-index:4;"></div>

        <div class="stage-area" id="stageArea">
          <div class="stage-frame" id="stageFrame">
            <div class="canvas-holder" id="canvasHolder">
              <canvas id="canvas" width="1920" height="1080"></canvas>
            </div>
          </div>
        </div>
      </div>
      <div class="floating-object-toolbar" id="floatingObjectToolbar" hidden>
        <span class="floating-object-toolbar-label" id="floatingObjectToolbarLabel">Canvas</span>
        <div class="floating-object-toolbar-actions" id="floatingObjectToolbarActions"></div>
      </div>
      <div class="floating-object-toolbar-menu" id="floatingObjectToolbarMenu" hidden></div>
    </section>
    <aside class="panel right-panel">
      <div class="sidebar-head">
        <h3>Advanced Controls</h3>
        <button class="sidebar-toggle" id="toggleRightSidebar" type="button" title="Collapse right sidebar" aria-label="Collapse right sidebar"><i class="fa-solid fa-chevron-right" aria-hidden="true"></i><span class="sr-only">Collapse right sidebar</span></button>
      </div>
      <section class="editing-assistant-card" id="editingAssistantCard" aria-label="Editing Assistant">
        <div class="editing-assistant-head">
          <div>
            <span class="editing-assistant-kicker">Editing Assistant</span>
            <div class="editing-assistant-mode" id="editingAssistantMode">Canvas</div>
          </div>
        </div>
        <p class="editing-assistant-copy" id="editingAssistantCopy">
          Select a canvas object, then jump straight to the right controls for text, images, shapes, or guides.
        </p>
        <div class="editing-assistant-actions" id="editingAssistantActions"></div>
      </section>

      <section class="product-details-panel" id="productDetailsPanel" aria-labelledby="productDetailsTitle" hidden>
        <div class="product-details-head">
          <div>
            <span class="editing-assistant-kicker">Product details</span>
            <h4 id="productDetailsTitle">Award details</h4>
          </div>
        </div>
        <p class="product-details-copy" id="productDetailsCopy"></p>
        <div class="product-details-fields" id="productDetailsFields"></div>
      </section>

      <section class="selection-empty-state" id="selectionEmptyState" hidden>
        <div class="selection-empty-state-head">
          <div class="selection-empty-state-title">Nothing selected</div>
          <div class="selection-empty-state-subtitle">
            Pick an object on the canvas to unlock the matching controls, or start from one of these common actions.
          </div>
        </div>
        <div class="selection-empty-state-actions">
          <button type="button" id="selectionQuickAddText">Add text</button>
          <button type="button" id="selectionQuickUploadImage">Add image</button>
          <button type="button" id="selectionQuickAddShape">Add shape</button>
          <button type="button" id="selectionQuickOpenGuides">Open guides</button>
        </div>
      </section>
      <div class="tabs">
        <button class="tab active" data-tab="design">Design</button>
        <button class="tab" data-tab="text">Text</button>
        <button class="tab" data-tab="image">Image</button>
        <button class="tab" data-tab="shape">Shape</button>
        <button class="tab" data-tab="guides">Guides</button>
      </div>
      <div class="icon-strip">
        <button class="icon-btn" id="alignLeft" title="Align left"><i class="fa-solid fa-align-left"></i></button>
        <button class="icon-btn" id="alignCenter" title="Align center"><i class="fa-solid fa-align-center"></i></button>
        <button class="icon-btn" id="alignRight" title="Align right"><i class="fa-solid fa-align-right"></i></button>
        <button class="icon-btn" id="alignTop" title="Align top"><i class="fa-solid fa-grip-lines"></i></button>
        <button class="icon-btn" id="centerVertical" title="Center vertically"><i class="fa-solid fa-arrows-up-down"></i></button>
        <button class="icon-btn" id="alignBottom" title="Align bottom"><i class="fa-solid fa-down-long"></i></button>
        <button class="icon-btn" id="centerHorizontal" title="Center horizontally"><i class="fa-solid fa-arrows-left-right"></i></button>
        <button class="icon-btn" id="bringFront" title="Bring front"><i class="fa-solid fa-layer-group"></i></button>
        <button class="icon-btn" id="sendBack" title="Send back"><i class="fa-solid fa-clone"></i></button>
      </div>
      <div class="divider-line"></div>
      <div class="panel-body active" id="panel-design">
        <p class="panel-context-hint" id="panelDesignHint" hidden></p>
        <div class="block">
          <div class="form-row">
            <label>Frame Ratio</label>
            <select class="select" id="frameRatio">
              <option value="custom">Custom</option>
              <option value="16:9">16:9</option>
              <option value="4:3">4:3</option>
              <option value="1:1">1:1</option>
              <option value="9:16">9:16</option>
            </select>
          </div>
          <div class="form-row">
            <label>Position</label>
            <div class="split-2">
              <input class="field" id="posX" type="number" placeholder="X">
              <input class="field" id="posY" type="number" placeholder="Y">
            </div>
          </div>
          <div class="form-row">
            <label>Size</label>
            <div class="split-2">
              <input class="field" id="objW" type="number" placeholder="W">
              <input class="field" id="objH" type="number" placeholder="H">
            </div>
          </div>
          <div class="form-row">
            <label>Rotation</label>
            <div class="split-2">
              <input class="field" id="rotation" type="number" placeholder="0">
              <input class="field" id="radius" type="number" placeholder="Radius">
            </div>
          </div>
          <div class="check-row">
            <div class="check-left"><input type="checkbox" class="checkbox" id="overflow" checked><span>Overflow</span></div>
            <button class="ghost-btn" id="contentFit" style="width: 152px;">Content fit</button>
          </div>
        </div>

        <div class="block">
          <div class="block-head"><span>Frame</span><span class="muted"><i class="fa-solid fa-chevron-down"></i></span></div>
          <div class="split-2" style="margin-bottom: 8px;">
            <input class="field" id="frameX" type="number" value="72" placeholder="X">
            <input class="field" id="frameY" type="number" value="72" placeholder="Y">
          </div>
          <div class="split-2" style="margin-bottom: 8px;">
            <input class="field" id="frameW" type="number" value="1920" placeholder="W">
            <input class="field" id="frameH" type="number" value="1080" placeholder="H">
          </div>
          <div class="split-2">
            <input class="field" id="frameAngle" type="number" value="0" placeholder="0°">
            <input class="field" id="frameRadius" type="number" value="8" placeholder="8">
          </div>
        </div>

        <div class="block">
          <div class="block-head"><span>Positions</span><span class="muted"><i class="fa-solid fa-ellipsis"></i></span></div>
          <div class="align-controls">
            <div class="mini-grid"></div>
            <div class="stack">
              <div class="quick-actions">
                <button type="button" id="moveDown"><i class="fa-solid fa-arrow-down"></i></button>
                <button type="button" id="moveRight"><i class="fa-solid fa-arrow-right"></i></button>
                <button type="button" id="moveReset"><i class="fa-solid fa-rotate-left"></i></button>
              </div>
              <div class="split-3">
                <input class="field" id="gapX" type="number" value="16">
                <input class="field" id="gapY" type="number" value="8">
                <input class="field" id="gapZ" type="number" value="8">
              </div>
            </div>
          </div>
        </div>

        <div class="block">
          <div class="block-head"><span>Dimensions</span><span class="muted"><i class="fa-solid fa-ellipsis"></i></span></div>
          <div class="split-2">
            <select class="select"><option>Left</option><option>Center</option><option>Right</option></select>
            <select class="select"><option>Top</option><option>Middle</option><option>Bottom</option></select>
          </div>
          <div class="check-left" style="margin-top: 14px;"><input type="checkbox" class="checkbox"><span>Fix position when scrolling</span></div>
        </div>

        <div class="block">
          <div class="block-head"><span>Canvas Fill</span><span class="muted"><i class="fa-solid fa-ellipsis"></i></span></div>
          <div class="color-control">
            <button class="swatch-btn js-color-trigger" data-target="canvasBg"><span id="swatch-canvasBg" style="background:#ffffff"></span></button>
            <input class="color-text js-color-hex" id="canvasBg" value="#FFFFFF" />
            <input class="field" id="canvasBgOpacity" type="number" min="0" max="100" value="100">
            <button class="icon-btn" data-clear="canvasBg"><i class="fa-solid fa-minus"></i></button>
          </div>
        </div>

        <div class="block selection-controls-block">
          <div class="block-head"><span>Selection Controls</span><span class="muted"><i class="fa-solid fa-crosshairs"></i></span></div>
          <div class="form-row">
            <label>Handle color</label>
            <div class="color-control control-color-row compact-color-control">
              <button class="swatch-btn js-color-trigger" data-target="controlColor"><span id="swatch-controlColor" style="background:#FFFFFF"></span></button>
              <input class="color-text js-color-hex" id="controlColor" value="#FFFFFF" />
              <button class="ghost-btn control-preset-btn" id="applyLightControls" type="button">Light</button>
            </div>
          </div>
          <div class="form-row" style="margin-bottom:0;">
            <label>Outline color</label>
            <div class="color-control control-color-row compact-color-control">
              <button class="swatch-btn js-color-trigger" data-target="controlBorderColor"><span id="swatch-controlBorderColor" style="background:#111111"></span></button>
              <input class="color-text js-color-hex" id="controlBorderColor" value="#111111" />
              <button class="ghost-btn control-preset-btn" id="applyDarkControls" type="button">Dark</button>
            </div>
          </div>
          <p class="selection-controls-note">Change Fabric.js object handles and selection outlines so they stay visible on dark or light artwork backgrounds.</p>
        </div>

        <div class="block animation-block">
          <div class="block-head"><span>Animation</span><span class="muted"><i class="fa-solid fa-wand-magic-sparkles"></i></span></div>
          <div class="form-row">
            <label>Preset</label>
            <select class="select" id="animPreset">
              <option value="fade-in">Fade in</option>
              <option value="slide-up">Slide up</option>
              <option value="slide-down">Slide down</option>
              <option value="slide-left">Slide left</option>
              <option value="slide-right">Slide right</option>
              <option value="zoom-in">Zoom in</option>
              <option value="pop-in">Pop in</option>
              <option value="rotate-in">Rotate in</option>
              <option value="bounce">Bounce</option>
              <option value="pulse">Pulse</option>
              <option value="wiggle">Wiggle</option>
              <option value="float">Float</option>
              <option value="flip-in">Flip in</option>
            </select>
          </div>
          <div class="form-row">
            <label>Easing</label>
            <select class="select" id="animEasing">
              <option value="easeOutCubic">Smooth out</option>
              <option value="easeInOutCubic">Smooth in-out</option>
              <option value="easeOutBack">Back</option>
              <option value="easeOutElastic">Elastic</option>
              <option value="easeOutBounce">Bounce</option>
              <option value="linear">Linear</option>
            </select>
          </div>
          <div class="form-row">
            <label>Timing</label>
            <div class="split-3 animation-timing">
              <input class="field" id="animDuration" type="number" min="100" step="50" value="900" placeholder="Duration">
              <input class="field" id="animDelay" type="number" min="0" step="50" value="0" placeholder="Delay">
              <input class="field" id="animStagger" type="number" min="0" step="25" value="120" placeholder="Stagger">
            </div>
          </div>
          <div class="quick-actions animation-actions">
            <button type="button" id="btnApplyAnim">Assign</button>
            <button type="button" id="btnPreviewSelectedAnim">Preview</button>
            <button type="button" id="btnPreviewSceneAnim">Scene</button>
            <button type="button" id="btnClearAnim">Clear</button>
            <button type="button" id="btnStopAnim">Stop</button>
          </div>
          <p class="animation-note" id="animAssignmentNote">Select an object to assign an animation preset. Scene preview staggers all visible layers without changing the saved layout.</p>
        </div>
      </div>

      <div class="panel-body" id="panel-text">
        <p class="panel-context-hint" id="panelTextHint" hidden></p>
        <div class="block">
          <div class="block-head"><span>Text</span><span class="muted"><i class="fa-solid fa-ellipsis"></i></span></div>
          <div class="form-row">
            <label>Font</label>
            <div class="split-2">
              <select class="select" id="fontFamily">
                <option value="Inter">Inter</option>
                <option value="Arial">Arial</option>
                <option value="Helvetica">Helvetica</option>
                <option value="Georgia">Georgia</option>
                <option value="Verdana">Verdana</option>
                <option value="Times New Roman">Times New Roman</option>
              </select>
              <select class="select" id="fontWeight">
                <option value="400">Regular</option>
                <option value="500">Medium</option>
                <option value="600">SemiBold</option>
                <option value="700">Bold</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <label>Spacing</label>
            <div class="split-2">
              <input class="field" id="fontSize" type="number" value="48">
              <input class="field" id="charSpacing" type="number" value="0">
            </div>
          </div>
          <div class="form-row">
            <label>Align</label>
            <div class="quick-actions">
              <button type="button" id="txtAlignLeft"><i class="fa-solid fa-align-left"></i></button>
              <button type="button" id="txtAlignCenter"><i class="fa-solid fa-align-center"></i></button>
              <button type="button" id="txtAlignRight"><i class="fa-solid fa-align-right"></i></button>
              <button type="button" id="toggleBold"><b>B</b></button>
              <button type="button" id="toggleItalic"><i>I</i></button>
              <button type="button" id="toggleUnderline"><u>U</u></button>
            </div>
          </div>
        </div>

        <div class="block">
          <div class="block-head"><span>Font color</span><span class="muted"><i class="fa-solid fa-ellipsis"></i></span></div>
          <div class="color-control">
            <button class="swatch-btn js-color-trigger" data-target="textColor"><span id="swatch-textColor" style="background:#000000"></span></button>
            <input class="color-text js-color-hex" id="textColor" value="#000000" />
            <input class="field" id="textOpacity" type="number" min="0" max="100" value="100">
            <button class="icon-btn" data-clear="textColor"><i class="fa-solid fa-minus"></i></button>
          </div>
        </div>

        <div class="block">
          <button class="solid-btn" id="addTextBtn" style="width:100%;">Add text</button>
        </div>
      </div>

      <div class="panel-body" id="panel-image">
        <p class="panel-context-hint" id="panelImageHint" hidden></p>
        <div class="block">
          <div class="block-head"><span>Image</span><span class="muted"><i class="fa-solid fa-xmark" id="deleteImage"></i></span></div>
          <div class="quick-actions">
            <button type="button" id="resetImage">Reset</button>
            <button type="button" id="duplicateImage">Duplicate</button>
            <button type="button" id="uploadImageBtn">Upload</button>
            <button type="button" id="toggleStockBtn">Stock</button>
          </div>
          <div style="height:150px;border-radius:12px;overflow:hidden;background:#f1f2f4;margin-bottom:14px;">
            <img id="previewImg" src="https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&w=900&q=80" alt="Preview" style="width:100%;height:100%;object-fit:cover;display:block;">
          </div>
          <input id="imageUpload" class="hidden" type="file" accept="image/*">
          <div class="stock-library hidden" id="stockLibrary">
            <div class="stock-library-head">
              <span>Stock Images</span>
              <span class="muted" id="stockLibraryHint">Choose from your bundled images</span>
            </div>
            <div class="stock-grid" id="stockGrid"></div>
          </div>
        </div>

        <div class="block">
          <div class="range-row">
            <div class="range-head"><span>Exposure</span><span id="brightnessVal">0</span></div><input id="brightness" type="range" min="-100" max="100" value="0"></div>
          <div class="range-row">
            <div class="range-head"><span>Contrast</span><span id="contrastVal">0</span></div><input id="contrast" type="range" min="-100" max="100" value="0"></div>
          <div class="range-row">
            <div class="range-head"><span>Saturation</span><span id="saturationVal">0</span></div><input id="saturation" type="range" min="-100" max="100" value="0"></div>
          <div class="range-row">
            <div class="range-head"><span>Blur</span><span id="blurVal">0</span></div><input id="blur" type="range" min="0" max="10" step="0.1" value="0"></div>
        </div>
      </div>

      <div class="panel-body" id="panel-shape">
        <p class="panel-context-hint" id="panelShapeHint" hidden></p>
        <div class="block">
          <div class="block-head"><span>Add shapes</span><span class="muted"><i class="fa-solid fa-ellipsis"></i></span></div>
          <div class="shape-tools">
            <button class="shape-add" id="addRect">Rectangle</button>
            <button class="shape-add" id="addCircle">Circle</button>
            <button class="shape-add" id="addTriangle">Triangle</button>
            <button class="shape-add" id="addTrapezoid">Trapezoid</button>
            <button class="shape-add" id="addGablePanel">Gable panel</button>
            <button class="shape-add" id="addHillPanel">Hill panel</button>
            <button class="shape-add" id="addLine">Line</button>
          </div>
        </div>

        <div class="block">
          <div class="block-head"><span>Fill</span><span class="muted"><i class="fa-solid fa-ellipsis"></i></span></div>
          <div class="color-control">
            <button class="swatch-btn js-color-trigger" data-target="fillColor"><span id="swatch-fillColor" style="background:#A80000"></span></button>
            <input class="color-text js-color-hex" id="fillColor" value="#A80000" />
            <input class="field" id="fillOpacity" type="number" min="0" max="100" value="100">
            <button class="icon-btn" data-clear="fillColor"><i class="fa-solid fa-minus"></i></button>
          </div>
        </div>

        <div class="block">
          <div class="block-head"><span>Stroke</span><span class="muted"><i class="fa-solid fa-ellipsis"></i></span></div>
          <div class="color-control">
            <button class="swatch-btn js-color-trigger" data-target="strokeColor"><span id="swatch-strokeColor" style="background:#FFFFFF"></span></button>
            <input class="color-text js-color-hex" id="strokeColor" value="#FFFFFF" />
            <input class="field" id="strokeOpacity" type="number" min="0" max="100" value="100">
            <button class="icon-btn" data-clear="strokeColor"><i class="fa-solid fa-minus"></i></button>
          </div>
          <div class="form-row">
            <label>Width</label>
            <div class="split-2">
              <input class="field" id="strokeWidth" type="number" value="2">
              <select class="select" id="strokeDash">
                <option value="solid">Outside</option>
                <option value="dash">Dashed</option>
              </select>
            </div>
          </div>
        </div>

        <div class="block">
          <div class="block-head"><span>Radius</span><span class="muted"><i class="fa-solid fa-ellipsis"></i></span></div>
          <input class="field" id="shapeRadius" type="number" value="0">
        </div>
      </div>

      <div class="panel-body" id="panel-guides">
        <p class="panel-context-hint" id="panelGuidesHint" hidden></p>
        <div class="block guide-controls-block">
          <div class="block-head">
            <span>Guidelines</span>
            <span class="muted"><i class="fa-solid fa-ruler-combined"></i> <span id="guideCountChip">0</span></span>
          </div>

          <div class="guide-toolbar">
            <button class="ghost-btn guide-toolbar-btn" id="toggleGuidesVisibility" type="button">Hide guides</button>
            <button class="ghost-btn guide-toolbar-btn" id="toggleGuideSnap" type="button">Snap on</button>
            <button class="ghost-btn guide-toolbar-btn" id="clearAllGuides" type="button">Clear all</button>
          </div>

          <div class="guide-defaults">
            <div class="form-row">
              <label>New horizontal</label>
              <div class="color-control control-color-row compact-color-control">
                <button class="swatch-btn js-color-trigger" data-target="horizontalGuideColor">
                  <span id="swatch-horizontalGuideColor" style="background:#2F86FF"></span>
                </button>
                <input class="color-text js-color-hex" id="horizontalGuideColor" value="#2F86FF" />
                <span class="muted guide-default-hint">Used for new guides from the top ruler</span>
              </div>
            </div>

            <div class="form-row" style="margin-bottom:0;">
              <label>New vertical</label>
              <div class="color-control control-color-row compact-color-control">
                <button class="swatch-btn js-color-trigger" data-target="verticalGuideColor">
                  <span id="swatch-verticalGuideColor" style="background:#2F86FF"></span>
                </button>
                <input class="color-text js-color-hex" id="verticalGuideColor" value="#2F86FF" />
                <span class="muted guide-default-hint">Used for new guides from the left ruler</span>
              </div>
            </div>
          </div>

          <div class="guide-list" id="guideList"></div>
          <p class="selection-controls-note">Drag from the top ruler to create a horizontal guide or from the left ruler to create a vertical guide. Select a guide on the canvas or here to edit it.</p>
        </div>
      </div>
    </aside>
    <button class="sidebar-restore sidebar-restore-left" id="restoreLeftSidebar" type="button" title="Restore left sidebar" aria-label="Restore left sidebar" hidden><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>
    <button class="sidebar-restore sidebar-restore-right" id="restoreRightSidebar" type="button" title="Restore right sidebar" aria-label="Restore right sidebar" hidden><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
  </main>
  <footer class="footerbar">
    ${isPublicMode ? '<div></div>' : '<button class="logout" id="editorLogout" type="button"><span>&rarr;</span><b>log out</b></button>'}
    ${isTemplateMode ? '' : `<div class="footer-pricing" aria-label="Pricing summary">
      <div class="footer-pricing-item"><span>Base</span><strong id="footerBasePriceValue">-</strong></div>
      <div class="footer-pricing-item"><span>Extras</span><strong id="footerExtrasPriceValue">£0.00</strong></div>
      <div class="footer-pricing-item"><span>Delivery</span><strong id="footerDeliveryPriceValue">£0.00</strong></div>
      <div class="footer-pricing-item footer-pricing-total"><span>Total</span><strong id="footerTotalPriceValue">-</strong></div>
    </div>`}
    <div class="copyright">&copy; 2026, All Rights Reserved</div>
  </footer>
</div>
<div class="floating-picker" id="floatingPicker">
  <div class="picker-head">
    <select id="pickerMode"><option>Solid</option></select>
    <div style="display:flex;gap:10px;color:#474a52;">
      <button class="icon-btn" id="pickerPin"><i class="fa-regular fa-circle"></i></button>
      <button class="icon-btn" id="pickerClose"><i class="fa-solid fa-xmark"></i></button>
    </div>
  </div>
  <div class="picker-gradient" id="pickerGradient">
    <div class="picker-target" id="pickerTarget"></div>
  </div>
  <div class="picker-controls">
    <div class="picker-row">
      <i class="fa-solid fa-eye-dropper"></i>
      <input type="range" class="picker-slider" id="pickerHue" min="0" max="360" value="0">
      <div></div>
    </div>
    <div class="picker-row" style="margin-top:-4px;">
      <div></div>
      <input type="range" class="opacity-slider" id="pickerOpacity" min="0" max="100" value="100">
      <i class="fa-solid fa-circle-half-stroke"></i>
    </div>
    <div class="picker-fields">
      <select class="select" id="pickerFormat"><option>Hex</option></select>
      <input class="color-text" id="pickerHex" value="#A80000">
      <input class="field" id="pickerOpacityText" type="number" min="0" max="100" value="100">
    </div>
    <div class="picker-palette-title">Documents Colors</div>
    <div class="picker-swatches" id="pickerSwatches"></div>
    <input type="color" id="nativeColorInput" style="position:absolute;left:-9999px;opacity:0;pointer-events:none;">
  </div>
</div>
<div class="export-email-modal" id="exportEmailModal" hidden>
  <div class="export-email-dialog" role="dialog" aria-modal="true" aria-labelledby="exportEmailTitle">
    <button type="button" class="export-email-close" id="exportEmailClose" aria-label="Close export popup">
      <i class="fa-solid fa-xmark"></i>
    </button>
    <div class="export-email-badge" style="display:flex;justify-content:center;">
      <img src="${editorConfig.exportSettings.quote_logo_url || editorConfig.logoUrl}" alt="Quote logo" class="brand-logo" style="margin:0 auto;max-width:180px;object-fit:contain;">
    </div>
    <h3 id="exportEmailTitle">${editorConfig.exportSettings.quote_title || 'Download Quote PDF'}</h3>
    <p class="export-email-copy">${editorConfig.exportSettings.quote_subtitle || 'Add contact details for the exported quote output.'}</p>
    <form id="exportEmailForm" novalidate>
      <label class="export-email-label" for="exportCustomerInput">Customer name</label>
      <input type="text" id="exportCustomerInput" class="export-email-input" placeholder="Customer name">
      <label class="export-email-label" for="exportOrgInput">Organization name</label>
      <input type="text" id="exportOrgInput" class="export-email-input" placeholder="Organization name">
      <label class="export-email-label" for="exportEmailInput">Email address</label>
      <input type="email" id="exportEmailInput" class="export-email-input" placeholder="name@example.com" autocomplete="email" required>
      <p class="export-email-error" id="exportEmailError" hidden></p>
      <div class="export-email-actions">
        <button type="button" class="export-email-secondary" id="exportEmailCancel">Cancel</button>
        <button type="submit" class="export-email-primary" id="exportEmailSubmit">Download quote PDF</button>
      </div>
    </form>
  </div>
</div>
${isPublicMode ? '' : `<form id="editorLogoutForm" method="POST" action="${editorConfig.logoutUrl || ''}" class="hidden">
  <input type="hidden" name="_token" value="${editorConfig.csrfToken}">
</form>`}
`;
};
