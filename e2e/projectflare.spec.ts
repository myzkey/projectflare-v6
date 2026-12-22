import { expect, type Locator, type Page, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("projectflare.locale", "en");
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Cloudflare Native MVP" }).click();
  await expect(page.getByRole("heading", { name: "Cloudflare Native MVP" })).toBeVisible();
});

test("creates a task and adds a comment", async ({ page }) => {
  const stamp = Date.now();
  const taskTitle = `E2E task ${stamp}`;
  const childTitle = `E2E child ${stamp}`;
  const commentBody = `E2E comment ${stamp}`;
  const comments = page.getByRole("region", { name: "Comments" });
  const media = page.getByRole("region", { name: "Media" });

  await page.getByRole("button", { name: "New task" }).click();
  await expect(page).toHaveURL(/\/tasks\/new$/);
  await page.getByLabel("Task title").fill(taskTitle);
  await page.getByLabel("Description", { exact: true }).fill("Created by Playwright");
  // The assignee is one of the project's members (locally, you).
  await page.getByLabel("Assignee").selectOption({ label: "local" });
  await page.getByLabel("Category").fill("QA");
  await page.getByLabel("Tags").fill("playwright, smoke");
  await page.getByLabel("Milestone").fill("E2E Milestone");
  await page.getByRole("button", { name: "Add task" }).click();
  // A new task opens on its own page.
  await expect(page.getByRole("heading", { name: taskTitle, exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Tasks", exact: true }).click();

  const taskRow = page.getByRole("row").filter({ hasText: taskTitle });
  await expect(taskRow).toBeVisible();
  await expect(taskRow).toContainText("local");
  await expect(taskRow).toContainText("#playwright");
  await expect(taskRow).toContainText("E2E Milestone");

  await page.getByRole("button", { name: "New task" }).click();
  await page.getByLabel("Task title").fill(childTitle);
  await page.getByLabel("Parent task").selectOption({ label: taskTitle });
  await page.getByRole("button", { name: "Add task" }).click();
  await expect(page.getByRole("heading", { name: childTitle, exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Tasks", exact: true }).click();

  await expect(page.getByRole("row").filter({ hasText: childTitle })).toHaveCount(0);
  await taskRow.getByRole("button", { name: "Show 1 subtasks" }).click();
  await expect(page.getByRole("row").filter({ hasText: childTitle })).toBeVisible();
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  await expect(page.getByRole("feed", { name: "Recent updates" })).toContainText(taskTitle);
  await page.getByRole("button", { name: "Tasks", exact: true }).click();

  await page.getByRole("button", { name: "Board", exact: true }).click();
  await expect(page).toHaveURL(/\/projects\/[^/]+\/board$/);
  await expect(page.getByRole("region", { name: "Todo", exact: true })).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Todo", exact: true }).getByRole("article").filter({ hasText: taskTitle }),
  ).toBeVisible();
  // On the board a task opens in a drawer from the side.
  await page.getByRole("region", { name: "Todo", exact: true }).getByRole("button", { name: taskTitle }).click();
  const drawer = page.getByRole("dialog", { name: taskTitle });
  await expect(drawer.getByRole("region", { name: "Comments" })).toBeVisible();
  await expect(page).toHaveURL(/\/board\?task=/);
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  // Dragging a card to another column changes its status.
  await page
    .getByRole("region", { name: "Todo", exact: true })
    .getByRole("article")
    .filter({ hasText: taskTitle })
    .dragTo(page.getByRole("region", { name: "In Progress", exact: true }));
  await expect(
    page.getByRole("region", { name: "In Progress", exact: true }).getByRole("article").filter({ hasText: taskTitle }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("region", { name: "In Progress", exact: true }).getByRole("article").filter({ hasText: taskTitle }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Tasks", exact: true }).click();
  await taskRow.getByRole("button", { name: taskTitle }).click();
  // The list opens the task in a drawer; "Open page" goes to its own page.
  await expect(page).toHaveURL(/\/tasks\?task=/);
  await page.getByRole("dialog", { name: taskTitle }).getByRole("button", { name: "Open page" }).click();
  await expect(page.getByRole("heading", { name: taskTitle, exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/projects\/[^/]+\/tasks\/[^/]+$/);

  await page.getByLabel("Write a comment").fill(commentBody);
  await page.getByRole("button", { name: "Send comment" }).click();

  await expect(page.getByText(commentBody)).toBeVisible();

  // Attach from the comment box: the file is uploaded and its Markdown goes into the comment.
  await page.locator('form:has(input[name="body"]) input[type="file"]').setInputFiles({
    name: "task-image.png",
    mimeType: "image/png",
    buffer: Buffer.from([137, 80, 78, 71]),
  });
  await expect(media.getByRole("article").filter({ hasText: "task-image.png" }).first()).toBeVisible();
  await expect(page.getByLabel("Write a comment")).toContainText("task-image.png");
  await page.getByRole("button", { name: "Send comment" }).click();
  await expect(comments.getByRole("article").getByRole("img", { name: "task-image.png" }).first()).toBeVisible();

  await pasteMedia(page, page.getByLabel("Write a comment"), "pasted-task.png");
  const pastedTaskAttachment = media.getByRole("article").filter({ hasText: "pasted-task.png" }).first();
  await expect(pastedTaskAttachment).toBeVisible();
  await expect(page.getByLabel("Write a comment")).toContainText("pasted-task.png");
  await expect(page.locator("input[name='body']")).toHaveValue(/pasted-task\.png/);
  await page.getByRole("button", { name: "Send comment" }).click();
  await expect(comments.getByRole("article").getByRole("img", { name: "pasted-task.png" }).first()).toBeVisible();
});

test("updates task status and saves wiki content", async ({ page }) => {
  const stamp = Date.now();
  const taskTitle = `E2E status ${stamp}`;
  const wikiTitle = `E2E Wiki ${stamp}`;
  const wikiSlug = `e2e-wiki-${stamp}`;
  const media = page.getByRole("region", { name: "Media" });

  await page.getByRole("button", { name: "New task" }).click();
  await page.getByLabel("Task title").fill(taskTitle);
  await page.getByRole("button", { name: "Add task" }).click();
  await expect(page.getByRole("heading", { name: taskTitle, exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Tasks", exact: true }).click();
  const taskRow = page.getByRole("row").filter({ hasText: taskTitle });
  await taskRow.getByRole("combobox").first().selectOption("review");
  await expect(taskRow.getByRole("combobox").first()).toHaveValue("review");

  // The wiki opens for reading; new pages and edits use a form.
  await page.getByRole("button", { name: "Wiki", exact: true }).click();
  await page.getByRole("button", { name: "New page" }).click();
  await page.getByLabel("Page title").fill(wikiTitle);
  await page.getByLabel("slug", { exact: true }).fill(wikiSlug);
  await page.getByLabel("Markdown body").fill("# E2E Wiki\n\nSaved by Playwright.");
  await page.getByRole("button", { name: "Save page" }).click();

  const article = page.getByRole("region", { name: wikiTitle });
  await expect(article.getByRole("heading", { name: "E2E Wiki", exact: true })).toBeVisible();
  await expect(article).toContainText("Saved by Playwright.");
  await expect(page.getByLabel("Markdown body")).toHaveCount(0);

  // Attaching while editing uploads the file and puts its Markdown into the page.
  await article.getByRole("button", { name: "Edit" }).click();
  await page.locator('form input[type="file"]').setInputFiles({
    name: "wiki-image.png",
    mimeType: "image/png",
    buffer: Buffer.from([137, 80, 78, 71]),
  });
  await expect(page.getByLabel("Markdown body")).toContainText("wiki-image.png");
  await pasteMedia(page, page.getByLabel("Markdown body"), "pasted-wiki.png");
  await expect(page.getByLabel("Markdown body")).toContainText("pasted-wiki.png");
  await page.getByRole("button", { name: "Save page" }).click();

  await expect(media.getByRole("article").filter({ hasText: "wiki-image.png" }).first()).toBeVisible();
  await expect(media.getByRole("article").filter({ hasText: "pasted-wiki.png" }).first()).toBeVisible();
  // Attachments go in after the current block, so the heading stays intact.
  await expect(article.getByRole("heading", { name: "E2E Wiki", exact: true })).toBeVisible();

  await page.getByRole("button", { name: /^History/ }).click();
  await expect(page.getByRole("feed", { name: "Revisions" })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Dismiss" }).click();
});

test("creates a generic webhook endpoint from integrations", async ({ page }) => {
  const endpointName = `E2E intake ${Date.now()}`;
  const channelName = `E2E Slack ${Date.now()}`;

  await page.getByRole("button", { name: "Integrations", exact: true }).click();
  await page.getByRole("button", { name: "Webhooks", exact: true }).click();
  await page.getByPlaceholder("Endpoint name").fill(endpointName);
  await page.getByPlaceholder("source").fill("playwright");
  await page.getByRole("button", { name: "Create endpoint" }).click();

  await expect(page.getByText(endpointName)).toBeVisible();
  await expect(page.getByText(/New token:/)).toBeVisible();

  await page.getByRole("button", { name: "Notifications", exact: true }).click();
  await page.getByPlaceholder("Channel name").fill(channelName);
  await page.getByPlaceholder("Slack Incoming Webhook URL").fill("https://hooks.slack.com/services/T000/B000/XXXX");
  await page.getByRole("button", { name: "Add channel" }).click();

  await expect(page.getByText(channelName)).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Channels" }).getByRole("article").filter({ hasText: channelName }),
  ).toContainText("slack");
});

test("shows plugins and invokes the sample plugin route", async ({ page }) => {
  await page.getByRole("button", { name: "Plugins" }).click();

  await expect(page.getByText("Plugin Catalog")).toBeVisible();
  await expect(page.getByText("ProjectFlare Demo Plugin").first()).toBeVisible();

  await page.getByRole("button", { name: "Run status" }).click();

  await expect(page.getByRole("region", { name: "Route result" })).toContainText("projectflare-demo-plugin");
  await expect(page.getByRole("region", { name: "Route result" })).toContainText("prj_launch");

  await page.getByRole("button", { name: "Disable" }).click();
  await expect(page.getByRole("button", { name: "Enable" })).toBeVisible();
  await page.getByRole("button", { name: "Enable" }).click();
  await expect(page.getByRole("button", { name: "Disable" })).toBeVisible();
});

test("switches locale to Japanese and Arabic RTL", async ({ page }) => {
  // The language is in the personal settings, opened from the signed-in card in the sidebar.
  await page.getByRole("button", { name: "Personal settings" }).click();
  await expect(page).toHaveURL(/\/account$/);
  await page.getByLabel("Language").selectOption("ja");

  await expect(page.getByRole("button", { name: "概要" })).toBeVisible();
  await expect(page.getByRole("button", { name: "プラグイン" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");

  await page.getByLabel("言語").selectOption("ar");

  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});

async function pasteMedia(page: Page, target: Locator, filename: string) {
  await target.focus();
  await target.evaluate((element, name) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(
      new File([Uint8Array.from([137, 80, 78, 71])], name, {
        type: "image/png",
      }),
    );
    const event = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", { value: dataTransfer });
    element.dispatchEvent(event);
  }, filename);
  await page.waitForLoadState("networkidle");
}
