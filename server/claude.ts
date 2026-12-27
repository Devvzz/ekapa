import Anthropic from '@anthropic-ai/sdk'

export type Trouble = 'down' | 'busy' | 'cut' | 'refused'
export interface Answer { text: string; error?: Trouble; tokensIn: number; tokensOut: number }
export interface Request { model?: string; prompt: string; images: string[]; maxTokens: number; effort: 'low' | 'medium' | 'high'; schema?: Record<string, unknown>; signal: AbortSignal }
/** Asks the AI once. Throws only when nothing can be known about the cost. */
export type Ai = (r: Request) => Promise<Answer>

export function claude(model: string): Ai {
  // The key comes from ANTHROPIC_API_KEY and never leaves this computer.
  const client = new Anthropic({ maxRetries: 1, timeout: 270_000 })
  return async r => {
    try {
      const m = await client.messages.stream({
        model: r.model ?? model, max_tokens: r.maxTokens, output_config: { effort: r.effort, ...(r.schema ? { format: { type: 'json_schema' as const, schema: r.schema } } : {}) },
        messages: [{ role: 'user', content: [
          ...r.images.flatMap((data, i): Anthropic.ContentBlockParam[] => [
            ...(r.images.length > 1 ? [{ type: 'text' as const, text: `Page ${i + 1}:` }] : []),
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } }]),
          { type: 'text', text: r.prompt }] }],
      }, { signal: AbortSignal.any([r.signal, AbortSignal.timeout(280_000)]) }).finalMessage()
      const text = m.content.flatMap(b => (b.type === 'text' ? [b.text] : [])).join('')
      const error = m.stop_reason === 'refusal' ? 'refused' : m.stop_reason === 'max_tokens' ? 'cut' : m.stop_reason === 'end_turn' && text ? undefined : 'down'
      return { text, error, tokensIn: m.usage.input_tokens + (m.usage.cache_read_input_tokens ?? 0) + (m.usage.cache_creation_input_tokens ?? 0), tokensOut: m.usage.output_tokens }
    } catch (e) {
      // A refused request costs nothing. A broken connection may have cost something, so that is passed on.
      if (e instanceof Anthropic.APIError && e.status) {
        console.error(`AI error ${e.status} ${e.requestID ?? ''}`)
        return { text: '', error: e.status === 429 || e.status === 529 ? 'busy' : 'down', tokensIn: 0, tokensOut: 0 }
      }
      throw e
    }
  }
}
