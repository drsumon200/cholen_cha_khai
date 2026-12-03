export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean }>;
}

export interface D1DatabaseBinding {
  prepare(query: string): D1PreparedStatement;
}

export async function getCloudflareD1(): Promise<D1DatabaseBinding | null> {
  if (typeof window !== "undefined") return null;
  try {
    const mod = await import("@opennextjs/cloudflare");
    const ctx = await mod.getCloudflareContext({ async: true });
    const env = ctx?.env as { DB?: D1DatabaseBinding } | undefined;
    return env?.DB ?? null;
  } catch {
    // Expected during Vitest or local Node dev without Cloudflare Worker context
    return null;
  }
}
