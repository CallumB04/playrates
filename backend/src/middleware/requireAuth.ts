import type { RequestHandler } from "express";
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import { env } from "../config/env.js";
import { AppError } from "../lib/AppError.js";

/**
 * Verifies the token locally against the project's JWKS rather than calling
 * supabase.auth.getUser() per request, which is a 30-100ms round trip. The
 * cost is that a revoked session stays valid until it expires.
 */
export type Verifier = (token: string) => Promise<JWTPayload>;

let jwks: ReturnType<typeof createRemoteJWKSet> | undefined;

const getJwks = () => {
  jwks ??= createRemoteJWKSet(
    new URL(`${env().SUPABASE_URL}/auth/v1/.well-known/jwks.json`),
    { cacheMaxAge: 10 * 60_000, cooldownDuration: 30_000 },
  );
  return jwks;
};

export const verifySupabaseJwt: Verifier = async (token) => {
  const { payload } = await jwtVerify(token, getJwks(), {
    issuer: `${env().SUPABASE_URL}/auth/v1`,
    audience: "authenticated",
  });
  return payload;
};

/** The latest sign-in the token records. Supabase lists each way the
 *  session was proved in `amr`, with when, in seconds. */
const signedInAt = (payload: JWTPayload): number | undefined => {
  const amr = Array.isArray(payload.amr) ? payload.amr : [];
  const times = amr
    .map((entry: unknown) =>
      typeof entry === "object" && entry !== null && "timestamp" in entry
        ? Number((entry as { timestamp: unknown }).timestamp)
        : NaN,
    )
    .filter(Number.isFinite);
  return times.length > 0 ? Math.max(...times) * 1000 : undefined;
};

const readBearer = (header?: string): string | null => {
  if (!header) return null;
  const [scheme, token] = header.split(" ");
  return scheme?.toLowerCase() === "bearer" && token ? token : null;
};

/** The verifier is injectable, so route tests authenticate without signing
 *  real JWTs and still run the whole middleware chain. */
export const makeRequireAuth = (
  verify: Verifier = verifySupabaseJwt,
  { optional = false }: { optional?: boolean } = {},
): RequestHandler => {
  return async (req, _res, next) => {
    const token = readBearer(req.headers.authorization);

    if (!token) {
      if (optional) return next();
      return next(AppError.unauthorized("Missing bearer token"));
    }

    try {
      const payload =
        req.caller?.token === token ? req.caller.payload : await verify(token);
      if (!payload.sub) throw new Error("token has no subject");
      req.auth = {
        userId: payload.sub,
        email: typeof payload.email === "string" ? payload.email : undefined,
        signedInAt: signedInAt(payload),
      };
      next();
    } catch {
      if (optional) return next();
      next(AppError.unauthorized("Invalid or expired token"));
    }
  };
};

/** Who is asking, before any route: a valid token names its account, so
 *  the rate limits count per account rather than per address. Never
 *  refuses; a bad token is left for requireAuth to answer. */
export const makeIdentifyCaller =
  (verify: Verifier = verifySupabaseJwt): RequestHandler =>
  async (req, _res, next) => {
    const token = readBearer(req.headers.authorization);
    if (token) {
      try {
        const payload = await verify(token);
        if (payload.sub) req.caller = { token, payload };
      } catch {
        // left to requireAuth
      }
    }
    next();
  };
