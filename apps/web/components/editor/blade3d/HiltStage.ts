// A hilt by itself, to turn round and look at: the 3D picture on the Hilt
// page. Draws only when something changes. Plain three.js, so the page doesn't
// have to load what the blade's 3D view needs.

import * as THREE from 'three';
import type { RGB } from '@kyberstation/engine';
import { hiltSize, type HiltDesign } from '@/lib/hilts';
import { INCH_3D } from './BladeGeometry';
import { buildHilt3D } from './HiltGeometry3D';
import { hiltMaterials, type HiltMaterials } from './hiltMaterials';

/** Narrow, like a long lens, so the near end doesn't look fatter. Same as the blade's 3D view. */
const FOV = 12;
const TOP_LEFT = new THREE.Vector3(-0.45, 1, 0.75);

/** Metal only looks like metal with something to reflect: bright windows above and behind, dark between them. */
function room(): THREE.Scene {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#23282f');
  const panel = (light: number, at: [x: number, y: number, z: number], size: [w: number, h: number], color = '#ffffff') => {
    const made = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(light), side: THREE.DoubleSide }));
    made.position.set(...at);
    made.lookAt(0, 0, 0);
    scene.add(made);
  };
  panel(7, [0, 4, 2.5], [12, 1.8]);
  panel(1.8, [0, 1.2, 5], [12, 2.4]);
  panel(0.8, [0, -3, 4], [12, 2], '#9fb4d0');
  panel(2, [0, 1, -5], [12, 3]);
  // For the ends, when it is turned.
  panel(1.6, [6, 1.6, 2], [3, 3]);
  panel(1.6, [-6, 1.6, 2], [3, 3]);
  return scene;
}

export class HiltStage {
  /** In the hilt on show. */
  triangles = 0;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.01, 20);
  /** Turned by hand. Inside it the hilt lies on its side with its middle at 0. */
  private held = new THREE.Group();
  private hilt = new THREE.Group();
  private materials: HiltMaterials | null = null;
  private surroundings: THREE.WebGLRenderTarget;
  private length = 1;
  /** From the middle to the end of a guard, or as far as the hilt bends. */
  private reach = 1;
  private frame = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    const filter = new THREE.PMREMGenerator(this.renderer);
    const scene = room();
    this.surroundings = filter.fromScene(scene, 0.02);
    filter.dispose();
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      o.material.dispose();
    });
    this.scene.environment = this.surroundings.texture;
    const sun = new THREE.DirectionalLight('#ffffff', 1);
    sun.position.copy(TOP_LEFT);
    this.hilt.rotation.z = -Math.PI / 2;
    this.held.add(this.hilt);
    this.scene.add(sun, this.held);
  }

  show(design: HiltDesign): void {
    this.clear();
    const solids = buildHilt3D(design);
    this.materials = hiltMaterials(solids, this.renderer.capabilities.getMaxAnisotropy());
    this.triangles = 0;
    for (const { geometry, material } of solids) {
      this.hilt.add(new THREE.Mesh(geometry, this.materials.of(material)));
      this.triangles += (geometry.index ?? geometry.getAttribute('position')).count / 3;
    }
    const size = hiltSize(design);
    this.length = (size?.length ?? 11) * INCH_3D;
    this.reach = ((size?.picture ?? 2) / 2) * INCH_3D;
    this.hilt.position.x = this.length / 2;
    this.fit();
  }

  /** What the crystal chamber shows. */
  light(color: RGB | null): void {
    this.materials?.light(color);
    this.draw();
  }

  /** In degrees: `round` brings the ends nearer, `roll` turns it like a pencil between your fingers. */
  turn(round: number, roll: number): void {
    this.held.rotation.set(THREE.MathUtils.degToRad(roll), THREE.MathUtils.degToRad(round), 0, 'YXZ');
    this.draw();
  }

  resize(width: number, height: number, pixelRatio: number): void {
    if (width < 1 || height < 1) return;
    this.renderer.setPixelRatio(Math.min(pixelRatio, 2));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.fit();
  }

  /** The longest hilt fits, so a longer one looks longer. A crossguard fits too. */
  private fit(): void {
    const half = Math.tan((FOV * Math.PI) / 360);
    this.camera.position.set(0, 0, Math.max((7 * INCH_3D) / this.camera.aspect, 1.12 * this.reach) / half);
    this.camera.updateProjectionMatrix();
    this.draw();
  }

  /** A still from the side, without depth, as large as the flat drawing of `units` across. */
  picture(width: number, height: number, units: number): string {
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    const [across, half] = [((units / 24) * INCH_3D) / 2, this.length / 2];
    const flat = new THREE.OrthographicCamera(-half, half, across, -across, 0.01, 20);
    flat.position.z = 3;
    this.renderer.render(this.scene, flat);
    return this.renderer.domElement.toDataURL();
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.clear();
    this.surroundings.dispose();
    this.renderer.dispose();
    // A browser keeps only so many of these. Not while the canvas stays: it can't get another.
    if (!this.renderer.domElement.isConnected) this.renderer.forceContextLoss();
  }

  private clear(): void {
    for (const mesh of [...this.hilt.children]) {
      this.hilt.remove(mesh);
      if (mesh instanceof THREE.Mesh) mesh.geometry.dispose();
    }
    this.materials?.dispose();
    this.materials = null;
  }

  private draw(): void {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.renderer.render(this.scene, this.camera));
  }
}
