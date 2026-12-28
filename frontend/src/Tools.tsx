import { useState } from 'react'
import { ScanSearch, RotateCcw, BookOpen } from 'lucide-react'
import { Page, Metric, Loading, ModePicker } from './ui'
import { request, json, human, type Options, type Status, type Mode, type Trace } from './api'

export function TraceView({ trace: t }: { trace: Trace }) {
  return (
    <div className="stack trace">
      <div className="row wrap">
        <span className="tag">{human(t.decision)}</span>
        <small>
          {t.mode} · {t.retrieval_ms} ms · {t.hybrid ? 'Hybrid' : 'Semantic'} · Top {t.k} · Minimum
          cosine {t.threshold}
        </small>
      </div>
      <p>
        <b>Original question</b> {t.query}
      </p>
      {t.contextual !== t.query && (
        <p>
          <b>Resolved question</b> {t.contextual}
        </p>
      )}
      <p>
        <b>Detected concern</b> {human(t.concepts[0]?.id || 'No match')}
      </p>
      {t.concepts.map((m) => (
        <div className="notice" key={m.id}>
          <strong>{m.id}</strong> → {[m.group, ...m.ancestors].join(' → ')}
          <br />
          relatedTo → {m.related.join(', ')}
          <br />
          recommendsResource → {m.guides.join(', ')}
          {m.referrals.length > 0 && (
            <>
              <br />
              requiresReferral → {m.referrals.join(', ')}
            </>
          )}
        </div>
      ))}
      <p>
        <b>Expanded search</b> {t.expanded}
      </p>
      <p>
        <b>Filters</b> {t.filters.join(' · ') || 'None'}
      </p>
      <p>
        <b>Evidence</b> {t.sufficient ? 'Sufficient for generation' : t.message}
      </p>
      <p>
        <b>Selected context</b>{' '}
        {t.context.map((h, i) => '[' + (i + 1) + '] ' + h.id).join(' · ') || 'None'}
      </p>
      {t.hits.map((d) => (
        <section className="card stack" key={d.id}>
          <strong>
            #{d.rank} · {d.document.title}
          </strong>
          <small>
            {d.id} · {d.document.authorization} · {d.document.verification}
            {d.boosted ? ' · Ontology boost' : ''}
          </small>
          <div className="row wrap">
            <span className="tag">Cosine {d.similarity.toFixed(3)}</span>Rank score {d.score.toFixed(4)}{' '}
            · Semantic #{d.semantic_rank} · Lexical {d.lexical_rank ? '#' + d.lexical_rank : '—'}
          </div>
          <p>{d.text}</p>
        </section>
      ))}
      <small>
        Rank scores combine reciprocal ranks and applicable concept boosts. Similarity is not a
        confidence probability.
      </small>
    </div>
  )
}
export function Inspector() {
  const [mode, change] = useState<Mode>('enhanced'),
    [text, type] = useState('I keep putting off my assignments.'),
    [trace, set] = useState<Trace>(),
    [busy, work] = useState(false),
    [error, fail] = useState('')
  return (
    <Page
      title="Retrieval inspector"
      desc="Follow a question from concern matching to selected evidence."
    >
      <form
        className="stack card"
        onSubmit={async (e) => {
          e.preventDefault()
          work(true)
          fail('')
          set(undefined)
          try {
            set(await request<Trace>('retrieval/inspect', json({ query: text, mode })))
          } catch (e) {
            fail((e as Error).message)
          } finally {
            work(false)
          }
        }}
      >
        <label>
          Test query
          <textarea value={text} onChange={(e) => type(e.target.value)} required maxLength={1500} />
        </label>
        <div className="row wrap spread">
          <ModePicker mode={mode} change={change} />
          <button className="primary" disabled={busy}>
            <ScanSearch />
            Inspect retrieval
          </button>
        </div>
      </form>
      {(busy || error) && <Loading error={error} />}
      {trace && <TraceView trace={trace} />}
    </Page>
  )
}
type Props = {
  status?: Status
  error: string
  refresh: () => void
  configure: (next: Options) => Promise<void>
  save: boolean
  persist: (v: boolean) => void
  clear: () => void
}
export function Preferences({ status: s, error, refresh, configure, save, persist, clear }: Props) {
  const [draft, edit] = useState<Partial<Options>>({}),
    [message, info] = useState('')
  const opts = s && { ...s.settings, ...draft }
  return (
    <Page
      title="System settings"
      desc="Local connections, retrieval and privacy."
      actions={
        <button className="secondary" onClick={refresh}>
          <RotateCcw />
          Refresh
        </button>
      }
    >
      <div className="card stack">
        <h2>Privacy & history</h2>
        <label className="row">
          <input type="checkbox" checked={save} onChange={(e) => persist(e.target.checked)} />
          Save conversations on this browser
        </label>
        <p>
          Off by default. When enabled, messages, evidence and feedback remain in unencrypted browser
          storage until deleted or disabled. Anyone with access to this profile may read them. Avoid
          entering personal records.
        </p>
        <button className="secondary" onClick={clear}>
          Clear all history
        </button>
      </div>
      {!s || !opts ? (
        <Loading error={error} />
      ) : (
        <>
          <div className="metrics">
            <Metric title="Backend" value="Online" />
            <Metric title="Ollama" value={s.online ? 'Connected' : 'Offline'} />
            <Metric title="FAISS index" value={s.indexed ? s.chunks + ' chunks' : 'Empty'} />
            <Metric title="Ontology" value={s.triples + ' triples'} />
          </div>
          <form
            className="stack card"
            onSubmit={async (e) => {
              e.preventDefault()
              try {
                await configure(opts)
                edit({})
                info('Settings saved.')
              } catch (e) {
                info((e as Error).message)
              }
            }}
          >
            <h2>Local inference</h2>
            {!s.online && <p className="error">Start Ollama or run ollama serve, then refresh.</p>}
            <div className="two">
              <label>
                Installed chat model
                <select
                  required
                  value={opts.model}
                  onChange={(e) => edit({ ...draft, model: e.target.value })}
                >
                  {!s.chat.includes(opts.model) && (
                    <option value={opts.model}>{opts.model} (check installation)</option>
                  )}
                  {s.chat.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                Embedding model
                <input readOnly value={s.embedding} />
              </label>
            </div>
            <small>
              Change embeddings or chunk settings in .env, restart and rebuild the index. Current chunks
              use {s.words} words with {s.overlap} overlapping.
            </small>
            <div className="two">
              {(
                [
                  ['top_k', 'Top k', 1, 8, 1],
                  ['threshold', 'Minimum cosine', 0, 1, 0.01],
                  ['temperature', 'Temperature', 0, 1, 0.05],
                  ['context', 'Context tokens', 2048, 8192, 1],
                ] as const
              ).map(([key, title, min, max, step]) => (
                <label key={key}>
                  {title}
                  <input
                    required
                    type="number"
                    min={min}
                    max={max}
                    step={step}
                    value={opts[key]}
                    onChange={(e) => edit({ ...draft, [key]: Number(e.target.value) })}
                  />
                </label>
              ))}
            </div>
            <label className="row">
              <input
                type="checkbox"
                checked={opts.hybrid}
                onChange={(e) => edit({ ...draft, hybrid: e.target.checked })}
              />
              Combine semantic retrieval with BM25
            </label>
            <button className="primary" disabled={!s.online}>
              Save configuration
            </button>
            {message && <p role="status">{message}</p>}
          </form>
        </>
      )}
    </Page>
  )
}
export function About() {
  return (
    <Page title="About UniCare AI" desc="Intelligent Undergraduate Student Support Assistant">
      <div className="card stack">
        <img src="/logo.svg" width="56" alt="" />
        <h2>Learning, adjustment and wellbeing</h2>
        <p>
          UniCare helps students explore preliminary guidance for academic, personal and financial
          concerns. Inspect sources and compare ordinary retrieval with ontology-enhanced retrieval.
        </p>
        <p>
          The React and TypeScript interface calls a local FastAPI service. RDFLib and NetworkX map
          concerns to resources. Ollama embeddings, FAISS and BM25 select passages before local
          generation. SQLite stores the index.
        </p>
        <p className="notice">
          Educational project. Sample guides are unofficial. Answers may be incomplete or wrong. UniCare
          cannot diagnose, provide therapy or replace professional help. If there is immediate danger,
          contact local emergency services.
        </p>
        <a href="/api/guide" target="_blank" rel="noreferrer" className="row">
          <BookOpen size={17} />
          Read the user guide ↗
        </a>
      </div>
      <div className="card stack">
        <h2>General Sir John Kotelawala Defence University</h2>
        <p>41_CS32082 · Natural Language Processing · CW-01</p>
        <p>
          Design and Development of an Ontology-Enhanced RAG-Based Counselling Chatbot for Undergraduate
          Students
        </p>
        <p>MK.Majuwanagamage · D/BCS/24/0015</p>
      </div>
    </Page>
  )
}
