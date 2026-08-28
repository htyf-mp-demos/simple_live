export async function expectContinuousStream(
  url: string,
  headers: Record<string, string> = {},
  durationMs = 6000,
) {
  const controller = new AbortController();
  const response: any = await fetch(url, {
    headers,
    signal: controller.signal,
  });
  expect(response.ok).toBe(true);
  expect(response.body).not.toBeNull();

  const reader = response.body!.getReader();
  const startedAt = Date.now();
  let bytes = 0;
  let chunks = 0;
  try {
    while (Date.now() - startedAt < durationMs) {
      const result = await reader.read();
      expect(result.done).toBe(false);
      bytes += result.value?.byteLength || 0;
      chunks += 1;
    }
  } finally {
    controller.abort();
  }

  expect(chunks).toBeGreaterThan(1);
  expect(bytes).toBeGreaterThan(1024);
}
