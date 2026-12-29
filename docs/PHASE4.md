# Semantic search on Windows

BLIS can search the text of 1,197 sections by meaning as well as by heading. It uses a local English model. Without this optional setup, exact lookups and keyword search continue to work.

## Enable once

Complete [the basic setup](../README.md#quick-start) first. Stop the API with **Ctrl+C**. From the project root in PowerShell, run the following.

```powershell
cd blis-backend
.\.venv\Scripts\python.exe -m pip install -r requirements-search.txt
.\.venv\Scripts\python.exe prepare_search.py
```

The first run downloads five India Code PDFs and a model and tokenizer from Hugging Face. Allow a few minutes for CPU indexing. When the terminal reports 1,197 sections, [restart the API](../README.md#3-start-the-backend) from the project root. Existing accounts and cases stay in PostgreSQL.

In **AI legal assistant**, try “What happens if a witness cannot speak?” Look for a **Semantic match** and BSA §125. Open **Source information** and expand the heading to inspect the passage. An exact query such as `BNS 303` takes priority over similarity. Try `Section 63` to see the clarification prompt.

## What runs locally

- The builder checks the SHA-256 digests in [sources.json](../blis-backend/corpus/sources.json). It extracts numbered sections at their indexed PDF pages and omits schedules. It also indexes a small set of [example questions](../blis-backend/corpus/topics.json) for vocabulary that differs from the statutes.
- [MiniLM](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) embeds headings, example questions and overlapping text passages. The CPU encoder uses masked mean pooling and normalizes vectors to unit length.
- With plain PostgreSQL, the backend compares vectors in memory. With pgvector installed in the public schema, the API also stores 384-dimensional vectors in PostgreSQL and runs cosine search there. Both paths combine topic matches with the existing keyword ranking. Scores are ranking signals, not legal confidence estimates.
- Searches do not send questions to model providers. The local cache in `blis-backend/.blis-search/` stays out of Git. The existing citizen history saves results and excerpts. Advocate searches remain temporary.
- Extracts are partial and may include PDF formatting errors. Links point to the start of a section. Verify the complete provision, exceptions, commencement and later amendments before relying on it. See [indexed editions](PHASE9.md#coverage-and-limitations) for dates.

## Maintenance

Run `.\.venv\Scripts\python.exe prepare_search.py --check-sources` in the backend to compare live PDFs with the manifest. A digest match checks those files only. A changed edition needs review and a new section index. See [source maintenance](PHASE3.md#maintaining-the-index).

A stale or damaged index stops enhanced startup. To return to basic search, run `$env:BLIS_SEMANTIC = "0"` before starting the API. For a fresh rebuild, stop the API, rename the cache folder, then rerun the preparation command. Use a new terminal for automatic detection.

## Testing

Use the disposable database in [SETUP.md](../SETUP.md#5-run-the-automated-tests). The retrieval suite detects an installed index. To include the browser check, set `$env:BLIS_TEST_SEMANTIC = "1"` before running `npm.cmd test`. The offline CI suite skips optional model tests. The sample queries are regression checks and do not estimate general legal accuracy.
