# Agent API V1 contract

Base path: `/api/atlas/v1`. Requests use `Authorization: Bearer <access_token>`; do not send or share a browser cookie. The connection token is bound to the approved user and WorkBuddy harness. Every business request checks token expiry/revocation, scope and the current owner/member permission. The first release permits only `atlas.read` and `atlas.draft.create`, range `own`.

## Read operations

- `GET /workspace`: app identity, pending draft IDs and confirmation URLs, and the caller's assigned tasks including real IDs/status/results.
- `GET /customers?q=` / `GET /customers/:id`: authorized partner search and detail. Private contacts/notes are filtered in the service.
- `GET /opportunities?q=` / `GET /opportunities/:id`: authorized opportunity list and detail with independent stage (including `quoted`), contract/invoice/payment state, next actions and plan dates.
- `GET /projects?q=` / `GET /projects/:id`: authorized project list and detail with source opportunity association and authorized linked material URLs.
- `GET /tasks?view=personal|team`: personal assigned tasks or authorized team tasks. Re-query after a browser confirmation to read the actual task ID and after execution to read `status` and `result`.

## Draft operations

`POST /drafts` accepts `partner-atlas.draft.v1`, requires `atlas.draft.create`, and returns `id`, `status`, `revision`, `visibility: private`, and `formal_written: false`. Include a stable `request_key` on retry. Identical key/payload replays the same result; altered payload with the same key returns 409. Agent credentials cannot call either V1 or browser confirm endpoint; confirmation requires an interactive browser session.

Safe synthetic request (do not include real personal data in examples):

```json
{
  "schema": "partner-atlas.draft.v1",
  "request_key": "sample-req-0001",
  "customer": {"name": "虚构样例伙伴", "stage": "inquiry"},
  "followup": {"body": "虚构沟通纪要", "visibility": "team", "source": {"kind": "conversation", "label": "虚构会谈"}},
  "private_note": null,
  "todo": {"title": "核对虚构需求", "assignee_hint": "小林", "due_hint": "下周五", "due_at": null},
  "needs_confirmation": [
    {"field": "todo.assignee", "reason": "display_name_ambiguous", "raw": "小林"},
    {"field": "todo.due_at", "reason": "relative_date", "raw": "下周五"}
  ]
}
```

The browser editor displays each marker and raw content. It requires a valid partner, an active authorized collaborator, and an ISO date where relevant; it preserves unmodified source, scope, assignee, due date and association fields. PATCH includes `revision`; stale revisions return 409. Invalid marker removal returns 400. Browser confirm returns actual `customer_id`, `followup_id`, `source_id`, `private_note_id`, and `task_id` (null where not requested). Retry with the same confirmation key replays these IDs.

## Error meanings

- 400: malformed payload, invalid field, invalid collaborator or unresolved marker removal.
- 401: missing, expired or revoked bearer credential; reconnect only after checking user intent.
- 403: missing scope or Agent attempted a human-only confirmation.
- 404: object absent or not visible to this actor; do not infer hidden object existence.
- 409: revision conflict, idempotency key payload conflict, or unresolved draft confirmation.

Responses contain safe business fields only. Never include tokens, passwords, cookies, full private contact details or private notes in logs or examples. Workbench can open the returned `/app/draft/:id` confirmation URL within the star-map web app; it must not reuse its host session as a star-map cookie.
