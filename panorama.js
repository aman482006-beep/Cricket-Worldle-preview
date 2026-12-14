const VERTEX = `
attribute vec2 aPosition;
varying vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const FRAGMENT = `
precision highp float;
uniform vec2 uResolution;
uniform float uYaw;
uniform float uPitch;
uniform float uFov;
uniform sampler2D uPanorama;
varying vec2 vUv;

void main() {
  float aspect = uResolution.x / uResolution.y;
  float tanHalfFov = tan(radians(uFov) * 0.5);
  vec2 screen = vec2(vUv.x * 2.0 - 1.0, 1.0 - vUv.y * 2.0);
  vec3 cameraRay = normalize(vec3(screen.x * aspect * tanHalfFov, screen.y * tanHalfFov, 1.0));

  float cy = cos(uYaw);
  float sy = sin(uYaw);
  float cp = cos(uPitch);
  float sp = sin(uPitch);

  vec3 right = vec3(cy, 0.0, -sy);
  vec3 up = vec3(-sy * sp, cp, -cy * sp);
  vec3 forward = vec3(sy * cp, sp, cy * cp);
  vec3 ray = normalize(cameraRay.x * right + cameraRay.y * up + cameraRay.z * forward);

  float longitude = atan(ray.x, ray.z);
  float latitude = asin(clamp(ray.y, -1.0, 1.0));
  vec2 uv = vec2(fract(0.5 + longitude / 6.28318530718),
                 clamp(0.5 - latitude / 3.14159265359, 0.0, 1.0));
  gl_FragColor = texture2D(uPanorama, uv);
}`;

export function createPanoramaViewer(container, { onHotspot = () => {} } = {}) {
  if (!container) throw new Error('Panorama container is required.');

  const canvas = container.querySelector('#tourCanvas') || document.createElement('canvas');
  canvas.id = 'tourCanvas';
  canvas.className = 'tour-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Interactive 360 degree residence panorama');
  if (!canvas.parentNode) container.append(canvas);

  const layer = container.querySelector('#tourHotspots') || document.createElement('div');
  layer.id = 'tourHotspots';
  layer.className = 'tour-hotspot-layer';
  if (!layer.parentNode) container.append(layer);

  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: true,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false
  });

  if (!gl) throw new Error('WebGL is unavailable in this browser.');

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader) || 'Unknown shader compile error';
      gl.deleteShader(shader);
      throw new Error(message);
    }
    return shader;
  }

  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) || 'Unable to link panorama shader.');
  }
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
    -1, -1, 1, -1, -1, 1, 1, 1
  ]), gl.STATIC_DRAW);

  const positionLocation = gl.getAttribLocation(program, 'aPosition');
  gl.enableVertexAttribArray(positionLocation);
  gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);

  const uniforms = {
    resolution: gl.getUniformLocation(program, 'uResolution'),
    yaw: gl.getUniformLocation(program, 'uYaw'),
    pitch: gl.getUniformLocation(program, 'uPitch'),
    fov: gl.getUniformLocation(program, 'uFov'),
    panorama: gl.getUniformLocation(program, 'uPanorama')
  };

  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.uniform1i(uniforms.panorama, 0);

  let image = null;
  let currentObjectUrl = null;
  let animationId = 0;
  let destroyed = false;
  let isAutoRotating = false;
  let isBright = false;
  let fov = 76;
  let yaw = 0;
  let targetYaw = 0;
  let pitch = 0;
  let targetPitch = 0;
  let lastTime = 0;
  let pointers = new Map();
  let dragStart = null;
  let pinchStartDistance = 0;
  let pinchStartFov = fov;
  let activeHotspots = [];

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function resize() {
    const rect = container.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
  }

  function projectHotspot(hotspot) {
    const lon = (hotspot.yaw || 0) * Math.PI / 180;
    const lat = (hotspot.pitch || 0) * Math.PI / 180;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);

    const direction = [
      Math.sin(lon) * Math.cos(lat),
      Math.sin(lat),
      Math.cos(lon) * Math.cos(lat)
    ];
    const right = [cy, 0, -sy];
    const up = [-sy * sp, cp, -cy * sp];
    const forward = [sy * cp, sp, cy * cp];

    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const xCam = dot(direction, right);
    const yCam = dot(direction, up);
    const zCam = dot(direction, forward);

    if (zCam <= 0.04) return null;

    const rect = container.getBoundingClientRect();
    const tangent = Math.tan((fov * Math.PI / 180) / 2);
    const aspect = rect.width / rect.height;
    const nx = (xCam / zCam) / (aspect * tangent);
    const ny = (yCam / zCam) / tangent;
    if (Math.abs(nx) > 1.25 || Math.abs(ny) > 1.25) return null;

    return {
      x: (nx * 0.5 + 0.5) * rect.width,
      y: (0.5 - ny * 0.5) * rect.height
    };
  }

  function updateHotspots() {
    const buttons = layer.querySelectorAll('[data-hotspot-index]');
    buttons.forEach(button => {
      const item = activeHotspots[Number(button.dataset.hotspotIndex)];
      if (!item) return;
      const point = projectHotspot(item);
      if (!point) {
        button.style.display = 'none';
        return;
      }
      button.style.display = 'flex';
      button.style.left = point.x + 'px';
      button.style.top = point.y + 'px';
    });
  }

  function setHotspots(hotspots = []) {
    activeHotspots = hotspots;
    layer.innerHTML = '';
    hotspots.forEach((item, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tour-hotspot';
      button.dataset.hotspotIndex = String(index);
      button.innerHTML = '<i aria-hidden="true"></i><span></span>';
      button.querySelector('span').textContent = item.label;
      button.setAttribute('aria-label', item.label);
      button.addEventListener('click', () => onHotspot(item));
      layer.append(button);
    });
    updateHotspots();
  }

  function draw(time = 0) {
    if (destroyed) return;
    const dt = Math.min(40, time - (lastTime || time));
    lastTime = time;

    resize();
    if (isAutoRotating && !pointers.size) targetYaw += dt * 0.006;
    yaw += (targetYaw - yaw) * 0.16;
    pitch += (targetPitch - pitch) * 0.16;

    gl.useProgram(program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
    gl.uniform1f(uniforms.yaw, yaw * Math.PI / 180);
    gl.uniform1f(uniforms.pitch, pitch * Math.PI / 180);
    gl.uniform1f(uniforms.fov, fov);
    container.dataset.yaw = yaw.toFixed(2);
    container.dataset.pitch = pitch.toFixed(2);
    container.dataset.fov = fov.toFixed(2);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    updateHotspots();
    animationId = requestAnimationFrame(draw);
  }

  function start() {
    if (!animationId) animationId = requestAnimationFrame(draw);
  }

  function load(src, hotspots = [], startYaw = 0) {
    if (!src) return Promise.reject(new Error('Panorama image URL is missing.'));
    targetYaw = startYaw;
    yaw = startYaw;
    targetPitch = 0;
    pitch = 0;
    fov = 76;
    setHotspots(hotspots);

    return new Promise((resolve, reject) => {
      const nextImage = new Image();
      nextImage.decoding = 'async';
      nextImage.onload = () => {
        if (destroyed) return reject(new Error('Panorama viewer was closed.'));
        image = nextImage;
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        container.dataset.textureLoaded = 'true';
        container.dataset.textureWidth = String(image.naturalWidth);
        container.dataset.textureHeight = String(image.naturalHeight);
        resize();
        start();
        resolve({ width: image.naturalWidth, height: image.naturalHeight });
      };
      nextImage.onerror = () => reject(new Error('Could not load panorama texture.'));
      nextImage.src = src;
    });
  }

  function setAutoRotate(enabled) {
    isAutoRotating = Boolean(enabled);
    return isAutoRotating;
  }

  function toggleLighting() {
    isBright = !isBright;
    container.classList.toggle('panorama-bright', isBright);
    return isBright;
  }

  function reset() {
    targetYaw = yaw = 0;
    targetPitch = pitch = 0;
    fov = 76;
  }

  function onPointerDown(event) {
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    canvas.setPointerCapture(event.pointerId);
    if (pointers.size === 1) {
      dragStart = {
        x: event.clientX, y: event.clientY,
        yaw: targetYaw, pitch: targetPitch
      };
      canvas.classList.add('is-dragging');
    } else if (pointers.size === 2) {
      const pts = [...pointers.values()];
      pinchStartDistance = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartFov = fov;
      dragStart = null;
    }
    event.preventDefault();
  }

  function onPointerMove(event) {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.size >= 2) {
      const pts = [...pointers.values()];
      const distance = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinchStartDistance > 0) fov = clamp(pinchStartFov - (distance - pinchStartDistance) * 0.065, 42, 92);
      return;
    }

    if (!dragStart) return;
    targetYaw = dragStart.yaw - (event.clientX - dragStart.x) * 0.18;
    targetPitch = clamp(dragStart.pitch + (event.clientY - dragStart.y) * 0.14, -78, 78);
  }

  function onPointerUp(event) {
    pointers.delete(event.pointerId);
    if (!pointers.size) {
      dragStart = null;
      pinchStartDistance = 0;
      canvas.classList.remove('is-dragging');
    } else if (pointers.size === 1) {
      const point = [...pointers.values()][0];
      dragStart = { x: point.x, y: point.y, yaw: targetYaw, pitch: targetPitch };
      pinchStartDistance = 0;
    }
  }

  function onWheel(event) {
    event.preventDefault();
    fov = clamp(fov + event.deltaY * 0.035, 42, 92);
  }

  canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
  canvas.addEventListener('pointermove', onPointerMove, { passive: true });
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('lostpointercapture', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  window.addEventListener('resize', resize);

  start();

  return {
    load,
    setAutoRotate,
    toggleLighting,
    reset,
    resize,
    get autoRotate() { return isAutoRotating; },
    dispose() {
      destroyed = true;
      cancelAnimationFrame(animationId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('lostpointercapture', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      if (currentObjectUrl) URL.revokeObjectURL(currentObjectUrl);
      if (texture) gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      layer.innerHTML = '';
      canvas.remove();
      layer.remove();
    }
  };
}
