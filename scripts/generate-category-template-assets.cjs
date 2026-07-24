const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', 'public', 'assets', 'category-templates');

const templates = [
  { file: 'medals/round-gold.svg', kind: 'medal', width: 1200, height: 1000, ribbon: '#163d7a', metal: '#d4af37', accent: '#fff0a8', shadow: '#6d4e12', badge: 'round' },
  { file: 'medals/silver-finish.svg', kind: 'medal', width: 1200, height: 1000, ribbon: '#2d4f73', metal: '#b8c2cc', accent: '#f3fbff', shadow: '#5f6970', badge: 'round' },
  { file: 'medals/bronze-star.svg', kind: 'medal', width: 1200, height: 1000, ribbon: '#b12f2f', metal: '#b87333', accent: '#ffd9b0', shadow: '#764110', badge: 'star' },
  { file: 'medals/shield-gold.svg', kind: 'medal', width: 1200, height: 1000, ribbon: '#111111', metal: '#d2a72c', accent: '#f8e7a8', shadow: '#6d5210', badge: 'shield' },
  { file: 'medals/oval-antique.svg', kind: 'medal', width: 1200, height: 1000, ribbon: '#2f6d59', metal: '#8a6a3d', accent: '#f0e0bc', shadow: '#5a4428', badge: 'oval' },
  { file: 'medals/premium-gold.svg', kind: 'medal', width: 1200, height: 1000, ribbon: '#2c2149', metal: '#f1c64d', accent: '#fff2c7', shadow: '#7e5b17', badge: 'premium' },
  { file: 'awards/crystal-column.svg', kind: 'award', width: 1200, height: 1000, base: '#101317', glass: '#a4e5ff', accent: '#d8fbff', shadow: '#456f88', style: 'column' },
  { file: 'awards/glass-arch.svg', kind: 'award', width: 1200, height: 1000, base: '#5a3d22', glass: '#98e0e0', accent: '#f0ffff', shadow: '#3c6a6b', style: 'arch' },
  { file: 'awards/acrylic-star.svg', kind: 'award', width: 1200, height: 1000, base: '#9da5af', glass: '#7b95ff', accent: '#eef1ff', shadow: '#4c5ea8', style: 'star' },
  { file: 'awards/jade-plaque.svg', kind: 'award', width: 1200, height: 1000, base: '#111111', glass: '#55a664', accent: '#dff0e4', shadow: '#2d6a3f', style: 'plaque' },
  { file: 'awards/bevel-edge.svg', kind: 'award', width: 1200, height: 1000, base: '#5e6873', glass: '#a8bed1', accent: '#f5f9ff', shadow: '#52697d', style: 'bevel' },
  { file: 'awards/prestige-lucent.svg', kind: 'award', width: 1200, height: 1000, base: '#9b7d2b', glass: '#f2d48a', accent: '#fff6db', shadow: '#86681d', style: 'prestige' },
  { file: 'trophies/classic-cup.svg', kind: 'trophy', width: 1200, height: 1000, base: '#101010', metal: '#d7b44c', accent: '#fff6cf', shadow: '#7b5c17', style: 'cup' },
  { file: 'trophies/star-tower.svg', kind: 'trophy', width: 1200, height: 1000, base: '#5a3b1e', metal: '#c8d3de', accent: '#f8fbff', shadow: '#708193', style: 'tower' },
  { file: 'trophies/football-hero.svg', kind: 'trophy', width: 1200, height: 1000, base: '#151515', metal: '#d2a93f', accent: '#fff3c9', shadow: '#8b6114', style: 'sport' },
  { file: 'trophies/crystal-spire.svg', kind: 'trophy', width: 1200, height: 1000, base: '#101010', metal: '#8fd1e9', accent: '#f3fbff', shadow: '#3f6e84', style: 'spire' },
  { file: 'trophies/shield-champion.svg', kind: 'trophy', width: 1200, height: 1000, base: '#6c4f2a', metal: '#d2a33c', accent: '#fff0bf', shadow: '#7a5a19', style: 'shield' },
  { file: 'trophies/prestige-crown.svg', kind: 'trophy', width: 1200, height: 1000, base: '#5f4b22', metal: '#d9b54f', accent: '#fff1bb', shadow: '#7a611f', style: 'crown' },
];

function svgWrap(width, height, body, defs = '') {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none"><defs>${defs}</defs>${body}</svg>`;
}

function medalBody(t) {
  const id = t.file.replace(/[^a-z0-9]+/gi, '_');
  const medalFill = `url(#${id}_metal)`;
  const highlight = `url(#${id}_accent)`;
  const ribbon = t.ribbon;
  const shield = 'M0 0 L200 0 L200 92 C200 152 155 205 100 248 C45 205 0 152 0 92 Z';
  const star = 'M0 -78 L22 -24 L80 -18 L35 16 L48 74 L0 44 L-48 74 L-35 16 L-80 -18 L-22 -24 Z';
  const oval = 'M0 -126 C58 -126 104 -70 104 0 C104 70 58 126 0 126 C-58 126 -104 70 -104 0 C-104 -70 -58 -126 0 -126 Z';
  const badgePath = t.badge === 'shield' ? shield : t.badge === 'star' ? star : t.badge === 'oval' ? oval : 'M0 -138 C76 -138 138 -76 138 0 C138 76 76 138 0 138 C-76 138 -138 76 -138 0 C-138 -76 -76 -138 0 -138 Z';
  const emblem = t.badge === 'star'
    ? '<path d="M0 -66 L19 -20 L69 -16 L32 14 L44 62 L0 36 L-44 62 L-32 14 L-69 -16 L-19 -20 Z" fill="url(#emblemGold)"/>'
    : t.badge === 'shield'
      ? '<path d="M-68 -52 H68 V-5 C68 38 36 72 0 92 C-36 72 -68 38 -68 -5 Z" fill="url(#emblemGold)"/>'
      : t.badge === 'oval'
        ? '<ellipse cx="0" cy="0" rx="66" ry="84" fill="url(#emblemGold)"/>'
        : '<circle cx="0" cy="0" r="68" fill="url(#emblemGold)"/>';
  const centerMark = t.badge === 'premium'
    ? '<path d="M0 -70 L18 -18 L74 -14 L32 16 L44 70 L0 42 L-44 70 L-32 16 L-74 -14 L-18 -18 Z" fill="#fffdf0" opacity="0.95"/>'
    : '<circle cx="0" cy="0" r="28" fill="#fff7d5" opacity="0.9"/>';

  return `
  <g>
    <path d="M420 30 C455 105 475 166 493 236 C504 279 466 315 417 300 C380 288 368 239 357 197 C341 136 314 75 282 30 Z" fill="${ribbon}" opacity="0.96"/>
    <path d="M780 30 C745 105 725 166 707 236 C696 279 734 315 783 300 C820 288 832 239 843 197 C859 136 886 75 918 30 Z" fill="${ribbon}" opacity="0.96"/>
    <path d="M498 34 C531 96 553 158 566 220 C574 256 559 293 529 316 C497 290 480 246 471 205 C458 147 434 89 396 34 Z" fill="rgba(255,255,255,0.16)"/>
    <path d="M702 34 C669 96 647 158 634 220 C626 256 641 293 671 316 C703 290 720 246 729 205 C742 147 766 89 804 34 Z" fill="rgba(255,255,255,0.16)"/>
    <path d="M600 168 C716 168 804 256 804 372 C804 488 716 576 600 576 C484 576 396 488 396 372 C396 256 484 168 600 168 Z" fill="url(#${id}_shadow)" opacity="0.35"/>
    <path d="M600 178 C708 178 790 260 790 368 C790 476 708 558 600 558 C492 558 410 476 410 368 C410 260 492 178 600 178 Z" fill="${medalFill}" stroke="rgba(255,255,255,0.35)" stroke-width="8"/>
    <path d="M600 196 C698 196 772 270 772 368 C772 466 698 540 600 540 C502 540 428 466 428 368 C428 270 502 196 600 196 Z" fill="${highlight}" opacity="0.28"/>
    <path d="M600 212 C689 212 758 279 758 368 C758 457 689 524 600 524 C511 524 442 457 442 368 C442 279 511 212 600 212 Z" fill="rgba(255,255,255,0.09)"/>
    <g transform="translate(600 368)">
      ${emblem}
      ${centerMark}
    </g>
    <path d="M536 200 C551 178 566 162 600 162 C634 162 649 178 664 200" stroke="rgba(255,255,255,0.62)" stroke-width="10" stroke-linecap="round"/>
    <path d="M535 536 C555 562 577 576 600 576 C623 576 645 562 665 536" stroke="rgba(255,255,255,0.45)" stroke-width="10" stroke-linecap="round"/>
    <path d="M455 92 L600 88 L745 92" stroke="rgba(255,255,255,0.24)" stroke-width="6" stroke-linecap="round"/>
    <path d="M522 106 L600 101 L678 106" stroke="rgba(0,0,0,0.12)" stroke-width="3" stroke-linecap="round"/>
  </g>
  `;
}

function awardBody(t) {
  const id = t.file.replace(/[^a-z0-9]+/gi, '_');
  const bodyPath = {
    column: 'M470 170 H730 L775 332 L720 820 H480 L425 332 Z',
    arch: 'M452 206 C452 155 505 118 600 118 C695 118 748 155 748 206 V804 H452 Z',
    star: 'M600 124 L712 256 L768 456 L710 796 H490 L432 456 L488 256 Z',
    plaque: 'M446 168 H754 L724 818 H476 Z',
    bevel: 'M468 166 H732 L770 206 L732 816 H468 L430 206 Z',
    prestige: 'M486 160 H714 L790 256 L742 828 H458 L410 256 Z',
  }[t.style];

  const crown = t.style === 'star'
    ? '<path d="M520 210 L550 166 L600 198 L650 166 L680 210 L712 196 L684 300 H516 L488 196 Z" fill="url(#awardGold)" stroke="rgba(255,255,255,0.35)" stroke-width="5"/>'
    : t.style === 'arch'
      ? '<path d="M520 204 C540 150 560 134 600 134 C640 134 660 150 680 204 V270 H520 Z" fill="url(#awardGold)" stroke="rgba(255,255,255,0.35)" stroke-width="5"/>'
      : t.style === 'prestige'
        ? '<path d="M532 200 H668 L700 246 L652 296 H548 L500 246 Z" fill="url(#awardGold)" stroke="rgba(255,255,255,0.35)" stroke-width="5"/>'
        : '<rect x="524" y="194" width="152" height="88" rx="18" fill="url(#awardGold)" stroke="rgba(255,255,255,0.35)" stroke-width="5"/>';

  const inner = t.style === 'arch'
    ? '<path d="M496 236 C496 193 540 164 600 164 C660 164 704 193 704 236 V740 H496 Z" fill="rgba(255,255,255,0.14)"/>'
    : t.style === 'bevel'
      ? '<path d="M504 206 H696 L726 236 L696 736 H504 L474 236 Z" fill="rgba(255,255,255,0.12)"/>'
      : '<rect x="504" y="236" width="192" height="510" rx="28" fill="rgba(255,255,255,0.12)"/>';

  const shine = t.style === 'plaque'
    ? '<path d="M520 184 H570 L606 812 H556 Z" fill="rgba(255,255,255,0.18)"/>'
    : '<path d="M540 184 H570 L612 812 H582 Z" fill="rgba(255,255,255,0.22)"/>';

  return `
    <g>
      <path d="M446 828 H754 L780 904 H420 Z" fill="${t.shadow}" opacity="0.35"/>
      <path d="M430 806 H770 L748 868 H452 Z" fill="${t.base}"/>
      <path d="M468 770 H732 L712 828 H488 Z" fill="rgba(255,255,255,0.15)"/>
      <path d="${bodyPath}" fill="url(#${id}_glass)" stroke="rgba(255,255,255,0.48)" stroke-width="6"/>
      <path d="${bodyPath}" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.2)" stroke-width="2"/>
      ${inner}
      ${shine}
      <rect x="492" y="290" width="216" height="390" rx="18" fill="rgba(255,255,255,0.06)"/>
      <path d="M510 278 C540 214 560 200 600 200 C640 200 660 214 690 278" stroke="rgba(255,255,255,0.52)" stroke-width="10" stroke-linecap="round"/>
      ${crown}
      <rect x="520" y="786" width="160" height="34" rx="11" fill="rgba(0,0,0,0.16)"/>
      <path d="M532 794 H668" stroke="rgba(255,255,255,0.42)" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="600" cy="356" rx="86" ry="18" fill="rgba(255,255,255,0.18)"/>
      <ellipse cx="600" cy="610" rx="92" ry="22" fill="rgba(255,255,255,0.1)"/>
    </g>
  `;
}

function trophyBody(t) {
  const id = t.file.replace(/[^a-z0-9]+/gi, '_');
  const isCup = t.style === 'cup';
  const isTower = t.style === 'tower';
  const isSport = t.style === 'sport';
  const isSpire = t.style === 'spire';
  const isShield = t.style === 'shield';
  const isCrown = t.style === 'crown';

  const core = isCup ? `
      <path d="M432 220 H768 V378 C768 506 686 620 600 686 C514 620 432 506 432 378 Z" fill="url(#${id}_metal)" stroke="rgba(255,255,255,0.4)" stroke-width="6"/>
      <path d="M464 246 H736 V362 C736 464 671 558 600 612 C529 558 464 464 464 362 Z" fill="rgba(255,255,255,0.12)"/>
      <path d="M416 268 C370 268 340 300 340 346 C340 398 376 436 432 436" fill="none" stroke="url(#${id}_metal)" stroke-width="30" stroke-linecap="round"/>
      <path d="M784 268 C830 268 860 300 860 346 C860 398 824 436 768 436" fill="none" stroke="url(#${id}_metal)" stroke-width="30" stroke-linecap="round"/>
      <ellipse cx="600" cy="402" rx="106" ry="22" fill="rgba(255,255,255,0.22)"/>
      <path d="M540 220 C560 182 579 166 600 166 C621 166 640 182 660 220" stroke="rgba(255,255,255,0.46)" stroke-width="10" stroke-linecap="round"/>
    ` : isTower ? `
      <path d="M540 180 H660 L704 260 L664 728 H536 L496 260 Z" fill="url(#${id}_metal)" stroke="rgba(255,255,255,0.35)" stroke-width="6"/>
      <path d="M566 210 H634 L656 726 H544 Z" fill="rgba(255,255,255,0.15)"/>
      <path d="M470 252 H730" stroke="rgba(255,255,255,0.3)" stroke-width="10" stroke-linecap="round"/>
      <path d="M512 332 H688" stroke="rgba(255,255,255,0.14)" stroke-width="6" stroke-linecap="round"/>
      <path d="M514 428 H686" stroke="rgba(255,255,255,0.12)" stroke-width="6" stroke-linecap="round"/>
      <path d="M536 150 L600 92 L664 150 L632 174 H568 Z" fill="url(#trophyStar)" stroke="rgba(255,255,255,0.42)" stroke-width="5"/>
    ` : isSport ? `
      <path d="M460 208 H740 V412 C740 532 672 618 600 682 C528 618 460 532 460 412 Z" fill="url(#${id}_metal)" stroke="rgba(255,255,255,0.35)" stroke-width="6"/>
      <circle cx="600" cy="318" r="98" fill="url(#footballBall)"/>
      <path d="M504 318 H696" stroke="#ffffff" stroke-width="8" stroke-linecap="round"/>
      <path d="M600 224 V412" stroke="#ffffff" stroke-width="8" stroke-linecap="round"/>
      <path d="M534 255 C566 270 632 270 666 255" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity="0.84"/>
      <path d="M520 368 C560 350 640 350 680 368" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity="0.84"/>
    ` : isSpire ? `
      <path d="M556 156 H644 L714 378 L600 706 L486 378 Z" fill="url(#crystalSpire)" stroke="rgba(255,255,255,0.36)" stroke-width="6"/>
      <path d="M600 146 L704 378 L600 682 L496 378 Z" fill="rgba(255,255,255,0.15)"/>
      <path d="M572 172 L628 172 L680 380 L600 646 L520 380 Z" fill="rgba(255,255,255,0.08)"/>
      <path d="M600 114 L636 166 L600 218 L564 166 Z" fill="url(#spikeGlow)"/>
    ` : isShield ? `
      <path d="M486 176 H714 V318 C714 468 648 588 600 662 C552 588 486 468 486 318 Z" fill="url(#${id}_metal)" stroke="rgba(255,255,255,0.35)" stroke-width="6"/>
      <path d="M520 210 H680 V312 C680 432 632 528 600 582 C568 528 520 432 520 312 Z" fill="rgba(255,255,255,0.16)"/>
      <path d="M548 232 H652 V316 C652 392 620 456 600 490 C580 456 548 392 548 316 Z" fill="rgba(255,255,255,0.2)"/>
      <path d="M528 158 H672 V208 H528 Z" fill="url(#shieldTopGold)"/>
    ` : `
      <path d="M496 166 H704 V290 C704 420 662 520 600 596 C538 520 496 420 496 290 Z" fill="url(#crownMetal)" stroke="rgba(255,255,255,0.35)" stroke-width="6"/>
      <path d="M520 184 H680 V286 C680 384 644 462 600 512 C556 462 520 384 520 286 Z" fill="rgba(255,255,255,0.14)"/>
      <path d="M520 146 L552 110 L584 142 L600 92 L616 142 L648 110 L680 146 L660 194 H540 Z" fill="url(#crownTopGold)" stroke="rgba(255,255,255,0.4)" stroke-width="6"/>
    `;

  return `
    <g>
      <path d="M348 834 H852 L882 904 H318 Z" fill="${t.shadow}" opacity="0.35"/>
      <path d="M406 794 H794 L826 850 H374 Z" fill="${t.base}"/>
      <path d="M432 760 H768 L792 804 H408 Z" fill="rgba(255,255,255,0.15)"/>
      <path d="M600 84 C616 130 634 176 650 232 C660 267 631 298 600 288 C569 298 540 267 550 232 C566 176 584 130 600 84 Z" fill="url(#${id}_metal)" opacity="0.85"/>
      ${core}
      <path d="M430 794 H770" stroke="rgba(255,255,255,0.2)" stroke-width="8" stroke-linecap="round"/>
      <path d="M440 238 H760" stroke="rgba(255,255,255,0.12)" stroke-width="6" stroke-linecap="round"/>
      <path d="M460 310 H740" stroke="rgba(255,255,255,0.14)" stroke-width="4" stroke-linecap="round"/>
    </g>
  `;
}

for (const t of templates) {
  const full = path.join(root, t.file);
  fs.mkdirSync(path.dirname(full), { recursive: true });

  const id = t.file.replace(/[^a-z0-9]+/gi, '_');
  const defs = `
    <linearGradient id="${id}_metal" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${t.metal || t.glass || '#ddd'}"/>
      <stop offset="58%" stop-color="${t.accent}"/>
      <stop offset="100%" stop-color="${t.shadow}"/>
    </linearGradient>
    <linearGradient id="${id}_accent" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="${t.accent}" stop-opacity="0.35"/>
    </linearGradient>
    <radialGradient id="${id}_shadow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#000000" stop-opacity="0.6"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="awardGold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fff7d8"/>
      <stop offset="100%" stop-color="#d5ad34"/>
    </linearGradient>
    <linearGradient id="emblemGold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fffdf0"/>
      <stop offset="100%" stop-color="#d4ae35"/>
    </linearGradient>
    <linearGradient id="shieldTopGold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f8e79c"/>
      <stop offset="100%" stop-color="#b98b1d"/>
    </linearGradient>
    <linearGradient id="trophyStar" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fff8da"/>
      <stop offset="100%" stop-color="#c8a43a"/>
    </linearGradient>
    <linearGradient id="crownMetal" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fff6cb"/>
      <stop offset="100%" stop-color="#c79b2e"/>
    </linearGradient>
    <linearGradient id="crownTopGold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fff7d2"/>
      <stop offset="100%" stop-color="#c99d2b"/>
    </linearGradient>
    <radialGradient id="footballBall" cx="35%" cy="35%" r="70%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#d8d8d8"/>
    </radialGradient>
    <linearGradient id="crystalSpire" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#8fd1e9" stop-opacity="0.92"/>
    </linearGradient>
    <radialGradient id="spikeGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#d7eef8" stop-opacity="0"/>
    </radialGradient>
  `;

  let body = '';
  if (t.kind === 'medal') body = medalBody(t);
  if (t.kind === 'award') body = awardBody(t);
  if (t.kind === 'trophy') body = trophyBody(t);
  const svg = svgWrap(t.width, t.height, body, defs);
  fs.writeFileSync(full, svg, 'utf8');
}
