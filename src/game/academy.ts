import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

const MODEL_URL = import.meta.env.VITE_ACADEMY_MODEL_URL || '/manus-storage/public/game/sha256/9477331bdc304ea5f4f2c234ebf0fcaf94f65efdf1473c743a2281f36e581dda.glb'
const COLORS = { pine: '#284a3b', pine2: '#53735a', moss: '#8fa47b', stone: '#d6d0bb', cedar: '#966648', red: '#9a4f3b', gold: '#bd9153', paper: '#e8dec4' }

export class AcademyScene {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(34, 1, 0.1, 150)
  private readonly hallAnchor = new THREE.Group()
  private readonly repairProps: THREE.Group[] = []
  private frame = 0
  private resizeObserver: ResizeObserver
  private disposed = false

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.scene.background = new THREE.Color('#d9e5d5')
    this.scene.fog = new THREE.Fog('#d9e5d5', 32, 80)
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' })
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6))
    this.camera.position.set(10.5, 7.2, 13.5)
    this.camera.lookAt(0, 2.25, 0)
    this.makeLights()
    this.makeCourtyard()
    this.scene.add(this.hallAnchor)
    this.makeRepairDetails()
    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(canvas.parentElement ?? canvas)
    this.resize()
    this.loadHall()
    this.animate()
  }

  setRepair(level: number): void {
    const stage = Math.max(0, Math.min(5, Math.floor(level)))
    this.repairProps.forEach((prop, index) => { prop.visible = index < stage })
  }

  private resize(): void {
    const width = this.canvas.clientWidth || 600
    const height = this.canvas.clientHeight || 320
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    this.camera.fov = width / height < 0.9 ? 46 : 34
    this.camera.updateProjectionMatrix()
  }

  private makeLights(): void {
    this.scene.add(new THREE.HemisphereLight('#f4f2df', '#687254', 2.0))
    const sun = new THREE.DirectionalLight('#fff2d7', 2.1)
    sun.position.set(-7, 14, 9)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.camera.left = -18; sun.shadow.camera.right = 18; sun.shadow.camera.top = 18; sun.shadow.camera.bottom = -18
    this.scene.add(sun)
    const fill = new THREE.DirectionalLight('#dce7f2', 0.45)
    fill.position.set(9, 8, -8)
    this.scene.add(fill)
  }

  private makeCourtyard(): void {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ color: '#c8d3bb', roughness: 0.96 }))
    ground.rotation.x = -Math.PI / 2
    ground.position.y = -0.08
    ground.receiveShadow = true
    this.scene.add(ground)
    const court = new THREE.Mesh(new THREE.BoxGeometry(21, 0.22, 18), new THREE.MeshStandardMaterial({ color: COLORS.stone, roughness: 0.94 }))
    court.position.set(0, 0.03, 0)
    court.receiveShadow = true
    this.scene.add(court)
    const path = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 15), new THREE.MeshStandardMaterial({ color: '#b9ad91', roughness: 1 }))
    path.rotation.x = -Math.PI / 2
    path.position.set(0, 0.16, 8.4)
    this.scene.add(path)
    const wallMat = new THREE.MeshStandardMaterial({ color: '#a9ad91', roughness: 0.98 })
    for (const x of [-10.1, 10.1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.1, 17.4), wallMat)
      wall.position.set(x, 0.58, 0)
      wall.castShadow = true
      this.scene.add(wall)
    }
    for (const z of [-8.5, 8.5]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(20.2, 1.1, 0.42), wallMat)
      wall.position.set(0, 0.58, z)
      wall.castShadow = true
      this.scene.add(wall)
    }
    const stepMat = new THREE.MeshStandardMaterial({ color: '#d8cfb5', roughness: 1 })
    for (let i = 0; i < 6; i += 1) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.15, 1.05), stepMat)
      step.position.set(0, 0.19 + i * 0.01, 3.5 + i * 1.25)
      this.scene.add(step)
    }
    this.addTree(-7.5, -4.5, 1.1); this.addTree(7.3, -5.1, 1.25)
    this.addTree(-7.2, 5.1, 0.92); this.addTree(7.1, 4.7, 0.96)
    for (const x of [-9.5, 9.5]) for (const z of [-8, 0, 8]) {
      const shrub = new THREE.Mesh(new THREE.IcosahedronGeometry(0.58, 1), new THREE.MeshStandardMaterial({ color: COLORS.moss, roughness: 1 }))
      shrub.position.set(x * 0.83, 0.55, z)
      shrub.scale.y = 0.72
      this.scene.add(shrub)
    }
  }

  private addTree(x: number, z: number, size: number): void {
    const tree = new THREE.Group()
    tree.position.set(x, 0.1, z)
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.19 * size, 0.29 * size, 2.1 * size, 7), new THREE.MeshStandardMaterial({ color: COLORS.cedar, roughness: 1 }))
    trunk.position.y = 1.05 * size
    trunk.castShadow = true
    tree.add(trunk)
    for (const [y, r, color] of [[2.2, 1.05, '#627e59'], [2.95, 0.82, '#789367'], [3.55, 0.59, '#8fa47b']] as Array<[number, number, string]>) {
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(r * size, 1), new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true }))
      crown.position.set(0, y * size, 0)
      crown.castShadow = true
      tree.add(crown)
    }
    this.scene.add(tree)
  }

  private makeRepairDetails(): void {
    const lanternMat = new THREE.MeshStandardMaterial({ color: '#d8ab63', emissive: '#87542e', emissiveIntensity: 0.08, roughness: 0.75 })
    const wood = new THREE.MeshStandardMaterial({ color: '#79543c', roughness: 0.95 })
    const ink = new THREE.MeshStandardMaterial({ color: '#2e493c', roughness: 0.93 })
    for (let i = 0; i < 5; i += 1) {
      const group = new THREE.Group()
      if (i === 0) {
        for (const x of [-3.45, 3.45]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.34, 2.5, 0.34), wood)
          post.position.set(x, 1.25, 4.6); post.castShadow = true; group.add(post)
          const cap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.62), new THREE.MeshStandardMaterial({ color: COLORS.red, roughness: 0.9 }))
          cap.position.set(x, 2.57, 4.6); group.add(cap)
        }
      } else if (i === 1 || i === 3) {
        const z = i === 1 ? -4.4 : 7.4
        for (const x of [-6.7, 6.7]) {
          const frame = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.25, 0.13), wood); frame.position.set(x, 1.4, z); group.add(frame)
          const shade = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.83, 0.76), lanternMat); shade.position.set(x, 1.46, z); group.add(shade)
          const top = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.32, 4), ink); top.position.set(x, 2.06, z); top.rotation.y = Math.PI / 4; group.add(top)
        }
      } else if (i === 2) {
        const shelf = new THREE.Group()
        for (const y of [0.4, 1.15, 1.9]) {
          const plank = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 0.5), wood); plank.position.set(-5.3, y, -1.3); shelf.add(plank)
          for (let b = 0; b < 5; b += 1) {
            const book = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.52, 0.36), new THREE.MeshStandardMaterial({ color: ['#9b5c43', '#a78b5b', '#536c57', '#c3b493'][b % 4], roughness: 0.95 }))
            book.position.set(-6.6 + b * 0.65, y + 0.31, -1.3); shelf.add(book)
          }
        }
        group.add(shelf)
      } else {
        for (const [x, z, color] of [[-6, 6, '#b46652'], [-5, 6.7, '#dfba78'], [5.9, 6.4, '#b46652'], [5, 5.9, '#d5d09a']] as Array<[number, number, string]>) {
          const flower = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), new THREE.MeshStandardMaterial({ color, roughness: 0.92 }))
          flower.position.set(x, 0.46, z); group.add(flower)
        }
      }
      group.visible = false
      this.repairProps.push(group)
      this.scene.add(group)
    }
  }

  private loadHall(): void {
    const loader = new GLTFLoader()
    loader.setCrossOrigin('anonymous')
    loader.load(MODEL_URL, gltf => {
      if (this.disposed) return
      const model = gltf.scene
      const bounds = new THREE.Box3().setFromObject(model)
      const size = bounds.getSize(new THREE.Vector3())
      const max = Math.max(size.x, size.y, size.z) || 1
      model.scale.setScalar(10 / max)
      const scaled = new THREE.Box3().setFromObject(model)
      const center = scaled.getCenter(new THREE.Vector3())
      model.position.x -= center.x
      model.position.z -= center.z
      model.position.y -= scaled.min.y
      model.traverse(obj => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh
          mesh.castShadow = true
          mesh.receiveShadow = true
          const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
          materials.forEach(mat => { if (mat instanceof THREE.MeshStandardMaterial) mat.roughness = Math.max(mat.roughness ?? 0.9, 0.72); mat.needsUpdate = true })
        }
      })
      this.hallAnchor.add(model)
      window.dispatchEvent(new CustomEvent('academy:model-ready'))
    }, event => {
      if (event.total > 0) window.dispatchEvent(new CustomEvent('academy:model-progress', { detail: event.loaded / event.total }))
    }, error => {
      console.error('Academy model failed to load', error)
      window.dispatchEvent(new CustomEvent('academy:model-error'))
    })
  }

  private animate = (): void => {
    if (this.disposed) return
    this.frame = requestAnimationFrame(this.animate)
    this.hallAnchor.rotation.y = Math.sin(performance.now() * 0.00013) * 0.018
    this.renderer.render(this.scene, this.camera)
  }

  dispose(): void {
    this.disposed = true
    cancelAnimationFrame(this.frame)
    this.resizeObserver.disconnect()
    this.renderer.dispose()
  }
}
