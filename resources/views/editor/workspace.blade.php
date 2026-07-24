<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="csrf-token" content="{{ csrf_token() }}" />
    <title>Quote Client Boards Editor</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css" />
    <link rel="stylesheet" href="{{ asset('assets/editor/style.css') }}" />
    <script>
        window.EDITOR_APP_CONFIG = @json($editorConfig);
    </script>

</head>

<body>
    <div class="app">
        <header class="topbar">
            <div class="brand" aria-label="Quote Client Boards">
                <img src="{{ asset('assets/editor/logo-transparent.png') }}" alt="Quote Client Boards" class="brand-logo">
            </div>

            <div class="toolbar">
                <button class="tool" id="btnUndo"><i class="fa-solid fa-rotate-left"></i><span>Undo</span></button>
                <button class="tool" id="btnText"><i class="fa-solid fa-t"></i><span>Text</span></button>
                <button class="tool" id="btnImage"><i class="fa-regular fa-image"></i><span>Images</span></button>
                <button class="tool" id="btnShapes"><i class="fa-regular fa-square"></i><span>Shapes</span></button>
                <div class="divider"></div>
                <button class="tool" id="btnZoomIn"><i class="fa-solid fa-magnifying-glass-plus"></i><span>Zoom In</span></button>
                <button class="tool" id="btnZoomOut"><i class="fa-solid fa-magnifying-glass-minus"></i><span>Zoom Out</span></button>
                <div class="divider"></div>
                <button class="tool" id="btnRedo"><i class="fa-solid fa-rotate-right"></i><span>Redo</span></button>
                <button class="tool" id="btnExport"><i class="fa-solid fa-file-export"></i><span>Export</span></button>
                <button class="tool" id="btnReset"><i class="fa-solid fa-recycle"></i><span>Reset</span></button>
                <button class="tool tool-switch" id="btnOrientation" type="button" title="Switch to portrait mode"><i class="fa-solid fa-tablet-screen-button"></i><span id="orientationLabel">Landscape</span></button>
            </div>

            <div class="top-actions">
                <button class="publish" id="btnPublish">Publish</button>
                <button class="play-btn" id="btnPreview" title="Preview"><i class="fa-solid fa-play"></i></button>
                <div class="zoom-chip"><span id="zoomLabel">100%</span> <i class="fa-solid fa-angle-down"></i></div>
            </div>
        </header>

        <main class="workspace">
            <aside class="panel left-panel">
                <h3>Template choice</h3>
                <p class="template-note">Click a template card to load a full editable Fabric.js design into the 1920x1080 canvas.</p>
                <button class="template-btn" id="addTemplate">Load featured template</button>
                <div class="templates" id="templateGrid"></div>
            </aside>

            <section class="panel center-panel">
                <div class="stage-shell">
                    <div class="stage-frame">
                        <div class="canvas-holder" id="canvasHolder">
                            <canvas id="canvas" width="1920" height="1080"></canvas>
                        </div>
                    </div>
                </div>
            </section>

            <aside class="panel right-panel">
                <div class="tabs">
                    <button class="tab active" data-tab="design">Canvas / Background</button>
                    <button class="tab" data-tab="text">Text</button>
                    <button class="tab" data-tab="image">Images</button>
                    <button class="tab" data-tab="shape">Shapes</button>
                    <button class="tab" data-tab="guides">Guides / Alignment</button>
                </div>

                <div class="icon-strip">
                    <button class="icon-btn" id="alignLeft" title="Align left"><i class="fa-solid fa-align-left"></i></button>
                    <button class="icon-btn" id="alignCenter" title="Align center"><i class="fa-solid fa-align-center"></i></button>
                    <button class="icon-btn" id="alignRight" title="Align right"><i class="fa-solid fa-align-right"></i></button>
                    <button class="icon-btn" id="alignTop" title="Align top"><i class="fa-solid fa-grip-lines"></i></button>
                    <button class="icon-btn" id="centerVertical" title="Center vertically"><i class="fa-solid fa-arrows-up-down"></i></button>
                    <button class="icon-btn" id="centerHorizontal" title="Center horizontally"><i class="fa-solid fa-arrows-left-right"></i></button>
                    <button class="icon-btn" id="bringFront" title="Bring front"><i class="fa-solid fa-layer-group"></i></button>
                    <button class="icon-btn" id="sendBack" title="Send back"><i class="fa-solid fa-clone"></i></button>
                </div>

                <div class="editing-assistant-card" id="editingAssistantCard">
                    <div class="editing-assistant-head">
                        <span class="editing-assistant-kicker">Editing Assistant</span>
                        <span class="editing-assistant-mode" id="editingAssistantMode">Start editing</span>
                    </div>
                    <p class="editing-assistant-copy" id="editingAssistantCopy">Select something on the board or choose an action below.</p>
                    <div class="editing-assistant-actions" id="editingAssistantActions">
                        <button type="button" class="editing-assistant-action" data-assistant-action="add-text">Add Text</button>
                        <button type="button" class="editing-assistant-action" data-assistant-action="upload-image">Upload Image</button>
                        <button type="button" class="editing-assistant-action" data-assistant-action="add-shape">Add Shape</button>
                        <button type="button" class="editing-assistant-action" data-assistant-action="background">Change Background</button>
                        <button type="button" class="editing-assistant-action" data-assistant-action="guides">Guides / Alignment</button>
                    </div>
                </div>

                <div class="selection-empty-state" id="selectionEmptyState" hidden>
                    <div class="selection-empty-state-head">
                        <span class="selection-empty-state-title">Start editing</span>
                        <span class="selection-empty-state-subtitle">Pick a starting action, then select something on the canvas.</span>
                    </div>
                    <div class="selection-empty-state-actions">
                        <button type="button" id="emptyAddText">Add Text</button>
                        <button type="button" id="emptyUploadImage">Upload Image</button>
                        <button type="button" id="emptyAddShape">Add Shape</button>
                        <button type="button" id="emptyChangeBackground">Change Background</button>
                        <button type="button" id="emptyOpenGuides">Open Guides</button>
                    </div>
                </div>

                <div class="panel-body active" id="panel-design">
                    <p class="panel-context-hint" id="panelDesignHint">Canvas / Background controls appear here when nothing is selected.</p>
                    <div class="block">
                        <div class="block-head"><span>Canvas / Background</span><span class="muted"><i class="fa-solid fa-palette"></i></span></div>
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
                        <div class="block-head"><span>Size &amp; Position</span><span class="muted"><i class="fa-solid fa-ellipsis"></i></span></div>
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
                    <p class="panel-context-hint" id="panelTextHint">Editing text. Use these controls to change font, size, color, and alignment.</p>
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
                    <p class="panel-context-hint" id="panelImageHint">Editing image. Replace, crop, resize, or adjust image filters here.</p>
                    <div class="block">
                        <div class="block-head"><span>Images</span><span class="muted"><i class="fa-solid fa-xmark" id="deleteImage"></i></span></div>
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
                    <p class="panel-context-hint" id="panelShapeHint">Editing shape. Change fill, border, radius, and position here.</p>
                    <div class="block">
                        <div class="block-head"><span>Shapes</span><span class="muted"><i class="fa-solid fa-ellipsis"></i></span></div>
                        <div class="shape-tools">
                            <button class="shape-add" id="addRect">Rectangle</button>
                            <button class="shape-add" id="addCircle">Circle</button>
                            <button class="shape-add" id="addTriangle">Triangle</button>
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
                    <p class="panel-context-hint" id="panelGuidesHint">Drag from the rulers to create guides. Use guides to align text, images, and shapes.</p>
                    <div class="block">
                        <div class="block-head"><span>Guides / Alignment</span><span class="muted"><span class="guide-count-chip" id="guideCountChip">0</span></span></div>
                        <div class="guide-toolbar">
                            <button class="ghost-btn guide-toolbar-btn" id="toggleGuidesVisibility" type="button">Hide guides</button>
                            <button class="ghost-btn guide-toolbar-btn" id="toggleGuideSnap" type="button">Snap On</button>
                            <button class="ghost-btn guide-toolbar-btn" id="clearAllGuides" type="button">Clear all</button>
                        </div>
                        <div class="guide-defaults">
                            <div class="guide-default-hint">Drag from the rulers to create guides. Use guides to align text, images, and shapes.</div>
                            <div class="guide-color-grid">
                                <div class="color-control guide-color-control">
                                    <button class="swatch-btn js-color-trigger" data-target="horizontalGuideColor"><span id="swatch-horizontalGuideColor" style="background:#2f86ff"></span></button>
                                    <input class="color-text js-color-hex" id="horizontalGuideColor" value="#2F86FF" />
                                    <input class="field" id="horizontalGuideColorOpacity" type="hidden" value="100">
                                    <button class="icon-btn" data-clear="horizontalGuideColor" type="button"><i class="fa-solid fa-minus"></i></button>
                                </div>
                                <div class="color-control guide-color-control">
                                    <button class="swatch-btn js-color-trigger" data-target="verticalGuideColor"><span id="swatch-verticalGuideColor" style="background:#2f86ff"></span></button>
                                    <input class="color-text js-color-hex" id="verticalGuideColor" value="#2F86FF" />
                                    <input class="field" id="verticalGuideColorOpacity" type="hidden" value="100">
                                    <button class="icon-btn" data-clear="verticalGuideColor" type="button"><i class="fa-solid fa-minus"></i></button>
                                </div>
                            </div>
                        </div>
                        <div class="guide-list" id="guideList"></div>
                    </div>
                </div>
            </aside>
        </main>

        <footer class="footerbar">
            <button class="logout" id="editorLogout" type="button"><span>&rarr;</span><b>log out</b></button>
            <div class="copyright">© 2026, All Rights Reserved</div>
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
    <form id="editorLogoutForm" method="POST" action="{{ route('logout') }}" class="hidden">
        @csrf
    </form>
</body>
<script src="{{ asset('assets/editor/runtime.js') }}?v={{ filemtime(public_path('assets/editor/runtime.js')) }}"></script>

</html>
