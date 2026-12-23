# Follow-up questions with local source checks

BLIS lets a signed-in citizen or advocate ask a follow-up about the first section in a result. A local Qwen language model selects a passage from that section. The API checks the selection and returns the original words. It never displays free-form model text as a statement of law.

## Windows setup

Complete the [semantic index](PHASE4.md) first. Stop the backend and run these commands from the project root in PowerShell.

```powershell
cd blis-backend
.\.venv\Scripts\python.exe evidence.py
```

Allow about 520 MB for the optional download. The installer checks both files against their pinned digests. Leave `.blis-search` out of Git. Restart the [backend and frontend](../README.md#3-start-the-backend) in fresh terminals and reload the website.

1. Search for `BNS 303` in **AI legal assistant**.
2. Open **Source information**. In **Ask about BNS §303**, enter “What is theft?” and click **Find supporting text**.
3. Compare the extract with the linked PDF. The first request loads the model and may take a few seconds.
4. Change the question to “What is the weather tomorrow?” The old extract should disappear and the app should report that it found no clear support.

Set `$env:BLIS_EVIDENCE = "0"` before starting the API to disable the model. Basic and semantic searches keep working without it.

## How it works

- The API checks the signed-in account, role, index revision and section page. It takes no source text or link from the browser.
- The local embedding model ranks passages within that section. The [Qwen2.5 0.5B Instruct ONNX model](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct) selects a numbered extract or abstains. The API permits only those choices and confirms the selected text is present in the retrieved passage.
- A single request uses the model at a time. Follow-ups run on the local backend and are not written to chat history. The original citizen search still follows the normal saving rules.
- The check establishes wording and source membership only. The passage may be incomplete, irrelevant, outdated or subject to exceptions. Check the complete Act. Use fictional questions and obtain independent professional review.

To include the model in the browser tests, set `$env:BLIS_TEST_EVIDENCE = "1"` and `$env:BLIS_TEST_SEMANTIC = "1"` before starting the [test suite](../SETUP.md#5-run-the-automated-tests).
