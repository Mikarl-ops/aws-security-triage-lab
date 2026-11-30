# Project plan

This is the working plan for the AWS Security Triage Lab. Update it when scope, sequence, or acceptance criteria change.

## Goal

Build a local analyst queue that can ingest a small, approved set of AWS security findings, retain their provider provenance, and support safe analyst review. The project should demonstrate how provider updates interact with analyst decisions and audit history.

## Pilot boundary

The current development milestone remains entirely synthetic. Live pilot work is deferred until an explicit scope is agreed.

- One approved sandbox AWS account and one Region.
- Local React, Flask, and PostgreSQL components.
- Read-only provider access through temporary credentials.
- IAM Access Analyzer external-access findings as the first planned source.
- Synthetic data for development, automated checks, and public examples.
- No live read until the account, Region, fields, access list, retention period, and purge date are explicitly approved.

Current AWS service terms and costs must be verified before choosing or enabling a service. CloudTrail Event history may later provide management-event context. GuardDuty is a later option only if suitable findings already exist and its metered use is approved.

## Delivery sequence

### 1. Analytics contracts and dashboard

- [x] Add aggregate API responses for counts by resource type and findings over time.
- [x] Calculate aggregates over the complete filtered result set, independent of table pagination.
- [x] Define timestamp semantics, time buckets, filter behavior, empty states, and treatment of unknown resource types.
- [x] Render responsive charts for resource types and daily observations in the dashboard.
- [x] Show provider status, public-access flag, and provider timestamps separately from analyst triage status.
- [x] Label local triage priority and explain the Access Analyzer rule in finding details.
- [x] Run dashboard lint, behavior tests, and production builds in CI.

Synthetic Access Analyzer imports use a documented application priority: public findings receive `high` and non-public external findings receive `medium` in the stored `severity` field. The UI calls this Triage priority and labels analyst status explicitly. Provider context is read-only and displayed in its own section; Access Analyzer severity is not inferred.

### 2. Region data model and map

- [x] Model resource location explicitly as an AWS Region, global, or unknown.
- [x] Keep source-IP geography separate from resource location.
- [x] Add a Region map after the data model can express those distinctions reliably.

The map plots approximate positions for supported Region codes. Other codes remain visible in the count list without a plotted marker. Global and unknown findings have separate counts and are never assigned map coordinates.

### 3. Read-only importer foundation

- [x] Implement an injected provider adapter for a configured analyzer, with bounded pagination and a maximum batch size.
- [x] Normalize an allowlist of provider fields for a synthetic dry run; keep raw provider payloads out of ordinary logs and public artifacts.
- [x] Build and persist a stable provider key scoped to its analyzer for idempotent imports.
- [x] Include synthetic dry-run aggregate counts and bounded handling for malformed records and pagination errors.
- [x] Make repeated synthetic fixture imports idempotent and preserve analyst-owned fields.
- [x] Reject invalid synthetic resume offsets and retain the newest duplicate snapshot across pages.
- [x] Skip older provider snapshots during re-import and report aggregate stale-record counts.
- [ ] Enable a real AWS client only after the account, Region, exact fields, access list, retention period, and purge date are explicitly approved.
- [x] On provider updates, update provider-owned fields without overwriting analyst status, notes, resolution reasons, or audit events.
- [x] Add fabricated fixtures and automated checks for duplicate, provider-update, and failed-transaction scenarios.
- [x] Run migrations, ownership checks, and fixture-command checks against a disposable PostgreSQL service in CI.

### 4. Synthetic provider history

- [x] Record allowlisted provider changes in the same transaction as finding imports.
- [x] Keep provider change records separate from analyst activity and preserve existing records on replay.
- [x] Expose authenticated, read-only history pages and display before/after values in the drawer.
- [x] Provide committed baseline and update scenarios for a reproducible local demonstration.
- [x] Cover history minimization, pagination, access, retry, stale/no-op imports, and rollback in automated checks.

### 5. Synthetic review recovery

- [x] Keep the queue usable after rejected status and note saves.
- [x] Retain open review drafts when details refresh after a version conflict.
- [x] Require a successful detail refresh and an explicit reviewed retry before another save.
- [x] Keep delayed save results and errors associated with the review where they started.
- [x] Preserve newer text typed while an earlier save is pending.
- [x] Verify provider and colleague updates reject stale analyst versions without changing either history.
- [x] Document a reproducible synthetic conflict demonstration and the lifetime of unsaved drafts.

Drafts remain in memory for the open finding only. They are not browser storage or a durable draft feature. See the [review workflow](review-workflow.md) for recovery behavior and limitations.

### 6. Complete analyst record browsing

- [x] Expose notes and analyst activity beyond the first 25 records in the dashboard.
- [x] Open the newest page using bounded API reads and display total counts separately from page contents.
- [x] Page notes and activity independently, without replacing unsaved review drafts.
- [x] Return to the newest records after successful saves and finding refreshes.
- [x] Handle list failures and expired sessions without presenting unavailable records as an empty history.
- [x] Verify deterministic ordering, finding isolation, page bounds, roles, retries, and delayed responses with synthetic examples.

The API keeps chronological ordering within each page. The dashboard initially discovers the last page and provides older/newer navigation. Counts reflect the latest response; pages are not a frozen snapshot across requests.

### 7. Retry-safe synthetic notes

- [x] Add optional note submission keys scoped to author and finding, with database uniqueness.
- [x] Replay unchanged submissions with the original note and no duplicate analyst event.
- [x] Reject a scoped key reused with different text and preserve existing unkeyed callers.
- [x] Keep a failed note's key while the same draft remains open, including across detail reloads.
- [x] Start a new submission after success, changed text, or a new review.
- [x] Cover migration preservation, rollback, permissions, lost responses, and simultaneous PostgreSQL requests with synthetic checks.

Retry state in the dashboard is temporary. Closing the review or refreshing the page discards it; a copied draft in another review is a new submission. Database keys remain attached to retained notes unless the retry migration is downgraded.

### 8. Provider status filtering

- [x] Filter the queue by Active, Archived, Resolved, or absence of provider data.
- [x] Apply the same provider filter to resource/time charts and Region analytics across the full matching dataset.
- [x] Combine provider status with analyst status, priority, source, and supported queue date filters.
- [x] Reset queue pagination on filter changes and remove provider criteria through both clear controls.
- [x] Reject unsupported or repeated provider filter values and retain authenticated viewer/analyst reads.
- [x] Cover imported provider updates, legacy records, date windows, totals beyond page one, and UI request consistency with synthetic checks.

Provider state does not imply an analyst decision. An archived provider finding can still be New in the investigation queue. Overview cards remain global; charts and the map retain their last-30-day UTC window.

### 9. Refresh an open investigation

- [x] Offer an explicit local-data refresh to analysts and viewers without closing the drawer.
- [x] Refresh details, notes, analyst activity, and provider history, including unchanged finding versions.
- [x] Refresh overview, queue, charts, and Region results while preserving filters and returning the queue to page 1.
- [x] Preserve resolution/note drafts and a failed unchanged note's retry key across manual refreshes.
- [x] Block saves during detail reloads and after failed reloads until recovery succeeds.
- [x] Ignore late detail responses after switching findings and retain the existing session-expiry boundary.
- [x] Cover provider updates, independent histories, page-two reviews, viewers, failures, and pending saves with synthetic UI checks.

Refresh reads the current local tracker data and does not import AWS data or submit an analyst action. An open review remains available if its updated finding falls outside the current queue filters. History panels load independently; this is not a single database snapshot across endpoints.

### 10. Resource location filtering

- [x] Filter the queue and both analytics endpoints by explicit regional, global, or unknown resource location.
- [x] Accept an exact Region code without depending on map coordinates or a live AWS Region lookup.
- [x] Make Region list entries and nonzero scope counts select the matching dashboard filters while retaining other criteria.
- [x] Apply typed Region codes only on explicit submission, with local syntax validation and a visible applied value.
- [x] Reset queue pagination on location changes and clear location criteria through both clear controls.
- [x] Preserve applied location filters across open-review refreshes without losing drafts.
- [x] Cover complete aggregates, metadata independence, malformed/conflicting queries, older-only Regions, unplotted codes, and request consistency with synthetic checks.

Filters use stored resource location rather than event metadata or source-IP geography. Charts and map counts retain their 30-day UTC window; the queue can include older matches. Map counts describe the currently filtered window, and the location selector can reach scopes absent from those counts.

### 11. Complete source selection

- [x] Expose authenticated source choices from the full stored dataset, independent of queue pages, filters, and analytics windows.
- [x] Return distinct, sorted, selectable identifiers without finding content or counts.
- [x] Keep choices stable across filter changes and support a literal `all` source separately from All sources.
- [x] Refresh and retry the inventory independently without discarding criteria, queue position, or investigation drafts.
- [x] Retain known choices and the selected source during loading/failure, and handle expired sessions and superseded requests.
- [x] Reload source choices with dashboard refreshes, including open-review refreshes.
- [x] Cover later-page/older-only sources, empty inventories, invalid legacy identifiers, permissions, request consistency, and recovery with synthetic checks.

The inventory lists selectable sources across all stored findings. It does not predict counts for the current filters, so a selection can return empty results. Sources with older-only findings remain usable even when chart/map results are empty.

### 12. Controlled live pilot — deferred

Before the first AWS read, record explicit approval for the account and Region, permitted fields, temporary read-only role, database access list, retention window, and purge date. Compare an approved finding with the AWS console without copying identifiers or payloads into public materials. An empty analyzer is a valid result.

## Pilot acceptance

- [x] A bounded dry run reports aggregate counts and writes no findings.
- [x] Importing the same fixture twice creates no duplicates or unnecessary updates.
- [x] Replaying an older provider snapshot leaves newer provider data and row versions intact.
- [x] A provider update changes only provider-owned and application-derived data.
- [x] Analyst status, notes, resolution decisions, and audit history survive re-import.
- [x] Provider changes retain a paged history that survives alongside analyst activity.
- [x] A stale analyst save leaves current provider and analyst data intact; an explicit retry uses the refreshed version.
- [x] Unsaved review text survives in-place refreshes, and earlier requests cannot replace a later review.
- [x] Analysts can reach notes and activity beyond the first page, with full totals and retained drafts.
- [x] Retrying the same keyed note creates no duplicate note or analyst activity event.
- [x] Provider status can narrow queue and analytics results independently of analyst status.
- [x] An open investigation can refresh without discarding drafts or an unchanged pending note submission.
- [x] Explicit resource locations can narrow the queue and analytics, including Region codes without map coordinates.
- [x] Analysts can select sources absent from the current queue page and recover source choices independently of the review.
- [x] A viewer can read findings but receives a server-side denial when attempting to modify them.
- [x] Public examples and CI use synthetic data only.
- [x] Complete the [synthetic browser walkthrough](testing.md#browser-walkthrough-on-november-30-2026) for desktop and phone layouts, keyboard navigation, analyst writes, conflict recovery, and viewer reads.
- Live verification remains marked pending until an approved read actually occurs.

These checked items are covered by the synthetic [application regression suites](testing.md). They do not represent live AWS verification.
