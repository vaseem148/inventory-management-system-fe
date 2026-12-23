/** Serial numbers as people type and scan them: separated by spaces, commas or new lines. */
export const serialsIn = (text: string): string[] => text.split(/[\s,]+/).filter(Boolean)

/** The numbers of a list that a person ticked, and those typed beside it, each once. */
export function serialsThere(ticked: readonly string[], typed: string): string[] {
  return [...new Set([...ticked, ...serialsIn(typed).map((serial) => serial.toUpperCase())])]
}
