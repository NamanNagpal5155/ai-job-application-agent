function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export type RetryOptions = {
  attempts?: number;
  baseDelayMs?: number;
  label?: string;
  shouldRetry?: (error: unknown, attempt: number) => boolean;
};

export async function withRetry<T>(
  operation: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const attempts = Math.max(1, options.attempts ?? 3);
  const baseDelayMs = options.baseDelayMs ?? 1000;
  const label = options.label ?? "operation";

  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;

      if (attempt === attempts) {
        break;
      }

      if (options.shouldRetry && !options.shouldRetry(error, attempt)) {
        break;
      }

      const delayMs = baseDelayMs * attempt;
      console.log(
        `[retry] ${label} attempt ${attempt} of ${attempts} failed — retrying in ${delayMs}ms.`
      );
      await sleep(delayMs);
    }
  }

  console.error(`[retry] ${label} failed after ${attempts} attempts.`);
  throw lastError;
}
