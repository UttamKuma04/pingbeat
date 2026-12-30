import React, { useEffect, useState } from 'react'
import { createStatusPage, deleteStatusPage, getMonitors, getStatusPages, updateStatusPage } from '../services/api'
import { Confirm, Empty, Loading, Note, Panel } from '../components/app/ui'
import { errorText, rowsOf } from '../utils/response'

const BLANK = { title: '', slug: '', is_public: true, monitors: [] }

function toSlug(title) {
  return title.toLowerCase().replace(/[^a-z0-9 -]/g, '').trim().replace(/[\s-]+/g, '-')
}

function PageForm({ page, monitors, onSaved, onClose }) {
  const [form, setForm] = useState(() => (page ? { title: page.title, slug: page.slug, is_public: page.is_public, monitors: page.monitors || [] } : BLANK))
  const [slugEdited, setSlugEdited] = useState(Boolean(page))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function changeTitle(title) {
    setForm({ ...form, title, slug: slugEdited ? form.slug : toSlug(title) })
  }

  function toggleMonitor(id) {
    setForm({ ...form, monitors: form.monitors.includes(id) ? form.monitors.filter((item) => item !== id) : [...form.monitors, id] })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      if (page) await updateStatusPage(page.id, form)
      else await createStatusPage(form)
      onSaved(page ? `Saved “${form.title}”.` : `“${form.title}” is ready.`)
    } catch (err) {
      setError(errorText(err, 'That didn’t save. Try again in a moment.'))
      setSaving(false)
    }
  }

  return (
    <Panel title={page ? 'Edit status page' : 'New status page'} onClose={onClose}>
      <h2>{page ? `Edit ${page.title}` : 'New status page'}</h2>
      <Note bad>{error}</Note>
      <form onSubmit={handleSubmit}>
        <label className="ap-field">
          <span>Title</span>
          <input className="ap-input" value={form.title} onChange={(e) => changeTitle(e.target.value)} required autoFocus placeholder="Acme status" />
        </label>
        <label className="ap-field">
          <span>Address</span>
          <input
            className="ap-input"
            value={form.slug}
            onChange={(e) => { setSlugEdited(true); setForm({ ...form, slug: e.target.value }) }}
            required
            pattern="[\-a-zA-Z0-9_]+"
            title="Letters, numbers and dashes"
            placeholder="acme-status"
          />
          <small style={{ overflowWrap: 'anywhere' }}>{window.location.host}/status/{form.slug || '…'}</small>
        </label>
        <fieldset>
          <legend style={{ marginBottom: '0.5rem', fontWeight: 600 }}>Show these</legend>
          {monitors.length === 0 ? <p className="ap-soft">You have no monitors yet. You can add them to the page later.</p> : (
            <div className="ap-ticks-list">
              {monitors.map((m) => (
                <label key={m.id} className="ap-tick">
                  <input type="checkbox" checked={form.monitors.includes(m.id)} onChange={() => toggleMonitor(m.id)} />
                  <span>{m.name} <span className="ap-soft">{m.url}</span></span>
                </label>
              ))}
            </div>
          )}
          <p className="ap-soft ap-small" style={{ marginTop: '0.6rem' }}>Visitors see each one’s name and its full address.</p>
        </fieldset>
        <label className="ap-tick">
          <input type="checkbox" checked={form.is_public} onChange={(e) => setForm({ ...form, is_public: e.target.checked })} />
          <span>Anyone with the link can see it</span>
        </label>
        <div className="ap-actions">
          <button type="submit" className="ap-btn" disabled={saving}>{saving ? 'Saving' : page ? 'Save changes' : 'Create the page'}</button>
          <button type="button" className="ap-link" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Panel>
  )
}

function StatusPageManager() {
  const [pages, setPages] = useState([])
  const [monitors, setMonitors] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const [editing, setEditing] = useState(null) // null, 'new' or a page
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState('')

  async function load() {
    try {
      const [pagesRes, monitorsRes] = await Promise.all([getStatusPages(), getMonitors()])
      setPages(rowsOf(pagesRes))
      setMonitors(rowsOf(monitorsRes))
      setError('')
    } catch {
      setError('We couldn’t fetch your status pages. Reload to try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  function handleSaved(message) {
    setEditing(null)
    setDone(message)
    load()
  }

  async function handleDelete() {
    setBusy(true)
    try {
      await deleteStatusPage(deleting.id)
      setDone(`Deleted “${deleting.title}”.`)
      load()
    } catch {
      setError('It wasn’t deleted. Try again in a moment.')
    } finally {
      setBusy(false)
      setDeleting(null)
    }
  }

  async function copyLink(slug) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/status/${slug}`)
      setCopied(slug)
      setTimeout(() => setCopied(''), 1500)
    } catch {
      setError('Your browser didn’t allow copying.')
    }
  }

  if (loading) return <Loading>Fetching your pages</Loading>

  const nameOf = (id) => monitors.find((m) => m.id === id)?.name
  const add = <button type="button" className="ap-btn" onClick={() => setEditing('new')}>New status page</button>

  return (
    <>
      <div className="ap-head">
        <div>
          <h1>Somewhere for people to look</h1>
          <p>A page your customers can open to see what’s working. It updates from your checks, so there’s nothing to write.</p>
        </div>
        {pages.length > 0 && add}
      </div>

      <Note bad>{error}</Note>
      <Note>{done}</Note>

      {pages.length === 0 ? (!error && <Empty title="You haven’t made one yet."><div style={{ marginTop: '1rem' }}>{add}</div></Empty>) : (
        <ul className="ap-items">
          {pages.map((page) => (
            <li key={page.id}>
              <div>
                <h3>{page.title}</h3>
                <p className="ap-soft">
                  /status/{page.slug}. {page.is_public ? 'Anyone with the link can see it.' : 'Hidden for now.'}
                </p>
                <p className="ap-soft">Shows {(page.monitors || []).map(nameOf).filter(Boolean).join(', ') || 'nothing yet'}.</p>
              </div>
              <div className="ap-actions">
                {page.is_public && <a href={`/status/${page.slug}`} target="_blank" rel="noopener noreferrer">Open</a>}
                {page.is_public && <button type="button" onClick={() => copyLink(page.slug)}>{copied === page.slug ? 'Copied' : 'Copy link'}</button>}
                <button type="button" onClick={() => { setDone(''); setEditing(page) }}>Edit</button>
                <button type="button" onClick={() => { setDone(''); setDeleting(page) }}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && <PageForm page={editing === 'new' ? null : editing} monitors={monitors} onSaved={handleSaved} onClose={() => setEditing(null)} />}
      {deleting && (
        <Confirm title={`Delete “${deleting.title}”?`} action="Delete it" busy={busy} onConfirm={handleDelete} onClose={() => setDeleting(null)}>
          The link stops working for everyone. Your monitors stay as they are.
        </Confirm>
      )}
    </>
  )
}

export default StatusPageManager
