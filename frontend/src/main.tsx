import { useState, useEffect, lazy, Suspense, useCallback } from 'react'
import { createRoot } from 'react-dom/client'
import {
  MessageCircle,
  BookOpen,
  Database,
  Network,
  ScanSearch,
  ChartNoAxesCombined,
  Settings,
  Info,
  Plus,
  PanelLeft,
  Moon,
  Sun,
  ChevronDown,
  History,
  Trash2,
  Ellipsis,
  Menu,
  X,
} from 'lucide-react'
import '@fontsource-variable/dm-sans'
import './styles.css'
import { request, json, type Session, type Status, type Options } from './api'
import { Loading } from './ui'
import Chat from './Chat'
import Library from './Library'
import { Inspector, Preferences, About } from './Tools'

const Graph = lazy(() => import('./Graph'))
const Evaluation = lazy(() => import('./Evaluation'))
const pages = [
  'Student chat',
  'Resource library',
  'Knowledge base',
  'Ontology explorer',
  'Retrieval inspector',
  'Evaluation',
  'Settings',
  'About',
]
const icons = [
  MessageCircle,
  BookOpen,
  Database,
  Network,
  ScanSearch,
  ChartNoAxesCombined,
  Settings,
  Info,
]
const id = () => crypto.randomUUID()
const current = () =>
  Math.max(
    0,
    pages.findIndex((p) => location.hash === '#' + p.toLowerCase().replaceAll(' ', '-')),
  )
function readHistory(): Session[] {
  try {
    return JSON.parse(localStorage.getItem('conversations') || '[]')
  } catch {
    return []
  }
}
function App() {
  const [page, setPage] = useState(current),
    [collapsed, collapse] = useState(false),
    [mobile, toggle] = useState(false)
  const [dark, theme] = useState(localStorage.theme === 'dark'),
    [save, persist] = useState(localStorage.persist === 'yes')
  const [sessions, setSessions] = useState<Session[]>(() => (save ? readHistory() : [])),
    [active, activate] = useState<string>(id)
  const [status, setStatus] = useState<Status>(),
    [error, fail] = useState(''),
    [historyOpen, expand] = useState(false)
  const reload = useCallback(
    () =>
      request<Status>('system/status')
        .then((s) => {
          setStatus(s)
          fail('')
        })
        .catch((e) => {
          setStatus(undefined)
          fail(e.message)
        }),
    [],
  )
  useEffect(() => {
    reload()
    const t = setInterval(reload, 30000)
    const hash = () => {
      setPage(current())
      toggle(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') toggle(false)
    }
    window.addEventListener('hashchange', hash)
    window.addEventListener('keydown', esc)
    return () => {
      clearInterval(t)
      window.removeEventListener('hashchange', hash)
      window.removeEventListener('keydown', esc)
    }
  }, [reload])
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.theme = dark ? 'dark' : 'light'
  }, [dark])
  useEffect(() => {
    localStorage.persist = save ? 'yes' : 'no'
    if (save) {
      try {
        localStorage.setItem('conversations', JSON.stringify(sessions))
      } catch {
        persist(false)
        alert('Storage full. History is now session only.')
      }
    } else localStorage.removeItem('conversations')
  }, [save, sessions])
  function go(n: number) {
    location.hash = pages[n].toLowerCase().replaceAll(' ', '-')
    setPage(n)
    toggle(false)
  }
  function open(key: string = id()) {
    activate(key)
    go(0)
  }
  function remove(key: string) {
    if (!confirm('Delete this conversation?')) return
    setSessions((s) => s.filter((x) => x.id !== key))
    if (active === key) activate(id())
  }
  function nav(n: number) {
    const Icon = icons[n]
    return (
      <button
        key={n}
        className={'nav ' + (page === n ? 'chosen' : '')}
        aria-current={page === n ? 'page' : undefined}
        onClick={() => go(n)}
      >
        <Icon />
        {pages[n]}
      </button>
    )
  }
  async function configure(next: Options) {
    const s = await request<Status>('settings', json(next, 'PUT'))
    setStatus(s)
  }
  const model = status?.settings.model,
    available = status?.chat.includes(model || '') || status?.chat.includes(model + ':latest')
  return (
    <div className={'shell ' + (collapsed ? 'compact ' : '') + (mobile ? 'open' : '')}>
      {mobile && <button className="veil" aria-label="Close navigation" onClick={() => toggle(false)} />}
      <aside>
        <div className="brand row">
          <img src="/logo.svg" alt="" />
          <b>
            UniCare <span>AI</span>
          </b>
          <button
            className="icon smallscreen ml-auto"
            aria-label="Close menu"
            onClick={() => toggle(false)}
          >
            <X />
          </button>
        </div>
        <button onClick={() => open()} className="primary new">
          <Plus />
          New chat
        </button>
        <nav>
          <h4>Workspace</h4>
          {[0, 1].map(nav)}
          <h4>Research tools</h4>
          {[2, 3, 4, 5].map(nav)}
          <h4 className="row spread">
            Recent chats{' '}
            {sessions.length > 4 && (
              <button className="icon" aria-label="Show all chats" onClick={() => expand(!historyOpen)}>
                <Ellipsis />
              </button>
            )}
          </h4>
          {!sessions.length && (
            <div className="row empty">
              <History size={16} />
              No conversations yet
            </div>
          )}
          {sessions.slice(0, historyOpen ? undefined : 4).map((s) => (
            <div key={s.id} className="row recent">
              <button className="truncate" onClick={() => open(s.id)}>
                {s.turns[0]?.query}
              </button>
              <button className="icon" aria-label="Delete conversation" onClick={() => remove(s.id)}>
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </nav>
        <div className="bottom">
          {nav(6)}
          {nav(7)}
        </div>
      </aside>
      <section className="workspace">
        <header className="row">
          <button className="icon wide" aria-label="Toggle sidebar" onClick={() => collapse(!collapsed)}>
            <PanelLeft />
          </button>
          <button className="icon smallscreen" aria-label="Open menu" onClick={() => toggle(true)}>
            <Menu />
          </button>
          <span className="divider" />
          <strong>{pages[page]}</strong>
          <div className="ml-auto row tools">
            <div
              className="select row model"
              title={status?.online ? 'Local Ollama model' : error || 'Checking local model'}
            >
              <i className={available ? 'live' : ''} />
              <span className="truncate">
                {status?.online
                  ? available
                    ? model
                    : 'Select model'
                  : status
                    ? 'Ollama offline'
                    : error
                      ? 'API offline'
                      : 'Connecting…'}
              </span>
              <ChevronDown size={14} />
              <select
                aria-label="Local model"
                value={available ? model : ''}
                onChange={(e) => {
                  if (status && e.target.value)
                    configure({ ...status.settings, model: e.target.value }).catch((e) =>
                      alert(e.message),
                    )
                }}
              >
                {!available && <option value="">Select installed model</option>}
                {status?.chat.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
            <button
              className="icon theme"
              onClick={() => theme(!dark)}
              aria-label={dark ? 'Light mode' : 'Dark mode'}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
          </div>
        </header>
        <Suspense fallback={<Loading />}>
          {page === 0 ? (
            <Chat
              key={active}
              session={sessions.find((s) => s.id === active)}
              model={model}
              saved={save}
              privacy={() => go(6)}
              update={(turns) =>
                setSessions((s) => [{ id: active, turns }, ...s.filter((x) => x.id !== active)])
              }
              clear={() => remove(active)}
            />
          ) : page <= 2 ? (
            <Library key={page} manage={page === 2} status={status} reload={reload} />
          ) : page === 3 ? (
            <Graph />
          ) : page === 4 ? (
            <Inspector />
          ) : page === 5 ? (
            <Evaluation />
          ) : page === 6 ? (
            <Preferences
              status={status}
              error={error}
              refresh={reload}
              configure={configure}
              save={save}
              persist={persist}
              clear={() => {
                if (confirm('Delete all conversations from this browser?')) {
                  setSessions([])
                  activate(id())
                }
              }}
            />
          ) : (
            <About />
          )}
        </Suspense>
      </section>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
