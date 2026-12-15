import SiteConfig from "./SiteConfig"
import { getPlainMinecraftText, parseMinecraftTextSegments } from "./minecraft-text"

const VARIATION_SELECTORS_REGEX = /[\uFE0F\uFE0E]/g

export const getCustomNameError = (name: string, username: string | null): string | null => {
  const plainText = getPlainMinecraftText(name).replace(VARIATION_SELECTORS_REGEX, "")
  if (Array.from(plainText).some((character) => SiteConfig.nameRules.bannedCharacters.includes(character))) {
    return "Your custom name contains a forbidden character."
  }

  if (plainText.length > SiteConfig.nameRules.maxLength) {
    return `Your custom name must be at most ${ SiteConfig.nameRules.maxLength } characters.`
  }

  if (! username) return null

  // Same check as the server: the username has to be its own word, so "[YOUTUBE] Brint" passes but "Brint2" doesn't.
  if (! new RegExp(`(?<![A-Za-z0-9_])${ username }(?![A-Za-z0-9_])`, "i").test(plainText)) {
    return "Your custom name must contain your Minecraft username. Only symbols/unicodes are supported around it."
  }

  if (! showsUsername(name, username)) return "Your Minecraft username can't be obfuscated in your custom name."

  return null
}

// Same check as the server: some occurrence of the username must have no obfuscated characters.
const showsUsername = (name: string, username: string) => {
  const obfuscated = new Set<number>()
  let plainText = ""
  for (const segment of parseMinecraftTextSegments(name)) {
    const text = segment.text.replace(VARIATION_SELECTORS_REGEX, "")
    if (segment.obfuscated) for (let i = 0; i < text.length; i ++) obfuscated.add(plainText.length + i)
    plainText += text
  }

  return Array.from(plainText.matchAll(new RegExp(`(?<![A-Za-z0-9_])${ username }(?![A-Za-z0-9_])`, "gi")))
    .some((match) => ! Array.from(match[0], (_, i) => match.index + i).some((i) => obfuscated.has(i)))
}
