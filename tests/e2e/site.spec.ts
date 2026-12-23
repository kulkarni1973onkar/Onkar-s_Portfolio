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

/** Loads a page and waits until its scripts have taken over, so early clicks and keys are not lost. */
async function visit(page: Page, path: string) {
  await page.goto(path);
  await page.waitForFunction(() => (window as unknown as { __fx?: boolean }).__fx === true);
}

const setTheme = (page: Page, theme: "light" | "dark") =>
  page.evaluate((value) => {
    document.documentElement.dataset.theme = value;
  }, theme);

test("every page renders without console errors, axe violations or sideways scroll", async ({ page }) => {
  test.setTimeout(420_000);
  const errors = consoleErrors(page);
  for (const path of PAGES) {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      await expect(page.locator("h1")).toHaveCount(1);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} at ${width}px`).toBeLessThanOrEqual(0);
    }
    // With motion reduced nothing waits to be scrolled into view, so axe can read every colour.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    for (const theme of ["light", "dark"] as const) {
      await setTheme(page, theme);
      expect(await seriousViolations(page), `${path} in the ${theme} theme`).toEqual([]);
    }
  }
  expect(errors).toEqual([]);
});

test("content appears as it scrolls into view, and at once when motion is reduced", async ({ page }) => {
  await visit(page, "/");
  const card = page.locator("#projects .project-card").first();
  await expect(card).toHaveAttribute("data-reveal");
  await expect(card).not.toHaveAttribute("data-shown");
  await card.scrollIntoViewIfNeeded();
  await expect(card).toHaveAttribute("data-shown", "");
  await expect(card).toHaveCSS("opacity", "1");
  // The headline figures count up to the published values and stop there.
  await page.locator(".stats").scrollIntoViewIfNeeded();
  await expect(page.locator(".stat-value")).toHaveText(content.highlights.map((h) => h.value));

  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(page, "/");
  await expect(page.locator("#contact form")).toHaveCSS("opacity", "1");
  await expect(page.locator(".stat-value")).toHaveText(content.highlights.map((h) => h.value));
});

test("theme follows the system, switches on request and is remembered", async ({ page }) => {
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
  await page.emulateMedia({ colorScheme: "dark" });
  await visit(page, "/");
  expect(await theme()).toBe("dark");
  await page.emulateMedia({ colorScheme: "light" });
  await visit(page, "/");
  expect(await theme()).toBe("light");

  await page.getByRole("button", { name: "Switch between light and dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await visit(page, "/notes");
  expect(await theme()).toBe("dark");
  await page.getByRole("button", { name: "Switch between light and dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  expect(await theme()).toBe("light");
});

test("command menu opens from the keyboard, filters, navigates and returns focus", async ({ page }) => {
  const errors = consoleErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(page, "/");
  const menu = page.getByRole("dialog", { name: "Command menu" });
  const search = menu.getByRole("combobox");

  await page.keyboard.press("Control+k");
  await expect(search).toBeFocused();
  expect(await seriousViolations(page)).toEqual([]);
  const first = await search.getAttribute("aria-activedescendant");
  await page.keyboard.press("ArrowDown");
  expect(await search.getAttribute("aria-activedescendant")).not.toBe(first);
  await page.keyboard.press("Control+k");
  await expect(menu).toHaveCount(0);

  const trigger = page.getByRole("button", { name: "Search the site" });
  await trigger.click();
  await search.fill("zzzz");
  await expect(menu.getByRole("option")).toHaveCount(1);
  await search.fill("smart tax");
  await expect(menu.getByRole("option").first()).toContainText("Smart Tax Filing Portal");
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(trigger).toBeFocused();

  await trigger.click();
  await search.fill("clinical");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/projects\/clinical-document-assistant$/);
  await expect(menu).toHaveCount(0);

  await page.keyboard.press("Control+k");
  await search.fill("education");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/#education$/);
  await expect(page.locator("#education")).toBeInViewport();
  expect(errors).toEqual([]);
});

test("email address can be copied from the contact section", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await visit(page, "/#contact");
  await page.getByRole("button", { name: /Copy email address/ }).click();
  await expect(page.getByRole("button", { name: "Copied email address" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(content.profile.email);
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
  await visit(page, "/");
  const href = await page.getByRole("link", { name: "Download resume" }).first().getAttribute("href");
  expect(href).toBe(content.profile.resumeUrl);
  const response = await request.get(href!);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-disposition"] ?? "").toContain("attachment");
});

test("mobile menu traps focus, closes on Escape and navigates", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await visit(page, "/");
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
  await visit(page, "/#contact");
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
    await visit(page, "/");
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

  test("takes questions from the hero, a role and the command menu", async ({ page }) => {
    const errors = consoleErrors(page);
    await visit(page, "/");
    const dialog = page.getByRole("dialog", { name: /AI Portfolio Assistant/ });
    const asked = dialog.locator(".bubble.user");
    const answered = dialog.getByRole("button", { name: "Copy" });

    const prompt = page.getByRole("textbox", { name: "Or ask my AI assistant" });
    await prompt.fill("Which databases has he used?");
    await prompt.press("Enter");
    await expect(asked.last()).toContainText("Which databases has he used?");
    await expect(answered).toHaveCount(1);
    await expect(prompt).toHaveValue("");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    const role = content.experience[0];
    await page.locator("#experience").getByRole("button", { name: /^Ask the assistant about/ }).first().click();
    await expect(asked.last()).toContainText(`What did Onkar do as ${role.role}`);
    await expect(answered).toHaveCount(2);
    await page.keyboard.press("Escape");

    await page.keyboard.press("Control+k");
    const search = page.getByRole("dialog", { name: "Command menu" }).getByRole("combobox");
    await search.fill("What is his Kafka experience?");
    await page.keyboard.press("Enter");
    await expect(asked.last()).toContainText("What is his Kafka experience?");
    await expect(answered).toHaveCount(3);
    await expect(dialog.getByRole("textbox")).toBeFocused();
    expect(errors).toEqual([]);
  });

  test("declines questions it has no facts for", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 740 });
    await visit(page, "/");
    await page.getByRole("button", { name: "Ask AI" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox").fill("Who is the president of France?");
    await dialog.getByRole("textbox").press("Enter");
    await expect(dialog.locator(".bubble.assistant").last()).toContainText("I don't have verified information about that.");
    const box = (await dialog.boundingBox())!;
    expect(box.width).toBeLessThanOrEqual(390);
  });
});
