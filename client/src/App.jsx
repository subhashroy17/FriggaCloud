import { useEffect, useRef, useState } from 'react';

const statuses = {
  open: 'Open',
  'in-progress': 'In progress',
  resolved: 'Resolved',
};
const priorities = ['low', 'medium', 'high'];
const blankIssue = { title: '', description: '', priority: 'medium', status: 'open' };
const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

async function requestIssues(path = '', options) {
  const response = await fetch(`/api/issues${path}`, options);
  if (response.status === 204) return;

  const isJson = response.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await response.json() : null;
  if (!response.ok || data === null) {
    throw new Error(data?.error ?? 'Could not reach the issue API. Check that the server is running.');
  }
  return data;
}

export default function App() {
  const [issues, setIssues] = useState([]);
  const [filter, setFilter] = useState('all');
  const [draft, setDraft] = useState(blankIssue);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [notice, setNotice] = useState('');
  const titleField = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    requestIssues('', { signal: controller.signal })
      .then((results) => {
        if (!controller.signal.aborted) setIssues(results);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setLoadError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [loadAttempt]);

  function reload() {
    setLoading(true);
    setLoadError('');
    setLoadAttempt((attempt) => attempt + 1);
  }

  function resetForm() {
    setEditing(null);
    setDraft(blankIssue);
    setFormError('');
  }

  function edit(issue) {
    setEditing(issue.id);
    setDraft({
      title: issue.title,
      description: issue.description,
      priority: issue.priority,
      status: issue.status,
    });
    setFormError('');
    setNotice('');
    titleField.current?.focus();
  }

  function updateDraft(event) {
    const { name, value } = event.target;
    setDraft((previous) => ({ ...previous, [name]: value }));
    setFormError('');
  }

  async function save(event) {
    event.preventDefault();
    setNotice('');
    if (!draft.title.trim()) {
      setFormError('Enter a title for the issue.');
      titleField.current?.focus();
      return;
    }

    setBusy(true);
    setFormError('');
    try {
      const saved = await requestIssues(editing ? `/${editing}` : '', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      setIssues((current) => editing
        ? current.map((issue) => issue.id === saved.id ? saved : issue)
        : [saved, ...current]);
      if (filter !== 'all' && filter !== saved.status) setFilter(saved.status);
      setNotice(editing ? 'Issue updated.' : 'Issue created.');
      resetForm();
    } catch (error) {
      setFormError(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    setBusy(true);
    setNotice('');
    setDeleteError('');
    try {
      await requestIssues(`/${id}`, { method: 'DELETE' });
      setIssues((current) => current.filter((issue) => issue.id !== id));
      if (editing === id) resetForm();
      setDeleting(null);
      setNotice('Issue deleted.');
    } catch (error) {
      setDeleteError(error.message);
    } finally {
      setBusy(false);
    }
  }

  const visible = filter === 'all' ? issues : issues.filter((issue) => issue.status === filter);

  return (
    <div className="app">
      <header className="top-bar">
        <div className="top-bar-content">
          <div className="brand"><span className="brand-mark" aria-hidden="true">✓</span> Issue Tracker</div>
          <span className="workspace-label">Project workspace</span>
        </div>
      </header>

      <main className="workspace">
        <div className="page-heading">
          <h1>Project issues</h1>
          <p>Report bugs, track progress, and close the loop.</p>
          <a className="secondary new-issue-link" href="#issue-title">Jump to issue form</a>
        </div>

        <div className="workspace-layout">
          <section className="queue" aria-label="Issue list" aria-busy={loading}>
            <div className="queue-toolbar">
              <div className="filters" aria-label="Filter by status">
                {Object.entries({ all: 'All issues', ...statuses }).map(([value, label]) => (
                  <button className="filter" type="button" key={value} aria-pressed={filter === value}
                    onClick={() => setFilter(value)}>{label}</button>
                ))}
              </div>
              {!loading && !loadError && (
                <span className="issue-count">{visible.length} {visible.length === 1 ? 'issue' : 'issues'}</span>
              )}
            </div>

            {notice && <p className="notice" role="status">{notice}</p>}
            {loading && <p className="empty" role="status">Loading issues…</p>}
            {loadError && (
              <div className="empty">
                <p role="alert">{loadError}</p>
                <button className="secondary" type="button" onClick={reload}>Retry</button>
              </div>
            )}
            {!loading && !loadError && visible.length === 0 && (
              <p className="empty">{filter === 'all' ? 'No issues yet. Create one to get started.' : 'No issues match this status.'}</p>
            )}
            {!loading && !loadError && visible.map((issue) => (
              <article className="issue" key={issue.id}>
                <div className="issue-content">
                  <div className="issue-meta">
                    <span className={`status status-${issue.status}`}>{statuses[issue.status]}</span>
                    <span className={`priority priority-${issue.priority}`}>{issue.priority} priority</span>
                    <time dateTime={issue.createdAt}>{dateFormat.format(new Date(issue.createdAt))}</time>
                  </div>
                  <h2>{issue.title}</h2>
                  {issue.description && <p className="description">{issue.description}</p>}
                </div>
                {deleting === issue.id ? (
                  <div className="delete-confirm">
                    <span>Delete this issue?</span>
                    <button type="button" className="danger" disabled={busy} onClick={() => remove(issue.id)}>Confirm deletion</button>
                    <button type="button" className="secondary" disabled={busy} onClick={() => setDeleting(null)}>Keep issue</button>
                    {deleteError && <p role="alert">{deleteError}</p>}
                  </div>
                ) : (
                  <div className="issue-actions">
                    <button type="button" className="secondary" disabled={busy} onClick={() => edit(issue)}>Edit</button>
                    <button type="button" className="text-button" disabled={busy} onClick={() => {
                      setDeleteError('');
                      setDeleting(issue.id);
                    }}>Delete</button>
                  </div>
                )}
              </article>
            ))}
          </section>

          <section className="editor" aria-labelledby="editor-title">
            <h2 id="editor-title">{editing ? 'Edit issue' : 'New issue'}</h2>
            <form onSubmit={save}>
              <fieldset disabled={busy || loading || Boolean(loadError)}>
                <label htmlFor="issue-title">Title</label>
                <input id="issue-title" ref={titleField} name="title" required maxLength={120}
                  value={draft.title} onChange={updateDraft} placeholder="Briefly describe the bug" />

                <label htmlFor="issue-description">Description <span>(optional)</span></label>
                <textarea id="issue-description" name="description" rows={4} maxLength={2000}
                  value={draft.description} onChange={updateDraft} placeholder="What happened?" />

                <label htmlFor="issue-priority">Priority</label>
                <select id="issue-priority" name="priority" value={draft.priority} onChange={updateDraft}>
                  {priorities.map((priority) => <option key={priority} value={priority}>{priority}</option>)}
                </select>

                {editing && (
                  <>
                    <label htmlFor="issue-status">Status</label>
                    <select id="issue-status" name="status" value={draft.status} onChange={updateDraft}>
                      {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </>
                )}

                {formError && <p className="form-error" role="alert">{formError}</p>}
                <div className="form-actions">
                  <button type="submit" className="primary">{editing ? 'Save changes' : 'Create issue'}</button>
                  {editing && <button type="button" className="secondary" onClick={resetForm}>Cancel edit</button>}
                </div>
              </fieldset>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
