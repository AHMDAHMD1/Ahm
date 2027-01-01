import { Box3, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, TextureLoader, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Keep the procedural car in place until the replacement is ready to render.
export async function loadPlayerModel() {
  const url = new URL('./models/peugeot_206.glb', import.meta.url);
  const { scene } = await new GLTFLoader().loadAsync(url.href);
  scene.name = 'Peugeot 206 GLB';

  // Three.js resolves the GLB hierarchy and matrices before computing bounds.
  const bounds = new Box3().setFromObject(scene, true);
  const size = bounds.getSize(new Vector3());
  const center = bounds.getCenter(new Vector3());
  if (!Number.isFinite(size.lengthSq()) || size.z < 2 || size.z > 5) {
    throw new Error('Unexpected Peugeot model bounds');
  }

  const scale = 3.83 / size.z;
  scene.scale.setScalar(scale);
  scene.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  scene.traverse((object) => {
    if (!object.isMesh || !object.material?.name) return;
    const name = object.material.name;
    if (name === 'remapelegybod1' || /^remapelegybody1(?:\.|$)/i.test(name)) {
      object.material = object.material.clone();
      const glass = name === 'remapelegybod1';
      object.material.color.setHex(glass ? 0x050608 : 0xc1121f);
      // Broaden sharp specular highlights without changing the authored normals.
      object.material.roughness = glass ? 0.25 : 0.31;
      object.material.envMapIntensity = glass ? 0.9 : 0.72;
    }
  });

  new TextureLoader().load(new URL('./images/rear-plate.webp', import.meta.url).href, (map) => {
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    const plate = new Mesh(new PlaneGeometry(.39 / scale, .082 / scale), new MeshBasicMaterial({ map }));
    plate.name = 'Iranian rear plate';
    plate.rotation.y = Math.PI;
    plate.position.copy(new Vector3(0, .79, -1.864).sub(scene.position).divideScalar(scale));
    scene.add(plate);
  });
  return scene;
}
