/** What `work` comes to, or undefined if that takes longer than `ms`. Late
 *  work carries on, and its failure then is nobody's. */
export const inTime = async <T>(
  ms: number,
  work: Promise<T>,
): Promise<T | undefined> => {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), ms);
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
};
