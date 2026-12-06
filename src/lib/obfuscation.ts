const OBFUSCATION_GROUPS = [ "!',.:;i|", "l`", "\"()*I[]t{}", "<>fk", "#$%&+-/0123456789=?ABCDEFGHJKLMNOPQRSTUVWXYZ\\^_abcdeghjmnopqrsuvwxyz", "@~" ]

export const OBFUSCATION_TICK_MS = 50

export function scrambleText(text: string) {
  return Array.from(text, (character) => {
    const group = OBFUSCATION_GROUPS.find((glyphs) => glyphs.includes(character))
    return group ? group[Math.floor(Math.random() * group.length)] : character
  }).join("")
}
