// FileVerse: the small 3D world on the home page.
// The planet turns under a delivery truck as the visitor scrolls, so every
// feature of the site is a stop on one road.
import * as T from 'three'
import { clampToRoad, DEFAULT_SIGN, drawSign, holdAtStops, LAST_STOP, type World, type WorldOptions } from './road'

const RADIUS = 10
const ROAD_Z = 2.3
const LANDMARKS = 5
const STEP = (Math.PI * 2) / LANDMARKS

const NAVY = '#0d2c44'
const CORAL = '#ff5a36'
const BLUE = '#2f86a8'
const YELLOW = '#ffc22e'
const GREEN = '#58b368'
const SNOW = '#ffffff'

// The day passes along the road: sky, daylight and window light at each stop.
const SKY = ['#a5daf0', '#7fcbe9', '#ffe08f', '#ffab7d', '#28648a', '#0f3350'].map((c) => new T.Color(c))
const DAYLIGHT = [1, 1, 0.95, 0.8, 0.62, 0.62]
const WINDOWS = [0, 0, 0.1, 0.5, 1.5, 1.9]

type Tick = (time: number, distance: number, nearness: number) => void
interface Landmark { group: T.Group; tick?: Tick }

export function createWorld({ canvas, getProgress, onStop, isVisible, fontFamily, reducedMotion }: WorldOptions): World {
  // Throws when the browser has no WebGL; the caller shows a picture instead.
  const renderer = new T.WebGLRenderer({ canvas, antialias: true })
  let pixelRatio = Math.min(window.devicePixelRatio, 1.75)
  renderer.setPixelRatio(pixelRatio)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap

  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(35, 1, 0.1, 120)
  const hemi = new T.HemisphereLight('#ffffff', '#9cc4d8', 1.7)
  const sun = new T.DirectionalLight('#fff3df', 2.6)
  const lamp = new T.PointLight('#ffb347', 0, 9, 1.6)
  const shadowSize = window.innerWidth < 760 ? 1024 : 2048
  sun.castShadow = true
  sun.shadow.mapSize.set(shadowSize, shadowSize)
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.03
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 })
  scene.add(hemi, sun, sun.target, lamp)

  // Always the same "random" numbers, so the world looks the same on every visit.
  let seed = 77
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647

  // ── Building kit ──
  const materials = new Map<string, T.MeshStandardMaterial>()
  const paint = (color: string) => {
    let m = materials.get(color)
    if (!m) materials.set(color, (m = new T.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true })))
    return m
  }
  const glow = new T.MeshStandardMaterial({ color: '#ffe9b0', emissive: '#ffb938', emissiveIntensity: 0, roughness: 0.6 })
  const mesh = (geometry: T.BufferGeometry, material: T.Material | string, x = 0, y = 0, z = 0) => {
    const m = new T.Mesh(geometry, typeof material === 'string' ? paint(material) : material)
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = true
    return m
  }
  // Boxes and cylinders stand on y instead of being centred on it.
  const box = (w: number, h: number, d: number, material: T.Material | string, x = 0, y = 0, z = 0) =>
    mesh(new T.BoxGeometry(w, h, d), material, x, y + h / 2, z)
  const cylinder = (top: number, bottom: number, h: number, material: T.Material | string, x = 0, y = 0, z = 0, sides = 20) =>
    mesh(new T.CylinderGeometry(top, bottom, h, sides), material, x, y + h / 2, z)
  const roof = (w: number, h: number, d: number, material: string, x: number, y: number, z: number) => {
    const shape = new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(0, h)])
    const geometry = new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false })
    geometry.translate(0, 0, -d / 2)
    return mesh(geometry, material, x, y, z)
  }
  const group = (...parts: T.Object3D[]) => {
    const g = new T.Group()
    if (parts.length) g.add(...parts)
    return g
  }

  // ── The planet and its road ──
  const globe = group()
  scene.add(globe)
  const ground = new T.IcosahedronGeometry(RADIUS, 14)
  const points = ground.attributes.position
  const v = new T.Vector3()
  for (let i = 0; i < points.count; i++) {
    v.fromBufferAttribute(points, i)
    v.multiplyScalar(1 + 0.004 * Math.sin(v.x * 2.1 + v.y * 1.3) * Math.cos(v.z * 1.9))
    points.setXYZ(i, v.x, v.y, v.z)
  }
  ground.computeVertexNormals()
  globe.add(mesh(ground, '#f4fafd'))
  const road = mesh(new T.CylinderGeometry(RADIUS - 0.06, RADIUS - 0.06, 1.5, 120), '#4d6b7e', 0, 0, ROAD_Z)
  road.rotation.x = Math.PI / 2
  globe.add(road)
  for (let i = 0; i < 60; i++) {
    const angle = (i / 60) * Math.PI * 2
    const dash = box(0.42, 0.03, 0.09, SNOW)
    dash.position.set(Math.sin(angle) * (RADIUS - 0.05), Math.cos(angle) * (RADIUS - 0.05), ROAD_Z)
    dash.rotation.z = -angle
    dash.castShadow = false
    globe.add(dash)
  }

  // ── The shop, with the visitor's own name on it ──
  const signCanvas = document.createElement('canvas')
  drawSign(signCanvas, DEFAULT_SIGN, fontFamily)
  const signTexture = new T.CanvasTexture(signCanvas)
  signTexture.colorSpace = T.SRGBColorSpace
  signTexture.anisotropy = 8
  const paintSign = (text: string) => {
    drawSign(signCanvas, text, fontFamily)
    signTexture.needsUpdate = true
  }

  const buildShop = (): Landmark => {
    const g = group(
      box(4.4, 2.6, 2.4, CORAL),
      box(4.8, 0.28, 2.8, SNOW, 0, 3.55),
      box(4.5, 0.95, 2.5, NAVY, 0, 2.6),
      box(1.35, 1.35, 0.1, glow, -1.2, 0.6, 1.2),
      box(1.35, 1.35, 0.1, glow, 1.35, 0.6, 1.2),
      box(0.8, 1.75, 0.12, '#ffd23f', 0.08, 0, 1.2),
      box(0.55, 1, 0.55, '#c9401f', 1.4, 3.7, -0.5),
      box(0.7, 0.16, 0.7, SNOW, 1.4, 4.7, -0.5),
    )
    const sign = mesh(new T.PlaneGeometry(4.3, 0.84), new T.MeshBasicMaterial({ map: signTexture }), 0, 3.08, 1.27)
    sign.castShadow = false
    g.add(sign)
    for (let i = 0; i < 8; i++) {
      const stripe = box(0.58, 0.1, 0.95, i % 2 ? SNOW : '#ffd23f', -2.03 + i * 0.58, 2.2, 1.55)
      stripe.rotation.x = 0.45
      g.add(stripe)
    }
    return { group: g }
  }

  const buildVault = (): Landmark => {
    const g = group(
      cylinder(2.1, 2.3, 3, BLUE, 0, 0, 0, 8),
      mesh(new T.SphereGeometry(2.1, 20, 10, 0, 7, 0, Math.PI / 2), SNOW, 0, 3, 0),
    )
    const door = cylinder(1.12, 1.12, 0.35, '#ffd23f', 0, 0, 0, 28)
    door.rotation.x = Math.PI / 2
    door.position.set(0, 1.45, 2.05)
    const wheel = group()
    for (let i = 0; i < 3; i++) {
      const spoke = group(box(1.3, 0.14, 0.14, NAVY, 0, -0.07))
      spoke.rotation.z = (i * Math.PI) / 3
      wheel.add(spoke)
    }
    const hub = cylinder(0.24, 0.24, 0.3, NAVY)
    hub.rotation.x = Math.PI / 2
    hub.position.set(0, 0, 0.05)
    wheel.add(hub)
    wheel.position.set(0, 1.45, 2.32)
    g.add(door, wheel)
    return { group: g, tick: (_time, distance) => { wheel.rotation.z = distance * 7 } }
  }

  const buildPost = (): Landmark => {
    const g = group(
      box(3.4, 1.9, 2.3, YELLOW),
      roof(4, 1.25, 2.8, SNOW, 0, 1.9, 0),
      box(1.5, 1.3, 0.1, NAVY, 0, 0, 1.15),
      box(0.6, 0.6, 0.1, glow, -1.18, 0.8, 1.15),
      box(0.6, 0.6, 0.1, glow, 1.18, 0.8, 1.15),
    )
    const crates: [string, number, number, number][] = [[CORAL, 2.5, 0, 0.4], [BLUE, 2.6, 0.8, 0.4], [GREEN, -2.5, 0, 0.5]]
    for (const [color, x, y, z] of crates) {
      const crate = group(box(0.8, 0.8, 0.8, color), box(0.84, 0.84, 0.16, SNOW, 0, -0.02))
      crate.position.set(x, y, z)
      g.add(crate)
    }
    const parcel = group(box(0.7, 0.7, 0.7, CORAL), box(0.74, 0.74, 0.14, SNOW, 0, -0.02))
    g.add(parcel)
    return {
      group: g,
      tick: (time) => {
        const k = reducedMotion ? 0.5 : (time * 0.28) % 1
        parcel.position.set(k * 3.4, 1.1 + Math.sin(k * Math.PI) * 3.6, 1.3)
        parcel.rotation.z = -k * 3
        parcel.scale.setScalar(Math.max(0.001, Math.min(1, Math.sin(k * Math.PI) * 3)))
      },
    }
  }

  const buildLighthouse = (): Landmark => {
    const g = group(cylinder(1.7, 1.9, 0.5, '#7b98a8', 0, 0, 0, 10))
    for (let i = 0; i < 5; i++) g.add(cylinder(1.12 - i * 0.12, 1.24 - i * 0.12, 0.8, i % 2 ? SNOW : CORAL, 0, 0.5 + i * 0.8))
    g.add(
      cylinder(0.86, 0.86, 0.14, NAVY, 0, 4.5),
      cylinder(0.46, 0.46, 0.75, glow, 0, 4.64),
      mesh(new T.ConeGeometry(0.75, 0.7, 20), SNOW, 0, 5.74, 0),
    )
    const light = new T.MeshBasicMaterial({ color: '#fff1b8', transparent: true, opacity: 0.42, side: T.DoubleSide, depthWrite: false })
    const beams = group()
    for (const side of [0, Math.PI]) {
      const cone = new T.ConeGeometry(1.1, 7, 24, 1, true)
      cone.translate(0, -3.5, 0)
      cone.rotateZ(Math.PI / 2)
      const beam = mesh(cone, light)
      beam.castShadow = beam.receiveShadow = false
      beam.rotation.y = side
      beams.add(beam)
    }
    beams.position.y = 5
    g.add(beams)
    return { group: g, tick: (time) => { beams.rotation.y = reducedMotion ? 0.5 : time * 0.6 } }
  }

  // A row of towers that grows like a chart when the visitor arrives.
  const buildEarnings = (): Landmark => {
    const g = group()
    const colors = [GREEN, BLUE, YELLOW, CORAL]
    const towers = [1.4, 2.3, 3.4, 4.8].map((height, i) => {
      const tower = group(box(1.1, height, 1.5, colors[i]), box(1.2, 0.18, 1.6, SNOW, 0, height))
      for (let y = 0.45; y < height - 0.45; y += 0.72) {
        tower.add(box(0.26, 0.36, 0.06, glow, -0.24, y, 0.75), box(0.26, 0.36, 0.06, glow, 0.24, y, 0.75))
      }
      tower.position.set(-2.1 + i * 1.4, -0.35, 0)
      g.add(tower)
      return tower
    })
    return {
      group: g,
      tick: (_time, _distance, nearness) => towers.forEach((tower, i) => {
        tower.scale.y = 0.25 + 0.75 * T.MathUtils.smoothstep(nearness * 1.7 - i * 0.2, 0, 0.9)
      }),
    }
  }

  const landmarks = [buildShop(), buildVault(), buildPost(), buildLighthouse(), buildEarnings()]
  landmarks.forEach(({ group: g }, i) => {
    const angle = i * STEP
    g.position.set(Math.sin(angle) * (RADIUS - 0.1), Math.cos(angle) * (RADIUS - 0.1), -0.75)
    g.rotation.z = -angle
    globe.add(g)
  })

  // ── Trees and small homes, kept clear of the road and the landmarks ──
  const buildTree = () => {
    const g = group(cylinder(0.12, 0.15, 0.5, '#7a4b32', 0, 0, 0, 6))
    for (let i = 0; i < 3; i++) {
      const y = 0.35 + i * 0.52
      const r = 0.75 - i * 0.19
      g.add(mesh(new T.ConeGeometry(r, 0.95, 7), '#1f7a5c', 0, y + 0.47, 0), mesh(new T.ConeGeometry(r * 0.62, 0.56, 7), SNOW, 0, y + 0.7, 0))
    }
    return g
  }
  const buildHome = () => group(
    box(1.05, 0.8, 0.95, [BLUE, YELLOW, CORAL, GREEN][Math.floor(random() * 4)]),
    roof(1.4, 0.62, 1.2, SNOW, 0, 0.8, 0),
    box(0.28, 0.34, 0.05, glow, -0.25, 0.26, 0.48),
    box(0.24, 0.5, 0.05, NAVY, 0.24, 0, 0.48),
  )
  const up = new T.Vector3(0, 1, 0)
  for (let tries = 0, placed = 0; tries < 900 && placed < 78; tries++) {
    const depth = random() * 1.62 - 0.8
    const angle = random() * Math.PI * 2
    const ring = Math.sqrt(1 - depth * depth)
    v.set(Math.sin(angle) * ring, Math.cos(angle) * ring, depth)
    const z = depth * RADIUS
    const fromStop = Math.abs(((angle + STEP / 2) % STEP) - STEP / 2)
    if (Math.abs(z - ROAD_Z) < 1.35) continue
    if (z < ROAD_Z && z > -4 && fromStop < 0.36) continue
    if (z > ROAD_Z && z < 5 && fromStop < 0.2) continue
    const thing = random() < 0.24 ? buildHome() : buildTree()
    thing.position.copy(v).multiplyScalar(RADIUS - 0.06)
    thing.quaternion.setFromUnitVectors(up, v)
    thing.rotateY(random() - 0.5)
    thing.scale.setScalar(0.65 + random() * 0.5)
    globe.add(thing)
    placed++
  }

  // ── The truck stays in place; the world turns under it ──
  const truck = group(
    box(1.5, 1.05, 1, SNOW, -0.42, 0.34),
    box(1.52, 0.22, 1.02, '#ff4a26', -0.42, 0.6),
    box(0.8, 0.8, 0.96, '#ff4a26', 0.78, 0.34),
    box(0.42, 0.36, 0.98, '#bfe6f7', 0.92, 0.7),
    box(2.5, 0.16, 0.84, NAVY, 0, 0.24),
    box(0.08, 0.18, 0.7, glow, 1.19, 0.46),
  )
  const wheels: T.Mesh[] = []
  for (const x of [-0.75, 0.72]) {
    for (const z of [-0.46, 0.46]) {
      const wheel = cylinder(0.27, 0.27, 0.2, NAVY, 0, 0, 0, 14)
      wheel.geometry.rotateX(Math.PI / 2)
      wheel.position.set(x, 0.25, z)
      const cap = box(0.12, 0.3, 0.22, SNOW)
      cap.position.set(0, 0, 0)
      wheel.add(cap)
      truck.add(wheel)
      wheels.push(wheel)
    }
  }
  const rig = group(truck)
  scene.add(rig)

  // ── Falling snow (remove this block when winter is over) ──
  const FLAKES = 260
  const flakes = new Float32Array(FLAKES * 3)
  for (let i = 0; i < FLAKES; i++) {
    flakes[i * 3] = (random() - 0.5) * 40
    flakes[i * 3 + 1] = random() * 24 - 10
    flakes[i * 3 + 2] = random() * 16 - 4
  }
  const dot = document.createElement('canvas')
  dot.width = dot.height = 32
  const dotContext = dot.getContext('2d')
  if (dotContext) {
    dotContext.fillStyle = SNOW
    dotContext.arc(16, 16, 14, 0, Math.PI * 2)
    dotContext.fill()
  }
  const snowGeometry = new T.BufferGeometry()
  const snowPositions = new T.BufferAttribute(flakes, 3)
  snowGeometry.setAttribute('position', snowPositions)
  const dotTexture = new T.CanvasTexture(dot)
  scene.add(new T.Points(snowGeometry, new T.PointsMaterial({ size: 0.27, map: dotTexture, transparent: true, depthWrite: false })))

  // ── Fit the scene to the canvas ──
  let cameraZ = 29
  const fit = () => {
    const width = canvas.clientWidth || 1
    const height = canvas.clientHeight || 1
    const tall = width / height < 0.95
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.fov = tall ? 38 : 35
    camera.updateProjectionMatrix()
    const x = tall ? 0 : Math.min(5.6, camera.aspect * 3.1)
    const y = tall ? -14.4 : -11.5
    cameraZ = tall ? 33 : 29
    globe.position.set(x, y, 0)
    rig.position.set(x, y, ROAD_Z)
    rig.rotation.z = 0.29
    lamp.position.set(x + 0.4, y + RADIUS + 1.6, 3.4)
    sun.position.set(x - 9, y + 24, 15)
    sun.target.position.set(x, y + RADIUS, 0)
  }
  const resizeObserver = new ResizeObserver(fit)
  resizeObserver.observe(canvas)
  fit()

  const mouse = { x: 0, y: 0 }
  const onPointer = (e: PointerEvent) => {
    mouse.x = e.clientX / window.innerWidth - 0.5
    mouse.y = e.clientY / window.innerHeight - 0.5
  }
  if (!reducedMotion) window.addEventListener('pointermove', onPointer, { passive: true })

  // ── Every frame ──
  const sky = new T.Color()
  scene.background = sky
  const dayColor = new T.Color('#fff3df')
  const nightColor = new T.Color('#7fb4e6')
  const white = new T.Color('#ffffff')
  let current = clampToRoad(getProgress())
  let stop = -1
  let last = 0
  let bounce = 0
  let slowFrames = 0
  let request = 0

  const frame = (ms: number) => {
    request = requestAnimationFrame(frame)
    const time = ms / 1000
    const elapsed = time - last
    last = time
    if (!isVisible()) return
    const dt = Math.min(0.05, elapsed)

    // Lower the detail on devices that cannot keep up.
    slowFrames = elapsed > 0.03 && elapsed < 0.5 ? slowFrames + 1 : Math.max(0, slowFrames - 1)
    if (slowFrames > 40 && pixelRatio > 0.8) {
      pixelRatio = Math.max(0.8, pixelRatio * 0.75)
      renderer.setPixelRatio(pixelRatio)
      fit()
      slowFrames = 0
    }

    const goal = holdAtStops(clampToRoad(getProgress()))
    const before = current
    current += (goal - current) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 5))
    const speed = reducedMotion ? 0 : (current - before) / Math.max(dt, 0.001)
    const nearest = Math.round(current)
    if (nearest !== stop) onStop((stop = nearest))

    globe.rotation.z = current * STEP
    for (const wheel of wheels) wheel.rotation.z = (-current * STEP * RADIUS) / 0.27
    truck.position.y = RADIUS - 0.06 + Math.abs(Math.sin(time * 16)) * Math.min(0.07, Math.abs(speed) * 0.09)
    truck.rotation.z = Math.max(-0.07, Math.min(0.07, speed * 0.05))

    const from = Math.min(LAST_STOP - 1, Math.floor(current))
    const mix = current - from
    const night = T.MathUtils.smoothstep(current, 3, 4.6)
    const daylight = T.MathUtils.lerp(DAYLIGHT[from], DAYLIGHT[from + 1], mix)
    sky.copy(SKY[from]).lerp(SKY[from + 1], mix)
    sun.color.copy(dayColor).lerp(nightColor, night)
    sun.intensity = 2.6 * T.MathUtils.lerp(daylight, 0.5, night)
    hemi.color.copy(white).lerp(nightColor, night)
    hemi.intensity = 1.7 * daylight
    lamp.intensity = night * 70
    glow.emissiveIntensity = T.MathUtils.lerp(WINDOWS[from], WINDOWS[from + 1], mix)

    landmarks.forEach(({ tick }, i) => {
      const distance = Math.min(Math.abs(current - i), Math.abs(current - i - LANDMARKS))
      tick?.(time, current - i, Math.max(0, 1 - distance * 1.25))
    })
    bounce *= Math.exp(-dt * 7)
    landmarks[0].group.scale.set(1 + bounce * 0.05, 1 - bounce * 0.05, 1 + bounce * 0.05)

    if (!reducedMotion) {
      for (let i = 0; i < FLAKES; i++) {
        flakes[i * 3 + 1] -= dt * (0.7 + (i % 5) * 0.16)
        flakes[i * 3] += Math.sin(time + i) * dt * 0.16
        if (flakes[i * 3 + 1] < -11) flakes[i * 3 + 1] = 13
      }
      snowPositions.needsUpdate = true
    }

    camera.position.x += (mouse.x * 3 - camera.position.x) * 0.05
    camera.position.y += (4.5 - mouse.y * 2 - camera.position.y) * 0.05
    camera.position.z = cameraZ
    camera.lookAt(0, 0.4, 0)
    renderer.render(scene, camera)
  }

  let signText = DEFAULT_SIGN
  let disposed = false
  document.fonts.load(`80px ${fontFamily}`).then(() => { if (!disposed) paintSign(signText) }).catch(() => {})
  camera.position.set(0, 4.5, cameraZ)
  request = requestAnimationFrame(frame)

  return {
    setName(name) {
      const next = name.trim() || DEFAULT_SIGN
      if (next === signText) return
      signText = next
      paintSign(signText)
      if (!reducedMotion) bounce = 1
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(request)
      resizeObserver.disconnect()
      window.removeEventListener('pointermove', onPointer)
      scene.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Points) {
          o.geometry.dispose()
          for (const m of [o.material].flat()) m.dispose()
        }
      })
      signTexture.dispose()
      dotTexture.dispose()
      renderer.dispose()
    },
  }
}
