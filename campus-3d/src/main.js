import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import {
  BASE_COLORS,
  createBuildingGroup,
  createRingLine,
  flatPolygonGeometry,
  replaceBuildingGeometry,
  setBuildingSelected,
} from './geometry.js';

const $ = (selector) => document.querySelector(selector);
const dom = {
  host: $('#canvas-host'),
  viewport: $('#viewport'),
  loading: $('#loading'),
  fatal: $('#fatal-error'),
  fatalMessage: $('#fatal-error-message'),
  featureCount: $('#feature-count'),
  heightDescription: $('#height-mode-description'),
  heightBadge: $('#height-mode-badge'),
  scale: $('#vertical-scale'),
  scaleOutput: $('#vertical-scale-output'),
  labelsToggle: $('#toggle-labels'),
  boundaryToggle: $('#toggle-boundary'),
  crossingToggle: $('#toggle-crossing'),
  microsoftToggle: $('#toggle-microsoft'),
  labelsLayer: $('#labels-layer'),
  legend: $('#legend'),
  sourceContent: $('#source-content'),
  buildingCard: $('#building-card'),
  buildingContent: $('#building-content'),
  tooltip: $('#tooltip'),
  toast: $('#toast'),
  exportButton: $('#export-glb'),
  sidebar: $('#sidebar'),
  sidebarOpen: $('#sidebar-open'),
  sidebarClose: $('#sidebar-close'),
  sidebarScrim: $('#sidebar-scrim'),
  compass: $('.compass svg'),
};

const state = {
  data: null,
  mode: 'sample',
  verticalScale: 1,
  labelsEnabled: true,
  selectedId: null,
  buildings: new Map(),
  pickMeshes: [],
  labels: [],
  microsoftSeen: false,
  viewMode: 'perspective',
  userInteracted: false,
};

let scene;
let camera;
let renderer;
let controls;
let modelRoot;
let boundaryGroup;
let strictGroup;
let crossingGroup;
let microsoftGroup;
let raycaster;
let pointer;
let pointerStart = null;
let toastTimer = null;
let resizeObserver = null;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function formatNumber(value, maximumFractionDigits = 1) {
  return Number(value).toLocaleString(undefined, { maximumFractionDigits });
}

function buildingName(building) {
  return building.name || `Unnamed OSM ${building.osmType} ${building.osmId}`;
}

function validateModel(data) {
  if (data.schemaVersion !== 1) throw new Error('Unsupported campus data schema');
  if (!data.boundary || !Array.isArray(data.buildings) || !Array.isArray(data.crossing) || !Array.isArray(data.microsoft)) {
    throw new Error('Campus data is missing required layers');
  }
  if (data.buildings.length !== 95 || data.crossing.length !== 2) {
    throw new Error('Unexpected OSM feature counts; refusing to render an unverified dataset');
  }
  if (data.counts.microsoft.contained !== 61) {
    throw new Error('Unexpected Microsoft comparison count');
  }
  for (const building of [...data.buildings, ...data.crossing]) {
    if (!building.id || !building.polygons.length || !Number.isFinite(building.sample.heightM)) {
      throw new Error(`Invalid building record: ${building.id || 'unknown'}`);
    }
  }
}

async function loadModel() {
  const response = await fetch('./data/campus-model.json');
  if (!response.ok) throw new Error(`Could not load local campus data (HTTP ${response.status})`);
  const data = await response.json();
  validateModel(data);
  return data;
}

function setupScene() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d1d1f);
  scene.fog = new THREE.Fog(0x0d1d1f, 3000, 5500);

  const width = dom.host.clientWidth || window.innerWidth;
  const height = dom.host.clientHeight || window.innerHeight;
  camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 8000);

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.setAttribute('aria-label', 'Orbitable schematic 3D campus. Select a building for source and height details.');
  renderer.domElement.setAttribute('role', 'img');
  dom.host.appendChild(renderer.domElement);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !reduceMotion;
  controls.dampingFactor = 0.075;
  controls.minDistance = 28;
  controls.maxDistance = 6500;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.screenSpacePanning = false;
  controls.zoomSpeed = 0.85;
  controls.panSpeed = 0.75;
  controls.addEventListener('start', () => { state.userInteracted = true; });

  const hemisphere = new THREE.HemisphereLight(0xd9efe8, 0x182524, 1.75);
  scene.add(hemisphere);
  const sun = new THREE.DirectionalLight(0xffefd4, 2.65);
  sun.position.set(-280, 430, 240);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -430;
  sun.shadow.camera.right = 430;
  sun.shadow.camera.top = 430;
  sun.shadow.camera.bottom = -430;
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 1200;
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.35;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x9ab8d8, 0.55);
  fill.position.set(300, 180, -260);
  scene.add(fill);

  const groundGeometry = new THREE.PlaneGeometry(6000, 6000);
  groundGeometry.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(
    groundGeometry,
    new THREE.MeshStandardMaterial({ color: 0x12292a, roughness: 1, metalness: 0 }),
  );
  ground.position.y = -0.12;
  ground.receiveShadow = true;
  scene.add(ground);

  const grid = new THREE.GridHelper(2400, 120, 0x42635e, 0x29423f);
  grid.position.y = -0.09;
  grid.material.transparent = true;
  grid.material.opacity = 0.28;
  grid.material.depthWrite = false;
  scene.add(grid);

  modelRoot = new THREE.Group();
  modelRoot.name = 'DUCE_CHANGOMBE_SCHEMATIC_NOT_SURVEYED';
  scene.add(modelRoot);
  boundaryGroup = new THREE.Group();
  boundaryGroup.name = 'OSM_CAMPUS_BOUNDARY_NOT_CADASTRAL';
  strictGroup = new THREE.Group();
  strictGroup.name = 'OSM_95_STRICT_BUILDINGS';
  crossingGroup = new THREE.Group();
  crossingGroup.name = 'OSM_2_BOUNDARY_CROSSING_REVIEW';
  crossingGroup.visible = false;
  microsoftGroup = new THREE.Group();
  microsoftGroup.name = 'MICROSOFT_SUPPLIED_COMPARISON_NO_HEIGHTS';
  microsoftGroup.visible = false;
  modelRoot.add(boundaryGroup, strictGroup, crossingGroup, microsoftGroup);

  raycaster = new THREE.Raycaster();
  pointer = new THREE.Vector2();
  setupPointerEvents();
  resizeObserver = new ResizeObserver(resizeRenderer);
  resizeObserver.observe(dom.host);
}

function buildBoundary() {
  for (const polygon of state.data.boundary.polygons) {
    const geometry = flatPolygonGeometry(polygon);
    const material = new THREE.MeshStandardMaterial({
      color: 0x28594e,
      roughness: 1,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = -0.035;
    mesh.receiveShadow = true;
    mesh.name = 'Campus working boundary fill';
    boundaryGroup.add(mesh);
    boundaryGroup.add(createRingLine(polygon.outer, BASE_COLORS.boundary, 0.9, 0.025));
    for (const hole of polygon.holes || []) {
      boundaryGroup.add(createRingLine(hole, BASE_COLORS.boundary, 0.65, 0.025));
    }
  }
  boundaryGroup.userData = {
    source: 'OpenStreetMap way 952873318',
    note: 'Working selection boundary; not an official surveyed cadastral boundary',
  };
}

function buildBuildings() {
  const defaults = state.data.displayDefaults;
  for (const building of state.data.buildings) {
    const object = createBuildingGroup(building, state.mode, defaults);
    strictGroup.add(object.group);
    state.buildings.set(building.id, { data: building, object, isCrossing: false });
    state.pickMeshes.push(...object.pickMeshes);
  }
  for (const building of state.data.crossing) {
    const object = createBuildingGroup(building, state.mode, defaults, { isCrossing: true });
    crossingGroup.add(object.group);
    state.buildings.set(building.id, { data: building, object, isCrossing: true });
    state.pickMeshes.push(...object.pickMeshes);
  }
}

function buildMicrosoftLayer() {
  let containedCount = 0;
  for (const feature of state.data.microsoft) {
    if (feature.containment !== 'contained') continue;
    containedCount += 1;
    const color = feature.intersectsOsm ? BASE_COLORS.microsoft : BASE_COLORS.microsoftUnmatched;
    for (const polygon of feature.polygons) {
      for (const ring of [polygon.outer, ...(polygon.holes || [])]) {
        const line = createRingLine(ring, color, 0.68, 0.11);
        line.material.depthTest = false;
        line.renderOrder = 4;
        line.userData = {
          source: 'Microsoft supplied derivative',
          sourceIndex: feature.sourceIndex,
          heightM: null,
          confidence: null,
          bestOsmWayId: feature.bestOsmWayId,
          bestIou: feature.bestIou,
        };
        microsoftGroup.add(line);
      }
    }
  }
  microsoftGroup.userData = {
    containedOutlines: containedCount,
    warning: 'Supplied bbox derivative; not completeness-verified or merged with OSM; every height and confidence value is null',
  };
  if (containedCount !== 61) throw new Error('Microsoft layer count mismatch');
}

function buildLabels() {
  for (const building of state.data.buildings.filter((item) => item.name)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'building-label';
    button.dataset.buildingId = building.id;
    button.setAttribute('aria-label', `Select ${building.name}`);
    const name = document.createElement('span');
    name.textContent = building.name;
    const height = document.createElement('small');
    height.textContent = 'model sample unverified';
    button.append(name, height);
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      selectBuilding(building.id);
    });
    dom.labelsLayer.appendChild(button);
    state.labels.push({ building, element: button, heightElement: height });
  }
}

function updateLabels() {
  if (!camera || !renderer) return;
  const width = dom.host.clientWidth;
  const height = dom.host.clientHeight;
  for (const label of state.labels) {
    const record = state.buildings.get(label.building.id);
    const displayHeight = record.object.heightM * state.verticalScale;
    const point = new THREE.Vector3(
      label.building.labelPoint[0],
      displayHeight + 5,
      -label.building.labelPoint[1],
    );
    point.project(camera);
    const visible = state.labelsEnabled && point.z >= -1 && point.z <= 1 &&
      point.x >= -1.08 && point.x <= 1.08 && point.y >= -1.08 && point.y <= 1.08;
    label.element.hidden = !visible;
    if (!visible) continue;
    const rawX = (point.x * 0.5 + 0.5) * width;
    const rawY = (-point.y * 0.5 + 0.5) * height;
    const labelWidth = label.element.offsetWidth;
    const labelHeight = label.element.offsetHeight;
    const x = THREE.MathUtils.clamp(rawX, labelWidth / 2 + 6, width - labelWidth / 2 - 6);
    const y = THREE.MathUtils.clamp(rawY, labelHeight + 64, height - 42);
    label.element.style.left = `${x}px`;
    label.element.style.top = `${y}px`;
    const arrowCenter = THREE.MathUtils.clamp(rawX - (x - labelWidth / 2), 10, labelWidth - 10);
    label.element.style.setProperty('--label-arrow-x', `${arrowCenter - 4}px`);
    label.element.classList.toggle('selected', state.selectedId === label.building.id);
    label.heightElement.textContent = state.mode === 'uniform'
      ? 'uniform display · not measured'
      : label.building.sample.heightM > 0
        ? `${formatNumber(label.building.sample.heightM)} m model sample · unverified`
        : 'zero sample · height unknown';
  }
  if (controls) dom.compass.style.transform = `rotate(${-controls.getAzimuthalAngle()}rad)`;
}

function fittedCameraDistance() {
  const [minX, minY, maxX, maxY] = state.data.crs.bounds;
  const radius = Math.hypot(maxX - minX, maxY - minY) / 2;
  const verticalFov = THREE.MathUtils.degToRad(camera.fov);
  const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * camera.aspect);
  const limitingFov = Math.min(verticalFov, horizontalFov);
  const margin = camera.aspect < 0.75 ? 1.08 : camera.aspect < 1 ? 0.94 : 0.78;
  return radius / Math.tan(limitingFov / 2) * margin;
}

function getCampusFitPoints() {
  const points = [];
  const addPolygon = (polygon, y) => {
    for (const ring of [polygon.outer, ...(polygon.holes || [])]) {
      for (const [x, north] of ring) points.push(new THREE.Vector3(x, y, -north));
    }
  };
  for (const polygon of state.data.boundary.polygons) addPolygon(polygon, 0);
  for (const record of state.buildings.values()) {
    if (record.isCrossing && !crossingGroup.visible) continue;
    const roofY = record.object.heightM * state.verticalScale + 6;
    for (const polygon of record.data.polygons) {
      addPolygon(polygon, 0);
      addPolygon(polygon, roofY);
    }
  }
  return points;
}

function computeProjectedBounds(points) {
  camera.updateMatrixWorld(true);
  const projected = new THREE.Vector3();
  const bounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  for (const point of points) {
    projected.copy(point).project(camera);
    bounds.minX = Math.min(bounds.minX, projected.x);
    bounds.maxX = Math.max(bounds.maxX, projected.x);
    bounds.minY = Math.min(bounds.minY, projected.y);
    bounds.maxY = Math.max(bounds.maxY, projected.y);
  }
  return bounds;
}

function projectedFitBounds() {
  if (!camera || !state.data) return null;
  return computeProjectedBounds(getCampusFitPoints());
}

function fitCameraToDirection(direction) {
  const [minX, minY, maxX, maxY] = state.data.crs.bounds;
  const target = new THREE.Vector3((minX + maxX) / 2, 0, -(minY + maxY) / 2);
  const points = getCampusFitPoints();
  let distance = fittedCameraDistance();

  // Fit and centre actual projected vertices rather than relying on a bounding-
  // sphere guess. This handles perspective distortion, roofs and narrow screens.
  for (let iteration = 0; iteration < 12; iteration += 1) {
    camera.position.copy(target).addScaledVector(direction, distance);
    camera.lookAt(target);
    const bounds = computeProjectedBounds(points);
    const centerX = (bounds.minX + bounds.maxX) / 2;
    const centerY = (bounds.minY + bounds.maxY) / 2;
    const maxAbsolute = Math.max(
      Math.abs(bounds.minX), Math.abs(bounds.maxX),
      Math.abs(bounds.minY), Math.abs(bounds.maxY),
    );
    const ratio = maxAbsolute / 0.82;
    if (Math.abs(ratio - 1) < 0.025 && Math.abs(centerX) < 0.025 && Math.abs(centerY) < 0.025) break;

    distance = THREE.MathUtils.clamp(
      distance * THREE.MathUtils.clamp(ratio, 0.75, 1.35),
      controls.minDistance,
      controls.maxDistance,
    );

    // Moving camera and target together recentres the projection without changing
    // the viewing direction. Damping avoids oscillation on oblique mobile views.
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    const halfHeight = distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const halfWidth = halfHeight * camera.aspect;
    const offset = right.multiplyScalar(centerX * halfWidth * 0.72)
      .add(up.multiplyScalar(centerY * halfHeight * 0.72));
    target.add(offset);
  }

  controls.target.copy(target);
  camera.position.copy(target).addScaledVector(direction, distance);
  camera.lookAt(target);
  controls.update();
}

function resetView() {
  if (!camera || !controls || !state.data) return;
  state.viewMode = 'perspective';
  state.userInteracted = false;
  camera.up.set(0, 1, 0);
  const direction = camera.aspect < 0.75
    ? new THREE.Vector3(0.45, 1.3, 0.75).normalize()
    : new THREE.Vector3(0.82, 0.72, 1).normalize();
  fitCameraToDirection(direction);
}

function topView(notify = true) {
  if (!camera || !controls || !state.data) return;
  state.viewMode = 'top';
  state.userInteracted = false;
  camera.up.set(0, 0, -1);
  fitCameraToDirection(new THREE.Vector3(0, 1, 0.0001).normalize());
  if (notify) showToast('Top view: north is up. Geometry is in local EPSG:32737 metres.');
}

function resizeRenderer() {
  if (!renderer || !camera) return;
  const width = dom.host.clientWidth;
  const height = dom.host.clientHeight;
  if (!width || !height) return;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  if (state.data && !state.userInteracted) {
    if (state.viewMode === 'top') topView(false);
    else resetView();
  }
}

function isVisibleInHierarchy(object) {
  let current = object;
  while (current) {
    if (!current.visible) return false;
    current = current.parent;
  }
  return true;
}

function pickBuilding(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const candidates = state.pickMeshes.filter(isVisibleInHierarchy);
  const hits = raycaster.intersectObjects(candidates, false);
  return hits.length ? hits[0].object.userData.buildingId : null;
}

function setupPointerEvents() {
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', (event) => {
    pointerStart = { x: event.clientX, y: event.clientY, button: event.button };
    dom.tooltip.hidden = true;
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!pointerStart || pointerStart.button !== 0) return;
    const movement = Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y);
    pointerStart = null;
    if (movement > 6) return;
    const id = pickBuilding(event);
    if (id) selectBuilding(id);
    else clearSelection();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || event.buttons) {
      dom.tooltip.hidden = true;
      return;
    }
    const id = pickBuilding(event);
    if (!id) {
      dom.tooltip.hidden = true;
      canvas.style.cursor = 'grab';
      return;
    }
    const building = state.buildings.get(id).data;
    const sample = building.sample;
    dom.tooltip.innerHTML = `<strong>${escapeHtml(buildingName(building))}</strong><span>${
      state.mode === 'uniform'
        ? 'Uniform 6 m display · not measured'
        : sample.heightM > 0
          ? `${formatNumber(sample.heightM)} m model sample · unverified`
          : 'Zero sample · height unknown'
    }</span>`;
    const viewportRect = dom.viewport.getBoundingClientRect();
    const left = Math.min(event.clientX - viewportRect.left + 14, viewportRect.width - 240);
    const top = Math.min(event.clientY - viewportRect.top + 14, viewportRect.height - 70);
    dom.tooltip.style.left = `${Math.max(8, left)}px`;
    dom.tooltip.style.top = `${Math.max(8, top)}px`;
    dom.tooltip.hidden = false;
    canvas.style.cursor = 'pointer';
  });
  canvas.addEventListener('pointerleave', () => { dom.tooltip.hidden = true; });
}

function selectBuilding(id) {
  const record = state.buildings.get(id);
  if (!record || !isVisibleInHierarchy(record.object.group)) return;
  if (state.selectedId && state.selectedId !== id) {
    setBuildingSelected(state.buildings.get(state.selectedId)?.object, false);
  }
  state.selectedId = id;
  setBuildingSelected(record.object, true);
  renderBuildingCard(record);
  dom.buildingCard.hidden = false;
  dom.tooltip.hidden = true;
}

function clearSelection() {
  if (state.selectedId) setBuildingSelected(state.buildings.get(state.selectedId)?.object, false);
  state.selectedId = null;
  dom.buildingCard.hidden = true;
}

function renderBuildingCard(record) {
  const { data: building, object, isCrossing } = record;
  const sample = building.sample;
  const displayHeight = object.heightM;
  const effectiveHeight = displayHeight * state.verticalScale;
  const levels = building.tags['building:levels'];
  const osmUrl = `https://www.openstreetmap.org/${building.osmType}/${building.osmId}`;
  const containment = isCrossing
    ? `Crosses working boundary · ${(building.campusAreaFraction * 100).toFixed(1)}% of GIS area inside`
    : 'Wholly inside working OSM boundary';
  const heightWarning = state.mode === 'uniform'
    ? 'Uniform 6 m is a layout display device, not an observation for this building.'
    : sample.heightM > 0
      ? 'This extrusion uses one unverified Google model pixel. It is not a measured roof or polygon-zonal height.'
      : 'The saved model sample is zero. Zero is treated as unknown here and shown as a 0.12 m grey slab—not as a measured zero-height building.';

  dom.buildingContent.innerHTML = `
    <p class="building-kicker">OSM ${escapeHtml(building.osmType)} · ${escapeHtml(building.osmId)}</p>
    <h2>${escapeHtml(buildingName(building))}</h2>
    <div class="detail-tags">
      <span class="detail-tag">building=${escapeHtml(building.tags.building || 'not tagged')}</span>
      <span class="detail-tag">levels=${escapeHtml(levels ?? 'not tagged')}</span>
      ${isCrossing ? '<span class="detail-tag">boundary review</span>' : ''}
    </div>
    <div class="building-warning">${escapeHtml(heightWarning)}</div>
    <dl class="detail-list">
      <dt>Display extrusion</dt><dd>${formatNumber(displayHeight, 2)} m${state.verticalScale === 1 ? '' : ` → ${formatNumber(effectiveHeight, 2)} m scaled`}</dd>
      <dt>Google b2 sample</dt><dd>${formatNumber(sample.heightM, 2)} m · modelled</dd>
      <dt>Sample status</dt><dd>${sample.heightM > 0 ? 'Positive, unverified' : 'Zero → unknown'}</dd>
      <dt>Google b3 presence</dt><dd>${sample.presence.toFixed(2)} · uncalibrated</dd>
      <dt>Fractional count b1</dt><dd>${sample.fractionalCount.toFixed(4)}</dd>
      <dt>Footprint area</dt><dd>${formatNumber(building.areaM2)} m² · GIS</dd>
      <dt>Selection</dt><dd>${escapeHtml(containment)}</dd>
      <dt>Sample coordinate</dt><dd>${sample.lon.toFixed(7)}, ${sample.lat.toFixed(7)}</dd>
    </dl>
    ${levels === '0' ? '<p class="fine-print">OSM building:levels=0 is retained as a tag anomaly; it is not interpreted as zero height.</p>' : ''}
    <a class="source-link" href="${escapeHtml(osmUrl)}" target="_blank" rel="noopener noreferrer">Open OSM feature ↗</a><br>
    <a class="source-link" href="${escapeHtml(sample.queryUrl)}" target="_blank" rel="noopener noreferrer">Open exact Google point query ↗</a>
    <p class="fine-print">Area is calculated in EPSG:32737, not surveyed. Presence is not a probability. No façade, roof shape, or real-world accuracy is asserted.</p>
  `;
}

function updateFeatureCount() {
  const parts = [`${state.data.counts.strictBuildings} OSM buildings`];
  if (dom.crossingToggle.checked) parts.push('+2 crossing review');
  if (dom.microsoftToggle.checked) parts.push('61 Microsoft outlines');
  dom.featureCount.textContent = parts.join(' · ');
}

function renderLegend() {
  const items = [];
  if (state.mode === 'uniform') {
    items.push(['#72a9ba', 'Uniform 6 m display — not height data']);
  } else {
    items.push(['#78b7a4', 'Positive model sample · unverified']);
    items.push(['#d3a75f', 'Positive sample; presence < 0.5 · review']);
    items.push(['#7f8b95', 'Zero sample → unknown · flat 0.12 m slab']);
  }
  items.push(['#8bd4c0', 'Working OSM campus boundary', true]);
  if (dom.crossingToggle.checked) items.push(['#c083c5', 'Boundary-crossing OSM review ways']);
  if (dom.microsoftToggle.checked) {
    items.push(['#d0a3ff', 'Microsoft outline intersecting OSM', true]);
    items.push(['#ffb86b', 'Microsoft contained outline with no OSM intersection', true]);
  }
  dom.legend.innerHTML = items.map(([color, label, line]) => `
    <div class="legend-item"><span class="legend-swatch${line ? ' line' : ''}" style="${line ? `border-color:${color}` : `background:${color}`}"></span><span>${escapeHtml(label)}</span></div>
  `).join('') + '<p class="legend-note">Colours communicate display/evidence status only; they are not accuracy ratings.</p>';
}

function renderSourceContent() {
  const { counts, provenance } = state.data;
  dom.sourceContent.innerHTML = `
    <dl>
      <dt>Strict OSM features</dt><dd>${counts.strictBuildings}</dd>
      <dt>Optional crossing ways</dt><dd>${counts.crossingBuildings}</dd>
      <dt>Named strict features</dt><dd>${counts.namedStrictBuildings}</dd>
      <dt>Positive / zero samples</dt><dd>${counts.positiveHeightSamplesStrict} / ${counts.zeroHeightSamplesStrict}</dd>
      <dt>Microsoft supplied / contained</dt><dd>${counts.microsoft.supplied} / ${counts.microsoft.contained}</dd>
    </dl>
    <p><strong>OpenStreetMap:</strong> © OpenStreetMap contributors, ODbL-1.0. OSM base ${escapeHtml(provenance.osm.timestampBase)}. The boundary is a working extraction, not a legal or surveyed cadastre.</p>
    <p><strong>Google Open Buildings Temporal v1:</strong> ${escapeHtml(provenance.google.date)}. Band 2 is modelled height relative to terrain; band 3 is uncalibrated presence. One representative-point pixel per footprint is not a roof measurement or zonal statistic.</p>
    <p><strong>Microsoft:</strong> supplied ${escapeHtml(String(provenance.microsoft.release))} bbox derivative. The raw partition and filtering method were not independently retrieved here. All height/confidence fields are null; outlines are never merged into OSM buildings.</p>
    <ul>
      <li>No measured roof heights, drone/LiDAR survey, or campus-specific accuracy assessment.</li>
      <li>Two crossing ways are optional and un-clipped; the default strict layer excludes them.</li>
      <li>Photos are not used to invent geometry, scale, façades, or roof forms.</li>
    </ul>
    <p><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OSM copyright</a> · <a href="https://sites.research.google/gr/open-buildings/temporal/" target="_blank" rel="noopener noreferrer">Google dataset documentation</a> · <a href="https://github.com/microsoft/GlobalMLBuildingFootprints" target="_blank" rel="noopener noreferrer">Microsoft dataset</a></p>
    <p>Local projected coordinates: <code>EPSG:32737</code>, x=east, z=−north. See <code>data/validation.json</code> for derivation checks and input hashes.</p>
  `;
}

function updateHeightMode(mode) {
  state.mode = mode;
  for (const record of state.buildings.values()) {
    replaceBuildingGeometry(record.object, record.data, mode, state.data.displayDefaults, record.isCrossing);
    setBuildingSelected(record.object, state.selectedId === record.data.id);
  }
  const sampleMode = mode === 'sample';
  dom.heightDescription.textContent = sampleMode
    ? 'Positive Google point samples are extruded as saved. Zero samples remain flat grey slabs and are flagged unknown.'
    : 'Every visible OSM footprint uses the same 6 m extrusion for layout only. This mode does not use or validate height observations.';
  dom.heightBadge.textContent = sampleMode ? 'UNVERIFIED' : 'DISPLAY ONLY';
  dom.heightBadge.className = `badge ${sampleMode ? 'badge-amber' : 'badge-blue'}`;
  renderLegend();
  if (state.selectedId) renderBuildingCard(state.buildings.get(state.selectedId));
}

function updateVerticalScale(value) {
  state.verticalScale = Number(value);
  modelRoot.scale.y = state.verticalScale;
  dom.scaleOutput.textContent = `×${state.verticalScale.toFixed(1)}`;
  if (state.selectedId) renderBuildingCard(state.buildings.get(state.selectedId));
}

function setSidebar(open) {
  dom.sidebar.classList.toggle('open', open);
  dom.sidebarScrim.classList.toggle('visible', open);
  dom.sidebarOpen.setAttribute('aria-expanded', String(open));
  if (open) dom.sidebarClose.focus();
  else if (window.innerWidth <= 800) dom.sidebarOpen.focus();
}

function showToast(message, isError = false) {
  window.clearTimeout(toastTimer);
  dom.toast.textContent = message;
  dom.toast.classList.toggle('error', isError);
  dom.toast.hidden = false;
  toastTimer = window.setTimeout(() => { dom.toast.hidden = true; }, 4200);
}

async function exportGlb() {
  dom.exportButton.disabled = true;
  const originalText = dom.exportButton.innerHTML;
  const exportLineMaterials = [];
  dom.exportButton.textContent = 'Preparing GLB…';
  try {
    const exportRoot = modelRoot.clone(true);
    exportRoot.name = 'DUCE_CHANGOMBE_SCHEMATIC_NOT_SURVEYED';
    exportRoot.userData = {
      title: state.data.title,
      status: state.data.status,
      heightMode: state.mode,
      verticalExaggeration: state.verticalScale,
      strictOsmBuildings: state.data.counts.strictBuildings,
      crossingReviewVisible: crossingGroup.visible,
      microsoftComparisonVisible: microsoftGroup.visible,
      sources: state.data.provenance,
      warning: 'Schematic visualization only. Google heights are unverified single-pixel model samples; uniform heights and zero-sample slabs are display devices. Not surveyed or accuracy-validated.',
      exportedAtUtc: new Date().toISOString(),
    };

    // glTF has no LineBasicMaterial. Export visible lines with equivalent unlit
    // MeshBasicMaterial definitions; these replacements belong only to the clone.
    exportRoot.traverse((object) => {
      if (!(object.isLine || object.isLineSegments) || !isVisibleInHierarchy(object)) return;
      const lineMaterial = object.material;
      const material = new THREE.MeshBasicMaterial({
        color: lineMaterial.color.clone(),
        transparent: lineMaterial.transparent,
        opacity: lineMaterial.opacity,
        depthTest: lineMaterial.depthTest,
        depthWrite: lineMaterial.depthWrite,
        toneMapped: lineMaterial.toneMapped,
      });
      object.material = material;
      exportLineMaterials.push(material);
    });

    const exporter = new GLTFExporter();
    const result = await new Promise((resolve, reject) => {
      exporter.parse(exportRoot, resolve, reject, { binary: true, onlyVisible: true });
    });
    const blob = new Blob([result], { type: 'model/gltf-binary' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `duce-changombe-schematic-${state.mode}-x${state.verticalScale.toFixed(1)}.glb`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast(`GLB exported (${formatNumber(blob.size / 1024, 0)} KB). It remains schematic—not surveyed or accuracy-validated.`);
  } catch (error) {
    console.error('GLB export failed', error);
    showToast(`Export failed: ${error.message}`, true);
  } finally {
    exportLineMaterials.forEach((material) => material.dispose());
    dom.exportButton.disabled = false;
    dom.exportButton.innerHTML = originalText;
  }
}

function setupUi() {
  document.querySelectorAll('input[name="height-mode"]').forEach((input) => {
    input.addEventListener('change', () => { if (input.checked) updateHeightMode(input.value); });
  });
  dom.scale.addEventListener('input', () => updateVerticalScale(dom.scale.value));
  dom.labelsToggle.addEventListener('change', () => { state.labelsEnabled = dom.labelsToggle.checked; });
  dom.boundaryToggle.addEventListener('change', () => { boundaryGroup.visible = dom.boundaryToggle.checked; });
  dom.crossingToggle.addEventListener('change', () => {
    crossingGroup.visible = dom.crossingToggle.checked;
    if (!crossingGroup.visible && state.selectedId && state.buildings.get(state.selectedId)?.isCrossing) clearSelection();
    updateFeatureCount();
    renderLegend();
  });
  dom.microsoftToggle.addEventListener('change', () => {
    microsoftGroup.visible = dom.microsoftToggle.checked;
    updateFeatureCount();
    renderLegend();
    if (microsoftGroup.visible && !state.microsoftSeen) {
      state.microsoftSeen = true;
      showToast('Microsoft comparison only: 61 contained supplied outlines; all heights/confidence are null. Not merged with OSM.');
    }
  });
  $('#reset-view').addEventListener('click', resetView);
  $('#top-view').addEventListener('click', () => topView());
  $('#close-building').addEventListener('click', clearSelection);
  dom.exportButton.addEventListener('click', exportGlb);
  dom.sidebarOpen.addEventListener('click', () => setSidebar(true));
  dom.sidebarClose.addEventListener('click', () => setSidebar(false));
  dom.sidebarScrim.addEventListener('click', () => setSidebar(false));
  document.addEventListener('keydown', (event) => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    if (event.key === 'Escape') {
      clearSelection();
      setSidebar(false);
    } else if (event.key.toLowerCase() === 'r') resetView();
    else if (event.key.toLowerCase() === 't') topView();
    else if (event.key.toLowerCase() === 'l') {
      dom.labelsToggle.checked = !dom.labelsToggle.checked;
      state.labelsEnabled = dom.labelsToggle.checked;
    }
  });

  renderLegend();
  renderSourceContent();
  updateFeatureCount();
  updateVerticalScale(state.data.displayDefaults.verticalScale);
}

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  updateLabels();
  renderer.render(scene, camera);
}

async function init() {
  state.data = await loadModel();
  setupScene();
  buildBoundary();
  buildBuildings();
  buildMicrosoftLayer();
  buildLabels();
  resetView();
  setupUi();
  dom.loading.hidden = true;
  animate();

  if (new URLSearchParams(window.location.search).has('debug')) {
    window.__DUCE_3D__ = {
      getState: () => ({
        mode: state.mode,
        verticalScale: state.verticalScale,
        strictCount: strictGroup.children.length,
        crossingCount: crossingGroup.children.length,
        crossingVisible: crossingGroup.visible,
        microsoftLines: microsoftGroup.children.length,
        microsoftVisible: microsoftGroup.visible,
        selectedId: state.selectedId,
        labels: state.labels.length,
        renderer: renderer.info.render,
      }),
      selectBuilding,
      clearSelection,
      resetView,
      topView,
      exportGlb,
      getFitBounds: projectedFitBounds,
      getCamera: () => ({
        aspect: camera.aspect,
        position: camera.position.toArray(),
        distance: camera.position.distanceTo(controls.target),
      }),
    };
  }
}

init().catch((error) => {
  console.error('DUCE 3D initialization failed', error);
  dom.loading.hidden = true;
  dom.fatal.hidden = false;
  dom.fatalMessage.textContent = `${error.message}. Serve this folder over HTTP rather than opening index.html as a file:// URL.`;
});

window.addEventListener('pagehide', (event) => {
  if (event.persisted) return;
  resizeObserver?.disconnect();
  if (renderer) renderer.dispose();
});
