import type { ProfilePlayer, Scale } from "./profile"
import { isJsonRecord } from "../utils"
import { HALO_UNSET } from "../lib/halo"
import { mapValues } from 'remeda'
import { type NameSegment, readNameSegments, renderName } from "./NameSegment"
import SiteConfig from "../lib/SiteConfig"

export type DatabaseEntryAxis = "x" | "y" | "z"

export interface DatabaseData {
  entries: Record<string, DatabaseEntry>,
  owners: Record<string, DatabaseOwner>,
}

// Permission keys come from the backend (SiteConfig.permissions)
export type DatabaseOwner = Record<string, boolean>

export const databaseOwnerFromUnknown = (value: unknown): DatabaseOwner => {
  if (! isJsonRecord(value)) return SiteConfig.defaultOwner
  return Object.fromEntries(SiteConfig.permissions.map((permission) => [ permission, value[permission] === true ]))
}

export const databaseOwnersFromUnknown = (value: unknown): Record<string, DatabaseOwner> => {
  if (! isJsonRecord(value)) return {}
  return mapValues(value, databaseOwnerFromUnknown)
}

export default class DatabaseEntry {
  private name: NameSegment[]
  private sizeX: number
  private sizeY: number
  private sizeZ: number
  private halo: number
  private dragonWings: number | null
  private badges: string[]

  constructor(name: NameSegment[] | null = null, sizeX: number | null = null, sizeY: number | null = null, sizeZ: number | null = null, halo: number | null = null, dragonWings: number | null = null, badges: string[] | null = null) {
    this.name = name ?? []
    this.sizeX = DatabaseEntry.readSize(sizeX)
    this.sizeY = DatabaseEntry.readSize(sizeY)
    this.sizeZ = DatabaseEntry.readSize(sizeZ)
    this.halo = DatabaseEntry.readHalo(halo)
    this.dragonWings = DatabaseEntry.readDragonWings(dragonWings)
    this.badges = DatabaseEntry.readBadges(badges)
  }

  static fromUnknown(value: unknown) {
    if (value instanceof DatabaseEntry) return value
    if (! isJsonRecord(value)) return new DatabaseEntry()

    return new DatabaseEntry(
      readNameSegments(value.name),
      DatabaseEntry.readSize(value.sizeX),
      DatabaseEntry.readSize(value.sizeY),
      DatabaseEntry.readSize(value.sizeZ),
      DatabaseEntry.readHalo(value.halo),
      DatabaseEntry.readDragonWings(value.dragonWings),
      DatabaseEntry.readBadges(value.badges)
    )
  }

  static entriesFromUnknown(value: unknown): Record<string, DatabaseEntry> {
    if (! isJsonRecord(value)) return {}
    return mapValues(value, DatabaseEntry.fromUnknown)
  }

  private static readSize(value: unknown) {
    if (typeof value !== "number") return 1
    return Number.isFinite(value) ? value : 1
  }

  private static readHalo(value: unknown) {
    if (typeof value !== "number" || ! Number.isInteger(value)) return HALO_UNSET
    return value
  }

  private static readDragonWings(value: unknown) {
    if (typeof value !== "number") return null
    return Number.isFinite(value) ? value : null
  }

  private static readBadges(value: unknown) {
    if (! Array.isArray(value)) return []
    return value.filter((badge): badge is string => typeof badge === "string")
  }

  getName() {
    return renderName(this.name)
  }

  getNameSegments() {
    return this.name
  }

  getSizeX() {
    return this.sizeX
  }

  getSizeY() {
    return this.sizeY
  }

  getSizeZ() {
    return this.sizeZ
  }

  getSize(axis: DatabaseEntryAxis) {
    if (axis === "x") return this.sizeX
    if (axis === "y") return this.sizeY
    return this.sizeZ
  }

  getHalo() {
    return this.halo
  }

  getDragonWings() {
    return this.dragonWings
  }

  getBadges() {
    return this.badges
  }

  setName(customName: NameSegment[]) {
    this.name = customName
    return this
  }

  setSizeX(sizeX: number) {
    this.sizeX = DatabaseEntry.readSize(sizeX)
    return this
  }

  setSizeY(sizeY: number) {
    this.sizeY = DatabaseEntry.readSize(sizeY)
    return this
  }

  setSizeZ(sizeZ: number) {
    this.sizeZ = DatabaseEntry.readSize(sizeZ)
    return this
  }

  setSize(axis: DatabaseEntryAxis, size: number) {
    if (axis === "x") return this.setSizeX(size)
    if (axis === "y") return this.setSizeY(size)
    return this.setSizeZ(size)
  }

  setHalo(halo: number) {
    this.halo = DatabaseEntry.readHalo(halo)
    return this
  }

  setDragonWings(dragonWings: number | null) {
    this.dragonWings = DatabaseEntry.readDragonWings(dragonWings)
    return this
  }

  removeHalo() {
    this.halo = HALO_UNSET
    return this
  }

  hasCustomHalo() {
    return this.halo !== HALO_UNSET
  }

  hasCustomScale() {
    return this.sizeX !== 1 || this.sizeY !== 1 || this.sizeZ !== 1
  }

  hasCustomName() {
    return this.name.length > 0
  }

  toScale(): Scale {
    return {
      x: this.sizeX,
      y: this.sizeY,
      z: this.sizeZ
    }
  }

  toProfilePlayer(player: ProfilePlayer): ProfilePlayer {
    return {
      ...player,
      displayName: this.getName().trim() || null,
      halo: this.getHalo(),
      dragonWings: this.dragonWings,
      scale: this.toScale()
    }
  }

  toJSON() {
    return {
      name: this.name,
      sizeX: this.sizeX,
      sizeY: this.sizeY,
      sizeZ: this.sizeZ,
      halo: this.hasCustomHalo() ? this.halo : null,
      dragonWings: this.dragonWings,
      badges: this.badges
    }
  }

  copy() {
    return new DatabaseEntry([ ...this.name ], this.sizeX, this.sizeY, this.sizeZ, this.halo, this.dragonWings, [ ...this.badges ])
  }
}