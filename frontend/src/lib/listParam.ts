/** A filter in the address that takes several values, "ds,3ds". One value
 *  reads as it always did, so old links still work. */
export const readList = (params: URLSearchParams, key: string): string[] => [
    ...new Set(
        (params.get(key) ?? "")
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean)
    ),
];

export const writeList = (
    params: URLSearchParams,
    key: string,
    values: readonly string[]
): void => {
    if (values.length > 0) params.set(key, values.join(","));
    else params.delete(key);
};
