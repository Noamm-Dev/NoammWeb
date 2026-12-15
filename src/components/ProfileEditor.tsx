import { type FormEvent, type Key, type ReactNode, Suspense, useEffect, useRef } from "react"
import { RotateCcw, Sparkles, Trash2, Type } from "lucide-react"
import { ActionButton } from "./ActionButton"
import { MinecraftSkinViewer } from "./MinecraftSkinViewer"
import { MinecraftTextPreview } from "./MinecraftTextPreview"
import { RGBirdflopGenerator, Toggle } from "./RGBirdflopGenerator"
import { StatusBanner } from "./StatusBanner"
import { TextField } from "./TextField"
import { SCALE_AXES } from "../content/database"
import SiteConfig from "../lib/SiteConfig"
import { cssRgbToHalo, HALO_DEFAULT, HALO_UNSET, haloRgbToCss, haloToCss } from "../lib/halo"
import { getScaleSliderValue, type ScaleInputState } from "../lib/scale"
import type { DatabaseEntryAxis } from "../types/DatabaseEntry"
import type { NameSegment } from "../types/NameSegment"
import type { Scale } from "../types/profile"

const HALO_DEBOUNCE_DELAY_MS = 500

interface ProfileEditorProps {
  identity: string
  badge: string
  subtitle: string
  headerActions?: ReactNode
  disabled?: boolean
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void
  accountField?: ReactNode

  name: string
  nameError?: string | null
  nameSegments: NameSegment[]
  canEditName?: boolean
  generatorKey?: Key
  onGenerateName: (segment: NameSegment) => void
  onNameChange: (value: string) => void
  onRemoveName?: () => void

  scaleInput: ScaleInputState
  scaleFallback: Scale
  previewScale: Scale | null
  scaleError: string | null
  canEditSize?: boolean
  onScaleChange: (axis: DatabaseEntryAxis, value: string) => void

  // HALO_UNSET when the profile has no halo
  halo: number
  canEditHalo?: boolean
  onHaloChange: (halo: number) => void
  onRemoveHalo?: () => void

  dragonWings: boolean
  canEditDragonWings?: boolean
  onDragonWingsChange?: (dragonWings: boolean) => void

  children?: ReactNode
}

export function ProfileEditor({
  identity,
  badge,
  subtitle,
  headerActions,
  disabled = false,
  onSubmit,
  accountField,
  name,
  nameError = null,
  nameSegments,
  canEditName = true,
  generatorKey,
  onGenerateName,
  onNameChange,
  onRemoveName,
  scaleInput,
  scaleFallback,
  previewScale,
  scaleError,
  canEditSize = true,
  onScaleChange,
  halo,
  canEditHalo = true,
  onHaloChange,
  onRemoveHalo,
  dragonWings,
  canEditDragonWings = true,
  onDragonWingsChange,
  children
}: ProfileEditorProps) {
  const encodedIdentity = encodeURIComponent(identity)
  const skinUrl = `https://mc-heads.net/skin/${ encodedIdentity }`
  const hasCustomHalo = halo !== HALO_UNSET
  const previewHalo = hasCustomHalo ? halo : null

  const haloInputRef = useRef<HTMLInputElement | null>(null)
  const haloDebounceRef = useRef<number | null>(null)
  const haloInputCss = haloRgbToCss(hasCustomHalo ? halo : HALO_DEFAULT)

  useEffect(() => {
    if (haloInputRef.current) haloInputRef.current.value = haloInputCss
  }, [ haloInputCss ])

  const handleSetHalo = (rgb: string) => {
    if (haloDebounceRef.current !== null) window.clearTimeout(haloDebounceRef.current)

    haloDebounceRef.current = window.setTimeout(() => {
      haloDebounceRef.current = null
      const nextHalo = cssRgbToHalo(rgb, 255)
      if (nextHalo !== null) onHaloChange(nextHalo)
    }, HALO_DEBOUNCE_DELAY_MS)
  }

  const cancelHaloDebounce = () => {
    if (haloDebounceRef.current === null) return
    window.clearTimeout(haloDebounceRef.current)
    haloDebounceRef.current = null
  }

  const resetHalo = () => {
    cancelHaloDebounce()
    if (haloInputRef.current) haloInputRef.current.value = haloRgbToCss(HALO_DEFAULT)
    onHaloChange(HALO_DEFAULT)
  }

  const removeHalo = () => {
    cancelHaloDebounce()
    if (haloInputRef.current) haloInputRef.current.value = haloRgbToCss(HALO_DEFAULT)
    onRemoveHalo?.()
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center px-4 py-8">
      <section className="glass-card mx-auto flex w-full max-w-4xl flex-col px-8 py-7 text-center sm:px-9 sm:py-8">

        {/* Editor Header */ }
        <div className="mb-8 flex flex-row items-center justify-between border-b border-white/[0.04] pb-6">
          <div className="flex min-w-0 items-center gap-4">
            <div className="relative shrink-0">
              <img
                alt={ `${ identity } Minecraft head` }
                className="h-16 w-16 rounded-full border border-white/10 bg-[#111116] object-contain p-1.5 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04)]"
                src={ `https://mc-heads.net/head/${ encodedIdentity }/96` }
                style={ { imageRendering: "pixelated" } }
              />
              <span className="absolute -bottom-2 left-1/2 min-w-[58px] -translate-x-1/2 rounded-full bg-[#70a7ff] px-2.5 py-1 text-center text-[10px] font-extrabold uppercase leading-none tracking-wide text-white shadow-[0_6px_16px_rgba(112,167,255,0.34)] select-none">
                { badge }
              </span>
            </div>
            <div className="min-w-0 text-left">
              <h1 className="truncate text-xl font-bold leading-none tracking-tight text-white">{ identity }</h1>
              <p className="mt-1 text-xs font-medium text-zinc-500">{ subtitle }</p>
            </div>
          </div>

          { headerActions }
        </div>

        <form
          onSubmit={ onSubmit }
          onKeyDown={ (e) => {
            if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
              e.preventDefault()
            }
          } }
        >
          {/* Main Two Column Workspace */ }
          <div className="grid grid-cols-1 items-start gap-8 md:grid-cols-2">

            {/* LEFT COLUMN: Customizing Inputs */ }
            <div className="flex flex-col gap-5 text-left">
              { accountField }

              {/* Visual Gradient Generator */ }
              <div className="flex flex-col gap-4">
                { canEditName && (
                  <RGBirdflopGenerator
                    key={ generatorKey }
                    disabled={ disabled }
                    initialText={ identity }
                    initialValue={ nameSegments }
                    onGenerate={ onGenerateName }
                    previewEmptyLabel={ identity }
                    previewValue={ name }
                  />
                ) }

                { ! canEditName && (
                  <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-3.5">
                    <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.14em] text-white/45">
                      Display Name Preview
                    </span>
                    <MinecraftTextPreview
                      className="minecraft-preview-centered min-h-[48px]"
                      emptyLabel={ identity }
                      value={ name }
                    />
                  </div>
                ) }

                <div className="flex items-end gap-2">
                  <div className="min-w-0 flex-1">
                    <TextField
                      autoComplete="off"
                      disabled={ disabled || ! canEditName }
                      icon={ <Type className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true"/> }
                      label="Custom Name"
                      multiline={ false }
                      onChange={ event => onNameChange(event.target.value) }
                      placeholder={ `{"text":"${ identity }","color":"#4498DB"}` }
                      value={ name }
                    />
                  </div>
                  { onRemoveName && (
                    <ActionButton
                      aria-label="Remove custom name"
                      className="h-[46px] w-[46px] shrink-0 px-0 py-0"
                      disabled={ disabled || ! canEditName || ! name.trim() }
                      icon={ <Trash2 className="h-4 w-4" aria-hidden="true"/> }
                      onClick={ onRemoveName }
                      variant="danger"
                    />
                  ) }
                </div>

                <StatusBanner message={ nameError } tone="error"/>
              </div>
            </div>

            {/* RIGHT COLUMN: Interactive Skin Viewer & Scaling */ }
            <div className="flex flex-col gap-4 text-left">
              {/* Transparent viewport container */ }
              <div className="relative flex h-[340px] items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-white/[0.035]">
                <Suspense fallback={
                  <div className="grid aspect-[3/4] h-[320px] w-full place-items-center rounded-xl bg-black/20 text-xs font-semibold text-zinc-500">
                    Loading skin...
                  </div>
                }>
                  <MinecraftSkinViewer
                    key={ skinUrl }
                    dragonWings={ dragonWings }
                    halo={ previewHalo }
                    height={ 320 }
                    scale={ previewScale }
                    skinUrl={ skinUrl }
                    width={ 320 }
                  />
                </Suspense>
              </div>

              {/* Scale Tuning Sliders */ }
              <div className="mt-2 flex flex-col gap-4">
                { SCALE_AXES.map((axis) => (
                  <div className="grid grid-cols-[1rem_minmax(0,1fr)_4.75rem] items-center gap-3" key={ axis }>
                    <label
                      className="text-xs font-bold text-zinc-500"
                      htmlFor={ `profile-scale-${ axis }` }
                    >
                      { axis.toUpperCase() }
                    </label>
                    <input
                      aria-label={ `Size ${ axis.toUpperCase() } slider` }
                      className="scale-slider"
                      disabled={ disabled || ! canEditSize }
                      max={ SiteConfig.sliderConfig.max }
                      min={ SiteConfig.sliderConfig.min }
                      onChange={ (e) => onScaleChange(axis, e.target.value) }
                      step={ SiteConfig.sliderConfig.step }
                      type="range"
                      value={ getScaleSliderValue(scaleInput[axis], scaleFallback[axis]) }
                    />
                    <input
                      aria-label={ `Exact size ${ axis.toUpperCase() }` }
                      className="h-9 w-full rounded-xl border border-white/10 bg-white/[0.05] px-2 text-center font-mono text-sm font-bold text-white outline-none transition focus:border-cyan-300/50 focus:ring-4 focus:ring-cyan-300/15 disabled:cursor-not-allowed disabled:opacity-60"
                      disabled={ disabled || ! canEditSize }
                      id={ `profile-scale-${ axis }` }
                      inputMode="decimal"
                      onChange={ (e) => onScaleChange(axis, e.target.value) }
                      type="text"
                      value={ scaleInput[axis] }
                    />
                  </div>
                )) }
              </div>

              <div>
                <span className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase text-white/60">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true"/>
                  <span>Halo Color</span>
                </span>
                <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
                  <input
                    aria-label="Halo color"
                    className="h-9 w-11 shrink-0 cursor-pointer rounded-lg border border-white/10 bg-transparent p-0.5 disabled:cursor-not-allowed disabled:opacity-60"
                    defaultValue={ haloInputCss }
                    disabled={ disabled || ! canEditHalo }
                    onChange={ (event) => handleSetHalo(event.target.value) }
                    ref={ haloInputRef }
                    type="color"
                  />
                  <span className="shrink-0 rounded-lg border border-white/10 bg-black/15 px-2 py-1 font-mono text-[11px] text-white/55">
                    { hasCustomHalo ? haloToCss(halo) : "None" }
                  </span>
                  <ActionButton
                    aria-label="Reset halo"
                    className="ml-auto h-9 w-9 shrink-0 rounded-lg border-transparent bg-transparent px-0 py-0 text-white/42 hover:bg-white/[0.04] hover:text-white/70"
                    disabled={ disabled || ! canEditHalo }
                    icon={ <RotateCcw className="h-3.5 w-3.5" aria-hidden="true"/> }
                    onClick={ resetHalo }
                    variant="ghost"
                  />
                  { onRemoveHalo && (
                    <ActionButton
                      aria-label="Remove halo"
                      className="h-9 w-9 shrink-0 rounded-lg border-transparent bg-transparent px-0 py-0 text-red-200/60 hover:bg-red-500/10 hover:text-red-100"
                      disabled={ disabled || ! canEditHalo || ! hasCustomHalo }
                      icon={ <Trash2 className="h-3.5 w-3.5" aria-hidden="true"/> }
                      onClick={ removeHalo }
                      variant="ghost"
                    />
                  ) }
                </div>
              </div>

              { onDragonWingsChange && (
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
                  <Toggle checked={ dragonWings } disabled={ disabled || ! canEditDragonWings } onChange={ onDragonWingsChange } label="Dragon Wings"/>
                </div>
              ) }

              <StatusBanner message={ scaleError } tone="error"/>
            </div>
          </div>

          { children && (
            <>
              <hr className="border-white/[0.04] my-6"/>
              { children }
            </>
          ) }
        </form>
      </section>
    </main>
  )
}
