import { describe, expect, it } from "vitest";
import worker from "../packages/cloudflare/src";
import { notificationPayloadFor } from "../packages/cloudflare/src/infrastructure/cloudflare/notifications/delivery";

// Tests run as `wrangler dev` does: AUTH_MODE "development" signs in a local user without Cloudflare Access.
const env = { AUTH_MODE: "development" };

async function readJson(response: Response) {
  return response.json() as Promise<Record<string, unknown>>;
}

describe("ProjectFlare worker", () => {
  it("returns health status", async () => {
    const response = await worker.fetch(new Request("http://localhost/api/health"), env);

    expect(response.status).toBe(200);
    await expect(readJson(response)).resolves.toMatchObject({
      ok: true,
      service: "projectflare",
    });
  });

  it("says how to build the web app when it is not there", async () => {
    // The test env has no ASSETS binding: the built single-page app is missing.
    const response = await worker.fetch(new Request("http://localhost/"), env);
    const html = await response.text();

    expect(response.status).toBe(503);
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(html).toContain("ProjectFlare");
    expect(html).toContain("pnpm build");
  });

  it("returns demo workspace and project data without D1", async () => {
    const workspaces = await readJson(await worker.fetch(new Request("http://localhost/api/workspaces"), env));
    const projects = (await worker
      .fetch(new Request("http://localhost/api/projects"), env)
      .then((response) => response.json())) as Array<Record<string, unknown>>;

    expect(workspaces).toMatchObject([{ id: "ws_demo", name: "ProjectFlare Demo" }]);
    expect(projects).toContainEqual(expect.objectContaining({ id: "prj_launch" }));
  });

  it("exposes plugin catalog and installed plugins without D1", async () => {
    const catalog = (await worker
      .fetch(new Request("http://localhost/api/plugins/catalog"), env)
      .then((response) => response.json())) as Array<Record<string, unknown>>;
    const installed = (await worker
      .fetch(new Request("http://localhost/api/workspaces/ws_demo/plugins"), env)
      .then((response) => response.json())) as Array<Record<string, unknown>>;

    expect(catalog).toContainEqual(expect.objectContaining({ id: "projectflare-demo-plugin" }));
    expect(installed).toContainEqual(
      expect.objectContaining({
        pluginId: "projectflare-demo-plugin",
        descriptor: expect.objectContaining({ name: "ProjectFlare Demo Plugin" }),
      }),
    );
  });

  it("invokes installed plugin routes without D1", async () => {
    const response = await worker.fetch(
      new Request("http://localhost/api/workspaces/ws_demo/plugins/projectflare-demo-plugin/routes/status", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ping: true }),
      }),
      env,
    );
    const body = await readJson(response);

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      plugin: {
        id: "projectflare-demo-plugin",
        enabled: true,
      },
      workspaceId: "ws_demo",
      input: { ping: true },
    });
  });

  it("returns plugin route errors for missing routes without D1", async () => {
    const response = await worker.fetch(
      new Request("http://localhost/api/workspaces/ws_demo/plugins/projectflare-demo-plugin/routes/missing", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ping: true }),
      }),
      env,
    );

    expect(response.status).toBe(404);
    await expect(readJson(response)).resolves.toMatchObject({ error: "plugin_route_not_found" });
  });

  it("refuses a legacy generic webhook URL without a token", async () => {
    const response = await worker.fetch(
      new Request("http://localhost/api/webhooks/generic/prj_launch", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: "Webhook smoke task", source: "vitest", priority: "urgent" }),
      }),
      env,
    );

    expect(response.status).toBe(401);
    await expect(readJson(response)).resolves.toMatchObject({ error: "invalid_webhook_token" });
  });

  it("refuses API requests without Cloudflare Access outside development mode", async () => {
    const response = await worker.fetch(new Request("http://localhost/api/projects"), { ACCESS_TRUST_HEADERS: "true" });

    expect(response.status).toBe(401);
    await expect(readJson(response)).resolves.toMatchObject({ error: "unauthenticated" });
  });

  it("lets nobody in, even with the Access header, until Access is configured", async () => {
    // A Worker fresh from the deploy button is reachable without Access: the header could be forged.
    const response = await worker.fetch(
      new Request("http://localhost/api/me", { headers: { "CF-Access-Authenticated-User-Email": "a@example.com" } }),
      {},
    );

    expect(response.status).toBe(401);
    await expect(readJson(response)).resolves.toMatchObject({ error: "access_not_configured" });
    const health = await worker.fetch(new Request("http://localhost/api/health"), {});
    await expect(readJson(health)).resolves.toMatchObject({ access: "unconfigured" });
  });

  it("accepts the Access header when trusting it is configured", async () => {
    const response = await worker.fetch(
      new Request("http://localhost/api/me", { headers: { "CF-Access-Authenticated-User-Email": "a@example.com" } }),
      { ACCESS_TRUST_HEADERS: "true" },
    );

    expect(response.status).toBe(200);
    await expect(readJson(response)).resolves.toMatchObject({ email: "a@example.com" });
  });

  it("ignores the forgeable Access header once JWT verification is configured", async () => {
    const response = await worker.fetch(
      new Request("http://localhost/api/me", { headers: { "CF-Access-Authenticated-User-Email": "a@example.com" } }),
      { ACCESS_TEAM_DOMAIN: "team.cloudflareaccess.com", ACCESS_AUD: "aud" },
    );

    expect(response.status).toBe(401);
  });

  it("refuses GitHub webhooks outside development mode until a secret is configured", async () => {
    const response = await worker.fetch(
      new Request("http://localhost/api/github/webhook", {
        method: "POST",
        headers: { "content-type": "application/json", "x-github-event": "issues" },
        body: JSON.stringify({ action: "opened" }),
      }),
      {},
    );

    expect(response.status).toBe(503);
    await expect(readJson(response)).resolves.toMatchObject({ error: "github_webhook_secret_not_configured" });
  });

  it("uploads and serves task media without D1", async () => {
    const form = new FormData();
    form.set("file", new File([new Uint8Array([137, 80, 78, 71])], "diagram.png", { type: "image/png" }));

    const uploadResponse = await worker.fetch(
      new Request("http://localhost/api/tasks/tsk_ui/attachments", {
        method: "POST",
        body: form,
      }),
      env,
    );
    const attachment = await readJson(uploadResponse);

    expect(uploadResponse.status).toBe(201);
    expect(attachment).toMatchObject({
      filename: "diagram.png",
      contentType: "image/png",
      attachableType: "task",
      attachableId: "tsk_ui",
    });

    const listResponse = await worker.fetch(new Request("http://localhost/api/tasks/tsk_ui/attachments"), env);
    await expect(listResponse.json()).resolves.toContainEqual(expect.objectContaining({ id: attachment.id }));

    const contentResponse = await worker.fetch(
      new Request(`http://localhost/api/attachments/${attachment.id}/content`),
      env,
    );
    expect(contentResponse.status).toBe(200);
    expect(contentResponse.headers.get("content-type")).toBe("image/png");
    expect(await contentResponse.arrayBuffer()).toHaveProperty("byteLength", 4);

    const videoForm = new FormData();
    videoForm.set("file", new File([new Uint8Array([0, 0, 0, 24])], "clip.mp4", { type: "video/mp4" }));

    const videoResponse = await worker.fetch(
      new Request("http://localhost/api/tasks/tsk_ui/attachments", {
        method: "POST",
        body: videoForm,
      }),
      env,
    );
    const video = await readJson(videoResponse);

    expect(videoResponse.status).toBe(201);
    expect(video).toMatchObject({
      filename: "clip.mp4",
      contentType: "video/mp4",
      markdown: expect.stringContaining("[clip.mp4]"),
    });
  });

  it("accepts a GitHub webhook payload without a configured secret", async () => {
    const response = await worker.fetch(
      new Request("http://localhost/api/github/webhook", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-github-event": "issues",
          "x-github-delivery": "vitest-delivery",
        },
        body: JSON.stringify({
          action: "opened",
          repository: {
            full_name: "example/projectflare",
            owner: { login: "example" },
            name: "projectflare",
          },
          issue: {
            number: 123,
            title: "Webhook issue",
            html_url: "https://github.com/example/projectflare/issues/123",
            state: "open",
          },
        }),
      }),
      env,
    );
    const body = await readJson(response);

    expect(response.status).toBe(202);
    expect(body).toMatchObject({
      accepted: true,
      queued: false,
      repositoryFullName: "example/projectflare",
      signatureVerified: false,
    });
  });

  it("rejects GitHub webhooks with an invalid signature when a secret is configured", async () => {
    const response = await worker.fetch(
      new Request("http://localhost/api/github/webhook", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-github-event": "issues",
          "x-hub-signature-256": "sha256=bad",
        },
        body: JSON.stringify({ action: "opened" }),
      }),
      { GITHUB_WEBHOOK_SECRET: "secret" },
    );

    expect(response.status).toBe(401);
    await expect(readJson(response)).resolves.toMatchObject({
      error: "invalid_github_signature",
    });
  });

  it("accepts GitHub webhooks with a valid signature", async () => {
    const secret = "secret";
    const body = JSON.stringify({
      action: "opened",
      repository: {
        full_name: "example/projectflare",
        owner: { login: "example" },
        name: "projectflare",
      },
      issue: {
        number: 124,
        title: "Signed webhook issue",
        html_url: "https://github.com/example/projectflare/issues/124",
        state: "open",
      },
    });
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
    const signature = `sha256=${[...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("")}`;

    const response = await worker.fetch(
      new Request("http://localhost/api/github/webhook", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-github-event": "issues",
          "x-hub-signature-256": signature,
        },
        body,
      }),
      { GITHUB_WEBHOOK_SECRET: secret },
    );

    expect(response.status).toBe(202);
    await expect(readJson(response)).resolves.toMatchObject({
      accepted: true,
      signatureVerified: true,
    });
  });

  it("formats Slack notification channel payloads", () => {
    const payload = notificationPayloadFor(
      { channel_type: "slack" },
      {
        title: "Task created",
        body: "Ship <Phase 1> & notify everyone.",
        source: "app",
      },
    );

    expect(payload).toMatchObject({
      text: "Task created: Ship <Phase 1> & notify everyone.",
      blocks: [
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: "*Task created*\nShip &lt;Phase 1&gt; &amp; notify everyone.",
          },
        },
        {
          type: "context",
        },
      ],
    });
  });

  it("keeps generic notification channel payloads backward compatible", () => {
    const payload = notificationPayloadFor(
      { channel_type: "webhook" },
      {
        title: "Task created",
        body: "Ship Phase 1.",
        source: "app",
      },
    );

    expect(payload).toEqual({
      text: "Task created: Ship Phase 1.",
      title: "Task created",
      body: "Ship Phase 1.",
      source: "app",
      projectflare: true,
    });
  });
});
