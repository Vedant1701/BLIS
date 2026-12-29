# Phase 9 · Research and scanned documents

## Upgrade from Phase 8

1. Back up PostgreSQL and stop both app terminals with **Ctrl+C**. Keep the existing database service running.
2. Open the folder containing both BLIS projects in VS Code. If you cloned it, check `git rev-parse --show-toplevel` and `git remote get-url origin`. Continue with Git only if the root is that folder and the repository is [Vedant1701/BLIS](https://github.com/Vedant1701/BLIS). If Git points to the Windows user folder or another project, leave it untouched. Use a fresh clone in a new folder or extract the latest ZIP separately.
3. In a clean BLIS clone on `main`, use `git pull --ff-only origin main`. Preserve local changes first. For a new clone, run the following in PowerShell.

```powershell
git clone https://github.com/Vedant1701/BLIS.git "$HOME\BLIS-Development"
code "$HOME\BLIS-Development"
```

4. Run [dependency installation](../README.md#2-install-dependencies-once) including `npm.cmd ci` for the local OCR files. Reuse the same PostgreSQL database. API startup adds the new index alongside existing data.
5. If you used semantic search, [rebuild the index](PHASE4.md) before restarting. Phase 9 reads `passages-v2.npz`. The previous cache is ignored. With no new index the assistant shows **Section & keyword search**. For optional English source follow-ups also see [Phase 5](PHASE5.md).
6. [Start the API](../README.md#3-start-the-backend) and [website](../README.md#4-start-the-frontend), then reload the browser.

## Check a result

Open the Citizen assistant or Advocate research screen. Choose a **Reading guide**. A saved language preference in Settings supplies the initial selection.

| Try this | What to check |
|---|---|
| `RTI 6 vs RTI 7` | Two original section links, editions and reading notes appear together. |
| **Continue from RTI §7**, then **Next section** | Section 8 opens. Use **Clear context** to return to an unrestricted search. |
| `Section 8` after clearing | The assistant asks for an Act. The current context also clears on reload. |
| `ग्राहक तक्रार कशी करावी?` with मराठी | CPA §35, PDF page 21, with a Marathi reading note. |
| `आरटीआई धारा ६` with हिन्दी | RTI §6, PDF page 9, with a Hindi reading note. |
| **Download brief** | A text file contains the result's references, revision, guide and any highlighted extract. The search question, account details and chat history are omitted. |

Citizen history retains the original answer and citations. Advocate queries stay in the current workspace until cleared, reloaded or signed out. An older or unversioned citation carries a warning. Rerun that search before using it as context. **Source information** opens the full set of matches. Links point to the start of each section and a quote may appear on a later page.

## Coverage and limitations

| Act | Sections | Indexed edition |
|---|---:|---|
| Bharatiya Nyaya Sanhita (BNS) | 358 | 6 October 2025 |
| Bharatiya Nagarik Suraksha Sanhita (BNSS) | 531 | 6 October 2025 |
| Bharatiya Sakshya Adhiniyam (BSA) | 170 | 6 October 2025 |
| [Right to Information Act (RTI)](https://indiacode.gov.in/server/api/core/bitstreams/78f68a27-8902-4081-8d53-a3932264ca52/content) | 31 | 18 November 2025 |
| [Consumer Protection Act (CPA)](https://indiacode.gov.in/server/api/core/bitstreams/0fafbf84-a511-49f7-a923-9bc4f5c54e68/content) | 107 | 1 September 2026 |

All 1,197 numbered sections support exact lookups. The index has 36 English notes. A [controlled vocabulary](../blis-backend/guidance.py) recognizes Devanagari digits, selected phrases and Act names. There are 23 topics with Hindi and Marathi notes. Other sections direct the reader to the original English source. The interface, source extracts, semantic encoder and document category rules use English. These are educational reading aids and have not had independent legal or linguistic review.

The optional local MiniLM model ranks passages by meaning and keyword overlap, then checks up to 12 candidate sentences in the selected section. A highlighted span must appear in the cited extract and meet a similarity threshold. A lack of suitable evidence leaves the highlight blank. Qwen follow-ups operate on the primary section only. A relevant match cannot establish applicability to a real case.

## Read a printed scan

Use **Document analysis** or **Judgment summarization**. Select a JPEG or PNG, or select **Read scanned pages with OCR** for a PDF. Choose the printed language and start analysis. For PDFs, pages with selectable text use the existing reader. Up to 10 textless pages can be recognized per document. A page with a selectable header and an image beneath it may require a separate image of the body.

Tesseract.js loads its worker, WebAssembly and chosen language pack from this site when needed. The browser processes the file locally. Files are limited to 10 MB, 200 PDF pages and 750,000 extracted characters. Inspect the recognized text and confidence estimate, especially names, dates and amounts. Poor scans and handwriting can produce incorrect results. Use **Download OCR text** for recognized pages only. Clear the file when finished. Downloads remain on the device.

## Review editions

From the backend folder, run the following with the project environment.

```powershell
.\.venv\Scripts\python.exe prepare_search.py --check-sources
```

This compares all five pinned PDF downloads with [the manifest](../blis-backend/corpus/sources.json). A changed or unreachable file produces a nonzero exit. It never replaces any file. Treat even a successful check as a file comparison only. Independently check India Code and later notifications for newer editions or amendments at other URLs.

For a reviewed change, update the manifest in a separate branch. [Rebuild the locator index](PHASE3.md#maintaining-the-index), check changed pages, review notes and translations, and rebuild the semantic index in a clean cache. [Run the test suite](../SETUP.md#5-run-the-automated-tests) before merging. The admin review flags belong to the index revision. Marking a source reviewed records an audit event and leaves the source text unchanged.
