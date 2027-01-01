import { Box3, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Raycaster, SRGBColorSpace, TextureLoader, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export async function loadShahin() {
  const { scene } = await new GLTFLoader().loadAsync(new URL('./models/saipa_shahin.glb?v=rear-2', import.meta.url).href);
  const car = new Group();
  car.name = 'Saipa Shahin';
  scene.rotation.y = Math.PI / 2; // source front (-X) becomes game front (+Z)
  const bounds = new Box3().setFromObject(scene, true);
  const center = bounds.getCenter(new Vector3());
  const length = bounds.max.z - bounds.min.z;
  if (!Number.isFinite(length) || length <= 0) throw new Error('Invalid Shahin geometry');
  const scale = 4.45 / length;
  scene.scale.setScalar(scale);
  scene.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  car.add(scene);
  car.updateMatrixWorld(true);

  const loader = new TextureLoader();
  const ray = new Raycaster();
  const behind = new Vector3(0, 0, 1);
  await Promise.all([
    ['saipa-rear-badge.svg', 'Saipa rear badge', 0, 1.105, .12, .114],
    ['shahin-rear-plate.webp', 'Iranian rear plate', 0, .890, .76, .160],
    ['shahin-rear-wordmark.webp', 'Shahin rear wordmark', -.489, 1.115, .30, .079],
  ].map(async ([file, name, x, y, width, height]) => {
    const map = await loader.loadAsync(new URL(`./images/${file}?v=rear-7`, import.meta.url).href);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    let z = Infinity;
    const samples = [-.5, -.375, -.25, -.125, 0, .125, .25, .375, .5];
    for (const dx of samples) for (const dy of samples) {
      ray.set(new Vector3(x + dx * width, y + dy * height, -5), behind);
      const hit = ray.intersectObject(scene, true)[0];
      if (hit) z = Math.min(z, hit.point.z);
    }
    if (!Number.isFinite(z)) throw new Error(`Could not position ${name}`);
    const decal = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map, alphaTest: .45 }));
    decal.name = name;
    decal.rotation.y = Math.PI;
    decal.position.set(x, y, z - .004);
    car.add(decal);
  }));
  return car;
}
