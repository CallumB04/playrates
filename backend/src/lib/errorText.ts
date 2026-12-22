const textOf = (value: unknown): string | null =>
  typeof value === "string" && value !== "" ? value : null;

/**
 * What went wrong, for a log or an alert. Supabase throws plain objects
 * rather than Errors, which String() turns into "[object Object]".
 */
export const errorText = (error: unknown): string => {
  if (error instanceof Error) return error.message;
  if (typeof error !== "object" || error === null) return String(error);
  const { message, code } = error as { message?: unknown; code?: unknown };
  const said = textOf(message);
  if (!said) return JSON.stringify(error);
  const coded = textOf(code);
  return coded ? `${said} (${coded})` : said;
};
