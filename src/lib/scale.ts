import SiteConfig from "./SiteConfig"
import type { Scale } from "../types/profile"
import type { DatabaseEntryAxis } from "../types/DatabaseEntry"

export type ParsedScale = { error: string, value: null } | { error: null, value: Scale }
export type ScaleInputState = Record<DatabaseEntryAxis, string>

export const scalesEqual = (a: Scale | null, b: Scale | null) => a === b || (a !== null && b !== null && a.x === b.x && a.y === b.y && a.z === b.z)
const formatScaleInput = (value: number | null | undefined) => typeof value === "number" && Number.isFinite(value) ? String(value) : "1"
export const scaleToScaleInput = (scale: Scale): ScaleInputState => ({
  x: formatScaleInput(scale.x),
  y: formatScaleInput(scale.y),
  z: formatScaleInput(scale.z)
})
export const parseScaleInputState = (scaleInput: ScaleInputState) => validateScale({
  x: parseScaleInput(scaleInput.x),
  y: parseScaleInput(scaleInput.y),
  z: parseScaleInput(scaleInput.z)
})

export const parseScaleInput = (value: string) => {
  const normalizedValue = value.trim().replace(",", ".")
  if (! normalizedValue) return Number.NaN
  return Number(normalizedValue)
}

const validateScale = (scale: Scale): ParsedScale => {
  for (const value of Object.values(scale)) {
    if (! Number.isFinite(value)) return { error: "Scale values must be valid numbers.", value: null }
    if (value < SiteConfig.sliderConfig.min || value > SiteConfig.sliderConfig.max) return {
      error: `Scale values must stay between ${ SiteConfig.sliderConfig.min } and ${ SiteConfig.sliderConfig.max }.`, value: null
    }
    if (Math.abs(value) <= SiteConfig.minAbsoluteSize) return {
      error: `Scale values must be at least ${ SiteConfig.minAbsoluteSize } away from zero.`, value: null
    }
  }
  return { error: null, value: scale }
}

export const getScaleSliderValue = (value: string, fallback: number) => {
  const parsedValue = parseScaleInput(value)
  const safeValue = Number.isFinite(parsedValue) ? parsedValue : fallback
  return Math.min(SiteConfig.sliderConfig.max, Math.max(SiteConfig.sliderConfig.min, safeValue))
}
