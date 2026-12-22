const jsonHeaders = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

export function jsonError(error: string, status: number, details?: Record<string, unknown>): Response {
  return json(details ? { error, ...details } : { error }, status);
}

export function json(data: unknown, status = 200): Response {
  if (data instanceof Response) return data;
  return new Response(JSON.stringify(camelCaseKeys(data), null, 2), { status, headers: jsonHeaders });
}

export function htmlResponse(markup: string, status = 200): Response {
  return new Response(markup, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function camelCaseKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(camelCaseKeys);
  if (!value || typeof value !== "object" || value instanceof Date) return value;
  return Object.fromEntries(Object.entries(value).map(([key, child]) => [toCamelCase(key), camelCaseKeys(child)]));
}

function toCamelCase(key: string): string {
  return key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
}
