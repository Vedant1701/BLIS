# Document and reference tools

Use Node.js 24. In `blis-frontend`, run `npm.cmd ci` after updating. Start the site with `npm.cmd run dev`. Both development and production builds copy the installed PDF.js worker to the local public folder. No remote document service or model is required.

## Try the tools

| Tool | What to do | What to check |
|---|---|---|
| Document drafting | Edit a fictional outline and select **Download DOCX**. | Reopen the file in Word or in Document analysis. |
| Document analysis | Select a PDF, DOCX or UTF-8 TXT file and choose **Analyze document**. | Inspect references for parties, duties and review clauses. |
| Judgment summary | Choose a judgment with selectable text. | Check the selected background, issue and decision passages against the original. |
| Precedent search | Choose up to ten judgments and enter a phrase. | Review the best matching page or paragraph from each file. |
| Statutory mapping | Search `IPC 420` or `BNS 303`. | Follow the NCRB link to inspect the individual subsections. |

Document processing uses the browser. There is no upload to the API. Clear the selection or leave the screen to discard it. Downloaded copies remain on the device. Drafts are stored in the account only when the user explicitly saves them.

The extractive summary uses English keyword rules. Headings, footnotes and quotations can affect classification. It cannot establish the binding part of a judgment. Local search covers selected files only. The app does not search all Indian court decisions. [Phase 9](PHASE9.md#read-a-printed-scan) adds OCR for document analysis and judgment summarization. Precedent search still requires selectable text. The reader limits files to 10 MB, 200 PDF pages and 750,000 characters. The combined judgment search limit is 25 MB.

## IPC and BNS index

[The NCRB Sankalan correspondence table](https://www.ncrb.mha.gov.in/uploads/SankalanPortal/SectionTableBNS.html) is the source for [the numeric pairs](../blis-frontend/src/features/legal-tools/correspondence.json). On 21 December 2026 both table directions yielded the same 530 distinct section pairs. Each pair records an IPC identifier and a BNS section number. The index omits new or deleted provisions with no counterpart, text-only explanations and subsection detail. Several rows may refer to the same section. A correspondence does not imply identical wording or applicability.

To refresh, compare both directions, verify the BNS number against the row target and review all changes before replacing the pairs. The source snapshot SHA-256 is `16d042717a7163f8cffaa6011a59e810d01fe54e66278e63ca59133112c7c853`.
