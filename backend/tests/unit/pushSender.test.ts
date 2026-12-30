import crypto from "node:crypto";
import { EventEmitter } from "node:events";
import https from "node:https";
import { afterEach, describe, expect, it, vi } from "vitest";
import { generateVAPIDKeys } from "web-push";
import { pushFromEnv, type PushTarget } from "../../src/config/push.js";

/** A browser that has said yes: its keys, and how it reads a message
 *  (RFC 8291 over RFC 8188). */
const browser = () => {
  const keys = crypto.createECDH("prime256v1");
  keys.generateKeys();
  const auth = crypto.randomBytes(16);
  const derive = (salt: Buffer, key: Buffer, info: Buffer, length: number) =>
    Buffer.from(crypto.hkdfSync("sha256", key, salt, info, length));
  const target: PushTarget = {
    endpoint: "https://push.example.test/abc",
    p256dh: keys.getPublicKey("base64url"),
    auth: auth.toString("base64url"),
  };
  const read = (body: Buffer) => {
    const salt = body.subarray(0, 16);
    const from = body.subarray(21, 21 + body[20]!);
    const sealed = body.subarray(21 + body[20]!);
    const key = derive(
      auth,
      keys.computeSecret(from),
      Buffer.concat([
        Buffer.from("WebPush: info\0"),
        keys.getPublicKey(),
        from,
      ]),
      32,
    );
    const open = crypto.createDecipheriv(
      "aes-128-gcm",
      derive(salt, key, Buffer.from("Content-Encoding: aes128gcm\0"), 16),
      derive(salt, key, Buffer.from("Content-Encoding: nonce\0"), 12),
    );
    open.setAuthTag(sealed.subarray(-16));
    const plain = Buffer.concat([
      open.update(sealed.subarray(0, -16)),
      open.final(),
    ]);
    // One byte marks the end of the message.
    return JSON.parse(plain.subarray(0, -1).toString());
  };
  return { target, read };
};

/** The browser maker's push service, answering with this. */
const pushService = (statusCode: number) => {
  const sent: Buffer[] = [];
  vi.spyOn(https, "request").mockImplementation(((
    _options: unknown,
    answered: (res: EventEmitter) => void,
  ) => {
    const req = Object.assign(new EventEmitter(), {
      write: (chunk: Buffer) => sent.push(Buffer.from(chunk)),
      end: () => {
        const res = Object.assign(new EventEmitter(), {
          statusCode,
          headers: {},
        });
        answered(res);
        res.emit("end");
      },
      setTimeout: () => undefined,
      destroy: () => undefined,
    });
    return req;
  }) as never);
  return sent;
};

const sender = () => {
  const { publicKey, privateKey } = generateVAPIDKeys();
  return pushFromEnv({
    VAPID_PUBLIC_KEY: publicKey,
    VAPID_PRIVATE_KEY: privateKey,
    VAPID_SUBJECT: "mailto:hello@example.test",
  })!;
};

const PAYLOAD = { title: "Hi", body: "There", url: "/", tag: "t" };

afterEach(() => vi.restoreAllMocks());

describe("the push sender", () => {
  it("sends what the browser can read", async () => {
    const { target, read } = browser();
    const sent = pushService(201);
    await expect(sender().send(target, PAYLOAD)).resolves.toBe("sent");
    expect(read(Buffer.concat(sent))).toEqual(PAYLOAD);
  });

  it("says a browser is gone when its service has forgotten it", async () => {
    pushService(410);
    await expect(sender().send(browser().target, PAYLOAD)).resolves.toBe(
      "gone",
    );
  });

  it("fails aloud on anything else", async () => {
    pushService(500);
    await expect(
      sender().send(browser().target, PAYLOAD),
    ).rejects.toMatchObject({ statusCode: 500 });
  });

  it("is off without its keys", () => {
    expect(
      pushFromEnv({ VAPID_SUBJECT: "mailto:hello@example.test" } as never),
    ).toBeNull();
  });
});
