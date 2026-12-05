/* HoverSpace – Kollisjonsmodul (solide øyer, trær, fyrtårn, øyliv, tårn, steinbuer, ringer og himmellegemer) */
(function () {
  "use strict";

  const CRAFT_RADIUS = 1.35;
  const RING_MAJOR_R = 4.8;
  const RING_TUBE_R = 0.42;
  const ARCH_MAJOR_R = 4.2;
  const ARCH_TUBE_R = 0.75;
  const BUMP_COOLDOWN_MS = 220;

  let lastBumpMs = 0;

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  function closestOnSegment2D(px, py, ax, ay, bx, by) {
    const abx = bx - ax;
    const aby = by - ay;
    const abLen2 = abx * abx + aby * aby;
    if (abLen2 < 1e-8) {
      return { x: ax, y: ay, d2: (px - ax) * (px - ax) + (py - ay) * (py - ay) };
    }
    const t = clamp(((px - ax) * abx + (py - ay) * aby) / abLen2, 0, 1);
    const qx = ax + t * abx;
    const qy = ay + t * aby;
    const dx = px - qx;
    const dy = py - qy;
    return { x: qx, y: qy, d2: dx * dx + dy * dy };
  }

  function applyResponse(craftPos, craftVel, nx, ny, nz, pen, state) {
    const nLen = Math.hypot(nx, ny, nz);
    if (nLen < 1e-6) return;
    nx /= nLen;
    ny /= nLen;
    nz /= nLen;

    craftPos.x += nx * pen;
    craftPos.y += ny * pen;
    craftPos.z += nz * pen;

    const vn = craftVel.x * nx + craftVel.y * ny + craftVel.z * nz;
    if (vn < 0) {
      const impact = -vn;
      if (impact > state.maxImpact) state.maxImpact = impact;

      // Myk luftpute-sprett ved fart, rolig glid ved lav kontaktfart
      const bounce = impact > 1.4 ? Math.max(impact * 0.28, 0.75) : 0;
      const vtX = craftVel.x - vn * nx;
      const vtY = craftVel.y - vn * ny;
      const vtZ = craftVel.z - vn * nz;
      const slideKeep = 0.88;

      craftVel.x = vtX * slideKeep + nx * bounce;
      craftVel.y = vtY * slideKeep + ny * bounce;
      craftVel.z = vtZ * slideKeep + nz * bounce;
    }

    state.hit = true;
  }

  /* Sammenhengende øykropp (toppsylinder + skrå klippekjegle uten intern skjøt) */
  function resolveIslandBody(craftPos, craftVel, cx, cy, cz, r, topH, midRatio, coneH, state) {
    const yTop = cy + topH * 0.5;
    const yMid = cy - topH * 0.5;
    const yBot = yMid - coneH;
    const rMid = r * midRatio;

    if (craftPos.y > yTop + CRAFT_RADIUS || craftPos.y < yBot - CRAFT_RADIUS) return;

    const dx = craftPos.x - cx;
    const dz = craftPos.z - cz;
    const rho = Math.hypot(dx, dz);
    if (rho > r + CRAFT_RADIUS) return;

    const y = craftPos.y;
    let inside = false;
    if (y >= yBot && y <= yTop) {
      const rAtY = y >= yMid
        ? rMid + (r - rMid) * ((y - yMid) / (yTop - yMid))
        : rMid * ((y - yBot) / (yMid - yBot));
      inside = rho <= rAtY;
    }

    // 3 ytre profilsegmenter i (rho, y)-planet
    const sTop = closestOnSegment2D(rho, y, 0, yTop, r, yTop);
    const sCliff = closestOnSegment2D(rho, y, rMid, yMid, r, yTop);
    const sCone = closestOnSegment2D(rho, y, 0, yBot, rMid, yMid);

    let best = sTop;
    let segIdx = 0;
    if (sCliff.d2 < best.d2) { best = sCliff; segIdx = 1; }
    if (sCone.d2 < best.d2) { best = sCone; segIdx = 2; }

    const dist = Math.sqrt(best.d2);
    if (!inside && dist >= CRAFT_RADIUS) return;

    let nRho = 0;
    let nY = 1;
    let pen = 0;

    if (!inside && dist > 1e-5) {
      nRho = (rho - best.x) / dist;
      nY = (y - best.y) / dist;
      pen = CRAFT_RADIUS - dist;
    } else {
      if (segIdx === 0) {
        nRho = 0;
        nY = 1;
      } else if (segIdx === 1) {
        const abR = r - rMid;
        const abY = yTop - yMid;
        const len = Math.hypot(abR, abY) || 1;
        nRho = abY / len;
        nY = -abR / len;
      } else {
        const abR = rMid;
        const abY = yMid - yBot;
        const len = Math.hypot(abR, abY) || 1;
        nRho = abY / len;
        nY = -abR / len;
      }
      pen = inside ? (dist + CRAFT_RADIUS) : CRAFT_RADIUS;
    }

    const nx = rho > 1e-5 ? (dx / rho) * nRho : nRho;
    const nz = rho > 1e-5 ? (dz / rho) * nRho : 0;
    applyResponse(craftPos, craftVel, nx, nY, nz, pen, state);
  }

  /* Vertikal avkortet sylinder eller kjegle (tårn, trær, fyrtårnsokkel, vesener og lykter) */
  function resolveFrustum(craftPos, craftVel, cx, cz, yBot, yTop, rBot, rTop, state) {
    const maxR = Math.max(rBot, rTop);
    if (craftPos.y > yTop + CRAFT_RADIUS || craftPos.y < yBot - CRAFT_RADIUS) return;

    const dx = craftPos.x - cx;
    const dz = craftPos.z - cz;
    const rho = Math.hypot(dx, dz);
    if (rho > maxR + CRAFT_RADIUS) return;

    const y = craftPos.y;
    const h = yTop - yBot;
    if (h < 1e-5) return;

    let inside = false;
    if (y >= yBot && y <= yTop) {
      const rAtY = rBot + (rTop - rBot) * ((y - yBot) / h);
      inside = rho <= rAtY;
    }

    const sSide = closestOnSegment2D(rho, y, rBot, yBot, rTop, yTop);
    let best = sSide;
    let segIdx = 0;

    if (rTop > 1e-4) {
      const sTop = closestOnSegment2D(rho, y, 0, yTop, rTop, yTop);
      if (sTop.d2 < best.d2) { best = sTop; segIdx = 1; }
    }
    if (rBot > 1e-4) {
      const sBot = closestOnSegment2D(rho, y, 0, yBot, rBot, yBot);
      if (sBot.d2 < best.d2) { best = sBot; segIdx = 2; }
    }

    const dist = Math.sqrt(best.d2);
    if (!inside && dist >= CRAFT_RADIUS) return;

    let nRho = 0;
    let nY = 1;
    let pen = 0;

    if (!inside && dist > 1e-5) {
      nRho = (rho - best.x) / dist;
      nY = (y - best.y) / dist;
      pen = CRAFT_RADIUS - dist;
    } else {
      if (segIdx === 1) {
        nRho = 0;
        nY = 1;
      } else if (segIdx === 2) {
        nRho = 0;
        nY = -1;
      } else {
        const abR = rTop - rBot;
        const abY = yTop - yBot;
        const len = Math.hypot(abR, abY) || 1;
        nRho = abY / len;
        nY = -abR / len;
      }
      pen = inside ? (dist + CRAFT_RADIUS) : CRAFT_RADIUS;
    }

    const nx = rho > 1e-5 ? (dx / rho) * nRho : nRho;
    const nz = rho > 1e-5 ? (dz / rho) * nRho : 0;
    applyResponse(craftPos, craftVel, nx, nY, nz, pen, state);
  }

  /* Hel torus (cyan ring) eller halv torus (steinbue, arc = PI over +Y) */
  function resolveTorus(craftPos, craftVel, cx, cy, cz, rotY, majorR, tubeR, halfArc, state) {
    const bound = majorR + tubeR + CRAFT_RADIUS;
    const dx = craftPos.x - cx;
    const dy = craftPos.y - cy;
    const dz = craftPos.z - cz;
    if (Math.abs(dx) > bound || Math.abs(dy) > bound || Math.abs(dz) > bound) return;

    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);

    // Transformer farkost til torusens lokale koordinatsystem (-rotY)
    const lx = dx * cosY - dz * sinY;
    const ly = dy;
    const lz = dx * sinY + dz * cosY;

    let qx, qy;
    if (halfArc && ly < 0) {
      qx = lx >= 0 ? majorR : -majorR;
      qy = 0;
    } else {
      const rho = Math.hypot(lx, ly);
      if (rho > 1e-5) {
        qx = (lx / rho) * majorR;
        qy = (ly / rho) * majorR;
      } else {
        qx = halfArc ? 0 : majorR;
        qy = halfArc ? majorR : 0;
      }
    }

    const vx = lx - qx;
    const vy = ly - qy;
    const vz = lz;
    const dist = Math.hypot(vx, vy, vz);
    const minDist = tubeR + CRAFT_RADIUS;

    if (dist >= minDist) return;

    let nlx, nly, nlz;
    if (dist > 1e-5) {
      nlx = vx / dist;
      nly = vy / dist;
      nlz = vz / dist;
    } else {
      nlx = 0;
      nly = 0;
      nlz = lz >= 0 ? 1 : -1;
    }

    // Transformer normalen tilbake til verdenskoordinater (+rotY)
    const nx = nlx * cosY + nlz * sinY;
    const ny = nly;
    const nz = -nlx * sinY + nlz * cosY;
    applyResponse(craftPos, craftVel, nx, ny, nz, minDist - dist, state);
  }

  /* Kule-kollisjon (Solen, planeter, Månen, jordkloden i EarthSpace, fyrtårnkrystall og svevende lysånder) */
  function resolveSphere(craftPos, craftVel, cx, cy, cz, r, state) {
    const minDist = r + CRAFT_RADIUS;
    const dx = craftPos.x - cx;
    const dy = craftPos.y - cy;
    const dz = craftPos.z - cz;
    if (Math.abs(dx) > minDist || Math.abs(dy) > minDist || Math.abs(dz) > minDist) return;

    const dist = Math.hypot(dx, dy, dz);
    if (dist >= minDist) return;

    let nx = 0;
    let ny = 1;
    let nz = 0;
    if (dist > 1e-5) {
      nx = dx / dist;
      ny = dy / dist;
      nz = dz / dist;
    }
    applyResponse(craftPos, craftVel, nx, ny, nz, minDist - dist, state);
  }

  function resolve(opts) {
    const state = { hit: false, maxImpact: 0 };
    if (!opts || !opts.craftPos || !opts.craftVel) {
      return { hit: false, bumped: false, maxImpact: 0 };
    }

    const {
      worldId,
      craftPos,
      craftVel,
      islands,
      rings,
      islandLifeColliders,
      sensoryIslands,
      solarBodies,
      nowMs
    } = opts;

    // 2 iterasjoner sikrer ren løsning i hjørner (f.eks. mellom øytopp og trær/tårn/steinbue/vesener)
    for (let iter = 0; iter < 2; iter++) {
      if (worldId === "default") {
        if (islands) {
          for (let i = 0; i < islands.length; i++) {
            const isl = islands[i];
            resolveIslandBody(craftPos, craftVel, isl.x, isl.y, isl.z, isl.r, 2.4, 0.94, isl.r * 0.95, state);

            // Rask avstandssjekk før detaljer oppå denne øya
            const nearHoriz = Math.hypot(craftPos.x - isl.x, craftPos.z - isl.z) < isl.r + 6.5;
            const nearTopY = craftPos.y >= isl.y && craftPos.y <= isl.y + 14.0;
            if (!nearHoriz || !nearTopY) continue;

            // Grantrær (samme eksakte plassering som buildIslands() i app.js)
            const treeCount = isl.beacon ? 4 : 6;
            for (let t = 0; t < treeCount; t++) {
              const angle = (t / treeCount) * Math.PI * 2 + i * 0.7;
              const dist = isl.r * (0.55 + (t % 2) * 0.16);
              const tx = isl.x + Math.cos(angle) * dist;
              const tz = isl.z + Math.sin(angle) * dist;
              // Stamme (y=2.0, h=1.8 -> 1.1..2.9)
              resolveFrustum(craftPos, craftVel, tx, tz, isl.y + 1.1, isl.y + 2.9, 0.38, 0.28, state);
              // Krone (ConeGeometry r=1.7, h=4.4, y=4.5 -> 2.3..6.7)
              resolveFrustum(craftPos, craftVel, tx, tz, isl.y + 2.3, isl.y + 6.7, 1.7, 0.0, state);
            }

            // Fyrtårnsokkel + svevende krystall (holder plass over til tenning)
            if (isl.beacon) {
              resolveFrustum(craftPos, craftVel, isl.x, isl.z, isl.y + 1.05, isl.y + 1.58, 4.6, 4.2, state);
              resolveSphere(craftPos, craftVel, isl.x, isl.y + 4.7, isl.z, 1.25, state);
            }

            if (isl.prop === "tower") {
              const offset = isl.beacon ? isl.r * 0.48 : 0;
              const tx = isl.x + offset;
              const tz = isl.z;
              // Tårnkropp (CylinderGeometry 1.3..1.8, h=7.5, y=4.9)
              resolveFrustum(craftPos, craftVel, tx, tz, isl.y + 1.15, isl.y + 8.65, 1.8, 1.3, state);
              // Tårntak (ConeGeometry r=1.9, h=2.6, y=9.9)
              resolveFrustum(craftPos, craftVel, tx, tz, isl.y + 8.6, isl.y + 11.2, 1.9, 0.0, state);
            } else if (isl.prop === "arch") {
              const ax = isl.x + (isl.beacon ? -isl.r * 0.42 : 0);
              const ay = isl.y + 1.2;
              const az = isl.z + (isl.beacon ? -isl.r * 0.25 : 0);
              resolveTorus(craftPos, craftVel, ax, ay, az, i * 0.9, ARCH_MAJOR_R, ARCH_TUBE_R, true, state);
            }
          }
        }

        // Synlige øyvesener, steiner og eventyrlykter fra islandLife.js
        if (islandLifeColliders) {
          for (let i = 0; i < islandLifeColliders.length; i++) {
            const c = islandLifeColliders[i];
            if (c.type === "sphere") {
              resolveSphere(craftPos, craftVel, c.x, c.y, c.z, c.r, state);
            } else {
              resolveFrustum(craftPos, craftVel, c.x, c.z, c.yBot, c.yTop, c.rBot, c.rTop, state);
            }
          }
        }

        if (rings) {
          for (let i = 0; i < rings.length; i++) {
            const r = rings[i];
            const rotY = r.mesh ? r.mesh.rotation.y : 0;
            resolveTorus(craftPos, craftVel, r.pos.x, r.pos.y, r.pos.z, rotY, RING_MAJOR_R, RING_TUBE_R, false, state);
          }
        }
      } else if (worldId === "sensory" && sensoryIslands) {
        for (let i = 0; i < sensoryIslands.length; i++) {
          const isl = sensoryIslands[i];
          resolveIslandBody(craftPos, craftVel, isl.x, isl.y, isl.z, isl.r, 2.2, 0.92, isl.r * 0.85, state);
        }
      } else if ((worldId === "solar" || worldId === "earth") && solarBodies) {
        for (let i = 0; i < solarBodies.length; i++) {
          const b = solarBodies[i];
          resolveSphere(craftPos, craftVel, b.x, b.y, b.z, b.r, state);
        }
      }
    }

    let bumped = false;
    const tNow = typeof nowMs === "number" ? nowMs : performance.now();
    if (state.hit && state.maxImpact > 2.2 && (tNow - lastBumpMs) > BUMP_COOLDOWN_MS) {
      lastBumpMs = tNow;
      bumped = true;
    }

    return { hit: state.hit, bumped, maxImpact: state.maxImpact };
  }

  /* Ekte passering gjennom selve åpningen i en solid ring */
  function checkRingPass(prevPos, currPos, ring) {
    if (!ring || !ring.pos) return false;
    const cx = ring.pos.x;
    const cy = ring.pos.y;
    const cz = ring.pos.z;
    const rotY = ring.mesh ? ring.mesh.rotation.y : 0;
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);

    const dx = currPos.x - cx;
    const dy = currPos.y - cy;
    const dz = currPos.z - cz;
    const lx = dx * cosY - dz * sinY;
    const lz = dx * sinY + dz * cosY;

    const holeRadius = RING_MAJOR_R - RING_TUBE_R; // 4.38 m
    const radialDist = Math.hypot(lx, dy);
    if (radialDist > holeRadius) return false;

    if (Math.abs(lz) < 1.8) return true;

    if (prevPos) {
      const pdx = prevPos.x - cx;
      const pdy = prevPos.y - cy;
      const pdz = prevPos.z - cz;
      const plx = pdx * cosY - pdz * sinY;
      const plz = pdx * sinY + pdz * cosY;
      const prevRadial = Math.hypot(plx, pdy);
      if (prevRadial <= holeRadius + 0.8 && plz * lz <= 0 && Math.abs(plz) < 7 && Math.abs(lz) < 7) {
        return true;
      }
    }

    return false;
  }

  window.HoverCollision = {
    CRAFT_RADIUS,
    resolve,
    checkRingPass
  };
})();