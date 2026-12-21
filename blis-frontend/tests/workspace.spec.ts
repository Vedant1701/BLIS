import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { navigation, type Role } from "../src/config/navigation";

const password = process.env.E2E_SECRET!;
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (
      msg.type() === "error" &&
      !msg.text().includes("Failed to load resource")
    )
      errors.push(msg.text());
  });
});
test.afterEach(() => expect(errors).toEqual([]));

async function register(page: Page) {
  const email = randomUUID() + "@example.test";
  await page.goto("/");
  await button(page, "Create a citizen account").click();
  await page.getByLabel("Full name").fill("Test Citizen");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await button(page, "Register").click();
  await expect(
    page.getByText("Account created. Sign in to continue."),
  ).toBeVisible();
  return email;
}
async function login(page: Page, email: string, role: Role = "citizen") {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await button(page, "Sign in").click();
  await expect(page).toHaveURL(new RegExp("/" + role + "/dashboard$"));
  await expect(page.locator(".welcome")).toBeVisible();
}
async function logout(page: Page) {
  await button(page, "My account").click();
  await button(page, "Sign out").click();
  await expect(
    page.getByRole("heading", { name: "Sign in to BLIS" }),
  ).toBeVisible();
}
async function citizen(page: Page) {
  const email = await register(page);
  await login(page, email);
  return email;
}
async function addCase(page: Page, title: string) {
  await page.goto("/citizen/cases");
  await page.getByLabel("New case title").fill(title);
  await button(page, "Add case").click();
  await expect(page.getByText(title, { exact: true })).toBeVisible();
}
test("registration, bad credentials, case persistence, logout and account separation", async ({
  page,
}) => {
  const email = await register(page);
  await page.getByLabel("Password").fill("incorrect-password");
  await button(page, "Sign in").click();
  await expect(page.locator("form").getByRole("alert")).toContainText(
    "incorrect",
  );
  await login(page, email);
  await addCase(page, "Fictional matter A");
  await page.reload();
  await expect(page.getByText("Fictional matter A")).toBeVisible();
  await page.goto("/admin/users");
  await expect(page).toHaveURL(/citizen\/dashboard$/);
  await expect(page.getByText("User management")).toHaveCount(0);
  await logout(page);
  await page.goto("/citizen/cases");
  await expect(button(page, "Sign in")).toBeVisible();
  await citizen(page);
  await page.goto("/citizen/cases");
  await expect(page.getByText("No activity", { exact: true })).toBeVisible();
  await logout(page);
  await login(page, email);
  await expect(page.getByText("Fictional matter A")).toBeVisible();
});
test("chat, evidence, reload and clear", async ({ page }) => {
  await citizen(page);
  await page.getByRole("link", { name: "Ask a legal question" }).click();
  await page
    .getByRole("textbox", { name: "Ask a legal question" })
    .fill("What is theft?");
  await button(page, "Send question").click();
  await expect(page.getByText("Topic match")).toBeVisible();
  await page.reload();
  await expect(page.getByText("What is theft?")).toBeVisible();
  await button(page, "Source information").click();
  await expect(page.getByRole("dialog")).toContainText(
    "Bharatiya Nyaya Sanhita",
  );
  await expect(
    page.getByRole("dialog").getByRole("link").first(),
  ).toHaveAttribute("href", /indiacode.gov.in.*#page=88$/);
  await button(page, "Close dialog").click();
  page.once("dialog", (d) => d.accept());
  await button(page, "New").click();
  await expect(page.getByText("How can BLIS help?")).toBeVisible();
  await page.reload();
  await expect(page.getByText("How can BLIS help?")).toBeVisible();
});
test("draft editing, TXT export, save, open and advocate filters", async ({
  page,
}) => {
  await citizen(page);
  await page.goto("/citizen/drafting");
  await page.getByLabel("Subject").fill("Sample complaint");
  await page.getByLabel("Background").fill("Fictional facts");
  await page.getByLabel("Requested outcome").fill("Written response");
  await button(page, "Generate sample outline").click();
  const draft = page.getByLabel("Editable draft preview");
  await expect(draft).toHaveValue(/PRELIMINARY SAMPLE/);
  await draft.fill("Edited outline");
  const file = page.waitForEvent("download");
  await button(page, "Download TXT").click();
  expect((await file).suggestedFilename()).toMatch(/\.txt$/);
  await button(page, "Save draft").click();
  await expect(page.getByText("Saved to your account")).toBeVisible();
  await page.goto("/citizen/cases");
  await page.getByText("Sample complaint").click();
  await expect(page.getByRole("dialog")).toContainText("Edited outline");
  await button(page, "Close dialog").click();
  await page.getByRole("link", { name: "Find an advocate" }).click();
  await page.getByLabel("City").selectOption("Pune");
  await expect(page.getByText("2 sample profiles")).toBeVisible();
  await page.getByLabel("Practice area").selectOption("Civil law");
  await expect(page.getByText("No matching profiles")).toBeVisible();
  await button(page, "Reset filters").click();
  await expect(page.getByText("4 sample profiles")).toBeVisible();
});
test("mobile navigation, preferences and history deletion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await citizen(page);
  await addCase(page, "To clear");
  await button(page, "Open navigation").click();
  await page.getByRole("link", { name: "Settings" }).click();
  const toggle = page.getByRole("switch");
  await toggle.click();
  await expect(toggle).toBeChecked();
  await page.getByLabel("Preferred language").selectOption("Marathi");
  await expect(page.getByLabel("Preferred language")).toHaveValue("Marathi");
  await page.reload();
  await expect(toggle).toBeChecked();
  await expect(page.getByLabel("Preferred language")).toHaveValue("Marathi");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  page.once("dialog", (d) => d.accept());
  await button(page, "Clear saved history").click();
  await expect(page.getByText("History cleared")).toBeVisible();
  await page.goto("/citizen/cases");
  await expect(page.getByText("No activity", { exact: true })).toBeVisible();
});
for (const role of ["citizen", "advocate", "admin"] as const) {
  test(
    role + " dashboard and all authorized navigation links",
    async ({ page }) => {
      if (role === "citizen") await citizen(page);
      else {
        await page.goto("/");
        await login(
          page,
          role + "-" + process.env.E2E_RUN + "@example.test",
          role,
        );
      }
      for (const item of navigation[role]) {
        await page
          .locator("nav")
          .getByRole("link", { name: item.label, exact: true })
          .click();
        await expect(page).toHaveURL("/" + role + "/" + item.id);
        await expect(
          page.locator("main").locator("h1,h2,h3").first(),
        ).toBeVisible();
        if (item.id === "profile") {
          await page.getByLabel("City").fill("Pune");
          await page.getByLabel("Profile summary").fill("Fictional practice");
          await button(page, "Save profile").click();
          await expect(page.getByText("Profile saved")).toBeVisible();
          await page.reload();
          await expect(page.getByLabel("Profile summary")).toHaveValue(
            "Fictional practice",
          );
        }
        if (
          [
            "users",
            "verification",
            "templates",
            "legal-sources",
            "audit-logs",
            "inquiries",
          ].includes(item.id)
        ) {
          await page.getByLabel("Filter records").fill("nothing matches");
          await expect(page.getByText("No matching records")).toBeVisible();
          await page.getByLabel("Filter records").fill("");
          await button(page, "View").first().click();
          await expect(page.getByRole("dialog")).toBeVisible();
          await button(page, "Close dialog").click();
        }
      }
      await logout(page);
    },
  );
}
test("research previews, rights, file validation and links", async ({
  page,
}) => {
  await citizen(page);
  await page.goto("/citizen/statutory-mapping");
  await page.getByLabel("Search legal research").fill("IPC");
  await button(page, "Search").click();
  await expect(page.getByText("Indian Penal Code (IPC)")).toBeVisible();
  for (const [query, target] of [
    ["IPC 420", "BNS §318"],
    ["IPC 498-A", "BNS §86"],
    ["BNS 303", "IPC §379"],
  ]) {
    await page.getByLabel("Search legal research").fill(query);
    await button(page, "Search").click();
    await expect(page.getByText(target, { exact: true })).toBeVisible();
  }
  await page.getByLabel("Search legal research").fill("BNS 999");
  await button(page, "Search").click();
  await expect(page.getByText(/No verified pair/)).toBeVisible();
  await page.goto("/citizen/precedents");
  await page.getByLabel("Search legal research").fill("Fictional topic");
  await button(page, "Search").click();
  await expect(page.getByText("Choose judgments to search")).toBeVisible();
  await page.getByLabel("Choose judgments").setInputFiles([
    {
      name: "one.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("The fictional case involved rental arrears."),
    },
    {
      name: "two.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("A claim for damages."),
    },
  ]);
  await expect(page.getByText("2 judgments loaded")).toBeVisible();
  await page.getByLabel("Search legal research").fill("rental arrears");
  await button(page, "Search").click();
  await expect(page.getByText("one.txt")).toBeVisible();
  await expect(page.getByText("two.txt")).not.toBeVisible();
  await button(page, "Clear files").click();
  await expect(page.getByText("one.txt")).not.toBeVisible();
  await page.goto("/citizen/rights");
  await page.getByText("Consumer awareness", { exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("Purchase records");
  await page.keyboard.press("Escape");
  for (const item of ["judgments", "documents"]) {
    await page.goto("/citizen/" + item);
    const file = page.getByLabel("Choose sample file");
    await file.setInputFiles({
      name: "sample.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "The applicant filed a fictional claim. The agreement must be paid within 10 days. The petition is dismissed.",
      ),
    });
    await expect(page.getByText(/Select a PDF/)).toBeVisible();
    const action =
      item === "judgments" ? "Summarize judgment" : "Analyze document";
    await expect(button(page, action)).toBeDisabled();
    await file.setInputFiles({
      name: "sample.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(
        "The applicant filed a fictional claim. The agreement must be paid within 10 days. The petition is dismissed.",
      ),
    });
    await button(page, action).click();
    await expect(page.locator(".document-output")).toContainText(
      item === "judgments" ? "petition is dismissed" : "paid within 10 days",
    );
    await expect(page.locator(".document-output")).toContainText("Paragraph 1");
    await button(page, "Clear file").click();
    await expect(page.locator(".document-output")).toHaveCount(0);
  }
  await page.goto("/citizen/unknown");
  await expect(page.getByText("Page not found")).toBeVisible();
});
test("failed save retains input and retry succeeds", async ({ page }) => {
  await citizen(page);
  await page.goto("/citizen/cases");
  const input = page.getByLabel("New case title");
  await input.fill("Keep my text");
  await page.route(
    "**/api/workspace/citizen/cases",
    (route) =>
      route.fulfill({ status: 503, json: { detail: "Please retry later." } }),
    { times: 1 },
  );
  await button(page, "Add case").click();
  await expect(page.getByText("Please retry later.")).toBeVisible();
  await expect(input).toHaveValue("Keep my text");
  await button(page, "Add case").click();
  await expect(page.getByText("Keep my text")).toBeVisible();
});
test("logout clears the other tab and revoked sessions stay closed", async ({
  page,
  context,
}) => {
  await citizen(page);
  await addCase(page, "Private sample");
  const tab = await context.newPage();
  await tab.goto("/citizen/cases");
  await expect(tab.getByText("Private sample")).toBeVisible();
  await logout(page);
  await expect(button(tab, "Sign in")).toBeVisible();
  await expect(tab.getByText("Private sample")).toHaveCount(0);
  await tab.close();
});
test("service failure at startup offers retry", async ({ page }) => {
  await page.route(
    "**/api/session",
    (r) => r.fulfill({ status: 503, json: { detail: "Please retry later." } }),
    { times: 1 },
  );
  await page.goto("/");
  await expect(page.getByText("Please retry later.")).toBeVisible();
  await button(page, "Retry").click();
  await expect(button(page, "Sign in")).toBeVisible();
});

test("exact section, ambiguous query and mobile citation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await citizen(page);
  await page.goto("/citizen/chat");
  await button(page, "BSA Section 63").click();
  await expect(page.getByText("BSA §63", { exact: true })).toBeVisible();
  await page
    .getByRole("textbox", { name: "Ask a legal question" })
    .fill("Section 63");
  await button(page, "Send question").click();
  await expect(page.getByText("No match", { exact: true })).toBeVisible();
  await expect(
    page.locator(".message-pair").last().getByRole("link"),
  ).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});
test("advocate research is transient", async ({ page }) => {
  await page.goto("/");
  await login(
    page,
    "advocate-" + process.env.E2E_RUN + "@example.test",
    "advocate",
  );
  await page.goto("/advocate/research");
  await button(page, "How do I file an FIR?").click();
  await expect(page.getByText("BNSS §173", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("How can BLIS help?")).toBeVisible();
});

test("semantic search preserves evidence after refresh", async ({ page }) => {
  test.skip(
    process.env.BLIS_TEST_SEMANTIC !== "1",
    "Requires the prepared index",
  );
  await citizen(page);
  await page.goto("/citizen/chat");
  await page
    .getByRole("textbox", { name: "Ask a legal question" })
    .fill("What happens if a witness cannot speak?");
  await button(page, "Send question").click();
  await expect(page.getByText("Semantic match", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("BSA §125", { exact: true })).toBeVisible();
  await button(page, "Source information").click();
  const extract = page.locator(".source-extract").first();
  await extract.locator("summary").click();
  await expect(extract.locator("blockquote")).toContainText("125.");
});

test("follow-up selects text from the requested section", async ({ page }) => {
  test.skip(
    process.env.BLIS_TEST_EVIDENCE !== "1",
    "Requires the local language model",
  );
  await citizen(page);
  await page.goto("/citizen/chat");
  await button(page, "What is theft?").click();
  await button(page, "Source information").click();
  await button(page, "Find supporting text").click();
  await expect(page.getByText("Selected extract · BNS §303")).toBeVisible({
    timeout: 30000,
  });
  await expect(page.locator(".follow-up blockquote")).toContainText(/theft/i);
  await page.locator("#follow-up").fill("What is the weather tomorrow?");
  await button(page, "Find supporting text").click();
  await expect(page.locator(".follow-up")).toContainText(
    "No clear supporting text",
  );
  await expect(page.locator(".follow-up blockquote")).toHaveCount(0);
});

test("read a PDF, round-trip an editable draft and reject malformed documents", async ({
  page,
}) => {
  await citizen(page);
  await page.goto("/citizen/drafting");
  await page.getByLabel("Subject").fill("Test & demo");
  await page.getByLabel("Background").fill("A contract");
  await page.getByLabel("Requested outcome").fill("Written response");
  await button(page, "Generate sample outline").click();
  await page
    .getByLabel("Editable draft preview")
    .fill(
      "The owner and tenant agree.\nPayment must arrive within 15 days.\nTermination requires notice & consent.",
    );
  const pending = page.waitForEvent("download");
  await button(page, "Download DOCX").click();
  const saved = await pending;
  const { readFile } = await import("node:fs/promises");
  const bytes = await readFile(await saved.path());
  const doc = await page.context().newPage();
  await doc.setContent("<p>The fictional petition is hereby dismissed.</p>");
  const pdf = await doc.pdf();
  await doc.close();
  await page.goto("/citizen/documents");
  let transmitted = false;
  page.on("request", (req) => {
    if (req.postDataBuffer()?.length) transmitted = true;
  });
  const input = page.getByLabel("Choose sample file");
  await input.setInputFiles({
    name: "draft.docx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: bytes,
  });
  await button(page, "Analyze document").click();
  await expect(page.locator(".document-output")).toContainText(
    "Termination requires notice & consent.",
  );
  await expect(page.locator(".document-output")).toContainText("Paragraph 2");
  await input.setInputFiles({
    name: "orders.pdf",
    mimeType: "application/pdf",
    buffer: pdf,
  });
  await button(page, "Analyze document").click();
  await expect(page.locator(".document-output")).toContainText(
    "petition is hereby dismissed",
    { timeout: 15000 },
  );
  await expect(page.locator(".document-output")).toContainText("Page 1");
  for (const name of ["broken.pdf", "broken.docx", "broken.txt"]) {
    await input.setInputFiles({
      name,
      mimeType: "application/octet-stream",
      buffer: Buffer.from([0, 0, 1]),
    });
    await button(page, "Analyze document").click();
    await expect(page.locator(".error-text")).toBeVisible();
    await expect(page.locator(".document-output")).toHaveCount(0);
  }
  expect(transmitted).toBeFalsy();
});
