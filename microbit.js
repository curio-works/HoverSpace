/**
 * HoverSpace – BBC micro:bit & Web Serial-modul
 * Eksporterer: window.HoverMicrobit
 * Forventer serielle linjer på formatet:
 *   H:P,R,A,B,AB\n   (V1/V2) eller
 *   H:P,R,A,B,AB,L\n (V2 med touch-logo for kamera-clutch) på 115200 baud
 */
(function (global) {
  "use strict";

  const MICROBIT_USB_VENDOR_ID = 0x0d28; // ARM mbed / DAPLink (micro:bit V1 og V2)

  const config = {
    baudRate: 115200,
    deadzoneDeg: 6,
    maxTiltDeg: 35,
    smoothing: 0.28,       // EMA-faktor (0.1 = veldig glatt, 1.0 = ingen glatting)
    packetTimeoutMs: 700,  // Nullstill styring hvis radiosignalet uteblir
    logoHoldMs: 150,       // Myk hengetid mot korte glipp i kapasitiv touch-logo (V2)
    filterMicrobitUsb: true
  };

  let port = null;
  let reader = null;
  let readLoopPromise = null;
  let keepReading = false;
  let watchdogId = null;

  let status = "disconnected"; // "disconnected" | "connecting" | "waiting" | "connected" | "error"
  let lastError = "";
  let lastPacketTime = 0;

  // Sensorverdier (grader)
  let hasFirstSample = false;
  let rawPitch = 0;
  let rawRoll = 0;
  let smoothPitch = 0;
  let smoothRoll = 0;
  let offsetPitch = 0;
  let offsetRoll = 0;

  // Rå knapper + flankesporing + V2 touch-logo
  let btnA = 0;
  let btnB = 0;
  let btnAB = 0;
  let btnLogo = 0;
  let lastLogoTouchMs = 0;
  let prevA = 0;
  let prevB = 0;
  let prevAB = 0;
  let comboConsumed = false;

  const statusListeners = new Set();
  const buttonListeners = new Set();

  function isSupported() {
    return typeof navigator !== "undefined" && "serial" in navigator;
  }

  function setStatus(nextStatus, message) {
    const msg = message || "";
    if (status === nextStatus && lastError === msg) return;
    status = nextStatus;
    lastError = msg;
    statusListeners.forEach(function (cb) {
      try {
        cb(status, { message: lastError, connected: isConnected(), receiving: isReceiving() });
      } catch (err) {
        console.error("[HoverMicrobit] Feil i statuslytter:", err);
      }
    });
  }

  function emitButton(name) {
    buttonListeners.forEach(function (cb) {
      try {
        cb(name);
      } catch (err) {
        console.error("[HoverMicrobit] Feil i knappelytter:", err);
      }
    });
  }

  function isConnected() {
    return port !== null && keepReading;
  }

  function isReceiving() {
    if (!isConnected() || lastPacketTime === 0) return false;
    return performance.now() - lastPacketTime <= config.packetTimeoutMs;
  }

  function normalizeAngle(deg, deadzone, maxDeg) {
    const abs = Math.abs(deg);
    if (abs <= deadzone) return 0;
    const span = Math.max(1, maxDeg - deadzone);
    const scaled = Math.min(1, (abs - deadzone) / span);
    return deg < 0 ? -scaled : scaled;
  }

  function resetInputState() {
    hasFirstSample = false;
    rawPitch = 0;
    rawRoll = 0;
    smoothPitch = 0;
    smoothRoll = 0;
    btnA = 0;
    btnB = 0;
    btnAB = 0;
    btnLogo = 0;
    lastLogoTouchMs = 0;
    prevA = 0;
    prevB = 0;
    prevAB = 0;
    comboConsumed = false;
    lastPacketTime = 0;
  }

  function handleButtons(a, b, ab) {
    const isAB = ab === 1 || (a === 1 && b === 1);

    // A+B utløses umiddelbart på trykk og låser ut løse A/B-slipp
    if (isAB && !prevAB) {
      comboConsumed = true;
      emitButton("AB");
    }

    // Enkeltknapper utløses ved slipp dersom de ikke var del av A+B
    if (!comboConsumed) {
      if (prevA === 1 && a === 0 && b === 0) {
        emitButton("A");
      } else if (prevB === 1 && b === 0 && a === 0) {
        emitButton("B");
      }
    }

    // Nullstill kombolås når begge knapper er helt sluppet
    if (a === 0 && b === 0 && !isAB) {
      comboConsumed = false;
    }

    btnA = a;
    btnB = b;
    btnAB = isAB ? 1 : 0;

    prevA = a;
    prevB = b;
    prevAB = isAB ? 1 : 0;
  }

  function parseLine(line) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("H:")) return;

    const parts = trimmed.slice(2).split(",");
    if (parts.length !== 5 && parts.length !== 6) return;

    const p = Number(parts[0]);
    const r = Number(parts[1]);
    const a = Number(parts[2]) === 1 ? 1 : 0;
    const b = Number(parts[3]) === 1 ? 1 : 0;
    const ab = Number(parts[4]) === 1 ? 1 : 0;
    const rawLogo = parts.length >= 6 && Number(parts[5]) === 1 ? 1 : 0;

    if (!Number.isFinite(p) || !Number.isFinite(r)) return;
    if (p < -180 || p > 180 || r < -180 || r > 180) return;

    rawPitch = p;
    rawRoll = r;

    if (!hasFirstSample) {
      smoothPitch = p;
      smoothRoll = r;
      hasFirstSample = true;
    } else {
      const alpha = config.smoothing;
      smoothPitch += (p - smoothPitch) * alpha;
      smoothRoll += (r - smoothRoll) * alpha;
    }

    const now = performance.now();
    lastPacketTime = now;

    if (rawLogo === 1) {
      lastLogoTouchMs = now;
      btnLogo = 1;
    } else {
      btnLogo = lastLogoTouchMs > 0 && (now - lastLogoTouchMs) < config.logoHoldMs ? 1 : 0;
    }

    if (status !== "connected") {
      setStatus("connected");
    }

    handleButtons(a, b, ab);
  }

  function startWatchdog() {
    stopWatchdog();
    watchdogId = global.setInterval(function () {
      if (!isConnected()) return;
      if (lastPacketTime > 0 && performance.now() - lastPacketTime > config.packetTimeoutMs) {
        if (status === "connected") {
          setStatus("waiting", "Ingen radiosignal fra sender");
        }
      }
    }, 200);
  }

  function stopWatchdog() {
    if (watchdogId !== null) {
      global.clearInterval(watchdogId);
      watchdogId = null;
    }
  }

  async function readLoop(activePort) {
    const decoder = new TextDecoder();
    let buffer = "";

    try {
      while (keepReading && activePort.readable) {
        reader = activePort.readable.getReader();
        try {
          while (keepReading) {
            const result = await reader.read();
            if (result.done) break;
            if (!result.value) continue;

            buffer += decoder.decode(result.value, { stream: true });

            // Beskytt mot løpsk buffer ved støy uten linjeskift
            if (buffer.length > 512) {
              buffer = buffer.slice(-128);
            }

            const lines = buffer.split(/\r?\n/);
            buffer = lines.pop() || "";

            for (let i = 0; i < lines.length; i++) {
              if (lines[i]) parseLine(lines[i]);
            }
          }
        } finally {
          reader.releaseLock();
          reader = null;
        }
      }
    } catch (err) {
      if (keepReading) {
        console.warn("[HoverMicrobit] Lesefeil på seriell port:", err);
        setStatus("error", "Mistet USB-forbindelsen");
      }
    }
  }

  async function connect() {
    if (!isSupported()) {
      setStatus("error", "Nettleseren støtter ikke Web Serial (bruk Chrome eller Edge)");
      return false;
    }

    if (isConnected()) return true;

    try {
      setStatus("connecting");
      const requestOptions = config.filterMicrobitUsb
        ? { filters: [{ usbVendorId: MICROBIT_USB_VENDOR_ID }] }
        : {};

      const selectedPort = await navigator.serial.requestPort(requestOptions);
      await selectedPort.open({ baudRate: config.baudRate });

      port = selectedPort;
      keepReading = true;
      resetInputState();
      setStatus("waiting", "USB tilkoblet – venter på sender");
      startWatchdog();

      readLoopPromise = readLoop(port).finally(function () {
        if (keepReading) {
          // Uventet frakobling (f.eks. USB-kabel dratt ut)
          disconnect();
        }
      });

      return true;
    } catch (err) {
      // Brukeren trykket Avbryt i portvelgeren – ikke vis som feil
      if (err && err.name === "NotFoundError") {
        setStatus("disconnected");
        return false;
      }
      console.error("[HoverMicrobit] Kunne ikke koble til:", err);
      setStatus("error", "Kunne ikke åpne USB-port (lukk MakeCode-faner hvis åpne)");
      await disconnect();
      return false;
    }
  }

  async function disconnect() {
    const activePort = port;
    keepReading = false;
    stopWatchdog();

    if (reader) {
      try {
        await reader.cancel();
      } catch (_) {
        // Ignorer ved allerede lukket strøm
      }
    }

    if (readLoopPromise) {
      try {
        await readLoopPromise;
      } catch (_) {
        // Håndtert i readLoop
      }
      readLoopPromise = null;
    }

    if (activePort) {
      try {
        await activePort.close();
      } catch (_) {
        // Porten kan allerede være frakoblet fysisk
      }
    }

    port = null;
    resetInputState();
    setStatus("disconnected");
  }

  async function toggle() {
    if (isConnected()) {
      await disconnect();
      return false;
    }
    return connect();
  }

  function tare() {
    if (!hasFirstSample) {
      return { pitch: offsetPitch, roll: offsetRoll };
    }
    offsetPitch = smoothPitch;
    offsetRoll = smoothRoll;
    return { pitch: offsetPitch, roll: offsetRoll };
  }

  function resetTare() {
    offsetPitch = 0;
    offsetRoll = 0;
  }

  function getState() {
    const active = isReceiving();

    if (!active) {
      return {
        connected: isConnected(),
        receiving: false,
        status: status,
        tiltX: 0,
        tiltY: 0,
        altInput: 0,
        pitchDeg: 0,
        rollDeg: 0,
        rawPitch: rawPitch,
        rawRoll: rawRoll,
        buttons: { a: 0, b: 0, ab: 0, logo: 0 },
        offset: { pitch: offsetPitch, roll: offsetRoll }
      };
    }

    const now = performance.now();
    const logoActive = btnLogo === 1 && lastLogoTouchMs > 0 && (now - lastLogoTouchMs) < config.logoHoldMs + 80 ? 1 : 0;

    const pitchDeg = smoothPitch - offsetPitch;
    const rollDeg = smoothRoll - offsetRoll;

    // Roll: positiv = høyre (+1). Pitch: negativ = forover (+1).
    const tiltX = normalizeAngle(rollDeg, config.deadzoneDeg, config.maxTiltDeg);
    const tiltY = normalizeAngle(-pitchDeg, config.deadzoneDeg, config.maxTiltDeg);

    // Høyde: B = stige (+1), A = synke (-1), A+B = nøytral (0)
    let altInput = 0;
    if (btnAB === 0) {
      if (btnB === 1 && btnA === 0) altInput = 1;
      else if (btnA === 1 && btnB === 0) altInput = -1;
    }

    return {
      connected: true,
      receiving: true,
      status: status,
      tiltX: tiltX,
      tiltY: tiltY,
      altInput: altInput,
      pitchDeg: pitchDeg,
      rollDeg: rollDeg,
      rawPitch: rawPitch,
      rawRoll: rawRoll,
      buttons: { a: btnA, b: btnB, ab: btnAB, logo: logoActive },
      offset: { pitch: offsetPitch, roll: offsetRoll }
    };
  }

  function setConfig(partial) {
    if (!partial || typeof partial !== "object") return;
    if (typeof partial.deadzoneDeg === "number") config.deadzoneDeg = Math.max(0, partial.deadzoneDeg);
    if (typeof partial.maxTiltDeg === "number") config.maxTiltDeg = Math.max(10, partial.maxTiltDeg);
    if (typeof partial.smoothing === "number") config.smoothing = Math.min(1, Math.max(0.05, partial.smoothing));
    if (typeof partial.packetTimeoutMs === "number") config.packetTimeoutMs = Math.max(200, partial.packetTimeoutMs);
    if (typeof partial.logoHoldMs === "number") config.logoHoldMs = Math.max(0, partial.logoHoldMs);
    if (typeof partial.filterMicrobitUsb === "boolean") config.filterMicrobitUsb = partial.filterMicrobitUsb;
  }

  function getConfig() {
    return Object.assign({}, config);
  }

  function onStatus(cb) {
    if (typeof cb !== "function") return function () {};
    statusListeners.add(cb);
    return function () {
      statusListeners.delete(cb);
    };
  }

  function onButton(cb) {
    if (typeof cb !== "function") return function () {};
    buttonListeners.add(cb);
    return function () {
      buttonListeners.delete(cb);
    };
  }

  // Rydd opp umiddelbart hvis USB-kabelen dras ut
  if (isSupported() && typeof navigator.serial.addEventListener === "function") {
    navigator.serial.addEventListener("disconnect", function (event) {
      if (port && event.target === port) {
        disconnect();
      }
    });
  }

  global.HoverMicrobit = {
    isSupported: isSupported,
    isConnected: isConnected,
    isReceiving: isReceiving,
    connect: connect,
    disconnect: disconnect,
    toggle: toggle,
    tare: tare,
    resetTare: resetTare,
    getState: getState,
    setConfig: setConfig,
    getConfig: getConfig,
    onStatus: onStatus,
    onButton: onButton
  };
})(window);