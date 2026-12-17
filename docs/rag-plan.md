# Retrieval (RAG) plan

Status: **designed, not built.** No embeddings are computed or stored yet. This note fixes the
shape now so that agents and a Postgres back end can be added later without schema changes.

## What gets retrieved

| Unit                    | Where it lives today                       | Text used                                           |
| ----------------------- | ------------------------------------------ | --------------------------------------------------- |
| Event, figure, document | `data/events.json`, `figures`, `documents` | `title`/`name` + `summary` (EN and AR), then `body` |
| Source passage (chunk)  | `source_chunks` (not populated)            | `chunk_text`, with `locator` into the source        |
| Polity, country period  | `data/polities.json`, `country_periods`    | `name` (+ `summary` for country periods)            |

Every record already has `summary.en`, `summary.ar` and a nullable `body`: the summary is the
first retrieval chunk; `body` (longer prose, written or reviewed later) is split into further chunks.

## `source_chunks` table (schema: `sourceChunk` in `lib/data/schema.ts`)

| Column                                                                    | Type           | Notes                                                                       |
| ------------------------------------------------------------------------- | -------------- | --------------------------------------------------------------------------- |
| `id`                                                                      | slug           | `<source_id>-<n>`                                                           |
| `source_id`                                                               | slug → sources | Every chunk belongs to a cited source                                       |
| `chunk_text`                                                              | text           | ~300–500 tokens, split on paragraph/verse/milestone boundaries              |
| `lang`                                                                    | `en` \| `ar`   | Arabic and English are chunked and embedded separately                      |
| `locator`                                                                 | text           | Page (`p. 214`), OpenITI milestone (`ms0042`), Qur'an reference (`2:30-38`) |
| `created_by`, `agent_model`, `verified_by`, `review_status`, `updated_at` | provenance     | Same rules as every other table                                             |

Postgres later: `embedding vector(<dims>)` and `model text` columns are **added** to this table
(and to a `record_embeddings(table, id, field, lang, embedding, model)` table for summaries/bodies);
existing columns do not change. An HNSW index on `embedding`, plus `lang` and `source_id` filters.

**Qur'an:** no Qur'an text is ever stored, so there are no Qur'an chunks. A retrieval hit on a
sacred-lane entry returns its references (`quran_refs`), and the UI fetches the text from the
trusted API with credit.

**Licences:** only chunk sources whose licence allows it (e.g. OpenITI texts are CC BY-NC-SA:
non-commercial; check before chunking). The licence comes from `sources.license`.

## Answering

1. Embed the question in its language; search `source_chunks` and record embeddings in that language
   first, then the other (Arabic questions about Arabic sources are common).
2. Filter by time: records carry `when`/`born`/`died`/`valid`, so the retriever can restrict to the
   moment on the timeline.
3. Only `approved` religious records, and never `rejected` ones (the same gate as `StaticJsonSource`).
4. Every answer cites `source_ids` and `locator`s; with nothing retrieved the answer is `[NO DATA]`.

## Agents writing data

Agents propose records exactly as the bootstrap scripts do today: `created_by: "agent"`,
`agent_model`, `review_status: "draft"`, `certainty`, at least one `source_ids` entry, and
`ar_reviewed: false` on every Arabic string. `npm run validate:data` gates them; a person sets
`verified_by` and moves them to `verified`/`approved`.
