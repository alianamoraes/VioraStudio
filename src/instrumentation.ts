export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { ensureTools } = await import("@/lib/tools");
    void ensureTools().catch(() => {});
  }
}