const normalizeDimension = (value, fallback) => {
    const numeric = Number(value);

    return Number.isFinite(numeric) && numeric > 0 ? numeric : fallback;
};

const round = (value, precision = 3) => Number(Number(value).toFixed(precision));

const sampleCubicPoint = (start, control1, control2, end, t) => {
    const inv = 1 - t;
    const inv2 = inv * inv;
    const t2 = t * t;

    return {
        x:
            inv2 * inv * start.x +
            3 * inv2 * t * control1.x +
            3 * inv * t2 * control2.x +
            t2 * t * end.x,
        y:
            inv2 * inv * start.y +
            3 * inv2 * t * control1.y +
            3 * inv * t2 * control2.y +
            t2 * t * end.y,
    };
};

const sampleCubicCurve = (start, control1, control2, end, segments = 4) => {
    const points = [];

    for (let index = 1; index <= segments; index += 1) {
        const t = index / segments;
        points.push(sampleCubicPoint(start, control1, control2, end, t));
    }

    return points;
};

export const getCanonicalHillGeometry = (width, height, bottomRadius = 20) => {
    const w = normalizeDimension(width, 1);
    const h = normalizeDimension(height, 1);
    const r = Math.max(0, Math.min(Number(bottomRadius || 0), w * 0.12, h * 0.12));
    const legacyRise = round(h * 0.27, 3);
    const widthLimitedRise = round(w * 0.14, 3);
    const heightLimitedRise = round(h * 0.18, 3);
    const isSixHundredWidth = Math.abs(w - 600) <= 1;
    const hillRise = round(
        isSixHundredWidth
            ? Math.min(h * 0.14, w * 0.2)
            : Math.min(legacyRise, widthLimitedRise, heightLimitedRise),
        3,
    );
    const sampleCount = Math.max(24, Math.min(32, Math.round(w / 50)));

    return {
        w,
        h,
        r,
        legacyRise,
        widthLimitedRise,
        heightLimitedRise,
        hillRise,
        sampleCount,
        leftShoulder: { x: 0, y: hillRise },
        leftControl1: { x: round(w * 0.18, 3), y: hillRise },
        leftControl2: { x: round(w * 0.28, 3), y: 0 },
        peak: { x: round(w * 0.5, 3), y: 0 },
        rightControl1: { x: round(w * 0.72, 3), y: 0 },
        rightControl2: { x: round(w * 0.82, 3), y: hillRise },
        rightShoulder: { x: w, y: hillRise },
    };
};

export const normalizeBoardProfileKey = (styleKey) => {
    const normalized = String(styleKey || '')
        .trim()
        .toLowerCase()
        .replace(/[_\s]+/g, '-')
        .replace(/-+/g, '-');

    if (
        ['straight-top', 'straighttop', 'flat-top', 'flattop', 'square-top', 'squaretop', 'rectangular', 'rectangle', 'streight-top', 'streighttop'].includes(normalized)
    ) {
        return 'straight-top';
    }

    if (
        ['gable-top', 'gabletop', 'gable', 'peaked-top', 'peakedtop', 'triangular-top', 'triangulartop'].includes(normalized)
    ) {
        return 'gable-top';
    }

    if (
        ['hill-top', 'hilltop', 'hill', 'arched-top', 'archedtop', 'curved-top', 'curvedtop'].includes(normalized)
    ) {
        return 'hill-top';
    }

    return normalized === 'gable'
        ? 'gable-top'
        : normalized === 'hill'
            ? 'hill-top'
            : normalized;
};

export const createCanonicalGablePanelPath = (
    width,
    height,
    bottomRadius = 20,
) => {
    const w = normalizeDimension(width, 1);
    const h = normalizeDimension(height, 1);
    const r = Math.max(0, Math.min(Number(bottomRadius || 0), w * 0.12, h * 0.12));
    const roofBaseY = round(h * 0.23, 3);
    const apexX = round(w / 2, 3);

    return `M 0 ${roofBaseY}
        L ${apexX} 0
        L ${w} ${roofBaseY}
        L ${w} ${h - r}
        Q ${w} ${h} ${w - r} ${h}
        L ${r} ${h}
        Q 0 ${h} 0 ${h - r}
        Z`;
};

export const createCanonicalHillPanelPath = (
    width,
    height,
    bottomRadius = 20,
) => {
    const { w, h, r, hillRise, leftControl1, leftControl2, peak, rightControl1, rightControl2, rightShoulder, leftShoulder } = getCanonicalHillGeometry(width, height, bottomRadius);

    return `M ${leftShoulder.x} ${hillRise}
        C ${leftControl1.x} ${leftControl1.y}, ${leftControl2.x} ${leftControl2.y}, ${peak.x} ${peak.y}
        C ${rightControl1.x} ${rightControl1.y}, ${rightControl2.x} ${rightControl2.y}, ${rightShoulder.x} ${rightShoulder.y}
        L ${w} ${h - r}
        Q ${w} ${h} ${w - r} ${h}
        L ${r} ${h}
        Q 0 ${h} 0 ${h - r}
        Z`;
};

export const createCanonicalBoardShapePath = (styleKey, width, height, bottomRadius = 20) => {
    const normalizedStyle = normalizeBoardProfileKey(styleKey);

    if (normalizedStyle === 'gable-top') {
        return createCanonicalGablePanelPath(width, height, bottomRadius);
    }

    if (normalizedStyle === 'hill-top') {
        return createCanonicalHillPanelPath(width, height, bottomRadius);
    }

    const w = normalizeDimension(width, 1);
    const h = normalizeDimension(height, 1);
    const r = Math.max(0, Math.min(Number(bottomRadius || 0), w * 0.12, h * 0.12));

    return `M ${r} 0 L ${w - r} 0 Q ${w} 0 ${w} ${r} L ${w} ${h - r} Q ${w} ${h} ${w - r} ${h} L ${r} ${h} Q 0 ${h} 0 ${h - r} L 0 ${r} Q 0 0 ${r} 0 Z`;
};

export const createCanonicalGablePanelPoints = (
    width,
    height,
) => {
    const w = normalizeDimension(width, 1);
    const h = normalizeDimension(height, 1);
    const roofBaseY = round(h * 0.23, 3);

    return [
        { x: 0, y: roofBaseY },
        { x: round(w / 2, 3), y: 0 },
        { x: w, y: roofBaseY },
        { x: w, y: h },
        { x: 0, y: h },
    ];
};

export const createCanonicalHillPanelPoints = (
    width,
    height,
) => {
    const {
        w,
        h,
        hillRise,
        sampleCount,
        leftShoulder,
        leftControl1,
        leftControl2,
        peak,
        rightControl1,
        rightControl2,
        rightShoulder,
    } = getCanonicalHillGeometry(width, height);
    const leftCurve = sampleCubicCurve(
        leftShoulder,
        leftControl1,
        leftControl2,
        peak,
        sampleCount,
    );
    const rightCurve = sampleCubicCurve(
        peak,
        rightControl1,
        rightControl2,
        rightShoulder,
        sampleCount,
    );

    return [
        leftShoulder,
        ...leftCurve.slice(0, -1).map((point) => ({
            x: round(point.x, 3),
            y: round(point.y, 3),
        })),
        peak,
        ...rightCurve.slice(0, -1).map((point) => ({
            x: round(point.x, 3),
            y: round(point.y, 3),
        })),
        rightShoulder,
        { x: w, y: h },
        { x: 0, y: h },
    ];
};

export const createCanonicalBoardShapePoints = (styleKey, width, height) => {
    const normalizedStyle = normalizeBoardProfileKey(styleKey);

    if (normalizedStyle === 'gable-top') {
        return createCanonicalGablePanelPoints(width, height);
    }

    if (normalizedStyle === 'hill-top') {
        return createCanonicalHillPanelPoints(width, height);
    }

    const w = normalizeDimension(width, 1);
    const h = normalizeDimension(height, 1);

    return [
        { x: 0, y: 0 },
        { x: w, y: 0 },
        { x: w, y: h },
        { x: 0, y: h },
    ];
};
