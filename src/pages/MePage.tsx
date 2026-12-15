import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Navigate, useNavigate } from "react-router-dom"
import { LogOut, Timer } from "lucide-react"
import { ActionButton } from "../components/ActionButton"
import { ProfileEditor } from "../components/ProfileEditor"
import { SiteCredit } from "../components/SiteCredit"
import AuthSession from "../lib/AuthSession"
import NoammApi, { NoammApiError } from "../lib/NoammApi"
import NotificationManager from "../lib/NotificationManager"
import { getCustomNameError } from "../lib/custom-name"
import { parseScaleInput, parseScaleInputState, scalesEqual, scaleToScaleInput, type ScaleInputState } from "../lib/scale"
import type { ProfilePlayer } from "../types/profile"
import { formatTime, getErrorMessage } from '../utils'
import DatabaseEntry, { type DatabaseEntryAxis } from '../types/DatabaseEntry'
import { flattenSegments, type NameSegment } from '../types/NameSegment'

type SessionSource = "local" | "server"

const entryToScaleInput = (entry: DatabaseEntry): ScaleInputState => scaleToScaleInput(entry.toScale())

const NAME_DEBOUNCE_DELAY_MS = 500
const DEFAULT_DRAGON_WINGS = 1

export function MePage() {
  const navigate = useNavigate()
  const [ player, setPlayer ] = useState<ProfilePlayer | null>(null)
  const [ sessionSource, setSessionSource ] = useState<SessionSource | null>(null)
  const [ isLoading, setIsLoading ] = useState(true)
  const [ isSaving, setIsSaving ] = useState(false)
  const [ isSigningOut, setIsSigningOut ] = useState(false)
  const [ databaseEntry, setDatabaseEntry ] = useState<DatabaseEntry>(new DatabaseEntry())
  const [ scaleInput, setScaleInput ] = useState<ScaleInputState>(() => entryToScaleInput(new DatabaseEntry()))
  const [ sessionRemainingMs, setSessionRemainingMs ] = useState<number | null>(null)
  const [ errorMessage, setErrorMessage ] = useState<string | null>(null)
  const [ successMessage, setSuccessMessage ] = useState<string | null>(null)

  // raw text component json typed into the custom name field, converted to segments by the server on save
  const [ nameJson, setNameJson ] = useState<string | null>(null)
  const [ generatorKey, setGeneratorKey ] = useState(0)
  const nameJsonRef = useRef<string | null>(null)
  const nameDebounceRef = useRef<number | null>(null)
  // remounting the generator makes it emit the converted name back, that echo must not replace the typed json
  const convertedSegmentRef = useRef<string | null>(null)

  const handleGenerateName = useCallback((segment: NameSegment) => {
    if (JSON.stringify(segment) === convertedSegmentRef.current) return
    convertedSegmentRef.current = null
    nameJsonRef.current = null
    setNameJson(null)
    setDatabaseEntry((entry) => entry.copy().setName([ segment ]))
  }, [])

  const handleSetNameJson = (json: string) => {
    nameJsonRef.current = json
    setNameJson(json)
    if (nameDebounceRef.current !== null) window.clearTimeout(nameDebounceRef.current)

    nameDebounceRef.current = window.setTimeout(() => {
      nameDebounceRef.current = null
      if (json.trim()) void syncGeneratorWithJson(json)
    }, NAME_DEBOUNCE_DELAY_MS)
  }

  async function syncGeneratorWithJson(json: string) {
    const segments = await NoammApi.convertName(json).catch((error: unknown) => {
      // half typed json is rejected with a 400 while typing, anything else is a real failure
      if (! (error instanceof NoammApiError && error.status === 400)) setErrorMessage(getErrorMessage(error))
      return null
    })
    if (! segments || nameJsonRef.current !== json) return

    const flat = flattenSegments(segments)
    if (! flat) return

    convertedSegmentRef.current = JSON.stringify(flat)
    setDatabaseEntry((entry) => entry.copy().setName(segments))
    setGeneratorKey((key) => key + 1)
  }

  const removeCustomName = () => {
    if (nameDebounceRef.current !== null) {
      window.clearTimeout(nameDebounceRef.current)
      nameDebounceRef.current = null
    }

    nameJsonRef.current = null
    setNameJson(null)
    setDatabaseEntry((entry) => entry.copy().setName([]))
  }

  const setCustomScale = (axis: DatabaseEntryAxis, value: string) => {
    const normalizedValue = value.replace(/,/g, ".")
    setScaleInput((currentState) => ({ ...currentState, [axis]: normalizedValue }))

    const parsedValue = parseScaleInput(normalizedValue)
    if (Number.isFinite(parsedValue)) setDatabaseEntry((entry) => entry.copy().setSize(axis, parsedValue))
  }

  const expireAuthSession = useCallback(() => {
    AuthSession.clear()
    setPlayer(null)
    setSessionSource(null)
    setSessionRemainingMs(null)
    setIsSaving(false)
    setSuccessMessage(null)
    setErrorMessage(null)
    NotificationManager.notify({ message: "Your MC-ID session expired. Please log in again.", tone: "info" })
    navigate("/login", { replace: true })
  }, [ navigate ])

  useEffect(() => {
    let isMounted = true

    function applyPlayer(player: ProfilePlayer, entry: DatabaseEntry, source: SessionSource) {
      setPlayer(player)
      setSessionSource(source)
      setDatabaseEntry(entry)
      setScaleInput(entryToScaleInput(entry))

      AuthSession.updatePlayer(player)
    }

    async function loadSession() {
      setIsLoading(true)
      try {
        const response = await NoammApi.fetchMe()
        if (! isMounted) return

        if (response.authenticated && response.authorized) return applyPlayer(response.player, response.databaseEntry, "server")

        const local = AuthSession.read()
        if (local) return applyPlayer(local.player, DatabaseEntry.fromUnknown({
          name: local.player.displayName,
          sizeX: local.player.scale?.x,
          sizeY: local.player.scale?.y,
          sizeZ: local.player.scale?.z
        }), "local")
        setPlayer(null)
      }
      catch (error) {
        if (! isMounted) return
        if (error instanceof NoammApiError && (error.status === 401 || error.status === 403)) return expireAuthSession()

        const local = AuthSession.read()
        if (local) return applyPlayer(local.player, DatabaseEntry.fromUnknown({
          name: local.player.displayName,
          sizeX: local.player.scale?.x,
          sizeY: local.player.scale?.y,
          sizeZ: local.player.scale?.z
        }), "local")

        setErrorMessage(getErrorMessage(error))
        setPlayer(null)
      }
      finally {
        if (isMounted) setIsLoading(false)
      }
    }

    void loadSession()
    return () => {
      isMounted = false
    }
  }, [ expireAuthSession ])

  useEffect(() => {
    if (! player) return

    function sync() {
      const remaining = AuthSession.timeRemaining()
      if (remaining === null || remaining <= 0) return expireAuthSession()
      setSessionRemainingMs(remaining)
    }

    sync()
    const id = window.setInterval(sync, 1000)
    return () => window.clearInterval(id)
  }, [ expireAuthSession, player ])

  useEffect(() => NotificationManager.notify({ message: errorMessage, tone: "error" }), [ errorMessage ])
  useEffect(() => NotificationManager.notify({ message: successMessage, tone: "success" }), [ successMessage ])

  const parsedScale = useMemo(() => parseScaleInputState(scaleInput), [ scaleInput ])

  const nameValue = nameJson ?? databaseEntry.getName()
  const customName = nameValue.trim() || null
  const previewScale = parsedScale.error === null ? parsedScale.value : (player?.scale ?? null)
  const canEditName = player?.hasName !== false
  const canEditSize = player?.hasSize !== false
  const canEditHalo = player?.hasHalo !== false
  const canEditDragonWings = player?.hasDragonWings !== false
  const serverBacked = sessionSource === "server"
  const hasNameChanged = player !== null && customName !== player.displayName
  const hasScaleChanged = player !== null && parsedScale.error === null && ! scalesEqual(parsedScale.value, player.scale)
  const hasHaloChanged = player !== null && canEditHalo && player.halo !== null && databaseEntry.getHalo() !== player.halo
  const hasDragonWingsChanged = player !== null && databaseEntry.getDragonWings() !== (player.dragonWings ?? null)
  const hasChanges = hasNameChanged || hasScaleChanged || hasHaloChanged || hasDragonWingsChanged

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (! player) return
    if (! serverBacked) return NotificationManager.notify({ message: "Profile saving needs an active MC-ID session.", tone: "error" })
    if (! AuthSession.read()) return expireAuthSession()
    if (parsedScale.value === null) return NotificationManager.notify({ message: parsedScale.error, tone: "error" })
    if (! hasChanges) return

    if (! canEditName && hasNameChanged) return NotificationManager.notify({ message: "You do not have permission to edit your custom name.", tone: "error" })
    if (! canEditSize && hasScaleChanged) return NotificationManager.notify({ message: "You do not have permission to edit your size.", tone: "error" })
    if (! canEditHalo && hasHaloChanged) return NotificationManager.notify({ message: "You do not have permission to edit your halo.", tone: "error" })
    if (! canEditDragonWings && hasDragonWingsChanged) return NotificationManager.notify({ message: "You do not have permission to edit your dragon wings.", tone: "error" })
    if (customName !== null) {
      const nameError = getCustomNameError(customName, player.username)
      if (nameError) return NotificationManager.notify({ message: nameError, tone: "error" })
    }

    setIsSaving(true)
    setErrorMessage(null)
    setSuccessMessage(null)

    try {
      const entryToSave = databaseEntry.copy().setSizeX(parsedScale.value.x).setSizeY(parsedScale.value.y).setSizeZ(parsedScale.value.z)
      if (nameJson !== null) entryToSave.setName(nameJson.trim() ? await NoammApi.convertName(nameJson) : [])
      const response = await NoammApi.updateEntry(entryToSave)
      const updatedPlayer = response.toProfilePlayer(player)
      setDatabaseEntry(response)
      nameJsonRef.current = null
      setNameJson(null)
      setScaleInput(entryToScaleInput(response))
      setPlayer(updatedPlayer)
      AuthSession.updatePlayer(updatedPlayer)

      setSuccessMessage("Profile saved.")
    }
    catch (error) {
      if (error instanceof NoammApiError && (error.status === 401 || error.status === 403)) return expireAuthSession()

      setErrorMessage(getErrorMessage(error))
    }
    finally {
      setIsSaving(false)
    }
  }

  async function handleLogout() {
    setIsSigningOut(true)
    AuthSession.clear()
    setIsSigningOut(false)
    navigate("/login", { replace: true })
  }

  if (isLoading) return (
    <main className="relative grid h-screen overflow-hidden place-items-center px-5 py-8">
      <section className="glass-card w-full max-w-[460px] p-6 text-center">
        <p className="text-sm font-semibold text-white/55">Loading profile...</p>
        <SiteCredit className="mt-5"/>
      </section>
    </main>
  )

  if (! player) return <Navigate replace to="/login"/>


  const displayLabel = player.username ?? player.uuid
  const isDonor = canEditName || canEditSize || canEditHalo || canEditDragonWings

  return (
    <ProfileEditor
      identity={ displayLabel }
      badge={ isDonor ? "Donor" : "User" }
      subtitle="Donator Customisation"
      headerActions={
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          { sessionRemainingMs !== null && (
            <div className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-cyan-300/20 bg-cyan-400/[0.08] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_12px_30px_rgba(34,211,238,0.08)]">
              <Timer className="h-4 w-4 text-cyan-200" aria-hidden="true"/>
              <span className="text-white/45">Session</span>
              <span className="font-mono text-base font-extrabold text-white">
                { formatTime(sessionRemainingMs) }
              </span>
            </div>
          ) }
          <ActionButton
            disabled={ isSigningOut }
            icon={ <LogOut className="h-4 w-4" aria-hidden="true"/> }
            onClick={ () => void handleLogout() }
            variant="danger"
          >
            { isSigningOut ? "Logging out..." : "Logout" }
          </ActionButton>
        </div>
      }
      disabled={ isSaving }
      onSubmit={ handleSubmit }
      name={ nameValue }
      nameSegments={ databaseEntry.getNameSegments() }
      canEditName={ canEditName }
      generatorKey={ generatorKey }
      onGenerateName={ handleGenerateName }
      onNameChange={ handleSetNameJson }
      onRemoveName={ removeCustomName }
      scaleInput={ scaleInput }
      scaleFallback={ databaseEntry.toScale() }
      previewScale={ previewScale }
      scaleError={ parsedScale.error }
      canEditSize={ canEditSize }
      onScaleChange={ setCustomScale }
      halo={ databaseEntry.getHalo() }
      canEditHalo={ canEditHalo }
      onHaloChange={ (halo) => setDatabaseEntry((entry) => entry.copy().setHalo(halo)) }
      onRemoveHalo={ () => setDatabaseEntry((entry) => entry.copy().removeHalo()) }
      dragonWings={ databaseEntry.getDragonWings() !== null }
      canEditDragonWings={ canEditDragonWings }
      onDragonWingsChange={ (enabled) => setDatabaseEntry((entry) => entry.copy().setDragonWings(enabled ? (player.dragonWings ?? DEFAULT_DRAGON_WINGS) : null)) }
    >
      <ActionButton
        disabled={ isSaving || ! serverBacked || ! hasChanges || parsedScale.error !== null || (! canEditName && ! canEditSize && ! canEditHalo && ! canEditDragonWings) }
        type="submit"
        variant="primary"
        className="w-full bg-[#70a7ff] hover:bg-[#5896ff] disabled:bg-zinc-800 disabled:text-zinc-500 text-white font-bold py-3.5 rounded-xl transition-all duration-200 text-center flex justify-center items-center"
      >
        { isSaving ? "Saving..." : "Save Changes" }
      </ActionButton>
    </ProfileEditor>
  )
}
