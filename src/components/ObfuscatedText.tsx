import { useEffect, useState } from "react"
import { OBFUSCATION_TICK_MS, scrambleText } from "../lib/obfuscation.ts"

export function ObfuscatedText({ text }: { text: string }) {
  const [ , setTick ] = useState(0)

  useEffect(() => {
    const interval = window.setInterval(() => setTick((tick) => tick + 1), OBFUSCATION_TICK_MS)
    return () => window.clearInterval(interval)
  }, [])

  return scrambleText(text)
}
