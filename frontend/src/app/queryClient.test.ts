import { afterEach, describe, expect, it, vi } from "vitest";
import { MutationObserver, onlineManager } from "@tanstack/react-query";
import { queryClient } from "./queryClient";

afterEach(() => onlineManager.setOnline(true));

describe("a change made offline", () => {
    it("is tried at once, so it's refused rather than sent later", async () => {
        onlineManager.setOnline(false);
        const save = vi.fn(async () => {
            throw new Error("You’re offline");
        });
        const change = new MutationObserver(queryClient, { mutationFn: save });

        await expect(change.mutate()).rejects.toThrow("You’re offline");
        onlineManager.setOnline(true);
        await queryClient.resumePausedMutations();
        expect(save).toHaveBeenCalledTimes(1);
    });
});
