import assert from "node:assert/strict";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { detectImage, readImage, readProof, saveImage, saveProof } from "../src/lib/uploads";

const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
let folder = "";

before(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "wn-"));
  process.env.UPLOADS_DIR = folder;
});
after(() => rm(folder, { recursive: true, force: true }));

test("the content decides the type", () => {
  assert.equal(detectImage(jpeg), "jpg");
  assert.equal(detectImage(new TextEncoder().encode("<svg onload=alert(1)>")), null);
});

test("an image is stored under a generated name and read back", async () => {
  const name = await saveImage(new File([jpeg], "../../evil.exe"));
  assert.match(name!, /^[0-9a-f-]{36}\.jpg$/);
  assert.equal((await readImage(name!))!.type, "image/jpeg");
});

test("other files, huge files and foreign paths are rejected", async () => {
  assert.equal(await saveImage(new File(["hola"], "a.jpg", { type: "image/jpeg" })), null);
  assert.equal(await saveImage(new File([jpeg, new Uint8Array(4 * 1024 * 1024)], "big.jpg")), null);
  assert.equal(await readImage("../.env"), null);
  assert.equal((await readdir(folder)).length, 1);
});

test("a payment proof can be a PDF and the photo route cannot reach it", async () => {
  const proof = await saveProof(new File(["%PDF-1.4 test"], "bank.pdf"));
  assert.equal(proof!.type, "application/pdf");
  assert.equal((await readProof(proof!.name))!.type, "application/pdf");
  assert.equal(await readImage(proof!.name), null);
  assert.equal(await readImage(`proofs/${proof!.name}`), null);

  const picture = await saveProof(new File([jpeg], "bank.jpg"));
  assert.equal(await readImage(picture!.name), null);
});
