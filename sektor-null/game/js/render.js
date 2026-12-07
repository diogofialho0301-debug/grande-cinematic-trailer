// Renderer und Nachbearbeitung (Umgebungsverdeckung, Bloom, Kantenglättung).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function createRenderer(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  return renderer;
}

export function createPipeline(renderer, scene, camera, vmScene, quality, vmCamera = camera) {
  const size = new THREE.Vector2(); renderer.getSize(size);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  let gtao = null;
  if (quality === 'high') {
    gtao = new GTAOPass(scene, camera, size.x, size.y);
    gtao.output = GTAOPass.OUTPUT.Default;
    gtao.blendIntensity = 0.85;
    gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 1.5, scale: 1, samples: 12 });
    composer.addPass(gtao);
  }
  const vm = new RenderPass(vmScene, vmCamera); vm.clear = false; vm.clearDepth = true; composer.addPass(vm);
  if (quality !== 'low') composer.addPass(new UnrealBloomPass(size, 0.32, 0.5, 0.92));
  if (quality !== 'low') composer.addPass(new SMAAPass(size.x * renderer.getPixelRatio(), size.y * renderer.getPixelRatio()));
  composer.addPass(new OutputPass());
  const onResize = () => {
    for (const c of [camera, vmCamera]) { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); }
    renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  };
  addEventListener('resize', onResize);
  return { composer, dispose() { removeEventListener('resize', onResize); composer.dispose?.(); }, render() { composer.render(); } };
}
