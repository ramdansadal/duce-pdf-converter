import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import {
  colorsFor,
  createBuildingGroup,
  displayHeightFor,
  extrudePolygon,
  polygonToShape,
  replaceBuildingGeometry,
  disposeObject,
} from '../src/geometry.js';

const model = JSON.parse(readFileSync(new URL('../data/campus-model.json', import.meta.url), 'utf8'));
const defaults = model.displayDefaults;

test('local data has the expected reviewed counts and null Microsoft heights', () => {
  assert.equal(model.buildings.length, 95);
  assert.equal(model.crossing.length, 2);
  assert.equal(model.microsoft.filter((feature) => feature.containment === 'contained').length, 61);
  assert.equal(model.microsoft.filter((feature) => feature.containment === 'contained' && feature.intersectsOsm).length, 57);
  assert.ok(model.microsoft.every((feature) => feature.heightM === null && feature.confidence === null));
  assert.equal(model.buildings.filter((building) => building.sample.heightM === 0).length, 17);
});

test('extrusion maps local east/north/depth to east/up/south coordinates', () => {
  const geometry = extrudePolygon({
    outer: [[0, 0], [10, 0], [10, 10], [0, 10]],
    holes: [],
  }, 6);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  assert.ok(Math.abs(box.min.x) < 1e-6);
  assert.ok(Math.abs(box.max.x - 10) < 1e-6);
  assert.ok(Math.abs(box.min.y) < 1e-6);
  assert.ok(Math.abs(box.max.y - 6) < 1e-6);
  assert.ok(Math.abs(box.min.z + 10) < 1e-6);
  assert.ok(Math.abs(box.max.z) < 1e-6);
  geometry.dispose();
});

test('school relation retains its inner ring as a Shape hole', () => {
  const relation = model.buildings.find((building) => building.osmType === 'relation');
  assert.ok(relation);
  assert.equal(relation.polygons.length, 1);
  assert.equal(relation.polygons[0].holes.length, 1);
  const shape = polygonToShape(relation.polygons[0]);
  assert.equal(shape.holes.length, 1);
});

test('height modes never turn a zero sample into a claimed measured height', () => {
  const positive = model.buildings.find((building) => building.sample.heightM > 0);
  const zero = model.buildings.find((building) => building.sample.heightM === 0);
  assert.equal(displayHeightFor(positive, 'sample', defaults), positive.sample.heightM);
  assert.equal(displayHeightFor(zero, 'sample', defaults), defaults.zeroSampleDisplayM);
  assert.equal(displayHeightFor(zero, 'uniform', defaults), defaults.uniformHeightM);
  assert.equal(zero.sample.heightStatus, 'zero-unknown');
  assert.equal(colorsFor(zero, 'sample').wall, 0x515d66);
  assert.throws(() => displayHeightFor(positive, 'mystery', defaults));
});

test('all OSM polygons can be converted into renderable building groups', () => {
  const groups = [];
  for (const building of [...model.buildings, ...model.crossing]) {
    const object = createBuildingGroup(building, 'sample', defaults, {
      isCrossing: building.containment !== 'contained',
    });
    groups.push(object.group);
    assert.equal(object.pickMeshes.length, building.polygons.length, building.id);
    assert.equal(object.heightM > 0, true, building.id);
    for (const mesh of object.pickMeshes) {
      assert.ok(mesh.geometry.attributes.position.count > 0, building.id);
      assert.ok(Number.isFinite(mesh.geometry.boundingSphere.radius), building.id);
    }
  }
  groups.forEach(disposeObject);
});

test('switching modes replaces geometry and preserves building identity', () => {
  const building = model.buildings.find((item) => item.sample.heightM > 0);
  const object = createBuildingGroup(building, 'sample', defaults);
  const id = object.group.userData.buildingId;
  const oldHeight = object.heightM;
  const newHeight = replaceBuildingGeometry(object, building, 'uniform', defaults);
  assert.equal(newHeight, defaults.uniformHeightM);
  assert.notEqual(newHeight, oldHeight);
  assert.equal(object.group.userData.buildingId, id);
  assert.equal(object.pickMeshes[0].userData.displayHeightM, newHeight);
  object.pickMeshes[0].geometry.computeBoundingBox();
  assert.ok(Math.abs(object.pickMeshes[0].geometry.boundingBox.max.y - newHeight) < 1e-5);
  disposeObject(object.group);
});

test('viewer bounds are finite and centred around the local origin', () => {
  const [minX, minY, maxX, maxY] = model.crs.bounds;
  assert.ok([minX, minY, maxX, maxY].every(Number.isFinite));
  assert.ok(Math.abs(minX + maxX) < 0.002);
  assert.ok(Math.abs(minY + maxY) < 0.002);
  assert.ok(maxX - minX > 500 && maxY - minY > 500);
  assert.ok(model.crs.viewerAxes.includes('z=-north'));
});
