import { useCallback, useEffect, useMemo, useState } from "react"
import { UserRound } from "lucide-react"
import { ProfileEditor } from "../components/ProfileEditor"
import { TextField } from "../components/TextField"
import { DEFAULT_SCALE } from "../content/database"
import { getCustomNameError } from "../lib/custom-name"
import { HALO_DEFAULT } from "../lib/halo"
import { parseScaleInputState, scaleToScaleInput, type ScaleInputState } from "../lib/scale"
import type { DatabaseEntryAxis } from "../types/DatabaseEntry"
import { type NameSegment, renderName } from "../types/NameSegment"

const PREVIEW_USERNAME = "Noamm"
const DEBOUNCE_DELAY_MS = 500

const isMinecraftUsername = (value: string) => /^[a-zA-Z0-9_]{3,16}$/.test(value.trim())

export function PreviewPage() {
  const [ minecraftUsername, setMinecraftUsername ] = useState(PREVIEW_USERNAME)
  const [ debouncedUsername, setDebouncedUsername ] = useState(PREVIEW_USERNAME)
  const [ customName, setCustomName ] = useState("")
  const [ nameSegments, setNameSegments ] = useState<NameSegment[]>([])
  const [ halo, setHalo ] = useState(HALO_DEFAULT)
  const [ dragonWings, setDragonWings ] = useState(false)
  const [ scaleInput, setScaleInput ] = useState<ScaleInputState>(() => scaleToScaleInput(DEFAULT_SCALE))

  const handleGenerateName = useCallback((segment: NameSegment) => {
    setNameSegments([ segment ])
    setCustomName(renderName([ segment ]))
  }, [])

  useEffect(() => {
    const handler = setTimeout(() => setDebouncedUsername(minecraftUsername), DEBOUNCE_DELAY_MS)
    return () => clearTimeout(handler)
  }, [ minecraftUsername ])

  const parsedScale = useMemo(() => parseScaleInputState(scaleInput), [ scaleInput ])
  const requestedUsername = debouncedUsername.trim() || PREVIEW_USERNAME
  const previewUsername = isMinecraftUsername(requestedUsername) ? requestedUsername : PREVIEW_USERNAME
  const previewScale = parsedScale.error === null ? parsedScale.value : DEFAULT_SCALE
  const nameError = customName.trim() ? getCustomNameError(customName.trim(), previewUsername) : null

  const setCustomScale = (axis: DatabaseEntryAxis, value: string) => {
    const normalizedValue = value.replace(/,/g, ".")
    setScaleInput((currentState) => ({ ...currentState, [axis]: normalizedValue }))
  }

  return (
    <ProfileEditor
      identity={ previewUsername }
      badge="Preview"
      subtitle="Donator Customisation Preview"
      accountField={
        <TextField
          autoComplete="off"
          icon={ <UserRound className="h-3.5 w-3.5" aria-hidden="true"/> }
          label="Minecraft Account"
          onChange={ event => setMinecraftUsername(event.target.value) }
          placeholder={ PREVIEW_USERNAME }
          value={ minecraftUsername }
        />
      }
      name={ customName }
      nameError={ nameError }
      nameSegments={ nameSegments }
      generatorKey={ previewUsername }
      onGenerateName={ handleGenerateName }
      onNameChange={ setCustomName }
      scaleInput={ scaleInput }
      scaleFallback={ DEFAULT_SCALE }
      previewScale={ previewScale }
      scaleError={ parsedScale.error }
      onScaleChange={ setCustomScale }
      halo={ halo }
      onHaloChange={ setHalo }
      dragonWings={ dragonWings }
      onDragonWingsChange={ setDragonWings }
    />
  )
}
