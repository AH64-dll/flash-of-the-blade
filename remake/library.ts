// A single opt-in recording per browser profile. Reading a saved Blob never
// needs a file-system permission or the user's original path.
const name = 'forged-in-ember-library';
const storeName = 'recordings';
const slot = 'stage';

function openLibrary(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let abandoned = false;
    const open = indexedDB.open(name, 1);
    const timer = window.setTimeout(() => {
      abandoned = true;
      reject(new Error('Storage unavailable'));
    }, 3000);
    open.onupgradeneeded = () => open.result.createObjectStore(storeName);
    open.onsuccess = () => {
      clearTimeout(timer);
      if (abandoned) open.result.close();
      else resolve(open.result);
    };
    open.onerror = () => {
      clearTimeout(timer);
      reject(open.error);
    };
  });
}

// Resolve writes only when committed. A failed replacement leaves any previous
// copy intact, even if the browser has run out of local storage.
export async function recording(value?: Blob | null): Promise<Blob | undefined> {
  const db = await openLibrary();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, value === undefined ? 'readonly' : 'readwrite');
      const store = tx.objectStore(storeName);
      const read = value === undefined ? store.get(slot) : undefined;
      if (value === null) store.delete(slot);
      else if (value !== undefined) store.put(value, slot);
      tx.onabort = () => reject(tx.error);
      tx.oncomplete = () => resolve(read?.result);
    });
  } finally {
    db.close();
  }
}
