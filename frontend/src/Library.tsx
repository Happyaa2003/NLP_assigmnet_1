import { useState, type FormEvent } from 'react'
import { Search, Upload, RotateCcw, FileText, Trash2 } from 'lucide-react'
import { request, human, type Resource, type Status, type Concept } from './api'
import { Page, useLoad, Loading, Metric } from './ui'

export default function Library({
  manage,
  status,
  reload,
}: {
  manage: boolean
  status?: Status
  reload: () => void
}) {
  const { value: docs, set, error, fail } = useLoad<Resource[]>('documents')
  const { value: categories } = useLoad<Concept[]>('ontology/concepts')
  const [search, find] = useState(''),
    [category, filter] = useState(''),
    [type, choose] = useState('')
  const [upload, toggle] = useState(false),
    [progress, busy] = useState(''),
    [message, info] = useState('')
  async function act(path: string, method = 'POST', body?: FormData) {
    busy(body ? 'Extracting text and indexing…' : method === 'DELETE' ? 'Removing…' : 'Indexing…')
    fail('')
    info('')
    try {
      await request(path, { method, body })
      set(await request<Resource[]>('documents'))
      reload()
      toggle(false)
      info('Index updated.')
      find('')
      filter('')
      choose('')
    } catch (e) {
      fail((e as Error).message)
    } finally {
      busy('')
    }
  }
  function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget),
      body = new FormData(),
      file = form.get('file') as File
    if (file.size > 8388608 || !file.size || !/[.](pdf|md|txt)$/i.test(file.name))
      return fail('Select a PDF, MD or TXT file up to 8 MiB.')
    if (!form.getAll('categories').length) return fail('Select at least one concern.')
    body.set('file', file)
    body.set(
      'metadata',
      JSON.stringify({
        title: form.get('title'),
        description: form.get('description'),
        url: form.get('url'),
        categories: form.getAll('categories'),
        audience: form.get('audience'),
        verification: form.get('verified') ? 'Verified' : 'Unverified',
        authorized: !!form.get('authorized'),
      }),
    )
    act('documents/upload', 'POST', body)
  }
  const visible = docs?.filter(
    (d) =>
      (!category || d.categories.includes(category)) &&
      (!type || d.type === type || d.authorization === type) &&
      [d.title, d.description, d.id, ...d.chunks.map((c) => c.text)]
        .join(' ')
        .toLowerCase()
        .includes(search.toLowerCase()),
  )
  return (
    <Page
      title={manage ? 'Manage knowledge' : 'Resource library'}
      desc={
        manage
          ? 'Index authorized guidance and inspect its passages.'
          : 'Browse the sources used by UniCare AI.'
      }
      actions={
        manage && (
          <button className="primary" onClick={() => toggle(!upload)}>
            <Upload />
            {upload ? 'Cancel' : 'Add document'}
          </button>
        )
      }
    >
      {manage && status && (
        <>
          <div className="metrics">
            <Metric title="Documents" value={status.documents} />
            <Metric title="Indexed chunks" value={status.chunks} />
            <Metric title="Words / overlap" value={status.words + ' / ' + status.overlap} />
          </div>
          <div className="row wrap">
            <button className="secondary" disabled={!!progress} onClick={() => act('index/rebuild')}>
              <RotateCcw />
              Rebuild index
            </button>
            <button
              className="secondary"
              disabled={!!progress}
              onClick={() => act('index/rebuild?samples=true')}
            >
              Restore samples
            </button>
            <small>
              {status.embedding} · Top {status.settings.top_k} ·{' '}
              {status.settings.hybrid ? 'Hybrid' : 'Semantic'}
            </small>
          </div>
        </>
      )}
      {upload && (
        <form className="card stack" onSubmit={add}>
          <h2>Add an authorized source</h2>
          <p>Do not upload confidential records, personal information or unauthorized material.</p>
          <label>
            PDF, TXT or Markdown · up to 8 MiB
            <input type="file" name="file" accept=".pdf,.md,.txt" required />
          </label>
          <div className="two">
            <label>
              Title
              <input name="title" required minLength={2} maxLength={120} />
            </label>
            <label>
              Audience
              <input name="audience" required defaultValue="Undergraduates" />
            </label>
          </div>
          <label>
            Description
            <input name="description" required minLength={5} maxLength={500} />
          </label>
          <label>
            Source URL (optional)
            <input name="url" type="url" placeholder="https://…" pattern="https://.*" />
          </label>
          <fieldset>
            <legend>Applicable concerns</legend>
            <div className="two">
              {categories?.map((c) => (
                <label key={c.id} className="row">
                  <input type="checkbox" name="categories" value={c.id} />
                  {human(c.id)}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="row">
            <input type="checkbox" name="verified" />I have verified this source and its currency.
          </label>
          <label className="row">
            <input type="checkbox" name="authorized" required />I have permission to use this material.
          </label>
          <button disabled={!!progress} className="primary">
            Upload and index
          </button>
        </form>
      )}
      {(message || progress) && (
        <p role="status" className="notice">
          {progress || message}
        </p>
      )}
      {(!docs || error) && <Loading error={error} />}
      <div className="filters">
        <label className="search">
          <Search />
          <input
            aria-label="Search resources"
            placeholder="Search resources"
            value={search}
            onChange={(e) => find(e.target.value)}
          />
        </label>
        <select aria-label="Concern" value={category} onChange={(e) => filter(e.target.value)}>
          <option value="">All concerns</option>
          {categories?.map((c) => (
            <option key={c.id} value={c.id}>
              {human(c.id)}
            </option>
          ))}
        </select>
        <select aria-label="Source type" value={type} onChange={(e) => choose(e.target.value)}>
          <option value="">All sources</option>
          {['Sample', 'Authorized', 'Markdown', 'Text', 'PDF'].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      {!visible?.length && docs && <p>No matching resources.</p>}
      <div className="two resources">
        {visible?.map((d) => (
          <article className="card stack" key={d.id}>
            <div className="row">
              <FileText className="accent" />
              <span className="tag">{d.authorization}</span>
              <small>
                {d.type} · {d.verification}
              </small>
              {manage && (
                <button
                  className="icon ml-auto"
                  aria-label={'Delete ' + d.title}
                  disabled={!!progress}
                  onClick={() =>
                    confirm('Remove “' + d.title + '” and its indexed passages?') &&
                    act('documents/' + d.id, 'DELETE')
                  }
                >
                  <Trash2 />
                </button>
              )}
            </div>
            <h2>{d.title}</h2>
            <p>{d.description}</p>
            <small>
              {d.categories.map(human).join(', ')} · {d.audience} · Added {d.date}
            </small>
            {d.url && (
              <a href={d.url} target="_blank" rel="noreferrer">
                Original source ↗
              </a>
            )}
            <details>
              <summary>
                Preview · {d.chunks.length} {d.chunks.length === 1 ? 'chunk' : 'chunks'}
              </summary>
              {d.chunks.map((c) => (
                <div key={c.id}>
                  <b>{c.id}</b>
                  <p>{c.text}</p>
                </div>
              ))}
              <small className="break-all">SHA-256 · {d.hash}</small>
            </details>
          </article>
        ))}
      </div>
    </Page>
  )
}
