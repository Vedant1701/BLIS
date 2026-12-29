# Phase 3 · Find a section and check its source

Run the API and website using [SETUP.md](../SETUP.md). An existing Phase 2 installation can use the same database and dependencies. Restart both services after updating. PostgreSQL loads the packaged index on API startup. No model downloads or external API keys are required.

## Try it

Open **AI legal assistant** as a citizen or **Legal research** as an advocate. Use fictional examples only.

| Search | What to check |
|---|---|
| `BNS 303` | One match with a short note and a link to PDF page 88 |
| `How do I file an FIR?` | BNSS section 173 appears first |
| `electronic evidence` | BSA section 63 appears first |
| `BSA 10` | The result points to the official page and explains that no note is available |
| `Section 63` | BLIS asks for an Act and shows no citation |
| `IPC 303` or `BNS 303(2)` | BLIS explains the coverage limit |

Select **Source information** to see the Act, edition, PDF page and any related matches. Some browsers download the PDF or ignore the page fragment. Use the displayed PDF page number in that case.

Refresh after a citizen search to check that the original result and citations remain visible. Earlier questions saved in Phase 2 can be submitted again to get a result. Advocate research clears on reload.

## Indexed India Code editions

The original three editions below are dated **6 October 2025**. [Phase 9](PHASE9.md#coverage-and-limitations) adds RTI and CPA. Later amendments are not tracked automatically.

| Act and official PDF | Sections |
|---|---:|
| [Bharatiya Nyaya Sanhita, 2023](https://indiacode.gov.in/server/api/core/bitstreams/8007a80e-259b-429d-9ca4-1a2f474b5000/content) (BNS) | 358 |
| [Bharatiya Nagarik Suraksha Sanhita, 2023](https://indiacode.gov.in/server/api/core/bitstreams/73f93470-5f6a-4f0f-bc23-1309e32b9554/content) (BNSS) | 531 |
| [Bharatiya Sakshya Adhiniyam, 2023](https://indiacode.gov.in/server/api/core/bitstreams/fa0f7526-d871-41f2-a644-2a42952211f5/content) (BSA) | 170 |

The [index](../blis-backend/corpus/index.json) stores section numbers, starting pages and heading keywords. The [notes](../blis-backend/corpus/notes.json) add search aliases and brief explanations for 36 selected sections. BLIS links to the official PDFs for the full wording. Read the whole provision and check exceptions, commencement and later changes before relying on a result. The notes have not undergone independent legal review.

## Retrieval and storage

- Exact references use a database lookup by index revision, Act and section number. Each result must agree with the packaged page reference before BLIS displays it.
- English topic searches use a PostgreSQL full-text index and rank shared keywords by how rare they are. A focused match on a note's subject terms increases its score. Up to three candidates appear. A keyword match may be irrelevant to a particular situation.
- If an administrator has already enabled pgvector in the public schema, restarting the API also populates `legal_vectors`. Cosine similarity between weighted keyword vectors then contributes to the ranking. The feature works with plain PostgreSQL too. Phase 4 adds [optional semantic embeddings](PHASE4.md).
- Authenticated citizens and advocates can send a JSON body such as `{"question":"BSA 63"}` to `POST /api/workspace/{role}/search` for a temporary lookup. The citizen assistant uses `POST /api/workspace/citizen/messages` to save the question and response together. Both routes use the existing session and request checks.
- Searches run locally. Opening an external PDF contacts India Code. Use fictional data and keep personal details out of questions.

## Maintaining the index

The [manifest](../blis-backend/corpus/sources.json) records each source URL, edition, section count and SHA-256 digest. The API derives the revision from the three packaged data files. Rebuilding the index is optional.

From `blis-backend`, with Poppler's `pdftotext` available, run `python build_index.py`. The builder checks PDF digests and section numbering before writing the index. If a PDF changes, review the edition, page locations, aliases and notes before accepting the new source. Update the displayed dates, counts and tests at the same time. Preserve earlier citation records.

Run the tests in [SETUP.md](../SETUP.md) on a disposable database. Review page anchors against the source PDFs separately. Software tests cannot determine whether a section applies to a case.
