/* HoverSpace – LÅST 3D-FARKOSTDESIGN (craft.js)
 * Denne filen eier utseendet til svevefarkosten og 5x5-vateret på ryggen.
 * Ikke endre denne filen ved videreutvikling av fysikk, quiz eller micro:bit.
 */
(function () {
  "use strict";

  function create() {
    const group = new THREE.Group();
    // YXZ-rekkefølge gir ren 360°-sving med lokal pitch og krengning (roll)
    group.rotation.order = "YXZ";

    const hullMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.35,
      metalness: 0.1
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.5
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // Hovedskrog
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.2, 0.75, 16), hullMat);
    body.castShadow = true;
    group.add(body);

    // Nese-indikator (peker fremover langs -Z)
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.5, 8), trimMat);
    nose.rotation.x = -Math.PI / 2;
    nose.position.set(0, 0.05, -2.2);
    group.add(nose);

    // Subtil lysring under skroget
    const underRing = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.09, 8, 24), glowMat);
    underRing.rotation.x = Math.PI / 2;
    underRing.position.y = -0.36;
    group.add(underRing);

    // 5x5 micro:bit-vater på ryggen av farkosten
    const mbPlate = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 1.7), trimMat);
    mbPlate.position.set(0, 0.42, 0);
    group.add(mbPlate);

    const leds = [];
    const ledGeo = new THREE.BoxGeometry(0.22, 0.07, 0.22);
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 5; col++) {
        const mat = new THREE.MeshBasicMaterial({ color: 0x475569 });
        const led = new THREE.Mesh(ledGeo, mat);
        led.position.set((col - 2) * 0.3, 0.49, (row - 2) * 0.3);
        group.add(led);
        leds.push(led);
      }
    }

    return { group, leds };
  }

  window.HoverCraft = { create };
})();