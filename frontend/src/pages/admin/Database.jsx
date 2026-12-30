import React, { useEffect, useState } from 'react'
import Select from '../../components/app/Select'
import { Loading, Note } from '../../components/app/ui'
import panel from '../../services/panelApi'
import { errorText } from '../../utils/response'
import { DeletePanel, Pager, Rows, Search, usePanel, useSettled } from './shared'

function show(value) {
  if (value === null) return <span className="ap-soft">empty</span>
  const text = String(value)
  // Dates and addresses stay on one line. Anything longer gets room to wrap.
  return <div style={text.length > 60 ? { width: '26rem' } : { whiteSpace: 'nowrap' }}>{text}</div>
}

function Results({ data, empty }) {
  return <Rows empty={empty} rows={data.rows} columns={data.columns.map((name, i) => [name, (row) => show(row[i])])} />
}

function Browse({ tables, onChange }) {
  const [table, setTable] = useState('auth_user')
  const [typed, setTyped] = useState('')
  const [page, setPage] = useState(1)
  const q = useSettled(typed)
  const { data, error, reload } = usePanel(`/tables/${table}/`, { q, page })
  const [picked, setPicked] = useState([])
  const [asking, setAsking] = useState(null) // the rows the open question is about
  const [done, setDone] = useState('')

  // What's ticked has to be on screen, so it never outlives the page it's on.
  useEffect(() => { setPicked([]) }, [data])
  useEffect(() => { setDone('') }, [table, q, page])

  const keys = data?.keys
  const chosen = `${picked.length} ${picked.length === 1 ? 'row' : 'rows'}`
  const toggle = (key) => setPicked((now) => (now.includes(key) ? now.filter((item) => item !== key) : [...now, key]))

  return (
    <section className="ap-section">
      <h2>Look through a table</h2>
      <div className="ap-filters" style={{ marginTop: '1rem' }}>
        <Select className="ap-input is-auto" aria-label="Table" value={table} onChange={(e) => { setTable(e.target.value); setTyped(''); setPage(1) }}>
          {tables.map((item) => <option key={item.name} value={item.name}>{`${item.name} (${item.exact ? '' : 'about '}${item.rows.toLocaleString()})`}</option>)}
        </Select>
        <Search label="Find text or a number" value={typed} onChange={(value) => { setTyped(value); setPage(1) }} />
      </div>
      <Note bad>{error}</Note>
      {!data ? !error && <Loading /> : (
        <>
          {done && <Note>{done}</Note>}
          {keys?.length > 0 && (
            <div className="ap-filters" style={{ marginTop: 20 }}>
              <label className="ap-tick">
                <input type="checkbox" checked={picked.length === keys.length} onChange={() => setPicked(picked.length === keys.length ? [] : keys)} />
                Select this page
              </label>
              <button type="button" className="ap-btn" disabled={picked.length === 0} onClick={() => { setDone(''); setAsking({ ids: picked, what: chosen }) }}>
                {picked.length ? `Delete ${chosen}` : 'Delete'}
              </button>
            </div>
          )}
          <Rows
            empty={q ? 'Nothing matches that' : 'This table is empty'}
            rows={data.rows.map((cells, i) => ({ id: keys?.[i], cells }))}
            columns={[
              ...(keys ? [['', (row) => <input type="checkbox" checked={picked.includes(row.id)} onChange={() => toggle(row.id)} aria-label={`Select row ${row.id}`} />]] : []),
              ...data.columns.map((name, i) => [name, (row) => show(row.cells[i])]),
            ]}
          />
          {!keys && <p className="ap-soft ap-small" style={{ marginTop: '0.9rem' }}>PingBEAT needs this table to run, so its rows can’t be deleted here.</p>}
          <Pager page={page} more={data.more} onPage={setPage} />
          {data.hidden.length > 0 && <p className="ap-soft ap-small" style={{ marginTop: '0.9rem' }}>Hidden, because they hold secrets: {data.hidden.join(', ')}.</p>}
        </>
      )}
      {asking && (
        <DeletePanel
          table={table} ids={asking.ids} what={asking.what} onClose={() => setAsking(null)}
          onDone={() => { setAsking(null); setDone(`Deleted ${asking.what}.`); reload(); onChange() }}
        />
      )}
    </section>
  )
}

function Query({ ready, tables }) {
  const [sql, setSql] = useState('select id, email, date_joined\nfrom auth_user\norder by date_joined desc\nlimit 20')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function run(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      setResult((await panel.post('/query/', { sql })).data)
    } catch (err) {
      setResult(null)
      setError(errorText(err, 'That didn’t work. Try again.'))
    }
    setBusy(false)
  }

  return (
    <section className="ap-section">
      <h2>Write a query</h2>
      <p>PostgreSQL, one at a time. It can read but never change anything, and it’s kept in the admin log.</p>
      {!ready ? <Note>This isn’t set up yet. Run “python manage.py make_reader” on the server and follow what it says.</Note> : (
        <form className="ap-stack" onSubmit={run}>
          <textarea
            className="ap-input" rows={6} aria-label="Query" spellCheck={false} maxLength={5000} value={sql} onChange={(e) => setSql(e.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) run(event) }}
          />
          <div className="ap-actions">
            <button type="submit" className="ap-btn" disabled={busy}>{busy ? 'Running…' : 'Run'}</button>
            <span className="ap-soft ap-small">or press Ctrl and Enter</span>
          </div>
        </form>
      )}
      <Note bad>{error}</Note>
      {result && <Results data={result} empty="No rows" />}
      {result?.more && <p className="ap-soft ap-small" style={{ marginTop: '0.9rem' }}>Only the first {result.rows.length} rows are shown.</p>}
      <details style={{ marginTop: '1.5rem' }}>
        <summary className="ap-link" style={{ cursor: 'pointer' }}>Tables and their columns</summary>
        <dl className="ap-fact">
          {tables.map((item) => <React.Fragment key={item.name}><dt>{item.name}</dt><dd>{item.columns.join(', ')}</dd></React.Fragment>)}
        </dl>
      </details>
    </section>
  )
}

function Database() {
  const { data, error, reload } = usePanel('/tables/')
  return (
    <>
      <div className="ap-head"><div><h1>Database</h1><p>Look through any table and delete what shouldn’t be there. Passwords, keys and the like stay hidden.</p></div></div>
      <Note bad>{error}</Note>
      {!data ? !error && <Loading /> : <><Browse tables={data.tables} onChange={reload} /><Query ready={data.queries} tables={data.tables} /></>}
    </>
  )
}

export default Database
