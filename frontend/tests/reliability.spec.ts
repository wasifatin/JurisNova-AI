import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("jurisnova_intro_seen", "true"));
});

test("all main screens render with the demo API", async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(page.url() + " " + e.message));
  page.on("response", (r) => {
    if (r.status() >= 400 && r.url().includes("/api/v1/")) errors.push(r.url() + " " + r.status());
  });
  for (const path of [
    "",
    "login",
    "register",
    "dashboard",
    "compliance",
    "compliance/analyze",
    "compliance/findings",
    "documents",
    "risks",
    "remediation",
    "agents",
    "regulatory",
    "assistant",
    "settings",
    "audits",
    "knowledge-graph",
    "actions",
    "projects",
    "budget",
    "procurement",
    "twin",
    "reports",
    "citizen-insights",
    "signals",
    "mcp",
  ]) {
    await page.goto("/" + path, { waitUntil: "networkidle" });
    expect((await page.locator("body").innerText()).length, path).toBeGreaterThan(30);
  }
  expect(errors).toEqual([]);
});

test("zero scores and empty risk counts survive rendering", async ({ page }) => {
  await page.route("**/dashboard/stats", async (route) => {
    const data = await (await route.fetch()).json();
    await route.fulfill({
      json: {
        ...data,
        overall_compliance_score: 0,
        open_compliance_findings: 0,
        risks_summary: { critical: 0, high: 0 },
        remediation_summary: { pending: 0 },
      },
    });
  });
  await page.goto("/dashboard");
  await expect(page.locator("main .text-3xl")).toHaveText(["0%", "0", "0", "0"]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: /EN.*বাংলা/ }).click();
  await expect(page.getByRole("heading", { name: /ড্যাশবোর্ড/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
});

test("failed upload keeps file available for retry", async ({ page }) => {
  await page.route("**/documents/upload", (route) =>
    route.fulfill({ status: 422, json: { detail: "No searchable text" } }),
  );
  await page.goto("/documents");
  const input = page.locator("input[type=file]");
  await input.setInputFiles({
    name: "blank-test.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(" "),
  });
  await page.getByRole("button", { name: "Ingest Document" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("No searchable text");
  await expect(input).toHaveValue(/blank-test.txt/);
  await expect(page.getByRole("heading", { name: "blank-test" })).toHaveCount(0);
});

test("no simulated investigation on API failure", async ({ page }) => {
  await page.route("**/compliance/investigate", (r) =>
    r.fulfill({ status: 500, json: { detail: "Investigation failed" } }),
  );
  await page.goto("/compliance/analyze");
  const run = page.getByRole("button", { name: /Execute Multi-Agent/ });
  await run.click();
  await expect(page.locator("main").getByRole("alert")).toContainText("Investigation failed");
  await expect(run).toBeEnabled();
  await expect(page.getByText(/Assessment ID/)).toHaveCount(0);
});

test("investigation, failed review, retry, PDF export", async ({ page }) => {
  await page.goto("/compliance/analyze");
  await page.getByRole("button", { name: /Execute Multi-Agent/ }).click();
  await expect(page.getByText(/Assessment ID/)).toBeVisible({ timeout: 25000 });

  await page.route("**/review", (r) => r.fulfill({ status: 500, json: { detail: "Review failed" } }), {
    times: 1,
  });
  const approve = page.getByRole("button", { name: "Approve Finding" }).first();
  await approve.click();
  const notes = page.getByLabel("Review notes");
  await notes.fill("Reviewed the cited evidence.");
  await page.getByRole("button", { name: "Save review" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("Review failed");
  await expect(page.getByText(/Saved review/)).toHaveCount(0);
  await page.getByText("Dismiss").click();
  await expect(notes).toHaveValue("Reviewed the cited evidence.");
  await page.getByRole("button", { name: "Save review" }).click();
  await expect(page.getByText(/Saved review/)).toBeVisible();
  await page.goto("/audits");
  const download = page.waitForEvent("download");
  await page.getByText("Export latest assessment").click();
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
});

test("successful background indexing and detail", async ({ page }) => {
  await page.goto("/documents");
  await page.locator("input[type=file]").setInputFiles({
    name: "harbor.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Harbor permits expire annually."),
  });
  await page.getByRole("button", { name: "Ingest Document" }).click();
  const row = page.getByRole("heading", { name: "Harbor", exact: true });
  await page.getByPlaceholder(/Filter policies/).fill("harbor.txt");
  await expect(row).toBeVisible();
  const card = page.getByRole("article").filter({ has: row });
  const response = page.waitForResponse(
    (r) => r.url().endsWith("/verify") && r.request().method() === "POST",
  );
  await card.getByRole("button", { name: "Verify Integrity" }).click();
  const checked = await (await response).json();
  expect(checked.verified).toBe(true);
  await expect(card.getByText("Stored · " + checked.sha256_hash)).toBeVisible();
  await expect(card.getByText("Recalculated · " + checked.sha256_hash)).toBeVisible();
  await expect(card.getByText(/does not establish legal authenticity/)).toBeVisible();
  if (process.env.VISUAL_CHECK) await card.screenshot({ path: "../.review-env/library-verify.png" });
  await page
    .getByRole("link", { name: /Inspect Chunks/ })
    .first()
    .click();
  await expect(page.getByText(/Harbor permits expire annually/).first()).toBeVisible();
  const check = page.waitForResponse((r) => r.url().endsWith("/verify") && r.request().method() === "POST");
  await page.getByRole("button", { name: "Verify file" }).click();
  expect((await check).ok()).toBeTruthy();
  await expect(page.getByText(/File matches the upload/)).toBeVisible();
});

test("offline dashboard and failed PDF export do not invent results", async ({ page }) => {
  await page.route("**/dashboard/stats", (route) => route.abort(), {
    times: 1,
  });
  await page.goto("/dashboard");
  await expect(page.getByText(/Dashboard unavailable/)).toBeVisible();
  await page.getByRole("button", { name: "Retry" }).click();
  await page.route("**/audits/export/pdf*", (route) =>
    route.fulfill({ status: 404, json: { detail: "No matching assessment" } }),
  );
  let downloaded = false;
  page.on("download", () => {
    downloaded = true;
  });
  await page.getByText("Export PDF Audit").click();
  await expect(page.locator("main").getByRole("alert")).toContainText("No matching assessment");
  expect(downloaded).toBe(false);
});

test("a rejected remediation write leaves the proposed task pending", async ({ page }) => {
  await page.goto("/remediation");
  await page.getByText("New Remediation Task").click();
  await page.getByPlaceholder(/Enforce Hardware/).fill("Test pending approval");
  await page.getByPlaceholder(/Specific technical/).fill("Check existing evidence");
  await page.getByRole("button", { name: "Submit for Review" }).click();
  await expect(page.getByText("Test pending approval")).toBeVisible();
  const approve = page.getByRole("button", { name: "Authorize Action" });
  const before = await approve.count();
  expect(before).toBeGreaterThan(0);
  await page.route("**/approve", (route) =>
    route.fulfill({ status: 422, json: { detail: "Action rejected" } }),
  );
  await approve.first().click();
  await expect(page.locator("main").getByRole("alert")).toContainText("Action rejected");
  await expect(approve).toHaveCount(before);
});

test("preview requests the selected assessment", async ({ page }) => {
  await page.goto("/audits");
  const response = page.waitForResponse((r) => r.url().includes("/audits/export/pdf?assessment_id="));
  await page.getByText("Preview Dossier").last().click();
  const pdf = await response;
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toContain("application/pdf");
  await expect(page.locator("dialog iframe")).toBeVisible();
});

test("demo sign-in is visible only for a demo backend", async ({ page }) => {
  await page.route(
    "**/api/v1/health",
    (route) => route.fulfill({ json: { status: "healthy", demo_mode: false } }),
    { times: 1 },
  );
  await page.goto("/login", { waitUntil: "networkidle" });
  await expect(page.locator("input[type=email]")).toHaveValue("");
  await expect(page.getByText(/Demo sign-in/)).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(/Demo sign-in/)).toBeVisible();
});

test("mobile navigation opens both signal list and record", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let resume!: () => void;
  const waitForMenu = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route("**/dashboard/stats", async (route) => {
    await waitForMenu;
    await route.continue();
  });
  await page.goto("/dashboard");
  await expect(page.getByText(/Demo · Includes synthetic data/)).toBeVisible();
  await page.getByTitle("Toggle Navigation Menu").click();
  await expect(page.getByTitle("Close Menu")).toBeVisible();
  resume();
  await expect(page.getByRole("heading", { name: "Executive Governance Dashboard" })).toBeVisible();
  await page.getByRole("link", { name: "Governance Signals" }).click();
  await page.locator('main a[href^="/signals/"]').first().click({ timeout: 7000 });
  await expect(page.locator("main")).toContainText("SIG-");
});

test("Bengali labels persist and form values remain stable", async ({ page }) => {
  await page.goto("/dashboard");
  await page.getByRole("button", { name: /EN.*বাংলা/ }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "bn");
  await page.goto("/documents");
  await expect(page.getByPlaceholder(/শিরোনাম/)).toBeVisible();
  await expect(page.locator('option[value="Internal Policy"]')).toHaveText("অভ্যন্তরীণ নীতি");
  await page.goto("/register");
  await page.locator("select").selectOption({ label: "নিরীক্ষক" });
  await expect(page.locator("select")).toHaveValue("Auditor");
});

test("local guide, language, theme and review example work without model calls", async ({ page }) => {
  let queries = 0;
  await page.route("**/assistant/chat", (route) => {
    queries++;
    return route.abort();
  });
  await page.goto("/");
  if (process.env.VISUAL_CHECK) await page.screenshot({ path: "../.review-env/landing.png" });
  await page.getByRole("button", { name: "Decision", exact: true }).click();
  await expect(page.getByText("Request confirmation")).toBeVisible();
  await page.getByRole("button", { name: "Switch theme" }).click();
  await expect(page.locator("html")).toHaveClass(/light/);
  await page.getByRole("button", { name: "Which files can I upload?" }).click();
  await expect(page.locator(".guide article")).toContainText("25 MB");
  await page.getByRole("button", { name: "বাংলা", exact: true }).click();
  await expect(page.locator(".guide article")).toContainText("২৫ এমবি");
  await page.setViewportSize({ width: 360, height: 800 });
  await page.evaluate(() => document.fonts.ready);
  if (process.env.VISUAL_CHECK) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: "../.review-env/landing-bn.png" });
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.goto("/assistant");
  await page.getByRole("button", { name: "এআই ব্যবহার করতে কি টাকা দিতে হবে?" }).click();
  await expect(page.locator(".guide article")).toContainText("ব্রাউজারেই চলে");
  await page.getByRole("button", { name: "নথি নিয়ে প্রশ্ন", exact: true }).click();
  await expect(page.getByPlaceholder(/নথি বা বিধি/)).toBeVisible();
  expect(queries).toBe(0);
});

test("section navigation preserves the sidebar and its scroll position", async ({ page }) => {
  let checks = 0;
  await page.route("**/api/v1/health", async (route) => {
    checks++;
    await route.continue();
  });
  await page.goto("/dashboard");
  const sidebar = page.locator("aside");
  await expect(sidebar.getByRole("link", { name: "Citizen Insights" })).toBeVisible();
  const original = await sidebar.elementHandle();
  const scroll = sidebar.locator(".overflow-y-auto");
  const top = await scroll.evaluate((el) => {
    el.scrollTop = 80;
    return el.scrollTop;
  });
  for (const name of ["Citizen Insights", "Governance Signals", "Projects & Delivery"]) {
    const link = sidebar.getByRole("link", { name });
    await link.click();
    await expect(link).toHaveAttribute("aria-current", "page");
    expect(await original?.evaluate((el) => el.isConnected)).toBe(true);
    expect(await scroll.evaluate((el) => el.scrollTop)).toBe(top);
  }
  expect(checks).toBe(1);
});

test("library distinguishes missing fingerprints, mismatches and network errors", async ({ page }) => {
  const hash = "a".repeat(64);
  const record = {
    title: "Case file",
    file_type: "txt",
    category: "Audit Evidence",
    status: "indexed",
    file_name: "case.txt",
  };
  await page.route("**/api/v1/documents", (route) =>
    route.fulfill({
      json: [
        { ...record, id: "old", title: "Legacy copy" },
        { ...record, id: "recent" },
      ],
    }),
  );
  let count = 0;
  await page.route("**/documents/*/verify", (route) =>
    route.request().url().endsWith("/old/verify")
      ? route.fulfill({
          json: { document_id: "old", sha256_hash: null, verified: false },
        })
      : ++count === 1
        ? route.fulfill({
            json: {
              document_id: "recent",
              verified: false,
              status: "INTEGRITY CHECK FAILED",
              sha256_hash: hash,
              recalculated_hash: "b".repeat(64),
              verified_at: "2026-12-25T12:00:00Z",
              reason: "Hashes differ",
              scope_notice: "Test notice",
            },
          })
        : route.fulfill({ status: 503, json: { detail: "Unavailable" } }),
  );
  await page.goto("/documents");
  const old = page.getByRole("article").filter({ hasText: "Legacy copy" });
  await old.getByRole("button", { name: "Verify Integrity" }).click();
  await expect(old).toContainText("no fingerprint");
  expect(count).toBe(0);
  const card = page.getByRole("article").filter({ hasText: "Case file" });
  const button = card.getByRole("button", { name: "Verify Integrity" });
  await button.click();
  await expect(card).toContainText("Hashes differ");
  await expect(card).not.toContainText("INTEGRITY VERIFIED");
  await page.getByRole("button", { name: /EN.*বাংলা/ }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(card).toContainText("যাচাই ব্যর্থ");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await card.getByRole("button", { name: "অখণ্ডতা যাচাই" }).click();
  await expect(card).toContainText("যাচাই করা যায়নি");
  await expect(card).not.toContainText("পুনর্গণিত");
});

test("guided review is read-only and distinguishes unrelated evidence", async ({ page }) => {
  await page.goto("/walkthrough");
  await expect(page.getByText("Policy evidence found")).toBeVisible();
  await expect(page.getByRole("blockquote")).toContainText("AES-256");
  await page.getByRole("button", { name: /notifying the ICO/ }).click();
  await expect(page.getByText("Insufficient evidence", { exact: true })).toBeVisible();
  await expect(page.getByRole("blockquote")).toHaveCount(0);
  await page.getByRole("button", { name: "Request supporting evidence" }).click();
  await expect(page.getByText(/Practice only/)).toBeVisible();
  await page.getByRole("button", { name: /EN.*বাংলা/ }).click();
  await expect(page.getByText("প্রমাণ অপর্যাপ্ত", { exact: true })).toBeVisible();
});

test("access history distinguishes the edited demo and retries failed requests", async ({ page }) => {
  await page.goto("/documents");
  const card = page.getByRole("article").filter({ hasText: "Demo - Access Log" });
  await card.getByRole("button", { name: "Verify Integrity" }).click();
  await expect(card).toContainText("Expected demo mismatch");
  await expect(card).toContainText("INTEGRITY CHECK FAILED");
  const login = await page.request.post("http://127.0.0.1:8000/api/v1/auth/login", {
    data: { email: "fatinwasi321@jurisnova.ai", password: "123456789" },
  });
  expect(login.ok()).toBeTruthy();
  await page.route(
    "**/audits/logs?*",
    (route) => route.fulfill({ status: 503, json: { detail: "Unavailable" } }),
    { times: 1 },
  );
  await page.goto("/audits");
  await expect(page.getByText(/Could not load activity/)).toBeVisible();
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  const rows = page.locator('[title="Inspect audit record"]');
  await expect(rows.first()).toContainText("LOGIN_SUCCESS");
  await page.getByRole("button", { name: "Integrity", exact: true }).click();
  await page.getByPlaceholder("Search this page").fill("Access-Log.txt");
  await expect(rows.first()).toContainText("EVIDENCE_INTEGRITY_FAILED");
  await expect(rows.first()).toContainText("Expected demo mismatch");
  await page.getByRole("button", { name: "Account access" }).click();
  await expect(rows.first()).toContainText("LOGIN_SUCCESS");
  await expect(rows.filter({ hasText: "EVIDENCE_INTEGRITY_FAILED" })).toHaveCount(0);
});
