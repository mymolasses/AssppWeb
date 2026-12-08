import type { OwnedAppItem, Software } from '../types';

export function createDelistedSoftwarePlaceholder(appId: number): Software {
  return {
    id: appId,
    bundleID: '',
    name: `App #${appId}`,
    version: '—',
    price: -1,
    artistName: 'App Store',
    sellerName: '—',
    description: '',
    averageUserRating: 0,
    userRatingCount: 0,
    artworkUrl: '',
    screenshotUrls: [],
    minimumOsVersion: '—',
    releaseDate: '',
    primaryGenreName: 'App',
  };
}

export function softwareFromOwnedApp(item: OwnedAppItem): Software {
  return {
    id: item.id,
    bundleID: item.bundleID || '',
    name: item.name || `App #${item.id}`,
    version: item.version || '—',
    price: 0,
    artistName: item.bundleID || `ID ${item.id}`,
    sellerName: item.bundleID || '—',
    description: '',
    averageUserRating: 0,
    userRatingCount: 0,
    artworkUrl: '',
    screenshotUrls: [],
    minimumOsVersion: '—',
    releaseDate: item.purchaseDate || '',
    primaryGenreName: 'Purchased',
  };
}

export function isDelistedPlaceholder(app: Software): boolean {
  return app.bundleID === '' && app.artworkUrl === '';
}
