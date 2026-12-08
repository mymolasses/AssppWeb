export interface Software {
  id: number;
  bundleID: string;
  name: string;
  version: string;
  kind?: string;
  price?: number;
  artistName: string;
  sellerName: string;
  description: string;
  averageUserRating: number;
  userRatingCount: number;
  artworkUrl: string;
  screenshotUrls: string[];
  minimumOsVersion: string;
  fileSizeBytes?: string;
  releaseDate: string;
  releaseNotes?: string;
  formattedPrice?: string;
  primaryGenreName: string;
}

export interface Cookie {
  name: string;
  value: string;
  path: string;
  domain?: string;
  expiresAt?: number;
  httpOnly: boolean;
  secure: boolean;
}

export interface Account {
  authMethod?: 'browser' | 'native';
  nativeState?: string;
  storeCountry?: string;
  email: string;
  password: string;
  appleId: string;
  store: string;
  firstName: string;
  lastName: string;
  passwordToken: string;
  directoryServicesIdentifier: string;
  cookies: Cookie[];
  deviceIdentifier: string;
  pod?: string;
}

export interface Sinf {
  id: number;
  sinf: string; // base64
}

export interface IpaSigningInfo {
  profileType: "enterprise" | "ad-hoc" | "development" | "app-store" | "missing";
  likelyOtaInstallable: boolean;
  hasEmbeddedProvision: boolean;
  hasCodeSignature: boolean;
  profileName?: string;
  teamName?: string;
  teamIdentifiers: string[];
  appIdName?: string;
  provisionedDeviceCount?: number;
  provisionBundleID?: string;
  createdAt?: string;
  expiresAt?: string;
  entitlements: {
    applicationIdentifier?: string;
    teamIdentifier?: string;
    getTaskAllow: boolean;
  };
  certificates: {
    subject: string;
    issuer: string;
    validFrom: string;
    validTo: string;
    fingerprint256: string;
  }[];
  warnings: string[];
}

export interface DownloadOutput {
  downloadURL: string;
  artworkURL?: string;
  bundleID?: string;
  itemName?: string;
  artistName?: string;
  sinfs: Sinf[];
  bundleShortVersionString: string;
  bundleVersion: string;
  iTunesMetadata?: string;
}

export interface OwnedAppItem {
  id: number;
  bundleID: string;
  name: string;
  version?: string;
  purchaseDate?: string;
  kind?: string;
}

export interface VersionMetadata {
  displayVersion: string;
  date: string;
  dateSource: 'file-modified' | 'package';
}

export interface DownloadTask {
  storefrontId?: string;
  storefrontSource?: 'download' | 'ipa-metadata' | 'account';
  globallyVisible?: boolean;
  favorite?: boolean;
  retentionStartedAt?: string;
  canManage?: boolean;
  id: string;
  software: Software;
  displayName?: string;
  originalFileName?: string;
  accountHash: string;
  status: 'pending' | 'downloading' | 'paused' | 'injecting' | 'completed' | 'failed';
  progress: number;
  speed: string;
  error?: string;
  hasFile?: boolean;
  signingInfo?: IpaSigningInfo;
  createdAt: string;
}

export interface PackageInfo {
  storefrontId?: string;
  storefrontSource?: 'download' | 'ipa-metadata' | 'account';
  id: string;
  software: Software;
  displayName?: string;
  originalFileName?: string;
  accountHash: string;
  fileSize: number;
  createdAt: string;
}
