import { nativeStore, usesNativeStore } from './nativeStore';
import { withOperation } from '../store/operations';
import { apiPost } from '../api/client';
import { fetchStoreDownloadProduct } from './storeDownloadProduct';
import type { Account, Software, VersionMetadata } from '../types';

const VERSION_META_CACHE_MAX = 500;
const versionMetaCache = new Map<string, VersionMetadata>();

async function getVersionMetadataInternal(
  account: Account,
  app: Software,
  versionId: string,
): Promise<{ metadata: VersionMetadata; updatedCookies: typeof account.cookies }> {
  const cacheKey = `${app.id}:${versionId}`;
  const useCache = import.meta.env.MODE !== 'test';
  if (useCache) {
    const cached = versionMetaCache.get(cacheKey);
    if (cached) {
      return { metadata: cached, updatedCookies: account.cookies };
    }
  }

  if (usesNativeStore(account)) {
    if (app.kind !== 'mac-software') {
      try {
        const { dict, updatedCookies } = await fetchStoreDownloadProduct(account, app, versionId);
        if (!dict.failureType) {
          const songList = dict.songList as Record<string, any>[] | undefined;
          const url = songList?.[0]?.URL;
          if (typeof url === 'string' && url) {
            const metadata = await apiPost<VersionMetadata>('/api/apple/version-metadata', {
              downloadURL: url,
            });
            if (useCache) {
              if (versionMetaCache.size >= VERSION_META_CACHE_MAX) {
                const oldestKey = versionMetaCache.keys().next().value;
                if (oldestKey !== undefined) versionMetaCache.delete(oldestKey);
              }
              versionMetaCache.set(cacheKey, metadata);
            }
            return { metadata, updatedCookies };
          }
        }
      } catch {
        // Fall back to native metadata extraction when Node Range parsing fails.
      }
    }
    const result = await nativeStore('metadata', account, app, versionId);
    if (!result.metadata) throw new Error('Missing version metadata');
    if (useCache) {
      if (versionMetaCache.size >= VERSION_META_CACHE_MAX) {
        const oldestKey = versionMetaCache.keys().next().value;
        if (oldestKey !== undefined) versionMetaCache.delete(oldestKey);
      }
      versionMetaCache.set(cacheKey, result.metadata);
    }
    return { metadata: result.metadata, updatedCookies: result.cookies ?? account.cookies };
  }
  const { dict, updatedCookies } = await fetchStoreDownloadProduct(account, app, versionId);
  if (dict.failureType) {
    throw new Error(dict.customerMessage || `Store error ${dict.failureType}`);
  }
  const songList = dict.songList as Record<string, any>[] | undefined;
  if (!songList?.length) throw new Error('No items in response');
  const item = songList[0];
  if (typeof item.URL !== 'string' || !item.URL) throw new Error('Missing IPA download URL');
  const metadata = await apiPost<VersionMetadata>('/api/apple/version-metadata', {
    downloadURL: item.URL,
  });
  if (useCache) {
    if (versionMetaCache.size >= VERSION_META_CACHE_MAX) {
      const oldestKey = versionMetaCache.keys().next().value;
      if (oldestKey !== undefined) versionMetaCache.delete(oldestKey);
    }
    versionMetaCache.set(cacheKey, metadata);
  }
  return { metadata, updatedCookies };
}

export function getVersionMetadata(account: Account, app: Software, versionId: string) {
  return withOperation('metadata', () => getVersionMetadataInternal(account, app, versionId));
}
