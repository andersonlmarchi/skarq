import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PlatformCredentials } from "../src/platform/credentials.js";

describe("PlatformCredentials", () => {
  it("inicializa e atualiza credenciais", () => {
    const credentials = new PlatformCredentials("https://api.test", "", "");

    assert.equal(credentials.hasCredentials(), false);

    credentials.setCredentials("cid-1", "token-1");

    assert.equal(credentials.hasCredentials(), true);
    assert.deepEqual(credentials.getCredentials(), {
      cid: "cid-1",
      token: "token-1",
    });
  });
});
