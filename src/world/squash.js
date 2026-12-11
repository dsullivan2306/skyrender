import * as THREE from 'three';
import { BufferGeometryUtils } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Smoothness: shapes in one group that are painted the same and never move on their own are joined into one, so the
// iPad draws them all at once. Nothing looks different. `keep` lists meshes that have to stay separate.
function squash(group, keep = []) {
  const sets = new Map();
  for (const o of group.children) {
    if (!o.isMesh || o.isInstancedMesh || o.children.length || keep.includes(o) || o.material.transparent) continue;
    o.updateMatrix(); if (o.matrix.determinant() <= 0) continue;
    const key = [o.material.id, o.castShadow, o.receiveShadow, !!o.geometry.index, Object.keys(o.geometry.attributes).sort().join(',')].join('|');
    if (!sets.has(key)) sets.set(key, []); sets.get(key).push(o);
  }
  for (const list of sets.values()) {
    if (list.length < 2) continue;
    const geo = BufferGeometryUtils.mergeBufferGeometries(list.map(o => o.geometry.clone().applyMatrix4(o.matrix))); if (!geo) continue;
    const m = new THREE.Mesh(geo, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow;
    for (const o of list) group.remove(o); group.add(m);
  }
}
export { squash };
