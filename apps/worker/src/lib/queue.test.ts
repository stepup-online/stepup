import { describe, expect, it, vi, beforeEach } from "vitest";
import { getRedisConnection, isRedisConfigured } from "./queue";
import { env } from "../config/env.js";

vi.mock("../config/env.js", () => ({
  env: {
    REDIS_URL: "",
  },
}));

describe("queue configuration", () => {
  beforeEach(() => {
    env.REDIS_URL = "";
  });

  describe("isRedisConfigured", () => {
    it("returns false when REDIS_URL is empty", () => {
      env.REDIS_URL = "";
      expect(isRedisConfigured()).toBe(false);
    });

    it("returns false when REDIS_URL is only whitespace", () => {
      env.REDIS_URL = "   ";
      expect(isRedisConfigured()).toBe(false);
    });

    it("returns true when REDIS_URL has a value", () => {
      env.REDIS_URL = "redis://localhost:6379";
      expect(isRedisConfigured()).toBe(true);
    });
  });

  describe("getRedisConnection", () => {
    it("returns null when not configured", () => {
      env.REDIS_URL = "";
      expect(getRedisConnection()).toBeNull();
    });

    it("parses a standard redis URL with host and port", () => {
      env.REDIS_URL = "redis://redis-server:6380";
      const conn = getRedisConnection();
      expect(conn).toEqual({
        host: "redis-server",
        port: 6380,
        username: undefined,
        password: undefined,
        db: 0,
        tls: undefined,
        maxRetriesPerRequest: null,
      });
    });

    it("defaults to port 6379 if not provided in URL", () => {
      env.REDIS_URL = "redis://redis-server";
      const conn = getRedisConnection();
      expect(conn?.port).toBe(6379);
    });

    it("parses authentication username and password", () => {
      env.REDIS_URL = "redis://admin:secret@redis-server:6379";
      const conn = getRedisConnection();
      expect(conn?.username).toBe("admin");
      expect(conn?.password).toBe("secret");
    });

    it("parses database index from pathname", () => {
      env.REDIS_URL = "redis://redis-server:6379/4";
      const conn = getRedisConnection();
      expect(conn?.db).toBe(4);
    });

    it("sets default db to 0 if pathname is just /", () => {
      env.REDIS_URL = "redis://redis-server:6379/";
      const conn = getRedisConnection();
      expect(conn?.db).toBe(0);
    });

    it("configures TLS when protocol is rediss:", () => {
      env.REDIS_URL = "rediss://redis-server:6379";
      const conn = getRedisConnection();
      expect(conn?.tls).toEqual({});
    });

    it("leaves TLS undefined when protocol is redis:", () => {
      env.REDIS_URL = "redis://redis-server:6379";
      const conn = getRedisConnection();
      expect(conn?.tls).toBeUndefined();
    });
  });
});
