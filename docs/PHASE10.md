# Phase 10 · Legal research and private reading lists

A student can start with a topic, compare a constitutional article with an Act, inspect the original pages and save the references for later. Use fictional examples. BLIS is an educational aid. Check the official text, commencement, amendments and later court decisions before relying on an entry.

## Upgrade from Phase 9

1. Back up the existing database. Stop the frontend and API with **Ctrl+C**. Keep PostgreSQL running.
2. In VS Code open the existing BLIS clone. In PowerShell run the following from the project root.

```powershell
git rev-parse --show-toplevel
git remote get-url origin
git status --short --branch
```

3. Check that the top level is the project folder, the remote is [Vedant1701/BLIS](https://github.com/Vedant1701/BLIS) and the current branch is `main`. If the top level is your Windows user directory or the remote points elsewhere, open the correct clone before updating. Save any local edits separately. With a clean checkout run `git pull --ff-only origin main`.
4. [Start the API](../README.md#3-start-the-backend) with your current database URL and existing mail settings. If you already use Gmail, keep [SMTP mode](PHASE8.md#smtp-delivery). The console example in the README is for fictional accounts. Startup creates the reading list and registers seven additional documents for review.
5. [Start the frontend](../README.md#4-start-the-frontend) and refresh the browser. Existing accounts, roles, records and saved answers stay in place. Dependencies and the Phase 9 model cache are unchanged.

For a new installation start with the [Windows quick start](../README.md#quick-start).

## Try a five-minute demo

| Portal | Action | What to check |
|---|---|---|
| Citizen | Open **AI legal assistant** and choose `Article 21A vs RTE 3`. | Both citations show their edition. The links target PDF pages 42 and 6 respectively. |
| Citizen | Set **Reading guide** to Marathi and choose **RTE §32** under **Read next**. | A Marathi guide opens with the section link on page 15. |
| Citizen | Select **Explore sources**, filter to **Supreme Court**, search for `Puttaswamy` and open the decision. | Article 21 appears with a case number, order reference and PDF page 546. **Download brief** includes the decision and provision links. |
| Citizen | Select **Save citation**, reload and open **Saved**. Reopen Article 21, select **Continue from Article 21** and choose **Next article**. | The list retains Article 21. The next entry is 21A. Remove a saved item independently of chat history. |
| Advocate | Open **Legal research**, ask `मोफत वकील`, save LSA §12 and reload. | The search disappears. Only the selected reference remains in this advocate’s reading list. |
| Administrator | Open **Legal sources**, inspect the PDFs and look for `2024 INSC 813`. | The judgment opens at page 35. A review decision appears in the audit history. Mark a source reviewed only after checking it. |

**Explore sources** filters the 26 new guided topics and four decisions. Use **Ask** to look up any indexed provision directly. Try `Article 39A`, `अनुच्छेद २१`, `LSA 22C` or `Article 22 vs BNSS 47`. Use **Clear context** for a fresh search. Unsupported subsections, missing identifiers and incomplete comparisons should prompt clarification. A missing case link means that the collection has no linked case for that reference.

## Source coverage

| Collection | Edition | Indexed references |
|---|---|---:|
| [Phase 9 five Acts](PHASE9.md#coverage-and-limitations) | 2025–26 | 1,197 sections |
| [Constitution of India](https://www.legislative.gov.in/static/uploads/2025/08/b9a933fb88c0a5afba254256bc55a3f0.pdf) · COI | 10 September 2026 | 471 article identifiers |
| [Legal Services Authorities Act, 1987](https://indiacode.gov.in/server/api/core/bitstreams/b411dce1-4e3c-41ce-8d19-3fb1f2e735a3/content) · LSA | 1 July 2026 | 40 sections |
| [Right of Children to Free and Compulsory Education Act, 2009](https://indiacode.gov.in/server/api/core/bitstreams/af6cc026-4583-45b2-86db-4d3db5ef1d3f/content) · RTE | 1 September 2026 | 39 sections |

The **1,747** total counts links to starting pages. Lettered entries count separately. The Constitution index excludes 35 bracketed entries in the edition’s contents. Historical text can remain in the edition. For example, read the judicial note at Article 124A before interpreting Articles 124A–124C. This count does not establish how many provisions are currently in force.

| Selected Supreme Court decision | Linked topic | Location in the official PDF |
|---|---|---|
| K.S. Puttaswamy v. Union of India | Privacy | [Order 2(iii), p. 546](https://api.sci.gov.in/supremecourt/2012/35071/35071_2012_Judgement_24-Aug-2017.pdf#page=546) |
| Anuradha Bhasin v. Union of India | Expression online | [Paragraph 152(b–c), pp. 127–128](https://api.sci.gov.in/supremecourt/2019/28817/28817_2019_2_1501_19350_Judgement_10-Jan-2020.pdf#page=127) |
| Secretary, Ministry of Defence v. Babita Puniya | Equal opportunity | [Paragraphs 68–69, p. 52](https://api.sci.gov.in/supremecourt/2010/20695/20695_2010_8_1501_20635_Judgement_17-Feb-2020.pdf#page=52) |
| Suhas Chakma v. Union of India | Legal aid | [Paragraph 34(vi), p. 35](https://api.sci.gov.in/supremecourt/2020/19935/19935_2020_3_1501_56637_Judgement_23-Oct-2024.pdf#page=35) |

These are selected reading references. BLIS does not track later case treatment or provide a live court feed. The official PDF links require internet access. If a PDF viewer ignores a page link, enter the displayed page number in the viewer.

## Search and privacy

- The new index uses identifiers, heading keywords and 26 short English, Hindi and Marathi guides. The previous 23 Hindi and Marathi topics remain available. Case notes and the full interface are in English.
- Optional MiniLM search compares English questions against 12 fixed examples for the new topics. It requires a score of at least 0.64 and a lead of 0.08 when there are multiple candidates. These are retrieval thresholds. They do not measure legal accuracy. The [passage index](PHASE4.md) and [extract selection](PHASE5.md) still cover the earlier five Acts.
- Citizens retain chat history. Advocate searches are transient. Each saved item records the owner, source code, identifier, index version and save time. Saving a citation does not copy a question, uploaded document or draft into the list.
- Clearing chat preserves bookmarks. **Settings → Clear saved history** deletes the account’s citations, cases, drafts and chat. Shared inquiries and appointments stay in the inbox. Earlier results retain their original links. Search again to use the current version.

## Maintain the sources

From `blis-backend`, use the existing virtual environment. Only the second command needs Poppler’s `pdftotext` on PATH. Neither command changes the index.

```powershell
.\.venv\Scripts\python.exe prepare_search.py --check-sources
.\.venv\Scripts\python.exe build_authorities.py
```

The first command checks all 12 documents against recorded SHA-256 hashes. The second checks the seven [Phase 10 PDFs](../blis-backend/corpus/authorities.json), compares headings with the contents, checks judgment page markers and compares the generated index with [locators.json](../blis-backend/corpus/locators.json). For an offline repeat, pass `--folder` followed by a directory of PDFs named by manifest key, such as `COI.pdf` and `privacy.pdf`.

A changed download needs manual source review. Verify the publisher, edition, headings, omissions, judgment references and [guides](../blis-backend/corpus/readings.json). After updating the manifest and extraction rules as needed, use `build_authorities.py --write`, inspect the diff and [run the tests](../SETUP.md#5-run-the-automated-tests). Keep PDFs, credentials and model files outside Git. The administrator’s review flag records a decision for that document version. It does not change the content or certify currency.
