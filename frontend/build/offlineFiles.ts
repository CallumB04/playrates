import type { Rolldown } from "vite";

type Bundle = Rolldown.OutputBundle;
type Chunk = Rolldown.OutputChunk;

const chunksOf = (bundle: Bundle): Chunk[] =>
    Object.values(bundle).filter((f): f is Chunk => f.type === "chunk");

/** These chunks and everything they lead to, leaving out whatever `skip`
 *  says. */
const reach = (
    bundle: Bundle,
    from: Chunk[],
    skip: (chunk: Chunk) => boolean
): Set<Chunk> => {
    const seen = new Set<Chunk>();
    const queue = [...from];
    for (let chunk = queue.shift(); chunk; chunk = queue.shift()) {
        if (seen.has(chunk) || skip(chunk)) continue;
        seen.add(chunk);
        for (const name of [...chunk.imports, ...chunk.dynamicImports]) {
            const next = bundle[name];
            if (next?.type === "chunk") queue.push(next);
        }
    }
    return seen;
};

const isAdminPage = (chunk: Chunk) =>
    !!chunk.facadeModuleId?.includes("/src/pages/admin/");

// Fontsource names a file for its family, then the letters it covers.
const OTHER_ALPHABET =
    /-(arabic|cyrillic|greek|hebrew|vietnamese)(-ext)?-[^/]*\.woff2$/;

/**
 * What the service worker keeps for offline: every file of the build but
 * the ones hardly anyone would open. Those are the admin's pages, and the
 * fonts for other alphabets (latin-ext stays: names are written in it).
 * They still load from the network. Source maps are nobody's to keep, and
 * .woff is for browsers too old to have a service worker.
 */
export const offlineFiles = (bundle: Bundle): string[] => {
    const chunks = chunksOf(bundle);
    const kept = reach(
        bundle,
        chunks.filter((c) => c.isEntry),
        isAdminPage
    );
    const using = (some: Iterable<Chunk>) =>
        new Set(
            [...some].flatMap((c) => [
                c.fileName,
                ...(c.viteMetadata?.importedCss ?? []),
                ...(c.viteMetadata?.importedAssets ?? []),
            ])
        );
    const needed = using(kept);
    const adminOnly = using(chunks.filter((c) => !kept.has(c)));
    return Object.keys(bundle)
        .filter(
            (file) =>
                file.startsWith("assets/") &&
                !/\.(map|woff)$/.test(file) &&
                !OTHER_ALPHABET.test(file) &&
                (needed.has(file) || !adminOnly.has(file))
        )
        .sort()
        .map((file) => `/${file}`);
};
