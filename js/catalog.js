/* Simple Sky Planner — Telescopes & Expanded Deep-Sky Catalog (Messier + top NGC/IC) */
(function (global) {
    'use strict';

    const SSP = (global.SSP = global.SSP || {});

    SSP.TELESCOPES = [
        { id: 'dwarf_mini',   brand: 'dwarf',   altAzMaxExp: 15, name: 'Dwarf Mini',      focal: 30, fovW: 2.13, fovH: 1.20, filter: 'none' },
        { id: 'dwarf_2',      brand: 'dwarf',   altAzMaxExp: 15, name: 'Dwarf II',        focal: 24, fovW: 3.19, fovH: 1.79, filter: 'none' },
        { id: 'dwarf_3',      brand: 'dwarf',   altAzMaxExp: 15, name: 'Dwarf 3',         focal: 35, fovW: 2.93, fovH: 1.65, filter: 'duoband' },
        { id: 'dwarf_draco',  brand: 'dwarf',   altAzMaxExp: 15, name: 'Dwarf Draco',     focal: 90, fovW: 1.65, fovH: 1.24, filter: 'duoband' },
        { id: 'seestar_s30',  brand: 'seestar', altAzMaxExp: 10, name: 'Seestar S30',     focal: 30, fovW: 2.13, fovH: 1.20, filter: 'lp' },
        { id: 'seestar_s30p', brand: 'seestar', altAzMaxExp: 10, name: 'Seestar S30 Pro', focal: 30, fovW: 3.99, fovH: 2.24, filter: 'duoband' },
        { id: 'seestar_s50',  brand: 'seestar',    altAzMaxExp: 10, name: 'Seestar S50',          focal: 50,  fovW: 1.28, fovH: 0.72, filter: 'lp' },
        { id: 'seestar_s50p', brand: 'seestar',    altAzMaxExp: 10, name: 'Seestar S50 Pro',      focal: 50,  fovW: 1.28, fovH: 0.72, filter: 'lp' },
        { id: 'vespera_2',    brand: 'vaonis',     altAzMaxExp: 10, name: 'Vaonis Vespera II',    focal: 250, fovW: 2.50, fovH: 1.40, filter: 'duoband' },
        { id: 'vespera_pro',  brand: 'vaonis',     altAzMaxExp: 10, name: 'Vaonis Vespera Pro',   focal: 250, fovW: 1.60, fovH: 1.60, filter: 'duoband' },
        { id: 'evscope_2',    brand: 'unistellar', altAzMaxExp: 10, name: 'Unistellar eVscope 2', focal: 450, fovW: 0.78, fovH: 0.57, filter: 'none' },
        { id: 'odyssey',      brand: 'unistellar', altAzMaxExp: 10, name: 'Unistellar Odyssey',   focal: 320, fovW: 0.75, fovH: 0.56, filter: 'none' },
        { id: 'origin',       brand: 'celestron',  altAzMaxExp: 15, name: 'Celestron Origin',     focal: 335, fovW: 1.27, fovH: 0.85, filter: 'none' }
    ];

    SSP.getActiveScope = function (scopeId, customScope) {
        if (scopeId === 'custom' && customScope && customScope.fovW > 0 && customScope.fovH > 0) {
            return {
                id: 'custom',
                brand: 'custom',
                altAzMaxExp: 15,
                name: customScope.name || 'Custom',
                focal: customScope.focal || 0,
                fovW: Number(customScope.fovW),
                fovH: Number(customScope.fovH),
                filter: customScope.filter || 'none',
                isCustom: true
            };
        }
        return SSP.TELESCOPES.find((s) => s.id === scopeId) || SSP.TELESCOPES[0];
    };

    /*
     * Compact J2000 catalog rows:
     * [id, nameEs, nameEn, type, shape, raHours, decDeg, mag, sizeW_arcmin, sizeH_arcmin, isFaint, exp, frames, gain, noteEs, noteEn, stellariumId, wikiEs, wikiEn]
     * Note: M81+M82 are grouped as M81_82 and M65+M66 as M65_66 so iconic pairs appear together cleanly.
     */
    const RAW_TARGETS = [
        // --- MARQUEE & MESSIER (M1–M110) ---
        ['M1', 'Nebulosa del Cangrejo', 'Crab Nebula', 'nebula', 'nebula_diffuse', 5.575, 22.01, 8.4, 6, 4, false, '20s', '120 - 180', 'Alta (90)', 'Remanente de supernova compacto y brillante.', 'Compact, bright supernova remnant.', 'M1', 'Nebulosa_del_Cangrejo', 'Crab_Nebula'],
        ['M2', 'Cúmulo M2', 'M2 Globular Cluster', 'cluster', 'globular', 21.558, -0.82, 6.5, 16, 16, false, '15s', '60 - 100', 'Baja (60)'],
        ['M3', 'Cúmulo M3', 'M3 Globular Cluster', 'cluster', 'globular', 13.703, 28.38, 6.2, 18, 18, false, '15s', '60 - 100', 'Baja (60)'],
        ['M4', 'Cúmulo M4', 'M4 Globular Cluster', 'cluster', 'globular', 16.393, -26.53, 5.6, 36, 36, false, '15s', '80 - 120', 'Baja (60)'],
        ['M5', 'Cúmulo M5', 'M5 Globular Cluster', 'cluster', 'globular', 15.310, 2.08, 5.6, 23, 23, false, '15s', '60 - 100', 'Baja (60)'],
        ['M6', 'Cúmulo de la Mariposa', 'Butterfly Cluster', 'cluster', 'cluster_open', 17.669, -32.22, 4.2, 25, 25, false, '15s', '60 - 90', 'Baja (60)'],
        ['M7', 'Cúmulo de Ptolomeo', 'Ptolemy Cluster', 'cluster', 'cluster_open', 17.898, -34.80, 3.3, 80, 80, false, '15s', '60 - 90', 'Baja (60)'],
        ['M8', 'Nebulosa de la Laguna', 'Lagoon Nebula', 'nebula', 'nebula_pair', 18.063, -24.39, 6.0, 90, 40, false, '20s', '150 - 200', 'Media-Alta (90)', 'Muy brillante junto a la Trífida; vigila el horizonte Sur.', 'Very bright alongside Trifid; watch southern horizon clearance.', 'M8', 'Nebulosa_de_la_Laguna', 'Lagoon_Nebula'],
        ['M9', 'Cúmulo M9', 'M9 Globular Cluster', 'cluster', 'globular', 17.320, -18.52, 7.7, 12, 12, false, '15s', '80 - 120', 'Media (80)'],
        ['M10', 'Cúmulo M10', 'M10 Globular Cluster', 'cluster', 'globular', 16.952, -4.10, 6.6, 20, 20, false, '15s', '80 - 120', 'Baja (60)'],
        ['M11', 'Cúmulo del Pato Salvaje', 'Wild Duck Cluster', 'cluster', 'cluster_open', 18.851, -6.27, 5.8, 14, 14, false, '15s', '60 - 100', 'Baja (60)'],
        ['M12', 'Cúmulo M12', 'M12 Globular Cluster', 'cluster', 'globular', 16.787, -1.95, 6.7, 16, 16, false, '15s', '80 - 120', 'Baja (60)'],
        ['M13', 'Cúmulo de Hércules', 'Hercules Cluster', 'cluster', 'globular', 16.695, 36.46, 5.8, 20, 20, false, '15s', '80 - 120', 'Baja (60)', 'Cúmulo globular compacto: resuelve estrellas en pocos minutos.', 'Compact globular cluster: resolves core stars quickly.', 'M13', 'Gran_cúmulo_de_Hércules', 'Messier_13'],
        ['M14', 'Cúmulo M14', 'M14 Globular Cluster', 'cluster', 'globular', 17.627, -3.25, 7.6, 11, 11, false, '15s', '80 - 120', 'Media (80)'],
        ['M15', 'Cúmulo de Pegaso', 'Great Pegasus Cluster', 'cluster', 'globular', 21.499, 12.17, 6.2, 18, 18, false, '15s', '80 - 120', 'Baja (60)'],
        ['M16', 'Nebulosa del Águila', 'Eagle Nebula', 'nebula', 'nebula_diffuse', 18.313, -13.78, 6.0, 35, 28, false, '30s', '160 - 220', 'Alta (100)', 'Contiene los Pilares de la Creación en el centro.', 'Hosts the Pillars of Creation near its core.', 'M16', 'Nebulosa_del_Águila', 'Eagle_Nebula'],
        ['M17', 'Nebulosa Omega', 'Omega / Swan Nebula', 'nebula', 'nebula_bright', 18.346, -16.18, 6.0, 40, 30, false, '20s', '140 - 180', 'Media (80)', 'Muy brillante y contrastada en la Vía Láctea sur.', 'Very bright and high-contrast southern Milky Way nebula.', 'M17', 'Nebulosa_Omega', 'Omega_Nebula'],
        ['M18', 'Cúmulo del Cisne Negro', 'Black Swan Cluster', 'cluster', 'cluster_open', 18.332, -17.13, 6.9, 9, 9, false, '15s', '60 - 90', 'Baja (60)'],
        ['M19', 'Cúmulo M19', 'M19 Globular Cluster', 'cluster', 'globular', 17.044, -26.27, 6.8, 17, 17, false, '15s', '80 - 120', 'Media (80)'],
        ['M20', 'Nebulosa Trífida', 'Trifid Nebula', 'nebula', 'nebula_bright', 18.040, -23.03, 6.3, 28, 28, false, '20s', '140 - 200', 'Media-Alta (90)', 'Contraste precioso entre emisión roja y reflexión azul.', 'Gorgeous contrast between red emission and blue reflection dust.', 'M20', 'Nebulosa_Trífida', 'Trifid_Nebula'],
        ['M21', 'Cúmulo M21', 'M21 Open Cluster', 'cluster', 'cluster_open', 18.077, -22.50, 5.9, 13, 13, false, '15s', '60 - 90', 'Baja (60)'],
        ['M22', 'Cúmulo de Sagitario', 'Sagittarius Cluster', 'cluster', 'globular', 18.607, -23.90, 5.1, 32, 32, false, '15s', '80 - 120', 'Baja (60)'],
        ['M23', 'Cúmulo M23', 'M23 Open Cluster', 'cluster', 'cluster_open', 17.949, -18.99, 5.5, 27, 27, false, '15s', '60 - 90', 'Baja (60)'],
        ['M24', 'Nube Estelar de Sagitario', 'Sagittarius Star Cloud', 'milkyway', 'milkyway_core', 18.282, -18.48, 4.6, 90, 45, false, '15s', '100 - 160', 'Media (80)', 'Espectacular campo riquísimo de estrellas en Sagitario.', 'Dense, dazzling starfield in Sagittarius.', 'M24', 'Pequeña_Nube_Estelar_de_Sagitario', 'Small_Sagittarius_Star_Cloud'],
        ['M25', 'Cúmulo M25', 'M25 Open Cluster', 'cluster', 'cluster_open', 18.528, -19.12, 4.6, 32, 32, false, '15s', '60 - 90', 'Baja (60)'],
        ['M26', 'Cúmulo M26', 'M26 Open Cluster', 'cluster', 'cluster_open', 18.754, -9.38, 8.0, 15, 15, false, '15s', '60 - 90', 'Baja (60)'],
        ['M27', 'Nebulosa Dumbbell', 'Dumbbell Nebula', 'nebula', 'planetary_dumbbell', 19.993, 22.72, 7.5, 15, 12, false, '20s', '120 - 160', 'Media (80)', 'Nebulosa planetaria brillante, ideal para ventanas cortas.', 'Bright planetary nebula, great for shorter windows.', 'M27', 'Nebulosa_Dumbbell', 'Dumbbell_Nebula'],
        ['M28', 'Cúmulo M28', 'M28 Globular Cluster', 'cluster', 'globular', 18.409, -24.87, 6.8, 11, 11, false, '15s', '80 - 120', 'Media (80)'],
        ['M29', 'Torre de Enfriamiento', 'Cooling Tower Cluster', 'cluster', 'cluster_open', 20.399, 38.52, 6.6, 7, 7, false, '15s', '60 - 90', 'Baja (60)'],
        ['M30', 'Cúmulo M30', 'M30 Globular Cluster', 'cluster', 'globular', 21.673, -23.18, 7.2, 12, 12, false, '15s', '80 - 120', 'Media (80)'],
        ['M31', 'Galaxia de Andrómeda', 'Andromeda Galaxy', 'galaxy', 'spiral_large', 0.712, 41.27, 3.4, 178, 63, false, '15s', '150 - 200', 'Media (80)', 'Núcleo muy brillante: usa 15s para no saturar el centro.', 'Bright core: keep subs around 15s to preserve core detail.', 'M31', 'Galaxia_de_Andrómeda', 'Andromeda_Galaxy'],
        ['M32', 'Galaxia M32', 'M32 Dwarf Galaxy', 'galaxy', 'spiral_small', 0.712, 40.87, 8.1, 9, 7, false, '20s', '100 - 150', 'Media (80)'],
        ['M33', 'Galaxia del Triángulo', 'Triangulum Galaxy', 'galaxy', 'spiral_face', 1.564, 30.66, 5.7, 73, 45, true, '30s', '200 - 260', 'Media-Alta (90)', 'Bajo brillo superficial; brilla en noches despejadas con poca Luna.', 'Low surface brightness; shines on clear low-moon nights.', 'M33', 'Galaxia_del_Triángulo', 'Triangulum_Galaxy'],
        ['M34', 'Cúmulo Espiral', 'Spiral Cluster', 'cluster', 'cluster_open', 2.701, 42.76, 5.2, 35, 35, false, '15s', '60 - 90', 'Baja (60)'],
        ['M35', 'Cúmulo M35', 'M35 Open Cluster', 'cluster', 'cluster_open', 6.148, 24.34, 5.1, 28, 28, false, '15s', '60 - 100', 'Baja (60)'],
        ['M36', 'Cúmulo Molinete', 'Pinwheel Cluster', 'cluster', 'cluster_open', 5.605, 34.14, 6.0, 12, 12, false, '15s', '60 - 90', 'Baja (60)'],
        ['M37', 'Cúmulo M37', 'M37 Open Cluster', 'cluster', 'cluster_open', 5.873, 32.55, 5.6, 24, 24, false, '15s', '60 - 100', 'Baja (60)'],
        ['M38', 'Cúmulo Estrella de Mar', 'Starfish Cluster', 'cluster', 'cluster_open', 5.478, 35.85, 6.4, 21, 21, false, '15s', '60 - 100', 'Baja (60)'],
        ['M39', 'Cúmulo M39', 'M39 Open Cluster', 'cluster', 'cluster_open', 21.530, 48.43, 4.6, 32, 32, false, '15s', '60 - 90', 'Baja (60)'],
        ['M41', 'Cúmulo de la Pequeña Colmena', 'Little Beehive Cluster', 'cluster', 'cluster_open', 6.767, -20.75, 4.5, 38, 38, false, '15s', '60 - 90', 'Baja (60)'],
        ['M42', 'Nebulosa de Orión', 'Orion Nebula', 'nebula', 'nebula_bright', 5.588, -5.39, 4.0, 85, 60, false, '15s', '120 - 180', 'Baja (60)', 'Gran rango dinámico; 15s conserva el Trapecio sin quemarlo.', 'High dynamic range; 15s preserves the Trapezium core.', 'M42', 'Nebulosa_de_Orión', 'Orion_Nebula'],
        ['M43', 'Nebulosa De Mairan', "De Mairan's Nebula", 'nebula', 'nebula_bright', 5.592, -5.27, 9.0, 20, 15, false, '15s', '100 - 150', 'Media (70)'],
        ['M44', 'El Pesebre', 'Beehive Cluster', 'cluster', 'cluster_open', 8.670, 19.67, 3.1, 95, 95, false, '15s', '60 - 90', 'Baja (60)'],
        ['M45', 'Las Pléyades', 'The Pleiades', 'cluster', 'cluster_nebulous', 3.790, 24.12, 1.6, 110, 110, false, '15s', '120 - 180', 'Media (80)', 'Encaja genial; acumula tomas para sacar el polvo azul de reflexión.', 'Fits great; stack more subs to bring out faint blue reflection dust.', 'M45', 'Pléyades_(astronomía)', 'Pleiades'],
        ['M46', 'Cúmulo M46', 'M46 Open Cluster', 'cluster', 'cluster_open', 7.697, -14.81, 6.1, 27, 27, false, '15s', '80 - 120', 'Baja (60)', 'Incluye la pequeña nebulosa planetaria NGC 2438 dentro.', 'Contains the tiny planetary nebula NGC 2438 inside.', 'M46', 'Cúmulo_abierto_M46', 'Messier_46'],
        ['M47', 'Cúmulo M47', 'M47 Open Cluster', 'cluster', 'cluster_open', 7.610, -14.48, 4.4, 30, 30, false, '15s', '60 - 90', 'Baja (60)'],
        ['M48', 'Cúmulo M48', 'M48 Open Cluster', 'cluster', 'cluster_open', 8.229, -5.75, 5.5, 54, 54, false, '15s', '60 - 90', 'Baja (60)'],
        ['M49', 'Galaxia M49', 'M49 Elliptical Galaxy', 'galaxy', 'spiral_small', 12.496, 8.00, 8.4, 10, 8, false, '30s', '120 - 180', 'Media-Alta (90)'],
        ['M50', 'Cúmulo del Corazón M50', 'Heart-Shaped Cluster', 'cluster', 'cluster_open', 7.047, -8.34, 5.9, 16, 16, false, '15s', '60 - 90', 'Baja (60)'],
        ['M51', 'Galaxia del Remolino', 'Whirlpool Galaxy', 'galaxy', 'spiral_small', 13.498, 47.20, 8.4, 14, 10, false, '30s', '180 - 240', 'Media-Alta (90)', 'Muestra claramente sus brazos espirales y su galaxia compañera.', 'Shows spiral arms clearly alongside its companion galaxy.', 'M51', 'Galaxia_del_Remolino', 'Whirlpool_Galaxy'],
        ['M52', 'Cúmulo M52', 'M52 Open Cluster', 'cluster', 'cluster_open', 23.403, 61.59, 6.9, 13, 13, false, '15s', '60 - 90', 'Baja (60)'],
        ['M53', 'Cúmulo M53', 'M53 Globular Cluster', 'cluster', 'globular', 13.215, 18.17, 7.6, 13, 13, false, '15s', '80 - 120', 'Media (80)'],
        ['M54', 'Cúmulo M54', 'M54 Globular Cluster', 'cluster', 'globular', 18.918, -30.48, 7.6, 12, 12, false, '15s', '80 - 120', 'Media (80)'],
        ['M55', 'Cúmulo M55', 'M55 Globular Cluster', 'cluster', 'globular', 19.667, -30.96, 6.3, 19, 19, false, '15s', '80 - 120', 'Baja (60)'],
        ['M56', 'Cúmulo M56', 'M56 Globular Cluster', 'cluster', 'globular', 19.277, 30.18, 8.3, 9, 9, false, '15s', '80 - 120', 'Media (80)'],
        ['M57', 'Nebulosa del Anillo', 'Ring Nebula', 'nebula', 'nebula_ring', 18.893, 33.03, 8.8, 3, 2, false, '20s', '120 - 180', 'Media (80)', 'Diminuta pero muy brillante; perfecta para focal larga.', 'Tiny yet super bright; shines on longer focal lengths.', 'M57', 'Nebulosa_del_Anillo', 'Ring_Nebula'],
        ['M58', 'Galaxia M58', 'M58 Barred Spiral', 'galaxy', 'spiral_small', 12.629, 11.82, 9.7, 6, 5, true, '30s', '160 - 220', 'Alta (100)'],
        ['M59', 'Galaxia M59', 'M59 Elliptical Galaxy', 'galaxy', 'spiral_small', 12.701, 11.65, 9.6, 5, 4, true, '30s', '140 - 200', 'Alta (100)'],
        ['M60', 'Galaxia M60', 'M60 Elliptical Galaxy', 'galaxy', 'spiral_small', 12.728, 11.55, 8.8, 7, 6, false, '30s', '140 - 200', 'Media-Alta (90)'],
        ['M61', 'Galaxia M61', 'Swelling Spiral Galaxy', 'galaxy', 'spiral_face', 12.365, 4.47, 9.7, 7, 6, true, '30s', '180 - 240', 'Alta (100)'],
        ['M62', 'Cúmulo M62', 'M62 Globular Cluster', 'cluster', 'globular', 17.020, -30.11, 6.5, 15, 15, false, '15s', '80 - 120', 'Media (80)'],
        ['M63', 'Galaxia del Girasol', 'Sunflower Galaxy', 'galaxy', 'spiral_small', 13.264, 42.03, 8.6, 13, 7, false, '30s', '160 - 220', 'Media-Alta (90)'],
        ['M64', 'Galaxia del Ojo Negro', 'Black Eye Galaxy', 'galaxy', 'spiral_small', 12.946, 21.68, 8.5, 10, 5, false, '30s', '160 - 220', 'Media-Alta (90)'],
        ['M65_66', 'Triplete de Leo', 'Leo Triplet', 'galaxy', 'galaxy_pair', 11.335, 13.09, 8.9, 40, 35, true, '30s', '200 - 260', 'Alta (100)', 'Tres galaxias espirales juntas en el mismo encuadre.', 'Three spiral galaxies framed together in one shot.', 'M66', 'Triplete_de_Leo', 'Leo_Triplet'],
        ['M67', 'Cúmulo Cobra Real', 'King Cobra Cluster', 'cluster', 'cluster_open', 8.856, 11.82, 6.1, 30, 30, false, '15s', '60 - 100', 'Baja (60)'],
        ['M68', 'Cúmulo M68', 'M68 Globular Cluster', 'cluster', 'globular', 12.658, -26.74, 7.8, 11, 11, false, '15s', '80 - 120', 'Media (80)'],
        ['M69', 'Cúmulo M69', 'M69 Globular Cluster', 'cluster', 'globular', 18.523, -32.35, 7.6, 10, 10, false, '15s', '80 - 120', 'Media (80)'],
        ['M70', 'Cúmulo M70', 'M70 Globular Cluster', 'cluster', 'globular', 18.720, -32.29, 7.9, 8, 8, false, '15s', '80 - 120', 'Media (80)'],
        ['M71', 'Cúmulo M71', 'M71 Globular Cluster', 'cluster', 'globular', 19.896, 18.78, 8.2, 7, 7, false, '15s', '80 - 120', 'Media (80)'],
        ['M72', 'Cúmulo M72', 'M72 Globular Cluster', 'cluster', 'globular', 20.891, -12.54, 9.3, 7, 7, true, '20s', '100 - 140', 'Media-Alta (90)'],
        ['M74', 'Galaxia Fantasma', 'Phantom Galaxy', 'galaxy', 'spiral_face', 1.612, 15.78, 9.4, 11, 10, true, '30s', '200 - 260', 'Alta (100)'],
        ['M75', 'Cúmulo M75', 'M75 Globular Cluster', 'cluster', 'globular', 20.101, -21.92, 8.5, 7, 7, false, '15s', '80 - 120', 'Media (80)'],
        ['M76', 'Pequeña Dumbbell', 'Little Dumbbell Nebula', 'nebula', 'planetary_dumbbell', 1.705, 51.58, 10.1, 3, 2, true, '30s', '160 - 220', 'Alta (100)'],
        ['M77', 'Galaxia del Calamar', 'Cetus A / Squid Galaxy', 'galaxy', 'spiral_face', 2.711, -0.01, 8.9, 7, 6, false, '30s', '140 - 200', 'Media-Alta (90)'],
        ['M78', 'Nebulosa M78', 'M78 Reflection Nebula', 'nebula', 'nebula_diffuse', 5.779, 0.08, 8.3, 8, 6, true, '30s', '180 - 240', 'Alta (100)'],
        ['M79', 'Cúmulo M79', 'M79 Globular Cluster', 'cluster', 'globular', 5.403, -24.52, 7.7, 10, 10, false, '15s', '80 - 120', 'Media (80)'],
        ['M80', 'Cúmulo M80', 'M80 Globular Cluster', 'cluster', 'globular', 16.284, -22.98, 7.3, 10, 10, false, '15s', '80 - 120', 'Media (80)'],
        ['M81_82', 'Bode y el Cigarro', 'Bode & Cigar Galaxies', 'galaxy', 'galaxy_pair', 9.926, 69.07, 6.9, 55, 38, false, '30s', '180 - 220', 'Media-Alta (90)', 'Ambas galaxias caben cómodamente juntas en el mismo encuadre.', 'Both galaxies fit comfortably in the exact same frame.', 'M81', 'Galaxia_de_Bode', 'Messier_81'],
        ['M83', 'Molinillo Austral', 'Southern Pinwheel Galaxy', 'galaxy', 'spiral_face', 13.617, -29.87, 7.6, 13, 12, false, '30s', '180 - 240', 'Alta (100)'],
        ['M84', 'Galaxia M84', 'M84 (Markarian Chain)', 'galaxy', 'galaxy_pair', 12.418, 12.89, 9.1, 6, 5, true, '30s', '180 - 240', 'Alta (100)'],
        ['M85', 'Galaxia M85', 'M85 Lenticular Galaxy', 'galaxy', 'spiral_small', 12.423, 18.19, 9.1, 7, 6, true, '30s', '160 - 220', 'Alta (100)'],
        ['M86', 'Cadena de Markarian', "Markarian's Chain (M86)", 'galaxy', 'galaxy_pair', 12.437, 12.95, 8.9, 9, 6, true, '30s', '200 - 260', 'Alta (100)', 'Corazón de la Cadena de Markarian: muchas galaxias en un solo plano.', 'Core of Markarian’s Chain: dozens of galaxies in one field.', 'M86', 'Cadena_de_Markarian', 'Markarian%27s_Chain'],
        ['M87', 'Galaxia M87 (Virgo A)', 'Virgo A (M87)', 'galaxy', 'spiral_small', 12.514, 12.39, 8.6, 8, 7, false, '30s', '160 - 220', 'Media-Alta (90)'],
        ['M88', 'Galaxia M88', 'M88 Spiral Galaxy', 'galaxy', 'spiral_small', 12.533, 14.42, 9.6, 7, 4, true, '30s', '160 - 220', 'Alta (100)'],
        ['M89', 'Galaxia M89', 'M89 Elliptical Galaxy', 'galaxy', 'spiral_small', 12.594, 12.56, 9.8, 5, 5, true, '30s', '140 - 200', 'Alta (100)'],
        ['M90', 'Galaxia M90', 'M90 Spiral Galaxy', 'galaxy', 'spiral_small', 12.614, 13.16, 9.5, 10, 4, true, '30s', '160 - 220', 'Alta (100)'],
        ['M91', 'Galaxia M91', 'M91 Barred Spiral', 'galaxy', 'spiral_small', 12.591, 14.50, 10.2, 5, 4, true, '30s', '180 - 240', 'Alta (100)'],
        ['M92', 'Cúmulo M92', 'M92 Globular Cluster', 'cluster', 'globular', 17.285, 43.14, 6.4, 14, 14, false, '15s', '80 - 120', 'Baja (60)'],
        ['M93', 'Cúmulo M93', 'M93 Open Cluster', 'cluster', 'cluster_open', 7.743, -23.86, 6.0, 22, 22, false, '15s', '60 - 90', 'Baja (60)'],
        ['M94', 'Ojo de Cocodrilo', "Croc's Eye Galaxy", 'galaxy', 'spiral_face', 12.848, 41.12, 8.2, 11, 9, false, '20s', '140 - 200', 'Media-Alta (90)'],
        ['M95', 'Galaxia M95', 'M95 Barred Spiral', 'galaxy', 'spiral_small', 10.733, 11.70, 9.7, 7, 5, true, '30s', '180 - 240', 'Alta (100)'],
        ['M96', 'Galaxia M96', 'M96 Spiral Galaxy', 'galaxy', 'spiral_small', 10.780, 11.82, 9.3, 8, 5, true, '30s', '180 - 240', 'Alta (100)'],
        ['M97', 'Nebulosa del Búho', 'Owl Nebula', 'nebula', 'nebula_ring', 11.247, 55.02, 9.9, 4, 4, true, '30s', '160 - 220', 'Alta (100)'],
        ['M98', 'Galaxia M98', 'M98 Edge-On Spiral', 'galaxy', 'spiral_small', 12.230, 14.90, 10.1, 10, 3, true, '30s', '180 - 240', 'Alta (100)'],
        ['M99', 'Galaxia Molinillo de Coma', 'Coma Pinwheel', 'galaxy', 'spiral_face', 12.314, 14.42, 9.9, 5, 5, true, '30s', '180 - 240', 'Alta (100)'],
        ['M100', 'Galaxia M100', 'M100 Grand Design Spiral', 'galaxy', 'spiral_face', 12.382, 15.82, 9.4, 7, 6, true, '30s', '180 - 240', 'Alta (100)'],
        ['M101', 'Galaxia del Molinete', 'Pinwheel Galaxy', 'galaxy', 'spiral_face', 14.054, 54.35, 7.9, 29, 27, true, '30s', '200 - 260', 'Alta (100)', 'Espiral preciosa de frente; agradece noches sin Luna.', 'Stunning face-on spiral; loves moonless skies.', 'M101', 'Galaxia_del_Molinete', 'Pinwheel_Galaxy'],
        ['M102', 'Galaxia del Huso', 'Spindle Galaxy', 'galaxy', 'spiral_small', 15.108, 55.76, 9.9, 7, 3, true, '30s', '160 - 220', 'Alta (100)'],
        ['M103', 'Cúmulo M103', 'M103 Open Cluster', 'cluster', 'cluster_open', 1.554, 60.66, 7.4, 6, 6, false, '15s', '60 - 90', 'Baja (60)'],
        ['M104', 'Galaxia del Sombrero', 'Sombrero Galaxy', 'galaxy', 'spiral_small', 12.667, -11.62, 8.0, 9, 4, false, '20s', '140 - 200', 'Media-Alta (90)', 'Icónica banda de polvo oscuro cortando un bulbo brillante.', 'Iconic dark dust lane cutting across a bright bulge.', 'M104', 'Galaxia_del_Sombrero', 'Sombrero_Galaxy'],
        ['M105', 'Galaxia M105', 'M105 Elliptical Galaxy', 'galaxy', 'spiral_small', 10.797, 12.58, 9.3, 5, 5, true, '30s', '140 - 200', 'Alta (100)'],
        ['M106', 'Galaxia M106', 'M106 Spiral Galaxy', 'galaxy', 'spiral_large', 12.316, 47.30, 8.4, 19, 7, false, '30s', '180 - 240', 'Media-Alta (90)'],
        ['M107', 'Cúmulo M107', 'M107 Globular Cluster', 'cluster', 'globular', 16.542, -13.05, 7.9, 13, 13, false, '15s', '80 - 120', 'Media (80)'],
        ['M108', 'Tabla de Surf', 'Surfboard Galaxy', 'galaxy', 'spiral_small', 11.192, 55.67, 10.0, 9, 2, true, '30s', '180 - 240', 'Alta (100)'],
        ['M109', 'Galaxia M109', 'M109 Barred Spiral', 'galaxy', 'spiral_small', 11.960, 53.37, 9.8, 8, 5, true, '30s', '180 - 240', 'Alta (100)'],
        ['M110', 'Galaxia M110', 'M110 Dwarf Elliptical', 'galaxy', 'spiral_small', 0.673, 41.69, 8.1, 22, 11, false, '20s', '120 - 180', 'Media (80)'],

        // --- PREMIER SMART-TELESCOPE NGC / IC / CALDWELL / MILKY WAY ---
        ['SGR_CORE', 'Centro de la Vía Láctea', 'Galactic Center (Milky Way Core)', 'milkyway', 'milkyway_core', 17.761, -29.01, 4.5, 125, 70, false, '15s – 30s', '150 - 200', 'Media (80)', 'Nubes estelares de Sagitario; requiere horizonte Sur despejado.', 'Sagittarius star clouds; requires a clear southern horizon.', 'Sgr A*', 'Centro_galáctico', 'Galactic_Center'],
        ['NGC2237', 'Nebulosa Roseta', 'Rosette Nebula', 'nebula', 'nebula_ring', 6.532, 4.95, 4.8, 80, 80, true, '30s', '200 - 260', 'Alta (100)', 'Nebulosa extensa de emisión; ideal con filtro Duo-Band.', 'Extended emission nebula; thrives with a Duo-Band filter.', 'NGC 2237', 'Nebulosa_Roseta', 'Rosette_Nebula'],
        ['IC1805', 'Nebulosa del Corazón', 'Heart Nebula', 'nebula', 'nebula_diffuse', 2.545, 61.45, 6.5, 120, 100, true, '30s', '220 - 300', 'Alta (100)', 'Objeto extenso y tenue: ideal en noches largas y oscuras.', 'Large and faint: great on long dark nights.', 'IC 1805', 'Nebulosa_del_Corazón', 'Heart_Nebula'],
        ['IC1848', 'Nebulosa del Alma', 'Soul Nebula', 'nebula', 'nebula_diffuse', 2.860, 60.43, 6.5, 110, 75, true, '30s', '220 - 300', 'Alta (100)', 'Compañera de la Corazón; requiere integración larga.', 'Partner to Heart Nebula; loves long integration.', 'IC 1848', 'Nebulosa_del_Alma', 'Westerhout_5'],
        ['NGC7000', 'Nebulosa Norteamérica', 'North America Nebula', 'nebula', 'nebula_diffuse', 20.980, 44.33, 4.0, 120, 100, true, '30s', '180 - 240', 'Alta (100)', 'Centra en el "Muro del Cisne" para máximo contraste.', 'Center on the Cygnus Wall for strongest contrast.', 'NGC 7000', 'Nebulosa_Norteamérica', 'North_America_Nebula'],
        ['IC5070', 'Nebulosa del Pelícano', 'Pelican Nebula', 'nebula', 'nebula_diffuse', 20.847, 44.35, 8.0, 60, 50, true, '30s', '200 - 260', 'Alta (100)'],
        ['NGC6960', 'Nebulosa del Velo Oeste', 'Western Veil Nebula', 'nebula', 'nebula_arc', 20.761, 30.71, 7.0, 70, 25, true, '30s', '220 - 280', 'Alta (100)', 'Filamentos de supernova delicados; brilla con Duo-Band.', 'Delicate supernova filaments; pops with Duo-Band.', 'NGC 6960', 'Nebulosa_del_Velo', 'Veil_Nebula'],
        ['NGC6992', 'Nebulosa del Velo Este', 'Eastern Veil Nebula', 'nebula', 'nebula_arc', 20.940, 31.72, 7.0, 60, 30, true, '30s', '220 - 280', 'Alta (100)'],
        ['NGC1499', 'Nebulosa California', 'California Nebula', 'nebula', 'nebula_elongated', 4.053, 36.42, 6.0, 145, 40, true, '30s', '220 - 280', 'Alta (100)', 'Muy alargada: gira el encuadre según el eje ancho.', 'Very elongated: orient along the wide sensor axis.', 'NGC 1499', 'Nebulosa_California', 'California_Nebula'],
        ['IC434', 'Llama y Cabeza de Caballo', 'Flame & Horsehead', 'nebula', 'nebula_dark', 5.683, -2.45, 6.8, 60, 45, true, '30s', '200 - 260', 'Alta (100)', 'Alnitak brilla cerca; 30s equilibra nebulosa oscura y halo.', 'Bright star Alnitak nearby; 30s balances dark dust and glare.', 'IC 434', 'Nebulosa_Cabeza_de_Caballo', 'Horsehead_Nebula'],
        ['NGC2024', 'Nebulosa de la Llama', 'Flame Nebula', 'nebula', 'nebula_dark', 5.695, -1.85, 7.2, 30, 30, false, '20s', '140 - 200', 'Media-Alta (90)'],
        ['NGC1977', 'Hombre Corriendo', 'Running Man Nebula', 'nebula', 'nebula_diffuse', 5.590, -4.82, 7.0, 40, 25, true, '20s', '140 - 200', 'Media-Alta (90)'],
        ['NGC869', 'Doble Cúmulo de Perseo', 'Double Cluster', 'cluster', 'double_cluster', 2.333, 57.13, 3.7, 60, 35, false, '15s', '80 - 120', 'Baja (60)', 'Muy agradecido incluso con Luna parcial o sesiones cortas.', 'Forgiving showpiece even with moonlight or short windows.', 'NGC 869', 'Doble_cúmulo_de_Perseo', 'Double_Cluster'],
        ['NGC281', 'Nebulosa Pacman', 'Pacman Nebula', 'nebula', 'nebula_diffuse', 0.880, 56.62, 7.4, 35, 30, true, '30s', '180 - 240', 'Alta (100)'],
        ['IC1396', 'Trompa de Elefante', "Elephant's Trunk Nebula", 'nebula', 'nebula_diffuse', 21.651, 57.50, 3.5, 170, 140, true, '30s', '220 - 300', 'Alta (100)'],
        ['NGC7635', 'Nebulosa de la Burbuja', 'Bubble Nebula', 'nebula', 'nebula_ring', 23.346, 61.20, 10.0, 15, 12, true, '30s', '200 - 260', 'Alta (100)'],
        ['NGC6888', 'Nebulosa Medialuna', 'Crescent Nebula', 'nebula', 'nebula_arc', 20.201, 38.35, 7.4, 20, 14, true, '30s', '200 - 260', 'Alta (100)'],
        ['NGC7380', 'Nebulosa del Mago', 'Wizard Nebula', 'nebula', 'nebula_diffuse', 22.785, 58.13, 7.2, 25, 25, true, '30s', '200 - 260', 'Alta (100)'],
        ['IC405', 'Estrella Flameante', 'Flaming Star Nebula', 'nebula', 'nebula_diffuse', 5.270, 34.27, 6.0, 37, 25, true, '30s', '200 - 260', 'Alta (100)'],
        ['IC410', 'Nebulosa de los Renacuajos', 'Tadpoles Nebula', 'nebula', 'nebula_diffuse', 5.377, 33.50, 7.5, 40, 30, true, '30s', '200 - 260', 'Alta (100)'],
        ['IC443', 'Nebulosa de la Medusa', 'Jellyfish Nebula', 'nebula', 'nebula_arc', 6.282, 22.51, 12.0, 50, 40, true, '30s', '240 - 300', 'Alta (100)'],
        ['NGC2174', 'Cabeza de Mono', 'Monkey Head Nebula', 'nebula', 'nebula_diffuse', 6.162, 20.50, 6.8, 40, 30, true, '30s', '180 - 240', 'Alta (100)'],
        ['IC2177', 'Nebulosa de la Gaviota', 'Seagull Nebula', 'nebula', 'nebula_elongated', 7.072, -10.52, 7.5, 120, 40, true, '30s', '220 - 280', 'Alta (100)'],
        ['NGC2359', 'Casco de Thor', "Thor's Helmet", 'nebula', 'nebula_arc', 7.309, -13.21, 11.4, 10, 8, true, '30s', '200 - 260', 'Alta (100)'],
        ['NGC2264', 'Árbol de Navidad y Cono', 'Christmas Tree & Cone', 'nebula', 'cluster_nebulous', 6.683, 9.90, 3.9, 60, 35, true, '30s', '180 - 240', 'Alta (100)'],
        ['NGC7023', 'Nebulosa Iris', 'Iris Nebula', 'nebula', 'nebula_diffuse', 21.028, 68.16, 6.8, 18, 18, true, '30s', '200 - 260', 'Alta (100)'],
        ['IC5146', 'Nebulosa del Capullo', 'Cocoon Nebula', 'nebula', 'nebula_diffuse', 21.891, 47.27, 7.2, 12, 12, true, '30s', '180 - 240', 'Alta (100)'],
        ['IC1318', 'Región de Sadr (Mariposa)', 'Sadr Region (Gamma Cygni)', 'nebula', 'nebula_diffuse', 20.371, 40.25, 5.5, 90, 60, true, '30s', '180 - 240', 'Alta (100)'],
        ['NGC7293', 'Nebulosa Hélice', 'Helix Nebula', 'nebula', 'nebula_ring', 22.494, -20.84, 7.6, 25, 16, true, '30s', '180 - 240', 'Alta (100)'],
        ['NGC253', 'Galaxia del Escultor', 'Sculptor Galaxy', 'galaxy', 'spiral_large', 0.792, -25.29, 7.2, 28, 7, false, '20s', '160 - 220', 'Media-Alta (90)'],
        ['NGC4565', 'Galaxia de la Aguja', 'Needle Galaxy', 'galaxy', 'spiral_large', 12.606, 25.99, 9.6, 16, 2, true, '30s', '180 - 240', 'Alta (100)'],
        ['NGC4631', 'Galaxia de la Ballena', 'Whale Galaxy', 'galaxy', 'spiral_large', 12.702, 32.54, 9.2, 16, 3, true, '30s', '180 - 240', 'Alta (100)'],
        ['NGC6946', 'Galaxia Fuegos Artificiales', 'Fireworks Galaxy', 'galaxy', 'spiral_face', 20.581, 60.15, 9.6, 12, 10, true, '30s', '200 - 260', 'Alta (100)'],
        ['NGC891', 'Galaxia Astilla de Plata', 'Silver Sliver Galaxy', 'galaxy', 'spiral_small', 2.376, 42.35, 10.0, 14, 3, true, '30s', '180 - 240', 'Alta (100)'],
        ['NGC7331', 'Galaxia NGC 7331', 'Deer Lick Group (NGC 7331)', 'galaxy', 'spiral_small', 22.618, 34.42, 9.5, 11, 4, true, '30s', '180 - 240', 'Alta (100)'],
        ['NGC2403', 'Galaxia NGC 2403', 'Caldwell 7 (NGC 2403)', 'galaxy', 'spiral_face', 7.614, 65.60, 8.5, 22, 12, true, '30s', '180 - 240', 'Alta (100)'],
        ['NGC6543', 'Ojo de Gato', "Cat's Eye Nebula", 'nebula', 'nebula_ring', 17.976, 66.63, 8.1, 4, 3, false, '20s', '120 - 180', 'Media (80)'],
        ['NGC6826', 'Planetaria Parpadeante', 'Blinking Planetary', 'nebula', 'nebula_ring', 19.747, 50.52, 8.8, 3, 3, false, '20s', '120 - 160', 'Media (80)'],
        ['NGC3242', 'Fantasma de Júpiter', 'Ghost of Jupiter', 'nebula', 'nebula_ring', 10.413, -18.64, 7.8, 4, 3, false, '20s', '120 - 160', 'Media (80)'],
        ['NGC3372', 'Nebulosa de Carina', 'Carina Nebula', 'nebula', 'nebula_bright', 10.751, -59.87, 1.0, 120, 120, false, '20s', '140 - 200', 'Media (80)'],
        ['NGC2070', 'Nebulosa Tarántula', 'Tarantula Nebula', 'nebula', 'nebula_bright', 5.644, -69.10, 8.0, 40, 25, false, '20s', '140 - 200', 'Media (80)'],
        ['NGC5139', 'Omega Centauri', 'Omega Centauri', 'cluster', 'globular', 13.447, -47.48, 3.7, 55, 55, false, '15s', '80 - 120', 'Baja (60)'],
        ['NGC5128', 'Centaurus A', 'Centaurus A', 'galaxy', 'spiral_large', 13.425, -43.02, 6.8, 26, 20, false, '20s', '140 - 200', 'Media-Alta (90)'],
        ['NGC104', '47 Tucanae', '47 Tucanae', 'cluster', 'globular', 0.402, -72.08, 4.1, 50, 50, false, '15s', '80 - 120', 'Baja (60)'],
        ['IC2944', 'Pollo Corriendo', 'Running Chicken Nebula', 'nebula', 'nebula_diffuse', 11.610, -63.37, 4.5, 75, 50, true, '30s', '180 - 240', 'Alta (100)'],
        ['NGC6334', 'Pata de Gato', "Cat's Paw Nebula", 'nebula', 'nebula_diffuse', 17.343, -35.80, 5.5, 40, 30, true, '30s', '180 - 240', 'Alta (100)'],
        ['NGC6357', 'Nebulosa de la Langosta', 'Lobster Nebula', 'nebula', 'nebula_diffuse', 17.412, -34.20, 6.0, 60, 40, true, '30s', '180 - 240', 'Alta (100)'],
        ['NGC6188', 'Dragones Luchando', 'Fighting Dragons of Ara', 'nebula', 'nebula_diffuse', 16.667, -48.78, 7.0, 20, 12, true, '30s', '180 - 240', 'Alta (100)']
    ];

    function defaultNote(type, isFaint, es) {
        if (type === 'galaxy') {
            return es
                ? (isFaint ? 'Galaxia tenue: aprovecha cielos oscuros y varias horas de integración.' : 'Galaxia brillante: buena relación señal/ruido con tomas de 20–30s.')
                : (isFaint ? 'Faint galaxy: thrives under dark skies with longer integration.' : 'Bright galaxy: clean SNR with 20–30s subs.');
        }
        if (type === 'nebula') {
            return es
                ? (isFaint ? 'Nebulosa débil: agradece noches sin Luna o filtro Duo-Band.' : 'Nebulosa contrastada: buenos resultados incluso en ventanas medias.')
                : (isFaint ? 'Faint nebula: benefits from moonless skies or Duo-Band filter.' : 'High-contrast nebula: solid results even in medium windows.');
        }
        return es
            ? 'Cúmulo estelar: muy agradecido incluso con Luna parcial o sesiones breves.'
            : 'Star cluster: rewarding even under moonlight or short sessions.';
    }

    SSP.TARGET_CATALOG = RAW_TARGETS.map((r) => {
        const [id, name, nameEn, type, shape, ra, dec, mag, sizeW, sizeH, isFaint, exp, frames, gain, noteEs, noteEn, stellariumId, wikiEs, wikiEn] = r;
        return {
            id, name, nameEn, type, shape, ra, dec, mag, sizeW, sizeH, isFaint, exp, frames, gain,
            noteEs: noteEs || defaultNote(type, isFaint, true),
            noteEn: noteEn || defaultNote(type, isFaint, false),
            stellariumId: stellariumId || id.replace('_', ' '),
            wikiEs: wikiEs || name.replace(/\s+/g, '_'),
            wikiEn: wikiEn || nameEn.replace(/\s+/g, '_'),
            astrobinQ: id.replace('_', ' ')
        };
    });

    SSP.getTargetLinks = function (target, lang) {
        const isEs = lang === 'es';
        const stellariumQ = encodeURIComponent(target.stellariumId || target.id);
        const wikiPage = isEs ? (target.wikiEs || target.id) : (target.wikiEn || target.id);
        const wikiBase = isEs ? 'https://es.wikipedia.org/wiki/' : 'https://en.wikipedia.org/wiki/';
        const astrobinQ = encodeURIComponent(target.astrobinQ || target.id);
        return {
            stellarium: `https://stellarium-web.org/skysource/${stellariumQ}`,
            wikipedia: `${wikiBase}${encodeURIComponent(wikiPage).replace(/%2F/g, '/')}`,
            astrobin: `https://www.astrobin.com/search/?q=${astrobinQ}`
        };
    };

    /* --- 7 PLANETS (computed dynamically via astronomy-engine) --- */
    SSP.PLANETS = [
        { body: 'Mercury', id: 'PLANET_MERCURY', name: 'Mercurio', nameEn: 'Mercury', shape: 'planet_disc', color: '#cbd5e1', bright: true, isOuter: false, maxElongTrigger: 18, sizeW: 0.2, sizeH: 0.2, exp: '1/250s', frames: '50 - 100', gain: 'Baja (0)', noteEs: 'Muy bajo junto al horizonte: obsérvalo en el crepúsculo con horizonte E/O limpio.', noteEn: 'Very low near the horizon: observe during twilight with a clear E/W horizon.', wikiEs: 'Mercurio_(planeta)', wikiEn: 'Mercury_(planet)' },
        { body: 'Venus',   id: 'PLANET_VENUS',   name: 'Venus',    nameEn: 'Venus',   shape: 'planet_disc', color: '#fef9c3', bright: true, isOuter: false, maxElongTrigger: 42, sizeW: 0.5, sizeH: 0.5, exp: '1/500s', frames: '50 - 100', gain: 'Baja (0)', noteEs: 'Muy brillante; baja la exposición al mínimo para apreciar su fase.', noteEn: 'Blindingly bright; keep exposure minimal to capture its phase.', wikiEs: 'Venus_(planeta)', wikiEn: 'Venus' },
        { body: 'Mars',    id: 'PLANET_MARS',    name: 'Marte',    nameEn: 'Mars',    shape: 'planet_disc', color: '#f97316', bright: true, isOuter: true,  sizeW: 0.3, sizeH: 0.3, exp: '1/250s', frames: '80 - 150', gain: 'Baja (10)', noteEs: 'Disco pequeño rojizo; graba ráfaga/vídeo rápido para apilar mejores fotogramas.', noteEn: 'Small reddish disc; shoot burst/video for lucky imaging.', wikiEs: 'Marte_(planeta)', wikiEn: 'Mars' },
        { body: 'Jupiter', id: 'PLANET_JUPITER', name: 'Júpiter',  nameEn: 'Jupiter', shape: 'planet_jupiter', color: '#fde68a', bright: true, isOuter: true, sizeW: 0.8, sizeH: 0.8, exp: '1/125s', frames: '80 - 150', gain: 'Baja (10)', noteEs: 'Sube ligeramente la exposición si quieres destacar también sus 4 lunas galileanas.', noteEn: 'Bump exposure slightly to reveal its 4 Galilean moons alongside the disc.', wikiEs: 'Júpiter_(planeta)', wikiEn: 'Jupiter' },
        { body: 'Saturn',  id: 'PLANET_SATURN',  name: 'Saturno',  nameEn: 'Saturn',  shape: 'planet_saturn', color: '#fcd34d', bright: true, isOuter: true, sizeW: 0.7, sizeH: 0.4, exp: '1/60s', frames: '80 - 150', gain: 'Media (30)', noteEs: 'Objetivo favorito en modo vídeo/ráfaga; aprovecha momentos de calma atmosférica.', noteEn: 'Showpiece in burst/video mode; wait for steady seeing moments.', wikiEs: 'Saturno_(planeta)', wikiEn: 'Saturn' },
        { body: 'Uranus',  id: 'PLANET_URANUS',  name: 'Urano',    nameEn: 'Uranus',  shape: 'planet_disc', color: '#67e8f9', bright: false, isOuter: true, sizeW: 0.1, sizeH: 0.1, exp: '5s', frames: '30 - 60', gain: 'Media (60)', noteEs: 'Se ve como un puntito azulado pálido; usa una referencia de estrellas para identificarlo.', noteEn: 'Tiny pale cyan dot; confirm against nearby background stars.', wikiEs: 'Urano_(planeta)', wikiEn: 'Uranus' },
        { body: 'Neptune', id: 'PLANET_NEPTUNE', name: 'Neptuno',  nameEn: 'Neptune', shape: 'planet_disc', color: '#60a5fa', bright: false, isOuter: true, sizeW: 0.1, sizeH: 0.1, exp: '10s', frames: '40 - 60', gain: 'Alta (80)', noteEs: 'Tenue disco azulado (Mag ~7.8); requiere buena estabilidad y cielo oscuro.', noteEn: 'Faint blue dot (Mag ~7.8); needs steady seeing and dark skies.', wikiEs: 'Neptuno_(planeta)', wikiEn: 'Neptune' }
    ];

    /* --- 8 MAJOR ANNUAL METEOR SHOWERS --- */
    SSP.METEOR_SHOWERS = [
        { id: 'QUA', name: 'Cuadrántidas',   nameEn: 'Quadrantids',   month: 1,  peakDay: 3,  windowDays: 3, zhr: 80,  radiantRa: 15.33, radiantDec: 49.0 },
        { id: 'LYR', name: 'Líridas',        nameEn: 'Lyrids',        month: 4,  peakDay: 22, windowDays: 3, zhr: 18,  radiantRa: 18.07, radiantDec: 34.0 },
        { id: 'ETA', name: 'Eta Acuáridas',  nameEn: 'Eta Aquariids', month: 5,  peakDay: 6,  windowDays: 3, zhr: 50,  radiantRa: 22.53, radiantDec: -1.0 },
        { id: 'PER', name: 'Perseidas',      nameEn: 'Perseids',      month: 8,  peakDay: 12, windowDays: 4, zhr: 100, radiantRa: 3.07,  radiantDec: 58.0 },
        { id: 'ORI', name: 'Oriónidas',      nameEn: 'Orionids',      month: 10, peakDay: 21, windowDays: 3, zhr: 20,  radiantRa: 6.33,  radiantDec: 16.0 },
        { id: 'LEO', name: 'Leónidas',       nameEn: 'Leonids',       month: 11, peakDay: 17, windowDays: 3, zhr: 15,  radiantRa: 10.13, radiantDec: 22.0 },
        { id: 'GEM', name: 'Gemínidas',      nameEn: 'Geminids',      month: 12, peakDay: 14, windowDays: 4, zhr: 120, radiantRa: 7.47,  radiantDec: 33.0 },
        { id: 'URS', name: 'Úrsidas',        nameEn: 'Ursids',        month: 12, peakDay: 22, windowDays: 3, zhr: 10,  radiantRa: 14.47, radiantDec: 76.0 }
    ];

    /* --- NOTABLE COMETS (J2000 Keplerian elements — easy to add 1 line for new discoveries!) --- */
    SSP.COMETS = [
        { id: 'COMET_24P', name: '24P/Schaumasse', nameEn: '24P/Schaumasse', q: 1.204, e: 0.705, i: 11.73, om: 79.8, w: 58.2, tpISO: '2026-01-08T12:00:00Z', H: 8.5, G: 4.0, noteEs: 'Cometa periódico; usa tomas cortas (15–20s) para evitar estelas si se mueve rápido.', noteEn: 'Periodic comet; use shorter subs (15–20s) to keep the coma sharp.' },
        { id: 'COMET_C2024E1', name: 'C/2024 E1 (Wierzchos)', nameEn: 'C/2024 E1 (Wierzchos)', q: 0.566, e: 1.0001, i: 75.23, om: 108.0, w: 243.6, tpISO: '2026-01-20T18:00:00Z', H: 7.0, G: 4.0, noteEs: 'Cometa brillante cerca del perihelio; busca su coma verdosa con tomas de 15–30s.', noteEn: 'Bright comet near perihelion; look for a compact greenish coma in 15–30s subs.' },
        { id: 'COMET_12P', name: '12P/Pons-Brooks', nameEn: '12P/Pons-Brooks', q: 0.781, e: 0.955, i: 74.19, om: 255.85, w: 198.98, tpISO: '2024-04-21T07:00:00Z', H: 5.5, G: 3.5, noteEs: 'Cometa tipo Halley; solo visible cuando vuelve a acercarse al Sol.', noteEn: 'Halley-type comet; brightens when approaching perihelion.' },
        { id: 'COMET_C2023A3', name: 'C/2023 A3 (Tsuchinshan-ATLAS)', nameEn: 'C/2023 A3 (Tsuchinshan-ATLAS)', q: 0.391, e: 1.0001, i: 139.11, om: 21.56, w: 308.49, tpISO: '2024-09-27T17:00:00Z', H: 4.5, G: 3.5, noteEs: 'Gran cometa de 2024; se atenúa progresivamente al alejarse del Sol.', noteEn: 'Great comet of 2024; gradually dims as it recedes from the Sun.' },
        { id: 'COMET_C2024G3', name: 'C/2024 G3 (ATLAS)', nameEn: 'C/2024 G3 (ATLAS)', q: 0.094, e: 1.000, i: 116.84, om: 220.42, w: 108.15, tpISO: '2025-01-13T10:00:00Z', H: 5.2, G: 3.5, noteEs: 'Rasante solar; solo aparece en lista mientras mantiene magnitud < 11.5.', noteEn: 'Sun-skirting comet; shown only while brighter than mag 11.5.' }
    ];
})(window);
