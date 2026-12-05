import { withOperation } from '../store/operations';
import { nativeStore, usesNativeStore } from './nativeStore';
import { fetchStoreDownloadProduct } from './storeDownloadProduct';
import type { Account, Software } from '../types';

async function listVersionsInternal(
  account: Account,
  app: Software,
): Promise<{ versions: string[]; updatedCookies: typeof account.cookies }> {
  if (usesNativeStore(account)) {
    const result = await nativeStore('versions', account, app);
    if (!Array.isArray(result.versions) || result.versions.length === 0) {
      throw new Error('No versions found');
    }
    return {
      versions: [...result.versions].reverse(),
      updatedCookies: result.cookies ?? account.cookies,
    };
  }

  const { dict, updatedCookies } = await fetchStoreDownloadProduct(account, app);
  if (dict.failureType) {
    throw new Error(dict.customerMessage || `Store error ${dict.failureType}`);
  }
  const songList = dict.songList;
  if (!Array.isArray(songList) || songList.length === 0) {
    throw new Error('No items in response');
  }

  const item = songList[0];
  const metadata = item.metadata as Record<string, any>;
  if (!metadata) {
    throw new Error('Missing version identifiers');
  }

  const identifiers = metadata.softwareVersionExternalIdentifiers as any[];
  if (!Array.isArray(identifiers)) {
    throw new Error('Missing version identifiers');
  }

  const versions = identifiers.map((id) => String(id)).reverse();
  if (versions.length === 0) {
    throw new Error('No versions found');
  }

  return { versions, updatedCookies };
}

export function listVersions(account: Account, app: Software) {
  return withOperation('versions', () => listVersionsInternal(account, app));
}
