import { Router, Request, Response } from 'express';
import https from 'https';
import { BAG_TIMEOUT_MS, BAG_MAX_BYTES } from '../config.js';

const router = Router();
const userAgent = 'Configurator/2.17 (Macintosh; OS X 15.2; 24C5089c) AppleWebKit/0620.1.16.11.6';
const bagAgent = new https.Agent({ keepAlive: true });
const BAG_CACHE_TTL_MS = 10 * 60 * 1000;
const BAG_CACHE_MAX_ENTRIES = 256;
const bagCache = new Map<string, { plist: string; expiresAt: number }>();

// Proxy for Apple's bag endpoint.
// The bag response is public data (Apple service URLs, no credentials).
// Proxied server-side because init.itunes.apple.com requires TLS 1.3,
// which node-forge (browser-side TLS) does not support.
router.get('/bag', async (req: Request, res: Response) => {
  const guid = req.query.guid as string | undefined;
  if (!guid) {
    res.status(400).json({ error: 'Missing guid parameter' });
    return;
  }

  // Validate guid format (should be hex string)
  if (!/^[a-fA-F0-9]+$/.test(guid)) {
    res.status(400).json({ error: 'Invalid guid format' });
    return;
  }

  const cacheKey = guid.toLowerCase();
  if (!process.env.VITEST) {
    const cached = bagCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.type('text/xml').send(cached.plist);
      return;
    }
    bagCache.delete(cacheKey);
  }

  const url = `https://init.itunes.apple.com/bag.xml?guid=${encodeURIComponent(guid)}`;

  try {
    const body = await new Promise<string>((resolve, reject) => {
      const request = https.get(
        url,
        {
          agent: bagAgent,
          headers: {
            'User-Agent': userAgent,
            Accept: 'application/xml',
          },
          timeout: BAG_TIMEOUT_MS,
        },
        (resp) => {
          let data = '';
          let totalBytes = 0;

          resp.on('data', (chunk: Buffer) => {
            totalBytes += chunk.length;
            if (totalBytes > BAG_MAX_BYTES) {
              request.destroy();
              reject(new Error('Bag response too large'));
              return;
            }
            data += chunk;
          });
          resp.on('end', () => {
            if (resp.statusCode && resp.statusCode >= 400) {
              reject(new Error(`Bag upstream returned HTTP ${resp.statusCode}`));
              return;
            }
            resolve(data);
          });
          resp.on('error', reject);
        },
      );
      request.on('error', reject);
      request.on('timeout', () => {
        request.destroy();
        reject(new Error('Bag request timed out'));
      });
    });

    // Extract plist from XML wrapper
    const plistMatch = body.match(/<plist[\s\S]*<\/plist>/);
    if (!plistMatch) {
      res.status(502).json({ error: 'No plist found in bag response' });
      return;
    }

    // Return raw plist XML for the client to parse
    if (!process.env.VITEST) {
      if (bagCache.size >= BAG_CACHE_MAX_ENTRIES) {
        const oldestKey = bagCache.keys().next().value;
        if (oldestKey !== undefined) bagCache.delete(oldestKey);
      }
      bagCache.set(cacheKey, {
        plist: plistMatch[0],
        expiresAt: Date.now() + BAG_CACHE_TTL_MS,
      });
    }
    res.type('text/xml').send(plistMatch[0]);
  } catch (err) {
    console.error('Bag proxy error:', err instanceof Error ? err.message : err);
    res.status(502).json({ error: 'Bag request failed' });
  }
});

export default router;
