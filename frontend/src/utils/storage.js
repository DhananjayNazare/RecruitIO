// Load SheetJS once at module level
(function loadXLSX() {
  if (typeof window === "undefined" || window.__xlsxLoading) return;
  window.__xlsxLoading = true;
  const s = document.createElement("script");
  s.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
  s.onload = () => {
    window.__xlsxReady = true;
  };
  document.head.appendChild(s);
})();

// Low-level storage helpers — with in-memory cache for instant repeated reads
const _dbCache = new Map();
export const storage = {
  async get(key) {
    if (_dbCache.has(key)) return _dbCache.get(key);
    try {
      const r = await window.storage.get(key);
      const val = r ? JSON.parse(r.value) : null;
      _dbCache.set(key, val);
      return val;
    } catch {
      return null;
    }
  },
  async set(key, val) {
    _dbCache.set(key, val);
    try {
      await window.storage.set(key, JSON.stringify(val));
      return true;
    } catch {
      _dbCache.delete(key);
      return false;
    }
  },
  async del(key) {
    _dbCache.delete(key);
    try {
      await window.storage.delete(key);
      return true;
    } catch {
      return false;
    }
  },
  async list(prefix = "") {
    try {
      const r = await window.storage.list(prefix);
      return r?.keys || [];
    } catch {
      return [];
    }
  },
  invalidate(key) {
    _dbCache.delete(key);
  },
  invalidateAll() {
    _dbCache.clear();
  },
};
