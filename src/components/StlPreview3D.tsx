import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

interface StlPreview3DProps {
  readonly buffer: ArrayBuffer;
  readonly dimensionsMm: {
    readonly width: number;
    readonly height: number;
    readonly depth: number;
  };
}

type CameraPreset = 'iso' | 'top' | 'side';

const FILAMENT_SWATCHES = [
  { label: 'Slate PLA', color: '#4E89AE' },
  { label: 'Terracotta', color: '#D96B43' },
  { label: 'Sage Green', color: '#5A9A78' },
  { label: 'Matte Ivory', color: '#E8E1D3' },
] as const;

/**
 * Builds a Three.js BufferGeometry directly from our binary STL ArrayBuffer,
 * rotating Z-up print coordinates to Y-up Three.js coordinates (x, z, -y) and
 * centering the footprint on the build plate at y = 0.
 */
function buildGeometryFromBinaryStl(buffer: ArrayBuffer): THREE.BufferGeometry {
  const view = new DataView(buffer);
  const facetCount = view.getUint32(80, true);
  const positions = new Float32Array(facetCount * 9);
  const normals = new Float32Array(facetCount * 9);

  let offset = 84;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let minY = Infinity;

  for (let i = 0; i < facetCount; i++) {
    const nx = view.getFloat32(offset, true);
    const ny = view.getFloat32(offset + 4, true);
    const nz = view.getFloat32(offset + 8, true);

    // Right-handed -90° rotation around X: (x, y, z) -> (x, z, -y)
    const tnx = nx;
    const tny = nz;
    const tnz = -ny;

    for (let v = 0; v < 3; v++) {
      const vOff = offset + 12 + v * 12;
      const sx = view.getFloat32(vOff, true);
      const sy = view.getFloat32(vOff + 4, true);
      const sz = view.getFloat32(vOff + 8, true);

      const px = sx;
      const py = sz;
      const pz = -sy;

      const idx = i * 9 + v * 3;
      positions[idx] = px;
      positions[idx + 1] = py;
      positions[idx + 2] = pz;

      normals[idx] = tnx;
      normals[idx + 1] = tny;
      normals[idx + 2] = tnz;

      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (pz < minZ) minZ = pz;
      if (pz > maxZ) maxZ = pz;
      if (py < minY) minY = py;
    }

    offset += 50;
  }

  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = positions[i]! - centerX;
    positions[i + 1] = positions[i + 1]! - minY;
    positions[i + 2] = positions[i + 2]! - centerZ;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.computeBoundingSphere();
  return geometry;
}

export default function StlPreview3D({ buffer, dimensionsMm }: StlPreview3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const meshGroupRef = useRef<THREE.Group | null>(null);
  const materialRef = useRef<THREE.MeshStandardMaterial | null>(null);

  const [filamentColor, setFilamentColor] = useState<string>(FILAMENT_SWATCHES[0].color);
  const [webglError, setWebglError] = useState(false);

  const maxSpan = Math.max(dimensionsMm.width, dimensionsMm.height, 80);

  const applyCameraPreset = (preset: CameraPreset) => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    const dist = maxSpan * 1.45;
    controls.target.set(0, dimensionsMm.depth * 0.4, 0);

    if (preset === 'iso') {
      camera.position.set(dist * 0.62, dist * 0.85, dist * 0.78);
    } else if (preset === 'top') {
      camera.position.set(0, dist * 1.25, 0.01);
    } else {
      camera.position.set(0, Math.max(dimensionsMm.depth * 2.5, dist * 0.25), dist * 1.1);
    }
    controls.update();
  };

  // Initialize Three.js scene once while modal is mounted
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 380, container.clientHeight || 280);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#19222d');

    const camera = new THREE.PerspectiveCamera(
      36,
      (container.clientWidth || 380) / (container.clientHeight || 280),
      0.5,
      2000,
    );
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 25;
    controls.maxDistance = 800;
    controls.maxPolarAngle = Math.PI * 0.49;
    controlsRef.current = controls;

    // Clean 3-point studio lighting
    const hemi = new THREE.HemisphereLight('#f8fbff', '#314154', 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff8ef', 1.35);
    keyLight.position.set(120, 210, 140);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#b9d6f2', 0.55);
    fillLight.position.set(-140, 110, -100);
    scene.add(fillLight);

    // Millimeter print-bed reference grid (240mm bed, 10mm squares)
    const grid = new THREE.GridHelper(260, 26, '#394b61', '#263343');
    grid.position.y = -0.05;
    scene.add(grid);

    const meshGroup = new THREE.Group();
    scene.add(meshGroup);
    meshGroupRef.current = meshGroup;

    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color(filamentColor),
      roughness: 0.48,
      metalness: 0.06,
    });
    materialRef.current = material;

    // Position initial isometric view
    const initDist = maxSpan * 1.45;
    controls.target.set(0, dimensionsMm.depth * 0.4, 0);
    camera.position.set(initDist * 0.62, initDist * 0.85, initDist * 0.78);
    controls.update();

    let animId = 0;
    const renderLoop = () => {
      animId = window.requestAnimationFrame(renderLoop);
      controls.update();
      renderer.render(scene, camera);
    };
    renderLoop();

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(100, entry.contentRect.width);
      const h = Math.max(100, entry.contentRect.height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    return () => {
      window.cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      controls.dispose();
      meshGroup.traverse((child) => {
        if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
          child.geometry.dispose();
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => m.dispose());
          } else {
            child.material.dispose();
          }
        }
      });
      material.dispose();
      grid.dispose();
      renderer.dispose();
      cameraRef.current = null;
      controlsRef.current = null;
      meshGroupRef.current = null;
      materialRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update mesh geometry whenever the generated STL buffer changes
  useEffect(() => {
    const group = meshGroupRef.current;
    const material = materialRef.current;
    if (!group || !material) return;

    while (group.children.length > 0) {
      const child = group.children[0]!;
      group.remove(child);
      if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
        child.geometry.dispose();
        if (child instanceof THREE.LineSegments) {
          (child.material as THREE.Material).dispose();
        }
      }
    }

    const geometry = buildGeometryFromBinaryStl(buffer);
    const mesh = new THREE.Mesh(geometry, material);
    group.add(mesh);

    // Subtle crisp edge lines make pocket depth and clearances pop clearly
    const edgesGeo = new THREE.EdgesGeometry(geometry, 24);
    const edgesMat = new THREE.LineBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.24,
    });
    const edges = new THREE.LineSegments(edgesGeo, edgesMat);
    group.add(edges);
  }, [buffer]);

  // Update filament preview color live without rebuilding the scene
  useEffect(() => {
    if (materialRef.current) {
      materialRef.current.color.set(filamentColor);
    }
  }, [filamentColor]);

  if (webglError) {
    return (
      <div className="stl-3d-fallback">
        <p>Interactive 3D preview requires WebGL, which is unavailable in this browser.</p>
        <p>Your binary STL file is still ready to download below.</p>
      </div>
    );
  }

  return (
    <div className="stl-3d-shell">
      <div className="stl-3d-viewport" ref={containerRef} aria-label="Interactive 3D STL preview" />
      <div className="stl-3d-toolbar">
        <div className="stl-cam-presets" role="group" aria-label="Camera angle presets">
          <button type="button" className="mini-btn" onClick={() => applyCameraPreset('iso')}>
            3D Iso
          </button>
          <button type="button" className="mini-btn" onClick={() => applyCameraPreset('top')}>
            Top
          </button>
          <button type="button" className="mini-btn" onClick={() => applyCameraPreset('side')}>
            Side
          </button>
        </div>

        <div className="stl-filament-swatches" role="group" aria-label="Preview filament color">
          {FILAMENT_SWATCHES.map((swatch) => (
            <button
              key={swatch.color}
              type="button"
              className={`filament-dot ${filamentColor === swatch.color ? 'active' : ''}`}
              style={{ backgroundColor: swatch.color }}
              title={`Preview filament: ${swatch.label}`}
              aria-label={`Preview filament: ${swatch.label}`}
              onClick={() => setFilamentColor(swatch.color)}
            />
          ))}
        </div>
      </div>
      <span className="stl-orbit-hint">Drag to orbit · Scroll to zoom · Grid = 10 mm squares</span>
    </div>
  );
}
