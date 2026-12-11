import { describe, expect, it } from "vitest";
import {
  aboutDefaultFor,
  switchFriendCode,
  tiktokUrl,
  twitchUrl,
  youtubeUrl,
} from "@playrates/shared";

describe("channel addresses", () => {
  it("makes an address from a handle, a bare name or a pasted link", () => {
    expect(tiktokUrl("@kat.plays")).toBe("https://www.tiktok.com/@kat.plays");
    expect(tiktokUrl("https://m.tiktok.com/@kat_plays?lang=en")).toBe(
      "https://www.tiktok.com/@kat_plays",
    );
    expect(youtubeUrl("PlayRates")).toBe("https://www.youtube.com/@PlayRates");
    expect(twitchUrl("https://www.twitch.tv/ninja/")).toBe(
      "https://www.twitch.tv/ninja",
    );
  });

  it("refuses another site, or a name the site wouldn't allow", () => {
    expect(tiktokUrl("https://example.com/@kat")).toBeNull();
    expect(youtubeUrl("youtube.com/channel/UC123/videos")).toBeNull();
    expect(twitchUrl("abc")).toBeNull();
  });
});

describe("a Switch friend code", () => {
  it("reads twelve digits however they were typed", () => {
    expect(switchFriendCode("SW-1234-5678-9012")).toBe("SW-1234-5678-9012");
    expect(switchFriendCode("sw 1234 5678 9012")).toBe("SW-1234-5678-9012");
    expect(switchFriendCode("123456789012")).toBe("SW-1234-5678-9012");
    expect(switchFriendCode("1234-5678")).toBeNull();
  });
});

describe("where a new About field starts", () => {
  it("keeps gamer IDs to friends, or to you alone on a private profile", () => {
    expect(aboutDefaultFor("psn", "everyone")).toBe("friends");
    expect(aboutDefaultFor("psn", "friends")).toBe("friends");
    expect(aboutDefaultFor("psn", "private")).toBe("private");
  });

  it("starts a channel at the profile's own setting, and leaves older fields as they were", () => {
    expect(aboutDefaultFor("youtube", "friends")).toBe("friends");
    expect(aboutDefaultFor("website", "private")).toBe("everyone");
    expect(aboutDefaultFor("age", "everyone")).toBe("friends");
  });
});
