// One-off diagnosis of what the Workers Builds environment may do with the Cloudflare API. Prints names, statuses
// and error codes only, never a token or a hook URL. Never fails the build.
const worker = "projectflare-v6";
const names = Object.keys(process.env)
  .filter((key) => /^(CLOUDFLARE|CF_|WORKERS_CI|WRANGLER|CI$)/.test(key))
  .sort();
console.log("[diag] env names:", names.join(", "));
const token = process.env.CLOUDFLARE_API_TOKEN;
console.log("[diag] token:", Boolean(token), "account id:", Boolean(process.env.CLOUDFLARE_ACCOUNT_ID));
const hide = (text) => text.replace(/[0-9a-f]{32}/g, "<id>").replace(/[0-9a-f-]{36}/g, "<uuid>");
async function api(method, path, body) {
  try {
    const response = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await response.json().catch(() => null);
    const errors = (json?.errors ?? []).map((error) => `${error.code}:${error.message}`).join(" | ");
    console.log(`[diag] ${method} ${hide(path)} -> ${response.status} ${hide(errors)}`);
    return json;
  } catch (error) {
    console.log(`[diag] ${method} ${hide(path)} -> threw ${error}`);
    return null;
  }
}
if (token) {
  const verify = await api("GET", "/user/tokens/verify");
  console.log("[diag] user token status:", verify?.result?.status ?? "n/a");
  let account = process.env.CLOUDFLARE_ACCOUNT_ID;
  if (!account) account = (await api("GET", "/accounts"))?.result?.[0]?.id;
  if (account) {
    await api("GET", `/accounts/${account}/tokens/verify`);
    const listed = await api("GET", `/accounts/${account}/builds/workers/${worker}/deploy_hooks`);
    console.log("[diag] hooks listed:", Array.isArray(listed?.result) ? listed.result.length : "n/a");
    const created = await api("POST", `/accounts/${account}/builds/workers/${worker}/deploy_hooks`, {
      branch: process.env.WORKERS_CI_BRANCH || "main",
      deploy_hook_name: "projectflare-diagnostic",
    });
    console.log("[diag] create result keys:", created?.result ? Object.keys(created.result).join(",") : "none");
    const uuid = created?.result?.deploy_hook_uuid;
    if (uuid) await api("DELETE", `/accounts/${account}/builds/workers/${worker}/deploy_hooks/${uuid}`);
    await api("GET", `/accounts/${account}/workers/scripts/${worker}/secrets`);
  }
}
