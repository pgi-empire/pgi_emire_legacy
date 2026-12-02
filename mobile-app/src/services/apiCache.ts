import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from './api';

interface CacheEntry<T = any> {
  data: T;
  timestamp: number;
}

const MEMORY_CACHE = new Map<string, CacheEntry>();
const IN_FLIGHT_REQUESTS = new Map<string, Promise<any>>();
const ASYNC_STORAGE_PREFIX = '@pgi_cache:';
const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 minutes

export interface CachedGetOptions<T = any> {
  ttlMs?: number;
  forceRefresh?: boolean;
  onBackgroundUpdate?: (data: T) => void;
}

export const apiCache = {
  /**
   * Get cached data with stale-while-revalidate pattern.
   * If fresh data exists in memory or disk, returns it immediately (0ms latency).
   * If stale, returns cached data and refreshes in the background.
   */
  async get<T = any>(path: string, options: CachedGetOptions<T> = {}): Promise<T> {
    const { ttlMs = DEFAULT_TTL_MS, forceRefresh = false, onBackgroundUpdate } = options;
    const now = Date.now();

    // 1. Fast In-Memory Cache Check
    const memoryHit = MEMORY_CACHE.get(path);
    if (!forceRefresh && memoryHit) {
      const isFresh = now - memoryHit.timestamp < ttlMs;
      if (isFresh) {
        return memoryHit.data as T;
      }

      // Stale data exists: return immediately and trigger background refresh (SWR)
      this.refreshInBackground(path, onBackgroundUpdate);
      return memoryHit.data as T;
    }

    // 2. Persistent AsyncStorage Check (cold start)
    if (!forceRefresh) {
      try {
        const storedStr = await AsyncStorage.getItem(`${ASYNC_STORAGE_PREFIX}${path}`);
        if (storedStr) {
          const entry: CacheEntry<T> = JSON.parse(storedStr);
          MEMORY_CACHE.set(path, entry);

          const isFresh = now - entry.timestamp < ttlMs;
          if (isFresh) {
            return entry.data;
          }

          // Stale data from disk: return instantly and refresh in background
          this.refreshInBackground(path, onBackgroundUpdate);
          return entry.data;
        }
      } catch (err) {
        // Fallback to network on parse/storage error
      }
    }

    // 3. Cache Miss: Deduplicate in-flight network requests for the same path
    const existingInFlight = IN_FLIGHT_REQUESTS.get(path);
    if (existingInFlight) {
      return existingInFlight as Promise<T>;
    }

    const fetchPromise = api
      .get<T>(path)
      .then(async (data) => {
        await this.set(path, data);
        return data;
      })
      .finally(() => {
        IN_FLIGHT_REQUESTS.delete(path);
      });

    IN_FLIGHT_REQUESTS.set(path, fetchPromise);
    return fetchPromise;
  },

  /**
   * Stores data in memory and persistent storage
   */
  async set<T = any>(path: string, data: T): Promise<void> {
    const entry: CacheEntry<T> = {
      data,
      timestamp: Date.now(),
    };
    MEMORY_CACHE.set(path, entry);
    try {
      await AsyncStorage.setItem(`${ASYNC_STORAGE_PREFIX}${path}`, JSON.stringify(entry));
    } catch (err) {
      console.warn('[apiCache] AsyncStorage write error for:', path, err);
    }
  },

  /**
   * Non-blocking background revalidation
   */
  async refreshInBackground<T = any>(
    path: string,
    onBackgroundUpdate?: (data: T) => void
  ): Promise<void> {
    try {
      let fetchPromise = IN_FLIGHT_REQUESTS.get(path) as Promise<T> | undefined;
      if (!fetchPromise) {
        fetchPromise = api
          .get<T>(path)
          .then(async (data) => {
            await this.set(path, data);
            return data;
          })
          .finally(() => {
            IN_FLIGHT_REQUESTS.delete(path);
          });
        IN_FLIGHT_REQUESTS.set(path, fetchPromise);
      }
      const freshData = await fetchPromise;
      if (onBackgroundUpdate) {
        onBackgroundUpdate(freshData);
      }
    } catch (err) {
      // Background refresh failure is non-fatal; existing cached data remains
    }
  },

  /**
   * Prefetch multiple slow-changing endpoints in the background (post-login / on Home mount)
   */
  async prefetch(endpoints: string[]): Promise<void> {
    const promises = endpoints.map(async (path) => {
      try {
        const memoryHit = MEMORY_CACHE.get(path);
        if (!memoryHit || Date.now() - memoryHit.timestamp >= DEFAULT_TTL_MS) {
          const data = await api.get(path);
          await this.set(path, data);
        }
      } catch {
        // Prefetch errors are silently ignored
      }
    });

    await Promise.allSettled(promises);
  },

  /**
   * Invalidate specific path or entire cache
   */
  async invalidate(path?: string): Promise<void> {
    if (path) {
      MEMORY_CACHE.delete(path);
      try {
        await AsyncStorage.removeItem(`${ASYNC_STORAGE_PREFIX}${path}`);
      } catch {}
    } else {
      MEMORY_CACHE.clear();
      try {
        const keys = await AsyncStorage.getAllKeys();
        const pgiKeys = keys.filter((k) => k.startsWith(ASYNC_STORAGE_PREFIX));
        if (pgiKeys.length > 0) {
          await AsyncStorage.multiRemove(pgiKeys);
        }
      } catch {}
    }
  },
};
