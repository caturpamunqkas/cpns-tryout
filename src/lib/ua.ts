export type DeviceType = "mobile" | "tablet" | "desktop";

export interface UaInfo {
  browser: string;
  browserVersion: string;
  os: string;
  deviceType: DeviceType;
  /** Label ringkas untuk tabel admin, mis. "Chrome 131 · Windows". */
  deviceLabel: string;
}

function pickVersion(ua: string, re: RegExp): string {
  const m = ua.match(re);
  return m?.[1] ?? "";
}

/**
 * Urai User-Agent menjadi browser + versi, OS, dan jenis perangkat.
 * Tidak pernah melempar error: UA kosong/aneh mengembalikan "Lainnya" + desktop.
 */
export function parseUserAgent(uaRaw?: string | null): UaInfo {
  const ua = (uaRaw ?? "").trim();

  let browser = "Lainnya";
  let browserVersion = "";

  if (/Edg\//i.test(ua)) {
    browser = "Edge";
    browserVersion = pickVersion(ua, /Edg\/([\d.]+)/i);
  } else if (/OPR\//i.test(ua)) {
    browser = "Opera";
    browserVersion = pickVersion(ua, /OPR\/([\d.]+)/i);
  } else if (/Firefox\//i.test(ua)) {
    browser = "Firefox";
    browserVersion = pickVersion(ua, /Firefox\/([\d.]+)/i);
  } else if (/Chrome\//i.test(ua)) {
    browser = "Chrome";
    browserVersion = pickVersion(ua, /Chrome\/([\d.]+)/i);
  } else if (/Safari\//i.test(ua)) {
    browser = "Safari";
    // Safari: "Version/17.1 Safari/605.1.15" — versi produk ada di Version/.
    browserVersion = pickVersion(ua, /Version\/([\d.]+)/i) || pickVersion(ua, /Safari\/([\d.]+)/i);
  }

  let os = "Lainnya";
  if (/Windows NT/i.test(ua)) os = "Windows";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Mac OS X/i.test(ua)) os = "macOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  let deviceType: DeviceType = "desktop";
  if (/iPad/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) {
    deviceType = "tablet";
  } else if (/Mobi|iPhone|iPod|Android/i.test(ua)) {
    deviceType = "mobile";
  }

  const browserLabel = browserVersion ? `${browser} ${browserVersion}` : browser;
  const deviceLabel = `${browserLabel} · ${os}`;

  return { browser, browserVersion, os, deviceType, deviceLabel };
}
