type LoggingMethod = (userId: string, ...rest: never[]) => Promise<unknown>;

/**
 * A service whose named methods log games, telling `logged` whose they were
 * once each succeeds. Around the service rather than the repository, so an
 * import of three hundred games says so once.
 */
export const afterLogging = <S extends object, K extends keyof S>(
  service: S & Record<K, LoggingMethod>,
  methods: readonly K[],
  logged: (userId: string) => void,
): S => ({
  ...service,
  ...Object.fromEntries(
    methods.map((name) => [
      name,
      async (userId: string, ...rest: never[]) => {
        const result = await service[name](userId, ...rest);
        logged(userId);
        return result;
      },
    ]),
  ),
});
