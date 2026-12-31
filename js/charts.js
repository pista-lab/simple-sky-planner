/* Simple Sky Planner — Theme-Aware SVG Charts (Light Día / Dark Noche & Rojo) */
(function (global) {
    'use strict';

    const SSP = (global.SSP = global.SSP || {});

    function cloudColor(pct) {
        if (pct <= SSP.OPTIMAL_CLOUD_PCT) return '#10b981'; // emerald
        if (pct <= SSP.PARTIAL_CLOUD_PCT) return '#f59e0b'; // amber
        return '#f43f5e'; // rose/red
    }

    function cloudFillRgba(pct) {
        if (pct <= SSP.OPTIMAL_CLOUD_PCT) return 'rgba(16, 185, 129, 0.18)';
        if (pct <= SSP.PARTIAL_CLOUD_PCT) return 'rgba(245, 158, 11, 0.22)';
        return 'rgba(244, 63, 94, 0.24)';
    }

    /**
     * Capture-4-style Cloud Cover % (0–100%) + color-coded segments + golden Moon curve.
     * Fully theme-aware using CSS variables (--chart-*).
     */
    SSP.buildNightPanoramaSVG = function (night, lang) {
        const cPts = night.cloudSeries || [];
        const mPts = night.moonCurve || [];
        if (cPts.length < 2) return '';

        const W = 360;
        const H = 122;
        const padL = 30;
        const padR = 12;
        const padT = 18;
        const padB = 22;
        const plotW = W - padL - padR;
        const plotH = H - padT - padB;

        const toX = (idx, total) => padL + (idx / Math.max(1, total - 1)) * plotW;
        const toYCloud = (pct) => padT + plotH - (Math.max(0, Math.min(100, pct)) / 100) * plotH;
        const toYMoon = (alt) => padT + plotH - (Math.max(0, Math.min(90, alt)) / 90) * plotH;

        // Soft twilight shading strips on left/right ends
        const twW = Math.min(20, plotW * 0.055);
        const twilightSvg = `
            <rect x="${padL}" y="${padT}" width="${twW.toFixed(1)}" height="${plotH}" fill="var(--chart-twilight)" />
            <rect x="${(W - padR - twW).toFixed(1)}" y="${padT}" width="${twW.toFixed(1)}" height="${plotH}" fill="var(--chart-twilight)" />
        `;

        // Color-coded cloud area polygons & thick curve segments
        let areaPolys = '';
        let lineSegs = '';
        const yZero = toYCloud(0).toFixed(1);

        for (let i = 0; i < cPts.length - 1; i++) {
            const p1 = cPts[i];
            const p2 = cPts[i + 1];
            const x1 = toX(i, cPts.length).toFixed(1);
            const y1 = toYCloud(p1.cloud).toFixed(1);
            const x2 = toX(i + 1, cPts.length).toFixed(1);
            const y2 = toYCloud(p2.cloud).toFixed(1);
            const segCloud = Math.max(p1.cloud, p2.cloud);

            areaPolys += `<polygon points="${x1},${yZero} ${x1},${y1} ${x2},${y2} ${x2},${yZero}" fill="${cloudFillRgba(segCloud)}" />`;
            lineSegs += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${cloudColor(segCloud)}" stroke-width="2.4" stroke-linecap="round" />`;
        }

        // Dashed golden Moon altitude curve (0–90°)
        let moonSvg = '';
        let moonPeakIdx = -1;
        let moonPeakAlt = -90;
        if (night.moonPct >= 5 && mPts.length > 1) {
            for (let i = 0; i < mPts.length; i++) {
                if (mPts[i].alt > moonPeakAlt) {
                    moonPeakAlt = mPts[i].alt;
                    moonPeakIdx = i;
                }
            }
            for (let i = 0; i < mPts.length - 1; i++) {
                const m1 = mPts[i];
                const m2 = mPts[i + 1];
                if (m1.alt > 0 || m2.alt > 0) {
                    const x1 = toX(i, mPts.length).toFixed(1);
                    const y1 = toYMoon(m1.alt).toFixed(1);
                    const x2 = toX(i + 1, mPts.length).toFixed(1);
                    const y2 = toYMoon(m2.alt).toFixed(1);
                    moonSvg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#f59e0b" stroke-width="2" stroke-dasharray="4,3" stroke-linecap="round" />`;
                }
            }
            if (moonPeakIdx >= 0 && moonPeakAlt > 6) {
                const mx = toX(moonPeakIdx, mPts.length);
                const my = toYMoon(moonPeakAlt);
                const labelX = Math.max(padL + 30, Math.min(W - padR - 30, mx));
                const labelY = Math.max(10, my - 6);
                moonSvg += `
                    <circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="3" fill="#f59e0b" stroke="var(--chart-dot-stroke)" stroke-width="1.2" />
                    <text x="${labelX.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="middle" fill="#d97706" font-size="8.5" font-weight="700" font-family="Inter, sans-serif">${SSP.t('pano_moon_short', lang, { pct: night.moonPct })}</text>
                `;
            }
        }

        const y100 = toYCloud(100).toFixed(1);
        const y50 = toYCloud(50).toFixed(1);
        const y35 = toYCloud(35).toFixed(1);

        const tickIndices = [
            0,
            Math.floor((cPts.length - 1) * 0.25),
            Math.floor((cPts.length - 1) * 0.5),
            Math.floor((cPts.length - 1) * 0.75),
            cPts.length - 1
        ];
        const xTicks = tickIndices.map((idx, pos) => {
            const anchor = pos === 0 ? 'start' : pos === tickIndices.length - 1 ? 'end' : 'middle';
            return `<text x="${toX(idx, cPts.length).toFixed(1)}" y="${H - 5}" text-anchor="${anchor}" fill="var(--chart-text)" font-size="8.8" font-family="JetBrains Mono, monospace">${SSP.formatTimeHHMM(cPts[idx].dt)}</text>`;
        }).join('');

        return `
            <div class="w-full ssp-chart-box rounded-xl p-2.5">
                <svg viewBox="0 0 ${W} ${H}" class="w-full h-auto block overflow-visible">
                    ${twilightSvg}

                    <!-- Horizontal reference lines -->
                    <line x1="${padL}" y1="${y100}" x2="${W - padR}" y2="${y100}" stroke="var(--chart-grid)" stroke-width="0.7" />
                    <text x="${padL - 4}" y="${(parseFloat(y100) + 3).toFixed(1)}" text-anchor="end" fill="var(--chart-text)" font-size="7.5" font-family="JetBrains Mono, monospace">100%</text>

                    <line x1="${padL}" y1="${y50}" x2="${W - padR}" y2="${y50}" stroke="var(--chart-grid)" stroke-dasharray="3,3" stroke-width="0.9" />
                    <text x="${padL - 4}" y="${(parseFloat(y50) + 3).toFixed(1)}" text-anchor="end" fill="var(--chart-text)" font-size="7.5" font-family="JetBrains Mono, monospace">50%</text>

                    <line x1="${padL}" y1="${y35}" x2="${W - padR}" y2="${y35}" stroke="rgba(16, 185, 129, 0.55)" stroke-dasharray="2.5,2.5" stroke-width="1" />
                    <text x="${padL - 4}" y="${(parseFloat(y35) + 3).toFixed(1)}" text-anchor="end" fill="#10b981" font-size="7.5" font-weight="700" font-family="JetBrains Mono, monospace">35%</text>

                    <!-- Color-coded cloud area & curve -->
                    ${areaPolys}
                    ${lineSegs}

                    <!-- Moon altitude dashed curve -->
                    ${moonSvg}

                    <!-- Baseline & ticks -->
                    <line x1="${padL}" y1="${yZero}" x2="${W - padR}" y2="${yZero}" stroke="var(--chart-grid)" stroke-width="1" />
                    ${xTicks}
                </svg>

                <div class="flex flex-wrap items-center justify-between gap-2 pt-1.5 mt-1 border-t border-slate-200/70 dark:border-slate-800/80 text-[10px] text-slate-600 dark:text-slate-400">
                    <div class="flex items-center gap-2">
                        <span class="font-medium">${SSP.t('pano_clouds_label', lang)}:</span>
                        <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-emerald-500"></span>${SSP.t('pano_clouds_clear', lang)}</span>
                        <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-amber-400"></span>${SSP.t('pano_clouds_part', lang)}</span>
                        <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-rose-500"></span>${SSP.t('pano_clouds_over', lang)}</span>
                    </div>
                    <span class="flex items-center gap-1.5">
                        <span class="w-3.5 border-t-2 border-dashed border-amber-500"></span>
                        <span>${SSP.t('pano_moon_alt_label', lang, { pct: night.moonPct })}</span>
                    </span>
                </div>
            </div>
        `;
    };

    /**
     * 4-state Altitude Bell Curve over local horizon (Green clear / Amber partial / Red dashed blocked by clouds / Gray below horizon).
     */
    SSP.buildAltitudeBellCurveSVG = function (target, lang) {
        const pts = target.curvePoints;
        if (!pts || pts.length < 2) return '';

        const W = 340;
        const H = 132;
        const padL = 26;
        const padR = 10;
        const padT = 22;
        const padB = 19;
        const plotW = W - padL - padR;
        const plotH = H - padT - padB;

        const toX = (idx) => padL + (idx / (pts.length - 1)) * plotW;
        const toY = (altDeg) => padT + plotH - (Math.max(0, Math.min(90, altDeg)) / 90) * plotH;

        let horizonAreaD = `M ${toX(0).toFixed(1)} ${toY(0).toFixed(1)} `;
        let horizonLineD = '';
        pts.forEach((p, i) => {
            const x = toX(i).toFixed(1);
            const y = toY(p.horizonAlt).toFixed(1);
            horizonAreaD += `L ${x} ${y} `;
            horizonLineD += (i === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`);
        });
        horizonAreaD += `L ${toX(pts.length - 1).toFixed(1)} ${toY(0).toFixed(1)} Z`;

        const y15 = toY(SSP.MIN_IMAGING_ALT).toFixed(1);
        const y45 = toY(45).toFixed(1);
        const ceilingAlt = (typeof target.ceilingAlt === 'number' && !isNaN(target.ceilingAlt)) ? target.ceilingAlt : 90;
        let ceilingSvg = '';
        if (ceilingAlt < 89) {
            const yCeil = toY(ceilingAlt);
            const bandH = Math.max(2, yCeil - padT);
            ceilingSvg = `
                <rect x="${padL}" y="${padT}" width="${plotW}" height="${bandH.toFixed(1)}" fill="rgba(100, 116, 139, 0.24)" />
                <line x1="${padL}" y1="${yCeil.toFixed(1)}" x2="${W - padR}" y2="${yCeil.toFixed(1)}" stroke="rgba(244, 63, 94, 0.65)" stroke-dasharray="4,3" stroke-width="1.2" />
                <text x="${(padL + 4)}" y="${Math.max(padT + 9, yCeil - 3).toFixed(1)}" fill="#f43f5e" font-size="8" font-weight="700" font-family="Inter, sans-serif">${SSP.t('curve_ceiling', lang, { alt: Math.round(ceilingAlt) })}</text>
            `;
        }

        let fillsSvg = '';
        let segmentsSvg = '';

        for (let i = 0; i < pts.length - 1; i++) {
            const p1 = pts[i];
            const p2 = pts[i + 1];
            if (p1.alt <= 0 && p2.alt <= 0) continue;

            const x1 = toX(i).toFixed(1);
            const y1 = toY(p1.alt).toFixed(1);
            const x2 = toX(i + 1).toFixed(1);
            const y2 = toY(p2.alt).toFixed(1);
            const yBase1 = toY(Math.max(p1.horizonAlt, SSP.MIN_IMAGING_ALT)).toFixed(1);
            const yBase2 = toY(Math.max(p2.horizonAlt, SSP.MIN_IMAGING_ALT)).toFixed(1);

            const st = (p1.status === 'red' || p2.status === 'red')
                ? 'red'
                : (p1.status === 'green' && p2.status === 'green')
                    ? 'green'
                    : (p1.status === 'amber' || p2.status === 'amber')
                        ? 'amber'
                        : 'gray';

            if (st === 'green') {
                fillsSvg += `<polygon points="${x1},${y1} ${x2},${y2} ${x2},${yBase2} ${x1},${yBase1}" fill="rgba(16, 185, 129, 0.22)" />`;
                segmentsSvg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#10b981" stroke-width="3" stroke-linecap="round" />`;
            } else if (st === 'amber') {
                fillsSvg += `<polygon points="${x1},${y1} ${x2},${y2} ${x2},${yBase2} ${x1},${yBase1}" fill="rgba(245, 158, 11, 0.14)" />`;
                segmentsSvg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#f59e0b" stroke-width="2.5" stroke-linecap="round" />`;
            } else if (st === 'red') {
                fillsSvg += `<polygon points="${x1},${y1} ${x2},${y2} ${x2},${yBase2} ${x1},${yBase1}" fill="rgba(244, 63, 94, 0.14)" />`;
                segmentsSvg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#f43f5e" stroke-width="2.4" stroke-dasharray="4,3" stroke-linecap="round" />`;
            } else {
                segmentsSvg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#94a3b8" stroke-width="1.8" opacity="0.7" stroke-linecap="round" />`;
            }
        }

        let peakIdx = 0;
        pts.forEach((p, i) => { if (p.alt > pts[peakIdx].alt) peakIdx = i; });
        const peakPt = pts[peakIdx];
        const px = toX(peakIdx);
        const py = toY(peakPt.alt);
        const peakColor = peakPt.status === 'green'
            ? '#10b981'
            : peakPt.status === 'amber'
                ? '#f59e0b'
                : peakPt.status === 'red'
                    ? '#f43f5e'
                    : '#64748b';
        const peakLabel = SSP.t('curve_peak', lang, { alt: Math.round(peakPt.alt), hm: SSP.formatTimeHHMM(peakPt.dt) });
        const peakBoxW = 94;
        const peakBoxX = Math.max(padL, Math.min(W - padR - peakBoxW, px - peakBoxW / 2));
        const peakBoxY = Math.max(2, py - 24);

        let crossCalloutSvg = '';
        if (target.crossHorizonTime) {
            let cIdx = -1;
            let bestDiff = Infinity;
            pts.forEach((p, i) => {
                const diff = Math.abs(p.dt.getTime() - target.crossHorizonTime.getTime());
                if (diff < bestDiff) { bestDiff = diff; cIdx = i; }
            });
            if (cIdx > 0 && cIdx < pts.length - 2 && Math.abs(cIdx - peakIdx) > 3) {
                const cx = toX(cIdx);
                const cy = toY(Math.max(pts[cIdx].alt, pts[cIdx].horizonAlt));
                const labelTxt = SSP.t('curve_cross_horizon', lang, { hm: SSP.formatTimeHHMM(target.crossHorizonTime) });
                const boxW = 96;
                const boxX = Math.max(padL + 2, Math.min(W - padR - boxW - 2, cx - boxW / 2));
                const boxY = Math.max(padT, cy - 28);
                crossCalloutSvg = `
                    <line x1="${cx.toFixed(1)}" y1="${(boxY + 17).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${cy.toFixed(1)}" stroke="var(--chart-horizon-stroke)" stroke-width="1" stroke-dasharray="2,2" />
                    <rect x="${boxX.toFixed(1)}" y="${boxY.toFixed(1)}" width="${boxW}" height="17" rx="5" fill="var(--chart-pill-bg)" stroke="var(--chart-pill-border)" stroke-width="0.9" />
                    <text x="${(boxX + boxW / 2).toFixed(1)}" y="${(boxY + 11.5).toFixed(1)}" text-anchor="middle" fill="var(--chart-pill-text)" font-size="8" font-family="Inter, sans-serif">${labelTxt}</text>
                `;
            }
        }

        const tickIdx = [0, Math.floor(pts.length / 2), pts.length - 1];
        const xTicks = tickIdx.map((idx, pos) => {
            const anchor = pos === 0 ? 'start' : pos === 2 ? 'end' : 'middle';
            return `<text x="${toX(idx).toFixed(1)}" y="${H - 4}" text-anchor="${anchor}" fill="var(--chart-text)" font-size="8.5" font-family="JetBrains Mono, monospace">${SSP.formatTimeHHMM(pts[idx].dt)}</text>`;
        }).join('');

        return `
            <div class="w-full ssp-chart-box rounded-xl p-2">
                <svg viewBox="0 0 ${W} ${H}" class="w-full h-auto block overflow-visible">
                    <line x1="${padL}" y1="${y45}" x2="${W - padR}" y2="${y45}" stroke="var(--chart-grid)" stroke-dasharray="3,3" stroke-width="0.8" />
                    <text x="${padL - 4}" y="${(parseFloat(y45) + 3).toFixed(1)}" text-anchor="end" fill="var(--chart-text)" font-size="7.5" font-family="JetBrains Mono, monospace">45°</text>

                    <line x1="${padL}" y1="${y15}" x2="${W - padR}" y2="${y15}" stroke="rgba(14, 165, 233, 0.45)" stroke-dasharray="2.5,2.5" stroke-width="1" />
                    <text x="${padL - 4}" y="${(parseFloat(y15) + 3).toFixed(1)}" text-anchor="end" fill="#0ea5e9" font-size="7.5" font-weight="700" font-family="JetBrains Mono, monospace">15°</text>

                    <!-- Local horizon silhouette -->
                    <path d="${horizonAreaD}" fill="var(--chart-horizon-fill)" />
                    <path d="${horizonLineD}" fill="none" stroke="var(--chart-horizon-stroke)" stroke-width="1.2" />

                    ${ceilingSvg}
                    ${fillsSvg}
                    ${segmentsSvg}

                    <text x="${(padL + plotW / 2).toFixed(1)}" y="${(padT + plotH - 4).toFixed(1)}" text-anchor="middle" fill="var(--chart-text)" font-size="8" font-family="Inter, sans-serif">${SSP.t('curve_local_horizon', lang)}</text>

                    ${crossCalloutSvg}

                    ${peakPt.alt > 0 ? `
                        <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.8" fill="${peakColor}" stroke="var(--chart-dot-stroke)" stroke-width="1.5" />
                        <rect x="${peakBoxX.toFixed(1)}" y="${peakBoxY.toFixed(1)}" width="${peakBoxW}" height="18" rx="6" fill="var(--chart-pill-bg)" stroke="${peakColor}" stroke-opacity="0.7" stroke-width="1" />
                        <text x="${(peakBoxX + peakBoxW / 2).toFixed(1)}" y="${(peakBoxY + 12).toFixed(1)}" text-anchor="middle" fill="${peakColor}" font-size="8.4" font-weight="700" font-family="JetBrains Mono, monospace">${peakLabel}</text>
                    ` : ''}

                    <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="var(--chart-grid)" stroke-width="1" />
                    ${xTicks}
                </svg>

                <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1.5 mt-1 border-t border-slate-200/70 dark:border-slate-800/80 text-[9.5px] text-slate-600 dark:text-slate-400">
                    <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-emerald-500"></span>${SSP.t('legend_green', lang)}</span>
                    <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-amber-400"></span>${SSP.t('legend_amber', lang)}</span>
                    <span class="flex items-center gap-1"><span class="w-3 border-t-2 border-dashed border-rose-500"></span>${SSP.t('legend_red_clouds', lang)}</span>
                    <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-slate-400"></span>${SSP.t('legend_gray', lang)}</span>
                </div>
            </div>
        `;
    };

    SSP.drawTargetThumbnail = function (canvas, target, scope) {
        const dpr = window.devicePixelRatio || 1;
        const w = 78;
        const h = 52;
        canvas.width = w * dpr;
        canvas.height = h * dpr;

        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);

        const bg = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w * 0.75);
        bg.addColorStop(0, '#0d152a');
        bg.addColorStop(1, '#04060d');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        const seed = target.id.charCodeAt(0) + target.id.length * 17;
        for (let i = 0; i < 20; i++) {
            const sx = ((seed * (i + 3) * 29) % (w - 6)) + 3;
            const sy = ((seed * (i + 7) * 43) % (h - 6)) + 3;
            const sz = i % 7 === 0 ? 1.4 : 0.85;
            ctx.fillStyle = i % 5 === 0 ? 'rgba(186,230,253,0.72)' : 'rgba(255,255,255,0.45)';
            ctx.beginPath();
            ctx.arc(sx, sy, sz, 0, Math.PI * 2);
            ctx.fill();
        }

        const refW_arcmin = Math.max(150, (scope ? scope.fovW * 60 : 128) * 1.25);
        const refH_arcmin = refW_arcmin * (h / w);
        const rx = Math.max(5, Math.min(w * 0.44, ((target.sizeW / refW_arcmin) * w) / 2));
        const ry = Math.max(4, Math.min(h * 0.44, ((target.sizeH / refH_arcmin) * h) / 2));

        ctx.save();
        ctx.translate(w / 2, h / 2);

        if (target.shape === 'milkyway_core') {
            ctx.rotate(-0.4);
            const grad = ctx.createLinearGradient(-rx * 1.2, 0, rx * 1.2, 0);
            grad.addColorStop(0, 'rgba(251, 191, 36, 0.08)');
            grad.addColorStop(0.5, 'rgba(253, 224, 71, 0.88)');
            grad.addColorStop(1, 'rgba(244, 63, 94, 0.28)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.ellipse(0, 0, rx * 1.2, ry * 0.8, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(4, 6, 13, 0.85)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(-rx * 0.9, -1);
            ctx.quadraticCurveTo(0, 2, rx * 0.9, -2);
            ctx.stroke();
        } else if (target.shape === 'galaxy_pair') {
            ctx.save();
            ctx.translate(-rx * 0.35, ry * 0.12);
            ctx.rotate(-0.5);
            const g1 = ctx.createRadialGradient(0, 0, 1, 0, 0, rx * 0.65);
            g1.addColorStop(0, 'rgba(255,244,214,0.96)');
            g1.addColorStop(0.45, 'rgba(148,197,255,0.45)');
            g1.addColorStop(1, 'rgba(59,130,246,0)');
            ctx.fillStyle = g1;
            ctx.beginPath();
            ctx.ellipse(0, 0, rx * 0.65, ry * 0.42, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            ctx.save();
            ctx.translate(rx * 0.48, -ry * 0.3);
            ctx.rotate(0.45);
            const g2 = ctx.createRadialGradient(0, 0, 0.5, 0, 0, rx * 0.45);
            g2.addColorStop(0, 'rgba(253,224,71,0.95)');
            g2.addColorStop(0.5, 'rgba(244,63,94,0.42)');
            g2.addColorStop(1, 'rgba(244,63,94,0)');
            ctx.fillStyle = g2;
            ctx.beginPath();
            ctx.ellipse(0, 0, rx * 0.45, Math.max(2, ry * 0.18), 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        } else if (target.shape.startsWith('spiral')) {
            ctx.rotate(-0.42);
            const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, rx);
            grad.addColorStop(0, 'rgba(255, 244, 214, 0.96)');
            grad.addColorStop(0.38, 'rgba(147, 197, 253, 0.48)');
            grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
            ctx.fill();
        } else if (target.shape.startsWith('nebula') || target.shape.startsWith('planetary')) {
            const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, Math.max(rx, ry));
            grad.addColorStop(0, target.shape === 'nebula_bright' ? 'rgba(253, 186, 116, 0.95)' : 'rgba(244, 63, 94, 0.88)');
            grad.addColorStop(0.45, 'rgba(236, 72, 153, 0.48)');
            grad.addColorStop(0.75, 'rgba(56, 189, 248, 0.22)');
            grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.ellipse(0, 0, rx, ry, 0.22, 0, Math.PI * 2);
            ctx.fill();
            if (target.shape === 'nebula_ring') {
                ctx.fillStyle = '#070c1a';
                ctx.beginPath();
                ctx.arc(0, 0, rx * 0.34, 0, Math.PI * 2);
                ctx.fill();
            }
        } else if (target.shape.includes('cluster') || target.shape === 'globular') {
            if (target.shape === 'cluster_nebulous') {
                const bgNeb = ctx.createRadialGradient(0, 0, 1, 0, 0, rx);
                bgNeb.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
                bgNeb.addColorStop(1, 'rgba(56, 189, 248, 0)');
                ctx.fillStyle = bgNeb;
                ctx.beginPath();
                ctx.arc(0, 0, rx, 0, Math.PI * 2);
                ctx.fill();
            }
            const count = target.shape === 'globular' ? 30 : 18;
            for (let i = 0; i < count; i++) {
                const angle = i * 2.39996;
                const dist = (i / count) * rx;
                const sx = Math.cos(angle) * dist;
                const sy = Math.sin(angle) * dist * (ry / Math.max(1, rx));
                ctx.fillStyle = i % 3 === 0 ? '#bae6fd' : '#ffffff';
                ctx.beginPath();
                ctx.arc(sx, sy, i < 4 ? 1.4 : 0.9, 0, Math.PI * 2);
                ctx.fill();
            }
        } else if (target.shape === 'moon_disc') {
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath();
            ctx.arc(0, 0, Math.min(rx, ry) * 1.1, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(71, 85, 105, 0.48)';
            ctx.beginPath();
            ctx.arc(-2.5, -2, Math.min(rx, ry) * 0.3, 0, Math.PI * 2);
            ctx.arc(3, 2, Math.min(rx, ry) * 0.22, 0, Math.PI * 2);
            ctx.fill();
        } else if (target.shape === 'conjunction') {
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.arc(-9, 2, 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.arc(10, -3, 2.5, 0, Math.PI * 2);
            ctx.fill();
        } else if (target.shape === 'planet_saturn') {
            ctx.rotate(-0.32);
            ctx.strokeStyle = 'rgba(253, 230, 138, 0.78)';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.ellipse(0, 0, 16, 4.8, 0, 0, Math.PI * 2);
            ctx.stroke();
            const g = ctx.createRadialGradient(-2, -2, 1, 0, 0, 7.5);
            g.addColorStop(0, '#fef9c3');
            g.addColorStop(1, '#b45309');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
            ctx.fill();
        } else if (target.shape === 'planet_jupiter') {
            const g = ctx.createLinearGradient(-8, -8, 8, 8);
            g.addColorStop(0, '#fef3c7');
            g.addColorStop(0.5, '#d97706');
            g.addColorStop(1, '#fde68a');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(120, 53, 15, 0.45)';
            ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(-7.2, -2); ctx.lineTo(7.2, -2); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(-7.2, 2.2); ctx.lineTo(7.2, 2.2); ctx.stroke();
            // 4 Galilean moons
            [[-17, 4], [-12, 2], [13, -2], [19, -4]].forEach(([mx, my]) => {
                ctx.fillStyle = '#e0f2fe';
                ctx.beginPath(); ctx.arc(mx, my, 1.2, 0, Math.PI * 2); ctx.fill();
            });
        } else if (target.shape === 'planet_disc') {
            const c = target.color || '#fef08a';
            const g = ctx.createRadialGradient(-2, -2, 1, 0, 0, 7);
            g.addColorStop(0, '#ffffff');
            g.addColorStop(0.35, c);
            g.addColorStop(1, 'rgba(15, 23, 42, 0.25)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
            ctx.fill();
        } else if (target.shape === 'comet') {
            ctx.rotate(-0.45);
            const tail = ctx.createLinearGradient(0, 0, 26, 0);
            tail.addColorStop(0, 'rgba(103, 232, 249, 0.78)');
            tail.addColorStop(0.55, 'rgba(103, 232, 249, 0.22)');
            tail.addColorStop(1, 'rgba(103, 232, 249, 0)');
            ctx.fillStyle = tail;
            ctx.beginPath();
            ctx.moveTo(0, -3.2);
            ctx.lineTo(26, -7.5);
            ctx.lineTo(26, 7.5);
            ctx.lineTo(0, 3.2);
            ctx.closePath();
            ctx.fill();
            const coma = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 7);
            coma.addColorStop(0, '#ffffff');
            coma.addColorStop(0.4, '#6ee7b7');
            coma.addColorStop(1, 'rgba(16, 185, 129, 0)');
            ctx.fillStyle = coma;
            ctx.beginPath();
            ctx.arc(0, 0, 7, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();

        const fovW_arcmin = scope ? scope.fovW * 60 : 128;
        const fovH_arcmin = scope ? scope.fovH * 60 : 72;
        const boxW = Math.min(w - 6, Math.max(18, (fovW_arcmin / refW_arcmin) * w));
        const boxH = Math.min(h - 6, Math.max(12, (fovH_arcmin / refH_arcmin) * h));
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.92)';
        ctx.lineWidth = 1.25;
        ctx.strokeRect((w - boxW) / 2, (h - boxH) / 2, boxW, boxH);
    };

    SSP.drawHorizonRadar = function (canvas, horizonPoints, size) {
        if (!canvas) return;
        const dpr = window.devicePixelRatio || 1;
        const pxSize = size || 96;
        canvas.width = pxSize * dpr;
        canvas.height = pxSize * dpr;

        const ctx = canvas.getContext('2d');
        const cx = canvas.width / 2;
        const cy = canvas.height / 2;
        const maxR = (pxSize * 0.4) * dpr;

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = '#071022';
        ctx.beginPath();
        ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
        ctx.fill();

        [30, 60].forEach((alt) => {
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
            ctx.lineWidth = 1 * dpr;
            ctx.beginPath();
            ctx.arc(cx, cy, maxR * (1 - alt / 90), 0, Math.PI * 2);
            ctx.stroke();
        });

        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 1.2 * dpr;
        ctx.beginPath();
        ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, maxR, 0, Math.PI * 2, false);
        for (let az = 360; az >= 0; az -= 5) {
            const alt = Math.max(0, Math.min(88, SSP.getHorizonAltAtAzimuth(az, horizonPoints)));
            const r = maxR * (1 - alt / 90);
            const rad = (az - 90) * Math.PI / 180;
            const px = cx + Math.cos(rad) * r;
            const py = cy + Math.sin(rad) * r;
            if (az === 360) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(239, 68, 68, 0.42)';
        ctx.fill('evenodd');
        ctx.restore();

        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 1.2 * dpr;
        ctx.beginPath();
        for (let az = 0; az <= 360; az += 5) {
            const alt = Math.max(0, Math.min(88, SSP.getHorizonAltAtAzimuth(az, horizonPoints)));
            const r = maxR * (1 - alt / 90);
            const rad = (az - 90) * Math.PI / 180;
            const px = cx + Math.cos(rad) * r;
            const py = cy + Math.sin(rad) * r;
            if (az === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.stroke();

        ctx.fillStyle = '#38bdf8';
        ctx.font = `bold ${9.5 * dpr}px "Inter", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('N', cx, cy - maxR - 2.5 * dpr);
    };

    /**
     * Real DSS2 Sky Survey cutout via CDS Aladin HiPS2FITS service, matched dynamically
     * to the selected telescope's exact angular FOV (with optional 90° rotation).
     * Returns null for solar-system bodies (Moon, planets, conjunctions, comets).
     */
    SSP.getDSS2ThumbUrl = function (target, scope, rotated) {
        if (!target || !scope) return null;
        if (['moon', 'planet', 'conjunction', 'comet'].includes(target.type)) return null;
        if (typeof target.ra !== 'number' || typeof target.dec !== 'number') return null;

        const imgW = 480;
        const imgH = 320;
        const aspect = imgW / imgH;

        const fovW = rotated ? scope.fovH : scope.fovW;
        const fovH = rotated ? scope.fovW : scope.fovH;
        const reqFovW = Math.max(0.35, Math.min(12.0, Math.max(fovW * 1.38, fovH * 1.38 * aspect)));
        const reqFovH = reqFovW / aspect;

        const boxWPct = Math.min(94, Math.max(12, (fovW / reqFovW) * 100));
        const boxHPct = Math.min(94, Math.max(12, (fovH / reqFovH) * 100));

        const raDeg = (target.ra * 15).toFixed(4);
        const decDeg = target.dec.toFixed(4);
        const url = `https://alasky.cds.unistra.fr/hips-image-services/hips2fits?hips=CDS%2FP%2FDSS2%2Fcolor&width=${imgW}&height=${imgH}&fov=${reqFovW.toFixed(3)}&projection=TAN&coordsys=icrs&ra=${raDeg}&dec=${decDeg}&format=jpg`;
        return { url, boxWPct, boxHPct, fovW, fovH };
    };
})(window);
