import * as THREE from 'three';

/*
 * BRUNO AERO FLOW — 3D educational flow preview.
 * Computes a three-dimensional potential-flow field around an equivalent
 * sphere fitted to the imported mesh. This is NOT mesh-resolved CFD.
 */
export function createFlowPreview(scene, getModel) {
  let group = null;
  let paths = [];
  let particles = [];
  let elapsed = 0;
  let speed = 20;
  let running = false;

  const basis = (direction) => {
    const helper = Math.abs(direction.y) < 0.85
      ? new THREE.Vector3(0, 1, 0)
      : new THREE.Vector3(0, 0, 1);
    const side = new THREE.Vector3().crossVectors(direction, helper).normalize();
    const up = new THREE.Vector3().crossVectors(side, direction).normalize();
    return { side, up };
  };

  const velocity = (point, centre, radius, direction) => {
    const relative = point.clone().sub(centre);
    const distance = Math.max(relative.length(), radius * 0.98);
    const ratio = Math.pow(radius / distance, 3);
    const projection = relative.dot(direction);
    const result = direction.clone().multiplyScalar(1 + 0.5 * ratio)
      .add(relative.multiplyScalar(-1.5 * ratio * projection / (distance * distance)));
    return result.multiplyScalar(speed);
  };

  const colourFor = (value) => {
    const t = THREE.MathUtils.clamp(value / Math.max(speed * 1.5, 0.001), 0, 1);
    const colour = new THREE.Color();
    if (t < 0.5) colour.setRGB(0.05 + t * 0.1, 0.25 + t * 1.1, 0.85 - t * 0.5);
    else colour.setRGB(0.15 + (t - 0.5) * 1.7, 0.8 - (t - 0.5) * 1.3, 0.6 - (t - 0.5) * 1.1);
    return colour;
  };

  function clear() {
    if (group) {
      scene.remove(group);
      group.traverse((object) => {
        object.geometry?.dispose();
        if (object.material) object.material.dispose();
      });
      group = null;
    }
    paths = [];
    particles = [];
    running = false;
  }

  function start() {
    const model = getModel();
    if (!model) throw new Error('Import an STL or OBJ model into the 3D viewport first.');
    clear();
    model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model);
    const sphere = bounds.getBoundingSphere(new THREE.Sphere());
    const centre = sphere.center.clone();
    const radius = Math.max(sphere.radius, 0.12);
    const direction = new THREE.Vector3(1, 0, 0);
    const { side, up } = basis(direction);
    group = new THREE.Group();
    group.name = 'BRUNO AERO 3D educational flow preview';
    scene.add(group);

    const linePositions = [];
    const lineColours = [];
    const seedCountSide = 9;
    const seedCountUp = 7;
    const stepCount = 190;
    const stepLength = radius * 0.055;

    for (let a = 0; a < seedCountSide; a++) {
      for (let b = 0; b < seedCountUp; b++) {
        const s = (a / (seedCountSide - 1) - 0.5) * radius * 3.8;
        const h = (b / (seedCountUp - 1) - 0.5) * radius * 2.8;
        let point = centre.clone().addScaledVector(direction, -radius * 3.2)
          .addScaledVector(side, s).addScaledVector(up, h);
        const path = [];
        for (let step = 0; step < stepCount; step++) {
          path.push(point.clone());
          const field = velocity(point, centre, radius, direction);
          const next = point.clone().addScaledVector(field.clone().normalize(), stepLength);
          if (next.distanceTo(centre) < radius * 1.015) {
            const normal = next.clone().sub(centre).normalize();
            next.copy(centre).addScaledVector(normal, radius * 1.02);
          }
          point = next;
          if (point.clone().sub(centre).dot(direction) > radius * 4.2) break;
        }
        if (path.length > 3) {
          paths.push(path);
          for (let i = 0; i < path.length - 1; i++) {
            linePositions.push(path[i].x, path[i].y, path[i].z,
              path[i + 1].x, path[i + 1].y, path[i + 1].z);
            const c = colourFor(velocity(path[i], centre, radius, direction).length());
            lineColours.push(c.r, c.g, c.b, c.r, c.g, c.b);
          }
        }
      }
    }

    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
    lineGeometry.setAttribute('color', new THREE.Float32BufferAttribute(lineColours, 3));
    group.add(new THREE.LineSegments(lineGeometry, new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.78
    })));

    const particleGeometry = new THREE.BufferGeometry();
    const particlePositions = new Float32Array(54 * 3);
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particleMaterial = new THREE.PointsMaterial({
      color: 0xffffff, size: Math.max(radius * 0.035, 0.012),
      sizeAttenuation: true, transparent: true, opacity: 0.95
    });
    const points = new THREE.Points(particleGeometry, particleMaterial);
    group.add(points);
    for (let i = 0; i < 54; i++) {
      const pathIndex = i % paths.length;
      particles.push({ pathIndex, offset: Math.floor(i / paths.length) * 31 + (i * 13) % 47 });
    }
    group.userData.particleGeometry = particleGeometry;
    group.userData.particlePositions = particlePositions;
    group.userData.centre = centre;
    group.userData.radius = radius;
    group.userData.direction = direction;
    group.userData.stepLength = stepLength;
    running = true;
    return { radius, lines: paths.length, samples: linePositions.length / 6 };
  }

  function update(delta) {
    if (!running || !group || !paths.length) return;
    elapsed += delta * (0.35 + speed / 35);
    const positions = group.userData.particlePositions;
    particles.forEach((particle, index) => {
      const path = paths[particle.pathIndex];
      const cursor = (Math.floor(elapsed * 16) + particle.offset) % path.length;
      const p = path[cursor];
      positions[index * 3] = p.x;
      positions[index * 3 + 1] = p.y;
      positions[index * 3 + 2] = p.z;
    });
    group.userData.particleGeometry.attributes.position.needsUpdate = true;
  }

  function setSpeed(value) {
    speed = THREE.MathUtils.clamp(Number(value) || 20, 1, 100);
  }

  return { start, clear, update, setSpeed, get running() { return running; } };
}
