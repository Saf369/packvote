/**
 * Deterministic, dependency-free fingerprinting. This is not a security hash;
 * it is used only to avoid repeating an identical paid Gemini request.
 */
export function stableStringify(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const entries = Object.keys(value)
    .sort()
    .filter((key) => value[key] !== undefined)
    .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`);
  return `{${entries.join(",")}}`;
}

export function stableFingerprint(value) {
  const input = stableStringify(value);
  let hash1 = 0x811c9dc5;
  let hash2 = 0x01000193;
  for (let index = 0; index < input.length; index += 1) {
    const code = input.charCodeAt(index);
    hash1 = Math.imul(hash1 ^ code, 0x01000193) >>> 0;
    hash2 = Math.imul(hash2 + code, 0x85ebca6b) >>> 0;
    hash2 = (hash2 ^ (hash2 >>> 13)) >>> 0;
  }
  return `${hash1.toString(16).padStart(8, "0")}${hash2.toString(16).padStart(8, "0")}`;
}

export function stableBucket(value, buckets) {
  if (!Number.isInteger(buckets) || buckets <= 0) return 0;
  const fingerprint = stableFingerprint(value);
  return Number.parseInt(fingerprint.slice(0, 8), 16) % buckets;
}
