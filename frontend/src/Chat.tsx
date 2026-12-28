import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import Markdown from 'react-markdown'
import {
  ArrowUp,
  ArrowUpRight,
  Sparkles,
  Shuffle,
  Clock3,
  Wallet,
  Users,
  Compass,
  BookOpen,
  CalendarDays,
  HeartHandshake,
  GraduationCap,
  ShieldCheck,
  Trash2,
  ThumbsUp,
  ThumbsDown,
  RotateCcw,
  Copy,
  Check,
  Square,
  LoaderCircle,
  FileText,
} from 'lucide-react'
import { stream, request, type Mode, type Session, type Turn } from './api'
import { ModePicker } from './ui'
import { TraceView } from './Tools'

const prompts = [
  { icon: BookOpen, title: 'Exam preparation', query: 'How can I prepare for my exams?' },
  { icon: CalendarDays, title: 'Study planning', query: 'Help me plan my study week.' },
  { icon: HeartHandshake, title: 'Wellbeing', query: 'I feel overwhelmed by coursework.' },
  { icon: GraduationCap, title: 'Academic support', query: 'How do I approach an adviser?' },
  { icon: Clock3, title: 'Time management', query: 'I keep putting off my assignments.' },
  { icon: Users, title: 'Campus life', query: 'How do I make friends in my first year?' },
  { icon: Wallet, title: 'Student budget', query: 'Help me budget for living costs.' },
  { icon: Compass, title: 'Support services', query: 'Where do I find student services?' },
]
export default function Chat({
  session,
  update,
  clear,
  model,
  saved,
  privacy,
}: {
  session?: Session
  update: (t: Turn[]) => void
  clear: () => void
  model?: string
  saved: boolean
  privacy: () => void
}) {
  const [input, type] = useState(''),
    [mode, change] = useState<Mode>('enhanced'),
    [busy, working] = useState(false)
  const [copied, copy] = useState(-1)
  const [offset, setOffset] = useState(0)
  const abort = useRef<AbortController | null>(null),
    req = useRef(''),
    field = useRef<HTMLTextAreaElement>(null),
    end = useRef<HTMLDivElement>(null)
  const turns = session?.turns || []
  useEffect(
    () => () => {
      abort.current?.abort()
    },
    [],
  )
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [session])
  useEffect(() => {
    if (field.current) {
      field.current.style.height = 'auto'
      field.current.style.height = field.current.scrollHeight + 'px'
    }
  }, [input])
  function stop() {
    abort.current?.abort()
    request('chat/stop?request_id=' + req.current, { method: 'POST' }).catch(() => {})
  }
  async function send(value: string, retry = false) {
    if (busy || !value.trim()) return
    const prior = retry ? turns.slice(0, -1) : turns
    const turn: Turn = { query: value.trim(), answer: '', model }
    const publish = () => update([...prior, { ...turn }])
    const control = new AbortController()
    abort.current = control
    req.current = crypto.randomUUID()
    type('')
    working(true)
    publish()
    try {
      await stream(
        {
          query: turn.query,
          mode,
          request_id: req.current,
          history: prior.slice(-4).map((t) => t.query),
        },
        control.signal,
        (e) => {
          if (e.trace) turn.trace = e.trace
          if (e.delta) turn.answer += e.delta
          if (e.generation_ms) turn.generation_ms = e.generation_ms
          publish()
        },
      )
    } catch (e) {
      if (!control.signal.aborted) turn.error = (e as Error).message
      else turn.error = 'Generation stopped.'
      if (!control.signal.aborted || field.current) publish()
    } finally {
      working(false)
      abort.current = null
      field.current?.focus()
    }
  }
  return (
    <div className={turns.length ? 'chat' : 'chat start'}>
      {!turns.length ? (
        <div className="welcome scroll">
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="intro"
          >
            <div className="hero">
              <img className="campus" src="/campus.svg" alt="" />
              <div className="hero-copy">
                <div className="row">
                  <Sparkles size={18} /> Welcome to UniCare AI
                </div>
                <h1>
                  How can I <br />
                  <span>help you</span> today?
                </h1>
                <p>Let’s talk about your studies, wellbeing or campus life.</p>
              </div>
            </div>
            <div className="row spread prompt-heading">
              <h2>Conversation starters</h2>
              <button className="row" onClick={() => setOffset((offset + 4) % prompts.length)}>
                <Shuffle size={16} />
                Shuffle
              </button>
            </div>
            <div className="suggestions">
              {prompts.slice(offset, offset + 4).map(({ icon: Icon, title, query }) => (
                <button key={title} onClick={() => send(query)}>
                  <span className="tile">
                    <Icon />
                  </span>
                  <div>
                    <strong>{title}</strong>
                    <p>{query}</p>
                  </div>
                  <ArrowUpRight size={16} className="arrow" />
                </button>
              ))}
            </div>
          </motion.div>
        </div>
      ) : (
        <div className="stream scroll">
          <div className="conversation">
            <button className="row quiet ml-auto" onClick={clear}>
              <Trash2 size={15} />
              Clear chat
            </button>
            {turns.map((t, i) => {
              const last = i === turns.length - 1,
                pending = last && busy,
                tr = t.trace
              return (
                <article key={i}>
                  <div className="bubble">{t.query}</div>
                  <div className="reply">
                    <div className="row">
                      <img src="/logo.svg" width="28" alt="" />
                      <strong>UniCare AI</strong>
                      {t.generation_ms && (
                        <small>
                          {t.model} · {(t.generation_ms / 1000).toFixed(1)} s
                        </small>
                      )}
                    </div>
                    <div className="markdown" aria-live="polite">
                      <Markdown
                        skipHtml
                        allowedElements={[
                          'p',
                          'ol',
                          'li',
                          'ul',
                          'strong',
                          'em',
                          'code',
                          'blockquote',
                          'h3',
                          'br',
                        ]}
                      >
                        {t.answer}
                      </Markdown>
                    </div>
                    {pending && (
                      <p className="row muted">
                        <LoaderCircle className="animate-spin" size={16} />
                        {tr ? 'Checking the response…' : 'Finding relevant guidance…'}
                      </p>
                    )}
                    {t.error && (
                      <p className="error" role="alert">
                        {t.error}
                      </p>
                    )}
                    {!pending && !t.error && !t.answer && (
                      <p className="error" role="alert">
                        This response was interrupted. Please retry.
                      </p>
                    )}
                    {!!tr?.context.length && (
                      <>
                        {tr.context.some((d) => d.document.authorization === 'Sample') && (
                          <small>
                            Includes sample guidance. Check official sources for university policy.
                          </small>
                        )}
                        {!!tr.referrals.length && (
                          <p className="notice">
                            For personal guidance, consider speaking with{' '}
                            {tr.referrals
                              .map((r) => (/^[aeiou]/i.test(r) ? 'an ' : 'a ') + r.toLowerCase())
                              .join(' or ')}
                            .
                          </p>
                        )}
                        {tr.context.map((d, n) => (
                          <details key={d.id}>
                            <summary>
                              <FileText size={15} className="inline" /> [{n + 1}] {d.document.title}
                            </summary>
                            <small>
                              {d.id} · {d.document.authorization} · {d.document.verification}
                            </small>
                            <p>{d.text}</p>
                            {d.document.url && (
                              <a href={d.document.url} target="_blank" rel="noreferrer">
                                Original source ↗
                              </a>
                            )}
                          </details>
                        ))}
                      </>
                    )}
                    {tr && (
                      <details>
                        <summary>Retrieval trace</summary>
                        <TraceView trace={tr} />
                      </details>
                    )}
                    {!pending && (
                      <div className="row response-tools">
                        {t.answer && (
                          <>
                            <button
                              className="icon"
                              aria-label="Copy answer"
                              onClick={async () => {
                                await navigator.clipboard.writeText(t.answer)
                                copy(i)
                                setTimeout(() => copy(-1), 1600)
                              }}
                            >
                              {copied === i ? <Check /> : <Copy />}
                            </button>
                            {[1, -1].map((v) => (
                              <button
                                key={v}
                                className="icon"
                                aria-label={v === 1 ? 'Helpful' : 'Unhelpful'}
                                aria-pressed={t.vote === v}
                                onClick={() =>
                                  update(
                                    turns.map((u, n) =>
                                      n === i ? { ...u, vote: u.vote === v ? 0 : v } : u,
                                    ),
                                  )
                                }
                              >
                                {v === 1 ? <ThumbsUp /> : <ThumbsDown />}
                              </button>
                            ))}
                          </>
                        )}
                        {last && (
                          <button
                            className="icon"
                            aria-label="Retry response"
                            onClick={() => send(t.query, true)}
                          >
                            <RotateCcw />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              )
            })}
            <div ref={end} />
          </div>
        </div>
      )}
      <div className="composer">
        <div className="composebox">
          <textarea
            ref={field}
            rows={1}
            aria-label="Message UniCare AI"
            placeholder="Ask UniCare AI anything…"
            maxLength={1500}
            value={input}
            onChange={(e) => type(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                send(input)
              }
            }}
          />
          <div className="row">
            <ModePicker mode={mode} change={change} />
            {input.length > 1200 && <small>{input.length}/1500</small>}
            <button
              className="send ml-auto"
              disabled={!busy && !input.trim()}
              onClick={() => (busy ? stop() : send(input))}
              aria-label={busy ? 'Stop generation' : 'Send message'}
            >
              {busy ? <Square size={17} fill="currentColor" /> : <ArrowUp />}
            </button>
          </div>
        </div>
        <div className="foot row">
          <button className="row" onClick={privacy}>
            <ShieldCheck size={14} />
            {saved ? 'Saved on this browser' : 'Session only'}
          </button>
          <span>·</span>General guidance only. Not a substitute for professional counselling.
        </div>
      </div>
    </div>
  )
}
