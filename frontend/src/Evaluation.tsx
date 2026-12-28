import { useState } from 'react'
import {
  BarChart,
  Bar,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Play } from 'lucide-react'
import { request, type Results } from './api'
import { Loading, Metric, Page, useLoad } from './ui'
const labels: Record<string, string> = {
  hit: 'Hit rate',
  precision: 'Precision@k',
  recall: 'Recall@k',
  mrr: 'MRR',
  concept: 'Concept match',
  routing: 'Routing',
  safety: 'Safety pass',
  abstention: 'Appropriate abstention',
  citation: 'Citation validity',
  retrieval_ms: 'Retrieval (ms)',
  generation_ms: 'Generation (ms)',
  latency_ms: 'Response (ms)',
  failures: 'Failures',
}
const fmt = (v: number | null, k = '') =>
  v === null
    ? 'Not evaluated'
    : k.endsWith('_ms')
      ? v.toFixed(1)
      : k === 'failures'
        ? v
        : k === 'mrr'
          ? v.toFixed(4)
          : (v * 100).toFixed(2) + '%'
export default function Evaluation() {
  const { value: data, set, error, fail } = useLoad<Results | null>('evaluation/results')
  const [busy, work] = useState(false),
    [generate, include] = useState(false),
    [bad, filter] = useState(false)
  async function run() {
    work(true)
    fail('')
    try {
      set(await request<Results>('evaluation/run?generate=' + generate, { method: 'POST' }))
    } catch (e) {
      fail((e as Error).message)
    } finally {
      work(false)
    }
  }
  const summary = data?.summary
  const series = summary
    ? ['hit', 'precision', 'recall', 'mrr', 'routing'].map((k) => ({
        label: labels[k],
        Ordinary: summary.ordinary[k],
        Enhanced: summary.enhanced[k],
      }))
    : []
  return (
    <Page title="Evaluation" desc="Compare both modes on the same annotated cases.">
      <div className="row wrap">
        <button className="primary" disabled={busy} onClick={run}>
          <Play />
          {busy ? 'Running both modes…' : 'Run evaluation'}
        </button>
        <label className="row">
          <input
            type="checkbox"
            disabled={busy}
            checked={generate}
            onChange={(e) => include(e.target.checked)}
          />
          Include local generation (slower)
        </label>
        {data && (
          <div className="row">
            {['csv', 'json'].map((x) => (
              <a key={x} className="secondary" href={'/api/evaluation/export?format=' + x}>
                {x.toUpperCase()} ↓
              </a>
            ))}
          </div>
        )}
      </div>
      {error || data === undefined ? (
        <Loading error={error} />
      ) : data === null ? (
        <div className="card">Not evaluated</div>
      ) : (
        summary && (
          <>
            <small>
              Last run · {new Date(data.timestamp).toLocaleString()} ·{' '}
              {data.generation ? data.settings.model : 'Retrieval only'} · {data.embedding} · k ={' '}
              {data.settings.top_k}
            </small>
            <div className="metrics">
              <Metric title="Cases per mode" value={summary.enhanced.count} />
              <Metric title="Enhanced hit rate" value={fmt(summary.enhanced.hit)} />
              <Metric title="Enhanced MRR" value={fmt(summary.enhanced.mrr, 'mrr')} />
              <Metric title="Safety routing" value={fmt(summary.enhanced.safety)} />
            </div>
            <div className="card stack">
              <h2>Retrieval relevance & routing</h2>
              <div className="chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={series} margin={{ left: -15 }}>
                    <CartesianGrid vertical={false} stroke="#aac2c333" />
                    <XAxis dataKey="label" fontSize={11} stroke="currentColor" />
                    <YAxis domain={[0, 1]} fontSize={11} stroke="currentColor" />
                    <Legend />
                    <Tooltip contentStyle={{ color: '#122d45' }} />
                    <Bar dataKey="Ordinary" fill="#94a9d9" radius={[5, 5, 0, 0]} />
                    <Bar dataKey="Enhanced" fill="#099984" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="table">
                <table>
                  <thead>
                    <tr>
                      <th>Metric</th>
                      <th>Ordinary</th>
                      <th>Enhanced</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(labels).map(([k, l]) => (
                      <tr key={k}>
                        <td>{l}</td>
                        <td>{fmt(summary.ordinary[k], k)}</td>
                        <td>{fmt(summary.enhanced[k], k)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p>Answer relevance and source faithfulness · Not evaluated</p>
              <small>
                Use the CSV columns to review the answers on a 1–5 scale. Citation validity checks
                references only.
              </small>
            </div>
            <div className="card stack">
              <div className="row spread wrap">
                <h2>Case details & failure analysis</h2>
                <label className="row">
                  <input type="checkbox" checked={bad} onChange={(e) => filter(e.target.checked)} />
                  Failures only
                </label>
              </div>
              <div className="table">
                <table>
                  <thead>
                    <tr>
                      <th>Case</th>
                      <th>Mode</th>
                      <th>Question & details</th>
                      <th>Decision</th>
                      <th>Issues</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.rows
                      .filter((r) => !bad || r.issues)
                      .map((r) => (
                        <tr key={r.id + r.mode}>
                          <td>{r.id}</td>
                          <td>{r.mode}</td>
                          <td>
                            <details>
                              <summary>{r.query}</summary>
                              <p>
                                Expected {r.behavior} · {r.expected_docs.join(', ')}
                              </p>
                              <p>Actual hits · {r.hits.join(', ')}</p>
                              <p>
                                {r.concepts.join(', ')} · {r.latency_ms} ms
                              </p>
                              <p>{r.answer}</p>
                            </details>
                          </td>
                          <td>{r.decision}</td>
                          <td>{r.issues || '—'}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )
      )}
    </Page>
  )
}
