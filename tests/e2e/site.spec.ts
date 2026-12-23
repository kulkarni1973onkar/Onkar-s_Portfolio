import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import content from "../../content/portfolio.json";

const PAGES = [
  "/",
  "/assistant",
  "/notes",
  "/notes/hybrid-search-bm25-and-vectors",
  "/notes/guarding-a-public-llm-endpoint",
  ...content.projects.map((p) => `/projects/${p.slug}`),
];

const consoleErrors = (page: Page) => {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
};

async function seriousViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

test("every page renders without console errors, axe violations or sideways scroll", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = consoleErrors(page);
  for (const path of PAGES) {
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      await expect(page.locator("h1")).toHaveCount(1);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} at ${width}px`).toBeLessThanOrEqual(0);
    }
    expect(await seriousViolations(page), path).toEqual([]);
  }
  expect(errors).toEqual([]);
});

test("internal links and anchors resolve", async ({ page, request }) => {
  const seen = new Set<string>();
  for (const path of PAGES) {
    await page.goto(path);
    for (const href of await page.locator('a[href^="/"]').evaluateAll((all) => all.map((a) => a.getAttribute("href")!)))
      seen.add(href);
  }
  for (const href of seen) {
    const [path, hash] = href.split("#");
    expect((await request.get(path || "/")).status(), href).toBe(200);
    if (hash) {
      await page.goto(path || "/");
      await expect(page.locator(`[id="${hash}"]`), href).toHaveCount(1);
    }
  }
});

test("unknown pages return a helpful 404, and the old index URL still works", async ({ page }) => {
  expect((await page.goto("/projects/nope"))?.status()).toBe(404);
  await expect(page.getByRole("link", { name: /home|portfolio/i }).first()).toBeVisible();
  await page.goto("/index.html");
  await expect(page).toHaveURL(/\/$/);
});

test("sends security headers, metadata and crawl files", async ({ request }) => {
  const home = await request.get("/");
  expect(home.headers()["content-security-policy"]).toContain("default-src 'self'");
  expect(home.headers()["x-content-type-options"]).toBe("nosniff");
  const html = await home.text();
  for (const marker of ['rel="canonical"', 'property="og:title"', 'name="twitter:card"', '"@type":"Person"', '"@type":"WebSite"'])
    expect(html).toContain(marker);
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/projects/clinical-document-assistant");
  expect(await (await request.get("/robots.txt")).text()).toContain("Sitemap:");
  expect((await request.get("/opengraph-image")).headers()["content-type"]).toContain("image/png");
});

test("resume download is reachable", async ({ page, request }) => {
  await page.goto("/");
  const href = await page.getByRole("link", { name: "Download resume" }).first().getAttribute("href");
  expect(href).toBe(content.profile.resumeUrl);
  const response = await request.get(href!);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-disposition"] ?? "").toContain("attachment");
});

test("mobile menu traps focus, closes on Escape and navigates", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Open menu" });
  await toggle.click();
  const menu = page.getByRole("navigation", { name: "Mobile" });
  await expect(menu.getByRole("link", { name: "Home" })).toBeFocused();
  for (let i = 0; i < 20; i++) await page.keyboard.press("Tab");
  expect(await page.evaluate(() => !!document.activeElement?.closest("header"))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open menu" })).toBeFocused();
  await page.getByRole("button", { name: "Open menu" }).click();
  await menu.getByRole("link", { name: "Projects" }).click();
  await expect(menu).toHaveCount(0);
  await expect(page.locator("#projects")).toBeInViewport();
});

test("contact form validates, then delivers without sending real email", async ({ page }) => {
  let relayed: Record<string, unknown> | undefined;
  await page.route("https://api.emailjs.com/**", (route) => {
    relayed = route.request().postDataJSON();
    return route.fulfill({ status: 200, body: "OK" });
  });
  await page.goto("/#contact");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await expect(page.getByLabel("Name")).toBeFocused();

  await page.getByLabel("Name").fill("Test Recruiter");
  await page.getByLabel("Email").fill("recruiter@example.com");
  await page.getByLabel("Subject").fill("Backend role");
  await page.getByLabel("Message").fill("An automated end-to-end test message.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("your message has been sent")).toBeVisible();
  // With no SMTP configured the server asks the browser to use the existing EmailJS service.
  if (relayed) expect(relayed).toMatchObject({ template_params: { from_email: "recruiter@example.com" } });
});

test.describe("assistant", () => {
  test.beforeEach(async ({ request }) => {
    const status = await (await request.get("/api/chat")).json();
    test.skip(!status.available, "No assistant backend is connected to this deployment.");
  });

  test("streams an answer with sources, keeps history and returns focus", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const errors = consoleErrors(page);
    await page.goto("/");
    const launcher = page.getByRole("button", { name: "Ask AI" });
    await launcher.click();
    const dialog = page.getByRole("dialog", { name: /AI Portfolio Assistant/ });
    await expect(dialog.getByRole("textbox")).toBeFocused();
    await dialog.getByRole("button", { name: "What is his Java and Spring Boot experience?" }).click();
    await expect(dialog.getByRole("button", { name: "Copy" })).toBeVisible();
    await expect(dialog.getByRole("list", { name: "Sources" }).getByRole("link").first()).toBeVisible();
    await dialog.getByRole("button", { name: "Copy" }).click();
    expect((await page.evaluate(() => navigator.clipboard.readText())).length).toBeGreaterThan(0);
    expect(await seriousViolations(page)).toEqual([]);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(launcher).toBeFocused();
    await page.reload();
    await launcher.click();
    await expect(dialog.getByText("What is his Java and Spring Boot experience?")).toBeVisible();
    await dialog.getByRole("button", { name: "Clear" }).click();
    await expect(dialog.getByRole("button", { name: "Copy" })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("declines questions it has no facts for", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 740 });
    await page.goto("/");
    await page.getByRole("button", { name: "Ask AI" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox").fill("Who is the president of France?");
    await dialog.getByRole("textbox").press("Enter");
    await expect(dialog.locator(".bubble.assistant").last()).toContainText("I don't have verified information about that.");
    const box = (await dialog.boundingBox())!;
    expect(box.width).toBeLessThanOrEqual(390);
  });
});
