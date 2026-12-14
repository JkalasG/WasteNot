import assert from "node:assert/strict";
import { test } from "node:test";
import { voucherToken } from "../src/lib/voucher";

test("only the token of a handover link is taken from a scan", () => {
  const token = "abcdefghij_klmnop-qrstuvwx";
  assert.equal(voucherToken(`http://192.168.0.53:3000/handover/${token}`), token);
  assert.equal(voucherToken(`https://example.com/handover/${token}/`), token);
  assert.equal(voucherToken(`https://example.com/verify/${token}`), null);
  assert.equal(voucherToken("https://example.com/handover/../admin"), null);
  assert.equal(voucherToken("hola"), null);
});
