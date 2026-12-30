import { test, expect, type Page } from "@playwright/test";
import { readFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash, randomUUID } from "node:crypto";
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

function readCode(email: string) {
  const path = join(
    tmpdir(),
    "blis-mail-" + process.env.E2E_RUN,
    createHash("sha256").update(email).digest("hex"),
  );
  const value = readFileSync(path, "utf8");
  unlinkSync(path);
  return value;
}
async function enterCode(page: Page, email: string) {
  await button(page, "Send code").click();
  const field = page.getByLabel("Confirmation code");
  await expect(field).toBeVisible();
  await field.fill(readCode(email));
}
async function register(page: Page) {
  const email = randomUUID() + "@example.test";
  await page.goto("/");
  await button(page, "Create a citizen account").click();
  await page.getByLabel("Email").fill(email);
  await enterCode(page, email);
  await page.getByLabel("Full name").fill("Test Citizen");
  await page.getByLabel("Password").fill(password);
  await button(page, "Register").click();
  await expect(
    page.getByText("Account created. Sign in to continue."),
  ).toBeVisible();
  return email;
}
async function login(page: Page, email: string, role: Role = "citizen") {
  await button(
    page,
    { citizen: "Citizen", admin: "Administrator", advocate: "Advocate" }[role],
  ).click();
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
  await expect(page.getByLabel("City")).toHaveValue("");
  await expect(page.getByLabel("Practice area")).toHaveValue("");
  await page.getByLabel("Filter records").fill("No such inquiry");
  await expect(page.getByText("No matching records")).toBeVisible();
  await button(page, "Refresh directory").click();
  await expect(page.getByText("Records refreshed")).toBeVisible();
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
          if (
            ["users", "templates", "legal-sources"].includes(item.id) ||
            (await button(page, "View").count())
          ) {
            await button(page, "View").first().click();
            await expect(page.getByRole("dialog")).toBeVisible();
            await button(page, "Close dialog").click();
          } else {
            await expect(page.getByText("No matching records")).toBeVisible();
          }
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

async function evidenceShot(page: Page, name: string) {
  if (process.env.BLIS_QA_SHOTS) {
    const old = page.viewportSize()!;
    await page.setViewportSize({
      width: 1280,
      height: name === "citizen" ? 1210 : name === "advocate" ? 1070 : 760,
    });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
      path: process.env.BLIS_QA_SHOTS + "/" + name + ".png",
      animations: "disabled",
    });
    await page.setViewportSize(old);
  }
}
async function staff(page: Page, role: "advocate" | "admin") {
  await page.goto("/");
  await login(page, role + "-" + process.env.E2E_RUN + "@example.test", role);
}
const acceptDialog = (page: Page) =>
  page.once("dialog", async (d) => {
    await d.accept();
  });

for (const role of ["citizen", "advocate"] as const) {
  test(
    role + " case editing, hearing, rejected and confirmed deletion",
    async ({ page }) => {
      if (role === "citizen") await citizen(page);
      else await staff(page, role);
      await page.goto("/" + role + "/cases");
      await page.getByLabel("New case title").fill("Demo matter");
      await button(page, "Add case").click();
      await page.getByText("Demo matter", { exact: true }).click();
      await page.getByLabel("Case title", { exact: true }).fill("Housing file");
      await page.getByLabel("Hearing date").fill("2028-02-29");
      await page.getByLabel("Private case notes").fill("Sample record");
      await page.getByLabel("Case status").selectOption("On hold");
      await button(page, "Save changes").click();
      await expect(page.getByText("Case updated")).toBeVisible();
      await page.reload();
      await expect(page.getByText("On hold", { exact: true })).toBeVisible();
      await page.getByText("Housing file").click();
      await expect(page.getByLabel("Private case notes")).toHaveValue(
        "Sample record",
      );
      await expect(page.getByLabel("Hearing date")).toHaveValue("2028-02-29");
      await button(page, "Delete case").click();
      await expect(
        page.getByText("Housing file", { exact: true }),
      ).toBeVisible();
      acceptDialog(page);
      await button(page, "Delete case").click();
      await expect(page.getByText("Case deleted")).toBeVisible();
      await page.reload();
      await expect(
        page.getByText("No activity", { exact: true }),
      ).toBeVisible();
    },
  );
}
test("three portals share a reviewed listing, appointment and response while notes stay private", async ({
  page,
}) => {
  test.setTimeout(90000);
  page.setDefaultTimeout(12000);
  await staff(page, "advocate");
  await page.goto("/advocate/profile");
  const name = "Asha Rao " + process.env.E2E_RUN!.slice(0, 5);
  await page.getByLabel("Display name").fill(name);
  await page.getByLabel("City").fill("Pune");
  await page.getByLabel("Practice area").selectOption("Consumer law");
  await page
    .getByLabel("Profile summary")
    .fill("Fictional practice for consumer complaints and product disputes.");
  await button(page, "Save profile").click();
  await expect(page.getByText("Profile saved")).toBeVisible();
  await button(page, "Request review").click();
  await expect(page.getByText("Pending", { exact: true })).toBeVisible();
  await logout(page);
  await staff(page, "admin");
  await page.goto("/admin/verification");
  await page.getByLabel("Filter records").fill(name);
  await button(page, "View").click();
  await expect(page.getByRole("dialog")).toContainText("product disputes");
  await button(page, "Close dialog").click();
  acceptDialog(page);
  await button(page, "Approve").click();
  await expect(page.getByText("Approved", { exact: true })).toBeVisible();
  await evidenceShot(page, "admin");
  await page.goto("/admin/audit-logs");
  await expect(
    page.getByText("Listing approved", { exact: true }).first(),
  ).toBeVisible();
  await logout(page);
  const email = await citizen(page);
  await page.goto("/citizen/advocates");
  await page.getByLabel("City").selectOption("Pune");
  await page.getByLabel("Practice area").selectOption("Civil law");
  await expect(page.getByText(name)).toHaveCount(0);
  await button(page, "Reset filters").click();
  await page.getByLabel("Practice area").selectOption("Consumer law");
  const profile = page.locator("section.record").filter({ hasText: name });
  await profile.getByRole("button", { name: "New inquiry" }).click();
  const title = "Product warranty inquiry";
  await page.getByLabel("Inquiry subject").fill(title);
  await page.getByLabel("Appointment time").fill("2020-01-01T11:30");
  await button(page, "Send request").click();
  await expect(page.getByText("Choose a future time in India.")).toBeVisible();
  await expect(page.getByLabel("Inquiry subject")).toHaveValue(title);
  const day = new Date(Date.now() + 86400000 * 10).toISOString().slice(0, 10);
  await page.getByLabel("Appointment time").fill(day + "T11:30");
  await button(page, "Send request").click();
  await expect(page.getByText("Request sent")).toBeVisible();
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  await logout(page);
  await staff(page, "advocate");
  await button(page, "Notifications").click();
  await expect(page.getByRole("dialog")).toContainText(title);
  await button(page, "Close dialog").click();
  await page.goto("/advocate/inquiries");
  await button(page, "Accept").click();
  await expect(page.locator("section.record").getByRole("alert")).toContainText(
    "Enter a reply",
  );
  await page
    .getByLabel("Reply to citizen")
    .fill("Confirmed for the requested time.");
  await button(page, "Accept").click();
  await expect(page.getByText("Accepted", { exact: true })).toBeVisible();
  await page
    .getByRole("combobox", { name: "Client", exact: true })
    .selectOption({ index: 1 });
  await page.getByText("Private client notes").click();
  await page.getByLabel("Notes for this matter").fill("Private demo reminder");
  await button(page, "Save notes").click();
  await expect(page.getByText("Private notes saved")).toBeVisible();
  await page.reload();
  await page.getByText("Private client notes").click();
  await expect(page.getByLabel("Notes for this matter")).toHaveValue(
    "Private demo reminder",
  );
  await evidenceShot(page, "advocate");
  await page.setViewportSize({ width: 360, height: 800 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await page.setViewportSize({ width: 1280, height: 800 });
  await logout(page);
  await login(page, email);
  await page.goto("/citizen/advocates");
  await expect(
    page.getByText("Confirmed for the requested time."),
  ).toBeVisible();
  await expect(page.getByText(/11:30.*IST/)).toBeVisible();
  await expect(page.getByText("Private demo reminder")).toHaveCount(0);
  await evidenceShot(page, "citizen");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText("Accepted", { exact: true })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  acceptDialog(page);
  await button(page, "Cancel request").click();
  await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
});
test("admin hides and restores an outline, reviews an edition and checks audit history", async ({
  page,
}) => {
  await staff(page, "admin");
  await page.goto("/admin/templates");
  const item = page
    .locator(".directory-row")
    .filter({ hasText: "RTI application outline" });
  await item.getByRole("button", { name: "Hide" }).click();
  await expect(item.getByText("Hidden")).toBeVisible();
  await logout(page);
  await citizen(page);
  await page.goto("/citizen/drafting");
  await expect(page.getByLabel("Template")).toBeVisible();
  await expect(page.getByLabel("Template").locator("option")).toHaveCount(3);
  await expect(page.getByLabel("Template")).not.toContainText("RTI");
  await logout(page);
  await staff(page, "admin");
  await page.goto("/admin/templates");
  await item.getByRole("button", { name: "Show" }).click();
  await expect(item.getByText("Available")).toBeVisible();
  await page.goto("/admin/legal-sources");
  const filter = page.getByLabel("Filter records");
  await expect(page.locator(".directory-row")).toHaveCount(12);
  for (const [act, count] of [
    ["RTI", "31 sections"],
    ["CPA", "107 sections"],
    ["COI", "471 articles"],
    ["LSA", "40 sections"],
    ["RTE", "39 sections"],
  ]) {
    await filter.fill(act.toLowerCase());
    const row = page.locator(".directory-row");
    await expect(row).toHaveCount(1);
    await expect(row.getByText(act, { exact: true })).toBeVisible();
    await expect(row).toContainText(count);
  }
  await filter.clear();
  await expect(page.locator(".directory-row")).toHaveCount(12);
  const bsa = page.locator(".directory-row").filter({ hasText: "BSA" });
  await expect(bsa.getByText(/170 sections/)).toBeVisible();
  await bsa.getByRole("button", { name: "Mark reviewed" }).click();
  await expect(bsa.getByText("Reviewed", { exact: true })).toBeVisible();
  await bsa.getByRole("button", { name: "Reopen" }).click();
  await expect(bsa.getByText("To review")).toBeVisible();
  await page.goto("/admin/audit-logs");
  await page.getByLabel("Filter records").fill("Source reopened");
  await button(page, "View").first().click();
  await expect(page.getByRole("dialog")).toContainText("BSA");
});
test("administrator can suspend and restore a citizen in a mobile workspace", async ({
  page,
}) => {
  const email = await citizen(page);
  await logout(page);
  await staff(page, "admin");
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/admin/users");
  await page.getByLabel("Filter records").fill(email);
  acceptDialog(page);
  await button(page, "Disable").click();
  await expect(page.getByText("Disabled", { exact: true })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await page.reload();
  await page.getByLabel("Filter records").fill(email);
  await button(page, "Restore").click();
  await expect(page.getByText("Enabled", { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await logout(page);
  await login(page, email);
});

test("a second tab cannot overwrite case notes and keeps unsaved text", async ({
  page,
  context,
}) => {
  await citizen(page);
  await addCase(page, "Shared tab demo");
  const second = await context.newPage();
  second.on("pageerror", (e) => errors.push(e.message));
  await second.goto("/citizen/cases");
  for (const tab of [page, second])
    await tab.getByText("Shared tab demo", { exact: true }).click();
  await page.getByLabel("Private case notes").fill("Original update");
  await button(page, "Save changes").click();
  await expect(page.getByText("Case updated")).toBeVisible();
  await second.getByLabel("Private case notes").fill("Unsaved in tab two");
  await button(second, "Save changes").click();
  await expect(second.getByText(/record has changed/)).toBeVisible();
  await expect(second.getByLabel("Private case notes")).toHaveValue(
    "Unsaved in tab two",
  );
  await second.reload();
  await second.getByText("Shared tab demo", { exact: true }).click();
  await expect(second.getByLabel("Private case notes")).toHaveValue(
    "Original update",
  );
  await second.close();
});

test("an interrupted profile save keeps edits for a successful retry", async ({
  page,
}) => {
  await staff(page, "advocate");
  await page.goto("/advocate/profile");
  await page.getByLabel("City").fill("Nagpur");
  await page.getByLabel("Profile summary").fill("Fictional case handling");
  await page.route(
    "**/api/workspace/advocate/profile",
    (r) => r.abort("connectionreset"),
    { times: 1 },
  );
  await button(page, "Save profile").click();
  await expect(page.getByText(/Cannot reach BLIS/)).toBeVisible();
  await expect(page.getByLabel("City")).toHaveValue("Nagpur");
  await button(page, "Save profile").click();
  await expect(page.getByText("Profile saved")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("City")).toHaveValue("Nagpur");
  await expect(
    page.locator(".badge").filter({ hasText: "Private" }),
  ).toBeVisible();
});

test("advocate application requires approval and keeps directory private", async ({
  page,
}) => {
  const email = randomUUID() + "@example.test";
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/");
  await button(page, "Advocate").click();
  await button(page, "Apply for advocate access").click();
  await page.getByLabel("Email").fill(email);
  await enterCode(page, email);
  await page.getByLabel("Full name").fill("Applicant Test");
  await page.getByLabel("Bar Council enrolment number").fill("TEST/123");
  await page.getByLabel("City").fill("Pune");
  await page.getByLabel("Password").fill(password);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await button(page, "Submit application").click();
  await expect(page.getByText(/Application submitted/)).toBeVisible();
  await page.getByLabel("Password").fill(password);
  await button(page, "Sign in").click();
  await expect(page.locator("form").getByRole("alert")).toContainText(
    "pending",
  );
  await page.setViewportSize({ width: 1200, height: 820 });
  await staff(page, "admin");
  await page.goto("/admin/verification");
  await page.getByLabel("Filter records").fill(email);
  acceptDialog(page);
  await button(page, "Approve access").click();
  await expect(button(page, "Approve access")).toHaveCount(0);
  await logout(page);
  await login(page, email, "advocate");
  await page.goto("/advocate/profile");
  await expect(button(page, "Request review")).toBeVisible();
});

test("password recovery and saved profile name", async ({ page }) => {
  const email = await register(page);
  await button(page, "Forgot password?").click();
  await enterCode(page, email);
  await page.getByLabel("New password").fill(password + "new");
  await button(page, "Reset password").click();
  await expect(page.getByText(/its password has been reset/)).toBeVisible();
  await page.getByLabel("Password").fill(password + "new");
  await button(page, "Sign in").click();
  await expect(page.locator(".welcome")).toBeVisible();
  await page.goto("/citizen/settings");
  await page.getByLabel("Account name").fill("Changed Name");
  await button(page, "Save name").click();
  await expect(page.getByText("Name updated")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Account name")).toHaveValue("Changed Name");
  await expect(page.getByText(/Email verified/)).toBeVisible();
});

test("provisioned administrator verifies email in settings", async ({
  page,
}) => {
  await page.goto("/");
  await button(page, "Administrator").click();
  await expect(button(page, "Create a citizen account")).toHaveCount(0);
  await staff(page, "admin");
  await page.goto("/admin/settings");
  await button(page, "Send verification code").click();
  const field = page.getByLabel("Confirmation code");
  await expect(field).toBeVisible();
  await field.fill(readCode("admin-" + process.env.E2E_RUN + "@example.test"));
  await button(page, "Verify email").click();
  await expect(page.getByText(/· Email verified/)).toBeVisible();
});

test("Phase 9 compares sources, exports only the result and supports explicit context", async ({
  page,
}) => {
  await citizen(page);
  await page.goto("/citizen/chat");
  const ask = async (q: string) => {
    await page.getByRole("textbox", { name: "Ask a legal question" }).fill(q);
    await button(page, "Send question").click();
    await expect(page.getByText(q, { exact: true })).toBeVisible();
  };
  await ask("compare RTI 6 and RTI 7");
  await expect(page.locator(".law-compare .law-reference")).toHaveCount(2);
  const pending = page.waitForEvent("download");
  await button(page, "Download brief").click();
  const text = readFileSync(await (await pending).path(), "utf-8");
  expect(text).toContain("RTI §6");
  expect(text).toContain("RTI §7");
  expect(text).toContain("indiacode.gov.in");
  expect(text).not.toContain("compare RTI 6 and RTI 7");
  await button(page, "Continue from RTI §7").click();
  await button(page, "Next section").click();
  await expect(page.locator(".law-reference").last()).toContainText("RTI §8");
  await expect(page.locator(".research-scope")).toContainText("RTI §8");
  await button(page, "Next section").click();
  await expect(page.locator(".research-scope")).toContainText("RTI §9");
  await button(page, "Clear context").click();
  await ask("section 8");
  await expect(page.getByText("No match")).toBeVisible();
  await page.getByLabel("Reading guide").selectOption("Hindi");
  await ask("चोरी क्या है?");
  await expect(page.locator(".assistant-message p[lang=hi]")).toContainText(
    "चोरी",
  );
  await page.getByLabel("Reading guide").selectOption("Marathi");
  await ask("आरटीआय कलम ६");
  await page.reload();
  await expect(page.locator(".assistant-message p[lang=mr]")).toContainText(
    "माहिती",
  );
  await expect(page.locator(".research-scope")).toHaveCount(0);
});

test("Phase 9 reads an image and a scanned PDF on device without sending the file", async ({
  page,
}) => {
  test.setTimeout(120000);
  await citizen(page);
  await page.goto("/citizen/documents");
  const input = page.getByLabel("Choose sample file");
  await expect(input).toBeAttached();
  const printed = (text: string, native = false) =>
    page.evaluate(
      ({ text, native }) => {
        const c = document.createElement("canvas");
        c.width = native ? 960 : 1250;
        c.height = native ? 220 : 180;
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.fillStyle = "black";
        ctx.font = native ? "68px Noto Sans Devanagari" : "bold 52px Arial";
        ctx.fillText(text, native ? 50 : 40, native ? 130 : 105);
        return c.toDataURL();
      },
      { text, native },
    );
  const image = await printed("Payment must arrive within 15 days.");
  const doc = await page.context().newPage();
  await doc.setContent('<img style="width:100%" src="' + image + '"/>');
  const pdf = await doc.pdf();
  await doc.close();
  const sent: string[] = [];
  const origin = new URL(page.url()).origin;
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (
      r.postDataBuffer()?.length ||
      (url.protocol.startsWith("http") && url.origin !== origin)
    )
      sent.push(r.url());
  });
  for (const file of [
    {
      name: "scan.png",
      mimeType: "image/png",
      buffer: Buffer.from(image.split(",")[1], "base64"),
    },
    { name: "scan.pdf", mimeType: "application/pdf", buffer: pdf },
  ]) {
    await input.setInputFiles(file);
    if (file.name.endsWith("pdf"))
      await page.getByRole("checkbox", { name: /Read scanned pages/ }).check();
    await button(page, "Analyze document").click();
    await expect(page.locator(".source-extract .record-text")).toContainText(
      /Payment must arrive within 15 days/,
      { timeout: 35000 },
    );
    await expect(button(page, "Download OCR text")).toBeVisible();
  }
  // Requires the Noto Sans Devanagari font in the browser environment.
  if (process.env.BLIS_TEST_DEVANAGARI === "1") {
    for (const [lang, text] of [
      ["hin", "सूचना का अधिकार"],
      ["mar", "माहितीचा अधिकार"],
    ]) {
      const scan = await printed(text, true);
      await input.setInputFiles({
        name: lang + ".png",
        mimeType: "image/png",
        buffer: Buffer.from(scan.split(",")[1], "base64"),
      });
      await page.getByLabel("Printed language").selectOption(lang);
      await button(page, "Analyze document").click();
      await expect(page.locator(".source-extract .record-text")).toHaveText(
        text,
        { timeout: 25000 },
      );
    }
  }
  await input.setInputFiles({
    name: "corrupt.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("invalid"),
  });
  await button(page, "Analyze document").click();
  await expect(page.getByText("OCR needs a PNG or JPEG image.")).toBeVisible();
  await expect(button(page, "Download OCR text")).toHaveCount(0);
  expect(sent).toEqual([]);
});

test("Phase 10 links constitutional rights to judgments and keeps the reading list private", async ({
  page,
}) => {
  await citizen(page);
  await page.goto("/citizen/chat");
  await button(page, "Explore sources").click();
  await page.getByLabel("Source collection").selectOption("court");
  await expect(page.locator(".decision-link")).toHaveCount(4);
  await page.getByLabel("Search guided topics").fill("puttaswamy");
  await page.locator(".decision-link").click();
  await expect(page.locator(".judgment-card")).toContainText(
    "Order of the Court, 2(iii)",
  );
  await expect(page.locator(".judgment-card a")).toHaveAttribute(
    "href",
    /^https:\/\/api.sci.gov.in\/.*#page=546$/,
  );
  await expect(page.locator(".law-reference")).toContainText("Article 21");
  const ready = page.waitForEvent("download");
  await button(page, "Download brief").click();
  const content = readFileSync(await (await ready).path(), "utf8");
  expect(content).toContain("W.P. (C) 494/2012");
  expect(content).toContain("legislative.gov.in");
  await button(page, "Save citation").click();
  await expect(button(page, "Saved (1)")).toBeVisible();
  await page.reload();
  await button(page, "Saved (1)").click();
  await expect(page.locator(".library-row")).toContainText("Article 21");
  await page.locator(".library-row button").first().click();
  await expect(page.locator(".message-pair")).toHaveCount(2);
  await page
    .locator(".message-pair")
    .last()
    .getByRole("button", { name: "Continue from Article 21", exact: true })
    .click();
  await button(page, "Next article").click();
  await expect(page.locator(".research-scope")).toContainText("Article 21A");
  await button(page, "Saved (1)").click();
  await button(page, "Remove Article 21").click();
  await expect(button(page, "Saved (0)")).toBeVisible();
  await page.reload();
  await expect(button(page, "Saved (0)")).toBeVisible();
});

test("Phase 10 mobile article comparison and a linked statutory follow-up", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await citizen(page);
  await page.goto("/citizen/chat");
  await button(page, "Article 21A vs RTE 3").click();
  await expect(page.locator(".law-compare .law-reference")).toHaveCount(2);
  await expect(
    page.locator(".law-compare .law-reference").first(),
  ).toHaveAttribute("href", /legislative.gov.in.*#page=42$/);
  await expect(
    page.locator(".law-compare .law-reference").last(),
  ).toHaveAttribute("href", /indiacode.gov.in.*#page=6$/);
  await page.getByLabel("Reading guide").selectOption("Marathi");
  await button(page, "RTE §32").click();
  await expect(
    page.locator(".message-pair").last().locator("p[lang=mr]"),
  ).toContainText("तक्रार");
  await expect(
    page.locator(".message-pair").last().locator(".law-reference"),
  ).toContainText("RTE §32");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});

test("Phase 10 advocate can bookmark a provision without retaining search history", async ({
  page,
}) => {
  await staff(page, "advocate");
  await page.goto("/advocate/research");
  await page
    .getByRole("textbox", { name: "Ask a legal question" })
    .fill("मोफत वकील");
  await button(page, "Send question").click();
  await expect(page.locator(".law-reference")).toContainText("LSA §12");
  await button(page, "Save citation").click();
  await expect(button(page, "Saved (1)")).toBeVisible();
  await page.reload();
  await expect(page.getByText("How can BLIS help?")).toBeVisible();
  await button(page, "Saved (1)").click();
  await expect(page.locator(".library-row")).toContainText("LSA §12");
  await button(page, "Remove LSA §12").click();
  await expect(button(page, "Saved (0)")).toBeVisible();
  await logout(page);
  await staff(page, "admin");
  await page.goto("/admin/legal-sources");
  await expect(
    page.locator(".directory-row").filter({ hasText: "COI" }),
  ).toContainText("471 articles");
  const source = page
    .locator(".directory-row")
    .filter({ hasText: "2024 INSC 813" });
  await expect(source.getByRole("link")).toHaveAttribute(
    "href",
    /sci.gov.in.*#page=35$/,
  );
  await source.getByRole("button", { name: "Mark reviewed" }).click();
  await expect(source.getByText("Reviewed", { exact: true })).toBeVisible();
});
