import { test, expect } from "@playwright/test";
import { randomBytes } from "node:crypto";

test("production registration, sign-in and external worker indexing", async ({ page }) => {
  const email = randomBytes(8).toString("hex") + "@example.com";
  const password = randomBytes(20).toString("hex");
  await page.addInitScript(() => sessionStorage.setItem("jurisnova_intro_seen", "true"));
  await page.goto("/documents");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText(/Demo sign-in/)).toHaveCount(0);
  await page.goto("/register");
  await page.locator("input[type=text]").first().fill("Release Tester");
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=text]").last().fill("Test Workspace");
  await page.locator("input[type=password]").fill(password);
  await page.locator("button[type=submit]").click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.evaluate(() => localStorage.clear());
  await page.goto("/login");
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("button[type=submit]").click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/documents");
  await page.locator("input[type=file]").setInputFiles({
    name: "release.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Review insurance annually."),
  });
  await page.getByRole("button", { name: "Ingest Document" }).click();
  await page.getByRole("link", { name: /Inspect Chunks/ }).click({ timeout: 20000 });
  await expect(page.getByText(/Review insurance annually/).first()).toBeVisible();
});
