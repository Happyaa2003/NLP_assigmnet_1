export type Mode = 'enhanced' | 'ordinary'
export type Options = {
  model: string
  top_k: number
  threshold: number
  temperature: number
  context: number
  hybrid: boolean
}
export type Status = {
  online: boolean
  models: string[]
  chat: string[]
  settings: Options
  embedding: string
  documents: number
  chunks: number
  indexed: boolean
  triples: number
  words: number
  overlap: number
}
export type Chunk = { id: string; doc_id: string; text: string }
export type Resource = {
  id: string
  title: string
  description: string
  type: string
  url: string
  categories: string[]
  date: string
  authorization: string
  verification: string
  audience: string
  hash: string
  chunks: Chunk[]
}
export type Concept = {
  id: string
  group: string
  terms: string[]
  ancestors: string[]
  related: string[]
  guides: string[]
  referrals: string[]
}
export type Hit = Chunk & {
  document: Resource
  rank: number
  similarity: number
  score: number
  boosted: boolean
  semantic_rank: number
  lexical_rank: number | null
  eligible: boolean
}
export type Trace = {
  query: string
  mode: Mode
  contextual: string
  expanded: string
  concepts: Concept[]
  filters: string[]
  recommendations: string[]
  referrals: string[]
  hits: Hit[]
  context: Hit[]
  decision: string
  sufficient: boolean
  message: string
  k: number
  threshold: number
  hybrid: boolean
  retrieval_ms: number
}
export type Turn = {
  query: string
  answer: string
  trace?: Trace
  error?: string
  generation_ms?: number
  vote?: number
  model?: string
}
export type Session = { id: string; turns: Turn[] }
export type Graph = {
  nodes: { id: string; group: string; label: string; properties: Record<string, string> }[]
  edges: { source: string; target: string; label: string }[]
  triples: number
}
export type Row = {
  id: string
  query: string
  mode: Mode
  expected_docs: string[]
  behavior: string
  decision: string
  hits: string[]
  issues: string
  answer: string
  rr: number
  latency_ms: number
  concepts: string[]
  context: string[]
}
export type Results = {
  timestamp: string
  settings: Options
  embedding: string
  generation: boolean
  summary: Record<Mode, Record<string, number | null>>
  rows: Row[]
}
export const human = (s: string) => s.replace(/([a-z])([A-Z])/g, '$1 $2')
export const json = (body: unknown, method = 'POST') => ({
  method,
  body: JSON.stringify(body),
  headers: { 'Content-Type': 'application/json' },
})
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch('/api/' + path, init)
  if (!r.ok)
    throw Error(
      (await r.json().catch(() => null))?.detail ||
        'Backend unavailable. Start the local API and retry.',
    )
  return r.json()
}
export async function stream(
  body: unknown,
  signal: AbortSignal,
  onEvent: (e: { trace?: Trace; delta?: string; generation_ms?: number }) => void,
) {
  const r = await fetch('/api/chat/stream', { ...json(body), signal })
  if (!r.ok || !r.body)
    throw Error((await r.json().catch(() => null))?.detail || 'Check the local backend and retry.')
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = '',
    complete = false
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += value
    const lines = buffer.split('\n')
    buffer = lines.pop()!
    for (const line of lines) {
      const event = JSON.parse(line)
      if (event.error) throw Error(event.error)
      complete ||= !!event.done
      onEvent(event)
    }
  }
  if (!complete) throw Error('Response interrupted. Please retry.')
}
