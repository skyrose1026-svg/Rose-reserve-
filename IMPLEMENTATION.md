# Transaction entry and templates

React uses one date-ordered entries ledger per book. Opening and Income credit Unallocated (empty account ID). Income can reduce an expected payment and inherits its project. Expense debits a pool and can settle a bill occurrence. Skip advances a bill without spending. Refund links to Income or Expense and reverses cash in the chosen pool. Projects and reminders carry no cash.

Cash is integer cents. Total is the sum of pools. Move and Preset redistribute it. Presets snapshot largest-remainder splits at basis-point rates and allow at most one linked allocation per income. Fund transfers to a savings envelope and reserves money for a goal. Release removes the reservation. Free cash excludes reservations. Holdings start with basis only. Buy and Sell use Decimal quantities and prices (up to 12 digits each side), round gross to cents, apply fees and track average basis. Manual valuations stay separate from cash.

IndexedDB rose-reserve v1 stores {rev,s} in books keyed by personal/demo (0/1). Settings exports s as JSON before replacement. CSV covers activity only. Keep the database layout and revision-checked atomic replacement. State v2 adds templates and optional transaction metadata. Reading or importing v1 adds an empty template list in memory. The next successful write persists v2. Validate links and IDs before committing. Templates never enter calculations. Recent suggestions come from ordinary saved entries only.

Preserve the original book on validation failure. For a shortfall adjust the proposed entry or add a real transfer, release or missing opening balance via Add funding correction. For invalid backup links repair IDs in a copy using the original records and retry Restore JSON. Never synthesize balancing entries.

Run npm run lint, npm run typecheck, npm test and npm run build. Run npm run browser against npm run dev on 127.0.0.1:5173 for entry, restore, reload, error, keyboard and viewport checks.

## Phase 2

The existing book has a savings flag but no explicit bill or investment envelope classification. Version 3 adds optional envelope purpose and Ready to Spend opt-in, plus monthly spending trackers. Upgrade v1 through v2 in memory. Upgrade v2 with no trackers and no selected envelopes. Never infer reservations from reminders, names or previous trades. Mark dedicated envelopes in Edit envelopes. Eligibility requires active ordinary non-savings status. Cash and selections span all dates. Goal designations are a subset of savings and priced securities stay outside cash.

Trackers match trimmed, case-insensitive category, merchant or individual comma-separated tag values. Use each event's own reporting month and the original expense for refund matching. Compare net spending to positive thresholds only. Trackers and preferences are part of the validated atomic JSON book and never post entries.

## Phase 3

Version 4 adds optional goal archive status and three unique achievement IDs. Read v3 with no backup award. Recognize allocations and completed goals evidenced by the current ledger silently. Prior exports and completions no longer evident in the data cannot be inferred. JSON generation counts when the browser download is requested successfully. Storage outside this browser cannot be verified. Keep design selection, earnings rules and unlock flags independent of achievements.

An archived goal retains its designation until explicitly released. Ignore stale or archived dashboard selections without removing funding history. Preview funding with the same evaluator used to commit the book. One Fund entry covers both transfer and designation. Plan in local calendar months from today through the deadline, rounding remaining cents up per month.

## Phase 4

State v5 adds optional subscription metadata to bills and a unique list of completed local Mondays. Existing v4 books start with no completions. Keep occurrence identity as bill UUID plus the original scheduled date. A linked Expense or Skip settles that date once. Future reminder edits leave those entries unchanged. A preferred envelope only preselects the payment form. Clear or change the preference before archiving the envelope.

Weekly activity uses Monday through Sunday. The next seven days include today and the following six dates. Expenses without a category use the explicit Uncategorized label for later review. Show outstanding issues independently of completion. Reviews use local calendar dates and the ledger report, with refunds dated when recorded and attributed to the original category. Compare elapsed days for the current month, capped by the previous month's length. No recorded activity means no inferred comparison.

## Phase 5

Pricing is manual USD with an as-of date. The existing app has no remote quote provider, exchange feed or provider IDs. Market Explorer searches local instruments. Keep each asset UUID as the stable key for trades, notes and watchlist references. Optional exchange distinguishes identical symbols. Classifications come from manual input only. Unclassified priced positions contribute to Unknown.

State v6 adds ordered watchlist memberships, named groups and optional instrument research. Migrate every v5 security to Watching in Ungrouped in existing order. Removing a membership keeps its instrument and journal. Deleting a group moves memberships to Ungrouped atomically. JSON includes research and validates HTTP(S) sources.

Net external contributions measure tracked cash crossing into the portfolio since tracking began. Add purchases including fees and subtract sale receipts after fees. Opening positions carry their recorded basis without a tracked cash flow. Average-cost accounting, earnings and cash postings are unchanged. Compute gains using unrounded Decimal basis before cent display. Realized gains include closed positions. Market value, unrealized gain and concentration cover open positions with recorded prices only. Weight by their combined rounded market values. Omit weights if that total is zero.

## Phase 6

See PROVIDER-AUDIT.md for official sources and capability limits. No existing remote provider or credential-holding server was found. Keep manual tracking operational. Market panels show disconnected data gaps with explicit ETF proxy labels. Network request utilities are mock-tested infrastructure only and are never connected to the rendered application. No secrets or market fixtures enter personal backups. Financial schema remains v6.


## Investment phase status

Dividend entry and performance analysis are incomplete and must remain unavailable in the UI and in imported backups. The current schema draft recognizes Dividend records but the end-to-end edit/delete/report flow is unfinished. Validation now rejects such records until that workflow is complete. No historical price or benchmark series exists. Do not show historical valuation or returns. Existing manual prices support current valuation only. Corporate actions cannot be processed.

Return policy proposed for a future implementation: securities-only boundary; time-weighted return; dated external contributions treated as flows; transaction fees included in purchase cost and sale proceeds; dividends counted net of withholding; withholding reduces return; use unadjusted prices when dividends are separate. Adjusted-price series must not be combined with separate dividends. Historical prices, dated holdings, cash-flow timing and compatible benchmark data are prerequisites before returns can be calculated.

## Product simplification phase

Overview focuses on recorded cash and the transaction workflow. Planning contains envelopes, goals, spending trackers, bills and reviews. Business contains projects and expected payments. Portfolio contains manual securities, holdings and trades. The existing book and revision checks remain the source of truth. Legacy watchlists, journals, designs, achievements and check-ins remain in the JSON book. Exporting JSON does not write a new revision.

Ordinary expense entry defaults to Unallocated and saves blank categories as Uncategorized. Envelope shortfalls still require an explicit correction. Movement between envelopes does not change total cash. Fund preview uses the same submitted values as Save.

Version 5 books migrate through version 6 before adding the version 7 corporate-actions list. Saved books containing unsupported dividends open in recovery, where the original book can be exported and a compatible backup can be restored. Recovery displays no computed balance for an unsupported book.

## Everyday tracking and optional Planning

The empty envelope ID still means Unallocated. A new expense uses it when no budget envelope is chosen, regardless of category. The expense reduces both Unallocated and recorded cash. If cash was already assigned, Unallocated can become negative while total cash remains nonnegative. The magnitude of that deficit is the amount by which envelope assignments exceed recorded cash. The evaluator allows that deficit only up to recorded unassigned expense debits. It still validates named envelope balances, goal designations within their envelopes, and all existing links. Refunds continue to post to their own selected pool, so reassigning an expense leaves its linked refunds in place.

Ready to Spend is unavailable during an imbalance. Planning labels envelope figures as assignments and flags any goal designations exceeding recorded cash. To resolve the deficit, move undesignated money back to Unallocated or edit the existing expense to assign it to an envelope. A release frees a goal designation inside the same envelope, after which a move can return the amount to Unallocated. Saving an allocation cannot worsen the shortfall. Saving an increased designation cannot enlarge a gap between designated money and recorded cash. Ordinary tracking can continue as long as total recorded cash covers it.

The same version 7 records and IndexedDB revision checks cover quick entry, edits, templates, bill payments, receipts, and backup restore. No schema migration or ledger rewrite was needed.
