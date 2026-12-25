import { test, expect } from "@playwright/test";

for (const bn of [false, true]) {
  test(bn ? "Bangla light workspace" : "English dark workspace", async ({ page }) => {
    test.setTimeout(200000);
    await page.addInitScript((bn) => {
      localStorage.setItem("jurisnova_language", bn ? "bn" : "en");
      localStorage.setItem("jurisnova_theme", bn ? "light" : "dark");
    }, bn);
    await page.goto("/dashboard");
    const intro = page.locator(".intro");
    await expect(intro).toBeVisible({ timeout: 15000 });
    await expect(intro.locator("video")).toHaveCSS("filter", /intro-palette/);
    if (process.env.VISUAL_CHECK) {
      await page.waitForTimeout(1300);
      await page.screenshot({ path: "../.review-env/intro-" + bn + ".png" });
    }
    if (await intro.isVisible()) await intro.click({ timeout: 3000 });
    await expect(intro).toHaveCount(0);
    for (const path of [
      "dashboard",
      "documents",
      "risks",
      "actions",
      "agents",
      "assistant",
      "audits",
      "budget",
      "citizen-insights",
      "compliance",
      "compliance/findings",
      "knowledge-graph",
      "mcp",
      "procurement",
      "projects",
      "regulatory",
      "remediation",
      "reports",
      "signals",
      "twin",
      "compliance/analyze",
      "settings",
      "login",
      "register",
    ]) {
      await page.goto("/" + path, { waitUntil: "networkidle" });
      await expect(page.locator("main,form").first()).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("lang", bn ? "bn" : "en");
      if (process.env.VISUAL_CHECK && ["dashboard", "documents", "login"].includes(path))
        await page.screenshot({ path: "../.review-env/" + path + "-" + bn + ".png" });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.evaluate(() => document.fonts.ready);
      // Responsive charts resize through ResizeObserver after the viewport changes.
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), {
          message: path,
          timeout: 3000,
        })
        .toBeLessThanOrEqual(1);
      await page.setViewportSize({ width: 1280, height: 720 });
    }
  });
}
