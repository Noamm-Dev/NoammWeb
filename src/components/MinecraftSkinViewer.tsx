import { useEffect, useRef } from "react"
import { IdleAnimation, SkinViewer as SkinViewer3D } from "skinview3d"
import fallbackSkinUrl from "../assets/steve.png"
import { MinecraftDragonWingsObject } from "../lib/MinecraftDragonWingsObject"
import { MinecraftHaloObject } from "../lib/MinecraftHaloObject"
import { MinecraftNameTagObject } from "../lib/MinecraftNameTagObject"
import type { Scale } from "../types/profile"
import { DEFAULT_SCALE } from '../content/database'

export interface MinecraftSkinViewerProps {
  capeUrl?: string
  dragonWings?: boolean
  halo?: number | null
  height?: number
  nameTag?: string | null
  scale?: Scale | null
  skinUrl: string
  width?: number
}

function applyViewerState(viewer: SkinViewer3D, scale: Scale | null | undefined) {
  const safeScale = scale ?? DEFAULT_SCALE
  const absoluteHeightScale = Math.abs(safeScale.y)

  viewer.playerObject.scale.set(safeScale.x, safeScale.y, safeScale.z)
  viewer.playerObject.position.y = (1 - absoluteHeightScale) * 8
  viewer.nameTag = null
}

function syncNameTag(viewer: SkinViewer3D, currentNameTag: MinecraftNameTagObject | null, nameTag: string | null | undefined, scale: Scale | null | undefined) {
  if (currentNameTag) {
    viewer.playerWrapper.remove(currentNameTag)
    currentNameTag.disposeTag()
  }

  const normalizedNameTag = nameTag?.trim() ?? "";
  if (! normalizedNameTag) return null

  const nextNameTag = new MinecraftNameTagObject(normalizedNameTag, {
    fontFamily: "Minecraft",
    fontSize: 48,
    repaintAfterLoaded: true,
    height: 4
  })

  nextNameTag.position.y = 20 * Math.max(0.9, Math.abs((scale ?? DEFAULT_SCALE).y))
  viewer.playerWrapper.add(nextNameTag)
  return nextNameTag
}

function syncHalo(viewer: SkinViewer3D, currentHalo: MinecraftHaloObject | null, halo: number | null | undefined) {
  if (currentHalo) {
    viewer.playerObject.remove(currentHalo)
    currentHalo.dispose()
  }

  if (typeof halo !== "number") return null

  const nextHalo = new MinecraftHaloObject(halo)
  viewer.playerObject.add(nextHalo)
  return nextHalo
}

function syncDragonWings(viewer: SkinViewer3D, currentDragonWings: MinecraftDragonWingsObject | null, dragonWings: boolean) {
  if (currentDragonWings) {
    viewer.playerObject.skin.remove(currentDragonWings)
    currentDragonWings.dispose()
  }

  if (! dragonWings) return null

  const nextDragonWings = new MinecraftDragonWingsObject()
  viewer.playerObject.skin.add(nextDragonWings)
  return nextDragonWings
}

async function loadViewerTextures(viewer: SkinViewer3D, skinUrl: string, capeUrl?: string) {
  try {
    await viewer.loadSkin(skinUrl)
  }
  catch {
    await viewer.loadSkin(fallbackSkinUrl)
  }

  if (! capeUrl) return viewer.loadCape(null)

  try {
    await viewer.loadCape(capeUrl)
  }
  catch {
    viewer.loadCape(null)
  }
}

export function MinecraftSkinViewer({ capeUrl, dragonWings = false, halo = null, height = 400, nameTag = null, scale = null, skinUrl, width = 300 }: MinecraftSkinViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const viewerRef = useRef<SkinViewer3D | null>(null)
  const nameTagRef = useRef<MinecraftNameTagObject | null>(null)
  const haloRef = useRef<MinecraftHaloObject | null>(null)
  const dragonWingsRef = useRef<MinecraftDragonWingsObject | null>(null)
  const scaleX = scale?.x
  const scaleY = scale?.y
  const scaleZ = scale?.z

  useEffect(() => {
    const canvas = canvasRef.current
    if (! canvas) return

    const viewer = new SkinViewer3D({ canvas, height, width })

    viewerRef.current = viewer
    viewer.controls.enableRotate = true
    viewer.controls.enableZoom = true
    viewer.controls.enablePan = false
    viewer.controls.enableDamping = true
    viewer.controls.dampingFactor = 0.08
    viewer.controls.rotateSpeed = 0.8
    viewer.controls.zoomSpeed = 0.8
    viewer.controls.target.set(0, 2, 0)
    viewer.zoom = 0.72
    viewer.fov = 42
    viewer.globalLight.intensity = 3
    viewer.cameraLight.intensity = 0.6

    const idleAnimation = new IdleAnimation()
    idleAnimation.speed = 1
    idleAnimation.addAnimation(() => {
      haloRef.current?.tick()
      dragonWingsRef.current?.tick()
      nameTagRef.current?.tick()
    })
    viewer.animation = idleAnimation

    applyViewerState(viewer, null)
    //void viewer.loadPanorama(panoramaUrl)
    void loadViewerTextures(viewer, skinUrl, capeUrl)

    return () => {
      if (nameTagRef.current) {
        viewer.playerWrapper.remove(nameTagRef.current)
        nameTagRef.current.disposeTag()
        nameTagRef.current = null
      }

      if (haloRef.current) {
        viewer.playerObject.remove(haloRef.current)
        haloRef.current.dispose()
        haloRef.current = null
      }

      if (dragonWingsRef.current) {
        viewer.playerObject.skin.remove(dragonWingsRef.current)
        dragonWingsRef.current.dispose()
        dragonWingsRef.current = null
      }

      if (viewerRef.current === viewer) viewerRef.current = null

      viewer.dispose()
    }
  }, [ capeUrl, height, skinUrl, width ])

  useEffect(() => {
    const viewer = viewerRef.current
    if (! viewer) return

    const nextScale = scaleX === undefined || scaleY === undefined || scaleZ === undefined ? null : {
      x: scaleX, y: scaleY, z: scaleZ
    }

    applyViewerState(viewer, nextScale)
    nameTagRef.current = syncNameTag(viewer, nameTagRef.current, nameTag, nextScale)
  }, [ nameTag, scaleX, scaleY, scaleZ ])

  useEffect(() => {
    const viewer = viewerRef.current
    if (! viewer) return

    if (haloRef.current && typeof halo === "number") {
      haloRef.current.setColor(halo)
      return
    }

    haloRef.current = syncHalo(viewer, haloRef.current, halo)
  }, [ halo ])

  useEffect(() => {
    const viewer = viewerRef.current
    if (! viewer) return

    dragonWingsRef.current = syncDragonWings(viewer, dragonWingsRef.current, dragonWings)
  }, [ dragonWings ])

  return (
    <div
      className="mx-auto w-full overflow-hidden rounded-[0.3rem]"
      style={ { maxWidth: `${ width }px` } }
    >
      <canvas
        className="mx-auto block h-auto w-full max-w-full cursor-grab active:cursor-grabbing"
        ref={ canvasRef }
      />
    </div>
  )
}