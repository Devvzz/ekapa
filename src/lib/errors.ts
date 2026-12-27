export type AiCode = 'offline' | 'down' | 'busy' | 'denied' | 'cut' | 'bad' | 'slow' | 'stopped' | 'missing'
  /** Only from our own server: today's help is used up, the AI is switched off, the notice was not accepted yet, the AI declined. */
  | 'quota' | 'off' | 'consent' | 'refused'
export class AiError extends Error { code: AiCode; constructor(code: AiCode) { super('ai: ' + code); this.code = code } }
