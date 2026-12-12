const DB_NAME = 'extract-colors-captures';
const DB_VERSION = 1;
const STORE_NAME = 'captures';
const MAX_STORED_SESSIONS = 5;

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Persists a screenshot capture session (with native Blob objects) in IndexedDB
 * and prunes old sessions beyond MAX_STORED_SESSIONS.
 *
 * @param {{ id: string, createdAt: number, format: string, pageTitle: string, pageUrl: string, blobs: Blob[] }} session
 * @returns {Promise<void>}
 */
export async function saveCaptureSession(session) {
  const db = await openDb();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(session);

      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => {
        const all = getAllReq.result.sort((a, b) => b.createdAt - a.createdAt);
        for (const stale of all.slice(MAX_STORED_SESSIONS)) {
          store.delete(stale.id);
        }
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/**
 * Loads a stored screenshot capture session by ID.
 *
 * @param {string} id
 * @returns {Promise<object | undefined>}
 */
export async function getCaptureSession(id) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}
