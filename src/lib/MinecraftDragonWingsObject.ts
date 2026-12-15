import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, NearestFilter, TextureLoader } from "three"
import dragonTextureUrl from "../assets/dragon.png"

type Vec3 = [ number, number, number ]

interface WingBox {
  texU: number
  texV: number
  from: Vec3
  size: Vec3
}

// Port of NoammAddons' DragonWingsModel/DragonWingsLayer, built in Minecraft model space (y down, back = +z)
const TEXTURE_SIZE = 256
const FLAP_PERIOD_TICKS = 30
const MS_PER_TICK = 50
const LAYER_OFFSET_PX: Vec3 = [ 0, 0.09 * 16, 0.15 * 16 ]
const LAYER_SCALE = 0.2

function wingBoxes(mirror: boolean): { wing: WingBox[], tip: WingBox[] } {
  const boxX = mirror ? 0 : - 56
  return {
    wing: [
      { texU: 112, texV: 88, from: [ boxX, - 4, - 4 ], size: [ 56, 8, 8 ] },
      { texU: - 56, texV: 88, from: [ boxX, 0, 2 ], size: [ 56, 0, 56 ] }
    ],
    tip: [
      { texU: 112, texV: 136, from: [ boxX, - 2, - 2 ], size: [ 56, 4, 4 ] },
      { texU: - 56, texV: 144, from: [ boxX, 0, 2 ], size: [ 56, 0, 56 ] }
    ]
  }
}

// Same vertex order and UV layout as vanilla ModelPart.Cube, so the dragon texture lines up
function buildGeometry(boxes: WingBox[], mirror: boolean) {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  for (const { texU, texV, from, size } of boxes) {
    const [ dx, dy, dz ] = size
    let x0 = from[0]
    let x1 = from[0] + dx
    const y0 = from[1], y1 = from[1] + dy
    const z0 = from[2], z1 = from[2] + dz
    if (mirror) [ x0, x1 ] = [ x1, x0 ]

    const v1: Vec3 = [ x0, y0, z0 ], v2: Vec3 = [ x1, y0, z0 ], v3: Vec3 = [ x1, y1, z0 ], v4: Vec3 = [ x0, y1, z0 ]
    const v5: Vec3 = [ x0, y0, z1 ], v6: Vec3 = [ x1, y0, z1 ], v7: Vec3 = [ x1, y1, z1 ], v8: Vec3 = [ x0, y1, z1 ]

    const u0 = texU, u1 = u0 + dz, u2 = u1 + dx, u3 = u2 + dx, u4 = u2 + dz, u5 = u4 + dx
    const t0 = texV, t1 = t0 + dz, t2 = t1 + dy

    const faces: Array<[ Vec3[], number, number, number, number ]> = [
      [ [ v6, v5, v1, v2 ], u1, t0, u2, t1 ],
      [ [ v3, v4, v8, v7 ], u2, t1, u3, t0 ],
      [ [ v1, v5, v8, v4 ], u0, t1, u1, t2 ],
      [ [ v2, v1, v4, v3 ], u1, t1, u2, t2 ],
      [ [ v6, v2, v3, v7 ], u2, t1, u4, t2 ],
      [ [ v5, v6, v7, v8 ], u4, t1, u5, t2 ]
    ]

    for (const [ vertices, uStart, vStart, uEnd, vEnd ] of faces) {
      const corners: Array<[ Vec3, number, number ]> = [
        [ vertices[0], uEnd, vStart ],
        [ vertices[1], uStart, vStart ],
        [ vertices[2], uStart, vEnd ],
        [ vertices[3], uEnd, vEnd ]
      ]
      if (mirror) corners.reverse()

      const base = positions.length / 3
      for (const [ position, u, v ] of corners) {
        positions.push(...position)
        uvs.push(u / TEXTURE_SIZE, 1 - v / TEXTURE_SIZE)
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
    }
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3))
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export class MinecraftDragonWingsObject extends Group {
  private readonly layer = new Group()
  private readonly rightWing = new Group()
  private readonly leftWing = new Group()
  private readonly rightTip = new Group()
  private readonly leftTip = new Group()
  private readonly geometries: BufferGeometry[] = []
  private readonly texture = new TextureLoader().load(dragonTextureUrl)
  private readonly material = new MeshStandardMaterial({ map: this.texture, side: DoubleSide, alphaTest: 0.1 })

  constructor() {
    super()

    this.texture.magFilter = NearestFilter
    this.texture.minFilter = NearestFilter

    // Minecraft model space -> skinview3d skin space is a 180 degree turn around x; both have the neck at the origin
    this.rotation.x = Math.PI
    this.layer.position.set(...LAYER_OFFSET_PX)
    this.layer.scale.setScalar(LAYER_SCALE)
    this.add(this.layer)

    for (const mirror of [ false, true ]) {
      const wing = mirror ? this.leftWing : this.rightWing
      const tip = mirror ? this.leftTip : this.rightTip
      const boxes = wingBoxes(mirror)

      wing.rotation.order = "ZYX"
      wing.position.set(mirror ? 12 : - 12, 5, 2)
      wing.add(this.createMesh(boxes.wing, mirror))

      tip.rotation.order = "ZYX"
      tip.position.set(mirror ? 56 : - 56, 0, 0)
      tip.add(this.createMesh(boxes.tip, mirror))

      wing.add(tip)
      this.layer.add(wing)
    }

    this.tick()
  }

  private createMesh(boxes: WingBox[], mirror: boolean) {
    const geometry = buildGeometry(boxes, mirror)
    this.geometries.push(geometry)
    return new Mesh(geometry, this.material)
  }

  tick() {
    const phase = (Date.now() / MS_PER_TICK) % FLAP_PERIOD_TICKS / FLAP_PERIOD_TICKS * Math.PI * 2

    this.rightWing.rotation.set(- 80 * Math.PI / 180 - Math.cos(phase) * 0.2, 20 * Math.PI / 180 + Math.sin(phase) * 0.4, 20 * Math.PI / 180)
    this.rightTip.rotation.z = - (Math.sin(phase + 2) + 0.5) * 0.75
    this.leftWing.rotation.set(this.rightWing.rotation.x, - this.rightWing.rotation.y, - this.rightWing.rotation.z)
    this.leftTip.rotation.z = - this.rightTip.rotation.z
  }

  dispose() {
    for (const geometry of this.geometries) geometry.dispose()
    this.material.dispose()
    this.texture.dispose()
  }
}
