import { describe, expect, it } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createZip, crc32, crcFinal, zipEntryName } from "../src/studio/zip.js";

const blobOf = (s) => new Blob([typeof s === "string" ? new TextEncoder().encode(s) : s]);
const hasPython = spawnSync("python3", ["--version"]).status === 0;

describe("crc32", () => {
  it("matches the standard check value", () => {
    expect(crcFinal(crc32(new TextEncoder().encode("123456789")))).toBe(0xcbf43926);
    expect(crcFinal(crc32(new Uint8Array(0)))).toBe(0);
  });
});

describe("zipEntryName", () => {
  it("removes folders, control characters and leading dots, and never returns empty", () => {
    expect(zipEntryName("../../evil.mp4")).toBe("-..-evil.mp4".replace(/^\.+/, "")); // slashes become dashes
    expect(zipEntryName("a/b\\c:d.mp4")).toBe("a-b-c-d.mp4");
    expect(zipEntryName("   ")).toBe("file");
    expect(zipEntryName(".hidden")).toBe("hidden");
    expect(zipEntryName(undefined)).toBe("file");
  });
});

describe("createZip", () => {
  it("refuses nothing-to-zip", async () => {
    await expect(createZip([])).rejects.toThrow(/nothing/);
  });
  it("produces the expected signatures, counts and size", async () => {
    const z = await createZip([{ name: "a.txt", blob: blobOf("hello") }, { name: "b.txt", blob: blobOf("world!") }]);
    const bytes = new Uint8Array(await z.arrayBuffer());
    const view = new DataView(bytes.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    const end = bytes.length - 22;
    expect(view.getUint32(end, true)).toBe(0x06054b50);
    expect(view.getUint16(end + 10, true)).toBe(2);
    expect(z.type).toBe("application/zip");
  });
  it("renames a duplicate entry instead of overwriting it", async () => {
    const z = await createZip([{ name: "a.mp4", blob: blobOf("1") }, { name: "A.mp4", blob: blobOf("2") }]);
    const text = new TextDecoder("latin1").decode(new Uint8Array(await z.arrayBuffer()));
    expect(text).toContain("a.mp4");
    expect(text).toContain("A-2.mp4");
  });
  it.runIf(hasPython)("is readable by Python's zipfile, with the right bytes, names and CRCs", async () => {
    const big = new Uint8Array(300000).map((_, i) => (i * 31) & 255);
    const z = await createZip([
      { name: "one-1080x1920.mp4", blob: blobOf(big) },
      { name: "ünïcode ✓.mp4", blob: blobOf("héllo") },
      { name: "empty.bin", blob: blobOf("") },
    ]);
    const dir = mkdtempSync(join(tmpdir(), "zip-"));
    const file = join(dir, "t.zip");
    writeFileSync(file, new Uint8Array(await z.arrayBuffer()));
    const out = execFileSync("python3", ["-c", `
import zipfile, sys, json
z = zipfile.ZipFile(sys.argv[1])
assert z.testzip() is None
print(json.dumps({n: len(z.read(n)) for n in z.namelist()}, ensure_ascii=False))
`, file]).toString();
    const got = JSON.parse(out);
    expect(got).toEqual({ "one-1080x1920.mp4": 300000, "ünïcode ✓.mp4": 6, "empty.bin": 0 });
    const readBack = execFileSync("python3", ["-c", `
import zipfile, sys
sys.stdout.buffer.write(zipfile.ZipFile(sys.argv[1]).read("one-1080x1920.mp4"))
`, file], { maxBuffer: 1e7 });
    expect(Buffer.compare(readBack, Buffer.from(big))).toBe(0);
  });
  it.runIf(hasPython)("is accepted by the system unzip tool when present", async () => {
    if (spawnSync("unzip", ["-v"]).status !== 0) return;
    const z = await createZip([{ name: "x.txt", blob: blobOf("abc") }]);
    const dir = mkdtempSync(join(tmpdir(), "zip-"));
    const file = join(dir, "t.zip");
    writeFileSync(file, new Uint8Array(await z.arrayBuffer()));
    expect(spawnSync("unzip", ["-tq", file]).status).toBe(0);
  });
});
