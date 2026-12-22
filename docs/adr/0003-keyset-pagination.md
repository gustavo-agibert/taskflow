# 0003 – Keyset pagination

**Status:** accepted

## Context
The list scrolls infinitely while it changes: tasks get completed, created, reordered, or arrive live from another device. Offset cursors (graphql-ruby's default) skip or repeat rows when rows above the cursor change.

## Decision
- A custom `KeysetConnection`: each cursor holds the sort values of the last row seen, and the next page is "rows after that one" in the same order.
- Every sort ends with `id`, so the order is total.
- Pagination is forward-only (`first`/`after`), which is all infinite scroll needs.
- Manual reordering renumbers only the moved window, so cursors on unmoved rows stay valid.

## Consequences
- **Good:** no gaps or repeats while the list changes. There's a test for a reorder above the cursor, and an end-to-end check of 30 tasks across 2 pages.
- **Costs:** no "jump to page N" and no backward paging. Cursors depend on the sort, so each sort is cached as its own list.
