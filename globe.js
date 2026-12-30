(function () {
  try {
    const M = "179,1|180|180|46,13,2,1,2,14,102|42,41,17,3,10,2,2,5,14,3,41|33,2,2,44,14,8,33,7,37|29,23,2,27,16,2,2,1,18,4,13,10,11,3,19|28,22,10,21,36,7,9,14,11,9,11,2|27,11,1,14,9,18,36,3,5,31,5,6,9,4,1|0,1,8,8,8,1,1,3,1,13,1,11,6,17,22,4,11,2,5,48,9|0,1,6,39,1,10,6,15,20,12,2,1,1,66|0,5,2,42,2,8,4,11,23,14,1,68|0,5,1,43,2,8,4,8,7,5,13,5,1,6,1,71|7,38,2,3,1,7,6,6,10,1,12,6,2,79|7,36,8,4,10,4,23,7,2,68,1,7,3|9,5,6,24,7,5,1,2,34,6,3,65,2,3,8|10,2,11,23,5,8,28,2,5,1,1,2,3,59,8,4,8|9,1,14,25,2,10,25,4,4,3,3,59,8,4,9|25,37,23,2,1,3,1,70,6,2,10|26,36,26,74,6,1,11|27,30,4,2,25,72,1,1,18|28,30,4,1,25,71,21|28,31,30,16,1,2,1,5,1,43,3,1,18|28,27,31,8,1,2,1,6,6,4,1,42,3,2,18|28,26,31,6,3,1,1,19,1,39,5,1,19|28,25,32,5,8,1,1,2,1,12,1,34,2,2,6,1,19|29,23,34,4,1,7,3,1,1,48,2,2,3,3,19|29,23,35,9,12,43,2,2,1,4,20|31,19,35,13,2,2,5,44,4,1,24|32,17,36,67,28|32,11,1,1,3,2,34,67,29|33,9,7,1,33,32,1,34,30|34,1,1,6,40,34,1,2,1,30,30|37,4,8,2,30,27,1,11,4,25,1,1,29|37,5,3,2,3,2,29,39,5,9,1,11,34|38,4,2,2,5,1,1,3,25,28,1,9,7,7,4,6,1,1,35|39,7,35,29,1,7,8,6,5,7,6,1,29|43,5,33,35,11,3,9,6,5,1,29|45,3,33,32,14,3,9,6,35|47,1,4,4,2,1,23,34,12,2,9,1,2,2,7,2,27|48,12,23,33,12,3,8,1,2,1,8,2,27|51,10,23,31,15,1,8,2,11,1,27|51,13,21,5,3,22,23,1,1,2,5,2,31|51,14,30,19,24,4,4,3,31|50,16,29,17,27,3,2,5,31|49,18,27,17,29,2,3,4,1,1,5,1,23|49,22,24,15,31,2,2,3,1,2,5,6,18|49,23,24,14,32,1,7,1,7,5,2,1,14|49,24,23,14,33,4,12,5,16|50,23,23,14,36,1,2,2,1,1,7,2,1,2,15|51,21,25,13,70|51,20,25,15,3,1,40,3,2,2,18|52,19,25,15,2,2,37,6,2,3,17|53,18,24,15,2,3,36,12,17|54,16,26,12,4,3,35,14,16|55,15,26,12,4,2,33,18,15|54,15,28,11,3,3,33,19,14|54,12,31,11,4,2,32,21,13|54,12,31,10,40,20,13|54,12,32,8,41,20,13|54,11,34,6,42,20,13|54,10,35,5,44,5,4,9,14|54,9,37,1,47,2,8,8,14|53,9,98,5,12,1,2|53,8,116,2,1|53,6,104,1,12,2,2|53,5,105,1,11,2,3|53,4,116,3,4|52,5,117,1,5|52,5,123|52,4,124|53,3,124|54,3,123|180|180";
    const land = new Uint8Array(180 * 90);
    M.split("|").forEach((row, y) => {
      let x = 0, on = 0;
      row.split(",").forEach((n) => { n = +n; if (on) land.fill(1, y * 180 + x, y * 180 + x + n); x += n; on ^= 1; });
    });
    const isLand = (lat, lng) => land[Math.min(89, Math.floor((90 - lat) / 2)) * 180 + Math.min(179, Math.floor((lng + 180) / 2))];

    const R = 2, cv = document.getElementById("globe");
    const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    const g = new THREE.Group(); g.rotation.x = 0.35; scene.add(g);
    g.add(new THREE.Mesh(new THREE.SphereGeometry(R * 0.995, 48, 48), new THREE.MeshBasicMaterial({ color: 0x020a2e })));
    const pos = [], N = 28000, ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - 2 * (i + 0.5) / N, r = Math.sqrt(1 - y * y), t = ga * i;
      const x = Math.cos(t) * r, z = Math.sin(t) * r;
      if (isLand(Math.asin(y) * 180 / Math.PI, Math.atan2(-z, x) * 180 / Math.PI)) pos.push(x * R, y * R, z * R);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x4f7dff, size: 0.02, transparent: true, opacity: 0.85 })));
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.12, 48, 32), new THREE.ShaderMaterial({
      uniforms: { c: { value: new THREE.Color("#4da6ff") } },
      vertexShader: "varying vec3 n;varying vec3 p;void main(){n=normalize(normalMatrix*normal);p=(modelViewMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: "uniform vec3 c;varying vec3 n;varying vec3 p;void main(){float f=pow(1.-abs(dot(n,normalize(-p))),3.);gl_FragColor=vec4(c,f*1.4);}",
      side: THREE.BackSide, transparent: true, depthWrite: false
    })));
    function resize() {
      const w = window.innerWidth, h = window.innerHeight;
      renderer.setSize(w, h, false);
      cam.aspect = w / h; cam.position.z = 5.9 / Math.min(1, cam.aspect);
      cam.updateProjectionMatrix();
    }
    window.addEventListener("resize", resize); resize();
    (function loop() { g.rotation.y += 0.0015; renderer.render(scene, cam); requestAnimationFrame(loop); })();
  } catch (e) { console.warn("Globe not shown:", e); }
})();
