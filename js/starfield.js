/* Simple Sky Planner — Dynamic Starry Sky Canvas (high visibility in Night & Red modes) */
(function (global) {
    'use strict';

    const SSP = (global.SSP = global.SSP || {});

    let canvas = null;
    let ctx = null;
    let stars = [];
    let shootingStar = null;
    let nextShootAt = 0;
    let rafId = null;
    let running = false;
    let width = 0;
    let height = 0;

    const STAR_TINTS = [
        '255,255,255',
        '219,234,254', // cool ice-blue
        '186,230,253', // cyan-tinted
        '254,243,199', // warm star
        '224,231,255'  // soft indigo-white
    ];

    function initStars() {
        const count = Math.min(185, Math.max(125, Math.round((width * height) / 6800)));
        stars = [];
        for (let i = 0; i < count; i++) {
            const depth = Math.random();
            stars.push({
                x: Math.random() * width,
                y: Math.random() * height,
                r: 0.65 + depth * 1.55,
                baseAlpha: 0.42 + depth * 0.56,
                glow: depth > 0.86,
                twinkleSpeed: 0.5 + Math.random() * 1.4,
                phase: Math.random() * Math.PI * 2,
                vx: (Math.random() - 0.5) * 0.055 * (0.4 + depth),
                vy: (0.018 + Math.random() * 0.036) * (0.4 + depth),
                tint: STAR_TINTS[i % STAR_TINTS.length]
            });
        }
    }

    function resize() {
        if (!canvas) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        ctx = canvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        initStars();
    }

    function spawnShootingStar(now) {
        const startX = width * (0.08 + Math.random() * 0.78);
        const startY = height * (0.04 + Math.random() * 0.42);
        const angle = (18 + Math.random() * 28) * Math.PI / 180;
        const speed = 6.2 + Math.random() * 3.8;
        shootingStar = {
            x: startX,
            y: startY,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 0,
            maxLife: 46 + Math.floor(Math.random() * 20),
            len: 70 + Math.random() * 55
        };
        nextShootAt = now + 8000 + Math.random() * 6000;
    }

    function drawFrame(now, animate) {
        if (!ctx) return;
        ctx.clearRect(0, 0, width, height);

        const sec = now * 0.001;
        for (let i = 0; i < stars.length; i++) {
            const s = stars[i];
            if (animate) {
                s.x += s.vx;
                s.y += s.vy;
                if (s.x < -2) s.x = width + 2;
                if (s.x > width + 2) s.x = -2;
                if (s.y > height + 2) s.y = -2;
            }
            const twinkle = animate ? (0.62 + 0.38 * Math.sin(sec * s.twinkleSpeed + s.phase)) : 1;
            const alpha = Math.min(1, s.baseAlpha * twinkle);

            if (s.glow) {
                const halo = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 3.6);
                halo.addColorStop(0, `rgba(${s.tint}, ${(alpha * 0.55).toFixed(3)})`);
                halo.addColorStop(1, `rgba(${s.tint}, 0)`);
                ctx.fillStyle = halo;
                ctx.beginPath();
                ctx.arc(s.x, s.y, s.r * 3.6, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.fillStyle = `rgba(${s.tint}, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fill();
        }

        if (animate) {
            if (!shootingStar && now >= nextShootAt) {
                spawnShootingStar(now);
            }
            if (shootingStar) {
                shootingStar.x += shootingStar.vx;
                shootingStar.y += shootingStar.vy;
                shootingStar.life++;
                const progress = shootingStar.life / shootingStar.maxLife;
                const alpha = Math.sin(progress * Math.PI) * 0.92;
                const mag = Math.hypot(shootingStar.vx, shootingStar.vy);
                const tailX = shootingStar.x - (shootingStar.vx / mag) * shootingStar.len;
                const tailY = shootingStar.y - (shootingStar.vy / mag) * shootingStar.len;

                const grad = ctx.createLinearGradient(tailX, tailY, shootingStar.x, shootingStar.y);
                grad.addColorStop(0, 'rgba(186,230,253,0)');
                grad.addColorStop(0.7, `rgba(186,230,253,${(alpha * 0.55).toFixed(3)})`);
                grad.addColorStop(1, `rgba(255,255,255,${alpha.toFixed(3)})`);
                ctx.strokeStyle = grad;
                ctx.lineWidth = 1.9;
                ctx.beginPath();
                ctx.moveTo(tailX, tailY);
                ctx.lineTo(shootingStar.x, shootingStar.y);
                ctx.stroke();

                ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(shootingStar.x, shootingStar.y, 1.8, 0, Math.PI * 2);
                ctx.fill();

                if (shootingStar.life >= shootingStar.maxLife) shootingStar = null;
            }
        }
    }

    function loop(now) {
        if (!running) return;
        drawFrame(now, true);
        rafId = requestAnimationFrame(loop);
    }

    function shouldRun() {
        return !document.hidden && document.documentElement.classList.contains('dark');
    }

    function sync() {
        if (!canvas) return;
        const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const active = shouldRun();
        if (!active) {
            running = false;
            if (rafId) {
                cancelAnimationFrame(rafId);
                rafId = null;
            }
            return;
        }
        if (reduced) {
            running = false;
            drawFrame(performance.now(), false);
            return;
        }
        if (!running) {
            running = true;
            if (!nextShootAt) nextShootAt = performance.now() + 3500 + Math.random() * 4500;
            rafId = requestAnimationFrame(loop);
        }
    }

    SSP.starfield = {
        init: function (canvasId) {
            canvas = document.getElementById(canvasId || 'starfield-canvas');
            if (!canvas) return;
            resize();
            window.addEventListener('resize', () => {
                resize();
                if (!running && document.documentElement.classList.contains('dark')) {
                    drawFrame(performance.now(), false);
                }
            });
            document.addEventListener('visibilitychange', sync);
            sync();
        },
        sync
    };
})(window);
