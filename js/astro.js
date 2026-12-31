/* Simple Sky Planner — Astronomy, Horizon, Weather, Direction & Chaining Engine */
(function (global) {
    'use strict';

    const SSP = (global.SSP = global.SSP || {});

    const MIN_IMAGING_ALT = 15;
    const OPTIMAL_CLOUD_PCT = 35;
    const PARTIAL_CLOUD_PCT = 65;

    SSP.MIN_IMAGING_ALT = MIN_IMAGING_ALT;
    SSP.OPTIMAL_CLOUD_PCT = OPTIMAL_CLOUD_PCT;
    SSP.PARTIAL_CLOUD_PCT = PARTIAL_CLOUD_PCT;

    SSP.formatTimeHHMM = function (date) {
        if (!date || isNaN(date.getTime())) return '--:--';
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    };

    SSP.formatDuration = function (ms) {
        const totalMin = Math.max(0, Math.round(ms / 60000));
        const h = Math.floor(totalMin / 60);
        const m = totalMin % 60;
        if (h > 0 && m > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
        if (h > 0) return `${h}h`;
        return `${m}m`;
    };

    SSP.azToCardinal = function (az, lang) {
        const dirs = SSP.CARDINAL_DIRS[lang] || SSP.CARDINAL_DIRS.es;
        const norm = ((az % 360) + 360) % 360;
        return dirs[Math.round(norm / 45) % 8];
    };

    SSP.azToSector = function (az) {
        const norm = ((az % 360) + 360) % 360;
        if (norm >= 315 || norm < 45) return 'N';
        if (norm >= 45 && norm < 135) return 'E';
        if (norm >= 135 && norm < 225) return 'S';
        return 'W';
    };

    SSP.buildTrajectoryLabel = function (startDir, peakDir, endDir) {
        const seq = [startDir, peakDir, endDir].filter(Boolean);
        const dedup = [];
        seq.forEach((d) => {
            if (!dedup.length || dedup[dedup.length - 1] !== d) dedup.push(d);
        });
        return dedup.join(' → ');
    };

    SSP.getHorizonAltAtAzimuth = function (az, horizonPoints) {
        const pts = [...(horizonPoints || [])].sort((a, b) => a.az - b.az);
        if (pts.length === 0) return 0;
        if (pts.length === 1) return pts[0].alt;

        const normAz = ((az % 360) + 360) % 360;
        for (let i = 0; i < pts.length; i++) {
            const p1 = pts[i];
            const p2 = pts[(i + 1) % pts.length];
            let az1 = p1.az;
            let az2 = p2.az;
            let target = normAz;

            if (i === pts.length - 1) {
                az2 += 360;
                if (target < az1) target += 360;
            }
            if (target >= az1 && target <= az2) {
                const span = az2 - az1;
                if (span === 0) return p1.alt;
                const frac = (target - az1) / span;
                return p1.alt + frac * (p2.alt - p1.alt);
            }
        }
        return pts[0].alt;
    };

    SSP.parseHorizonText = function (rawText) {
        const lines = String(rawText || '').split(/\r?\n/);
        const parsed = [];
        lines.forEach((line) => {
            const clean = line.trim();
            if (!clean || clean.startsWith('#') || clean.startsWith(';')) return;
            const parts = clean.split(/[\s,;]+/);
            if (parts.length >= 2) {
                const az = parseFloat(parts[0]);
                const alt = parseFloat(parts[1]);
                if (!isNaN(az) && !isNaN(alt)) {
                    parsed.push({
                        az: ((az % 360) + 360) % 360,
                        alt: Math.max(0, Math.min(89, alt))
                    });
                }
            }
        });
        return parsed.sort((a, b) => a.az - b.az);
    };

    SSP.formatHorizonText = function (horizonPoints, headerComment) {
        const sorted = [...(horizonPoints || [])].sort((a, b) => a.az - b.az);
        const header = headerComment || '# Horizon profile exported from Simple Sky Planner';
        return `${header}\n` + sorted.map((p) => `${p.az.toFixed(1)} ${Math.max(0, p.alt).toFixed(1)}`).join('\n') + '\n';
    };

    SSP.getObserver = function (location) {
        return new Astronomy.Observer(location.lat, location.lon, 420);
    };

    SSP.getRaDecHorizontal = function (raHours, decDeg, date, observer) {
        const hor = Astronomy.Horizon(date, observer, raHours, decDeg, 'normal');
        return { az: hor.azimuth, alt: hor.altitude };
    };

    SSP.getBodyHorizontal = function (bodyName, date, observer) {
        const eq = Astronomy.Equator(bodyName, date, observer, true, true);
        const hor = Astronomy.Horizon(date, observer, eq.ra, eq.dec, 'normal');
        return { az: hor.azimuth, alt: hor.altitude, ra: eq.ra, dec: eq.dec };
    };

    SSP.angularSeparationDeg = function (ra1Hours, dec1Deg, ra2Hours, dec2Deg) {
        const ra1 = (ra1Hours * 15) * Math.PI / 180;
        const dec1 = dec1Deg * Math.PI / 180;
        const ra2 = (ra2Hours * 15) * Math.PI / 180;
        const dec2 = dec2Deg * Math.PI / 180;
        const cosSep = Math.sin(dec1) * Math.sin(dec2) + Math.cos(dec1) * Math.cos(dec2) * Math.cos(ra1 - ra2);
        return Math.acos(Math.max(-1, Math.min(1, cosSep))) * 180 / Math.PI;
    };

    SSP.computeNightWindow = function (baseDate, location) {
        const observer = SSP.getObserver(location);
        const startSearch = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), 14, 0, 0);
        const endSearch = new Date(startSearch.getTime() + 20 * 3600 * 1000);

        let sunset = null;
        let nauticalDusk = null;
        let nauticalDawn = null;
        let sunrise = null;

        for (let ms = startSearch.getTime(); ms <= endSearch.getTime(); ms += 10 * 60000) {
            const d = new Date(ms);
            const sun = SSP.getBodyHorizontal('Sun', d, observer);
            if (sun.alt <= 0 && !sunset) sunset = d;
            if (sun.alt <= -12 && !nauticalDusk) nauticalDusk = d;
            if (nauticalDusk && sun.alt > -12 && !nauticalDawn) nauticalDawn = d;
            if (sunset && sun.alt > 0 && !sunrise) { sunrise = d; break; }
        }

        const dusk = nauticalDusk || new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), 20, 30, 0);
        const dawn = nauticalDawn || new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + 1, 6, 30, 0);
        const midNight = new Date((dusk.getTime() + dawn.getTime()) / 2);
        const nightDurationMs = Math.max(0, dawn.getTime() - dusk.getTime());

        const illum = Astronomy.Illumination('Moon', midNight);
        const moonPct = Math.round(illum.phase_fraction * 100);
        const phaseAngle = Astronomy.MoonPhase(midNight);

        let moonEmoji = '🌑';
        if (moonPct >= 92) moonEmoji = '🌕';
        else if (moonPct >= 60) moonEmoji = phaseAngle < 180 ? '🌔' : '🌖';
        else if (moonPct >= 35) moonEmoji = phaseAngle < 180 ? '🌓' : '🌗';
        else if (moonPct >= 8) moonEmoji = phaseAngle < 180 ? '🌒' : '🌘';

        const moonRiseEvt = Astronomy.SearchRiseSet('Moon', observer, +1, startSearch, 1.2);
        const moonSetEvt = Astronomy.SearchRiseSet('Moon', observer, -1, startSearch, 1.2);

        const moonCurve = [];
        let moonUpHours = 0;
        for (let ms = dusk.getTime(); ms <= dawn.getTime(); ms += 30 * 60000) {
            const dt = new Date(ms);
            const mHor = SSP.getBodyHorizontal('Moon', dt, observer);
            moonCurve.push({ dt, alt: mHor.alt });
            if (mHor.alt > 5) moonUpHours += 0.5;
        }

        return {
            sunset,
            sunrise,
            dusk,
            dawn,
            midNight,
            nightDurationMs,
            nightDurationText: SSP.formatDuration(nightDurationMs),
            moonPct,
            moonEmoji,
            moonRise: moonRiseEvt ? moonRiseEvt.date : null,
            moonSet: moonSetEvt ? moonSetEvt.date : null,
            moonCurve,
            moonUpHours
        };
    };

    SSP.fetchWeatherFor5Days = async function (location) {
        try {
            const url = `https://api.open-meteo.com/v1/forecast?latitude=${location.lat.toFixed(4)}&longitude=${location.lon.toFixed(4)}&hourly=cloud_cover,temperature_2m,relative_humidity_2m,wind_gusts_10m&timezone=auto&forecast_days=6`;
            const res = await fetch(url);
            if (!res.ok) throw new Error('HTTP error');
            const data = await res.json();
            return { ok: true, hourly: data.hourly };
        } catch (err) {
            return { ok: false, hourly: null };
        }
    };

    SSP.getWeatherAtTimestamp = function (dt, hourly) {
        if (!hourly || !hourly.time || hourly.time.length === 0) {
            return { cloud: 18, temp: 9, humidity: 68, gusts: 10 };
        }
        const targetMs = dt.getTime();
        let bestIdx = 0;
        let bestDiff = Infinity;
        for (let i = 0; i < hourly.time.length; i++) {
            const ms = new Date(hourly.time[i]).getTime();
            const diff = Math.abs(ms - targetMs);
            if (diff < bestDiff) {
                bestDiff = diff;
                bestIdx = i;
            }
        }
        return {
            cloud: hourly.cloud_cover ? hourly.cloud_cover[bestIdx] : 18,
            temp: hourly.temperature_2m ? Math.round(hourly.temperature_2m[bestIdx]) : 9,
            humidity: hourly.relative_humidity_2m ? Math.round(hourly.relative_humidity_2m[bestIdx]) : 68,
            gusts: hourly.wind_gusts_10m ? Math.round(hourly.wind_gusts_10m[bestIdx]) : 10
        };
    };

    SSP.getNightWeatherSummary = function (astro, hourly) {
        let cloudSum = 0;
        let count = 0;
        let clearHours = 0;
        let minTemp = Infinity;
        let humSum = 0;
        let maxGusts = 0;
        const cloudSeries = [];

        for (let ms = astro.dusk.getTime(); ms <= astro.dawn.getTime(); ms += 30 * 60000) {
            const dt = new Date(ms);
            const w = SSP.getWeatherAtTimestamp(dt, hourly);
            cloudSeries.push({ dt, cloud: w.cloud });
            cloudSum += w.cloud;
            humSum += w.humidity;
            if (w.temp < minTemp) minTemp = w.temp;
            if (w.gusts > maxGusts) maxGusts = w.gusts;
            if (w.cloud <= OPTIMAL_CLOUD_PCT) clearHours += 0.5;
            count++;
        }

        const cloudAvg = count > 0 ? Math.round(cloudSum / count) : 18;
        const clearPct = Math.round(Math.max(0, Math.min(100, 100 - cloudAvg)));

        return {
            cloudAvg,
            clearPct,
            clearHours: Math.round(clearHours * 10) / 10,
            minTemp: minTemp === Infinity ? 8 : minTemp,
            avgHumidity: count > 0 ? Math.round(humSum / count) : 65,
            maxGusts,
            cloudSeries
        };
    };

    function finalizeTrajectory(curvePoints, wStart, wEnd, peakAz, lang) {
        const usablePts = curvePoints.filter((p) => p.dt >= wStart && p.dt <= wEnd);
        const refPts = usablePts.length >= 2 ? usablePts : curvePoints.filter((p) => p.alt >= Math.max(p.horizonAlt, MIN_IMAGING_ALT));
        const startAz = refPts.length ? refPts[0].az : peakAz;
        const endAz = refPts.length ? refPts[refPts.length - 1].az : peakAz;

        const startDir = SSP.azToCardinal(startAz, lang);
        const peakDir = SSP.azToCardinal(peakAz, lang);
        const endDir = SSP.azToCardinal(endAz, lang);
        const trajectoryLabel = SSP.buildTrajectoryLabel(startDir, peakDir, endDir);

        // Determine cardinal sectors where target spends >= 30 min (2 samples of 15 min)
        const sectorCounts = { N: 0, E: 0, S: 0, W: 0 };
        refPts.forEach((p) => { sectorCounts[SSP.azToSector(p.az)]++; });
        const sectors = Object.keys(sectorCounts).filter((s) => sectorCounts[s] >= 2);
        if (!sectors.length) sectors.push(SSP.azToSector(peakAz));

        return {
            startAz: Math.round(startAz),
            peakAz: Math.round(peakAz),
            endAz: Math.round(endAz),
            startDir,
            peakDir,
            endDir,
            trajectoryLabel,
            sectors
        };
    }

    SSP.buildBalconyHorizonPoints = function (centerAz, openWidthDeg, floorAlt) {
        const half = Math.max(20, Math.min(130, openWidthDeg / 2));
        const floor = Math.max(0, Math.min(70, Number(floorAlt) || 0));
        const points = [];
        for (let az = 0; az < 360; az += 15) {
            const diff = Math.abs((((az - centerAz) % 360) + 540) % 360 - 180);
            points.push({ az, alt: diff <= half ? floor : 88 });
        }
        const cardinal8 = [0, 45, 90, 135, 180, 225, 270, 315].map((az) => {
            const diff = Math.abs((((az - centerAz) % 360) + 540) % 360 - 180);
            return diff <= half ? floor : 88;
        });
        return { points, cardinal8 };
    };

    SSP.computeTargetsForNight = function (nightInfo, state, isTonight) {
        const observer = SSP.getObserver(state.location);
        const scope = SSP.getActiveScope(state.scopeId, state.customScope);
        const lang = state.lang || 'es';
        const ceilingAlt = (typeof state.ceilingAlt === 'number' && !isNaN(state.ceilingAlt))
            ? Math.max(30, Math.min(90, state.ceilingAlt))
            : 90;
        const scopeW = scope.fovW * 60;
        const scopeH = scope.fovH * 60;

        const { dusk, dawn, midNight, moonPct, clearHours, moonUpHours } = nightInfo;
        const stepMs = 15 * 60 * 1000;
        const lowMoonInterference = moonPct < 45 || moonUpHours <= 2.5;
        const isDarkLongNight = clearHours >= 4.0 && lowMoonInterference;

        const timestamps = [];
        for (let ms = dusk.getTime(); ms <= dawn.getTime(); ms += stepMs) {
            timestamps.push(new Date(ms));
        }

        const now = new Date();
        const checkLiveNow = Boolean(isTonight && now >= dusk && now <= dawn);
        const nowWeather = checkLiveNow ? SSP.getWeatherAtTimestamp(now, state.hourlyWeather) : null;

        const midMoonEq = Astronomy.Equator('Moon', midNight, observer, true, true);
        const evaluated = [];

        SSP.TARGET_CATALOG.forEach((item) => {
            // Fast latitude visibility pre-filter
            const maxPossibleAlt = 90 - Math.abs(state.location.lat - item.dec);
            if (maxPossibleAlt < MIN_IMAGING_ALT) return;

            let firstOptimal = null, lastOptimal = null;
            let firstUsable = null, lastUsable = null;
            let optimalSamples = 0, usableSamples = 0, cloudyHighSamples = 0, geomSamples = 0;
            let maxAlt = -90, peakTime = midNight, peakAz = 0;
            let crossHorizonTime = null;
            let prevInWindow = false;

            const curvePoints = timestamps.map((dt, i) => {
                const hor = SSP.getRaDecHorizontal(item.ra, item.dec, dt, observer);
                const customHorAlt = SSP.getHorizonAltAtAzimuth(hor.az, state.horizonPoints);
                const minReq = Math.max(customHorAlt, MIN_IMAGING_ALT);
                const weather = SSP.getWeatherAtTimestamp(dt, state.hourlyWeather);

                const belowFloor = hor.alt < minReq;
                const aboveCeiling = hor.alt > ceilingAlt;
                const inSkyWindow = !belowFloor && !aboveCeiling;

                if (i > 0 && inSkyWindow && !prevInWindow && !crossHorizonTime) {
                    crossHorizonTime = dt;
                }
                prevInWindow = inSkyWindow;

                let status = 'gray';
                let blockedBy = 'none';
                if (belowFloor) {
                    blockedBy = 'horizon';
                } else if (aboveCeiling) {
                    blockedBy = 'ceiling';
                } else {
                    geomSamples++;
                    if (weather.cloud <= OPTIMAL_CLOUD_PCT) {
                        status = 'green';
                        optimalSamples++;
                        if (!firstOptimal) firstOptimal = dt;
                        lastOptimal = dt;
                        usableSamples++;
                        if (!firstUsable) firstUsable = dt;
                        lastUsable = dt;
                    } else if (weather.cloud <= PARTIAL_CLOUD_PCT) {
                        status = 'amber';
                        blockedBy = 'clouds';
                        usableSamples++;
                        if (!firstUsable) firstUsable = dt;
                        lastUsable = dt;
                    } else {
                        status = 'red';
                        blockedBy = 'clouds';
                        cloudyHighSamples++;
                    }
                }

                if (hor.alt > maxAlt) {
                    maxAlt = hor.alt;
                    peakAz = hor.az;
                    peakTime = dt;
                }

                return {
                    dt,
                    az: hor.az,
                    alt: hor.alt,
                    horizonAlt: customHorAlt,
                    cloud: weather.cloud,
                    status,
                    blockedBy
                };
            });

            // HARD-DISCARD RULE: walls & balcony roofs don't move.
            const geomMinutes = geomSamples * 15;
            const minPhysicalMin = item.isFaint ? 60 : 30;
            const minRecommendedMin = item.isFaint ? 120 : 60;
            if (geomMinutes < minPhysicalMin) return;

            const optimalMinutes = optimalSamples * 15;
            const usableMinutes = usableSamples * 15;
            const moonSep = Math.round(SSP.angularSeparationDeg(item.ra, item.dec, midMoonEq.ra, midMoonEq.dec));

            // Dynamic FOV framing fit
            const fitW = item.sizeW / scopeW;
            const fitH = item.sizeH / scopeH;
            const maxFit = Math.max(fitW, fitH);
            let framingScore = 24;
            if (maxFit >= 0.25 && maxFit <= 1.05) framingScore = 28;
            else if (maxFit > 1.05 && maxFit <= 1.45) framingScore = 21;
            else if (maxFit > 1.45) framingScore = 15;
            else if (maxFit < 0.16) framingScore = 15;

            // Built-in filter bonus on emission nebulae
            let filterBonus = 0;
            if (item.type === 'nebula' && item.shape !== 'nebula_dark') {
                if (scope.filter === 'duoband') filterBonus = 9;
                else if (scope.filter === 'lp') filterBonus = 5;
            }

            // Slight boost for brighter showpieces so well-known targets shine above tiny dim galaxies
            const magBonus = item.mag <= 4.5 ? 6 : item.mag <= 6.5 ? 3 : item.mag >= 9.3 ? -5 : 0;

            const effectiveMin = optimalMinutes > 0
                ? optimalMinutes
                : (usableMinutes > 0 ? usableMinutes * 0.45 : geomMinutes * 0.12);
            const durationScore = Math.min(34, (effectiveMin / 240) * 34);
            const altScore = Math.min(18, (maxAlt / 75) * 18);

            // Soft penalty (DO NOT discard) if clouds shorten the clear window below recommended integration
            let shortWindowPenalty = 0;
            const isShortClearWindow = optimalMinutes > 0 && optimalMinutes < minRecommendedMin;
            if (isShortClearWindow) {
                shortWindowPenalty = Math.round((1 - optimalMinutes / minRecommendedMin) * 18);
            }

            let adaptiveBonus = 0;
            let hasDarkNightBadge = false;
            if (item.isFaint) {
                const filterHelps = (item.type === 'nebula' && (scope.filter === 'duoband' || scope.filter === 'lp'));
                if (isDarkLongNight && optimalMinutes >= 150) {
                    adaptiveBonus = 10;
                    hasDarkNightBadge = true;
                } else if (!lowMoonInterference && !filterHelps) {
                    adaptiveBonus = -14;
                }
            } else if (!lowMoonInterference) {
                adaptiveBonus = 6;
            }

            let moonPenalty = 0;
            if (moonPct > 30 && moonSep < 60) {
                const filterSoften = (item.type === 'nebula' && scope.filter === 'duoband') ? 0.35 : (item.type === 'nebula' && scope.filter === 'lp') ? 0.65 : 1.0;
                moonPenalty = ((60 - moonSep) / 60) * (moonPct / 100) * 22 * filterSoften;
            }

            const rawScore = framingScore + durationScore + altScore + filterBonus + magBonus + adaptiveBonus - moonPenalty - shortWindowPenalty;
            const displayScore = Math.round(Math.max(8, Math.min(99, rawScore)));

            let wStart = firstOptimal || firstUsable;
            let wEnd = lastOptimal || lastUsable;
            if (!wStart) {
                const abovePts = curvePoints.filter((p) => p.blockedBy !== 'horizon' && p.blockedBy !== 'ceiling');
                wStart = abovePts[0].dt;
                wEnd = abovePts[abovePts.length - 1].dt;
            }

            const traj = finalizeTrajectory(curvePoints, wStart, wEnd, peakAz, lang);

            let isVisibleNow = false;
            let currentAlt = null;
            if (checkLiveNow) {
                const nowHor = SSP.getRaDecHorizontal(item.ra, item.dec, now, observer);
                const nowHorAlt = SSP.getHorizonAltAtAzimuth(nowHor.az, state.horizonPoints);
                currentAlt = Math.round(nowHor.alt);
                isVisibleNow = nowHor.alt >= Math.max(nowHorAlt, MIN_IMAGING_ALT) && nowHor.alt <= ceilingAlt && nowWeather.cloud <= OPTIMAL_CLOUD_PCT;
            }

            evaluated.push({
                ...item,
                ...traj,
                ceilingAlt,
                isEvent: false,
                isVisibleNow,
                isShortClearWindow,
                geomMinutes,
                minRecommendedMin,
                currentAlt,
                hasDarkNightBadge,
                hasOptimalWindow: optimalSamples >= 1,
                hasAnyUsable: usableSamples >= 1,
                cloudyHighSamples,
                windowStart: wStart,
                windowEnd: wEnd,
                optimalStart: firstOptimal,
                optimalEnd: lastOptimal,
                usableMinutes: optimalMinutes > 0 ? optimalMinutes : usableMinutes,
                optimalMinutes,
                maxAlt: Math.round(maxAlt),
                peakTime,
                crossHorizonTime,
                moonSep,
                curvePoints,
                rawScore,
                score: displayScore
            });
        });

        // Include Moon when >= 15% illuminated
        if (moonPct >= 15) {
            let firstOpt = null, lastOpt = null, firstVis = null, lastVis = null;
            let optSamples = 0, visSamples = 0, maxAlt = -90, peakAz = 0, peakTime = midNight;
            let crossHorizonTime = null, prevAbove = false;

            const curvePoints = timestamps.map((dt, i) => {
                const hor = SSP.getBodyHorizontal('Moon', dt, observer);
                const customHorAlt = SSP.getHorizonAltAtAzimuth(hor.az, state.horizonPoints);
                const weather = SSP.getWeatherAtTimestamp(dt, state.hourlyWeather);
                const above = hor.alt >= Math.max(customHorAlt, 10);
                if (i > 0 && above && !prevAbove && !crossHorizonTime) crossHorizonTime = dt;
                prevAbove = above;

                let status = 'gray';
                if (above) {
                    visSamples++;
                    if (!firstVis) firstVis = dt;
                    lastVis = dt;
                    if (weather.cloud <= 45) {
                        status = 'green';
                        optSamples++;
                        if (!firstOpt) firstOpt = dt;
                        lastOpt = dt;
                    } else if (weather.cloud <= 70) {
                        status = 'amber';
                    } else {
                        status = 'red';
                    }
                }
                if (hor.alt > maxAlt) { maxAlt = hor.alt; peakAz = hor.az; peakTime = dt; }
                return { dt, az: hor.az, alt: hor.alt, horizonAlt: customHorAlt, cloud: weather.cloud, status };
            });

            if (visSamples >= 2) {
                const wStart = optSamples >= 1 ? firstOpt : firstVis;
                const wEnd = optSamples >= 1 ? lastOpt : lastVis;
                const traj = finalizeTrajectory(curvePoints, wStart, wEnd, peakAz, lang);
                const moonScore = Math.round(Math.max(40, Math.min(92, 46 + moonPct * 0.36)));
                let isVisibleNow = false;
                if (checkLiveNow) {
                    const nh = SSP.getBodyHorizontal('Moon', now, observer);
                    isVisibleNow = nh.alt >= Math.max(SSP.getHorizonAltAtAzimuth(nh.az, state.horizonPoints), 10) && nowWeather.cloud <= 45;
                }
                evaluated.push({
                    id: 'MOON',
                    name: `Luna (${moonPct}%)`,
                    nameEn: `Moon (${moonPct}%)`,
                    type: 'moon',
                    shape: 'moon_disc',
                    mag: -11.5,
                    sizeW: 31,
                    sizeH: 31,
                    exp: '1/250s',
                    frames: '50 - 80',
                    gain: 'Baja (0)',
                    noteEs: 'Usa modo vídeo o ráfaga rápida; baja la exposición manual para no quemar cráteres.',
                    noteEn: 'Use fast burst or video mode; lower exposure manually to preserve crater detail.',
                    wikiEs: 'Luna',
                    wikiEn: 'Moon',
                    stellariumId: 'Moon',
                    astrobinQ: 'Moon',
                    ...traj,
                    isEvent: false,
                    isVisibleNow,
                    hasDarkNightBadge: false,
                    hasOptimalWindow: optSamples >= 1,
                    hasAnyUsable: optSamples >= 1,
                    windowStart: wStart,
                    windowEnd: wEnd,
                    optimalStart: firstOpt,
                    optimalEnd: lastOpt,
                    usableMinutes: (optSamples >= 1 ? optSamples : visSamples) * 15,
                    optimalMinutes: optSamples * 15,
                    maxAlt: Math.round(maxAlt),
                    peakTime,
                    crossHorizonTime,
                    moonSep: 0,
                    curvePoints,
                    rawScore: moonScore,
                    score: moonScore
                });
            }
        }

        // Planetary conjunctions with Moon (< 5°)
        const planets = [
            { key: 'Venus', es: 'Venus', en: 'Venus' },
            { key: 'Mars', es: 'Marte', en: 'Mars' },
            { key: 'Jupiter', es: 'Júpiter', en: 'Jupiter' },
            { key: 'Saturn', es: 'Saturno', en: 'Saturn' }
        ];
        planets.forEach((p) => {
            const pEq = Astronomy.Equator(p.key, midNight, observer, true, true);
            const sepMoon = SSP.angularSeparationDeg(pEq.ra, pEq.dec, midMoonEq.ra, midMoonEq.dec);
            if (sepMoon <= 5.0) {
                let firstVis = null, lastVis = null, visSamples = 0, maxAlt = -90, peakAz = 0, peakTime = midNight;
                let crossHorizonTime = null, prevAbove = false;
                const curvePoints = timestamps.map((dt, i) => {
                    const hor = SSP.getBodyHorizontal(p.key, dt, observer);
                    const customHorAlt = SSP.getHorizonAltAtAzimuth(hor.az, state.horizonPoints);
                    const weather = SSP.getWeatherAtTimestamp(dt, state.hourlyWeather);
                    const above = hor.alt >= Math.max(customHorAlt, 10);
                    if (i > 0 && above && !prevAbove && !crossHorizonTime) crossHorizonTime = dt;
                    prevAbove = above;
                    let status = 'gray';
                    if (above) {
                        visSamples++;
                        if (!firstVis) firstVis = dt;
                        lastVis = dt;
                        status = weather.cloud <= 40 ? 'green' : (weather.cloud <= 65 ? 'amber' : 'red');
                    }
                    if (hor.alt > maxAlt) { maxAlt = hor.alt; peakAz = hor.az; peakTime = dt; }
                    return { dt, az: hor.az, alt: hor.alt, horizonAlt: customHorAlt, cloud: weather.cloud, status };
                });

                if (visSamples >= 1) {
                    const traj = finalizeTrajectory(curvePoints, firstVis, lastVis, peakAz, lang);
                    evaluated.push({
                        id: `CONJ_MOON_${p.key}`,
                        name: `Conjunción Luna – ${p.es} (${sepMoon.toFixed(1)}°)`,
                        nameEn: `Moon – ${p.en} Conjunction (${sepMoon.toFixed(1)}°)`,
                        type: 'conjunction',
                        shape: 'conjunction',
                        mag: -2.0,
                        sizeW: Math.round(sepMoon * 60),
                        sizeH: 35,
                        exp: '1/30s',
                        frames: '30 - 50',
                        gain: 'Baja (20)',
                        noteEs: `¡Evento poco frecuente! Ambos entran juntos en un campo cercano a ${scope.fovW.toFixed(2)}°.`,
                        noteEn: `Rare close pairing! Great opportunity for your ${scope.name} (${scope.fovW.toFixed(2)}° FOV).`,
                        stellariumId: p.key,
                        wikiEs: p.es,
                        wikiEn: p.en,
                        astrobinQ: `Moon ${p.en} conjunction`,
                        ...traj,
                        isEvent: true,
                        isVisibleNow: false,
                        hasDarkNightBadge: false,
                        hasOptimalWindow: true,
                        hasAnyUsable: true,
                        windowStart: firstVis,
                        windowEnd: lastVis,
                        optimalStart: firstVis,
                        optimalEnd: lastVis,
                        usableMinutes: visSamples * 15,
                        optimalMinutes: visSamples * 15,
                        maxAlt: Math.round(maxAlt),
                        peakTime,
                        crossHorizonTime,
                        moonSep: Math.round(sepMoon),
                        curvePoints,
                        rawScore: 999,
                        score: 99
                    });
                }
            }
        });

        const sorted = evaluated.sort((a, b) => b.rawScore - a.rawScore);
        return {
            allTargets: sorted,
            top10: sorted.slice(0, 10),
            hasAnyLiveNow: sorted.some((t) => t.isVisibleNow)
        };
    };

    SSP.getRecommendedFilterKey = function (target, scope) {
        const isEmission = target && target.type === 'nebula' && target.shape !== 'nebula_dark';
        const brand = scope && scope.brand ? scope.brand : 'custom';
        if (brand === 'dwarf') {
            return (isEmission && scope.filter === 'duoband') ? 'filter_dwarf_duoband' : 'filter_dwarf_astro';
        }
        if (brand === 'seestar') {
            return isEmission ? 'filter_seestar_lp' : 'filter_seestar_ircut';
        }
        if (isEmission) {
            if (scope && scope.filter === 'duoband') return 'filter_custom_duoband';
            if (scope && scope.filter === 'lp') return 'filter_custom_lp';
        }
        return 'filter_custom_none';
    };

    /**
     * Computes a practical Dwarf/Seestar schedule inside the target's best clear block:
     * picks the peak-centered slice matching desiredHours, respects Alt-Az vs EQ exposure
     * rules, flags Mosaic when larger than native FOV, computes realistic frame count
     * (82% efficiency after dithering/calibration/rejects), and identifies the real stop reason.
     */
    SSP.computeSessionPlan = function (target, night, desiredHours, expSecOverride, scope, mountMode) {
        const pts = target.curvePoints || [];
        const mode = mountMode === 'eq' ? 'eq' : 'altaz';
        const altAzMaxExp = (scope && scope.altAzMaxExp) ? scope.altAzMaxExp : 15;
        const defaultExp = mode === 'eq'
            ? (target.exp && !target.exp.includes('/') ? (parseInt(target.exp, 10) || 30) : 30)
            : altAzMaxExp;
        const expSec = Number(expSecOverride) > 0 ? Number(expSecOverride) : defaultExp;
        const filterKey = SSP.getRecommendedFilterKey(target, scope);
        const needsEqWarning = mode === 'altaz' && target.type !== 'moon' && target.type !== 'planet' && expSec > altAzMaxExp;
        const needsMosaic = Boolean(
            scope &&
            target.type !== 'moon' &&
            target.type !== 'planet' &&
            target.type !== 'conjunction' &&
            target.type !== 'comet' &&
            (target.sizeW > scope.fovW * 60 * 1.05 || target.sizeH > scope.fovH * 60 * 1.05)
        );

        if (!pts.length) return null;

        // Collect contiguous blocks (prefer 'green'; fallback to 'green'/'amber'; then geometric window)
        function findBestBlock(matchFn) {
            let best = null;
            let cur = null;
            for (let i = 0; i < pts.length; i++) {
                if (matchFn(pts[i])) {
                    if (!cur) cur = { startIdx: i, endIdx: i, altSum: pts[i].alt };
                    else { cur.endIdx = i; cur.altSum += pts[i].alt; }
                } else if (cur) {
                    if (!best || (cur.endIdx - cur.startIdx) > (best.endIdx - best.startIdx)) best = cur;
                    cur = null;
                }
            }
            if (cur && (!best || (cur.endIdx - cur.startIdx) > (best.endIdx - best.startIdx))) best = cur;
            return best;
        }

        let block = findBestBlock((p) => p.status === 'green');
        let isOptimalBlock = Boolean(block);
        if (!block) block = findBestBlock((p) => p.status === 'green' || p.status === 'amber');
        if (!block) block = findBestBlock((p) => p.blockedBy !== 'horizon' && p.blockedBy !== 'ceiling');
        if (!block) return null;

        const blockLenSamples = block.endIdx - block.startIdx + 1;
        const desiredSamples = (desiredHours && desiredHours !== 'max')
            ? Math.max(2, Math.round((Number(desiredHours) * 60) / 15) + 1)
            : blockLenSamples;

        let sIdx = block.startIdx;
        let eIdx = block.endIdx;
        if (blockLenSamples > desiredSamples) {
            // Slide window inside best block to maximize average altitude (sharpest framing near peak!)
            let bestAvg = -Infinity;
            for (let i = block.startIdx; i <= block.endIdx - desiredSamples + 1; i++) {
                let sum = 0;
                for (let j = i; j < i + desiredSamples; j++) sum += pts[j].alt;
                const avg = sum / desiredSamples;
                if (avg > bestAvg) {
                    bestAvg = avg;
                    sIdx = i;
                    eIdx = i + desiredSamples - 1;
                }
            }
        }

        const start = pts[sIdx].dt;
        const end = pts[eIdx].dt;
        const fullBlockEnd = pts[block.endIdx].dt;
        const durationMin = Math.max(15, Math.round((end.getTime() - start.getTime()) / 60000));
        const estFrames = Math.max(1, Math.floor((durationMin * 60 * 0.82) / Math.max(1, expSec)));

        // Determine the real obstacle right after the full usable block ends
        let reasonType = 'dawn';
        let limitTime = night ? night.dawn : fullBlockEnd;
        const nextPt = pts[block.endIdx + 1];
        if (nextPt) {
            limitTime = nextPt.dt;
            if (nextPt.blockedBy === 'ceiling') reasonType = 'ceiling';
            else if (nextPt.blockedBy === 'horizon') reasonType = 'wall';
            else if (nextPt.blockedBy === 'clouds') reasonType = 'clouds';
        }

        const hitLimitEarly = eIdx >= block.endIdx;
        return {
            start,
            end,
            fullBlockEnd,
            durationMin,
            estFrames,
            expSec,
            altAzMaxExp,
            mountMode: mode,
            needsEqWarning,
            needsMosaic,
            filterKey,
            reasonType,
            limitTime,
            hitLimitEarly,
            isOptimalBlock
        };
    };

    SSP.buildChainedPlan = function (allTargets, night, dirFilter, desiredHours, scope) {
        const candidates = (allTargets || []).filter((t) => {
            if (!t.hasOptimalWindow || t.optimalMinutes < 60 || t.type === 'moon') return false;
            if (dirFilter && dirFilter !== 'ALL' && dirFilter !== 'NOW') {
                return t.sectors && t.sectors.includes(dirFilter);
            }
            return true;
        });

        const slots = [];
        const usedIds = new Set();
        const now = new Date();
        let cursor = night.dusk.getTime();
        if (now > night.dusk && now < night.dawn) {
            cursor = Math.max(cursor, now.getTime());
        }
        const nightEnd = night.dawn.getTime();
        const MIN_SLOT_MS = 60 * 60000;
        const capHours = (desiredHours && desiredHours !== 'max') ? Number(desiredHours) : 3.5;
        const IDEAL_MAX_MS = capHours * 60 * 60000;
        const SLEW_BUFFER_MS = 5 * 60000;

        for (let step = 0; step < 3 && cursor + MIN_SLOT_MS <= nightEnd; step++) {
            let bestChoice = null;
            let bestUtility = -Infinity;

            for (let i = 0; i < Math.min(candidates.length, 40); i++) {
                const t = candidates[i];
                if (usedIds.has(t.id)) continue;

                const greenPts = t.curvePoints.filter((p) => p.status === 'green' && p.dt.getTime() >= cursor);
                if (greenPts.length < 4) continue;

                let blockStart = greenPts[0].dt.getTime();
                let blockEnd = blockStart;
                for (let g = 1; g < greenPts.length; g++) {
                    const ms = greenPts[g].dt.getTime();
                    if (ms - blockEnd <= 20 * 60000) blockEnd = ms;
                    else break;
                }
                const availableMs = blockEnd - blockStart;
                if (availableMs < MIN_SLOT_MS) continue;

                const waitMin = Math.max(0, (blockStart - cursor) / 60000);
                const setsEarlierBonus = (nightEnd - (t.optimalEnd ? t.optimalEnd.getTime() : nightEnd)) / (3600000 * 0.45);
                const sameDirBonus = slots.length > 0 && slots[0].target.peakDir === t.peakDir ? 8 : 0;

                const utility = t.score + setsEarlierBonus + sameDirBonus - (waitMin * 0.35);
                if (utility > bestUtility) {
                    bestUtility = utility;
                    bestChoice = { t, blockStart, blockEnd };
                }
            }

            if (!bestChoice) break;
            const { t, blockStart, blockEnd } = bestChoice;
            const remainingNightMs = nightEnd - blockStart;
            const capMs = step < 2 && remainingNightMs > 240 * 60000 ? IDEAL_MAX_MS : remainingNightMs;
            const slotEnd = Math.min(blockEnd, blockStart + capMs);
            const durMin = Math.round((slotEnd - blockStart) / 60000);
            const expSec = (t.exp && !t.exp.includes('/')) ? (parseInt(t.exp, 10) || 20) : 20;
            const estFrames = Math.max(1, Math.floor((durMin * 60 * 0.82) / expSec));

            slots.push({
                target: t,
                start: new Date(blockStart),
                end: new Date(slotEnd),
                durationMin: durMin,
                expSec,
                estFrames,
                filterKey: SSP.getRecommendedFilterKey(t, scope),
                dirLabel: t.trajectoryLabel,
                peakAlt: t.maxAlt
            });
            usedIds.add(t.id);
            cursor = slotEnd + SLEW_BUFFER_MS;
        }

        const uniquePeakDirs = [...new Set(slots.map((s) => s.target.peakDir))];
        return {
            slots,
            sameDirection: slots.length >= 2 && uniquePeakDirs.length === 1,
            sharedDir: uniquePeakDirs[0] || ''
        };
    };

    /**
     * Lightweight J2000 2-body Keplerian comet solver (elliptic + near-parabolic).
     * Uses Astronomy.HelioVector('Earth', date) to transform to geocentric RA/Dec.
     */
    SSP.computeCometPosition = function (comet, date, observer) {
        try {
            if (typeof Astronomy === 'undefined' || typeof Astronomy.HelioVector !== 'function') return null;
            const K_GAUSS = 0.01720209895; // Gaussian gravitational constant (rad/day)
            const DEG2RAD = Math.PI / 180;
            const RAD2DEG = 180 / Math.PI;
            const EPS = 23.4392911 * DEG2RAD;

            const tpMs = Date.parse(comet.tpISO);
            if (isNaN(tpMs)) return null;
            const dtDays = (date.getTime() - tpMs) / 86400000;
            const q = comet.q;
            const e = comet.e;

            let nu = 0; // true anomaly
            let r = q;  // heliocentric distance (AU)

            if (e < 0.999) {
                // Elliptic orbit (Newton-Raphson on eccentric anomaly E)
                const a = q / (1 - e);
                const n = K_GAUSS / Math.pow(a, 1.5);
                let M = n * dtDays;
                M = ((M % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
                if (M > Math.PI) M -= 2 * Math.PI;
                let E = e < 0.8 ? M : Math.PI;
                for (let k = 0; k < 10; k++) {
                    const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
                    E -= dE;
                    if (Math.abs(dE) < 1e-8) break;
                }
                nu = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));
                r = a * (1 - e * Math.cos(E));
            } else {
                // Near-parabolic orbit (Barker's equation exact cubic solution)
                const W = (3 * K_GAUSS / (Math.SQRT2 * Math.pow(q, 1.5))) * dtDays;
                const s = Math.cbrt(W / 2 + Math.sqrt((W * W) / 4 + 1)) - Math.cbrt(-W / 2 + Math.sqrt((W * W) / 4 + 1));
                nu = 2 * Math.atan(s);
                r = q * (1 + s * s);
            }

            const wRad = comet.w * DEG2RAD;
            const omRad = comet.om * DEG2RAD;
            const iRad = comet.i * DEG2RAD;
            const u = wRad + nu;

            const cosOm = Math.cos(omRad), sinOm = Math.sin(omRad);
            const cosU = Math.cos(u), sinU = Math.sin(u);
            const cosI = Math.cos(iRad), sinI = Math.sin(iRad);

            // Heliocentric ecliptic J2000 coordinates
            const xe = r * (cosOm * cosU - sinOm * sinU * cosI);
            const ye = r * (sinOm * cosU + cosOm * sinU * cosI);
            const ze = r * (sinU * sinI);

            // Rotate ecliptic -> equatorial J2000
            const xEq = xe;
            const yEq = ye * Math.cos(EPS) - ze * Math.sin(EPS);
            const zEq = ye * Math.sin(EPS) + ze * Math.cos(EPS);

            const earth = Astronomy.HelioVector('Earth', date);
            const dx = xEq - earth.x;
            const dy = yEq - earth.y;
            const dz = zEq - earth.z;
            const delta = Math.sqrt(dx * dx + dy * dy + dz * dz);

            let ra = Math.atan2(dy, dx) * RAD2DEG / 15;
            if (ra < 0) ra += 24;
            const dec = Math.asin(Math.max(-1, Math.min(1, dz / delta))) * RAD2DEG;
            const mag = comet.H + 5 * Math.log10(Math.max(0.01, delta)) + 2.5 * comet.G * Math.log10(Math.max(0.01, r));

            const hor = Astronomy.Horizon(date, observer, ra, dec, 'normal');
            return { ra, dec, r, delta, mag, az: hor.azimuth, alt: hor.altitude };
        } catch (err) {
            return null;
        }
    };

    /**
     * Computes visible planets, planet-planet & Moon-planet conjunctions (with FOV fit),
     * 3+ planet alignments/parades, oppositions/elongations, major meteor showers, and bright comets.
     */
    SSP.computePlanetsAndEvents = function (nightInfo, state, isTonight) {
        const observer = SSP.getObserver(state.location);
        const scope = SSP.getActiveScope(state.scopeId, state.customScope);
        const lang = state.lang || 'es';
        const t = (key, vars) => SSP.t(key, lang, vars);
        const maxScopeFovDeg = Math.max(scope.fovW, scope.fovH);

        const { dusk, dawn, midNight, moonPct, date } = nightInfo;
        const ceilingAlt = (typeof state.ceilingAlt === 'number' && !isNaN(state.ceilingAlt))
            ? Math.max(30, Math.min(90, state.ceilingAlt))
            : 90;
        const stepMs = 15 * 60 * 1000;
        const timestamps = [];
        for (let ms = dusk.getTime(); ms <= dawn.getTime(); ms += stepMs) {
            timestamps.push(new Date(ms));
        }
        const now = new Date();
        const checkLiveNow = Boolean(isTonight && now >= dusk && now <= dawn);
        const nowWeather = checkLiveNow ? SSP.getWeatherAtTimestamp(now, state.hourlyWeather) : null;

        const planets = [];
        const rareEvents = [];
        const comets = [];

        // 1. Evaluate all 7 planets
        (SSP.PLANETS || []).forEach((p) => {
            let firstOptimal = null, lastOptimal = null;
            let firstUsable = null, lastUsable = null;
            let firstAbove = null, lastAbove = null;
            let optimalSamples = 0, usableSamples = 0, aboveSamples = 0;
            let maxAlt = -90, peakTime = midNight, peakAz = 0;
            let crossHorizonTime = null, prevAbove = false;

            const curvePoints = timestamps.map((dt, i) => {
                const hor = SSP.getBodyHorizontal(p.body, dt, observer);
                const customHorAlt = SSP.getHorizonAltAtAzimuth(hor.az, state.horizonPoints);
                const minReq = Math.max(customHorAlt, 10);
                const weather = SSP.getWeatherAtTimestamp(dt, state.hourlyWeather);
                const belowFloor = hor.alt < minReq;
                const aboveCeiling = hor.alt > ceilingAlt;
                const inWindow = !belowFloor && !aboveCeiling;
                if (i > 0 && inWindow && !prevAbove && !crossHorizonTime) crossHorizonTime = dt;
                prevAbove = inWindow;

                let status = 'gray';
                let blockedBy = 'none';
                if (belowFloor) {
                    blockedBy = 'horizon';
                } else if (aboveCeiling) {
                    blockedBy = 'ceiling';
                } else {
                    aboveSamples++;
                    if (!firstAbove) firstAbove = dt;
                    lastAbove = dt;
                    if (weather.cloud <= OPTIMAL_CLOUD_PCT) {
                        status = 'green';
                        optimalSamples++;
                        if (!firstOptimal) firstOptimal = dt;
                        lastOptimal = dt;
                        usableSamples++;
                        if (!firstUsable) firstUsable = dt;
                        lastUsable = dt;
                    } else if (weather.cloud <= PARTIAL_CLOUD_PCT) {
                        status = 'amber';
                        blockedBy = 'clouds';
                        usableSamples++;
                        if (!firstUsable) firstUsable = dt;
                        lastUsable = dt;
                    } else {
                        status = 'red';
                        blockedBy = 'clouds';
                    }
                }
                if (hor.alt > maxAlt) { maxAlt = hor.alt; peakAz = hor.az; peakTime = dt; }
                return { dt, az: hor.az, alt: hor.alt, horizonAlt: customHorAlt, cloud: weather.cloud, status, blockedBy };
            });

            if (aboveSamples < 2) return;

            let mag = 0.0;
            let elong = 90;
            try {
                const ill = Astronomy.Illumination(p.body, midNight);
                if (ill && typeof ill.mag === 'number') mag = Number(ill.mag.toFixed(1));
            } catch (e) {}
            try {
                if (typeof Astronomy.Elongation === 'function') {
                    const elObj = Astronomy.Elongation(p.body, midNight);
                    if (elObj && typeof elObj.elongation === 'number') elong = elObj.elongation;
                }
            } catch (e) {}

            const midEq = Astronomy.Equator(p.body, midNight, observer, true, true);
            const midMoonEq = Astronomy.Equator('Moon', midNight, observer, true, true);
            const moonSep = Math.round(SSP.angularSeparationDeg(midEq.ra, midEq.dec, midMoonEq.ra, midMoonEq.dec));

            const wStart = firstOptimal || firstUsable || firstAbove;
            const wEnd = lastOptimal || lastUsable || lastAbove;
            const traj = finalizeTrajectory(curvePoints, wStart, wEnd, peakAz, lang);

            let isVisibleNow = false;
            if (checkLiveNow) {
                const nh = SSP.getBodyHorizontal(p.body, now, observer);
                isVisibleNow = nh.alt >= Math.max(SSP.getHorizonAltAtAzimuth(nh.az, state.horizonPoints), 10) && nowWeather.cloud <= OPTIMAL_CLOUD_PCT;
            }

            const pObj = {
                ...p,
                type: 'planet',
                ceilingAlt,
                mag,
                elong: Math.round(elong),
                ra: midEq.ra,
                dec: midEq.dec,
                moonSep,
                ...traj,
                isEvent: false,
                isVisibleNow,
                hasDarkNightBadge: false,
                hasOptimalWindow: optimalSamples >= 1,
                hasAnyUsable: usableSamples >= 1,
                windowStart: wStart,
                windowEnd: wEnd,
                optimalStart: firstOptimal,
                optimalEnd: lastOptimal,
                usableMinutes: (optimalSamples > 0 ? optimalSamples : usableSamples) * 15,
                optimalMinutes: optimalSamples * 15,
                maxAlt: Math.round(maxAlt),
                peakTime,
                crossHorizonTime,
                curvePoints,
                stellariumId: p.body,
                astrobinQ: p.nameEn,
                rawScore: (p.bright ? 100 : 40) + (optimalSamples * 1.5) - (mag * 2)
            };
            planets.push(pObj);

            // Check oppositions (outer bright planets) & greatest elongations (Mercury/Venus)
            const pDisplayName = lang === 'es' ? p.name : p.nameEn;
            if (p.bright && p.isOuter && elong >= 165) {
                rareEvents.push({
                    kind: 'opposition',
                    priority: 3,
                    icon: '🪐',
                    title: t('events_opposition', { name: pDisplayName }),
                    detail: `${t('mag_label')} ${mag} · ${SSP.formatTimeHHMM(wStart)}–${SSP.formatTimeHHMM(wEnd)} · 🧭 ${traj.trajectoryLabel}`,
                    targetId: p.id,
                    fitsSameFov: false
                });
            } else if (!p.isOuter && p.maxElongTrigger && elong >= p.maxElongTrigger) {
                rareEvents.push({
                    kind: 'elongation',
                    priority: 3,
                    icon: '✨',
                    title: t('events_elongation', { name: pDisplayName, el: Math.round(elong) }),
                    detail: `${t('mag_label')} ${mag} · ${SSP.formatTimeHHMM(wStart)}–${SSP.formatTimeHHMM(wEnd)} · 🧭 ${traj.trajectoryLabel}`,
                    targetId: p.id,
                    fitsSameFov: false
                });
            }
        });

        // 2. Planet–Planet Conjunctions (< 5°)
        const brightVisible = planets.filter((p) => p.bright);
        for (let i = 0; i < brightVisible.length; i++) {
            for (let j = i + 1; j < brightVisible.length; j++) {
                const a = brightVisible[i];
                const b = brightVisible[j];
                const sep = SSP.angularSeparationDeg(a.ra, a.dec, b.ra, b.dec);
                if (sep <= 5.0) {
                    const fits = sep <= maxScopeFovDeg * 0.9;
                    rareEvents.push({
                        kind: 'conjunction',
                        priority: fits ? 1 : 2,
                        icon: '💫',
                        title: t('events_conjunction', {
                            a: lang === 'es' ? a.name : a.nameEn,
                            b: lang === 'es' ? b.name : b.nameEn,
                            sep: sep.toFixed(1)
                        }),
                        detail: `🧭 ${a.peakDir} · ${SSP.formatTimeHHMM(a.peakTime)}`,
                        targetId: a.id,
                        fitsSameFov: fits
                    });
                }
            }
        }

        // 3. Moon–Planet Conjunctions (< 5°)
        const midMoonEq = Astronomy.Equator('Moon', midNight, observer, true, true);
        brightVisible.forEach((p) => {
            const sep = SSP.angularSeparationDeg(p.ra, p.dec, midMoonEq.ra, midMoonEq.dec);
            if (sep <= 5.0) {
                const fits = sep <= maxScopeFovDeg * 0.9;
                rareEvents.push({
                    kind: 'conjunction',
                    priority: fits ? 1 : 2,
                    icon: '🌙',
                    title: t('events_conjunction', {
                        a: lang === 'es' ? 'Luna' : 'Moon',
                        b: lang === 'es' ? p.name : p.nameEn,
                        sep: sep.toFixed(1)
                    }),
                    detail: `🧭 ${p.peakDir} · ${SSP.formatTimeHHMM(p.peakTime)}`,
                    targetId: p.id,
                    fitsSameFov: fits
                });
            }
        });

        // 4. Planetary Alignment / Parade (>= 3 bright planets visible simultaneously)
        if (brightVisible.length >= 3) {
            let bestCount = 0;
            let bestStart = null, bestEnd = null;
            let bestPlanets = [];
            let curStart = null, curPlanets = [];

            timestamps.forEach((dt, idx) => {
                const upNow = brightVisible.filter((p) => p.curvePoints[idx].alt >= Math.max(p.curvePoints[idx].horizonAlt, 10));
                if (upNow.length >= 3) {
                    if (!curStart) { curStart = dt; curPlanets = upNow; }
                    if (upNow.length > bestCount) {
                        bestCount = upNow.length;
                        bestPlanets = upNow;
                    }
                    bestEnd = dt;
                    if (!bestStart) bestStart = curStart;
                } else {
                    curStart = null;
                }
            });
            if (bestCount >= 3 && bestStart && bestEnd && (bestEnd - bestStart) >= 30 * 60000) {
                const names = bestPlanets.map((p) => (lang === 'es' ? p.name : p.nameEn)).join(' · ');
                const dirs = [...new Set(bestPlanets.map((p) => p.peakDir))].join(' → ');
                rareEvents.push({
                    kind: 'alignment',
                    priority: 1,
                    icon: '🌌',
                    title: t('events_alignment', { n: bestCount }),
                    detail: `${names} · ${SSP.formatTimeHHMM(bestStart)}–${SSP.formatTimeHHMM(bestEnd)} · 🧭 ${dirs}`,
                    targetId: bestPlanets[0].id,
                    fitsSameFov: false
                });
            }
        }

        // 5. Major Annual Meteor Showers near peak (handles Dec/Jan year wrap!)
        const nightDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        (SSP.METEOR_SHOWERS || []).forEach((s) => {
            const candidates = [
                new Date(nightDate.getFullYear() - 1, s.month - 1, s.peakDay),
                new Date(nightDate.getFullYear(), s.month - 1, s.peakDay),
                new Date(nightDate.getFullYear() + 1, s.month - 1, s.peakDay)
            ];
            let minDays = Infinity;
            candidates.forEach((pd) => {
                const diff = Math.abs((nightDate - pd) / 86400000);
                if (diff < minDays) minDays = diff;
            });
            if (minDays <= s.windowDays) {
                const moonHint = moonPct <= 35
                    ? t('events_meteor_good_moon', { pct: moonPct })
                    : t('events_meteor_bright_moon', { pct: moonPct });
                rareEvents.push({
                    kind: 'meteor',
                    priority: 2,
                    icon: '☄️',
                    title: t('events_meteor', { name: lang === 'es' ? s.name : s.nameEn, zhr: s.zhr }),
                    detail: moonHint,
                    targetId: null,
                    fitsSameFov: false
                });
            }
        });

        // 6. Active Bright Comets (Keplerian solver, auto-shown when mag <= 11.5)
        (SSP.COMETS || []).forEach((c) => {
            const midPos = SSP.computeCometPosition(c, midNight, observer);
            if (!midPos || midPos.mag > 11.5) return;

            let firstOptimal = null, lastOptimal = null, firstUsable = null, lastUsable = null;
            let firstAbove = null, lastAbove = null;
            let optimalSamples = 0, usableSamples = 0, aboveSamples = 0;
            let maxAlt = -90, peakAz = 0, peakTime = midNight, crossHorizonTime = null, prevAbove = false;

            const curvePoints = timestamps.map((dt, i) => {
                const pos = SSP.computeCometPosition(c, dt, observer) || { az: 0, alt: -90 };
                const customHorAlt = SSP.getHorizonAltAtAzimuth(pos.az, state.horizonPoints);
                const weather = SSP.getWeatherAtTimestamp(dt, state.hourlyWeather);
                const above = pos.alt >= Math.max(customHorAlt, 12);
                if (i > 0 && above && !prevAbove && !crossHorizonTime) crossHorizonTime = dt;
                prevAbove = above;

                let status = 'gray';
                if (above) {
                    aboveSamples++;
                    if (!firstAbove) firstAbove = dt;
                    lastAbove = dt;
                    if (weather.cloud <= OPTIMAL_CLOUD_PCT) {
                        status = 'green'; optimalSamples++; usableSamples++;
                        if (!firstOptimal) firstOptimal = dt; lastOptimal = dt;
                        if (!firstUsable) firstUsable = dt; lastUsable = dt;
                    } else if (weather.cloud <= PARTIAL_CLOUD_PCT) {
                        status = 'amber'; usableSamples++;
                        if (!firstUsable) firstUsable = dt; lastUsable = dt;
                    } else {
                        status = 'red';
                    }
                }
                if (pos.alt > maxAlt) { maxAlt = pos.alt; peakAz = pos.az; peakTime = dt; }
                return { dt, az: pos.az, alt: pos.alt, horizonAlt: customHorAlt, cloud: weather.cloud, status };
            });

            if (aboveSamples < 2) return;
            const wStart = firstOptimal || firstUsable || firstAbove;
            const wEnd = lastOptimal || lastUsable || lastAbove;
            const traj = finalizeTrajectory(curvePoints, wStart, wEnd, peakAz, lang);
            const magRounded = Number(midPos.mag.toFixed(1));
            const moonSep = Math.round(SSP.angularSeparationDeg(midPos.ra, midPos.dec, midMoonEq.ra, midMoonEq.dec));

            const cObj = {
                id: c.id,
                name: c.name,
                nameEn: c.nameEn,
                type: 'comet',
                shape: 'comet',
                mag: magRounded,
                sizeW: 25,
                sizeH: 8,
                exp: '20s',
                frames: '60 - 120',
                gain: 'Media-Alta (90)',
                noteEs: c.noteEs,
                noteEn: c.noteEn,
                stellariumId: c.nameEn,
                wikiEs: c.name,
                wikiEn: c.nameEn,
                astrobinQ: c.nameEn,
                moonSep,
                ...traj,
                isEvent: true,
                isVisibleNow: false,
                hasDarkNightBadge: false,
                hasOptimalWindow: optimalSamples >= 1,
                hasAnyUsable: usableSamples >= 1,
                windowStart: wStart,
                windowEnd: wEnd,
                optimalStart: firstOptimal,
                optimalEnd: lastOptimal,
                usableMinutes: (optimalSamples > 0 ? optimalSamples : usableSamples) * 15,
                optimalMinutes: optimalSamples * 15,
                maxAlt: Math.round(maxAlt),
                peakTime,
                crossHorizonTime,
                curvePoints,
                rawScore: 130 - magRounded * 4
            };
            comets.push(cObj);
            rareEvents.push({
                kind: 'comet',
                priority: 1,
                icon: '☄️',
                title: t('events_comet', { name: lang === 'es' ? c.name : c.nameEn, mag: magRounded }),
                detail: `${SSP.formatTimeHHMM(wStart)}–${SSP.formatTimeHHMM(wEnd)} · 🧭 ${traj.trajectoryLabel} · ${t('moon_sep')}: ${moonSep}°`,
                targetId: c.id,
                fitsSameFov: false
            });
        });

        planets.sort((a, b) => b.rawScore - a.rawScore);
        rareEvents.sort((a, b) => a.priority - b.priority);
        return { planets, rareEvents, comets };
    };
})(window);
