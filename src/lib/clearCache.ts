/**
 * Browser Cache, Service Worker, and Storage Purge Utility
 */
export async function clearAllAppCaches(): Promise<void> {
  // 1. Purge all CacheStorage caches (Workbox, PWA, Google Fonts, asset caches)
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map(key => caches.delete(key)));
      console.log(`[Cache Purge] Successfully deleted ${keys.length} cache instances:`, keys);
    } catch (e) {
      console.warn('[Cache Purge] Error deleting caches:', e);
    }
  }

  // 2. Unregister all active Service Workers
  if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map(reg => reg.unregister()));
      console.log(`[Cache Purge] Successfully unregistered ${registrations.length} service workers.`);
    } catch (e) {
      console.warn('[Cache Purge] Error unregistering service workers:', e);
    }
  }

  // 3. Clear sessionStorage and temp keys
  try {
    sessionStorage.clear();
  } catch (e) {
    // ignore
  }

  // 4. Force a hard reload from the server
  window.location.reload();
}
