/* Simple Sky Planner — Main Controller (3-State Theme, Multi-Profile Horizons, Chaining, Balcony Filters) */
(function (global) {
    'use strict';

    const SSP = global.SSP;

    const DEFAULT_CARDINAL8 = [12, 15, 10, 15, 18, 15, 10, 12];
    const DEFAULT_HORIZON = [0, 45, 90, 135, 180, 225, 270, 315].map((az, i) => ({
        az,
        alt: DEFAULT_CARDINAL8[i]
    }));

    function safeJSON(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (e) {
            return fallback;
        }
    }

    function migrateHorizonProfiles(lang) {
        let profiles = safeJSON('dp_horizon_profiles', null);
        if (!Array.isArray(profiles) || !profiles.length) {
            const existingPts = safeJSON('dp_horizon', DEFAULT_HORIZON);
            const existingC8 = safeJSON('dp_cardinal8', DEFAULT_CARDINAL8);
            profiles = [{
                id: 'default',
                name: SSP.t('hor_profile_default', lang),
                points: Array.isArray(existingPts) && existingPts.length >= 2 ? existingPts : DEFAULT_HORIZON,
                cardinal8: Array.isArray(existingC8) && existingC8.length === 8 ? existingC8 : [...DEFAULT_CARDINAL8]
            }];
            try { localStorage.setItem('dp_horizon_profiles', JSON.stringify(profiles)); } catch (e) {}
        }
        return profiles;
    }

    function detectInitialThemeMode() {
        const savedMode = localStorage.getItem('dp_theme_mode');
        if (savedMode === 'light' || savedMode === 'dark' || savedMode === 'red') return savedMode;
        const legacyRed = localStorage.getItem('dp_red_night') === 'true';
        if (legacyRed) return 'red';
        const legacyManual = localStorage.getItem('dp_theme_manual') === 'true';
        const legacyTheme = localStorage.getItem('dp_theme');
        if (legacyManual && (legacyTheme === 'light' || legacyTheme === 'dark')) return legacyTheme;
        return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
    }

    const initialLang = localStorage.getItem('dp_lang') || SSP.detectBrowserLang();
    const initialProfiles = migrateHorizonProfiles(initialLang);
    const savedActiveId = localStorage.getItem('dp_active_horizon_id');
    const activeProfileInit = initialProfiles.find((p) => p.id === savedActiveId) || initialProfiles[0];

    const state = {
        lang: initialLang,
        themeMode: detectInitialThemeMode(), // 'light' | 'dark' | 'red'
        mountMode: localStorage.getItem('dp_mount_mode') === 'eq' ? 'eq' : 'altaz',
        scopeId: localStorage.getItem('dp_scope') || 'dwarf_mini',
        customScope: safeJSON('dp_custom_scope', { name: 'My Rig', fovW: 2.0, fovH: 1.2, filter: 'none' }),
        location: safeJSON('dp_location', { name: 'Friedrichshafen', country: 'DE', lat: 47.6542, lon: 9.4793 }),
        horizonProfiles: initialProfiles,
        activeHorizonId: activeProfileInit.id,
        horizonPoints: activeProfileInit.points,
        cardinal8: activeProfileInit.cardinal8 || [...DEFAULT_CARDINAL8],
        ceilingAlt: (typeof activeProfileInit.ceilingAlt === 'number' && !isNaN(activeProfileInit.ceilingAlt)) ? activeProfileInit.ceilingAlt : 90,
        sessionHours: localStorage.getItem('dp_session_hours') || '3',
        sessionOpenByTarget: {},
        expOverrideByTarget: {},
        fovRotated: false,
        fovEnlarged: false,
        hasSetLocation: localStorage.getItem('dp_onboard_loc') === 'true' || Boolean(localStorage.getItem('dp_location')),
        hasSetHorizon: localStorage.getItem('dp_onboard_hor') === 'true' || Boolean(localStorage.getItem('dp_horizon_from_mapper')),
        onboardDismissed: localStorage.getItem('dp_onboard_dismissed') === 'true',
        hourlyWeather: null,
        weatherStatusKey: 'weather_loading',
        nights: [],
        selectedDayIndex: 0,
        dirFilter: 'ALL', // 'ALL' | 'NOW' | 'N' | 'E' | 'S' | 'W' | 'PLANETS'
        eventsExpanded: false,
        chainExpanded: false,
        expandedTargetId: null,
        autoExpandedOnce: false,
        allEvaluatedTargets: [],
        planetsList: [],
        cometsList: [],
        rareEvents: [],
        lastDisplayedTargets: [],
        lastChainedPlan: { slots: [], sameDirection: false, sharedDir: '' },
        hasAnyLiveNow: false,
        countdownTimer: null
    };

    const t = (key, vars) => SSP.t(key, state.lang, vars);
    const getScope = () => SSP.getActiveScope(state.scopeId, state.customScope);
    const getActiveProfile = () => state.horizonProfiles.find((p) => p.id === state.activeHorizonId) || state.horizonProfiles[0];

    function syncActiveProfileToStorage() {
        const prof = getActiveProfile();
        if (!prof) return;
        prof.points = state.horizonPoints;
        prof.cardinal8 = state.cardinal8;
        prof.ceilingAlt = state.ceilingAlt;
        localStorage.setItem('dp_horizon_profiles', JSON.stringify(state.horizonProfiles));
        localStorage.setItem('dp_active_horizon_id', prof.id);
        localStorage.setItem('dp_active_horizon_name', prof.name);
        localStorage.setItem('dp_active_ceiling_alt', String(state.ceilingAlt));
        localStorage.setItem('dp_horizon', JSON.stringify(state.horizonPoints));
        localStorage.setItem('dp_cardinal8', JSON.stringify(state.cardinal8));
    }

    function applyThemeMode(mode) {
        const valid = (mode === 'light' || mode === 'dark' || mode === 'red') ? mode : 'dark';
        state.themeMode = valid;
        const isDark = valid === 'dark' || valid === 'red';
        const isRed = valid === 'red';
        document.documentElement.classList.toggle('dark', isDark);
        document.documentElement.classList.toggle('red-night', isRed);

        // Update theme-color meta for Android status bar
        const metaTheme = document.querySelector('meta[name="theme-color"]');
        if (metaTheme) metaTheme.setAttribute('content', isDark ? '#050811' : '#f1f5f9');

        // Highlight active button inside 3-state segmented toggle
        document.querySelectorAll('[data-set-theme]').forEach((btn) => {
            const active = btn.getAttribute('data-set-theme') === valid;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });

        if (SSP.starfield && SSP.starfield.sync) SSP.starfield.sync();
    }

    function showToast(msg) {
        const toast = document.getElementById('toast');
        document.getElementById('toast-msg').textContent = msg;
        toast.classList.remove('opacity-0');
        clearTimeout(showToast._timer);
        showToast._timer = setTimeout(() => toast.classList.add('opacity-0'), 2200);
    }

    function pushNavState() {
        try { history.pushState({ ssp: true }, ''); } catch (e) {}
    }

    function closeAllModals() {
        ['modal-location', 'modal-horizon', 'modal-custom-scope', 'modal-help'].forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.classList.add('hidden');
        });
    }

    function renderOnboardingBanner() {
        const banner = document.getElementById('onboarding-banner');
        if (!banner) return;
        const done = state.hasSetLocation && state.hasSetHorizon;
        const show = !done && !state.onboardDismissed;
        banner.classList.toggle('hidden', !show);
        if (!show) return;

        const locCheck = document.getElementById('onboard-loc-check');
        const horCheck = document.getElementById('onboard-hor-check');
        const locBtn = document.getElementById('onboard-btn-loc');
        const horBtn = document.getElementById('onboard-btn-hor');

        if (locCheck) locCheck.textContent = state.hasSetLocation ? '✓' : '1';
        if (horCheck) horCheck.textContent = state.hasSetHorizon ? '✓' : '2';
        if (locBtn) locBtn.classList.toggle('border-emerald-500/50', state.hasSetLocation);
        if (horBtn) horBtn.classList.toggle('border-emerald-500/50', state.hasSetHorizon);
    }

    function populateScopeSelect() {
        const sel = document.getElementById('scope-select');
        if (!sel) return;
        sel.innerHTML = '';
        SSP.TELESCOPES.forEach((sc) => {
            const opt = document.createElement('option');
            opt.value = sc.id;
            opt.textContent = `${sc.name} · ${sc.fovW.toFixed(2)}°×${sc.fovH.toFixed(2)}°`;
            if (sc.id === state.scopeId) opt.selected = true;
            sel.appendChild(opt);
        });
        const cs = state.customScope || { name: 'Custom', fovW: 2, fovH: 1.2 };
        const customOpt = document.createElement('option');
        customOpt.value = 'custom';
        customOpt.textContent = state.scopeId === 'custom'
            ? `${cs.name} · ${Number(cs.fovW).toFixed(2)}°×${Number(cs.fovH).toFixed(2)}°`
            : t('scope_custom_option');
        if (state.scopeId === 'custom') customOpt.selected = true;
        sel.appendChild(customOpt);

        const editBtn = document.getElementById('btn-edit-custom-scope');
        if (editBtn) editBtn.classList.toggle('hidden', state.scopeId !== 'custom');
    }

    function applyStaticTranslations() {
        document.documentElement.lang = state.lang;
        document.querySelectorAll('[data-i18n]').forEach((el) => {
            el.textContent = t(el.getAttribute('data-i18n'));
        });
        document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
            el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
        });
        document.querySelectorAll('[data-i18n-title]').forEach((el) => {
            el.setAttribute('title', t(el.getAttribute('data-i18n-title')));
        });

        const langSel = document.getElementById('lang-select');
        if (langSel) langSel.value = state.lang;
        applyThemeMode(state.themeMode);

        // Subtitle shows only coordinates (never duplicates telescope name)
        const latHem = state.location.lat >= 0 ? 'N' : 'S';
        const lonHem = state.location.lon >= 0 ? 'E' : (state.lang === 'es' || state.lang === 'fr' ? 'O' : 'W');
        document.getElementById('header-coords-sub').textContent =
            `${Math.abs(state.location.lat).toFixed(2)}°${latHem}, ${Math.abs(state.location.lon).toFixed(2)}°${lonHem}`;

        // Explicit buttons
        document.getElementById('header-city-name').textContent = state.location.name;
        document.getElementById('current-coords-label').textContent =
            `${state.location.name}${state.location.country ? ', ' + state.location.country : ''}`;
        document.getElementById('current-coords-val').textContent =
            `${state.location.lat.toFixed(2)}°, ${state.location.lon.toFixed(2)}°`;

        const prof = getActiveProfile();
        const avgHor = state.horizonPoints.length
            ? Math.round(state.horizonPoints.reduce((a, b) => a + b.alt, 0) / state.horizonPoints.length)
            : 0;
        const profShort = prof ? prof.name : t('btn_horizon');
        const ceilSuffix = state.ceilingAlt < 89 ? `–${Math.round(state.ceilingAlt)}°` : '';
        document.getElementById('header-horizon-label').textContent = `${profShort} (${avgHor}°${ceilSuffix})`;

        const weatherBadge = document.getElementById('weather-source-badge');
        if (weatherBadge) weatherBadge.textContent = t(state.weatherStatusKey);

        const catalogBadge = document.getElementById('catalog-count-badge');
        if (catalogBadge) catalogBadge.textContent = t('catalog_badge', { n: SSP.TARGET_CATALOG.length });

        populateScopeSelect();
        renderOnboardingBanner();
    }

    function updateNightStatusBadge(night) {
        const badge = document.getElementById('night-status-chip');
        if (!badge || !night) return;
        const now = new Date();
        if (state.selectedDayIndex === 0) {
            if (now < night.dusk) {
                const diff = night.dusk.getTime() - now.getTime();
                badge.textContent = t('starts_in', { t: SSP.formatDuration(diff) });
                badge.className = 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30 shrink-0';
                badge.classList.remove('hidden');
                return;
            }
            if (now >= night.dusk && now <= night.dawn) {
                badge.textContent = `● ${t('dark_active_now')}`;
                badge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/35 shrink-0';
                badge.classList.remove('hidden');
                return;
            }
        }
        badge.classList.add('hidden');
    }

    function formatTargetMetric(target) {
        const usableH = Math.floor((target.usableMinutes || 0) / 60);
        const usableM = (target.usableMinutes || 0) % 60;
        const durShort = usableH > 0 ? (usableM > 0 ? `${usableH}h${usableM}m` : `${usableH}h`) : `${usableM}m`;
        if (target.hasOptimalWindow) {
            return {
                text: `${durShort} · ${target.maxAlt}°`,
                pillText: `⏱ ${durShort} · ↑ ${target.maxAlt}°`,
                textCls: 'text-emerald-600 dark:text-emerald-400',
                badgeCls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35'
            };
        }
        if (target.hasAnyUsable) {
            return {
                text: `${durShort} · ${target.maxAlt}°`,
                pillText: `⏱ ${durShort} · ↑ ${target.maxAlt}°`,
                textCls: 'text-amber-600 dark:text-amber-400',
                badgeCls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35'
            };
        }
        return {
            text: `${target.maxAlt}°`,
            pillText: `↑ ${target.maxAlt}°`,
            textCls: 'text-rose-500 dark:text-rose-400',
            badgeCls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35'
        };
    }

    function render5DaysStrip() {
        const strip = document.getElementById('days-strip');
        strip.innerHTML = '';
        const locale = SSP.LOCALE_MAP[state.lang] || 'en-US';

        state.nights.forEach((night, idx) => {
            const isSelected = idx === state.selectedDayIndex;
            const weekday = night.date.toLocaleDateString(locale, { weekday: 'short' }).replace('.', '');
            const dayNum = night.date.getDate();

            const isGood = night.clearPct >= 70;
            const isPoor = night.clearPct < 40;
            const skyIcon = isGood ? '✨' : (isPoor ? '☁️' : '⛅');
            const pctColor = isGood
                ? 'text-emerald-600 dark:text-emerald-400'
                : isPoor
                    ? 'text-rose-500 dark:text-rose-400'
                    : 'text-amber-600 dark:text-amber-400';

            const stateCls = isGood ? 'ssp-day-good' : (isPoor ? 'ssp-day-poor' : 'ssp-subcard');
            const btn = document.createElement('button');
            btn.className = `py-2 px-1 rounded-xl border text-center transition flex flex-col items-center justify-between active:scale-95 ${stateCls} ${
                isSelected ? 'ssp-day-active' : 'hover:border-slate-400/60 dark:hover:border-slate-500/80'
            }`;

            btn.innerHTML = `
                <span class="text-[10px] font-bold uppercase ${isSelected ? 'text-sky-600 dark:text-sky-300' : 'text-slate-500 dark:text-slate-400'}">${weekday} ${dayNum}</span>
                <span class="text-lg leading-none my-1" aria-hidden="true">${skyIcon}</span>
                <span class="text-[11px] font-mono font-bold leading-none ${pctColor}">${night.clearPct}%</span>
                <div class="text-[11px] font-mono text-slate-600 dark:text-slate-300 flex items-center gap-0.5 mt-1 leading-none">
                    <span class="text-sm leading-none">${night.moonEmoji}</span>
                    <span>${night.moonPct}%</span>
                </div>
            `;

            btn.addEventListener('click', () => {
                state.selectedDayIndex = idx;
                if (idx !== 0 && state.dirFilter === 'NOW') state.dirFilter = 'ALL';
                state.autoExpandedOnce = false;
                state.expandedTargetId = null;
                pushNavState();
                render5DaysStrip();
                renderSelectedNight();
            });
            strip.appendChild(btn);
        });
    }

    function renderDirFilterBar() {
        const bar = document.getElementById('dir-filter-bar');
        if (!bar) return;
        bar.innerHTML = '';

        const items = [
            { id: 'ALL', label: t('dir_all') },
            { id: 'N', label: t('dir_N') },
            { id: 'E', label: t('dir_E') },
            { id: 'S', label: t('dir_S') },
            { id: 'W', label: t('dir_W') }
        ];
        if (state.planetsList.length > 0 || state.cometsList.length > 0) {
            items.push({ id: 'PLANETS', label: `🪐 ${t('filter_planets')}` });
        }
        if (state.selectedDayIndex === 0 && state.hasAnyLiveNow) {
            items.push({ id: 'NOW', label: `● ${t('filter_now')}`, isLive: true });
        }

        items.forEach((item) => {
            const active = state.dirFilter === item.id;
            const btn = document.createElement('button');
            btn.className = `px-2.5 py-1 rounded-full text-[11px] font-bold border transition active:scale-95 ${
                active
                    ? (item.isLive
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'ssp-dir-active')
                    : (item.isLive
                        ? 'ssp-subcard text-emerald-600 dark:text-emerald-400 border-emerald-500/40'
                        : 'ssp-subcard text-slate-600 dark:text-slate-300 hover:border-slate-400/60')
            }`;
            btn.textContent = item.label;
            btn.addEventListener('click', () => {
                state.dirFilter = item.id;
                state.expandedTargetId = null;
                renderDirFilterBar();
                renderChainedPlanCard();
                renderFilteredTargets();
            });
            bar.appendChild(btn);
        });
    }

    function renderEventsCard() {
        const card = document.getElementById('events-card');
        if (!card) return;
        // Show ONLY rare special events; individual planets stay exclusively in Top 10 "Planets" filter
        if (!state.rareEvents.length) {
            card.classList.add('hidden');
            return;
        }
        card.classList.remove('hidden');

        // Compact 1-line summary when collapsed
        const summaryChip = document.getElementById('events-summary-chip');
        if (summaryChip) {
            const extra = state.rareEvents.length > 1 ? ` (+${state.rareEvents.length - 1})` : '';
            summaryChip.textContent = `${state.rareEvents[0].icon} ${state.rareEvents[0].title}${extra}`;
            summaryChip.className = 'text-[11px] font-semibold text-amber-600 dark:text-amber-300 truncate';
        }

        const body = document.getElementById('events-body');
        const chevron = document.getElementById('events-chevron');
        body.classList.toggle('hidden', !state.eventsExpanded);
        chevron.classList.toggle('rotate-180', state.eventsExpanded);

        const rareEl = document.getElementById('rare-events-list');
        rareEl.innerHTML = '';
        state.rareEvents.forEach((ev) => {
            const row = document.createElement(ev.targetId ? 'button' : 'div');
            row.className = 'w-full rounded-xl p-2.5 bg-amber-500/10 border border-amber-500/35 text-left flex items-start gap-2.5' +
                (ev.targetId ? ' hover:border-amber-400/70 transition active:scale-[0.99]' : '');
            row.innerHTML = `
                <span class="text-base leading-none shrink-0 mt-0.5">${ev.icon}</span>
                <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <span class="text-xs font-bold text-slate-900 dark:text-white">${ev.title}</span>
                        ${ev.fitsSameFov ? `<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40">${t('events_fits_fov')}</span>` : ''}
                    </div>
                    <p class="text-[10.5px] font-mono text-slate-600 dark:text-slate-300 mt-0.5">${ev.detail}</p>
                </div>
            `;
            if (ev.targetId) {
                row.addEventListener('click', () => {
                    state.dirFilter = 'PLANETS';
                    state.expandedTargetId = ev.targetId;
                    renderDirFilterBar();
                    renderFilteredTargets();
                    const el = document.querySelector(`[data-target-card="${ev.targetId}"]`);
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                });
            }
            rareEl.appendChild(row);
        });
    }

    function renderChainedPlanCard() {
        const card = document.getElementById('chain-plan-card');
        if (!card) return;
        const night = state.nights[state.selectedDayIndex];
        if (!night) { card.classList.add('hidden'); return; }

        const chainFilter = state.dirFilter === 'PLANETS' ? 'ALL' : state.dirFilter;
        const chain = SSP.buildChainedPlan(state.allEvaluatedTargets, night, chainFilter, state.sessionHours, getScope());
        state.lastChainedPlan = chain;

        if (!chain.slots || chain.slots.length < 2) {
            card.classList.add('hidden');
            return;
        }
        card.classList.remove('hidden');

        // Compact 1-line summary when collapsed
        const summaryChip = document.getElementById('chain-summary-chip');
        if (summaryChip) {
            const firstStart = SSP.formatTimeHHMM(chain.slots[0].start);
            const lastEnd = SSP.formatTimeHHMM(chain.slots[chain.slots.length - 1].end);
            const ids = chain.slots.map((s) => s.target.id.replace('_', '+')).join(' → ');
            summaryChip.textContent = `${t('chain_summary', { n: chain.slots.length, start: firstStart, end: lastEnd })} · ${ids}`;
        }

        const body = document.getElementById('chain-body');
        const chevron = document.getElementById('chain-chevron');
        body.classList.toggle('hidden', !state.chainExpanded);
        chevron.classList.toggle('rotate-180', state.chainExpanded);

        const badge = document.getElementById('chain-dir-badge');
        if (badge) {
            badge.textContent = chain.sameDirection
                ? t('chain_same_dir', { dir: chain.sharedDir })
                : t('chain_multi_dir');
        }

        const list = document.getElementById('chain-slots-list');
        list.innerHTML = '';
        chain.slots.forEach((slot, idx) => {
            const name = state.lang === 'es' ? slot.target.name : slot.target.nameEn;
            const durText = SSP.formatDuration(slot.durationMin * 60000);
            const btn = document.createElement('button');
            btn.className = 'w-full ssp-subcard rounded-xl px-2.5 py-2 flex items-center justify-between gap-2 text-left hover:border-sky-400/60 transition active:scale-[0.99]';
            btn.innerHTML = `
                <div class="flex items-center gap-2 min-w-0">
                    <span class="w-5 h-5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/40 text-[10px] font-mono font-bold flex items-center justify-center shrink-0">${idx + 1}</span>
                    <div class="min-w-0">
                        <div class="text-xs font-bold truncate text-slate-900 dark:text-white">${name}</div>
                        <div class="text-[10.5px] font-mono text-slate-500 dark:text-slate-400">
                            ${SSP.formatTimeHHMM(slot.start)}–${SSP.formatTimeHHMM(slot.end)} · 🧭 ${slot.dirLabel}
                        </div>
                    </div>
                </div>
                <span class="text-[10.5px] font-mono font-bold text-emerald-600 dark:text-emerald-400 shrink-0">${durText} · ${slot.peakAlt}°</span>
            `;
            btn.addEventListener('click', () => {
                if (!state.lastDisplayedTargets.some((x) => x.id === slot.target.id)) {
                    state.dirFilter = 'ALL';
                    renderDirFilterBar();
                }
                state.expandedTargetId = slot.target.id;
                renderFilteredTargets();
                const el = document.querySelector(`[data-target-card="${slot.target.id}"]`);
                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            });
            list.appendChild(btn);
        });
    }

    function renderSelectedNight() {
        const night = state.nights[state.selectedDayIndex];
        if (!night) return;

        const locale = SSP.LOCALE_MAP[state.lang] || 'en-US';
        let titleStr = night.date.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'short' });
        if (state.selectedDayIndex === 0) titleStr = `${t('tonight')} · ${titleStr}`;
        else if (state.selectedDayIndex === 1) titleStr = `${t('tomorrow_night')} · ${titleStr}`;
        document.getElementById('summary-night-title').textContent = titleStr.charAt(0).toUpperCase() + titleStr.slice(1);

        const pill = document.getElementById('summary-weather-pill');
        if (night.clearPct >= 70) {
            pill.textContent = `${t('clear')} (${night.clearPct}%)`;
            pill.className = 'text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35';
        } else if (night.clearPct >= 40) {
            pill.textContent = `${t('partly_cloudy')} (${night.clearPct}%)`;
            pill.className = 'text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35';
        } else {
            pill.textContent = `${t('cloudy')} (${night.clearPct}%)`;
            pill.className = 'text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/35';
        }

        document.getElementById('summary-astro-window').textContent = t('astro_night_range', {
            dusk: SSP.formatTimeHHMM(night.dusk),
            dawn: SSP.formatTimeHHMM(night.dawn),
            dur: night.nightDurationText
        });
        updateNightStatusBadge(night);

        document.getElementById('summary-moon-icon').textContent = night.moonEmoji;
        document.getElementById('summary-moon-pct').textContent = `${night.moonPct}%`;
        document.getElementById('summary-moon-rise').textContent = `↑ ${SSP.formatTimeHHMM(night.moonRise)}`;
        document.getElementById('summary-moon-set').textContent = `↓ ${SSP.formatTimeHHMM(night.moonSet)}`;

        document.getElementById('night-panorama-container').innerHTML = SSP.buildNightPanoramaSVG(night, state.lang);
        document.getElementById('night-stat-clear').textContent = `${night.clearHours}h`;
        document.getElementById('night-stat-temphum').textContent = `${night.minTemp}°C · ${night.avgHumidity}%`;
        document.getElementById('night-stat-wind').textContent = `${night.maxGusts} km/h`;

        const computed = SSP.computeTargetsForNight(night, state, state.selectedDayIndex === 0);
        const evData = SSP.computePlanetsAndEvents(night, state, state.selectedDayIndex === 0);
        state.allEvaluatedTargets = computed.allTargets;
        state.planetsList = evData.planets;
        state.cometsList = evData.comets;
        state.rareEvents = evData.rareEvents;
        state.hasAnyLiveNow = computed.hasAnyLiveNow || evData.planets.some((p) => p.isVisibleNow);

        renderEventsCard();
        renderDirFilterBar();
        renderChainedPlanCard();
        renderFilteredTargets();
    }

    function renderFilteredTargets() {
        const night = state.nights[state.selectedDayIndex];
        if (!night) return;

        let filtered = state.allEvaluatedTargets;
        if (state.dirFilter === 'PLANETS') {
            const moonItem = state.allEvaluatedTargets.find((x) => x.type === 'moon');
            filtered = [...state.cometsList, ...state.planetsList];
            if (moonItem) filtered.push(moonItem);
        } else if (state.dirFilter === 'NOW') {
            filtered = [...filtered, ...state.cometsList, ...state.planetsList].filter((x) => x.isVisibleNow);
        } else if (state.dirFilter !== 'ALL') {
            filtered = filtered.filter((x) => x.sectors && x.sectors.includes(state.dirFilter));
        }
        const topList = filtered.slice(0, 10);
        state.lastDisplayedTargets = topList;

        if (!state.autoExpandedOnce && topList.length > 0) {
            state.expandedTargetId = topList[0].id;
            state.autoExpandedOnce = true;
        }
        renderTargetsList(topList, night);
    }

    function renderTargetsList(targets, night) {
        const listEl = document.getElementById('targets-list');
        listEl.innerHTML = '';
        const scope = getScope();
        const filterLabelKey = scope.filter === 'duoband' ? 'filter_duoband' : scope.filter === 'lp' ? 'filter_lp' : 'filter_none';

        if (!targets.length) {
            listEl.innerHTML = `<div class="p-6 text-center rounded-xl ssp-subcard text-xs text-slate-500 dark:text-slate-400">${t('no_targets')}</div>`;
            return;
        }

        targets.forEach((target, idx) => {
            const isExpanded = state.expandedTargetId === target.id;
            const displayName = state.lang === 'es' ? target.name : target.nameEn;
            const typeLabel = t(`type_${target.type}`);
            const windowText = target.hasAnyUsable || target.hasOptimalWindow
                ? `${SSP.formatTimeHHMM(target.windowStart)} – ${SSP.formatTimeHHMM(target.windowEnd)}`
                : '—';

            const metric = formatTargetMetric(target);

            const statusBadgeText = target.isEvent
                ? (target.type === 'comet' ? t('type_comet').toUpperCase() : t('conjunction_badge'))
                : target.hasOptimalWindow
                    ? (night.clearPct < 20 ? t('clear_patch') : t('visible_window'))
                    : t('cloudy_window');
            const statusBadgeCls = target.isEvent
                ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/45'
                : target.hasOptimalWindow
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35'
                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35';

            const nowBadgeHtml = target.isVisibleNow
                ? `<span class="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/45 shrink-0">● ${t('badge_now')}</span>`
                : '';

            const expSeconds = target.exp.includes('/') ? 1 : parseInt(target.exp, 10) || 20;
            const minSuggestedFrames = parseInt(target.frames, 10) || 120;
            const recommendedTotalMin = Math.round((minSuggestedFrames * expSeconds) / 60);
            const maxFramesThatFit = Math.floor((target.usableMinutes * 60) / (expSeconds + 2));
            const isWindowShort = !target.isEvent && target.type !== 'moon' && target.type !== 'planet' && target.hasOptimalWindow && target.usableMinutes < recommendedTotalMin;
            const shortId = !target.id.startsWith('CONJ') && !target.id.startsWith('SGR') && !target.id.startsWith('PLANET_') && !target.id.startsWith('COMET_') && target.id !== 'MOON' ? ` (${target.id})` : '';

            const card = document.createElement('div');
            card.setAttribute('data-target-card', target.id);
            card.className = `rounded-2xl border transition overflow-hidden ${
                isExpanded
                    ? (target.isEvent
                        ? 'bg-amber-500/10 border-amber-500/50'
                        : 'ssp-subcard border-slate-300 dark:border-slate-700/90 shadow-md')
                    : 'ssp-subcard hover:border-slate-400/50 dark:hover:border-slate-600/80'
            }`;

            if (!isExpanded) {
                const row = document.createElement('button');
                row.className = 'w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left transition active:opacity-80';

                row.innerHTML = `
                    <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-1.5 min-w-0">
                            <span class="text-xs font-mono font-bold text-slate-400 shrink-0">#${idx + 1}</span>
                            <span class="text-xs font-semibold truncate text-slate-900 dark:text-slate-100">${displayName}<span class="font-normal text-slate-500 dark:text-slate-400">${shortId}</span></span>
                            ${nowBadgeHtml}
                        </div>
                        <div class="text-[10.5px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 pl-5 truncate">
                            🧭 ${target.trajectoryLabel} · ${windowText}
                        </div>
                    </div>
                    <span class="font-mono font-bold text-[11px] shrink-0 ${metric.textCls}">${metric.text}</span>
                `;
                row.addEventListener('click', () => {
                    state.expandedTargetId = target.id;
                    state.fovEnlarged = false;
                    pushNavState();
                    renderTargetsList(targets, night);
                });
                card.appendChild(row);
            } else {
                const usableH = Math.floor(target.usableMinutes / 60);
                const usableM = target.usableMinutes % 60;
                const usableFormatted = usableH > 0 ? `${usableH}h ${usableM}m` : `${usableM}m`;
                const links = SSP.getTargetLinks(target, state.lang);
                const copyIdToken = target.stellariumId || target.id;
                const dssInfo = SSP.getDSS2ThumbUrl(target, scope, state.fovRotated);
                const expOverride = state.expOverrideByTarget[target.id] || null;
                const session = SSP.computeSessionPlan(target, night, state.sessionHours, expOverride, scope, state.mountMode);
                const rankLabel = String(idx + 1).padStart(2, '0');
                const fovTitle = dssInfo ? t('fov_zoom_hint', { w: dssInfo.fovW.toFixed(2), h: dssInfo.fovH.toFixed(2) }) : '';
                const mosaicBadgeChip = session && session.needsMosaic
                    ? `<span class="text-[9.5px] font-bold px-1.5 py-0.5 rounded-md bg-amber-500/85 text-slate-950">${t('mosaic_badge')}</span>`
                    : '';

                const header = document.createElement('div');
                header.className = 'w-full p-3 flex items-start gap-3 text-left';

                if (dssInfo && !state.fovEnlarged) {
                    header.innerHTML = `
                        <div data-btn-zoom-fov title="${fovTitle}"
                             class="w-[124px] sm:w-[174px] md:w-[228px] aspect-[3/2] shrink-0 relative rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700/90 bg-[#050811] shadow-sm cursor-pointer">
                            <canvas data-thumb-bg-id="${target.id}" class="absolute inset-0 w-full h-full object-fill opacity-85"></canvas>
                            <img data-dss-img src="${dssInfo.url}" alt="${displayName}" loading="lazy"
                                 class="absolute inset-0 w-full h-full object-fill opacity-0 transition-opacity duration-300" />
                            <div class="absolute inset-0 flex items-center justify-center pointer-events-none">
                                <div class="border-[1.5px] md:border-2 border-rose-500/90 shadow-[0_0_0_999px_rgba(2,6,23,0.32)]"
                                     style="width:${dssInfo.boxWPct.toFixed(1)}%;height:${dssInfo.boxHPct.toFixed(1)}%;"></div>
                            </div>
                            <span class="absolute top-1 left-1 text-[9px] font-mono font-bold px-1 rounded bg-amber-500 text-slate-950 leading-tight shadow-sm">${rankLabel}</span>
                            ${session && session.needsMosaic ? `<span title="${t('mosaic_badge')}" class="absolute top-1 right-1 text-[9px] px-1 rounded bg-amber-500/90 text-slate-950 leading-tight shadow-sm">🧩</span>` : ''}
                            <div class="absolute bottom-1 right-1 flex items-center gap-1">
                                <button type="button" data-btn-rotate-fov data-i18n-title="fov_rotate_title" title="${t('fov_rotate_title')}"
                                        class="px-1.5 py-0.5 rounded bg-slate-950/80 hover:bg-slate-900 text-[9.5px] font-mono font-bold text-sky-300 border border-slate-700/80 leading-tight">
                                    ↻ 90°
                                </button>
                                <button type="button" data-btn-zoom-fov-btn title="${fovTitle}"
                                        class="px-1.5 py-0.5 rounded bg-slate-950/80 hover:bg-slate-900 text-[9.5px] font-mono font-bold text-slate-200 border border-slate-700/80 leading-tight">
                                    +
                                </button>
                            </div>
                        </div>

                        <div data-collapse-card class="flex-1 min-w-0 cursor-pointer transition active:opacity-90">
                            <div class="flex items-start justify-between gap-2">
                                <h4 class="text-sm font-bold leading-snug text-slate-900 dark:text-white line-clamp-2">${displayName}<span class="font-normal text-xs text-slate-500 dark:text-slate-400">${shortId}</span></h4>
                                <span class="shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-mono font-bold border ${metric.badgeCls}">
                                    ${metric.pillText}
                                </span>
                            </div>
                            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                                ${typeLabel}${target.type !== 'moon' ? ` · ${t('mag_label')} ${target.mag}` : ''} · ${target.sizeW}'×${target.sizeH}' · ${t('moon_sep')}: ${target.moonSep}°
                            </p>
                            <div class="flex flex-wrap items-center gap-1.5 mt-1.5">
                                ${nowBadgeHtml}
                                <span class="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-800/90 text-slate-800 dark:text-slate-200">${windowText}</span>
                                <span class="text-[9.5px] font-bold px-2 py-0.5 rounded-md border ${statusBadgeCls}">${statusBadgeText}</span>
                                ${target.hasDarkNightBadge ? `<span class="text-[9.5px] font-bold px-2 py-0.5 rounded-md bg-indigo-500/18 text-indigo-600 dark:text-indigo-300 border border-indigo-500/35">${t('faint_boost_badge')}</span>` : ''}
                                <span class="text-[9.5px] font-mono px-1.5 py-0.5 rounded-md bg-slate-200/60 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border border-slate-300/70 dark:border-slate-700/70">FOV ${dssInfo.fovW.toFixed(2)}°×${dssInfo.fovH.toFixed(2)}°</span>
                                ${mosaicBadgeChip}
                            </div>
                        </div>
                    `;
                } else if (dssInfo && state.fovEnlarged) {
                    header.innerHTML = `
                        <div data-collapse-card class="flex-1 min-w-0 cursor-pointer transition active:opacity-90">
                            <div class="flex items-start justify-between gap-2">
                                <div class="flex items-start gap-2 min-w-0">
                                    <span class="shrink-0 mt-0.5 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 leading-tight">${rankLabel}</span>
                                    <h4 class="text-sm font-bold leading-snug text-slate-900 dark:text-white line-clamp-2">${displayName}<span class="font-normal text-xs text-slate-500 dark:text-slate-400">${shortId}</span></h4>
                                </div>
                                <span class="shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-mono font-bold border ${metric.badgeCls}">
                                    ${metric.pillText}
                                </span>
                            </div>
                            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                                ${typeLabel}${target.type !== 'moon' ? ` · ${t('mag_label')} ${target.mag}` : ''} · ${target.sizeW}'×${target.sizeH}' · ${t('moon_sep')}: ${target.moonSep}°
                            </p>
                            <div class="flex flex-wrap items-center gap-1.5 mt-1.5">
                                ${nowBadgeHtml}
                                <span class="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-800/90 text-slate-800 dark:text-slate-200">${windowText}</span>
                                <span class="text-[9.5px] font-bold px-2 py-0.5 rounded-md border ${statusBadgeCls}">${statusBadgeText}</span>
                                ${target.hasDarkNightBadge ? `<span class="text-[9.5px] font-bold px-2 py-0.5 rounded-md bg-indigo-500/18 text-indigo-600 dark:text-indigo-300 border border-indigo-500/35">${t('faint_boost_badge')}</span>` : ''}
                                ${mosaicBadgeChip}
                            </div>
                        </div>
                    `;
                } else {
                    header.innerHTML = `
                        <div class="w-[104px] sm:w-[132px] md:w-[156px] aspect-[3/2] shrink-0 relative rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700/90 shadow-sm">
                            <canvas data-thumb-id="${target.id}" class="block w-full h-full object-fill"></canvas>
                            <span class="absolute top-1 left-1 text-[9px] font-mono font-bold px-1 rounded bg-amber-500 text-slate-950 leading-tight shadow-sm">${rankLabel}</span>
                        </div>

                        <div data-collapse-card class="flex-1 min-w-0 cursor-pointer transition active:opacity-90">
                            <div class="flex items-start justify-between gap-2">
                                <h4 class="text-sm font-bold leading-snug text-slate-900 dark:text-white line-clamp-2">${displayName}<span class="font-normal text-xs text-slate-500 dark:text-slate-400">${shortId}</span></h4>
                                <span class="shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-mono font-bold border ${metric.badgeCls}">
                                    ${metric.pillText}
                                </span>
                            </div>
                            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                                ${typeLabel}${target.type !== 'moon' ? ` · ${t('mag_label')} ${target.mag}` : ''} · ${target.sizeW}'×${target.sizeH}' · ${t('moon_sep')}: ${target.moonSep}°
                            </p>
                            <div class="flex flex-wrap items-center gap-1.5 mt-1.5">
                                ${nowBadgeHtml}
                                <span class="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-800/90 text-slate-800 dark:text-slate-200">${windowText}</span>
                                <span class="text-[9.5px] font-bold px-2 py-0.5 rounded-md border ${statusBadgeCls}">${statusBadgeText}</span>
                                ${target.hasDarkNightBadge ? `<span class="text-[9.5px] font-bold px-2 py-0.5 rounded-md bg-indigo-500/18 text-indigo-600 dark:text-indigo-300 border border-indigo-500/35">${t('faint_boost_badge')}</span>` : ''}
                            </div>
                        </div>
                    `;
                }
                card.appendChild(header);

                // Stop reason text & alert styling
                let stopMsg = '';
                let stopCls = 'bg-emerald-500/12 border-emerald-500/35 text-emerald-700 dark:text-emerald-300';
                if (session) {
                    const limitHm = SSP.formatTimeHHMM(session.limitTime);
                    const reasonKey = session.reasonType === 'wall'
                        ? 'stop_wall'
                        : session.reasonType === 'ceiling'
                            ? 'stop_ceiling'
                            : session.reasonType === 'clouds'
                                ? 'stop_clouds'
                                : 'stop_dawn';
                    const reasonShort = t(`stop_reason_${session.reasonType}`);
                    if (session.hitLimitEarly || session.reasonType !== 'dawn') {
                        stopMsg = t(reasonKey, { hm: limitHm, alt: Math.round(state.ceilingAlt) });
                        stopCls = session.hitLimitEarly
                            ? 'bg-rose-500/12 border-rose-500/35 text-rose-700 dark:text-rose-300'
                            : 'bg-amber-500/12 border-amber-500/35 text-amber-800 dark:text-amber-300';
                    } else {
                        stopMsg = t('stop_clear_buffer', { hm: limitHm, reason: reasonShort });
                    }
                }

                const durOptions = ['1', '2', '3', '4', 'max'];
                const durBtnsHtml = durOptions.map((d) => {
                    const active = String(state.sessionHours) === d;
                    const label = d === 'max' ? t('session_max') : `${d}h`;
                    return `<button data-session-dur="${d}" class="px-2 py-0.5 rounded-lg text-[10.5px] font-mono font-bold border transition ${
                        active ? 'ssp-dir-active' : 'ssp-subcard text-slate-600 dark:text-slate-300'
                    }">${label}</button>`;
                }).join('');

                const activeExp = session ? session.expSec : 20;
                const expOptions = [10, 15, 30, 60];
                const expBtnsHtml = expOptions.map((e) => {
                    const active = activeExp === e;
                    return `<button data-session-exp="${e}" class="px-2 py-0.5 rounded-lg text-[10.5px] font-mono font-bold border transition ${
                        active ? 'ssp-dir-active' : 'ssp-subcard text-slate-600 dark:text-slate-300'
                    }">${e}s</button>`;
                }).join('');

                const framingBoxHtml = dssInfo && state.fovEnlarged ? `
                    <div data-btn-zoom-fov class="relative rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700/90 bg-[#050811] aspect-[3/2] w-full max-w-[540px] mx-auto cursor-pointer">
                        <canvas data-thumb-bg-id="${target.id}" class="absolute inset-0 w-full h-full object-fill opacity-80"></canvas>
                        <img data-dss-img src="${dssInfo.url}" alt="${displayName}" loading="lazy"
                             class="absolute inset-0 w-full h-full object-fill opacity-0 transition-opacity duration-300" />
                        <!-- Exact proportional red telescope FOV frame -->
                        <div class="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <div class="border-2 border-rose-500/90 shadow-[0_0_0_999px_rgba(2,6,23,0.32)]"
                                 style="width:${dssInfo.boxWPct.toFixed(1)}%;height:${dssInfo.boxHPct.toFixed(1)}%;"></div>
                        </div>
                        <div class="absolute top-1.5 left-1.5 flex items-center gap-1 flex-wrap">
                            <span class="px-1.5 py-0.5 rounded bg-slate-950/75 text-[9.5px] font-mono text-slate-200 border border-slate-700/70">
                                ${fovTitle}
                            </span>
                            ${session && session.needsMosaic ? `<span class="px-1.5 py-0.5 rounded bg-amber-500/85 text-[9.5px] font-bold text-slate-950">${t('mosaic_badge')}</span>` : ''}
                        </div>
                        <div class="absolute bottom-1.5 right-1.5 flex items-center gap-1">
                            <button type="button" data-btn-rotate-fov data-i18n-title="fov_rotate_title" title="${t('fov_rotate_title')}"
                                    class="px-2 py-0.5 rounded bg-slate-950/80 hover:bg-slate-900 text-[10px] font-mono font-bold text-sky-300 border border-slate-700/80">
                                ↻ 90°
                            </button>
                            <button type="button" data-btn-zoom-fov-btn
                                    class="px-2 py-0.5 rounded bg-slate-950/80 hover:bg-slate-900 text-[10px] font-mono font-bold text-slate-200 border border-slate-700/80">
                                −
                            </button>
                        </div>
                    </div>
                ` : '';

                const shortCloudHtml = target.isShortClearWindow ? `
                    <div class="p-2 rounded-xl bg-amber-500/12 border border-amber-500/35 text-[11px] text-amber-800 dark:text-amber-300">
                        ⚠️ ${t('short_cloud_warning', {
                            opt: SSP.formatDuration(target.optimalMinutes * 60000),
                            geom: SSP.formatDuration(target.geomMinutes * 60000)
                        })}
                    </div>
                ` : '';

                const body = document.createElement('div');
                body.className = 'px-3 pb-3 space-y-2.5 text-xs';
                body.innerHTML = `
                    <!-- Orientation bar for balcony placement -->
                    <div class="ssp-chart-box rounded-xl px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                        <span class="font-bold text-sky-600 dark:text-sky-300">🧭 ${target.trajectoryLabel}</span>
                        <span class="text-slate-500 dark:text-slate-400">
                            ${t('traj_start')}: <strong class="text-slate-800 dark:text-slate-200">${target.startDir}</strong> (${target.startAz}°) ·
                            ${t('traj_peak')}: <strong class="text-slate-800 dark:text-slate-200">${target.peakDir}</strong> (${target.peakAz}°) ·
                            ${t('traj_end')}: <strong class="text-slate-800 dark:text-slate-200">${target.endDir}</strong> (${target.endAz}°)
                        </span>
                    </div>

                    ${framingBoxHtml}

                    ${SSP.buildAltitudeBellCurveSVG(target, state.lang)}

                    <div class="grid grid-cols-3 gap-2">
                        <div class="py-2 px-1.5 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-center">
                            <div class="text-[10px] text-slate-500 dark:text-slate-400">${t('best_time')}</div>
                            <div class="font-mono font-bold text-xs text-sky-600 dark:text-sky-300 mt-0.5">${SSP.formatTimeHHMM(target.peakTime)}</div>
                        </div>
                        <div class="py-2 px-1.5 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-center">
                            <div class="text-[10px] text-slate-500 dark:text-slate-400">${t('max_alt')}</div>
                            <div class="font-mono font-bold text-xs mt-0.5">${target.maxAlt}°</div>
                        </div>
                        <div class="py-2 px-1.5 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-center">
                            <div class="text-[10px] text-slate-500 dark:text-slate-400">${t('usable_time')}</div>
                            <div class="font-mono font-bold text-xs text-emerald-600 dark:text-emerald-400 mt-0.5">${target.hasOptimalWindow ? usableFormatted : '—'}</div>
                        </div>
                    </div>

                    ${shortCloudHtml}

                    ${!target.hasOptimalWindow ? `
                        <div class="p-2 rounded-xl bg-rose-500/12 border border-rose-500/35 text-[11px] text-rose-700 dark:text-rose-300">
                            ${t('covered_msg')}
                        </div>
                    ` : ''}

                    ${target.maxAlt >= 78 && state.mountMode !== 'eq' ? `
                        <div class="p-2 rounded-xl bg-amber-500/12 border border-amber-500/35 text-[11px] text-amber-800 dark:text-amber-300">
                            ⚠️ ${t('zenith_warning')}
                        </div>
                    ` : ''}

                    <!-- Practical Dwarf / Seestar Schedule Card (collapsed by default) -->
                    <div class="rounded-xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 overflow-hidden">
                        <div class="px-2.5 py-2 flex items-center justify-between gap-2">
                            <button data-toggle-session class="flex items-center gap-1.5 min-w-0 flex-1 text-left">
                                <span class="text-[11px] font-bold text-slate-900 dark:text-white truncate">🔭 ${t('session_title', { scope: scope.name })}</span>
                                ${session ? `<span class="text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0">${SSP.formatTimeHHMM(session.start)}→${SSP.formatTimeHHMM(session.end)} · ~${session.estFrames}</span>` : ''}
                                <svg data-session-chevron class="w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-200 ${state.sessionOpenByTarget[target.id] ? 'rotate-180' : ''}" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/>
                                </svg>
                            </button>
                            <button data-copy-id="${copyIdToken}" class="px-2 py-0.5 rounded-lg ssp-subcard hover:border-sky-400/70 text-[10.5px] font-mono font-bold text-sky-600 dark:text-sky-300 transition active:scale-95 shrink-0">
                                📋 ${t('session_copy_id')}
                            </button>
                        </div>

                        <div data-session-body class="${state.sessionOpenByTarget[target.id] ? '' : 'hidden'} px-2.5 pb-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-800/80 space-y-2">
                            ${session ? `
                                <div class="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
                                    <div class="flex items-center gap-1 flex-wrap">
                                        <span class="text-slate-500 dark:text-slate-400 mr-0.5">${t('mount_mode_label')}:</span>
                                        <button data-mount-mode="altaz" class="px-2 py-0.5 rounded-lg text-[10.5px] font-mono font-bold border transition ${state.mountMode === 'altaz' ? 'ssp-dir-active' : 'ssp-subcard text-slate-600 dark:text-slate-300'}">${t('mount_altaz')}</button>
                                        <button data-mount-mode="eq" class="px-2 py-0.5 rounded-lg text-[10.5px] font-mono font-bold border transition ${state.mountMode === 'eq' ? 'ssp-dir-active' : 'ssp-subcard text-slate-600 dark:text-slate-300'}">${t('mount_eq')}</button>
                                    </div>
                                    <div class="flex items-center gap-1 flex-wrap">
                                        <span class="text-slate-500 dark:text-slate-400 mr-0.5">${t('session_dur_label')}:</span>
                                        ${durBtnsHtml}
                                    </div>
                                </div>
                                ${target.type !== 'moon' && target.type !== 'planet' ? `
                                    <div class="flex items-center gap-1 flex-wrap text-[10.5px]">
                                        <span class="text-slate-500 dark:text-slate-400 mr-0.5">${t('session_exp_label')}:</span>
                                        ${expBtnsHtml}
                                    </div>
                                ` : ''}

                                ${session.needsEqWarning ? `
                                    <div class="px-2 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-[10.5px] text-amber-800 dark:text-amber-300">
                                        ⚠️ ${t('eq_required_warning', { max: session.altAzMaxExp, scope: scope.name })}
                                    </div>
                                ` : ''}

                                ${session.needsMosaic ? `
                                    <div class="px-2 py-1.5 rounded-lg bg-sky-500/12 border border-sky-500/35 text-[10.5px] text-sky-800 dark:text-sky-300">
                                        ${t(scope.brand === 'seestar' ? 'mosaic_tip_seestar' : scope.brand === 'dwarf' ? 'mosaic_tip_dwarf' : 'mosaic_tip_generic')}
                                    </div>
                                ` : ''}

                                <div class="grid grid-cols-3 gap-1.5 text-center text-[10.5px]">
                                    <div class="ssp-subcard rounded-lg py-1.5 px-1">
                                        <span class="block text-[9.5px] text-slate-500 dark:text-slate-400">${t('session_schedule')}</span>
                                        <strong class="font-mono text-slate-900 dark:text-white">${SSP.formatTimeHHMM(session.start)}→${SSP.formatTimeHHMM(session.end)}</strong>
                                    </div>
                                    <div class="ssp-subcard rounded-lg py-1.5 px-1">
                                        <span class="block text-[9.5px] text-slate-500 dark:text-slate-400">${session.expSec}s ×</span>
                                        <strong class="font-mono text-emerald-600 dark:text-emerald-400">${t('session_frames_est', { n: session.estFrames })}</strong>
                                    </div>
                                    <div class="ssp-subcard rounded-lg py-1.5 px-1">
                                        <span class="block text-[9.5px] text-slate-500 dark:text-slate-400">${t('session_filter_label')}</span>
                                        <strong class="text-sky-600 dark:text-sky-300 text-[10px]">${t(session.filterKey)}</strong>
                                    </div>
                                </div>

                                <div class="px-2 py-1.5 rounded-lg border text-[10.5px] font-medium ${stopCls}">
                                    ${stopMsg}
                                </div>
                            ` : ''}

                            <p class="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed pt-0.5">
                                💡 ${state.lang === 'es' ? target.noteEs : target.noteEn}
                            </p>
                        </div>
                    </div>

                    <div class="flex items-center gap-2 text-[11px] font-medium pt-0.5">
                        <a href="${links.stellarium}" target="_blank" rel="noopener noreferrer" class="text-sky-600 dark:text-sky-400 hover:underline">Stellarium Web</a>
                        <span class="text-slate-400">·</span>
                        <a href="${links.wikipedia}" target="_blank" rel="noopener noreferrer" class="text-sky-600 dark:text-sky-400 hover:underline">Wikipedia</a>
                        <span class="text-slate-400">·</span>
                        <a href="${links.astrobin}" target="_blank" rel="noopener noreferrer" class="text-sky-600 dark:text-sky-400 hover:underline">AstroBin</a>
                    </div>
                `;
                card.appendChild(body);

                // Wire interactive schedule & DSS2 controls inside expanded card
                const toggleSessionBtn = body.querySelector('[data-toggle-session]');
                if (toggleSessionBtn) {
                    toggleSessionBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        const nextOpen = !state.sessionOpenByTarget[target.id];
                        state.sessionOpenByTarget[target.id] = nextOpen;
                        const sBody = body.querySelector('[data-session-body]');
                        const sChev = body.querySelector('[data-session-chevron]');
                        if (sBody) sBody.classList.toggle('hidden', !nextOpen);
                        if (sChev) sChev.classList.toggle('rotate-180', nextOpen);
                    });
                }
                const copyBtn = body.querySelector('[data-copy-id]');
                if (copyBtn) {
                    copyBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        copyTextSafe(copyIdToken, t('session_id_copied', { id: copyIdToken }));
                    });
                }
                body.querySelectorAll('[data-mount-mode]').forEach((btn) => {
                    btn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        state.mountMode = btn.getAttribute('data-mount-mode') === 'eq' ? 'eq' : 'altaz';
                        localStorage.setItem('dp_mount_mode', state.mountMode);
                        renderTargetsList(targets, night);
                    });
                });
                body.querySelectorAll('[data-session-dur]').forEach((btn) => {
                    btn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        state.sessionHours = btn.getAttribute('data-session-dur');
                        localStorage.setItem('dp_session_hours', state.sessionHours);
                        renderChainedPlanCard();
                        renderTargetsList(targets, night);
                    });
                });
                body.querySelectorAll('[data-session-exp]').forEach((btn) => {
                    btn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        state.expOverrideByTarget[target.id] = parseInt(btn.getAttribute('data-session-exp'), 10);
                        renderTargetsList(targets, night);
                    });
                });
                const collapseBtn = card.querySelector('[data-collapse-card]');
                if (collapseBtn) {
                    collapseBtn.addEventListener('click', () => {
                        state.expandedTargetId = null;
                        renderTargetsList(targets, night);
                    });
                }
                const rotBtn = card.querySelector('[data-btn-rotate-fov]');
                if (rotBtn) {
                    rotBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        state.fovRotated = !state.fovRotated;
                        renderTargetsList(targets, night);
                    });
                }
                const zoomBox = card.querySelector('[data-btn-zoom-fov]');
                if (zoomBox) {
                    zoomBox.addEventListener('click', (e) => {
                        e.stopPropagation();
                        state.fovEnlarged = !state.fovEnlarged;
                        renderTargetsList(targets, night);
                    });
                }
                const zoomBtn = card.querySelector('[data-btn-zoom-fov-btn]');
                if (zoomBtn) {
                    zoomBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        state.fovEnlarged = !state.fovEnlarged;
                        renderTargetsList(targets, night);
                    });
                }
                const bgCanvas = card.querySelector(`canvas[data-thumb-bg-id="${target.id}"]`);
                if (bgCanvas) SSP.drawTargetThumbnail(bgCanvas, target, scope);
                const dssImg = card.querySelector('img[data-dss-img]');
                if (dssImg) {
                    dssImg.addEventListener('load', () => dssImg.classList.remove('opacity-0'));
                    dssImg.addEventListener('error', () => dssImg.classList.add('hidden'));
                }
            }

            listEl.appendChild(card);
            const thumbCanvas = card.querySelector(`canvas[data-thumb-id="${target.id}"]`);
            if (thumbCanvas) SSP.drawTargetThumbnail(thumbCanvas, target, scope);
        });
    }

    function renderHorizonProfilesBar() {
        const bar = document.getElementById('horizon-profiles-bar');
        if (!bar) return;
        bar.innerHTML = '';

        state.horizonProfiles.forEach((prof) => {
            const active = prof.id === state.activeHorizonId;
            const btn = document.createElement('button');
            btn.className = `px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap transition active:scale-95 ${
                active
                    ? 'ssp-dir-active'
                    : 'ssp-subcard text-slate-600 dark:text-slate-300 hover:border-slate-400/60'
            }`;
            btn.textContent = prof.name;
            btn.addEventListener('click', () => {
                state.activeHorizonId = prof.id;
                state.horizonPoints = prof.points;
                state.cardinal8 = prof.cardinal8 || [...DEFAULT_CARDINAL8];
                state.ceilingAlt = (typeof prof.ceilingAlt === 'number' && !isNaN(prof.ceilingAlt)) ? prof.ceilingAlt : 90;
                syncActiveProfileToStorage();
                renderHorizonModalControls();
                applyStaticTranslations();
                renderSelectedNight();
            });
            bar.appendChild(btn);
        });

        const delBtn = document.getElementById('btn-delete-profile');
        if (delBtn) delBtn.disabled = state.horizonProfiles.length <= 1;
    }

    function renderHorizonModalControls() {
        renderHorizonProfilesBar();
        const ceilSlider = document.getElementById('ceiling-alt-slider');
        const ceilVal = document.getElementById('ceiling-alt-val');
        if (ceilSlider && ceilVal) {
            ceilSlider.value = String(Math.round(state.ceilingAlt));
            ceilVal.textContent = state.ceilingAlt >= 89 ? t('hor_ceiling_open') : `${Math.round(state.ceilingAlt)}°`;
        }
        const container = document.getElementById('cardinal-sliders-container');
        container.innerHTML = '';
        const labels = SSP.CARDINAL_DIRS[state.lang] || SSP.CARDINAL_DIRS.es;

        state.cardinal8.forEach((val, idx) => {
            const div = document.createElement('div');
            div.className = 'p-2 rounded-xl ssp-subcard';
            div.innerHTML = `
                <div class="flex justify-between text-[11px] font-mono mb-1">
                    <span class="font-bold text-rose-500 dark:text-rose-400">${labels[idx]} (${idx * 45}°)</span>
                    <span id="c8-val-${idx}" class="font-bold">${val}°</span>
                </div>
                <input type="range" min="0" max="75" value="${val}" data-c8-idx="${idx}" class="w-full">
            `;
            container.appendChild(div);
        });

        container.querySelectorAll('input[data-c8-idx]').forEach((slider) => {
            slider.addEventListener('input', (e) => {
                const idx = parseInt(e.target.getAttribute('data-c8-idx'), 10);
                const val = parseInt(e.target.value, 10);
                state.cardinal8[idx] = val;
                document.getElementById(`c8-val-${idx}`).textContent = `${val}°`;
                state.horizonPoints = state.cardinal8.map((alt, i) => ({ az: i * 45, alt }));
                SSP.drawHorizonRadar(document.getElementById('horizon-radar-canvas'), state.horizonPoints, 96);
            });
        });

        SSP.drawHorizonRadar(document.getElementById('horizon-radar-canvas'), state.horizonPoints, 96);
    }

    function exportHorizonTxtFile() {
        const content = SSP.formatHorizonText(state.horizonPoints);
        const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'horizon.txt';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast(t('toast_txt_exported'));
    }

    function copyTextSafe(text, toastMsg) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(() => showToast(toastMsg)).catch(() => showToast(toastMsg));
        } else {
            showToast(toastMsg);
        }
    }

    function copyChainedPlan() {
        const chain = state.lastChainedPlan;
        if (!chain || !chain.slots.length) return;
        const scope = getScope();
        const header = `Simple Sky Planner — ${scope.name} (${state.location.name} · ${getActiveProfile().name})`;
        const lines = chain.slots.map((s, i) => {
            const idCode = s.target.stellariumId || s.target.id;
            const filterTxt = t(s.filterKey || 'filter_custom_none');
            return `${i + 1}. ${SSP.formatTimeHHMM(s.start)}→${SSP.formatTimeHHMM(s.end)} · ${idCode} · ${s.expSec}s × ~${s.estFrames} · ${filterTxt} · 🧭 ${s.dirLabel}`;
        });
        copyTextSafe([header, ...lines].join('\n'), t('chain_copied'));
    }

    function shareTonightPlan() {
        const night = state.nights[state.selectedDayIndex];
        if (!night) return;
        const scope = getScope();
        const header = t('share_plan_header', {
            scope: scope.name,
            clear: night.clearPct,
            moon: night.moonPct
        });

        let lines = [];
        const chain = state.lastChainedPlan;
        if (chain && Array.isArray(chain.slots) && chain.slots.length >= 2) {
            lines = chain.slots.map((s, i) => {
                const name = state.lang === 'es' ? s.target.name : s.target.nameEn;
                const idCode = s.target.stellariumId || s.target.id;
                const idSuffix = idCode && !name.includes(idCode) ? ` (${idCode})` : '';
                return `${i + 1}. ${name}${idSuffix} — ${SSP.formatTimeHHMM(s.start)}–${SSP.formatTimeHHMM(s.end)} · ↑ ${s.peakAlt}°`;
            });
        } else {
            const source = (state.lastDisplayedTargets && state.lastDisplayedTargets.length)
                ? state.lastDisplayedTargets
                : state.allEvaluatedTargets;
            lines = source.slice(0, 3).map((tgt, i) => {
                const name = state.lang === 'es' ? tgt.name : tgt.nameEn;
                const idCode = tgt.stellariumId || tgt.id;
                const idSuffix = idCode && !name.includes(idCode) ? ` (${idCode})` : '';
                const win = (tgt.hasAnyUsable || tgt.hasOptimalWindow)
                    ? `${SSP.formatTimeHHMM(tgt.windowStart)}–${SSP.formatTimeHHMM(tgt.windowEnd)}`
                    : '—';
                return `${i + 1}. ${name}${idSuffix} — ${win} · ↑ ${tgt.maxAlt}°`;
            });
        }

        const text = [header, ...lines, '', t('share_plan_footer')].join('\n');
        const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '');
        if (navigator.share && isMobile) {
            navigator.share({ title: 'Simple Sky Planner', text }).catch((err) => {
                if (err && err.name === 'AbortError') return;
                copyTextSafe(text, t('share_plan_copied'));
            });
            return;
        }
        copyTextSafe(text, t('share_plan_copied'));
    }

    function openCustomScopeModal() {
        const cs = state.customScope || { name: 'My Rig', fovW: 2.0, fovH: 1.2, filter: 'none' };
        document.getElementById('custom-scope-name').value = cs.name || '';
        document.getElementById('custom-scope-fovw').value = cs.fovW || 2.0;
        document.getElementById('custom-scope-fovh').value = cs.fovH || 1.2;
        document.getElementById('custom-scope-filter').value = cs.filter || 'none';
        pushNavState();
        document.getElementById('modal-custom-scope').classList.remove('hidden');
    }

    async function refreshAllData() {
        state.weatherStatusKey = 'weather_loading';
        applyStaticTranslations();

        const wx = await SSP.fetchWeatherFor5Days(state.location);
        state.hourlyWeather = wx.hourly;
        state.weatherStatusKey = wx.ok ? 'weather_live' : 'weather_offline';

        const now = new Date();
        const baseDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        if (now.getHours() < 6) baseDay.setDate(baseDay.getDate() - 1);

        const nights = [];
        for (let i = 0; i < 5; i++) {
            const d = new Date(baseDay);
            d.setDate(baseDay.getDate() + i);
            const astro = SSP.computeNightWindow(d, state.location);
            const weatherStats = SSP.getNightWeatherSummary(astro, state.hourlyWeather);
            nights.push({ date: d, ...astro, ...weatherStats });
        }
        state.nights = nights;

        applyStaticTranslations();
        render5DaysStrip();
        renderSelectedNight();

        clearInterval(state.countdownTimer);
        state.countdownTimer = setInterval(() => {
            if (state.nights[state.selectedDayIndex]) updateNightStatusBadge(state.nights[state.selectedDayIndex]);
        }, 60000);
    }

    function setupEvents() {
        document.getElementById('btn-home').addEventListener('click', () => {
            closeAllModals();
            state.selectedDayIndex = 0;
            state.dirFilter = 'ALL';
            state.autoExpandedOnce = false;
            render5DaysStrip();
            renderSelectedNight();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });

        window.addEventListener('popstate', () => {
            const anyOpen = ['modal-location', 'modal-horizon', 'modal-custom-scope', 'modal-help']
                .some((id) => !document.getElementById(id).classList.contains('hidden'));
            if (anyOpen) closeAllModals();
            else if (state.expandedTargetId) {
                state.expandedTargetId = null;
                renderFilteredTargets();
            }
        });

        document.querySelectorAll('[data-close-modal]').forEach((btn) => btn.addEventListener('click', closeAllModals));

        // Visible 3-button segmented theme toggle (light | dark | red)
        document.querySelectorAll('[data-set-theme]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const next = btn.getAttribute('data-set-theme');
                localStorage.setItem('dp_theme_mode', next);
                applyThemeMode(next);
                if (!document.getElementById('modal-horizon').classList.contains('hidden')) {
                    SSP.drawHorizonRadar(document.getElementById('horizon-radar-canvas'), state.horizonPoints, 96);
                }
            });
        });

        document.getElementById('lang-select').addEventListener('change', (e) => {
            const val = e.target.value;
            state.lang = SSP.SUPPORTED_LANGS.includes(val) ? val : 'en';
            localStorage.setItem('dp_lang', state.lang);
            applyStaticTranslations();
            render5DaysStrip();
            renderSelectedNight();
        });

        // Onboarding shortcuts
        document.getElementById('onboard-dismiss').addEventListener('click', () => {
            state.onboardDismissed = true;
            localStorage.setItem('dp_onboard_dismissed', 'true');
            renderOnboardingBanner();
        });
        document.getElementById('onboard-btn-loc').addEventListener('click', () => {
            pushNavState();
            document.getElementById('modal-location').classList.remove('hidden');
        });
        document.getElementById('onboard-btn-hor').addEventListener('click', () => {
            pushNavState();
            document.getElementById('modal-horizon').classList.remove('hidden');
            renderHorizonModalControls();
        });

        document.getElementById('btn-copy-chain').addEventListener('click', copyChainedPlan);
        const shareBtn = document.getElementById('btn-share-plan');
        if (shareBtn) shareBtn.addEventListener('click', shareTonightPlan);
        document.getElementById('btn-toggle-events').addEventListener('click', () => {
            state.eventsExpanded = !state.eventsExpanded;
            document.getElementById('events-body').classList.toggle('hidden', !state.eventsExpanded);
            document.getElementById('events-chevron').classList.toggle('rotate-180', state.eventsExpanded);
        });
        document.getElementById('btn-toggle-chain').addEventListener('click', () => {
            state.chainExpanded = !state.chainExpanded;
            document.getElementById('chain-body').classList.toggle('hidden', !state.chainExpanded);
            document.getElementById('chain-chevron').classList.toggle('rotate-180', state.chainExpanded);
        });
        document.getElementById('btn-open-help').addEventListener('click', () => {
            pushNavState();
            document.getElementById('modal-help').classList.remove('hidden');
        });

        // Scope selector
        document.getElementById('scope-select').addEventListener('change', (e) => {
            const val = e.target.value;
            if (val === 'custom') {
                state.scopeId = 'custom';
                localStorage.setItem('dp_scope', 'custom');
                populateScopeSelect();
                openCustomScopeModal();
                return;
            }
            state.scopeId = val;
            localStorage.setItem('dp_scope', val);
            applyStaticTranslations();
            renderSelectedNight();
        });

        document.getElementById('btn-edit-custom-scope').addEventListener('click', openCustomScopeModal);
        document.getElementById('btn-save-custom-scope').addEventListener('click', () => {
            const name = document.getElementById('custom-scope-name').value.trim() || 'Custom Rig';
            const fovW = Math.max(0.2, Math.min(20, parseFloat(document.getElementById('custom-scope-fovw').value) || 2.0));
            const fovH = Math.max(0.15, Math.min(20, parseFloat(document.getElementById('custom-scope-fovh').value) || 1.2));
            const filter = document.getElementById('custom-scope-filter').value || 'none';
            state.customScope = { name, fovW, fovH, filter };
            state.scopeId = 'custom';
            localStorage.setItem('dp_custom_scope', JSON.stringify(state.customScope));
            localStorage.setItem('dp_scope', 'custom');
            closeAllModals();
            applyStaticTranslations();
            renderSelectedNight();
            showToast(t('scope_saved'));
        });

        // Location modal
        document.getElementById('btn-open-location').addEventListener('click', () => {
            pushNavState();
            document.getElementById('modal-location').classList.remove('hidden');
        });

        document.getElementById('btn-use-gps').addEventListener('click', () => {
            if (!navigator.geolocation) return showToast(t('gps_unavailable'));
            showToast(t('gps_getting'));
            navigator.geolocation.getCurrentPosition((pos) => {
                state.location = { name: 'GPS', country: '', lat: pos.coords.latitude, lon: pos.coords.longitude };
                state.hasSetLocation = true;
                localStorage.setItem('dp_location', JSON.stringify(state.location));
                localStorage.setItem('dp_onboard_loc', 'true');
                closeAllModals();
                refreshAllData();
                showToast(t('gps_updated'));
            }, () => showToast(t('gps_denied')));
        });

        async function searchCity() {
            const q = document.getElementById('city-search-input').value.trim();
            if (q.length < 2) return;
            const resultsBox = document.getElementById('city-results');
            resultsBox.classList.remove('hidden');
            resultsBox.innerHTML = `<div class="p-3 text-xs text-slate-400">${t('searching')}</div>`;
            try {
                const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=${state.lang}&format=json`);
                const data = await res.json();
                resultsBox.innerHTML = '';
                if (!data.results || !data.results.length) {
                    resultsBox.innerHTML = `<div class="p-3 text-xs text-slate-400">${t('no_results')}</div>`;
                    return;
                }
                data.results.forEach((city) => {
                    const row = document.createElement('button');
                    row.className = 'w-full p-2.5 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800 flex justify-between items-center';
                    row.innerHTML = `
                        <span class="font-semibold">${city.name} <span class="text-slate-400 font-normal">(${city.admin1 || ''}, ${city.country || ''})</span></span>
                        <span class="font-mono text-[10px] text-slate-400">${city.latitude.toFixed(1)}°</span>
                    `;
                    row.addEventListener('click', () => {
                        state.location = { name: city.name, country: city.country_code || '', lat: city.latitude, lon: city.longitude };
                        state.hasSetLocation = true;
                        localStorage.setItem('dp_location', JSON.stringify(state.location));
                        localStorage.setItem('dp_onboard_loc', 'true');
                        closeAllModals();
                        refreshAllData();
                        showToast(city.name);
                    });
                    resultsBox.appendChild(row);
                });
            } catch (err) {
                resultsBox.innerHTML = `<div class="p-3 text-xs text-rose-400">${t('conn_error')}</div>`;
            }
        }
        document.getElementById('btn-search-city').addEventListener('click', searchCity);
        document.getElementById('city-search-input').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') searchCity();
        });

        // Horizon modal & named profiles
        document.getElementById('btn-open-horizon').addEventListener('click', () => {
            pushNavState();
            document.getElementById('modal-horizon').classList.remove('hidden');
            renderHorizonModalControls();
        });

        document.getElementById('btn-new-profile').addEventListener('click', () => {
            const name = window.prompt(t('hor_profile_name_prompt'), '');
            if (!name || !name.trim()) return;
            const clean = name.trim().slice(0, 24);
            const newId = `prof_${Date.now()}`;
            const newProf = {
                id: newId,
                name: clean,
                points: DEFAULT_HORIZON.map((p) => ({ ...p })),
                cardinal8: [...DEFAULT_CARDINAL8],
                ceilingAlt: 90
            };
            state.horizonProfiles.push(newProf);
            state.activeHorizonId = newId;
            state.horizonPoints = newProf.points;
            state.cardinal8 = newProf.cardinal8;
            state.ceilingAlt = 90;
            syncActiveProfileToStorage();
            renderHorizonModalControls();
            applyStaticTranslations();
            renderSelectedNight();
            showToast(t('hor_profile_created', { name: clean }));
        });

        document.getElementById('btn-rename-profile').addEventListener('click', () => {
            const prof = getActiveProfile();
            if (!prof) return;
            const name = window.prompt(t('hor_profile_name_prompt'), prof.name);
            if (!name || !name.trim()) return;
            prof.name = name.trim().slice(0, 24);
            syncActiveProfileToStorage();
            renderHorizonProfilesBar();
            applyStaticTranslations();
        });

        document.getElementById('btn-delete-profile').addEventListener('click', () => {
            if (state.horizonProfiles.length <= 1) return showToast(t('hor_cannot_delete_last'));
            state.horizonProfiles = state.horizonProfiles.filter((p) => p.id !== state.activeHorizonId);
            const fallback = state.horizonProfiles[0];
            state.activeHorizonId = fallback.id;
            state.horizonPoints = fallback.points;
            state.cardinal8 = fallback.cardinal8 || [...DEFAULT_CARDINAL8];
            state.ceilingAlt = (typeof fallback.ceilingAlt === 'number' && !isNaN(fallback.ceilingAlt)) ? fallback.ceilingAlt : 90;
            syncActiveProfileToStorage();
            renderHorizonModalControls();
            applyStaticTranslations();
            renderSelectedNight();
            showToast(t('hor_profile_deleted'));
        });

        const tab8 = document.getElementById('tab-hor-8dir');
        const tabTxt = document.getElementById('tab-hor-txt');
        const panel8 = document.getElementById('panel-hor-8dir');
        const panelTxt = document.getElementById('panel-hor-txt');

        tab8.addEventListener('click', () => {
            tab8.className = 'py-1.5 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-800 shadow-sm text-rose-500';
            tabTxt.className = 'py-1.5 rounded-lg text-[11px] font-semibold text-slate-500 dark:text-slate-400';
            panel8.classList.remove('hidden');
            panelTxt.classList.add('hidden');
        });
        tabTxt.addEventListener('click', () => {
            tabTxt.className = 'py-1.5 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-800 shadow-sm text-rose-500';
            tab8.className = 'py-1.5 rounded-lg text-[11px] font-semibold text-slate-500 dark:text-slate-400';
            panelTxt.classList.remove('hidden');
            panel8.classList.add('hidden');
        });

        document.getElementById('btn-preset-field').addEventListener('click', () => {
            state.cardinal8 = [0, 0, 0, 0, 0, 0, 0, 0];
            state.horizonPoints = state.cardinal8.map((alt, i) => ({ az: i * 45, alt }));
            state.ceilingAlt = 90;
            renderHorizonModalControls();
            showToast(t('toast_field'));
        });
        document.getElementById('btn-preset-urban').addEventListener('click', () => {
            state.cardinal8 = [20, 20, 20, 20, 20, 20, 20, 20];
            state.horizonPoints = state.cardinal8.map((alt, i) => ({ az: i * 45, alt }));
            state.ceilingAlt = 90;
            renderHorizonModalControls();
            showToast(t('toast_urban'));
        });
        document.getElementById('btn-toggle-balcony').addEventListener('click', () => {
            document.getElementById('balcony-builder').classList.toggle('hidden');
        });
        document.getElementById('btn-apply-balcony').addEventListener('click', () => {
            const centerAz = parseInt(document.getElementById('balcony-dir-select').value, 10) || 180;
            const widthDeg = parseInt(document.getElementById('balcony-width-select').value, 10) || 140;
            const floorAlt = Math.max(0, Math.min(65, parseInt(document.getElementById('balcony-floor-input').value, 10) || 15));
            const res = SSP.buildBalconyHorizonPoints(centerAz, widthDeg, floorAlt);
            state.horizonPoints = res.points;
            state.cardinal8 = res.cardinal8;
            if (state.ceilingAlt >= 89) state.ceilingAlt = 60; // sensible default balcony ceiling
            document.getElementById('balcony-builder').classList.add('hidden');
            renderHorizonModalControls();
            showToast(t('balcony_apply'));
        });
        document.getElementById('ceiling-alt-slider').addEventListener('input', (e) => {
            const val = parseInt(e.target.value, 10);
            state.ceilingAlt = val;
            document.getElementById('ceiling-alt-val').textContent = val >= 89 ? t('hor_ceiling_open') : `${val}°`;
        });

        document.getElementById('horizon-file-input').addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
                document.getElementById('horizon-txt-area').value = ev.target.result;
            };
            reader.readAsText(file);
        });
        document.getElementById('btn-export-txt').addEventListener('click', exportHorizonTxtFile);
        document.getElementById('btn-apply-txt').addEventListener('click', () => {
            const pts = SSP.parseHorizonText(document.getElementById('horizon-txt-area').value);
            if (pts.length < 2) return showToast(t('toast_txt_invalid'));
            state.horizonPoints = pts;
            SSP.drawHorizonRadar(document.getElementById('horizon-radar-canvas'), state.horizonPoints, 96);
            showToast(t('toast_txt_loaded', { n: pts.length }));
        });

        document.getElementById('btn-save-horizon').addEventListener('click', () => {
            state.hasSetHorizon = true;
            localStorage.setItem('dp_onboard_hor', 'true');
            syncActiveProfileToStorage();
            closeAllModals();
            applyStaticTranslations();
            renderSelectedNight();
            showToast(t('toast_hor_saved'));
        });

        // Keep mapper link synced with active profile name before navigating
        document.getElementById('link-open-mapper').addEventListener('click', () => {
            syncActiveProfileToStorage();
        });
    }

    window.addEventListener('load', () => {
        // Apply theme mode & initialize subtle dynamic starfield
        applyThemeMode(state.themeMode);
        if (SSP.starfield && SSP.starfield.init) SSP.starfield.init('starfield-canvas');

        // Auto-follow OS theme only if user hasn't picked a mode manually
        if (window.matchMedia) {
            window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
                if (!localStorage.getItem('dp_theme_mode')) {
                    applyThemeMode(e.matches ? 'dark' : 'light');
                }
            });
        }

        // Auto-import profile returned from Horizon Mapper into active profile
        const mapperCeilRaw = localStorage.getItem('dp_active_ceiling_alt');
        if (mapperCeilRaw !== null) {
            const parsedCeil = parseFloat(mapperCeilRaw);
            if (!isNaN(parsedCeil)) state.ceilingAlt = Math.max(30, Math.min(90, parsedCeil));
        }
        const mapperTxt = localStorage.getItem('dp_horizon_from_mapper');
        if (mapperTxt) {
            const parsedFromMapper = SSP.parseHorizonText(mapperTxt);
            if (parsedFromMapper.length >= 2) {
                state.horizonPoints = parsedFromMapper;
                state.hasSetHorizon = true;
                localStorage.setItem('dp_onboard_hor', 'true');
                syncActiveProfileToStorage();
            }
            localStorage.removeItem('dp_horizon_from_mapper');
        }

        pushNavState();
        setupEvents();
        refreshAllData();

        if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
            navigator.serviceWorker.register('./sw.js').catch(() => {});
        }
    });
})(window);
