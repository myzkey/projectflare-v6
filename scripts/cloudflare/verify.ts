/**
 * Checks a deployment through /api/health: it must be ok, run the build just deployed, and have every migration.
 *   node scripts/cloudflare/verify.ts https://projectflare.example.workers.dev [build]
 */
import { readdirSync } from "node:fs";
import { type HealthReport, healthProblems, latestMigration, retryDelay } from "./lib.ts";

export async function verifyDeployment(
  url: string,
  expected: { build: string; migration: string | null },
  attempts = 6,
): Promise<void> {
  const healthUrl = new URL("/api/health", url).toString();
  let problems: string[] = [];
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetch(healthUrl, {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
      });
      const report = (await response.json().catch(() => null)) as HealthReport | null;
      problems = healthProblems(response.status, report, expected);
      if (!problems.length) {
        console.log(`[projectflare] ${healthUrl} is healthy (build ${expected.build})`);
        return;
      }
    } catch (error) {
      problems = [`request failed: ${error instanceof Error ? error.message : String(error)}`];
    }
    // A new version can take a few seconds to reach every location.
    if (attempt < attempts - 1) await new Promise((resolve) => setTimeout(resolve, retryDelay(attempt)));
  }
  throw new Error(`deployment check failed:\n- ${problems.join("\n- ")}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [url, build] = process.argv.slice(2);
  if (!url) {
    console.error("usage: node scripts/cloudflare/verify.ts <url> [build]");
    process.exit(2);
  }
  verifyDeployment(url, { build: build ?? "", migration: latestMigration(readdirSync("migrations")) }).catch(
    (error: unknown) => {
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    },
  );
}
