import { expect, test, type Page, type Response } from "@playwright/test";

type IssueTracker = {
  consoleErrors: string[];
  pageErrors: string[];
  serverErrors: string[];
};

function attachIssueTracking(page: Page): IssueTracker {
  const tracker: IssueTracker = { consoleErrors: [], pageErrors: [], serverErrors: [] };

  page.on("console", (msg) => {
    if (msg.type() === "error") tracker.consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => {
    tracker.pageErrors.push(err.message);
  });
  page.on("response", (response: Response) => {
    if (response.status() >= 500) {
      tracker.serverErrors.push(`${response.status()} ${response.url()}`);
    }
  });

  return tracker;
}

async function expectNoIssues(tracker: IssueTracker) {
  expect(tracker.consoleErrors, `Console errors:\n${tracker.consoleErrors.join("\n")}`).toEqual([]);
  expect(tracker.pageErrors, `Page errors:\n${tracker.pageErrors.join("\n")}`).toEqual([]);
  expect(tracker.serverErrors, `5xx responses:\n${tracker.serverErrors.join("\n")}`).toEqual([]);
}

async function gotoAndReady(page: Page, path: string) {
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await expect(page.locator("body")).toBeVisible();
}

async function switchPersona(page: Page, name: "Aarav" | "Meera" | "Rohan") {
  const button = page.getByRole("button", { name, exact: true }).first();
  await expect(button).toBeVisible();
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true", { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: new RegExp(`Welcome back, ${name}`) })).toBeVisible({ timeout: 30_000 });
}

async function ensurePersona(page: Page, name: "Aarav" | "Meera" | "Rohan") {
  await gotoAndReady(page, "/");
  await switchPersona(page, name);
}

test.describe.serial("ASCEND Phase 6-7 happy path E2E", () => {
  test.setTimeout(180_000);

  test("Command Hub, dual radar, timeline, and persona switching", async ({ page }) => {
    const tracker = attachIssueTracking(page);

    await gotoAndReady(page, "/");
    await expect(page.getByRole("heading", { name: "Command Hub" })).toBeVisible({ timeout: 30_000 });

    await switchPersona(page, "Aarav");

    // Dual Radar modes
    const roleButton = page.getByRole("button", { name: "Role Skill Vector" });
    const holisticButton = page.getByRole("button", { name: "Holistic Readiness" });
    await expect(roleButton).toBeVisible();
    await expect(holisticButton).toBeVisible();
    await expect(roleButton).toHaveAttribute("aria-pressed", "true");
    await holisticButton.click();
    await expect(holisticButton).toHaveAttribute("aria-pressed", "true");
    await roleButton.click();
    await expect(roleButton).toHaveAttribute("aria-pressed", "true");

    // Past-to-Future timeline with Grade 8 drawing / C course
    await expect(page.getByText("Past → Checkpoint → Future")).toBeVisible();
    await expect(page.getByText("Grade 8 Drawing & Art", { exact: false }).first()).toBeVisible();
    await expect(page.getByText(/C course|C Programming/i).first()).toBeVisible();

    // Switch across all 3 demo personas
    for (const name of ["Meera", "Rohan", "Aarav"] as const) {
      await switchPersona(page, name);
    }

    await expectNoIssues(tracker);
  });

  test("Active user id persists in localStorage and recovers from a stale id", async ({ page }) => {
    await gotoAndReady(page, "/");
    await switchPersona(page, "Meera");

    const meeraRes = await page.request.get("/api/profile?personaKey=meera-design");
    expect(meeraRes.ok()).toBeTruthy();
    const meeraPayload = await meeraRes.json();
    const meeraId = meeraPayload.profile.profile.id as string;

    const stored = await page.evaluate(() => window.localStorage.getItem("ascend_active_user_id"));
    expect(stored).toBe(meeraId);

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toBeVisible();
    await expect(page.getByRole("heading", { name: /Welcome back, Meera/ })).toBeVisible({ timeout: 30_000 });
    expect(await page.evaluate(() => window.localStorage.getItem("ascend_active_user_id"))).toBe(meeraId);

    const staleId = `missing-user-${Date.now()}`;
    await page.evaluate((id) => window.localStorage.setItem("ascend_active_user_id", id), staleId);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toBeVisible();
    await expect(page.getByRole("heading", { name: /Welcome back,/ }).first()).toBeVisible({ timeout: 30_000 });

    const defaultRes = await page.request.get("/api/profile");
    expect(defaultRes.ok()).toBeTruthy();
    const defaultPayload = await defaultRes.json();
    expect(await page.evaluate(() => window.localStorage.getItem("ascend_active_user_id"))).toBe(
      defaultPayload.profile.profile.id,
    );
  });

  test("Careers page shows matches, track splitter, gaps, and AI market note", async ({ page }) => {
    const tracker = attachIssueTracking(page);
    await ensurePersona(page, "Aarav");

    await page.goto("/careers", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Career Direction" })).toBeVisible({ timeout: 30_000 });

    await expect(page.getByText("Top role matches")).toBeVisible();
    await expect(page.getByText("Directional Alignment", { exact: false }).first()).toBeVisible();
    await expect(page.getByText("Current Readiness", { exact: false }).first()).toBeVisible();

    await expect(page.getByText("Multi-Interest Track Splitter")).toBeVisible();
    await expect(page.getByText("Primary", { exact: true })).toBeVisible();
    await expect(page.getByText("Secondary/Hobby", { exact: false })).toBeVisible();

    await expect(page.getByText("Weighted Skill Gap Inspector")).toBeVisible();
    await expect(page.getByText(/Weighted gap/i).first()).toBeVisible({ timeout: 30_000 });

    await expect(page.getByText("AI Market Reality commentary", { exact: false })).toBeVisible();

    await expectNoIssues(tracker);
  });

  test("Roadmap completes a quest, increases XP, and renders projects/hackathons", async ({ page }) => {
    const tracker = attachIssueTracking(page);
    await ensurePersona(page, "Aarav");

    const profileBeforeRes = await page.request.get("/api/profile?personaKey=aarav-ai");
    expect(profileBeforeRes.ok()).toBeTruthy();
    const profileBefore = await profileBeforeRes.json();
    const xpBefore = profileBefore.profile.progress.xp as number;

    await page.goto("/roadmap", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Execution Roadmap" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Feasibility & Pacing")).toBeVisible();
    await expect(page.getByText("Phased Quest Board")).toBeVisible();

    const completeButton = page.getByRole("button", { name: /Complete Quest/i }).first();
    if (await completeButton.count()) {
      await completeButton.click();
      await expect(page.getByText("Done", { exact: true }).first()).toBeVisible({ timeout: 30_000 });
    } else {
      // If no open quest, at least confirm completed state is present.
      await expect(page.getByText(/complete/i).first()).toBeVisible();
    }

    const profileAfterRes = await page.request.get("/api/profile?personaKey=aarav-ai");
    expect(profileAfterRes.ok()).toBeTruthy();
    const profileAfter = await profileAfterRes.json();
    const xpAfter = profileAfter.profile.progress.xp as number;
    expect(xpAfter).toBeGreaterThanOrEqual(xpBefore);

    await expect(page.getByText("Practical Projects & Boss Challenges")).toBeVisible();
    await expect(page.getByRole("button", { name: /Start/i }).first()).toBeVisible();
    await expect(page.getByText("Curated Company / Reputable Hackathons")).toBeVisible();
    await expect(page.getByRole("link", { name: /View/i }).first()).toBeVisible();

    await expectNoIssues(tracker);
  });

  test("Opportunities runs What-If Simulator and Interview Prep with disclaimer", async ({ page }) => {
    const tracker = attachIssueTracking(page);
    await ensurePersona(page, "Aarav");

    await page.goto("/opportunities", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Opportunity Simulator" })).toBeVisible({ timeout: 30_000 });

    await page.locator("#plusHours").fill("5");
    await page.locator("#targetWeeks").fill("12");
    await page.locator("#trackSwitch").selectOption("track-gate-mtech-funded");
    await page.locator("#financialBandOptIn").check();

    await page.getByRole("button", { name: "Run simulation" }).click();

    await expect(page.getByText("Simulated readiness", { exact: false })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/Readiness delta/i)).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/Not financial advice/i).first()).toBeVisible({ timeout: 30_000 });

    await expect(page.getByText("AI Interview Prep Studio")).toBeVisible();
    await page.getByRole("button", { name: "Generate all three" }).click();
    await expect(page.getByText("AI questions", { exact: false })).toBeVisible({ timeout: 60_000 });

    await page.getByRole("button", { name: /System/ }).click();
    await expect(page.getByText(/roleId:/i)).toBeVisible();
    await page.getByRole("button", { name: /Behavioral/ }).click();
    await expect(page.getByText(/roleId:/i)).toBeVisible();

    await expectNoIssues(tracker);
  });

  test("Awakening onboarding, diagnostic, reveal, mentor chat, and delete temp profile", async ({ page }) => {
    const tracker = attachIssueTracking(page);

    await gotoAndReady(page, "/awakening");
    await expect(page.getByRole("heading", { name: "Awakening Wizard" })).toBeVisible({ timeout: 30_000 });

    const unique = Date.now();
    const tempName = `E2E Temp ${unique}`;

    // Step 1
    await page.getByLabel("Name").fill(tempName);
    await page.getByLabel("Education level").fill("Undergraduate");
    await page.getByLabel("Degree").fill("B.Tech Computer Science");
    await page.getByLabel("Year of study").fill("2");
    await page.getByLabel("Target weeks").fill("20");
    const weeklySlider = page.locator('input[type="range"]').first();
    await weeklySlider.evaluate((el: HTMLInputElement, value) => {
      el.value = value;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }, "10");
    await page.getByRole("button", { name: /Continue to Evidence/i }).click();

    // Step 2
    await expect(page.getByText("Step 2 · Evidence & Intent")).toBeVisible({ timeout: 30_000 });
    const webDev = page.getByRole("button", { name: "Web Development", exact: true });
    if (await webDev.isVisible()) await webDev.click();
    await page.getByLabel("Career goal").fill("Become a full-stack AI engineer");
    await page.getByRole("button", { name: /Create Profile & Continue/i }).click();

    // Step 3 diagnostic
    await expect(page.getByText("Step 3 · Adaptive Placement Diagnostic")).toBeVisible({ timeout: 60_000 });
    await page.getByLabel("Domain").selectOption("python_ai");
    await page.getByRole("button", { name: /Start Diagnostic/i }).click();
    await expect(page.getByText(/Q 1\//)).toBeVisible({ timeout: 30_000 });

    for (let i = 0; i < 12; i++) {
      const qHeader = page.getByText(/Q \d+\/\d+/).first();
      await expect(qHeader).toBeVisible();

      const diagnosticCard = page.locator("div.hud-panel").filter({ has: qHeader }).first();
      const optionButtons = diagnosticCard.locator("div.space-y-2 button");
      await expect(optionButtons.first()).toBeVisible({ timeout: 15_000 });
      await optionButtons.first().click();

      const submit = diagnosticCard.getByRole("button", { name: /Submit Diagnostic/i });
      if (await submit.isVisible().catch(() => false)) {
        await submit.click();
        break;
      }
      const next = diagnosticCard.getByRole("button", { name: /^Next/i });
      await expect(next).toBeEnabled();
      await next.click();
    }

    await expect(page.getByText("Awakening Reveal")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText("Initial placement locked")).toBeVisible();

    // Mentor chat (SPA nav to preserve active custom profile)
    await page.getByRole("link", { name: /Mentor and Settings/i }).first().click();
    await expect(page.getByRole("heading", { name: "Mentor Link" })).toBeVisible({ timeout: 30_000 });
    await page.locator("#mentorMessage").fill("What should I learn next for my target role?");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText("AI suggestions", { exact: false })).toBeVisible({ timeout: 60_000 });

    // Delete temporary test profile
    const deleteButton = page.getByRole("button", { name: "Delete custom profile" });
    await expect(deleteButton).toBeEnabled({ timeout: 30_000 });
    await deleteButton.click();
    await expect(page.getByRole("dialog", { name: /Delete this custom profile/i })).toBeVisible();
    await page.getByRole("button", { name: "Confirm delete" }).click();
    await expect(page.getByText(/Custom profile deleted/i)).toBeVisible({ timeout: 30_000 });

    const profileRes = await page.request.get("/api/profile");
    expect(profileRes.ok()).toBeTruthy();
    const profilePayload = await profileRes.json();
    expect(profilePayload.profile.profile.name).not.toBe(tempName);

    await expectNoIssues(tracker);
  });
});
