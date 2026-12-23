/**
 * "Are you sure?" in the app's own dialog, in the language of the page: `if (await ask({ title, action })) …`.
 * AppShell shows it; one question at a time is enough.
 */
export interface Question {
  title: string
  text?: string
  /** The word on the button that does it. */
  action: string
}

const state = $state({ question: null as Question | null })
let answer: ((yes: boolean) => void) | null = null

export function ask(question: Question): Promise<boolean> {
  reply(false)
  state.question = question
  return new Promise((resolve) => (answer = resolve))
}

export function reply(yes: boolean) {
  state.question = null
  answer?.(yes)
  answer = null
}

export const asked = {
  get question() {
    return state.question
  },
}
