import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
    createCanonicalBoardShapePath,
    createCanonicalBoardShapePoints,
    createCanonicalGablePanelPath,
    createCanonicalGablePanelPoints,
    createCanonicalHillPanelPath,
    createCanonicalHillPanelPoints,
    getCanonicalHillGeometry,
} from '../../resources/js/components/editor/boardShapeGeometry.js';

const normalize = (value) =>
    Array.isArray(value)
        ? value.map((item) => normalize(item))
        : value && typeof value === 'object'
            ? Object.fromEntries(
                Object.entries(value).map(([key, entry]) => [
                    key,
                    typeof entry === 'number' ? Number(entry.toFixed(3)) : normalize(entry),
                ]),
            )
            : value;

const repoRoot = path.resolve(import.meta.dirname, '..', '..');
const assetPaths = [
    path.join(repoRoot, 'public/assets/editor/runtime.js'),
    path.join(repoRoot, 'public/assets/editor/script.js'),
    path.join(repoRoot, 'public/assets/newEditor/templates.js'),
];

const getHillRiseFromPoints = (points) => points[0].y;

const getPathHillRise = (pathValue) => {
    const match = /^M\s+0\s+([0-9.]+)/.exec(pathValue);

    if (!match) {
        throw new Error(`Unable to parse hill rise from path: ${pathValue}`);
    }

    return Number(match[1]);
};

const assertSymmetricHill = (points) => {
    const width = points.at(-3).x;
    const rise = points[0].y;
    const peakIndex = points.findIndex((point) => point.x === width / 2 && point.y === 0);
    const rightShoulderIndex = points.findIndex((point, index) => index > peakIndex && point.x === width && point.y === rise);
    const leftTop = points.slice(0, peakIndex + 1);
    const rightTop = points.slice(peakIndex, rightShoulderIndex + 1);

    assert.ok(peakIndex > 0, 'hill outline should include an apex');
    assert.ok(rightShoulderIndex > peakIndex, 'hill outline should include a right shoulder');
    assert.equal(leftTop.length, rightTop.length);

    for (let index = 0; index < leftTop.length; index += 1) {
        const leftPoint = leftTop[index];
        const rightPoint = rightTop[rightTop.length - 1 - index];

        assert.ok(Math.abs(leftPoint.y - rightPoint.y) < 0.01);
        assert.ok(Math.abs(leftPoint.x + rightPoint.x - width) < 0.01);
    }
};

const assertNoDuplicateAdjacentPoints = (points) => {
    for (let index = 1; index < points.length; index += 1) {
        assert.notDeepEqual(points[index], points[index - 1]);
    }
};

const assertAssetNoLegacyHillFormula = () => {
    for (const assetPath of assetPaths) {
        const assetSource = fs.readFileSync(assetPath, 'utf8');

        assert.equal(
            /shoulderY = Math\.round\(h \* 0\.27\);/.test(assetSource),
            false,
            `${path.basename(assetPath)} still contains the old Hill formula`,
        );
    }
};

test('gable geometry uses the canonical gable path and polygon points', () => {
    const path = createCanonicalGablePanelPath(260, 220);
    const points = createCanonicalGablePanelPoints(260, 220);

    assert.equal(path, createCanonicalBoardShapePath('gable-top', 260, 220));
    assert.deepEqual(normalize(points), normalize(createCanonicalBoardShapePoints('gable-top', 260, 220)));
    assert.deepEqual(normalize(points), normalize([
        { x: 0, y: 50.6 },
        { x: 130, y: 0 },
        { x: 260, y: 50.6 },
        { x: 260, y: 220 },
        { x: 0, y: 220 },
    ]));
});

test('hill geometry uses the canonical hill path and a smooth polygon approximation', () => {
    const samples = [
        [400, 800],
        [600, 900],
        [600, 1200],
        [800, 1200],
        [1000, 1200],
        [1200, 1200],
        [1600, 1200],
    ];

    for (const [width, height] of samples) {
        const path = createCanonicalHillPanelPath(width, height);
        const points = createCanonicalHillPanelPoints(width, height);
        const hillRise = getHillRiseFromPoints(points);

        assert.equal(path, createCanonicalBoardShapePath('hill-top', width, height));
        assert.deepEqual(normalize(points), normalize(createCanonicalBoardShapePoints('hill-top', width, height)));
        assert.equal(hillRise, getPathHillRise(path));
        assert.equal(points[0].x, 0);
        assert.equal(points.at(-2).x, width);
        assert.equal(points.at(-1).x, 0);
        assert.equal(points.at(-2).y, height);
        assert.equal(points.at(-1).y, height);
        assert.equal(Math.max(...points.map((point) => point.x)), width);
        assert.equal(Math.max(...points.map((point) => point.y)), height);
        assert.equal(Math.min(...points.map((point) => point.y)), 0);
        assert.ok(points.length >= 50, 'hill preset should use enough points to avoid visible polygon edges');
        assertNoDuplicateAdjacentPoints(points);
        assertSymmetricHill(points);
    }
});

test('hill rise is width-aware and remains capped on narrow boards', () => {
    const narrowBoards = [
        { width: 400, height: 800, maxRise: 64 },
        { width: 600, height: 900, maxRise: 120 },
        { width: 600, height: 1200, maxRise: 120 },
    ];

    for (const { width, height, maxRise } of narrowBoards) {
        const path = createCanonicalHillPanelPath(width, height);
        const points = createCanonicalHillPanelPoints(width, height);
        const rise = getHillRiseFromPoints(points);

        assert.equal(rise, getPathHillRise(path));
        assert.ok(rise <= maxRise, `expected hill rise <= ${maxRise} for ${width}x${height}, got ${rise}`);
    }
});

test('600mm-wide hill tops use the taller approved shoulder rise', () => {
    const geometry = getCanonicalHillGeometry(600, 1200);

    assert.equal(geometry.hillRise, 120);
    assert.equal(geometry.leftShoulder.y, 120);
    assert.equal(geometry.rightShoulder.y, 120);
});

test('hill geometry keeps the centre tangent horizontal', () => {
    const path = createCanonicalHillPanelPath(600, 1200);
    const match = /^M\s+0\s+([0-9.]+)\s+C\s+([0-9.]+)\s+\1,\s+([0-9.]+)\s+0,\s+([0-9.]+)\s+0\s+C\s+([0-9.]+)\s+0,\s+([0-9.]+)\s+\1,\s+600\s+\1/.exec(path);

    assert.ok(match, `could not parse symmetric hill path: ${path}`);
    assert.equal(Number(match[3]), 168);
    assert.equal(Number(match[4]), 300);
    assert.equal(Number(match[5]), 432);
    assert.equal(Number(match[6]), 492);
});

test('straight top and gable top remain unchanged', () => {
    assert.equal(createCanonicalBoardShapePath('straight-top', 260, 220), 'M 20 0 L 240 0 Q 260 0 260 20 L 260 200 Q 260 220 240 220 L 20 220 Q 0 220 0 200 L 0 20 Q 0 0 20 0 Z');
    assert.equal(createCanonicalBoardShapePath('gable-top', 260, 220), createCanonicalGablePanelPath(260, 220));
});

test('generated runtime assets do not contain the old active Hill formula', () => {
    assertAssetNoLegacyHillFormula();
});
