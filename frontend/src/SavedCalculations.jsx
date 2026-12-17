import { useEffect, useRef, useState } from "react";
import { EVENTS, track } from "./analytics.js";
import {
  createCalculation,
  deleteCalculation,
  listCalculations,
  updateCalculation,
} from "./api.js";
import {
  changedFields,
  clearSavedDraft,
  EMPTY_FORM,
  formToPayload,
  loadSavedDraft,
  OPERATION_SYMBOLS,
  saveSavedDraft,
} from "./savedDraft.js";
import { useXrayState } from "./xray/useXrayState.js";

// Cross-field errors (e.g. "cannot divide by zero") arrive without a field; they belong to the second number.
const OPERATIONS = Object.keys(OPERATION_SYMBOLS);

// One clear message per error kind.
function messageFor(error) {
  if (error.kind === "network") return "Can't reach the server. Your input is kept.";
  if (error.kind === "validation") return "Please fix the highlighted fields.";
  if (error.kind === "not_found") return "That calculation no longer exists.";
  return error.message || "The server had a problem. Please retry.";
}

function Field({ id, label, value, onChange, error, disabled, type = "text", inputRef }) {
  return (
    <div className="saved-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        ref={inputRef}
        type={type}
        inputMode="decimal"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        aria-invalid={error ? "true" : "false"}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error && (
        <p className="saved-field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

function OperationSelect({ id, label, value, onChange, disabled, error }) {
  return (
    <div className="saved-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled}>
        {OPERATIONS.map((name) => (
          <option key={name} value={name}>
            {name} ({OPERATION_SYMBOLS[name]})
          </option>
        ))}
      </select>
      {error && <p className="saved-field-error">{error}</p>}
    </div>
  );
}

export default function SavedCalculations({ refreshKey = 0, prefill = null }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState(() => loadSavedDraft());
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [editErrors, setEditErrors] = useState({});
  const [rowError, setRowError] = useState(null); // { id, message }
  const [confirmId, setConfirmId] = useState(null);

  const firstInput = useRef(null);

  const load = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setItems(await listCalculations());
    } catch (error) {
      setLoadError(error);
    } finally {
      setLoading(false);
    }
  };

  // Loads on mount, and again whenever the chat saves something (refreshKey changes).
  useEffect(() => {
    load();
  }, [refreshKey]);

  // "Edit numbers" in the chat fills the create form with the bot's reading and focuses it.
  useEffect(() => {
    if (!prefill) return;
    setForm({ a: String(prefill.a), operation: prefill.operation, b: String(prefill.b) });
    setFieldErrors({});
    firstInput.current?.focus();
  }, [prefill]);

  // Keep the draft while the user types; it is cleared only after a successful save.
  useEffect(() => {
    saveSavedDraft(form);
  }, [form]);

  const disabled = busy || loading;

  const submitCreate = async (event) => {
    event?.preventDefault();
    setFormError(null);
    const parsed = formToPayload(form);
    if (parsed.errors) {
      setFieldErrors(parsed.errors);
      return;
    }
    setFieldErrors({});
    setBusy(true);
    try {
      const created = await createCalculation(parsed.values);
      setItems((current) => [...current, created]);
      track(EVENTS.calculationCreated);
      clearSavedDraft();
      setForm({ ...EMPTY_FORM });
    } catch (error) {
      // The form keeps its values on every failure.
      if (error.kind === "validation") setFieldErrors(error.fieldErrors);
      setFormError(error);
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setEditForm({ a: String(item.a), operation: item.operation, b: String(item.b) });
    setEditErrors({});
    setRowError(null);
    setConfirmId(null);
  };

  const submitEdit = async (item) => {
    const parsed = formToPayload(editForm);
    if (parsed.errors) {
      setEditErrors(parsed.errors);
      return;
    }
    const changes = changedFields(item, parsed.values);
    if (Object.keys(changes).length === 0) {
      setEditingId(null);
      return;
    }
    setEditErrors({});
    setBusy(true);
    try {
      const updated = await updateCalculation(item.id, changes);
      setItems((current) => current.map((row) => (row.id === item.id ? updated : row)));
      track(EVENTS.calculationUpdated);
      setEditingId(null);
    } catch (error) {
      if (error.kind === "validation") setEditErrors(error.fieldErrors);
      if (error.kind === "not_found") {
        setItems((current) => current.filter((row) => row.id !== item.id));
        setEditingId(null);
      }
      setRowError({ id: item.id, message: messageFor(error) });
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async (item) => {
    setBusy(true);
    try {
      await deleteCalculation(item.id);
      setItems((current) => current.filter((row) => row.id !== item.id));
      track(EVENTS.calculationDeleted);
      setConfirmId(null);
    } catch (error) {
      if (error.kind === "not_found") {
        // Already gone (deleted elsewhere): the list should simply match the server.
        setItems((current) => current.filter((row) => row.id !== item.id));
        setConfirmId(null);
      }
      setRowError({ id: item.id, message: messageFor(error) });
    } finally {
      setBusy(false);
    }
  };

  const setField = (name) => (value) => setForm((current) => ({ ...current, [name]: value }));
  const setEditField = (name) => (value) => setEditForm((current) => ({ ...current, [name]: value }));

  const xrayTag = useXrayState("SavedCalculations", loading ? "loading" : loadError ? "error" : items.length ? "ready" : "empty");

  return (
    <section className="saved-panel" aria-labelledby="saved-title" data-component="SavedCalculations" data-xray={xrayTag}>
      <h2 id="saved-title" className="side-title">Saved · server</h2>
      <p className="side-note">Saved calculations belong to this browser.</p>

      {/* Error banners sit at the top of the panel; the form below keeps its values. */}
      {!loading && loadError && (
        <div className="saved-error banner" role="alert">
          <p>{messageFor(loadError)}</p>
          <button type="button" onClick={load}>
            Retry
          </button>
        </div>
      )}

      {formError && (
        <div className="saved-error banner" role="alert">
          <p>{messageFor(formError)}</p>
          {formError.kind !== "validation" && (
            <button type="button" onClick={submitCreate} disabled={disabled}>
              Retry
            </button>
          )}
        </div>
      )}

      <form className="saved-form" onSubmit={submitCreate} noValidate>
        <Field id="new-a" label="First number" value={form.a} onChange={setField("a")} error={fieldErrors.a} disabled={busy} inputRef={firstInput} />
        <OperationSelect id="new-operation" label="Operation" value={form.operation} onChange={setField("operation")} disabled={busy} error={fieldErrors.operation} />
        <Field id="new-b" label="Second number" value={form.b} onChange={setField("b")} error={fieldErrors.b ?? fieldErrors.form} disabled={busy} />
        <button type="submit" className="saved-primary" disabled={disabled}>
          {busy ? "Saving…" : "Save calculation"}
        </button>
      </form>

      {loading && (
        <ul className="saved-list" aria-busy="true" aria-label="Loading saved calculations">
          {[90, 70, 82, 60].map((width) => (
            <li key={width} className="saved-skeleton" data-testid="skeleton-row" style={{ width: `${width}%` }} />
          ))}
        </ul>
      )}

      {!loading && !loadError && items.length === 0 && (
        <div className="saved-empty">
          <span className="empty-tile" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 4h14v17l-7-4-7 4z" />
            </svg>
          </span>
          <p className="empty-title">No saved calculations yet.</p>
          <p className="empty-help">Save one below, or ask the bot and press Save.</p>
          <button type="button" onClick={() => firstInput.current?.focus()}>
            Save your first calculation
          </button>
        </div>
      )}

      {!loading && !loadError && items.length > 0 && (
        <ul className="saved-list">
          {items.map((item) => (
            <li key={item.id} className="saved-row">
              {editingId === item.id ? (
                <div className="saved-edit">
                  <Field id={`edit-a-${item.id}`} label="Edit first number" value={editForm.a} onChange={setEditField("a")} error={editErrors.a} disabled={busy} />
                  <OperationSelect id={`edit-op-${item.id}`} label="Edit operation" value={editForm.operation} onChange={setEditField("operation")} disabled={busy} error={editErrors.operation} />
                  <Field id={`edit-b-${item.id}`} label="Edit second number" value={editForm.b} onChange={setEditField("b")} error={editErrors.b ?? editErrors.form} disabled={busy} />
                  <button type="button" onClick={() => submitEdit(item)} disabled={busy}>
                    Save changes
                  </button>
                  <button type="button" onClick={() => setEditingId(null)} disabled={busy}>
                    Cancel
                  </button>
                </div>
              ) : (
                <>
                  <span className="saved-expression">
                    {item.a} {OPERATION_SYMBOLS[item.operation]} {item.b} = <strong>{item.result}</strong>
                  </span>
                  {confirmId === item.id ? (
                    <span className="saved-actions">
                      <span>Delete this calculation?</span>
                      <button type="button" onClick={() => confirmDelete(item)} disabled={busy}>
                        Yes, delete
                      </button>
                      <button type="button" onClick={() => setConfirmId(null)} disabled={busy}>
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <span className="saved-actions">
                      <button type="button" onClick={() => startEdit(item)} disabled={disabled} aria-label={`Edit ${item.a} ${item.operation} ${item.b}`}>
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmId(item.id);
                          setEditingId(null);
                          setRowError(null);
                        }}
                        disabled={disabled}
                        aria-label={`Delete ${item.a} ${item.operation} ${item.b}`}
                      >
                        Delete
                      </button>
                    </span>
                  )}
                </>
              )}
              {rowError?.id === item.id && (
                <p className="saved-field-error" role="alert">
                  {rowError.message}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
