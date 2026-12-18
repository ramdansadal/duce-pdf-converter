import * as THREE from 'three';

export const BASE_COLORS = {
  sampleWall: 0x2f766d,
  sampleRoof: 0x78b7a4,
  reviewWall: 0x9a6a2f,
  reviewRoof: 0xd3a75f,
  unknownWall: 0x515d66,
  unknownRoof: 0x7f8b95,
  uniformWall: 0x356f86,
  uniformRoof: 0x72a9ba,
  crossingWall: 0x87518d,
  crossingRoof: 0xc083c5,
  edge: 0xd8eee7,
  selected: 0xffd166,
  boundary: 0x8bd4c0,
  microsoft: 0xd0a3ff,
  microsoftUnmatched: 0xffb86b,
};

export function polygonToShape(polygon) {
  const shape = new THREE.Shape(
    polygon.outer.map(([x, north]) => new THREE.Vector2(x, north)),
  );
  for (const ring of polygon.holes || []) {
    shape.holes.push(
      new THREE.Path(ring.map(([x, north]) => new THREE.Vector2(x, north))),
    );
  }
  return shape;
}

/**
 * Polygon coordinates are [east, north]. Extrusion starts along local +Z;
 * rotating -90° about X maps that depth to world +Y and north to world -Z.
 */
export function extrudePolygon(polygon, heightM) {
  if (!Number.isFinite(heightM) || heightM <= 0) {
    throw new Error(`Extrusion height must be positive: ${heightM}`);
  }
  const geometry = new THREE.ExtrudeGeometry(polygonToShape(polygon), {
    depth: heightM,
    steps: 1,
    bevelEnabled: false,
    curveSegments: 1,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

export function flatPolygonGeometry(polygon) {
  const geometry = new THREE.ShapeGeometry(polygonToShape(polygon), 1);
  geometry.rotateX(-Math.PI / 2);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

export function ringToWorldPoints(ring, y = 0, close = true) {
  const points = ring.map(([x, north]) => new THREE.Vector3(x, y, -north));
  if (close && points.length && !points[0].equals(points[points.length - 1])) {
    points.push(points[0].clone());
  }
  return points;
}

export function createRingLine(ring, color, opacity = 1, y = 0) {
  const geometry = new THREE.BufferGeometry().setFromPoints(ringToWorldPoints(ring, y));
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    depthTest: true,
  });
  const line = new THREE.Line(geometry, material);
  line.frustumCulled = false;
  return line;
}

export function displayHeightFor(building, mode, defaults) {
  if (mode === 'uniform') return defaults.uniformHeightM;
  if (mode === 'sample') {
    return building.sample.heightM > 0
      ? building.sample.heightM
      : defaults.zeroSampleDisplayM;
  }
  throw new Error(`Unknown height mode: ${mode}`);
}

export function colorsFor(building, mode, isCrossing = false) {
  if (isCrossing) {
    return { wall: BASE_COLORS.crossingWall, roof: BASE_COLORS.crossingRoof };
  }
  if (mode === 'uniform') {
    return { wall: BASE_COLORS.uniformWall, roof: BASE_COLORS.uniformRoof };
  }
  if (building.sample.heightM <= 0) {
    return { wall: BASE_COLORS.unknownWall, roof: BASE_COLORS.unknownRoof };
  }
  if (building.sample.presence < 0.5) {
    return { wall: BASE_COLORS.reviewWall, roof: BASE_COLORS.reviewRoof };
  }
  return { wall: BASE_COLORS.sampleWall, roof: BASE_COLORS.sampleRoof };
}

export function createBuildingGroup(building, mode, defaults, options = {}) {
  const { isCrossing = false } = options;
  const heightM = displayHeightFor(building, mode, defaults);
  const colors = colorsFor(building, mode, isCrossing);
  const group = new THREE.Group();
  group.name = `${isCrossing ? 'REVIEW_CROSSING' : 'OSM'}_${building.id}`;
  group.userData = {
    buildingId: building.id,
    source: 'OpenStreetMap',
    containment: building.containment,
    displayHeightM: heightM,
    heightMode: mode,
    rawModelledSampleM: building.sample.heightM,
    heightStatus: building.sample.heightStatus,
    disclaimer: 'Schematic visualization only; not a measured or validated building height',
  };

  const pickMeshes = [];
  const edgeMaterials = [];
  const surfaceMaterials = [];

  building.polygons.forEach((polygon, polygonIndex) => {
    const geometry = extrudePolygon(polygon, heightM);
    const roofMaterial = new THREE.MeshStandardMaterial({
      color: colors.roof,
      roughness: 0.82,
      metalness: 0.02,
    });
    const wallMaterial = new THREE.MeshStandardMaterial({
      color: colors.wall,
      roughness: 0.9,
      metalness: 0.0,
    });
    const mesh = new THREE.Mesh(geometry, [roofMaterial, wallMaterial]);
    mesh.name = `${building.id}_polygon_${polygonIndex}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = {
      buildingId: building.id,
      displayHeightM: heightM,
      rawModelledSampleM: building.sample.heightM,
      heightMode: mode,
      heightStatus: building.sample.heightStatus,
    };
    group.add(mesh);
    pickMeshes.push(mesh);
    surfaceMaterials.push(roofMaterial, wallMaterial);

    const edgeMaterial = new THREE.LineBasicMaterial({
      color: BASE_COLORS.edge,
      transparent: true,
      opacity: isCrossing ? 0.65 : 0.2,
      depthTest: true,
    });
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 28), edgeMaterial);
    edges.name = `${mesh.name}_edges`;
    edges.renderOrder = 2;
    edges.userData.isPresentationHelper = true;
    group.add(edges);
    edgeMaterials.push(edgeMaterial);
  });

  return { group, pickMeshes, edgeMaterials, surfaceMaterials, heightM };
}

export function replaceBuildingGeometry(buildingObject, building, mode, defaults, isCrossing = false) {
  const heightM = displayHeightFor(building, mode, defaults);
  const colors = colorsFor(building, mode, isCrossing);
  const meshPairs = [];
  buildingObject.group.children.forEach((child) => {
    if (child.isMesh) meshPairs.push(child);
  });

  meshPairs.forEach((mesh, index) => {
    const oldGeometry = mesh.geometry;
    const oldEdges = buildingObject.group.children.find(
      (child) => child.isLineSegments && child.name === `${mesh.name}_edges`,
    );
    const geometry = extrudePolygon(building.polygons[index], heightM);
    mesh.geometry = geometry;
    mesh.userData.displayHeightM = heightM;
    mesh.userData.heightMode = mode;
    oldGeometry.dispose();

    const [roofMaterial, wallMaterial] = mesh.material;
    roofMaterial.color.setHex(colors.roof);
    wallMaterial.color.setHex(colors.wall);
    roofMaterial.emissive.setHex(0x000000);
    wallMaterial.emissive.setHex(0x000000);

    if (oldEdges) {
      oldEdges.geometry.dispose();
      oldEdges.geometry = new THREE.EdgesGeometry(geometry, 28);
      oldEdges.material.color.setHex(BASE_COLORS.edge);
      oldEdges.material.opacity = isCrossing ? 0.65 : 0.2;
    }
  });
  buildingObject.group.userData.displayHeightM = heightM;
  buildingObject.group.userData.heightMode = mode;
  buildingObject.heightM = heightM;
  return heightM;
}

export function setBuildingSelected(buildingObject, selected) {
  if (!buildingObject) return;
  buildingObject.edgeMaterials.forEach((material) => {
    material.color.setHex(selected ? BASE_COLORS.selected : BASE_COLORS.edge);
    material.opacity = selected ? 1 : (buildingObject.group.userData.containment === 'contained' ? 0.2 : 0.65);
  });
  buildingObject.surfaceMaterials.forEach((material) => {
    material.emissive.setHex(selected ? 0x5a4300 : 0x000000);
    material.emissiveIntensity = selected ? 0.42 : 1;
  });
}

export function disposeObject(root) {
  root.traverse((object) => {
    if (object.geometry) object.geometry.dispose();
    if (object.material) {
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => material.dispose());
    }
  });
}
