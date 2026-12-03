/** Keep all references, including archived/returned reports and claim evidence. */
export function referencedImageUrls(records) {
  const urls = new Set();
  for (const record of records) {
    if (typeof record.imageUrl === 'string') urls.add(record.imageUrl);
    if (Array.isArray(record.proofImageUrls)) for (const url of record.proofImageUrls) if (typeof url === 'string') urls.add(url);
  }
  return urls;
}
export function orphanCandidate(asset, references, now) {
  return asset.status === 'ready' && typeof asset.imageUrl === 'string' && !references.has(asset.imageUrl)
    && typeof asset.createdAt?.toMillis === 'function' && now - asset.createdAt.toMillis() >= 86400000;
}
