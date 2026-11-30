import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import type { Finding, FindingStatus } from "../types";
import { allowedTransitions, formatDate, severityLabels, statusLabels } from "../presentation";
import { ProviderContext } from "./ProviderContext";
import { ProviderHistory } from "./ProviderHistory";
import { AnalystHistory, FindingNotes } from "./AnalystRecords";

interface FindingDetailsProps {
  finding: Finding | null;
  recordsRevision?: number;
  loading: boolean;
  busy: boolean;
  error: string | null;
  canUpdate: boolean;
  reloadRequired?: boolean;
  onClose: () => void;
  onRetry: () => void;
  onChangeStatus: (status: FindingStatus, reason: string | null) => Promise<boolean>;
  onAddNote: (body: string) => Promise<boolean>;
}

export function FindingDetails({
  finding,
  recordsRevision = 0,
  loading,
  busy,
  error,
  canUpdate,
  reloadRequired = false,
  onClose,
  onRetry,
  onChangeStatus,
  onAddNote,
}: FindingDetailsProps) {
  const [statusDraft, setStatusDraft] = useState<FindingStatus | "">("");
  const [resolutionReason, setResolutionReason] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const choices = finding ? allowedTransitions[finding.status] : [];
  const nextStatus = statusDraft && choices.includes(statusDraft) ? statusDraft : choices[0] ?? "";
  const needsResolutionReason = nextStatus === "resolved" || nextStatus === "dismissed";

  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const queue = opener?.closest<HTMLElement>(".table-scroll");
    dialog.showModal();
    closeButtonRef.current?.focus();
    return () => {
      dialog.close();
      // A refreshed queue can remove the row that opened this investigation.
      const target = opener?.isConnected ? opener : queue;
      if (target?.isConnected) target.focus({ preventScroll: true });
    };
  }, []);

  useLayoutEffect(() => {
    const active = document.activeElement;
    if (!dialogRef.current?.contains(active) || active?.matches(":disabled")) {
      closeButtonRef.current?.focus();
    }
  }, [loading, busy, error]);

  function wrapTab(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== "Tab" || event.ctrlKey || event.altKey || event.metaKey) return;
    const controls = event.currentTarget.querySelectorAll<HTMLElement>(
      "button:enabled, input:enabled, select:enabled, textarea:enabled, a[href]",
    );
    const first = controls[0];
    const last = controls[controls.length - 1];
    const boundary = event.shiftKey ? first : last;
    if (boundary && document.activeElement === boundary) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }

  async function submitStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || loading || reloadRequired || !nextStatus) return;
    const submittedReason = resolutionReason;
    const success = await onChangeStatus(
      nextStatus,
      needsResolutionReason ? resolutionReason.trim() : null,
    );
    if (success) setResolutionReason((current) => current === submittedReason ? "" : current);
  }

  async function submitNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || loading || reloadRequired || !noteBody.trim()) return;
    const submittedBody = noteBody;
    const success = await onAddNote(noteBody.trim());
    if (success) setNoteBody((current) => current === submittedBody ? "" : current);
  }

  return (
    <dialog
      aria-labelledby="detail-title"
      className="drawer-layer"
      ref={dialogRef}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      onKeyDown={wrapTab}
    >
      <div className="detail-drawer">
        <div className="drawer-header">
          <div>
            <p className="eyebrow">Finding details</p>
            <h2 id="detail-title">Investigation</h2>
          </div>
          <div className="drawer-actions">
            <button aria-label="Refresh finding" aria-busy={loading} className="secondary-button" disabled={busy || loading} onClick={onRetry} type="button">
              {loading ? "Refreshing…" : "Refresh finding"}
            </button>
            <button aria-label="Close finding details" className="icon-button" onClick={onClose} ref={closeButtonRef} type="button">
              <svg aria-hidden="true" className="icon" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" viewBox="0 0 24 24">
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
        </div>

        <div aria-busy={loading} className="drawer-content">
          {error && (
            <div className="dashboard-error" role="alert">
              <p>{error}</p>
              <button className="text-button" disabled={busy || loading} onClick={onRetry} type="button">Reload details</button>
            </div>
          )}
          {!finding && loading && <p aria-live="polite" className="loading-details">Loading finding…</p>}
          {finding && (
            <>
              <div className="detail-title-row">
                <span className={`severity severity-${finding.severity}`}>
                  <span className="severity-dot" />
                  {severityLabels[finding.severity]} priority
                </span>
                <span className={`status status-${finding.status}`}>Analyst status: {statusLabels[finding.status]}</span>
              </div>
              <h3 className="detail-finding-title">{finding.title}</h3>
              <p className="detail-description">{finding.description}</p>
              {finding.source === "aws-access-analyzer" && (
                <p className="priority-explanation">
                  Access Analyzer triage rule: High for reported public access; Medium for other external access.
                </p>
              )}

              <section className="detail-section">
                <h3>Evidence summary</h3>
                <p>{finding.evidence_summary}</p>
              </section>

              <section className="detail-section">
                <h3>Source information</h3>
                <dl className="detail-grid">
                  <div>
                    <dt>Source</dt>
                    <dd>{finding.source}</dd>
                  </div>
                  <div>
                    <dt>Observed</dt>
                    <dd>{formatDate(finding.observed_at)}</dd>
                  </div>
                  <div>
                    <dt>Resource location</dt>
                    <dd>
                      {finding.resource_location.scope === "region"
                        ? `${finding.resource_location.region} Region`
                        : finding.resource_location.scope === "global"
                          ? "Global AWS resource"
                          : "Unknown"}
                    </dd>
                  </div>
                  {finding.source_event_id && (
                    <div>
                      <dt>{finding.provider ? "Provider reference" : "Source event"}</dt>
                      <dd>{finding.source_event_id}</dd>
                    </div>
                  )}
                  {Object.entries(finding.metadata).map(([key, value]) => (
                    <div key={key}>
                      <dt>{key.replaceAll("_", " ")}</dt>
                      <dd>{String(value)}</dd>
                    </div>
                  ))}
                </dl>
                {finding.resolution_reason && (
                  <div className="resolution-callout">
                    <strong>Resolution reason</strong>
                    <p>{finding.resolution_reason}</p>
                  </div>
                )}
              </section>

              {finding.provider && <ProviderContext provider={finding.provider} />}
              {finding.provider && <ProviderHistory key={`${finding.id}-${recordsRevision}`} findingId={finding.id} onReloadFinding={onRetry} />}

              {canUpdate && choices.length > 0 && (
                <section className="detail-section action-section">
                  <h3>Update status</h3>
                  <form className="status-form" onSubmit={submitStatus}>
                    <label className="detail-field">
                      <span>Move to</span>
                      <select
                        aria-label="Move finding to status"
                        onChange={(event) => setStatusDraft(event.target.value as FindingStatus)}
                        value={nextStatus}
                      >
                        {choices.map((status) => (
                          <option key={status} value={status}>{statusLabels[status]}</option>
                        ))}
                      </select>
                    </label>
                    {needsResolutionReason && (
                      <label className="detail-field">
                        <span>Resolution reason</span>
                        <textarea
                          aria-label="Resolution reason"
                          maxLength={1000}
                          onChange={(event) => setResolutionReason(event.target.value)}
                          required
                          rows={3}
                          value={resolutionReason}
                        />
                      </label>
                    )}
                    <button className="secondary-button" disabled={busy || loading || reloadRequired || !nextStatus} type="submit">
                      {busy ? "Saving…" : "Save status"}
                    </button>
                  </form>
                </section>
              )}

              <section aria-labelledby="finding-notes-title" className="detail-section">
                <FindingNotes findingId={finding.id} revision={recordsRevision} onReloadFinding={onRetry} />
                {canUpdate ? (
                  <form className="note-form" onSubmit={submitNote}>
                    <label className="detail-field">
                      <span>Add an investigation note</span>
                      <textarea
                        aria-label="Add an investigation note"
                        maxLength={4000}
                        minLength={1}
                        onChange={(event) => setNoteBody(event.target.value)}
                        placeholder="Record a concise, evidence-based update…"
                        required
                        rows={3}
                        value={noteBody}
                      />
                    </label>
                    <div className="note-form-footer">
                      <span>{noteBody.length}/4,000</span>
                      <button className="secondary-button" disabled={busy || loading || reloadRequired || !noteBody.trim()} type="submit">
                        {busy ? "Saving…" : "Add note"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="readonly-copy">Viewer access is read-only.</p>
                )}
              </section>

              <AnalystHistory findingId={finding.id} revision={recordsRevision} onReloadFinding={onRetry} />
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
