import { describe, expect, test } from "vitest";
import { parseUserAgent } from "./ua";

const CHROME_WIN =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const CHROME_ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const SAFARI_IPAD =
  "Mozilla/5.0 (iPad; CPU OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Safari/604.1";
const EDGE_WIN =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0";
const FIREFOX_LINUX = "Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0";

describe("parseUserAgent", () => {
  test("Chrome di Windows desktop", () => {
    const r = parseUserAgent(CHROME_WIN);
    expect(r.browser).toBe("Chrome");
    expect(r.browserVersion).toBe("131.0.0.0");
    expect(r.os).toBe("Windows");
    expect(r.deviceType).toBe("desktop");
    expect(r.deviceLabel).toBe("Chrome 131.0.0.0 · Windows");
  });

  test("Chrome Android mobile", () => {
    const r = parseUserAgent(CHROME_ANDROID);
    expect(r.browser).toBe("Chrome");
    expect(r.os).toBe("Android");
    expect(r.deviceType).toBe("mobile");
  });

  test("Safari iPad terdeteksi tablet", () => {
    const r = parseUserAgent(SAFARI_IPAD);
    expect(r.browser).toBe("Safari");
    expect(r.browserVersion).toBe("17.1");
    expect(r.os).toBe("iOS");
    expect(r.deviceType).toBe("tablet");
  });

  test("Edge tidak salah jadi Chrome", () => {
    const r = parseUserAgent(EDGE_WIN);
    expect(r.browser).toBe("Edge");
    expect(r.browserVersion).toBe("131.0.0.0");
  });

  test("Firefox Linux", () => {
    const r = parseUserAgent(FIREFOX_LINUX);
    expect(r.browser).toBe("Firefox");
    expect(r.browserVersion).toBe("133.0");
    expect(r.os).toBe("Linux");
  });

  test("UA kosong tidak melempar error", () => {
    const r = parseUserAgent("");
    expect(r.browser).toBe("Lainnya");
    expect(r.browserVersion).toBe("");
    expect(r.os).toBe("Lainnya");
    expect(r.deviceType).toBe("desktop");
    expect(parseUserAgent(null).deviceType).toBe("desktop");
  });
});
