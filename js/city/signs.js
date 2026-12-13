import * as THREE from './three.js';

/** "Jakarta, Indonesia" painted on all four brown sides of the island. */
export function buildSigns(maxAnisotropy = 4) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.font = '800 118px ui-rounded, "SF Pro Rounded", "Avenir Next", "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '10px';
  ctx.fillStyle = 'rgba(70, 42, 24, 0.55)';
  ctx.fillText('Jakarta, Indonesia', 1028, 86);
  ctx.fillStyle = '#fbeccb';
  ctx.fillText('Jakarta, Indonesia', 1024, 80);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  const material = new THREE.MeshLambertMaterial({
    map,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    emissive: '#ffffff',
    emissiveMap: map,
    emissiveIntensity: 0.3,
  });
  const group = new THREE.Group();
  const D = 84.05;
  for (const [x, z, ry] of [
    [0, D, 0],
    [0, -D, Math.PI],
    [D, 0, Math.PI / 2],
    [-D, 0, -Math.PI / 2],
  ]) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(80, 6.25), material);
    plane.position.set(x, -3.9, z);
    plane.rotation.y = ry;
    group.add(plane);
  }
  return group;
}
