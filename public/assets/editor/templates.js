(function () {
    const TEMPLATE_SERIALIZE_PROPS = ['name', 'selectable', 'evented', 'editable', 'editorAnimation'];

    function svgToDataUrl(svg) {
        return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg.trim())}`;
    }

    function clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    function escapeXml(value) {
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
    }

    function createLinesSvg(lines, startX, startY, lineHeight, fontSize, color, weight = 400, anchor = 'start', fontFamily = 'Georgia, Times New Roman, serif') {
        return lines
            .map((line, index) => {
                const y = startY + index * lineHeight;
                return `<text x="${startX}" y="${y}" text-anchor="${anchor}" font-family="${fontFamily}" font-size="${fontSize}" font-weight="${weight}" fill="${color}">${escapeXml(line)}</text>`;
            })
            .join('');
    }

    function createPosterThumb(title, accentA, accentB, bg = '#F4F7FE') {
        return svgToDataUrl(`
            <svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">
                <rect width="640" height="400" rx="28" fill="${bg}"/>
                <circle cx="560" cy="54" r="92" fill="${accentA}" opacity="0.12"/>
                <circle cx="80" cy="344" r="74" fill="${accentB}" opacity="0.12"/>
                <rect x="44" y="46" width="236" height="306" rx="28" fill="#ffffff"/>
                <rect x="58" y="62" width="208" height="176" rx="18" fill="#E8EEF9"/>
                <rect x="58" y="254" width="152" height="18" rx="9" fill="${accentA}" opacity="0.92"/>
                <rect x="58" y="284" width="186" height="14" rx="7" fill="#1A1C24" opacity="0.92"/>
                <rect x="58" y="308" width="140" height="14" rx="7" fill="#5B6478" opacity="0.56"/>
                <rect x="332" y="74" width="144" height="28" rx="14" fill="${accentB}" opacity="0.92"/>
                <rect x="332" y="124" width="214" height="24" rx="12" fill="#111827"/>
                <rect x="332" y="162" width="194" height="16" rx="8" fill="#5B6478" opacity="0.68"/>
                <rect x="332" y="190" width="170" height="16" rx="8" fill="#5B6478" opacity="0.42"/>
                <rect x="332" y="238" width="142" height="46" rx="20" fill="#111827"/>
                <rect x="332" y="312" width="224" height="34" rx="16" fill="#ffffff"/>
                <text x="52" y="34" font-family="Inter, Arial" font-size="14" font-weight="700" fill="#111827">${escapeXml(title)}</text>
            </svg>
        `);
    }

    function createHonorBoardThumb(options = {}) {
        const bgA = options.bgA || '#F7E3C1';
        const bgB = options.bgB || '#EFC18C';
        const stroke = options.stroke || '#2B241A';
        const title = options.title || 'Honour Board';
        const badgeFill = options.badgeFill || '#F1D05D';
        const badgeStroke = options.badgeStroke || '#4C3B21';
        const layout = options.layout || 'portrait';
        const columns = clamp(options.columns || 2, 1, 4);
        const boardWidth = layout === 'landscape' ? 470 : 255;
        const boardHeight = layout === 'landscape' ? 270 : 356;
        const x = Math.round((640 - boardWidth) / 2);
        const y = Math.round((400 - boardHeight) / 2);
        const innerX = x + 14;
        const innerY = y + 14;
        const innerW = boardWidth - 28;
        const innerH = boardHeight - 28;
        const headerY = innerY + 56;
        const gridTop = headerY + 48;
        const dividerMarkup = Array.from({ length: columns - 1 }, (_, index) => {
            const pos = innerX + (innerW / columns) * (index + 1);
            return `<line x1="${pos}" y1="${gridTop}" x2="${pos}" y2="${innerY + innerH - 24}" stroke="${stroke}" stroke-width="2" opacity="0.92"/>`;
        }).join('');

        return svgToDataUrl(`
            <svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">
                <defs>
                    <linearGradient id="honourWood" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stop-color="${bgA}"/>
                        <stop offset="100%" stop-color="${bgB}"/>
                    </linearGradient>
                    <linearGradient id="honourBadge" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="${badgeFill}"/>
                        <stop offset="100%" stop-color="${badgeStroke}"/>
                    </linearGradient>
                </defs>
                <rect width="640" height="400" fill="#F5F1EB"/>
                <rect x="${x}" y="${y}" width="${boardWidth}" height="${boardHeight}" fill="url(#honourWood)" stroke="${stroke}" stroke-width="6" rx="${layout === 'landscape' ? 16 : 10}"/>
                <rect x="${innerX}" y="${innerY}" width="${innerW}" height="${innerH}" fill="none" stroke="${stroke}" stroke-width="3" rx="${layout === 'landscape' ? 12 : 8}"/>
                <path d="M ${x + 26} ${y + 18} H ${x + 58} V ${y + 44} C ${x + 58} ${y + 60} ${x + 47} ${y + 72} ${x + 42} ${y + 78} C ${x + 37} ${y + 72} ${x + 26} ${y + 60} ${x + 26} ${y + 44} Z" fill="url(#honourBadge)" stroke="${badgeStroke}" stroke-width="3"/>
                <path d="M ${x + boardWidth - 58} ${y + 18} H ${x + boardWidth - 26} V ${y + 44} C ${x + boardWidth - 26} ${y + 60} ${x + boardWidth - 37} ${y + 72} ${x + boardWidth - 42} ${y + 78} C ${x + boardWidth - 47} ${y + 72} ${x + boardWidth - 58} ${y + 60} ${x + boardWidth - 58} ${y + 44} Z" fill="url(#honourBadge)" stroke="${badgeStroke}" stroke-width="3"/>
                <text x="320" y="${headerY}" text-anchor="middle" font-family="Georgia, Times New Roman, serif" font-size="18" font-weight="700" fill="#3B2B1E">${escapeXml(title)}</text>
                <line x1="${320 - Math.min(120, innerW * 0.22)}" y1="${headerY + 14}" x2="${320 + Math.min(120, innerW * 0.22)}" y2="${headerY + 14}" stroke="#3B2B1E" stroke-width="2"/>
                ${dividerMarkup}
                ${Array.from({ length: columns }, (_, columnIndex) => {
                    const colX = innerX + (innerW / columns) * columnIndex + 12;
                    return Array.from({ length: 5 }, (_, rowIndex) => {
                        const rowY = gridTop + rowIndex * 24;
                        return `
                            <text x="${colX}" y="${rowY}" font-family="Georgia, Times New Roman, serif" font-size="8.5" fill="#3B2B1E">20${18 + rowIndex}</text>
                            <text x="${colX + 48}" y="${rowY}" font-family="Georgia, Times New Roman, serif" font-size="8.5" fill="#3B2B1E">Winner Name</text>
                        `;
                    }).join('');
                }).join('')}
            </svg>
        `);
    }

    function createPhotoPlaceholder(title, accent = '#5977FF', bg = '#EEF3FF') {
        return svgToDataUrl(`
            <svg xmlns="http://www.w3.org/2000/svg" width="800" height="640" viewBox="0 0 800 640">
                <defs>
                    <linearGradient id="phBg" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stop-color="${bg}"/>
                        <stop offset="100%" stop-color="#ffffff"/>
                    </linearGradient>
                </defs>
                <rect width="800" height="640" rx="36" fill="url(#phBg)"/>
                <rect x="34" y="34" width="732" height="572" rx="28" fill="none" stroke="${accent}" stroke-width="8" stroke-dasharray="18 16" opacity="0.35"/>
                <circle cx="566" cy="182" r="46" fill="${accent}" opacity="0.18"/>
                <path d="M218 400l130-126 92 90 78-106 128 164H218Z" fill="${accent}" opacity="0.38"/>
                <circle cx="528" cy="196" r="18" fill="${accent}" opacity="0.48"/>
                <text x="400" y="490" text-anchor="middle" font-family="Inter, Arial" font-size="34" font-weight="700" fill="#1C2434">${escapeXml(title)}</text>
                <text x="400" y="530" text-anchor="middle" font-family="Inter, Arial" font-size="22" fill="#61708B">Replace this placeholder with your own image</text>
            </svg>
        `);
    }

    function createLogoBadge(monogram = 'CB', title = 'Creative Boards', subtitle = 'editable template') {
        return svgToDataUrl(`
            <svg xmlns="http://www.w3.org/2000/svg" width="260" height="90" viewBox="0 0 260 90">
                <rect width="260" height="90" rx="24" fill="#ffffff"/>
                <circle cx="46" cy="45" r="28" fill="#171A21"/>
                <text x="46" y="52" text-anchor="middle" font-family="Inter, Arial" font-size="24" font-weight="800" fill="#ffffff">${escapeXml(monogram)}</text>
                <text x="86" y="38" font-family="Inter, Arial" font-size="18" font-weight="700" fill="#171A21">${escapeXml(title)}</text>
                <text x="86" y="59" font-family="Inter, Arial" font-size="12" fill="#667085">${escapeXml(subtitle)}</text>
            </svg>
        `);
    }

    function createSticker(textTop, textBottom, bg, color) {
        return svgToDataUrl(`
            <svg xmlns="http://www.w3.org/2000/svg" width="220" height="220" viewBox="0 0 220 220">
                <circle cx="110" cy="110" r="104" fill="${bg}"/>
                <circle cx="110" cy="110" r="88" fill="none" stroke="${color}" stroke-width="4" stroke-dasharray="10 10" opacity="0.65"/>
                <text x="110" y="100" text-anchor="middle" font-family="Inter, Arial" font-size="24" font-weight="800" fill="${color}">${escapeXml(textTop)}</text>
                <text x="110" y="128" text-anchor="middle" font-family="Inter, Arial" font-size="20" font-weight="600" fill="${color}">${escapeXml(textBottom)}</text>
            </svg>
        `);
    }

    function createShieldBadge(fillA = '#FFE98A', fillB = '#E5B919', stroke = '#4C3B21') {
        return svgToDataUrl(`
            <svg xmlns="http://www.w3.org/2000/svg" width="140" height="150" viewBox="0 0 140 150">
                <defs>
                    <linearGradient id="shieldGold" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="${fillA}"/>
                        <stop offset="100%" stop-color="${fillB}"/>
                    </linearGradient>
                </defs>
                <path d="M20 10 H120 V52 C120 92 91 120 70 136 C49 120 20 92 20 52 Z" fill="url(#shieldGold)" stroke="${stroke}" stroke-width="8"/>
            </svg>
        `);
    }

    function createCupIcon(color = '#5B4431') {
        return svgToDataUrl(`
            <svg xmlns="http://www.w3.org/2000/svg" width="64" height="86" viewBox="0 0 64 86">
                <path d="M18 18h28v6c0 11-5 21-14 28C23 45 18 35 18 24Z" fill="${color}"/>
                <path d="M18 20c-6 0-10 3-10 9 0 7 5 12 12 12" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round"/>
                <path d="M46 20c6 0 10 3 10 9 0 7-5 12-12 12" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round"/>
                <rect x="28" y="48" width="8" height="14" rx="2" fill="${color}"/>
                <rect x="20" y="62" width="24" height="6" rx="2" fill="${color}"/>
                <rect x="16" y="70" width="32" height="8" rx="2" fill="${color}"/>
            </svg>
        `);
    }

    function createLaurelBadge(fill = '#D8B354', stroke = '#5A4126') {
        return svgToDataUrl(`
            <svg xmlns="http://www.w3.org/2000/svg" width="170" height="170" viewBox="0 0 170 170">
                <circle cx="85" cy="85" r="76" fill="none" stroke="${fill}" stroke-width="4" opacity="0.35"/>
                <path d="M58 112c-17-11-28-29-30-51 12 5 22 14 30 26-2 9-2 17 0 25Zm54 0c17-11 28-29 30-51-12 5-22 14-30 26 2 9 2 17 0 25Z" fill="${fill}"/>
                <path d="M64 58c4 4 6 10 5 16-7 1-13-1-18-5 3-5 7-9 13-11Zm42 0c6 2 10 6 13 11-5 4-11 6-18 5-1-6 1-12 5-16Z" fill="${fill}"/>
                <circle cx="85" cy="86" r="30" fill="${fill}" opacity="0.24" stroke="${stroke}" stroke-width="3"/>
                <text x="85" y="95" text-anchor="middle" font-family="Georgia, serif" font-size="26" font-weight="700" fill="${stroke}">HB</text>
            </svg>
        `);
    }

    function createMedallionBadge(fill = '#D9C8A4', stroke = '#4B3828') {
        return svgToDataUrl(`
            <svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180">
                <circle cx="90" cy="90" r="70" fill="${fill}" stroke="${stroke}" stroke-width="8"/>
                <circle cx="90" cy="90" r="52" fill="none" stroke="${stroke}" stroke-width="3" opacity="0.5"/>
                <path d="M90 38l12 24 26 4-19 18 4 26-23-12-23 12 4-26-19-18 26-4Z" fill="${stroke}" opacity="0.85"/>
            </svg>
        `);
    }

    function createRibbonBadge(fill = '#9E2232', stripe = '#F6D07D', stroke = '#4A1E24') {
        return svgToDataUrl(`
            <svg xmlns="http://www.w3.org/2000/svg" width="190" height="150" viewBox="0 0 190 150">
                <path d="M40 10h110l-10 52c-2 10-10 18-20 21l-25 8-25-8c-10-3-18-11-20-21L40 10Z" fill="${fill}" stroke="${stroke}" stroke-width="6"/>
                <path d="M58 28h74" stroke="${stripe}" stroke-width="10" stroke-linecap="round"/>
                <path d="M68 54h54" stroke="${stripe}" stroke-width="8" stroke-linecap="round"/>
                <path d="M76 88l-18 44 32-20 5-28Z" fill="${fill}" stroke="${stroke}" stroke-width="5"/>
                <path d="M114 88l18 44-32-20-5-28Z" fill="${fill}" stroke="${stroke}" stroke-width="5"/>
            </svg>
        `);
    }

    function createPaintBlob(accent = '#FF6A3D', accent2 = '#FFD27A') {
        return svgToDataUrl(`
            <svg xmlns="http://www.w3.org/2000/svg" width="420" height="280" viewBox="0 0 420 280">
                <defs>
                    <linearGradient id="blobGrad" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stop-color="${accent}"/>
                        <stop offset="100%" stop-color="${accent2}"/>
                    </linearGradient>
                </defs>
                <path d="M91 50c41-42 139-55 194-12 61 48 93 145 38 190-53 44-166 46-242 17C15 211 5 130 43 88c12-13 28-20 48-38Z" fill="url(#blobGrad)" opacity="0.92"/>
            </svg>
        `);
    }

    function createGridPattern(accent = '#121826', bg = '#FFFFFF') {
        return svgToDataUrl(`
            <svg xmlns="http://www.w3.org/2000/svg" width="900" height="620" viewBox="0 0 900 620">
                <rect width="900" height="620" fill="${bg}"/>
                <g stroke="${accent}" opacity="0.12">
                    ${Array.from({ length: 14 }, (_, i) => `<line x1="${i * 70}" y1="0" x2="${i * 70}" y2="620"/>`).join('')}
                    ${Array.from({ length: 10 }, (_, i) => `<line x1="0" y1="${i * 70}" x2="900" y2="${i * 70}"/>`).join('')}
                </g>
            </svg>
        `);
    }

    function createWoodTexture(width = 720, height = 1040, palette = {}) {
        const start = palette.start || '#F7E3C1';
        const mid = palette.mid || '#F4D3A7';
        const end = palette.end || '#EEC18D';
        const grainColor = palette.grain || 'rgba(204,136,82,0.18)';
        const highlightColor = palette.highlight || 'rgba(255,244,221,0.12)';
        const overlay = palette.overlay || 'rgba(255,255,255,0.10)';
        const grain = [];
        const highlight = [];

        for (let i = 0; i < 58; i += 1) {
            const x = Math.round((i / 57) * width);
            const swayA = (i % 2 === 0 ? 10 : -12) + (i % 5) * 2;
            const swayB = (i % 3 === 0 ? -16 : 14) - (i % 4);
            const opacity = 0.10 + ((i % 6) * 0.018);
            const strokeWidth = 2 + (i % 3);
            const color = grainColor.replace(/0\.18\)|0\.12\)|0\.15\)/, `${clamp(opacity, 0.08, 0.28).toFixed(3)})`);
            grain.push(`<path d="M ${x} -20 C ${x + swayA} ${Math.round(height * 0.24)} ${x + swayB} ${Math.round(height * 0.58)} ${x + swayA} ${height + 20}" fill="none" stroke="${color}" stroke-width="${strokeWidth}"/>`);
        }

        for (let i = 0; i < 30; i += 1) {
            const x = Math.round((i / 29) * width + (i % 2 ? 8 : -6));
            const opacity = 0.06 + ((i % 4) * 0.012);
            const color = highlightColor.replace(/0\.12\)|0\.10\)|0\.08\)/, `${clamp(opacity, 0.05, 0.18).toFixed(3)})`);
            highlight.push(`<path d="M ${x} -12 C ${x + 4} ${Math.round(height * 0.20)} ${x - 10} ${Math.round(height * 0.64)} ${x + 6} ${height + 18}" fill="none" stroke="${color}" stroke-width="3"/>`);
        }

        return svgToDataUrl(`
            <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
                <defs>
                    <linearGradient id="woodBg" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stop-color="${start}"/>
                        <stop offset="42%" stop-color="${mid}"/>
                        <stop offset="100%" stop-color="${end}"/>
                    </linearGradient>
                </defs>
                <rect width="${width}" height="${height}" fill="url(#woodBg)"/>
                <rect width="${width}" height="${height}" fill="${overlay}"/>
                ${grain.join('')}
                ${highlight.join('')}
            </svg>
        `);
    }

    function loadImage(fabric, src) {
        return new Promise((resolve, reject) => {
            fabric.Image.fromURL(src, img => {
                if (!img) {
                    reject(new Error('Image could not be created.'));
                    return;
                }
                resolve(img);
            }, { crossOrigin: 'anonymous' });
        });
    }

    function setCommonTextOptions(fabricObject, name) {
        if (fabricObject && typeof fabricObject.set === 'function') {
            fabricObject.set({ editable: true, name: name || fabricObject.name || 'text-object' });
        }
        return fabricObject;
    }

    function makePillGroup(fabric, label, options = {}) {
        const width = options.width || 320;
        const height = options.height || 52;
        return new fabric.Group([
            new fabric.Rect({
                left: 0,
                top: 0,
                width,
                height,
                rx: height / 2,
                ry: height / 2,
                fill: options.fill || '#8EF0A7'
            }),
            new fabric.Text(label, {
                left: 22,
                top: 14,
                fontFamily: 'Inter',
                fontSize: options.fontSize || 22,
                fontWeight: 700,
                fill: options.textColor || '#10131A'
            })
        ], {
            left: options.left || 0,
            top: options.top || 0,
            name: options.name || 'pill-group'
        });
    }

    function makeButtonGroup(fabric, label, options = {}) {
        const width = options.width || 260;
        const height = options.height || 70;
        return new fabric.Group([
            new fabric.Rect({
                left: 0,
                top: 0,
                width,
                height,
                rx: 24,
                ry: 24,
                fill: options.fill || '#10131A'
            }),
            new fabric.Text(label, {
                left: 28,
                top: 22,
                fontFamily: 'Inter',
                fontSize: options.fontSize || 26,
                fontWeight: 700,
                fill: options.textColor || '#ffffff'
            })
        ], {
            left: options.left || 0,
            top: options.top || 0,
            name: options.name || 'button-group'
        });
    }

    function makeStatCard(fabric, title, value, options = {}) {
        const width = options.width || 220;
        const height = options.height || 136;
        return new fabric.Group([
            new fabric.Rect({
                left: 0,
                top: 0,
                width,
                height,
                rx: 24,
                ry: 24,
                fill: '#ffffff',
                shadow: '0 10px 24px rgba(14, 22, 38, 0.08)'
            }),
            new fabric.Text(title, {
                left: 22,
                top: 24,
                fontFamily: 'Inter',
                fontSize: 20,
                fontWeight: 600,
                fill: '#697386'
            }),
            new fabric.Text(value, {
                left: 22,
                top: 62,
                fontFamily: 'Inter',
                fontSize: 40,
                fontWeight: 800,
                fill: options.valueColor || '#111827'
            })
        ], {
            left: options.left || 0,
            top: options.top || 0,
            name: options.name || 'stat-card'
        });
    }

    function makeFooterInfo(fabric, title, copy, options = {}) {
        const width = options.width || 370;
        return new fabric.Group([
            new fabric.Rect({
                left: 0,
                top: 0,
                width,
                height: 120,
                rx: 24,
                ry: 24,
                fill: options.fill || '#151A23'
            }),
            new fabric.Text(title, {
                left: 24,
                top: 22,
                fontFamily: 'Inter',
                fontSize: 18,
                fontWeight: 700,
                fill: options.titleColor || '#8EF0A7'
            }),
            new fabric.Textbox(copy, {
                left: 24,
                top: 52,
                width: width - 48,
                fontFamily: 'Inter',
                fontSize: 18,
                lineHeight: 1.35,
                fill: options.copyColor || 'rgba(255,255,255,0.85)',
                editable: true
            })
        ], {
            left: options.left || 0,
            top: options.top || 0,
            name: options.name || 'footer-info'
        });
    }

    function makeInfoChip(fabric, label, value, options = {}) {
        const width = options.width || 250;
        const height = options.height || 78;
        return new fabric.Group([
            new fabric.Rect({
                left: 0,
                top: 0,
                width,
                height,
                rx: 22,
                ry: 22,
                fill: options.fill || '#ffffff',
                stroke: options.stroke || 'rgba(17,24,39,0.08)',
                strokeWidth: 1
            }),
            new fabric.Text(label, {
                left: 20,
                top: 16,
                fontFamily: 'Inter',
                fontSize: 16,
                fontWeight: 700,
                fill: options.labelColor || '#6B7280'
            }),
            new fabric.Text(value, {
                left: 20,
                top: 40,
                fontFamily: 'Inter',
                fontSize: 22,
                fontWeight: 800,
                fill: options.valueColor || '#111827'
            })
        ], {
            left: options.left || 0,
            top: options.top || 0,
            name: options.name || 'info-chip'
        });
    }

    function makeBadgeCard(fabric, label, options = {}) {
        const width = options.width || 200;
        const height = options.height || 60;
        return new fabric.Group([
            new fabric.Rect({ left: 0, top: 0, width, height, rx: 18, ry: 18, fill: options.fill || '#111827' }),
            new fabric.Text(label, {
                left: 18,
                top: 18,
                fontFamily: 'Inter',
                fontSize: options.fontSize || 18,
                fontWeight: 800,
                fill: options.textColor || '#ffffff'
            })
        ], {
            left: options.left || 0,
            top: options.top || 0,
            name: options.name || 'badge-card'
        });
    }

    function createCanvasJSON(canvas) {
        canvas.renderAll();
        return canvas.toJSON(TEMPLATE_SERIALIZE_PROPS);
    }

    async function buildSpotlightTemplate(fabric) {
        const canvas = new fabric.StaticCanvas(null, {
            width: 1920,
            height: 1080,
            backgroundColor: '#F4F7FE'
        });

        const photo = await loadImage(fabric, createPhotoPlaceholder('Hero image placeholder', '#5977FF', '#EEF3FF'));
        photo.set({ left: 146, top: 158, scaleX: 0.95, scaleY: 1.09, name: 'hero-placeholder' });

        const logo = await loadImage(fabric, createLogoBadge());
        logo.set({ left: 110, top: 60, scaleX: 1, scaleY: 1, name: 'logo-badge' });

        const sticker = await loadImage(fabric, createSticker('EDIT', 'ALL LAYERS', '#10131A', '#8EF0A7'));
        sticker.set({ left: 760, top: 630, scaleX: 0.78, scaleY: 0.78, angle: -12, name: 'edit-sticker' });

        const objects = [
            new fabric.Circle({ left: 1388, top: -140, radius: 320, fill: 'rgba(89, 119, 255, 0.14)', name: 'decor-circle-top' }),
            new fabric.Circle({ left: -110, top: 774, radius: 210, fill: 'rgba(85, 192, 133, 0.18)', name: 'decor-circle-bottom' }),
            new fabric.Rect({ left: 118, top: 126, width: 828, height: 760, rx: 36, ry: 36, fill: '#ffffff', shadow: '0 18px 40px rgba(25, 35, 58, 0.10)', name: 'hero-card-bg' }),
            photo,
            sticker,
            logo,
            makePillGroup(fabric, 'FEATURED ARTWORK TEMPLATE', { left: 1030, top: 132, width: 404, height: 56, fill: '#8EF0A7', textColor: '#10131A', name: 'headline-pill' }),
            new fabric.Textbox('Spotlight Showcase', {
                left: 1030,
                top: 228,
                width: 700,
                fontFamily: 'Inter',
                fontSize: 86,
                fontWeight: 800,
                lineHeight: 1,
                fill: '#111827',
                editable: true,
                name: 'headline'
            }),
            new fabric.Textbox('This sample template is fully editable after loading. Move layers, replace placeholders, restyle colors, update text, or bring your own artwork into the layout.', {
                left: 1032,
                top: 422,
                width: 640,
                fontFamily: 'Inter',
                fontSize: 28,
                lineHeight: 1.45,
                fill: '#596579',
                editable: true,
                name: 'description'
            }),
            makeButtonGroup(fabric, 'Double-click text', { left: 1030, top: 608, width: 314, height: 74, fill: '#10131A', textColor: '#FFFFFF', name: 'cta-button' }),
            new fabric.Textbox('Use the existing toolbar for text, shapes, image upload, zoom, undo/redo, export, and object styling.', {
                left: 1034,
                top: 704,
                width: 558,
                fontFamily: 'Inter',
                fontSize: 22,
                lineHeight: 1.45,
                fill: '#6B7280',
                editable: true,
                name: 'helper-copy'
            }),
            makeStatCard(fabric, 'Objects', '12+', { left: 1030, top: 792, valueColor: '#5977FF', name: 'stat-objects' }),
            makeStatCard(fabric, 'Text blocks', '5', { left: 1268, top: 792, valueColor: '#10131A', name: 'stat-text' }),
            makeStatCard(fabric, 'Images', '2', { left: 1506, top: 792, valueColor: '#1F9D6E', name: 'stat-images' }),
            makeFooterInfo(fabric, 'Brand / Logo', 'Swap in your own logo or icon. This sample uses an SVG image object so it stays editable on canvas.', { left: 118, top: 920, width: 534, fill: '#10131A', titleColor: '#8EF0A7', name: 'footer-brand' }),
            makeFooterInfo(fabric, 'Template system', 'Templates are serialized as Fabric JSON and can be expanded later from templates.js without changing the editor core.', { left: 690, top: 920, width: 610, fill: '#10131A', titleColor: '#8EF0A7', name: 'footer-system' }),
            makeFooterInfo(fabric, 'Design controls', 'Move, resize, edit, delete, restack, recolor, or export every loaded design element.', { left: 1338, top: 920, width: 464, fill: '#10131A', titleColor: '#8EF0A7', name: 'footer-controls' })
        ];

        canvas.add(...objects);
        return createCanvasJSON(canvas);
    }

    async function buildHonorBoardTemplate(fabric, config) {
        const canvas = new fabric.StaticCanvas(null, {
            width: 1920,
            height: 1080,
            backgroundColor: config.canvasBackground || '#F4EFE8'
        });

        const plaqueWidth = config.plaqueWidth || 640;
        const plaqueHeight = config.plaqueHeight || 1050;
        const plaqueLeft = config.plaqueLeft != null ? config.plaqueLeft : Math.round((1920 - plaqueWidth) / 2);
        const plaqueTop = config.plaqueTop != null ? config.plaqueTop : 15;
        const plaqueCenterX = plaqueLeft + plaqueWidth / 2;
        const textColor = config.textColor || '#3B2B1E';
        const borderColor = config.borderColor || '#2B241A';
        const innerBorderColor = config.innerBorderColor || borderColor;

        const woodTexture = await loadImage(fabric, createWoodTexture(plaqueWidth, plaqueHeight, config.woodPalette || {}));
        woodTexture.set({ left: plaqueLeft, top: plaqueTop, scaleX: 1, scaleY: 1, name: 'plaque-wood-background' });

        const objects = [
            woodTexture,
            new fabric.Rect({ left: plaqueLeft + 2, top: plaqueTop + 2, width: plaqueWidth - 4, height: plaqueHeight - 4, fill: 'transparent', stroke: borderColor, strokeWidth: config.outerBorderWidth || 9, name: 'outer-border' }),
            new fabric.Rect({ left: plaqueLeft + (config.innerInset || 16), top: plaqueTop + (config.innerInset || 16), width: plaqueWidth - 2 * (config.innerInset || 16), height: plaqueHeight - 2 * (config.innerInset || 16), fill: 'transparent', stroke: innerBorderColor, strokeWidth: config.innerBorderWidth || 4, name: 'inner-border' })
        ];

        if (config.topBand) {
            objects.push(new fabric.Rect({
                left: plaqueLeft + 30,
                top: plaqueTop + 24,
                width: plaqueWidth - 60,
                height: config.topBand.height || 14,
                rx: 6,
                ry: 6,
                fill: config.topBand.fill || '#5C4329',
                selectable: true,
                name: 'top-band'
            }));
        }

        if (Array.isArray(config.badges)) {
            const badgePromises = config.badges.map(async (badge, index) => {
                const badgeImage = await loadImage(fabric, badge.src);
                badgeImage.set({
                    left: plaqueLeft + badge.left,
                    top: plaqueTop + badge.top,
                    scaleX: badge.scaleX || 0.52,
                    scaleY: badge.scaleY || 0.52,
                    angle: badge.angle || 0,
                    name: badge.name || `badge-${index + 1}`
                });
                return badgeImage;
            });
            objects.push(...(await Promise.all(badgePromises)));
        }

        if (config.headerAccentLine) {
            objects.push(new fabric.Line([
                plaqueCenterX - (config.headerAccentLine.width || 100),
                plaqueTop + config.headerAccentLine.top,
                plaqueCenterX + (config.headerAccentLine.width || 100),
                plaqueTop + config.headerAccentLine.top
            ], {
                stroke: config.headerAccentLine.stroke || textColor,
                strokeWidth: config.headerAccentLine.strokeWidth || 2.5,
                selectable: true,
                name: 'header-accent-line'
            }));
        }

        if (config.topBadgeCenter) {
            const topBadge = await loadImage(fabric, config.topBadgeCenter.src);
            topBadge.set({
                left: plaqueLeft + config.topBadgeCenter.left,
                top: plaqueTop + config.topBadgeCenter.top,
                scaleX: config.topBadgeCenter.scaleX || 0.52,
                scaleY: config.topBadgeCenter.scaleY || 0.52,
                name: config.topBadgeCenter.name || 'top-badge-center'
            });
            objects.push(topBadge);
        }

        if (Array.isArray(config.textObjects)) {
            config.textObjects.forEach((entry, index) => {
                const TextCtor = entry.box ? fabric.Textbox : fabric.IText;
                const textObject = new TextCtor(entry.text, {
                    left: entry.absoluteLeft ? entry.left : plaqueLeft + entry.left,
                    top: entry.absoluteTop ? entry.top : plaqueTop + entry.top,
                    originX: entry.originX || 'left',
                    width: entry.width,
                    fontFamily: entry.fontFamily || 'Georgia',
                    fontSize: entry.fontSize || 24,
                    fontWeight: entry.fontWeight || '700',
                    lineHeight: entry.lineHeight || 1.2,
                    textAlign: entry.textAlign || 'left',
                    fill: entry.fill || textColor,
                    editable: entry.editable !== false,
                    name: entry.name || `text-object-${index + 1}`
                });
                objects.push(textObject);
            });
        }

        if (Array.isArray(config.lines)) {
            config.lines.forEach((line, index) => {
                objects.push(new fabric.Line([
                    plaqueLeft + line.x1,
                    plaqueTop + line.y1,
                    plaqueLeft + line.x2,
                    plaqueTop + line.y2
                ], {
                    stroke: line.stroke || textColor,
                    strokeWidth: line.strokeWidth || 2,
                    selectable: true,
                    name: line.name || `line-${index + 1}`
                }));
            });
        }

        if (Array.isArray(config.columns)) {
            config.columns.forEach((column, index) => {
                if (column.heading) {
                    objects.push(setCommonTextOptions(new fabric.IText(column.heading, {
                        left: plaqueLeft + column.headingLeft,
                        top: plaqueTop + column.headingTop,
                        originX: column.headingOriginX || 'left',
                        fontFamily: column.headingFontFamily || 'Georgia',
                        fontSize: column.headingFontSize || 22,
                        fontWeight: column.headingFontWeight || '700',
                        fill: column.headingColor || textColor
                    }), column.headingName || `column-heading-${index + 1}`));
                }

                objects.push(setCommonTextOptions(new fabric.IText(column.years.join('\n'), {
                    left: plaqueLeft + column.yearsLeft,
                    top: plaqueTop + column.top,
                    fontFamily: column.fontFamily || 'Georgia',
                    fontSize: column.fontSize || 18,
                    lineHeight: column.lineHeight || 1.35,
                    fill: column.color || textColor
                }), column.yearsName || `years-column-${index + 1}`));

                objects.push(setCommonTextOptions(new fabric.IText(column.names.join('\n'), {
                    left: plaqueLeft + column.namesLeft,
                    top: plaqueTop + column.top,
                    fontFamily: column.fontFamily || 'Georgia',
                    fontSize: column.fontSize || 18,
                    lineHeight: column.lineHeight || 1.35,
                    fill: column.color || textColor
                }), column.namesName || `names-column-${index + 1}`));

                if (column.dividerX != null) {
                    objects.push(new fabric.Line([
                        plaqueLeft + column.dividerX,
                        plaqueTop + (column.dividerTop || column.top - 4),
                        plaqueLeft + column.dividerX,
                        plaqueTop + (column.dividerBottom || 960)
                    ], {
                        stroke: column.dividerColor || borderColor,
                        strokeWidth: column.dividerStrokeWidth || 2.5,
                        selectable: true,
                        name: column.dividerName || `column-divider-${index + 1}`
                    }));
                }
            });
        }

        if (Array.isArray(config.decorations)) {
            for (const decoration of config.decorations) {
                if (decoration.type === 'rect') {
                    objects.push(new fabric.Rect({
                        left: plaqueLeft + decoration.left,
                        top: plaqueTop + decoration.top,
                        width: decoration.width,
                        height: decoration.height,
                        rx: decoration.rx || 0,
                        ry: decoration.ry || 0,
                        fill: decoration.fill || 'transparent',
                        stroke: decoration.stroke,
                        strokeWidth: decoration.strokeWidth || 0,
                        selectable: true,
                        name: decoration.name || 'decoration-rect'
                    }));
                }
                if (decoration.type === 'image') {
                    const img = await loadImage(fabric, decoration.src);
                    img.set({
                        left: plaqueLeft + decoration.left,
                        top: plaqueTop + decoration.top,
                        scaleX: decoration.scaleX || 1,
                        scaleY: decoration.scaleY || 1,
                        angle: decoration.angle || 0,
                        name: decoration.name || 'decoration-image'
                    });
                    objects.push(img);
                }
            }
        }

        applyHonorBoardAnimations(objects, plaqueCenterX, config.animationBase || 'slide-up');
        canvas.add(...objects);
        return createCanvasJSON(canvas);
    }

    function honourList(...pairs) {
        return {
            years: pairs.map(item => item[0]),
            names: pairs.map(item => item[1])
        };
    }

    function formatHonourYear(year, season = false) {
        if (!season) return String(year);
        const end = String((year + 1) % 100).padStart(2, '0');
        return `${year}/${end}`;
    }

    function createHonourRows(startYear, count, labels, season = false) {
        return Array.from({ length: count }, (_, index) => [formatHonourYear(startYear + index, season), labels[index % labels.length]]);
    }

    function splitHonourRows(rows, columnCount) {
        const chunkSize = Math.ceil(rows.length / columnCount);
        return Array.from({ length: columnCount }, (_, index) => rows.slice(index * chunkSize, (index + 1) * chunkSize)).filter(chunk => chunk.length);
    }

    function getGeneratedBadgePair(preset) {
        if (preset.badgeStyle === 'shield-pair') {
            return [
                { src: createShieldBadge(preset.badgeFill, preset.badgeFillDark || preset.badgeStroke, preset.badgeStroke), left: 24, top: 24, scaleX: preset.badgeScale || 0.54, scaleY: preset.badgeScale || 0.54, name: 'badge-left' },
                { src: createShieldBadge(preset.badgeFill, preset.badgeFillDark || preset.badgeStroke, preset.badgeStroke), left: preset.plaqueWidth - 98, top: 24, scaleX: preset.badgeScale || 0.54, scaleY: preset.badgeScale || 0.54, name: 'badge-right' }
            ];
        }
        if (preset.badgeStyle === 'ribbon-pair') {
            return [
                { src: createRibbonBadge(preset.badgeStroke, preset.badgeFill, preset.borderColor), left: 22, top: 24, scaleX: 0.42, scaleY: 0.42, name: 'ribbon-left' },
                { src: createRibbonBadge(preset.badgeStroke, preset.badgeFill, preset.borderColor), left: preset.plaqueWidth - 112, top: 24, scaleX: 0.42, scaleY: 0.42, name: 'ribbon-right' }
            ];
        }
        return [];
    }

    function getGeneratedCenterBadge(preset) {
        if (preset.badgeStyle === 'laurel') {
            return { src: createLaurelBadge(preset.badgeFill, preset.badgeStroke), left: (preset.plaqueWidth / 2) - 50, top: 26, scaleX: 0.58, scaleY: 0.58, name: 'top-laurel' };
        }
        if (preset.badgeStyle === 'medallion') {
            return { src: createMedallionBadge(preset.badgeFill, preset.badgeStroke), left: (preset.plaqueWidth / 2) - 50, top: 26, scaleX: 0.56, scaleY: 0.56, name: 'top-medallion' };
        }
        if (preset.badgeStyle === 'cup') {
            return { src: createCupIcon(preset.badgeStroke), left: (preset.plaqueWidth / 2) - 28, top: 34, scaleX: 0.95, scaleY: 0.95, name: 'top-cup' };
        }
        if (preset.badgeStyle === 'shield-center') {
            return { src: createShieldBadge(preset.badgeFill, preset.badgeFillDark || preset.badgeStroke, preset.badgeStroke), left: (preset.plaqueWidth / 2) - 36, top: 20, scaleX: 0.62, scaleY: 0.62, name: 'top-shield' };
        }
        return null;
    }

    function createGeneratedHonourBoardConfig(preset) {
        const footerCopy = 'Custom Web Development By DYNUMTECH.COM';
        const rows = createHonourRows(preset.startYear, preset.rowCount, preset.labels, Boolean(preset.season));
        const columnGroups = splitHonourRows(rows, preset.columnCount);
        const isLandscape = preset.layout === 'landscape';
        const headingColor = preset.headingColor || preset.badgeFill || preset.textColor || '#D9BE77';
        const textColor = preset.textColor || '#F6EDD3';
        const columnPaddingLeft = preset.columnPaddingLeft || (isLandscape ? 62 : 54);
        const columnPaddingRight = preset.columnPaddingRight || (isLandscape ? 62 : 54);
        const columnsTop = preset.columnsTop || (isLandscape ? 286 : 302);
        const headingsTop = preset.headingsTop || (columnsTop - 48);
        const footerTop = preset.footerTop || (preset.plaqueHeight - 78);
        const dividerTop = columnsTop - 18;
        const dividerBottom = footerTop - 34;
        const usableWidth = preset.plaqueWidth - columnPaddingLeft - columnPaddingRight;
        const columnWidth = usableWidth / columnGroups.length;
        const columnFontSize = preset.columnFontSize || (isLandscape ? (columnGroups.length >= 4 ? 18 : 20) : (columnGroups.length === 3 ? 18 : 20));
        const columnLineHeight = preset.columnLineHeight || (isLandscape ? 1.56 : 1.58);
        const footerWidth = preset.footerWidth || (preset.plaqueWidth - (isLandscape ? 120 : 72));
        const footerFontSize = preset.footerFontSize || Math.max(20, Math.min(isLandscape ? 34 : 26, Math.round(footerWidth / (footerCopy.length * 0.62))));
        const textObjects = [];
        const lines = [];
        const decorations = [];
        const columns = [];

        if (preset.style === 'panelled') {
            decorations.push({ type: 'rect', left: 34, top: 88, width: preset.plaqueWidth - 68, height: 118, rx: 18, ry: 18, fill: preset.headerPanelFill || 'rgba(255,255,255,0.10)', stroke: preset.headerPanelStroke || headingColor, strokeWidth: 1.2, name: 'header-panel' });
        }
        if (preset.style === 'arched') {
            decorations.push({ type: 'rect', left: 46, top: 98, width: preset.plaqueWidth - 92, height: 96, rx: 46, ry: 46, fill: preset.headerPanelFill || 'rgba(255,255,255,0.08)', stroke: preset.headerPanelStroke || headingColor, strokeWidth: 1.2, name: 'arch-panel' });
        }
        if (preset.style === 'modern') {
            decorations.push({ type: 'rect', left: 48, top: 88, width: preset.plaqueWidth - 96, height: 104, rx: 12, ry: 12, fill: preset.headerPanelFill || 'rgba(255,255,255,0.08)', stroke: preset.headerPanelStroke || headingColor, strokeWidth: 1.2, name: 'modern-header-panel' });
        }
        if (preset.bottomPanel) {
            decorations.push({ type: 'rect', left: 36, top: footerTop - 28, width: preset.plaqueWidth - 72, height: 50, rx: 12, ry: 12, fill: preset.bottomPanelFill || 'rgba(255,255,255,0.06)', stroke: preset.bottomPanelStroke || headingColor, strokeWidth: 1, name: 'footer-panel' });
        }

        if (preset.organization) {
            textObjects.push({ text: preset.organization, left: preset.plaqueWidth / 2, top: 48, originX: 'center', fontSize: preset.organizationFontSize || 26, fill: preset.organizationColor || headingColor, name: 'title-organization' });
        }
        textObjects.push(
            { text: preset.title, left: preset.plaqueWidth / 2, top: preset.headerTop || 116, originX: 'center', fontSize: preset.titleFontSize || (isLandscape ? 46 : 44), fill: textColor, name: 'title-main' },
            { text: preset.subtitle || 'Editable recognition board template', left: preset.plaqueWidth / 2, top: (preset.headerTop || 116) + 54, originX: 'center', fontSize: preset.subtitleFontSize || 22, fontWeight: '400', fill: preset.subtitleColor || headingColor, name: 'title-sub' },
            { text: footerCopy, left: preset.plaqueWidth / 2, top: footerTop, originX: 'center', width: footerWidth, box: true, textAlign: 'center', fontSize: footerFontSize, fontWeight: '600', lineHeight: 1, fill: preset.footerColor || headingColor, name: 'footer-copy' }
        );

        lines.push({
            x1: preset.accentLeft || Math.max(100, preset.plaqueWidth * 0.22),
            y1: preset.accentTop || ((preset.headerTop || 116) + 118),
            x2: preset.accentRight || (preset.plaqueWidth - Math.max(100, preset.plaqueWidth * 0.22)),
            y2: preset.accentTop || ((preset.headerTop || 116) + 118),
            stroke: preset.accentStroke || headingColor,
            strokeWidth: preset.accentStrokeWidth || 2,
            name: 'heading-rule'
        });

        columnGroups.forEach((group, index) => {
            const colLeft = columnPaddingLeft + columnWidth * index;
            const colCenter = colLeft + columnWidth / 2;
            const yearLeft = colLeft + (preset.yearsOffset || 0);
            const namesLeft = colLeft + (preset.namesOffset || (columnWidth < 240 ? 68 : 84));
            const heading = (preset.headingLabels && preset.headingLabels[index]) || `${group[0][0]}–${group[group.length - 1][0]}`;
            if (preset.showHeadingBoxes) {
                decorations.push({ type: 'rect', left: colLeft + 8, top: headingsTop - 22, width: columnWidth - 16, height: 42, rx: 10, ry: 10, fill: preset.headingBoxFill || 'rgba(255,255,255,0.08)', stroke: preset.headingBoxStroke || headingColor, strokeWidth: 1.2, name: `heading-box-${index + 1}` });
            }
            columns.push({
                heading,
                headingLeft: colCenter,
                headingTop: headingsTop,
                headingOriginX: 'center',
                headingFontSize: preset.headingFontSize || 22,
                headingColor,
                top: columnsTop,
                yearsLeft: yearLeft,
                namesLeft: namesLeft,
                dividerX: index < columnGroups.length - 1 ? colLeft + columnWidth : null,
                dividerTop,
                dividerBottom,
                dividerColor: preset.dividerColor || headingColor,
                dividerStrokeWidth: preset.dividerStrokeWidth || 2.4,
                fontSize: columnFontSize,
                lineHeight: columnLineHeight,
                color: textColor,
                years: group.map(row => row[0]),
                names: group.map(row => row[1]),
                yearsName: `years-column-${index + 1}`,
                namesName: `names-column-${index + 1}`
            });
        });

        return {
            canvasBackground: preset.canvasBackground,
            plaqueWidth: preset.plaqueWidth,
            plaqueHeight: preset.plaqueHeight,
            plaqueTop: preset.plaqueTop != null ? preset.plaqueTop : Math.round((1080 - preset.plaqueHeight) / 2),
            woodPalette: preset.woodPalette,
            borderColor: preset.borderColor,
            innerBorderColor: preset.innerBorderColor,
            outerBorderWidth: preset.outerBorderWidth || 9,
            innerBorderWidth: preset.innerBorderWidth || 3,
            innerInset: preset.innerInset || 18,
            textColor: textColor,
            topBand: { height: preset.topBandHeight || (isLandscape ? 18 : 14), fill: preset.topBandFill || headingColor },
            badges: getGeneratedBadgePair(preset),
            topBadgeCenter: getGeneratedCenterBadge(preset),
            textObjects: textObjects,
            lines: lines,
            columns: columns,
            decorations: decorations,
            animationBase: preset.animationBase || 'slide-up'
        };
    }

    function applyHonorBoardAnimations(objects, plaqueCenterX, animationBase) {
        objects.forEach((obj, index) => {
            const name = obj.name || '';
            let preset = animationBase || 'slide-up';
            let duration = 900;
            let delay = Math.min(index * 22, 420);
            const easing = 'easeOutCubic';
            const stagger = 120;

            if (name.includes('wood-background')) {
                preset = 'fade-in';
                duration = 700;
                delay = 0;
            } else if (name.includes('border') || name.includes('band') || name.includes('panel') || name.includes('rule')) {
                preset = 'fade-in';
                duration = 760;
                delay += 40;
            } else if (name.includes('badge') || name.includes('ribbon') || name.includes('medallion') || name.includes('laurel') || name.includes('cup') || name.includes('shield')) {
                preset = 'zoom-in';
                duration = 820;
                delay += 90;
            } else if (name.includes('title-main')) {
                preset = 'slide-down';
                duration = 980;
                delay = 120;
            } else if (name.includes('title-')) {
                preset = 'fade-in';
                duration = 900;
                delay += 150;
            } else if (name.includes('heading-box')) {
                preset = 'pop-in';
                duration = 760;
                delay += 180;
            } else if (name.includes('column-heading')) {
                preset = 'pop-in';
                duration = 780;
                delay += 220;
            } else if (name.includes('years-column') || name.includes('names-column')) {
                preset = (obj.left || 0) < plaqueCenterX - 30 ? 'slide-right' : ((obj.left || 0) > plaqueCenterX + 30 ? 'slide-left' : 'slide-up');
                duration = 980;
                delay += 260;
            } else if (name.includes('footer-copy')) {
                preset = 'slide-up';
                duration = 860;
                delay = 420;
            }
            obj.set({ editorAnimation: { preset, duration, delay, easing, stagger } });
        });
    }

    async function buildGeneratedHonourBoardTemplate(fabric, preset) {
        return buildHonorBoardTemplate(fabric, createGeneratedHonourBoardConfig(preset));
    }

    function createGeneratedHonourBoardEntry(preset) {
        return {
            id: preset.id,
            name: preset.name,
            category: 'honour-board',
            description: preset.description,
            thumbnail: createHonorBoardThumb(Object.assign({ title: preset.title, layout: preset.layout, columns: preset.columnCount }, preset.thumb || {})),
            getCanvasJSON: (fabric) => buildGeneratedHonourBoardTemplate(fabric, preset)
        };
    }

    const HONOUR_NAME_SETS = {
        academic: ['Amelia Hughes', 'Oliver Bennett', 'Charlotte Reed', 'Ethan Parker', 'Isla Morgan', 'Noah Collins', 'Grace Turner', 'Leo Foster', 'Emily Ward', 'Jack Ellis', 'Ruby Brooks', 'Henry Mason'],
        achievers: ['Harper Lane', 'Mason Hart', 'Lily Dixon', 'Aiden Fox', 'Mia Scott', 'Oscar Lane', 'Sophie Moss', 'Jacob Webb', 'Ella Rose', 'Finn Walker', 'Aria Stone', 'Hugo Price'],
        sports: ['Adam Price', 'Lewis Hall', 'Noah Bennett', 'Ethan Cook', 'Mason Hart', 'Oscar Lane', 'Jacob Webb', 'Aiden Fox', 'Ella Rose', 'Ruby Brooks', 'Ava Ellis', 'Lily Dixon'],
        staff: ['Sarah Haynes', 'Georgia Drake', 'Laura Turner', 'Ben Wilson', 'Fiona Palmer', 'Nathan Doyle', 'Kerry Brooks', 'Daniel Mason', 'Amelia Evans', 'Joel Reed', 'Talia Walsh', 'Chris Doyle'],
        alumni: ['A. Palmer', 'R. Hughes', 'J. Martin', 'C. Doyle', 'S. Green', 'L. Foster', 'T. Walsh', 'A. Evans', 'P. Clarke', 'G. Drake', 'L. Turner', 'K. Brooks'],
        houses: ['North House', 'South House', 'East House', 'West House', 'Blue Team', 'Green Team', 'Gold Team', 'Silver Team', 'Red Team', 'Navy Team', 'Amber Team', 'Teal Team'],
        arts: ['Studio Ensemble', 'Choir Collective', 'Drama Guild', 'Dance Troupe', 'Visual Arts', 'Design Circle', 'Creative Media', 'Young Authors', 'Digital Lab', 'Ceramics Club', 'Music Society', 'Film Group'],
        leadership: ['Head Prefect', 'Deputy Captain', 'Sports Captain', 'Arts Captain', 'STEM Captain', 'House Leader', 'Service Leader', 'Library Leader', 'Culture Lead', 'Mentor Lead', 'Wellbeing Lead', 'Community Lead'],
        innovation: ['Project Atlas', 'Idea Lab', 'Future Foundry', 'Makers Guild', 'STEM Alliance', 'Code Collective', 'Robotics Crew', 'Design Sprint', 'Think Tank', 'Launch Team', 'Research Cell', 'Blue Sky Lab'],
        service: ['Community Service', 'Volunteer Impact', 'Student Mentor', 'Citizenship Award', 'Helping Hands', 'School Spirit', 'Green Leader', 'Peer Support', 'Values Award', 'Unity Award', 'Kindness Medal', 'Care Award']
    };

    async function buildCaptainsTrophyTemplate(fabric) {
        const listA = honourList(
            ['1999/00', 'Pete Langdon'],
            ['2000/01', 'Pete Langdon'],
            ['2001/02', 'Ben Granger'],
            ['2002/03', 'Paul Thomas'],
            ['2003/04', 'Harry Stewart'],
            ['2004/05', 'Tony Taylor'],
            ['2005/06', 'Jack Richardson'],
            ['2006/07', 'Harry Stewart'],
            ['2007/08', 'Max King'],
            ['2008/09', 'Paul Thomas'],
            ['2009/10', 'Dave Riley'],
            ['2010/11', 'Rex Hoy'],
            ['2011/12', 'Steven Judd'],
            ['2012/13', 'Simon Waters'],
            ['', ''],
            ['2013/14', 'Dave Riley'],
            ['2014/15', 'Stephen Bird'],
            ['2015/16', 'Peter Mann'],
            ['2016/17', 'Fred Smith'],
            ['2017/18', 'Joe Bloggs / Chay Leach']
        );

        return buildHonorBoardTemplate(fabric, {
            canvasBackground: '#F4EFE8',
            plaqueWidth: 620,
            plaqueHeight: 1050,
            woodPalette: {
                start: '#F7E3C1',
                mid: '#F4D3A7',
                end: '#EEC18D',
                grain: 'rgba(204,136,82,0.180)',
                highlight: 'rgba(255,244,221,0.120)',
                overlay: 'rgba(255,255,255,0.10)'
            },
            borderColor: '#2B241A',
            innerBorderColor: '#2B241A',
            badges: [
                { src: createShieldBadge('#FFE98A', '#E5B919', '#4C3B21'), left: 22, top: 18, scaleX: 0.52, scaleY: 0.52, name: 'shield-left' },
                { src: createShieldBadge('#FFE98A', '#E5B919', '#4C3B21'), left: 525, top: 18, scaleX: 0.52, scaleY: 0.52, name: 'shield-right' }
            ],
            textObjects: [
                { text: 'Merryford Golf Club', left: 310, top: 22, originX: 'center', fontSize: 44, fill: '#3B2B1E', name: 'title-club' },
                { text: 'Est. 1837', left: 310, top: 78, originX: 'center', fontSize: 30, fill: '#4A3828', name: 'title-est' },
                { text: 'Captains Trophy', left: 310, top: 122, originX: 'center', fontSize: 36, fill: '#3B2B1E', name: 'title-award' }
            ],
            headerAccentLine: { top: 182, width: 96, stroke: '#3B2B1E', strokeWidth: 2.5 },
            decorations: [
                { type: 'image', src: createCupIcon('#5B4431'), left: 160, top: 188, scaleX: 0.5, scaleY: 0.5, name: 'cup-icon' }
            ],
            columns: [
                {
                    top: 182,
                    yearsLeft: 34,
                    namesLeft: 150,
                    dividerX: 305,
                    dividerTop: 180,
                    dividerBottom: 962,
                    fontSize: 18,
                    lineHeight: 1.37,
                    years: listA.years,
                    names: listA.names,
                    yearsName: 'years-list',
                    namesName: 'names-list',
                    dividerName: 'center-divider'
                }
            ]
        });
    }

    async function buildPresidentsRollTemplate(fabric) {
        const columnOne = honourList(
            ['2008', 'A. Palmer'],
            ['2009', 'R. Hughes'],
            ['2010', 'J. Martin'],
            ['2011', 'C. Doyle'],
            ['2012', 'S. Haynes'],
            ['2013', 'G. Drake'],
            ['2014', 'L. Turner'],
            ['2015', 'B. Wilson'],
            ['2016', 'F. Palmer'],
            ['2017', 'N. Doyle']
        );
        const columnTwo = honourList(
            ['2018', 'K. Brooks'],
            ['2019', 'D. Mason'],
            ['2020', 'P. Clarke'],
            ['2021', 'S. Green'],
            ['2022', 'A. Evans'],
            ['2023', 'L. Foster'],
            ['2024', 'J. Reed'],
            ['2025', 'T. Walsh'],
            ['2026', 'Your Name'],
            ['2027', 'Next Winner']
        );

        return buildHonorBoardTemplate(fabric, {
            canvasBackground: '#EEE8DD',
            plaqueWidth: 700,
            plaqueHeight: 1040,
            woodPalette: {
                start: '#5D3E2A',
                mid: '#7A5537',
                end: '#9B6A46',
                grain: 'rgba(33,20,11,0.220)',
                highlight: 'rgba(255,232,201,0.090)',
                overlay: 'rgba(255,255,255,0.06)'
            },
            borderColor: '#E8CF8A',
            innerBorderColor: '#E8CF8A',
            outerBorderWidth: 8,
            innerBorderWidth: 3,
            topBand: { height: 10, fill: '#E8CF8A' },
            topBadgeCenter: { src: createLaurelBadge('#E8CF8A', '#F6E7BE'), left: 266, top: 26, scaleX: 0.58, scaleY: 0.58, name: 'laurel-badge' },
            textColor: '#FFF4DA',
            textObjects: [
                { text: 'Presidents Honour Roll', left: 350, top: 120, originX: 'center', fontSize: 42, fill: '#FFF4DA', name: 'title-main' },
                { text: 'Heritage Club', left: 350, top: 64, originX: 'center', fontSize: 30, fill: '#E8CF8A', name: 'title-sub' },
                { text: 'Awarded annually to the club president', left: 350, top: 172, originX: 'center', fontSize: 22, fontWeight: '400', fill: '#F6E7BE', name: 'title-caption' }
            ],
            headerAccentLine: { top: 214, width: 118, stroke: '#E8CF8A', strokeWidth: 2 },
            columns: [
                {
                    heading: '2008–2017',
                    headingLeft: 190,
                    headingTop: 244,
                    headingOriginX: 'center',
                    headingFontSize: 24,
                    headingColor: '#E8CF8A',
                    top: 286,
                    yearsLeft: 76,
                    namesLeft: 158,
                    dividerX: 336,
                    dividerTop: 264,
                    dividerBottom: 946,
                    dividerColor: '#E8CF8A',
                    fontSize: 20,
                    lineHeight: 1.5,
                    color: '#FFF4DA',
                    years: columnOne.years,
                    names: columnOne.names,
                    yearsName: 'years-left',
                    namesName: 'names-left'
                },
                {
                    heading: '2018–2027',
                    headingLeft: 510,
                    headingTop: 244,
                    headingOriginX: 'center',
                    headingFontSize: 24,
                    headingColor: '#E8CF8A',
                    top: 286,
                    yearsLeft: 396,
                    namesLeft: 476,
                    fontSize: 20,
                    lineHeight: 1.5,
                    color: '#FFF4DA',
                    years: columnTwo.years,
                    names: columnTwo.names,
                    yearsName: 'years-right',
                    namesName: 'names-right'
                }
            ]
        });
    }

    async function buildClubChampionsTemplate(fabric) {
        const men = honourList(
            ['2016', 'Adam Price'],
            ['2017', 'Lewis Hall'],
            ['2018', 'Noah Bennett'],
            ['2019', 'Ethan Cook'],
            ['2020', 'Mason Hart'],
            ['2021', 'Oscar Lane'],
            ['2022', 'Jacob Webb'],
            ['2023', 'Aiden Fox']
        );
        const women = honourList(
            ['2016', 'Ella Rose'],
            ['2017', 'Eva Walker'],
            ['2018', 'Mia Scott'],
            ['2019', 'Ruby Brooks'],
            ['2020', 'Ava Ellis'],
            ['2021', 'Lily Dixon'],
            ['2022', 'Grace Watts'],
            ['2023', 'Sophie Moss']
        );

        return buildHonorBoardTemplate(fabric, {
            canvasBackground: '#F7F1E7',
            plaqueWidth: 760,
            plaqueHeight: 1030,
            woodPalette: {
                start: '#F6E7C9',
                mid: '#EBCF9C',
                end: '#D8AE74',
                grain: 'rgba(163,96,40,0.180)',
                highlight: 'rgba(255,247,231,0.100)',
                overlay: 'rgba(255,255,255,0.08)'
            },
            borderColor: '#43301F',
            innerBorderColor: '#6C4B28',
            topBand: { height: 14, fill: '#6C4B28' },
            badges: [
                { src: createRibbonBadge('#6C4B28', '#F6D07D', '#3D2818'), left: 20, top: 24, scaleX: 0.42, scaleY: 0.42, name: 'ribbon-left' },
                { src: createRibbonBadge('#6C4B28', '#F6D07D', '#3D2818'), left: 660, top: 24, scaleX: 0.42, scaleY: 0.42, name: 'ribbon-right' }
            ],
            textObjects: [
                { text: 'Club Champions', left: 380, top: 82, originX: 'center', fontSize: 48, fill: '#3A291B', name: 'title-main' },
                { text: 'Annual Match Play Winners', left: 380, top: 136, originX: 'center', fontSize: 24, fontWeight: '400', fill: '#6C4B28', name: 'title-sub' },
                { text: 'Men', left: 190, top: 208, originX: 'center', fontSize: 30, fill: '#3A291B', name: 'section-men' },
                { text: 'Women', left: 570, top: 208, originX: 'center', fontSize: 30, fill: '#3A291B', name: 'section-women' }
            ],
            lines: [
                { x1: 154, y1: 246, x2: 606, y2: 246, stroke: '#6C4B28', strokeWidth: 2, name: 'heading-line' },
                { x1: 378, y1: 250, x2: 378, y2: 940, stroke: '#6C4B28', strokeWidth: 3, name: 'middle-divider' }
            ],
            columns: [
                {
                    top: 278,
                    yearsLeft: 62,
                    namesLeft: 146,
                    fontSize: 21,
                    lineHeight: 1.62,
                    color: '#35281D',
                    years: men.years,
                    names: men.names,
                    yearsName: 'men-years',
                    namesName: 'men-names'
                },
                {
                    top: 278,
                    yearsLeft: 438,
                    namesLeft: 520,
                    fontSize: 21,
                    lineHeight: 1.62,
                    color: '#35281D',
                    years: women.years,
                    names: women.names,
                    yearsName: 'women-years',
                    namesName: 'women-names'
                }
            ]
        });
    }

    async function buildLegacyMemorialTemplate(fabric) {
        const left = honourList(
            ['1990', 'D. Marshall'],
            ['1991', 'J. Carter'],
            ['1992', 'W. Porter'],
            ['1993', 'N. Shaw'],
            ['1994', 'S. Kemp'],
            ['1995', 'H. Flynn'],
            ['1996', 'B. Turner'],
            ['1997', 'M. Price']
        );
        const right = honourList(
            ['1998', 'A. Walsh'],
            ['1999', 'L. Parker'],
            ['2000', 'P. Fowler'],
            ['2001', 'J. Arnold'],
            ['2002', 'R. Potter'],
            ['2003', 'S. Yates'],
            ['2004', 'D. Hogan'],
            ['2005', 'C. Leigh']
        );

        return buildHonorBoardTemplate(fabric, {
            canvasBackground: '#EFE7DE',
            plaqueWidth: 690,
            plaqueHeight: 1040,
            woodPalette: {
                start: '#ECD8B4',
                mid: '#DAB688',
                end: '#C18D61',
                grain: 'rgba(124,72,34,0.190)',
                highlight: 'rgba(255,248,236,0.100)',
                overlay: 'rgba(255,255,255,0.07)'
            },
            borderColor: '#463224',
            innerBorderColor: '#463224',
            outerBorderWidth: 8,
            innerBorderWidth: 2,
            topBadgeCenter: { src: createMedallionBadge('#DCC596', '#5A4126'), left: 255, top: 26, scaleX: 0.55, scaleY: 0.55, name: 'memorial-medallion' },
            textObjects: [
                { text: 'Legacy Memorial Cup', left: 345, top: 118, originX: 'center', fontSize: 44, fill: '#3B2B1E', name: 'title-main' },
                { text: 'In remembrance of founding members', left: 345, top: 168, originX: 'center', fontSize: 22, fontWeight: '400', fill: '#5F4530', name: 'title-sub' },
                { text: '1990–1997', left: 174, top: 230, originX: 'center', fontSize: 24, fill: '#5A4126', name: 'left-heading' },
                { text: '1998–2005', left: 516, top: 230, originX: 'center', fontSize: 24, fill: '#5A4126', name: 'right-heading' }
            ],
            lines: [
                { x1: 128, y1: 260, x2: 562, y2: 260, stroke: '#5A4126', strokeWidth: 2 },
                { x1: 344, y1: 264, x2: 344, y2: 930, stroke: '#5A4126', strokeWidth: 3 }
            ],
            columns: [
                {
                    top: 292,
                    yearsLeft: 58,
                    namesLeft: 136,
                    fontSize: 21,
                    lineHeight: 1.68,
                    color: '#34271D',
                    years: left.years,
                    names: left.names,
                    yearsName: 'left-years',
                    namesName: 'left-names'
                },
                {
                    top: 292,
                    yearsLeft: 402,
                    namesLeft: 480,
                    fontSize: 21,
                    lineHeight: 1.68,
                    color: '#34271D',
                    years: right.years,
                    names: right.names,
                    yearsName: 'right-years',
                    namesName: 'right-names'
                }
            ]
        });
    }

    async function buildAnnualAwardsBoardTemplate(fabric) {
        const A = honourList(
            ['2012', 'Blue Team'],
            ['2013', 'Green Team'],
            ['2014', 'Red Team'],
            ['2015', 'Amber Team'],
            ['2016', 'Silver Team'],
            ['2017', 'Navy Team']
        );
        const B = honourList(
            ['2018', 'Indigo Team'],
            ['2019', 'Bronze Team'],
            ['2020', 'Violet Team'],
            ['2021', 'Gold Team'],
            ['2022', 'Teal Team'],
            ['2023', 'Coral Team']
        );
        const C = honourList(
            ['2024', 'Summit Club'],
            ['2025', 'North Club'],
            ['2026', 'West Club'],
            ['2027', 'East Club'],
            ['2028', 'Future Entry'],
            ['2029', 'Future Entry']
        );

        return buildHonorBoardTemplate(fabric, {
            canvasBackground: '#F3EBDD',
            plaqueWidth: 820,
            plaqueHeight: 1035,
            woodPalette: {
                start: '#F7E0B9',
                mid: '#E9C48D',
                end: '#D9A667',
                grain: 'rgba(169,98,42,0.180)',
                highlight: 'rgba(255,250,237,0.100)',
                overlay: 'rgba(255,255,255,0.08)'
            },
            borderColor: '#533725',
            innerBorderColor: '#533725',
            topBand: { height: 18, fill: '#533725' },
            topBadgeCenter: { src: createCupIcon('#533725'), left: 388, top: 36, scaleX: 0.88, scaleY: 0.88, name: 'top-cup-icon' },
            textObjects: [
                { text: 'Annual Awards Board', left: 410, top: 124, originX: 'center', fontSize: 46, fill: '#3B291D', name: 'title-main' },
                { text: 'Top honours and season champions', left: 410, top: 178, originX: 'center', fontSize: 24, fontWeight: '400', fill: '#69452F', name: 'title-sub' },
                { text: '2012–2017', left: 152, top: 236, originX: 'center', fontSize: 22, fill: '#533725', name: 'heading-a' },
                { text: '2018–2023', left: 410, top: 236, originX: 'center', fontSize: 22, fill: '#533725', name: 'heading-b' },
                { text: '2024–2029', left: 668, top: 236, originX: 'center', fontSize: 22, fill: '#533725', name: 'heading-c' }
            ],
            lines: [
                { x1: 94, y1: 266, x2: 726, y2: 266, stroke: '#533725', strokeWidth: 2 },
                { x1: 272, y1: 274, x2: 272, y2: 930, stroke: '#533725', strokeWidth: 3 },
                { x1: 546, y1: 274, x2: 546, y2: 930, stroke: '#533725', strokeWidth: 3 }
            ],
            columns: [
                { top: 300, yearsLeft: 46, namesLeft: 122, fontSize: 20, lineHeight: 1.62, years: A.years, names: A.names, yearsName: 'awards-years-a', namesName: 'awards-names-a' },
                { top: 300, yearsLeft: 320, namesLeft: 396, fontSize: 20, lineHeight: 1.62, years: B.years, names: B.names, yearsName: 'awards-years-b', namesName: 'awards-names-b' },
                { top: 300, yearsLeft: 594, namesLeft: 670, fontSize: 20, lineHeight: 1.62, years: C.years, names: C.names, yearsName: 'awards-years-c', namesName: 'awards-names-c' }
            ]
        });
    }

    async function buildEventPosterTemplate(fabric) {
        const canvas = new fabric.StaticCanvas(null, {
            width: 1920,
            height: 1080,
            backgroundColor: '#0D1020'
        });

        const hero = await loadImage(fabric, createPhotoPlaceholder('Main event artwork', '#FF6A3D', '#FFF2EA'));
        hero.set({ left: 1040, top: 118, scaleX: 0.9, scaleY: 0.9, name: 'event-hero-image' });

        const logo = await loadImage(fabric, createLogoBadge('EV', 'Event Studio', 'festival series'));
        logo.set({ left: 86, top: 68, name: 'event-logo' });

        const sticker = await loadImage(fabric, createSticker('LIVE', 'EVENT', '#FF6A3D', '#FFF3E9'));
        sticker.set({ left: 1506, top: 720, scaleX: 0.76, scaleY: 0.76, angle: 10, name: 'event-sticker' });

        const blobA = await loadImage(fabric, createPaintBlob('#FF6A3D', '#FFD27A'));
        blobA.set({ left: -40, top: 660, scaleX: 0.85, scaleY: 0.85, angle: -8, name: 'blob-left' });

        const blobB = await loadImage(fabric, createPaintBlob('#5F8CFF', '#8EF0A7'));
        blobB.set({ left: 1380, top: -60, scaleX: 0.72, scaleY: 0.72, angle: 14, name: 'blob-right' });

        const objects = [
            new fabric.Rect({ left: 74, top: 54, width: 1772, height: 972, rx: 44, ry: 44, fill: '#12182B', stroke: 'rgba(255,255,255,0.08)', strokeWidth: 2, name: 'poster-shell' }),
            blobA,
            blobB,
            hero,
            logo,
            sticker,
            makePillGroup(fabric, 'SATURDAY 24 AUG • 7PM', { left: 128, top: 170, width: 340, height: 54, fill: '#FF6A3D', textColor: '#ffffff', name: 'date-pill' }),
            new fabric.Textbox('Summer Arts Festival', { left: 124, top: 260, width: 760, fontFamily: 'Inter', fontSize: 96, fontWeight: 900, lineHeight: 0.98, fill: '#ffffff', editable: true, name: 'event-title' }),
            new fabric.Textbox('A fully editable event-poster template for your art editor. Replace the hero image, restyle the colors, move cards around, and update the schedule in seconds.', { left: 128, top: 492, width: 720, fontFamily: 'Inter', fontSize: 28, lineHeight: 1.45, fill: 'rgba(255,255,255,0.78)', editable: true, name: 'event-description' }),
            makeButtonGroup(fabric, 'Get Tickets', { left: 126, top: 692, width: 246, height: 74, fill: '#ffffff', textColor: '#10131A', name: 'tickets-button' }),
            makeInfoChip(fabric, 'Venue', 'Studio Hall A', { left: 126, top: 804, width: 248, height: 84, fill: '#ffffff', labelColor: '#6B7280', valueColor: '#111827', name: 'venue-chip' }),
            makeInfoChip(fabric, 'Doors', '6:30 PM', { left: 394, top: 804, width: 220, height: 84, fill: '#ffffff', labelColor: '#6B7280', valueColor: '#111827', name: 'doors-chip' }),
            makeInfoChip(fabric, 'Price', '$18', { left: 634, top: 804, width: 188, height: 84, fill: '#ffffff', labelColor: '#6B7280', valueColor: '#FF6A3D', name: 'price-chip' }),
            new fabric.Textbox('Live murals • projection art • open decks • guest creators', { left: 1102, top: 860, width: 540, fontFamily: 'Inter', fontSize: 24, lineHeight: 1.38, fill: '#ffffff', editable: true, name: 'event-footer-copy' })
        ];

        canvas.add(...objects);
        return createCanvasJSON(canvas);
    }

    async function buildExhibitionPosterTemplate(fabric) {
        const canvas = new fabric.StaticCanvas(null, {
            width: 1920,
            height: 1080,
            backgroundColor: '#F6F1E8'
        });

        const grid = await loadImage(fabric, createGridPattern('#121826', '#FFFFFF'));
        grid.set({ left: 108, top: 116, scaleX: 0.82, scaleY: 0.82, name: 'grid-backdrop' });

        const hero = await loadImage(fabric, createPhotoPlaceholder('Exhibition artwork', '#121826', '#F2F3F7'));
        hero.set({ left: 1084, top: 124, scaleX: 0.86, scaleY: 0.86, name: 'exhibition-image' });

        const blob = await loadImage(fabric, createPaintBlob('#121826', '#D8B354'));
        blob.set({ left: 1220, top: 668, scaleX: 0.86, scaleY: 0.86, angle: -8, name: 'gold-blob' });

        const objects = [
            new fabric.Rect({ left: 84, top: 84, width: 1750, height: 912, rx: 34, ry: 34, fill: '#fffdf9', stroke: '#D7CEBF', strokeWidth: 2, name: 'poster-panel' }),
            grid,
            hero,
            blob,
            makeBadgeCard(fabric, 'OPENING NIGHT', { left: 142, top: 142, width: 218, height: 56, fill: '#121826', textColor: '#ffffff', name: 'opening-badge' }),
            new fabric.Textbox('Gallery Collection 2026', { left: 138, top: 238, width: 780, fontFamily: 'Georgia', fontSize: 90, fontWeight: '700', lineHeight: 0.98, fill: '#1D1A15', editable: true, name: 'gallery-title' }),
            new fabric.Textbox('Curate a refined exhibition poster with replaceable artwork, flexible type, and layered accent shapes.', { left: 142, top: 460, width: 610, fontFamily: 'Inter', fontSize: 27, lineHeight: 1.45, fill: '#5E5C58', editable: true, name: 'gallery-description' }),
            makeInfoChip(fabric, 'Date', '12 Sept 2026', { left: 142, top: 638, width: 246, height: 82, fill: '#121826', labelColor: 'rgba(255,255,255,0.68)', valueColor: '#ffffff', name: 'date-chip' }),
            makeInfoChip(fabric, 'Time', '7:00 PM', { left: 406, top: 638, width: 194, height: 82, fill: '#121826', labelColor: 'rgba(255,255,255,0.68)', valueColor: '#ffffff', name: 'time-chip' }),
            makeInfoChip(fabric, 'Place', 'North Wing', { left: 618, top: 638, width: 214, height: 82, fill: '#121826', labelColor: 'rgba(255,255,255,0.68)', valueColor: '#ffffff', name: 'place-chip' }),
            new fabric.Textbox('Guest artists: Add names here\nRSVP: www.example.com\nFree entry • limited seats', { left: 142, top: 774, width: 460, fontFamily: 'Inter', fontSize: 24, lineHeight: 1.5, fill: '#1D1A15', editable: true, name: 'details-copy' }),
            makeBadgeCard(fabric, 'EDITABLE LAYERS', { left: 1380, top: 852, width: 260, height: 64, fill: '#D8B354', textColor: '#121826', name: 'editable-badge' })
        ];

        canvas.add(...objects);
        return createCanvasJSON(canvas);
    }

    async function buildArtistSpotlightTemplate(fabric) {
        const canvas = new fabric.StaticCanvas(null, {
            width: 1920,
            height: 1080,
            backgroundColor: '#F3F8F6'
        });

        const hero = await loadImage(fabric, createPhotoPlaceholder('Artist portrait / artwork', '#0F7A5F', '#E7FFF4'));
        hero.set({ left: 118, top: 148, scaleX: 0.96, scaleY: 1, name: 'artist-image' });

        const logo = await loadImage(fabric, createLogoBadge('AR', 'Artist Feature', 'weekly spotlight'));
        logo.set({ left: 118, top: 58, name: 'artist-logo' });

        const objects = [
            new fabric.Circle({ left: 1350, top: -160, radius: 280, fill: 'rgba(15,122,95,0.12)', name: 'circle-top' }),
            new fabric.Circle({ left: 1500, top: 760, radius: 180, fill: 'rgba(15,122,95,0.12)', name: 'circle-bottom' }),
            new fabric.Rect({ left: 98, top: 128, width: 782, height: 812, rx: 34, ry: 34, fill: '#ffffff', shadow: '0 18px 32px rgba(21,39,33,0.08)', name: 'artist-card' }),
            hero,
            logo,
            makePillGroup(fabric, 'ARTIST SPOTLIGHT', { left: 980, top: 142, width: 300, height: 54, fill: '#0F7A5F', textColor: '#ffffff', name: 'artist-pill' }),
            new fabric.Textbox('Meet the Maker', { left: 972, top: 244, width: 700, fontFamily: 'Inter', fontSize: 92, fontWeight: 900, lineHeight: 0.98, fill: '#103729', editable: true, name: 'artist-title' }),
            new fabric.Textbox('Use this template for creator bios, featured interviews, project launches, or portfolio highlights. Replace the left image and edit the right-side copy blocks.', { left: 976, top: 454, width: 640, fontFamily: 'Inter', fontSize: 28, lineHeight: 1.46, fill: '#4E675C', editable: true, name: 'artist-description' }),
            makeInfoChip(fabric, 'Name', 'Taylor Rivers', { left: 976, top: 656, width: 280, height: 82, fill: '#ffffff', labelColor: '#6B7280', valueColor: '#103729', name: 'name-chip' }),
            makeInfoChip(fabric, 'Focus', 'Mixed Media', { left: 1274, top: 656, width: 300, height: 82, fill: '#ffffff', labelColor: '#6B7280', valueColor: '#103729', name: 'focus-chip' }),
            makeInfoChip(fabric, 'City', 'Manchester', { left: 976, top: 758, width: 240, height: 82, fill: '#ffffff', labelColor: '#6B7280', valueColor: '#103729', name: 'city-chip' }),
            makeInfoChip(fabric, 'Since', '2018', { left: 1234, top: 758, width: 180, height: 82, fill: '#ffffff', labelColor: '#6B7280', valueColor: '#103729', name: 'since-chip' }),
            makeButtonGroup(fabric, 'Add portfolio link', { left: 976, top: 876, width: 340, height: 70, fill: '#103729', textColor: '#ffffff', name: 'portfolio-button' })
        ];

        canvas.add(...objects);
        return createCanvasJSON(canvas);
    }

    async function buildWorkshopFlyerTemplate(fabric) {
        const canvas = new fabric.StaticCanvas(null, {
            width: 1920,
            height: 1080,
            backgroundColor: '#FFF8EE'
        });

        const hero = await loadImage(fabric, createPhotoPlaceholder('Workshop image placeholder', '#8B5CF6', '#F3ECFF'));
        hero.set({ left: 1050, top: 118, scaleX: 0.88, scaleY: 0.88, name: 'workshop-image' });

        const badge = await loadImage(fabric, createSticker('JOIN', 'LIVE', '#8B5CF6', '#ffffff'));
        badge.set({ left: 1436, top: 704, scaleX: 0.7, scaleY: 0.7, name: 'join-badge' });

        const objects = [
            new fabric.Rect({ left: 86, top: 84, width: 1748, height: 912, rx: 36, ry: 36, fill: '#FFFDF9', stroke: '#EADCCA', strokeWidth: 2, name: 'workshop-panel' }),
            new fabric.Rect({ left: 104, top: 102, width: 900, height: 876, rx: 34, ry: 34, fill: '#171923', name: 'content-column' }),
            hero,
            badge,
            makePillGroup(fabric, 'MASTERCLASS / 2 HOURS', { left: 152, top: 154, width: 332, height: 54, fill: '#F59E0B', textColor: '#171923', name: 'masterclass-pill' }),
            new fabric.Textbox('Creative Workshop Flyer', { left: 148, top: 252, width: 710, fontFamily: 'Inter', fontSize: 88, fontWeight: 900, lineHeight: 0.98, fill: '#ffffff', editable: true, name: 'workshop-title' }),
            new fabric.Textbox('Promote a talk, class, online session, or training event. Replace the right image, update the timing chips, and customize the CTA.', { left: 152, top: 474, width: 646, fontFamily: 'Inter', fontSize: 28, lineHeight: 1.45, fill: 'rgba(255,255,255,0.76)', editable: true, name: 'workshop-description' }),
            makeInfoChip(fabric, 'Date', '06 Oct 2026', { left: 152, top: 650, width: 232, height: 82, fill: '#ffffff', valueColor: '#171923', name: 'chip-date' }),
            makeInfoChip(fabric, 'Time', '6:00 PM', { left: 404, top: 650, width: 204, height: 82, fill: '#ffffff', valueColor: '#171923', name: 'chip-time' }),
            makeInfoChip(fabric, 'Mode', 'Online', { left: 628, top: 650, width: 188, height: 82, fill: '#ffffff', valueColor: '#171923', name: 'chip-mode' }),
            makeButtonGroup(fabric, 'Register now', { left: 152, top: 796, width: 280, height: 70, fill: '#F59E0B', textColor: '#171923', name: 'register-button' }),
            new fabric.Textbox('Speaker / Host\nAdd the session leader name here\n\nIncludes\nWorkbook, Q&A, live demo', { left: 1090, top: 770, width: 430, fontFamily: 'Inter', fontSize: 24, lineHeight: 1.5, fill: '#171923', editable: true, name: 'workshop-side-copy' })
        ];

        canvas.add(...objects);
        return createCanvasJSON(canvas);
    }

    async function buildShowcaseLaunchTemplate(fabric) {
        const canvas = new fabric.StaticCanvas(null, {
            width: 1920,
            height: 1080,
            backgroundColor: '#F6F6FA'
        });

        const hero = await loadImage(fabric, createPhotoPlaceholder('Product / project image', '#242C5B', '#EEF1FF'));
        hero.set({ left: 1022, top: 150, scaleX: 0.9, scaleY: 0.9, name: 'launch-image' });

        const logo = await loadImage(fabric, createLogoBadge('SC', 'Showcase Launch', 'brand reveal'));
        logo.set({ left: 114, top: 66, name: 'launch-logo' });

        const objects = [
            new fabric.Rect({ left: 84, top: 90, width: 1750, height: 900, rx: 42, ry: 42, fill: '#ffffff', shadow: '0 18px 36px rgba(35,44,91,0.08)', name: 'launch-shell' }),
            new fabric.Circle({ left: 1302, top: 632, radius: 196, fill: 'rgba(36,44,91,0.08)', name: 'circle-right' }),
            new fabric.Circle({ left: 778, top: 110, radius: 90, fill: 'rgba(123,92,255,0.12)', name: 'circle-mid' }),
            hero,
            logo,
            makePillGroup(fabric, 'NEW SHOWCASE TEMPLATE', { left: 126, top: 170, width: 348, height: 54, fill: '#242C5B', textColor: '#ffffff', name: 'launch-pill' }),
            new fabric.Textbox('Launch Your Next Feature', { left: 126, top: 266, width: 700, fontFamily: 'Inter', fontSize: 92, fontWeight: 900, lineHeight: 0.96, fill: '#111827', editable: true, name: 'launch-title' }),
            new fabric.Textbox('A clean, modular marketing layout for product showcases, spotlight campaigns, service highlights, or portfolio reveals.', { left: 130, top: 492, width: 620, fontFamily: 'Inter', fontSize: 28, lineHeight: 1.46, fill: '#5A6478', editable: true, name: 'launch-description' }),
            makeInfoChip(fabric, 'Audience', 'Creative teams', { left: 130, top: 678, width: 264, height: 84, fill: '#F3F5FB', valueColor: '#242C5B', name: 'launch-audience' }),
            makeInfoChip(fabric, 'Format', '16:9 board', { left: 412, top: 678, width: 246, height: 84, fill: '#F3F5FB', valueColor: '#242C5B', name: 'launch-format' }),
            makeInfoChip(fabric, 'Status', 'Editable', { left: 676, top: 678, width: 218, height: 84, fill: '#F3F5FB', valueColor: '#242C5B', name: 'launch-status' }),
            makeButtonGroup(fabric, 'Add your CTA', { left: 130, top: 824, width: 252, height: 68, fill: '#242C5B', textColor: '#ffffff', name: 'launch-cta' }),
            makeBadgeCard(fabric, 'PLACEHOLDER IMAGE', { left: 1380, top: 842, width: 290, height: 62, fill: '#7B5CFF', textColor: '#ffffff', name: 'launch-tag' })
        ];

        canvas.add(...objects);
        return createCanvasJSON(canvas);
    }

    window.EDITOR_TEMPLATE_PROPS = TEMPLATE_SERIALIZE_PROPS;
    window.EDITOR_TEMPLATES = [
        createGeneratedHonourBoardEntry({
            id: 'honour-board-classic-black-gold',
            name: 'Honour Board',
            title: 'Honour Board',
            subtitle: 'Classic recognition board',
            description: 'Classic black and gold portrait honour board inspired by traditional school recognition plaques.',
            layout: 'portrait',
            plaqueWidth: 670,
            plaqueHeight: 1020,
            canvasBackground: '#F3EEE6',
            woodPalette: { start: '#111111', mid: '#2B2B2B', end: '#7A622D', grain: 'rgba(255,255,255,0.100)', highlight: 'rgba(255,236,181,0.080)', overlay: 'rgba(255,255,255,0.03)' },
            borderColor: '#D6B66C',
            innerBorderColor: '#F0D99A',
            textColor: '#F8ECC7',
            headingColor: '#D6B66C',
            badgeFill: '#F6DE94',
            badgeStroke: '#3D2B11',
            badgeStyle: 'shield-pair',
            topBandFill: '#D6B66C',
            columnCount: 2,
            rowCount: 20,
            startYear: 2008,
            labels: HONOUR_NAME_SETS.academic,
            organization: 'St. Andrew\'s College',
            thumb: { bgA: '#0F0F0F', bgB: '#7A622D', stroke: '#D6B66C', badgeFill: '#F6DE94', badgeStroke: '#3D2B11' }
        }),
        createGeneratedHonourBoardEntry({
            id: 'roll-of-honour-maroon-gold',
            name: 'Roll of Honour',
            title: 'Roll of Honour',
            subtitle: 'Annual honours and distinction',
            description: 'Formal maroon and gold portrait honour board with a centre medallion and elegant serif styling.',
            layout: 'portrait',
            plaqueWidth: 710,
            plaqueHeight: 1030,
            canvasBackground: '#F5EDE8',
            woodPalette: { start: '#3B0F18', mid: '#6F1F30', end: '#A56D28', grain: 'rgba(255,255,255,0.090)', highlight: 'rgba(255,223,170,0.080)', overlay: 'rgba(255,255,255,0.04)' },
            borderColor: '#EDC46F',
            innerBorderColor: '#F5D791',
            textColor: '#FFF1D6',
            headingColor: '#F0C97A',
            badgeFill: '#F7D889',
            badgeStroke: '#4B1D24',
            badgeStyle: 'medallion',
            topBandFill: '#EDC46F',
            columnCount: 2,
            rowCount: 18,
            startYear: 2010,
            labels: HONOUR_NAME_SETS.achievers,
            organization: 'Heritage Grammar School',
            style: 'arched',
            thumb: { bgA: '#4A1622', bgB: '#A56D28', stroke: '#EDC46F', badgeFill: '#F7D889', badgeStroke: '#4B1D24' }
        }),
        createGeneratedHonourBoardEntry({
            "id": "academic-excellence-navy",
            "name": "Academic Excellence",
            "title": "Academic Excellence",
            "subtitle": "Senior scholars and honours",
            "description": "Wide navy and gold landscape board designed for multi-column academic recognition.",
            "layout": "landscape",
            "plaqueWidth": 1380,
            "plaqueHeight": 820,
            "canvasBackground": "#EEF1F6",
            "woodPalette": {
                        "start": "#0B2340",
                        "mid": "#173D6E",
                        "end": "#7D6830",
                        "grain": "rgba(255,255,255,0.090)",
                        "highlight": "rgba(255,227,171,0.060)",
                        "overlay": "rgba(255,255,255,0.04)"
            },
            "borderColor": "#D9BE77",
            "innerBorderColor": "#F2DDA6",
            "textColor": "#F8F1D6",
            "headingColor": "#D9BE77",
            "badgeFill": "#EED186",
            "badgeStroke": "#1A2545",
            "badgeStyle": "laurel",
            "topBandFill": "#D9BE77",
            "columnCount": 4,
            "rowCount": 20,
            "startYear": 2007,
            "labels": HONOUR_NAME_SETS.academic,
            "organization": "Bluewater Academy",
            "style": "panelled",
            "showHeadingBoxes": true,
            "thumb": {
                        "bgA": "#102746",
                        "bgB": "#7D6830",
                        "stroke": "#D9BE77",
                        "badgeFill": "#EED186",
                        "badgeStroke": "#1A2545"
            }
}),
        createGeneratedHonourBoardEntry({
            "id": "student-achievements-walnut",
            "name": "Student Achievements",
            "title": "Student Achievements",
            "subtitle": "Outstanding performance and contribution",
            "description": "Walnut portrait board with a classic medallion crest and balanced two-column layout.",
            "layout": "portrait",
            "plaqueWidth": 760,
            "plaqueHeight": 1020,
            "canvasBackground": "#F2ECE4",
            "woodPalette": {
                        "start": "#4B2F1D",
                        "mid": "#765037",
                        "end": "#B48554",
                        "grain": "rgba(255,248,225,0.080)",
                        "highlight": "rgba(255,235,200,0.060)",
                        "overlay": "rgba(255,255,255,0.04)"
            },
            "borderColor": "#D9B67A",
            "innerBorderColor": "#E8C791",
            "textColor": "#FFF1DA",
            "headingColor": "#D9B67A",
            "badgeFill": "#EBC98C",
            "badgeStroke": "#3F2817",
            "badgeStyle": "medallion",
            "topBandFill": "#D9B67A",
            "columnCount": 3,
            "rowCount": 21,
            "startYear": 2011,
            "labels": HONOUR_NAME_SETS.achievers,
            "organization": "Crestview College",
            "style": "arched",
            "thumb": {
                        "bgA": "#4B2F1D",
                        "bgB": "#B48554",
                        "stroke": "#D9B67A",
                        "badgeFill": "#EBC98C",
                        "badgeStroke": "#3F2817"
            }
}),
        createGeneratedHonourBoardEntry({
            "id": "sports-honour-green",
            "name": "Sports Honour Board",
            "title": "Sports Honour Board",
            "subtitle": "Club and interschool champions",
            "description": "Dark green landscape board with cup crest and strong section dividers for sports winners.",
            "layout": "landscape",
            "plaqueWidth": 1280,
            "plaqueHeight": 800,
            "canvasBackground": "#EEF2EB",
            "woodPalette": {
                        "start": "#0C2F1D",
                        "mid": "#185638",
                        "end": "#856A2F",
                        "grain": "rgba(255,255,255,0.080)",
                        "highlight": "rgba(255,231,173,0.060)",
                        "overlay": "rgba(255,255,255,0.04)"
            },
            "borderColor": "#DABE6E",
            "innerBorderColor": "#F0D89C",
            "textColor": "#F4EED6",
            "headingColor": "#DABE6E",
            "badgeFill": "#E5C878",
            "badgeStroke": "#274126",
            "badgeStyle": "cup",
            "topBandFill": "#DABE6E",
            "columnCount": 3,
            "rowCount": 18,
            "startYear": 2012,
            "labels": HONOUR_NAME_SETS.sports,
            "organization": "Merryford Sports Club",
            "style": "panelled",
            "showHeadingBoxes": true,
            "thumb": {
                        "bgA": "#0E3A24",
                        "bgB": "#856A2F",
                        "stroke": "#DABE6E",
                        "badgeFill": "#E5C878",
                        "badgeStroke": "#274126"
            }
}),
        createGeneratedHonourBoardEntry({
            "id": "staff-recognition-burgundy",
            "name": "Staff Recognition",
            "title": "Staff Recognition",
            "subtitle": "Commitment, leadership and service",
            "description": "Burgundy and cream portrait honour board for staff awards and long-service recognition.",
            "layout": "portrait",
            "plaqueWidth": 690,
            "plaqueHeight": 1015,
            "canvasBackground": "#F3EAEA",
            "woodPalette": {
                        "start": "#461824",
                        "mid": "#7A2638",
                        "end": "#B59363",
                        "grain": "rgba(255,255,255,0.080)",
                        "highlight": "rgba(255,227,194,0.060)",
                        "overlay": "rgba(255,255,255,0.04)"
            },
            "borderColor": "#F0D4AA",
            "innerBorderColor": "#F6E1BF",
            "textColor": "#FFF5E8",
            "headingColor": "#F0D4AA",
            "badgeFill": "#F4D7AF",
            "badgeStroke": "#5B212B",
            "badgeStyle": "shield-pair",
            "topBandFill": "#F0D4AA",
            "columnCount": 2,
            "rowCount": 18,
            "startYear": 2009,
            "labels": HONOUR_NAME_SETS.staff,
            "organization": "Riverview College",
            "thumb": {
                        "bgA": "#4D1A27",
                        "bgB": "#B59363",
                        "stroke": "#F0D4AA",
                        "badgeFill": "#F4D7AF",
                        "badgeStroke": "#5B212B"
            }
}),
        createGeneratedHonourBoardEntry({
            "id": "top-performers-royal-blue",
            "name": "Top Performers",
            "title": "Top Performers",
            "subtitle": "Distinguished student awards",
            "description": "Royal blue and silver portrait board with a strong formal layout for top performer lists.",
            "layout": "portrait",
            "plaqueWidth": 650,
            "plaqueHeight": 1035,
            "canvasBackground": "#EEF1F7",
            "woodPalette": {
                        "start": "#102B67",
                        "mid": "#1E4DA1",
                        "end": "#98A3B8",
                        "grain": "rgba(255,255,255,0.080)",
                        "highlight": "rgba(255,255,255,0.060)",
                        "overlay": "rgba(255,255,255,0.05)"
            },
            "borderColor": "#D9E0EA",
            "innerBorderColor": "#F7FAFD",
            "textColor": "#F7FBFF",
            "headingColor": "#D9E0EA",
            "badgeFill": "#EEF3F8",
            "badgeStroke": "#415B8F",
            "badgeStyle": "shield-center",
            "topBandFill": "#D9E0EA",
            "columnCount": 2,
            "rowCount": 20,
            "startYear": 2013,
            "labels": HONOUR_NAME_SETS.achievers,
            "organization": "Summit Academy",
            "style": "modern",
            "thumb": {
                        "bgA": "#16357A",
                        "bgB": "#98A3B8",
                        "stroke": "#D9E0EA",
                        "badgeFill": "#EEF3F8",
                        "badgeStroke": "#415B8F"
            }
}),
        createGeneratedHonourBoardEntry({
            "id": "award-recipients-silver",
            "name": "Award Recipients",
            "title": "Award Recipients",
            "subtitle": "Annual prize and merit winners",
            "description": "Silver and charcoal landscape honour board with four neat recipient columns.",
            "layout": "landscape",
            "plaqueWidth": 1400,
            "plaqueHeight": 780,
            "canvasBackground": "#F2F2F2",
            "woodPalette": {
                        "start": "#5B6067",
                        "mid": "#7E858E",
                        "end": "#BCC3CA",
                        "grain": "rgba(255,255,255,0.070)",
                        "highlight": "rgba(255,255,255,0.080)",
                        "overlay": "rgba(255,255,255,0.05)"
            },
            "borderColor": "#1E1F23",
            "innerBorderColor": "#2E3137",
            "textColor": "#F7F8FA",
            "headingColor": "#1E1F23",
            "badgeFill": "#DDE3E8",
            "badgeStroke": "#1E1F23",
            "badgeStyle": "medallion",
            "topBandFill": "#1E1F23",
            "columnCount": 4,
            "rowCount": 20,
            "startYear": 2008,
            "labels": HONOUR_NAME_SETS.staff,
            "organization": "Westbridge School",
            "style": "modern",
            "showHeadingBoxes": true,
            "thumb": {
                        "bgA": "#636A72",
                        "bgB": "#BCC3CA",
                        "stroke": "#1E1F23",
                        "badgeFill": "#DDE3E8",
                        "badgeStroke": "#1E1F23"
            }
}),
        createGeneratedHonourBoardEntry({
            "id": "excellence-awards-forest",
            "name": "Excellence Awards",
            "title": "Excellence Awards",
            "subtitle": "Recognition for exceptional achievement",
            "description": "Forest green portrait board with ribbon crests and elegant award styling.",
            "layout": "portrait",
            "plaqueWidth": 720,
            "plaqueHeight": 1020,
            "canvasBackground": "#EFF2EC",
            "woodPalette": {
                        "start": "#143723",
                        "mid": "#23583A",
                        "end": "#9B7E38",
                        "grain": "rgba(255,255,255,0.070)",
                        "highlight": "rgba(255,235,188,0.060)",
                        "overlay": "rgba(255,255,255,0.04)"
            },
            "borderColor": "#E1C981",
            "innerBorderColor": "#F4DE9F",
            "textColor": "#FBF6E7",
            "headingColor": "#E1C981",
            "badgeFill": "#E9C874",
            "badgeStroke": "#6D2032",
            "badgeStyle": "ribbon-pair",
            "topBandFill": "#E1C981",
            "columnCount": 2,
            "rowCount": 18,
            "startYear": 2014,
            "labels": HONOUR_NAME_SETS.academic,
            "organization": "Forest Hill College",
            "thumb": {
                        "bgA": "#17412A",
                        "bgB": "#9B7E38",
                        "stroke": "#E1C981",
                        "badgeFill": "#E9C874",
                        "badgeStroke": "#6D2032"
            }
}),
        createGeneratedHonourBoardEntry({
            "id": "hall-of-honour-mahogany",
            "name": "Hall of Honour",
            "title": "Hall of Honour",
            "subtitle": "Legacy winners and distinguished names",
            "description": "Large mahogany landscape board inspired by traditional timber honour plaques.",
            "layout": "landscape",
            "plaqueWidth": 1480,
            "plaqueHeight": 790,
            "canvasBackground": "#F3ECE6",
            "woodPalette": {
                        "start": "#2B120D",
                        "mid": "#5D261C",
                        "end": "#A87949",
                        "grain": "rgba(255,255,255,0.060)",
                        "highlight": "rgba(255,237,209,0.050)",
                        "overlay": "rgba(255,255,255,0.04)"
            },
            "borderColor": "#DABB7A",
            "innerBorderColor": "#E9D5A3",
            "textColor": "#FFF3DE",
            "headingColor": "#DABB7A",
            "badgeFill": "#E9CE8B",
            "badgeStroke": "#4A261B",
            "badgeStyle": "laurel",
            "topBandFill": "#DABB7A",
            "columnCount": 3,
            "rowCount": 18,
            "startYear": 2006,
            "labels": HONOUR_NAME_SETS.alumni,
            "organization": "Kingston Preparatory",
            "style": "panelled",
            "thumb": {
                        "bgA": "#37160F",
                        "bgB": "#A87949",
                        "stroke": "#DABB7A",
                        "badgeFill": "#E9CE8B",
                        "badgeStroke": "#4A261B"
            }
}),
        createGeneratedHonourBoardEntry({
            "id": "leadership-roll-slate",
            "name": "Leadership Roll",
            "title": "Leadership Roll",
            "subtitle": "Captains, prefects and student leaders",
            "description": "Slate and silver portrait board for leadership appointments and recognition.",
            "layout": "portrait",
            "plaqueWidth": 640,
            "plaqueHeight": 1040,
            "canvasBackground": "#F0F2F5",
            "woodPalette": {
                        "start": "#20252D",
                        "mid": "#3C4655",
                        "end": "#9CA5B0",
                        "grain": "rgba(255,255,255,0.080)",
                        "highlight": "rgba(255,255,255,0.060)",
                        "overlay": "rgba(255,255,255,0.04)"
            },
            "borderColor": "#DCE4EC",
            "innerBorderColor": "#F9FBFD",
            "textColor": "#F7FAFD",
            "headingColor": "#DCE4EC",
            "badgeFill": "#EEF3F7",
            "badgeStroke": "#293342",
            "badgeStyle": "shield-center",
            "topBandFill": "#DCE4EC",
            "columnCount": 1,
            "rowCount": 14,
            "startYear": 2012,
            "labels": HONOUR_NAME_SETS.leadership,
            "organization": "Northfield College",
            "style": "modern",
            "thumb": {
                        "bgA": "#2A3038",
                        "bgB": "#9CA5B0",
                        "stroke": "#DCE4EC",
                        "badgeFill": "#EEF3F7",
                        "badgeStroke": "#293342"
            }
}),
        createGeneratedHonourBoardEntry({
            "id": "house-champions-cherry",
            "name": "House Champions",
            "title": "House Champions",
            "subtitle": "Inter-house annual winners",
            "description": "Cherry wood landscape honour board with four sections for house champions across the years.",
            "layout": "landscape",
            "plaqueWidth": 1320,
            "plaqueHeight": 800,
            "canvasBackground": "#F4ECE7",
            "woodPalette": {
                        "start": "#4D1C1C",
                        "mid": "#7F2F2F",
                        "end": "#B38B4E",
                        "grain": "rgba(255,255,255,0.060)",
                        "highlight": "rgba(255,232,198,0.050)",
                        "overlay": "rgba(255,255,255,0.04)"
            },
            "borderColor": "#F0D08C",
            "innerBorderColor": "#F7E1A7",
            "textColor": "#FFF4E2",
            "headingColor": "#F0D08C",
            "badgeFill": "#F3D790",
            "badgeStroke": "#5C2323",
            "badgeStyle": "shield-pair",
            "topBandFill": "#F0D08C",
            "columnCount": 4,
            "rowCount": 20,
            "startYear": 2010,
            "labels": HONOUR_NAME_SETS.houses,
            "organization": "Marlowe House System",
            "showHeadingBoxes": true,
            "thumb": {
                        "bgA": "#5C2323",
                        "bgB": "#B38B4E",
                        "stroke": "#F0D08C",
                        "badgeFill": "#F3D790",
                        "badgeStroke": "#5C2323"
            }
}),
        createGeneratedHonourBoardEntry({
            "id": "community-service-oak",
            "name": "Community Service",
            "title": "Community Service",
            "subtitle": "Recognition for impact and generosity",
            "description": "Oak portrait honour board for service awards, community recognition and citizenship honours.",
            "layout": "portrait",
            "plaqueWidth": 740,
            "plaqueHeight": 1025,
            "canvasBackground": "#F1ECE4",
            "woodPalette": {
                        "start": "#6A482A",
                        "mid": "#9B6B43",
                        "end": "#D1A469",
                        "grain": "rgba(255,255,255,0.060)",
                        "highlight": "rgba(255,243,220,0.060)",
                        "overlay": "rgba(255,255,255,0.04)"
            },
            "borderColor": "#4E3219",
            "innerBorderColor": "#765232",
            "textColor": "#2B190A",
            "headingColor": "#4E3219",
            "badgeFill": "#DBC18D",
            "badgeStroke": "#4E3219",
            "badgeStyle": "medallion",
            "topBandFill": "#4E3219",
            "columnCount": 2,
            "rowCount": 18,
            "startYear": 2011,
            "labels": HONOUR_NAME_SETS.service,
            "organization": "Community House Awards",
            "footerColor": "#4E3219",
            "subtitleColor": "#6B4727",
            "thumb": {
                        "bgA": "#7A5330",
                        "bgB": "#D1A469",
                        "stroke": "#4E3219",
                        "badgeFill": "#DBC18D",
                        "badgeStroke": "#4E3219"
            }
}),
        createGeneratedHonourBoardEntry({
            "id": "arts-distinction-plum",
            "name": "Arts Distinction",
            "title": "Arts Distinction",
            "subtitle": "Creative excellence and performance honours",
            "description": "Deep plum portrait board with gold details for arts, music and performance recognition.",
            "layout": "portrait",
            "plaqueWidth": 680,
            "plaqueHeight": 1005,
            "canvasBackground": "#F3EEF5",
            "woodPalette": {
                        "start": "#341533",
                        "mid": "#5A2360",
                        "end": "#A98347",
                        "grain": "rgba(255,255,255,0.070)",
                        "highlight": "rgba(255,233,201,0.060)",
                        "overlay": "rgba(255,255,255,0.04)"
            },
            "borderColor": "#E0C27B",
            "innerBorderColor": "#F4DB9E",
            "textColor": "#FFF1E2",
            "headingColor": "#E0C27B",
            "badgeFill": "#E8CE8A",
            "badgeStroke": "#3A1836",
            "badgeStyle": "laurel",
            "topBandFill": "#E0C27B",
            "columnCount": 2,
            "rowCount": 18,
            "startYear": 2015,
            "labels": HONOUR_NAME_SETS.arts,
            "organization": "Creative Arts Department",
            "thumb": {
                        "bgA": "#3D1840",
                        "bgB": "#A98347",
                        "stroke": "#E0C27B",
                        "badgeFill": "#E8CE8A",
                        "badgeStroke": "#3A1836"
            }
}),
        createGeneratedHonourBoardEntry({
            "id": "graduate-honours-midnight",
            "name": "Graduate Honours",
            "title": "Graduate Honours",
            "subtitle": "Distinguished graduating classes",
            "description": "Midnight blue landscape board with silver borders and strong graduation recognition styling.",
            "layout": "landscape",
            "plaqueWidth": 1440,
            "plaqueHeight": 790,
            "canvasBackground": "#EEF1F5",
            "woodPalette": {
                        "start": "#0A1A34",
                        "mid": "#17315B",
                        "end": "#8D97A8",
                        "grain": "rgba(255,255,255,0.070)",
                        "highlight": "rgba(255,255,255,0.070)",
                        "overlay": "rgba(255,255,255,0.04)"
            },
            "borderColor": "#E4E8EE",
            "innerBorderColor": "#FAFBFD",
            "textColor": "#F8FBFF",
            "headingColor": "#E4E8EE",
            "badgeFill": "#F2F5F9",
            "badgeStroke": "#223452",
            "badgeStyle": "medallion",
            "topBandFill": "#E4E8EE",
            "columnCount": 3,
            "rowCount": 18,
            "startYear": 2005,
            "labels": HONOUR_NAME_SETS.alumni,
            "organization": "Graduation Honours Board",
            "style": "modern",
            "showHeadingBoxes": true,
            "thumb": {
                        "bgA": "#11254B",
                        "bgB": "#8D97A8",
                        "stroke": "#E4E8EE",
                        "badgeFill": "#F2F5F9",
                        "badgeStroke": "#223452"
            }
}),
        createGeneratedHonourBoardEntry({
            "id": "innovation-awards-charcoal",
            "name": "Innovation Awards",
            "title": "Innovation Awards",
            "subtitle": "STEM, design and future-thinking awards",
            "description": "Charcoal and antique gold landscape board with crisp columns for innovation award winners.",
            "layout": "landscape",
            "plaqueWidth": 1400,
            "plaqueHeight": 780,
            "canvasBackground": "#F2EFEA",
            "woodPalette": {
                        "start": "#171717",
                        "mid": "#343434",
                        "end": "#8F7443",
                        "grain": "rgba(255,255,255,0.070)",
                        "highlight": "rgba(255,228,176,0.050)",
                        "overlay": "rgba(255,255,255,0.04)"
            },
            "borderColor": "#D8B76C",
            "innerBorderColor": "#E8CE8D",
            "textColor": "#F8F0D8",
            "headingColor": "#D8B76C",
            "badgeFill": "#E7C980",
            "badgeStroke": "#2A2112",
            "badgeStyle": "cup",
            "topBandFill": "#D8B76C",
            "columnCount": 4,
            "rowCount": 20,
            "startYear": 2011,
            "labels": HONOUR_NAME_SETS.innovation,
            "organization": "Future Lab Institute",
            "style": "panelled",
            "showHeadingBoxes": true,
            "thumb": {
                        "bgA": "#1B1B1B",
                        "bgB": "#8F7443",
                        "stroke": "#D8B76C",
                        "badgeFill": "#E7C980",
                        "badgeStroke": "#2A2112"
            }
}),
        createGeneratedHonourBoardEntry({
            "id": "scholars-roll-heritage",
            "name": "Scholars Roll",
            "title": "Scholars Roll",
            "subtitle": "Merit scholars and top academic honours",
            "description": "Traditional heritage-oak portrait board styled for scholar lists and merit recognition.",
            "layout": "portrait",
            "plaqueWidth": 700,
            "plaqueHeight": 1040,
            "canvasBackground": "#F2ECE1",
            "woodPalette": {
                        "start": "#8A6038",
                        "mid": "#B38150",
                        "end": "#DAB27A",
                        "grain": "rgba(119,70,28,0.180)",
                        "highlight": "rgba(255,249,235,0.080)",
                        "overlay": "rgba(255,255,255,0.05)"
            },
            "borderColor": "#5C3B1A",
            "innerBorderColor": "#856039",
            "textColor": "#2D1B0A",
            "headingColor": "#5C3B1A",
            "badgeFill": "#E1CAA2",
            "badgeStroke": "#5C3B1A",
            "badgeStyle": "shield-center",
            "topBandFill": "#5C3B1A",
            "columnCount": 2,
            "rowCount": 20,
            "startYear": 2007,
            "labels": HONOUR_NAME_SETS.academic,
            "organization": "Heritage Scholars Board",
            "footerColor": "#5C3B1A",
            "subtitleColor": "#7A5834",
            "thumb": {
                        "bgA": "#94663B",
                        "bgB": "#DAB27A",
                        "stroke": "#5C3B1A",
                        "badgeFill": "#E1CAA2",
                        "badgeStroke": "#5C3B1A"
            }
}),
        createGeneratedHonourBoardEntry({
            "id": "distinguished-alumni-espresso",
            "name": "Distinguished Alumni",
            "title": "Distinguished Alumni",
            "subtitle": "Celebrating notable graduates and legacy",
            "description": "Espresso and ivory portrait board with an elegant memorial-style centre badge.",
            "layout": "portrait",
            "plaqueWidth": 760,
            "plaqueHeight": 1020,
            "canvasBackground": "#F1ECE7",
            "woodPalette": {
                        "start": "#221713",
                        "mid": "#4A3127",
                        "end": "#9F7858",
                        "grain": "rgba(255,255,255,0.060)",
                        "highlight": "rgba(255,241,223,0.050)",
                        "overlay": "rgba(255,255,255,0.04)"
            },
            "borderColor": "#E9DCC6",
            "innerBorderColor": "#FAF2E7",
            "textColor": "#FFF8F1",
            "headingColor": "#E9DCC6",
            "badgeFill": "#F1E2CF",
            "badgeStroke": "#433028",
            "badgeStyle": "medallion",
            "topBandFill": "#E9DCC6",
            "columnCount": 2,
            "rowCount": 18,
            "startYear": 2004,
            "labels": HONOUR_NAME_SETS.alumni,
            "organization": "Distinguished Alumni Roll",
            "style": "arched",
            "thumb": {
                        "bgA": "#2C1D18",
                        "bgB": "#9F7858",
                        "stroke": "#E9DCC6",
                        "badgeFill": "#F1E2CF",
                        "badgeStroke": "#433028"
            }
}),
        createGeneratedHonourBoardEntry({
            "id": "sports-captains-black-silver",
            "name": "Sports Captains",
            "title": "Sports Captains",
            "subtitle": "Leadership honours across all sporting codes",
            "description": "Black and silver landscape board with clean dividers for captain recognition.",
            "layout": "landscape",
            "plaqueWidth": 1340,
            "plaqueHeight": 800,
            "canvasBackground": "#F1F2F4",
            "woodPalette": {
                        "start": "#111111",
                        "mid": "#272727",
                        "end": "#8D9097",
                        "grain": "rgba(255,255,255,0.060)",
                        "highlight": "rgba(255,255,255,0.060)",
                        "overlay": "rgba(255,255,255,0.04)"
            },
            "borderColor": "#E5E7EB",
            "innerBorderColor": "#F7F8FA",
            "textColor": "#FBFCFD",
            "headingColor": "#E5E7EB",
            "badgeFill": "#F0F2F4",
            "badgeStroke": "#202327",
            "badgeStyle": "shield-pair",
            "topBandFill": "#E5E7EB",
            "columnCount": 3,
            "rowCount": 18,
            "startYear": 2010,
            "labels": HONOUR_NAME_SETS.leadership,
            "organization": "Elite Sports Programme",
            "style": "modern",
            "showHeadingBoxes": true,
            "thumb": {
                        "bgA": "#151515",
                        "bgB": "#8D9097",
                        "stroke": "#E5E7EB",
                        "badgeFill": "#F0F2F4",
                        "badgeStroke": "#202327"
            }
}),
        createGeneratedHonourBoardEntry({
            "id": "service-excellence-teak",
            "name": "Service Excellence",
            "title": "Service Excellence",
            "subtitle": "Outstanding contribution and commitment",
            "description": "Warm teak portrait board with three sections for service excellence recipients.",
            "layout": "portrait",
            "plaqueWidth": 730,
            "plaqueHeight": 1035,
            "canvasBackground": "#F3EEE8",
            "woodPalette": {
                        "start": "#5B3D26",
                        "mid": "#8A5A36",
                        "end": "#C98B58",
                        "grain": "rgba(255,255,255,0.060)",
                        "highlight": "rgba(255,245,224,0.060)",
                        "overlay": "rgba(255,255,255,0.05)"
            },
            "borderColor": "#F1D494",
            "innerBorderColor": "#F8E3B4",
            "textColor": "#FFF5E4",
            "headingColor": "#F1D494",
            "badgeFill": "#F2D89A",
            "badgeStroke": "#5B3D26",
            "badgeStyle": "laurel",
            "topBandFill": "#F1D494",
            "columnCount": 3,
            "rowCount": 18,
            "startYear": 2012,
            "labels": HONOUR_NAME_SETS.service,
            "organization": "Service Excellence Board",
            "thumb": {
                        "bgA": "#68452B",
                        "bgB": "#C98B58",
                        "stroke": "#F1D494",
                        "badgeFill": "#F2D89A",
                        "badgeStroke": "#5B3D26"
            }
}),
        createGeneratedHonourBoardEntry({
            "id": "heritage-roll-darkbrown",
            "name": "Heritage Roll",
            "title": "Heritage Roll",
            "subtitle": "Legacy honour board and annual recognition",
            "description": "Dark brown portrait honour board with antique gold framing for formal institutional recognition.",
            "layout": "portrait",
            "plaqueWidth": 720,
            "plaqueHeight": 1045,
            "canvasBackground": "#F3ECE6",
            "woodPalette": {
                        "start": "#2B1A14",
                        "mid": "#4A2E24",
                        "end": "#7A4D37",
                        "grain": "rgba(255,255,255,0.055)",
                        "highlight": "rgba(255,237,216,0.055)",
                        "overlay": "rgba(255,255,255,0.04)"
            },
            "borderColor": "#DFC28C",
            "innerBorderColor": "#F3DDB0",
            "textColor": "#FFF3DF",
            "headingColor": "#DFC28C",
            "badgeFill": "#E8CD97",
            "badgeStroke": "#3A241C",
            "badgeStyle": "medallion",
            "topBandFill": "#DFC28C",
            "columnCount": 2,
            "rowCount": 20,
            "startYear": 2006,
            "labels": HONOUR_NAME_SETS.alumni,
            "organization": "Heritage Honours Society",
            "style": "arched",
            "thumb": {
                        "bgA": "#342018",
                        "bgB": "#7A4D37",
                        "stroke": "#DFC28C",
                        "badgeFill": "#E8CD97",
                        "badgeStroke": "#3A241C"
            }
}),
        createGeneratedHonourBoardEntry({
            "id": "merit-board-camel",
            "name": "Merit Board",
            "title": "Merit Board",
            "subtitle": "Academic and leadership merit recipients",
            "description": "Camel landscape honour board with soft timber tones and clean, formal multi-column sections.",
            "layout": "landscape",
            "plaqueWidth": 1420,
            "plaqueHeight": 790,
            "canvasBackground": "#F7F1E8",
            "woodPalette": {
                        "start": "#B88D5B",
                        "mid": "#D1A46C",
                        "end": "#E3BE88",
                        "grain": "rgba(122,83,35,0.110)",
                        "highlight": "rgba(255,249,233,0.090)",
                        "overlay": "rgba(255,255,255,0.05)"
            },
            "borderColor": "#6C4825",
            "innerBorderColor": "#8E653A",
            "textColor": "#3B2410",
            "headingColor": "#6C4825",
            "badgeFill": "#F0D7A8",
            "badgeStroke": "#6C4825",
            "badgeStyle": "shield-pair",
            "topBandFill": "#6C4825",
            "columnCount": 4,
            "rowCount": 20,
            "startYear": 2010,
            "labels": HONOUR_NAME_SETS.academic,
            "organization": "Merit Scholars Board",
            "style": "panelled",
            "showHeadingBoxes": true,
            "footerColor": "#6C4825",
            "subtitleColor": "#7E5730",
            "thumb": {
                        "bgA": "#BE915D",
                        "bgB": "#E3BE88",
                        "stroke": "#6C4825",
                        "badgeFill": "#F0D7A8",
                        "badgeStroke": "#6C4825"
            }
}),
        createGeneratedHonourBoardEntry({
            "id": "champions-panel-lightbrown",
            "name": "Champions Panel",
            "title": "Champions Panel",
            "subtitle": "Season winners and championship honours",
            "description": "Light brown landscape board with broad spacing and elegant headings for sports or house champions.",
            "layout": "landscape",
            "plaqueWidth": 1360,
            "plaqueHeight": 780,
            "canvasBackground": "#F5EFE8",
            "woodPalette": {
                        "start": "#C79A68",
                        "mid": "#DDB281",
                        "end": "#EBCDA6",
                        "grain": "rgba(133,91,42,0.100)",
                        "highlight": "rgba(255,250,236,0.090)",
                        "overlay": "rgba(255,255,255,0.05)"
            },
            "borderColor": "#5E3B1D",
            "innerBorderColor": "#87603B",
            "textColor": "#2F1B09",
            "headingColor": "#5E3B1D",
            "badgeFill": "#EDD8B1",
            "badgeStroke": "#5E3B1D",
            "badgeStyle": "cup",
            "topBandFill": "#5E3B1D",
            "columnCount": 3,
            "rowCount": 18,
            "startYear": 2012,
            "labels": HONOUR_NAME_SETS.sports,
            "organization": "Championship Honours Board",
            "footerColor": "#5E3B1D",
            "subtitleColor": "#744B29",
            "thumb": {
                        "bgA": "#C99D6B",
                        "bgB": "#EBCDA6",
                        "stroke": "#5E3B1D",
                        "badgeFill": "#EDD8B1",
                        "badgeStroke": "#5E3B1D"
            }
}),
        createGeneratedHonourBoardEntry({
            "id": "recognition-roll-cocoa",
            "name": "Recognition Roll",
            "title": "Recognition Roll",
            "subtitle": "Service, culture and community honours",
            "description": "Cocoa brown portrait honour board with warm camel trims and a refined formal presentation.",
            "layout": "portrait",
            "plaqueWidth": 700,
            "plaqueHeight": 1030,
            "canvasBackground": "#F2ECE7",
            "woodPalette": {
                        "start": "#3A241B",
                        "mid": "#654232",
                        "end": "#B68A60",
                        "grain": "rgba(255,255,255,0.060)",
                        "highlight": "rgba(255,240,219,0.060)",
                        "overlay": "rgba(255,255,255,0.04)"
            },
            "borderColor": "#E4C68E",
            "innerBorderColor": "#F3DBAA",
            "textColor": "#FFF5E8",
            "headingColor": "#E4C68E",
            "badgeFill": "#ECD2A1",
            "badgeStroke": "#4A3025",
            "badgeStyle": "laurel",
            "topBandFill": "#E4C68E",
            "columnCount": 3,
            "rowCount": 18,
            "startYear": 2011,
            "labels": HONOUR_NAME_SETS.service,
            "organization": "Recognition & Service Roll",
            "thumb": {
                        "bgA": "#442A1F",
                        "bgB": "#B68A60",
                        "stroke": "#E4C68E",
                        "badgeFill": "#ECD2A1",
                        "badgeStroke": "#4A3025"
            }
}),
        createGeneratedHonourBoardEntry({
            "id": "scholars-plaque-sandstone",
            "name": "Scholars Plaque",
            "title": "Scholars Plaque",
            "subtitle": "Top performers and distinguished scholars",
            "description": "Sandstone light-brown portrait board with camel framing and traditional scholar honour-board styling.",
            "layout": "portrait",
            "plaqueWidth": 760,
            "plaqueHeight": 1040,
            "canvasBackground": "#F6F1EA",
            "woodPalette": {
                        "start": "#A97849",
                        "mid": "#C79664",
                        "end": "#E2BF92",
                        "grain": "rgba(121,80,34,0.120)",
                        "highlight": "rgba(255,248,232,0.085)",
                        "overlay": "rgba(255,255,255,0.05)"
            },
            "borderColor": "#5B3719",
            "innerBorderColor": "#845B33",
            "textColor": "#2D1908",
            "headingColor": "#5B3719",
            "badgeFill": "#EAD1A4",
            "badgeStroke": "#5B3719",
            "badgeStyle": "shield-center",
            "topBandFill": "#5B3719",
            "columnCount": 2,
            "rowCount": 20,
            "startYear": 2009,
            "labels": HONOUR_NAME_SETS.academic,
            "organization": "Scholars Honour Board",
            "footerColor": "#5B3719",
            "subtitleColor": "#6F4927",
            "thumb": {
                        "bgA": "#AE7D4D",
                        "bgB": "#E2BF92",
                        "stroke": "#5B3719",
                        "badgeFill": "#EAD1A4",
                        "badgeStroke": "#5B3719"
            }
})
    ];
})();
