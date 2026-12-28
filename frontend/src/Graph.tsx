import { useEffect, useMemo, useState } from 'react'
import { ReactFlow, Controls, Background, MarkerType, type Node, type Edge } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { Download } from 'lucide-react'
import { Page, useLoad, Loading } from './ui'
import { human, type Graph as GraphData } from './api'

const colors: Record<string, string> = {
  Class: '#dbebff',
  Concern: '#d2f4e9',
  Resource: '#fff0c7',
  Referral: '#f2ddfc',
  Student: '#f8e4dc',
}
function kind(group: string) {
  if (group.endsWith('Concern')) return 'Concern'
  if (group.includes('Service') || group === 'AcademicAdvisor') return 'Referral'
  return colors[group] ? group : 'Resource'
}
export default function Graph() {
  const { value: data, error } = useLoad<GraphData>('ontology/graph')
  const [focus, set] = useState('PoorTimeManagement'),
    [term, search] = useState(''),
    [group, choose] = useState('')
  const [small, resize] = useState(window.innerWidth < 600)
  useEffect(() => {
    const update = () => resize(window.innerWidth < 600)
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  const { nodes, edges } = useMemo(() => {
    const nodes: Node[] = [],
      edges: Edge[] = []
    if (data) {
      const relevant = data.nodes.filter(
        (n) =>
          (!group || n.group === group) &&
          [n.id, n.label, ...Object.values(n.properties)]
            .join(' ')
            .toLowerCase()
            .includes(term.toLowerCase()),
      )
      const roots = new Set(
        term || group ? relevant.map((n) => n.id) : focus ? [focus] : data.nodes.map((n) => n.id),
      )
      const ids = new Set(roots)
      data.edges.forEach((e, i) => {
        if (roots.has(e.source) || roots.has(e.target)) {
          ids.add(e.source)
          ids.add(e.target)
          const opposite = edges.find((x) => x.target === e.source && x.source === e.target)
          if (opposite) {
            opposite.markerStart = { type: MarkerType.ArrowClosed }
            if (opposite.label !== e.label) opposite.label = opposite.label + ' / ' + e.label
          } else {
            edges.push({
              ...e,
              id: String(i),
              labelStyle: { fontSize: 12, fill: '#284557' },
              labelBgStyle: { fill: '#f7fbfa' },
              markerEnd: { type: MarkerType.ArrowClosed },
            })
          }
        }
      })
      const list = data.nodes
        .filter((n) => ids.has(n.id))
        .sort((a, b) => Number(roots.has(b.id)) - Number(roots.has(a.id)))
      list.forEach((n, i) => {
        const ring = roots.size === 1,
          angle = ((i - 1) * 2 * Math.PI) / (list.length - 1) + (small ? Math.PI / 4 : 0)
        const position = ring
          ? i
            ? { x: Math.cos(angle) * (small ? 216 : 330), y: Math.sin(angle) * (small ? 330 : 240) }
            : { x: 0, y: 0 }
          : { x: (i % 5) * 270, y: Math.floor(i / 5) * 155 }
        nodes.push({
          id: n.id,
          position,
          data: { label: n.label },
          style: {
            background: colors[kind(n.group)],
            border: roots.has(n.id) ? '2px solid teal' : '1px solid #9cb5b4',
            borderRadius: 12,
            width: 180,
            color: '#152b40',
            fontWeight: 600,
          },
        })
      })
    }
    return { nodes, edges }
  }, [data, focus, term, group, small])
  const selected = data?.nodes.find((n) => n.id === focus)
  function select(id: string) {
    set(id)
    choose('')
    search('')
  }
  return (
    <Page
      title="Ontology explorer"
      desc={
        data
          ? data.nodes.length +
            ' nodes · ' +
            data.edges.length +
            ' relationships · ' +
            data.triples +
            ' RDF triples'
          : 'Loading ontology…'
      }
      actions={
        data && (
          <a
            className="secondary"
            download="ontology.json"
            href={
              'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(data, null, 2))
            }
          >
            <Download />
            Export JSON
          </a>
        )
      }
    >
      {!data ? (
        <Loading error={error} />
      ) : (
        <>
          <div className="filters">
            <input
              value={term}
              onChange={(e) => {
                search(e.target.value)
                set('')
              }}
              type="search"
              placeholder="Find a node"
              aria-label="Find a node"
            />
            <select
              value={group}
              aria-label="Filter by class"
              onChange={(e) => {
                choose(e.target.value)
                set('')
              }}
            >
              <option value="">All classes</option>
              {Array.from(new Set(data.nodes.map((n) => n.group)))
                .sort()
                .map((g) => (
                  <option key={g} value={g}>
                    {human(g)}
                  </option>
                ))}
            </select>
            <button className="secondary" onClick={() => select('')}>
              Full graph
            </button>
          </div>
          <div className="row wrap">
            {Object.entries(colors).map(([k, v]) => (
              <span key={k} className="tag" style={{ background: v, color: '#23394a' }}>
                {k}
              </span>
            ))}
          </div>
          <div className="graph-grid">
            <div className="canvas">
              {nodes.length ? (
                <ReactFlow
                  key={focus + term + group + small}
                  fitView
                  fitViewOptions={{ padding: 0.16 }}
                  minZoom={0.1}
                  nodes={nodes}
                  edges={edges}
                  nodesDraggable={false}
                  nodesConnectable={false}
                  onNodeClick={(_, n) => select(n.id)}
                >
                  <Controls showInteractive={false} />
                  <Background />
                </ReactFlow>
              ) : (
                <p>No nodes found.</p>
              )}
            </div>
            <div className="card stack details">
              {selected ? (
                <>
                  <small>{human(selected.group)}</small>
                  <h2>{selected.label}</h2>
                  {Object.entries(selected.properties).map(([k, v]) => (
                    <p key={k}>
                      <b>{human(k)}</b>
                      <br />
                      {v.replaceAll('|', ', ')}
                    </p>
                  ))}
                  <h3>Connections</h3>
                  {data.edges
                    .filter((e) => e.source === focus || e.target === focus)
                    .map((e, i) => {
                      const outgoing = e.source === focus,
                        id = outgoing ? e.target : e.source
                      return (
                        <button className="connection" key={i} onClick={() => select(id)}>
                          {outgoing ? '→' : '←'} {e.label}
                          <br />
                          <strong>{human(id)}</strong>
                        </button>
                      )
                    })}
                </>
              ) : (
                <p>
                  Choose a node to focus on its properties and direct connections. Search and filters
                  include adjacent nodes.
                </p>
              )}
            </div>
          </div>
        </>
      )}
    </Page>
  )
}
