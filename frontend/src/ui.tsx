import { useState, useEffect, type ReactNode } from 'react'
import { ChevronDown, LoaderCircle, Network, ScanSearch } from 'lucide-react'
import { request, type Mode } from './api'

export function useLoad<T>(path: string) {
  const [value, set] = useState<T>(),
    [error, fail] = useState('')
  useEffect(() => {
    let live = true
    request<T>(path)
      .then((v) => {
        if (live) set(v)
      })
      .catch((e) => {
        if (live) fail(e.message)
      })
    return () => {
      live = false
    }
  }, [path])
  return { value, set, error, fail }
}
export function Loading({ error }: { error?: string }) {
  return error ? (
    <p role="alert" className="error">
      {error}
    </p>
  ) : (
    <p className="row muted">
      <LoaderCircle className="animate-spin" /> Loading…
    </p>
  )
}
export function Page({
  title,
  desc,
  children,
  actions,
}: {
  title: string
  desc: string
  children: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="scroll">
      <main className="page">
        <div className="row spread wrap">
          <div>
            <h1>{title}</h1>
            <p className="muted">{desc}</p>
          </div>
          {actions}
        </div>
        {children}
      </main>
    </div>
  )
}
export function ModePicker({ mode, change }: { mode: Mode; change: (v: Mode) => void }) {
  const Icon = mode === 'enhanced' ? Network : ScanSearch
  return (
    <div className="select row">
      <Icon size={16} />
      {mode === 'enhanced' ? 'Ontology-enhanced' : 'Ordinary RAG'}
      <ChevronDown size={14} />
      <select aria-label="Retrieval mode" value={mode} onChange={(e) => change(e.target.value as Mode)}>
        <option value="enhanced">Ontology-enhanced</option>
        <option value="ordinary">Ordinary RAG</option>
      </select>
    </div>
  )
}
export function Metric({ title, value }: { title: string; value: ReactNode }) {
  return (
    <div className="card metric">
      <small>{title}</small>
      <strong>{value}</strong>
    </div>
  )
}
