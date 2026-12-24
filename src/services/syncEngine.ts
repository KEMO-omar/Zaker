/**
 * syncEngine — طبقة المزامنة الآمنة بين الجهاز والسحابة.
 *
 * المشكلة القديمة: كل حفظ كان PUT للمصفوفة كلها، فأي تاب قديم يمسح شغل الأحدث.
 * الحل هنا:
 *  1) بنقرأ من السحابة كل مفتاح لوحده (بدل تحميل الجذر كامل بالنسخ الاحتياطية).
 *  2) كل عنصر ليه updatedAt، والدمج بياخد الأحدث لكل عنصر.
 *  3) الحذف بيتسجل في tombstones، فمفيش عنصر محذوف بيرجع تاني.
 *  4) قبل الحفظ بنقارن lastUpdated السحابي بآخر نسخة إحنا شفناها:
 *     لو السحابة أحدث، بنعمل دمج مش استبدال.
 */

export const FIREBASE_BASE = 'https://shapap-13c58-default-rtdb.firebaseio.com/shapap';

/** المفاتيح اللي التطبيق بيقرأها — النسخ الاحتياطية مش من ضمنها (عشان السرعة). */
export const DATA_KEYS = [
  'sessions',
  'exemptions',
  'weeklyTasks',
  'completedTaskIds',
  'archivedWeeks',
  'activeWeekStartKey',
  'lectures',
  'exams',
  'officialExams',
  'changelog',
  'subjects',
  'customAiInstructions',
  'displayTimeMode',
  'theme',
  'vizMode',
  'deletedItems'
] as const;

export type DataKey = (typeof DATA_KEYS)[number];

/** المجموعات اللي بتتعامل كقائمة كائنات لكل واحد id. */
export const ENTITY_COLLECTIONS = [
  'sessions',
  'exemptions',
  'weeklyTasks',
  'lectures',
  'exams',
  'officialExams',
  'archivedWeeks',
  'changelog',
  'subjects'
] as const;

export type EntityCollection = (typeof ENTITY_COLLECTIONS)[number];

export type Tombstones = Record<string, number>; // "exams:ex-1" -> ts

export interface MergeReport {
  cloudNewer: boolean;
  localNewer: boolean;
  mergedCollections: string[];
  conflicts: string[];
}

const META_KEY = 'kareem_sync_meta_v1';
const SNAP_KEY = 'kareem_sync_snapshot_v1';

interface SyncMeta {
  lastCloudUpdated: number;
  lastLocalSaved: number;
  lastFingerprints: Record<string, Record<string, string>>;
}

function readMeta(): SyncMeta {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        lastCloudUpdated: Number(parsed.lastCloudUpdated) || 0,
        lastLocalSaved: Number(parsed.lastLocalSaved) || 0,
        lastFingerprints: parsed.lastFingerprints || {}
      };
    }
  } catch {}
  return { lastCloudUpdated: 0, lastLocalSaved: 0, lastFingerprints: {} };
}

function writeMeta(meta: SyncMeta) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {}
}

/** بصمة صغيرة لكل عنصر — بتتخزن بدل نسخة كاملة عشان نوفر مساحة التخزين المحلي. */
export function fingerprint(value: unknown): string {
  const str = JSON.stringify(value) || '';
  let h1 = 5381;
  let h2 = 52711;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = (h1 * 33) ^ c;
    h2 = (h2 * 31) ^ c;
  }
  return `${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}:${str.length}`;
}

export function entityId(collection: string, item: any): string | null {
  if (!item) return null;
  if (collection === 'sessions') {
    return String(item.fbKey || item.id || (item.tsStart ? `ts_${item.tsStart}` : '') || '') || null;
  }
  if (collection === 'exemptions') {
    return String(item.fbKey || item.id || (item.timestamp ? `exm_${item.timestamp}` : '') || '') || null;
  }
  if (item.id !== undefined && item.id !== null) return String(item.id);
  return null;
}

export function toArrayValue(val: any): any[] {
  if (!val) return [];
  if (Array.isArray(val)) return val.filter(Boolean);
  if (typeof val === 'object') return Object.values(val).filter(Boolean);
  return [];
}

/** يقارن الحالة الجديدة بآخر حالة إحنا حفظناها، ويرجّع اللي اتغير واتحذف. */
export function diffAgainstSnapshot(
  collections: Record<string, any[]>,
  fingerprints: Record<string, Record<string, string>>
): { changed: Record<string, string[]>; removed: Record<string, string[]> } {
  const changed: Record<string, string[]> = {};
  const removed: Record<string, string[]> = {};

  ENTITY_COLLECTIONS.forEach((col) => {
    const list = toArrayValue(collections[col]);
    const prev = fingerprints[col] || {};
    const seen = new Set<string>();
    changed[col] = [];
    removed[col] = [];
    list.forEach((item) => {
      const id = entityId(col, item);
      if (!id) return;
      seen.add(id);
      if (prev[id] !== fingerprint(item)) changed[col].push(id);
    });
    Object.keys(prev).forEach((id) => {
      if (!seen.has(id)) removed[col].push(id);
    });
  });

  return { changed, removed };
}

export function buildFingerprints(collections: Record<string, any[]>): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  ENTITY_COLLECTIONS.forEach((col) => {
    out[col] = {};
    toArrayValue(collections[col]).forEach((item) => {
      const id = entityId(col, item);
      if (id) out[col][id] = fingerprint(item);
    });
  });
  return out;
}

/**
 * دمج مجموعة: لكل id ناخد النسخة الأحدث بـ updatedAt.
 * العنصر المحلي اللي اتغير على الجهاز ده بيتاخد كأحدث حتى لو السحابة معاها updatedAt أحدث
 * (المستخدم عدّله دلوقتي، مش عايزين نضيّع تعديله) — وبنحدّث الـ updatedAt بتاعه.
 */
export function mergeCollection(
  cloudList: any[],
  localList: any[],
  opts: { locallyChanged: Set<string>; locallyRemoved: Set<string>; now: number }
): { merged: any[]; conflicts: string[] } {
  const cloudById = new Map<string, any>();
  toArrayValue(cloudList).forEach((item) => {
    const id = entityId('', item);
    const key = id || (item && item.id ? String(item.id) : '');
    if (key) cloudById.set(key, item);
  });

  const merged: any[] = [];
  const conflicts: string[] = [];
  const handled = new Set<string>();

  toArrayValue(localList).forEach((item) => {
    const id = item && item.id !== undefined ? String(item.id) : '';
    const cloudItem = id ? cloudById.get(id) : undefined;
    handled.add(id);
    if (opts.locallyRemoved.has(id)) return;

    if (!cloudItem) {
      merged.push(item);
      return;
    }

    const localTs = Number(item.updatedAt) || 0;
    const cloudTs = Number(cloudItem.updatedAt) || 0;

    if (opts.locallyChanged.has(id)) {
      if (cloudTs > localTs && cloudTs > 0) conflicts.push(id);
      merged.push({ ...item, updatedAt: opts.now });
    } else if (cloudTs > localTs) {
      merged.push(cloudItem);
    } else {
      merged.push(item);
    }
  });

  cloudById.forEach((cloudItem, id) => {
    if (!handled.has(id)) merged.push(cloudItem);
  });

  return { merged, conflicts };
}

export function applyTombstones(list: any[], collection: string, tombstones: Tombstones): any[] {
  return toArrayValue(list).filter((item) => {
    const id = entityId(collection, item);
    if (!id) return true;
    const deadTs = tombstones[`${collection}:${id}`];
    if (!deadTs) return true;
    return (Number(item.updatedAt) || 0) > deadTs;
  });
}

export function mergeTombstones(a: Tombstones = {}, b: Tombstones = {}): Tombstones {
  const out: Tombstones = { ...a };
  Object.entries(b).forEach(([k, v]) => {
    out[k] = Math.max(Number(out[k]) || 0, Number(v) || 0);
  });
  return out;
}

export async function fetchJsonWithTimeout(url: string, timeoutMs = 6000): Promise<any> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return { __error: res.status };
    return await res.json();
  } catch {
    return { __error: 'network' };
  } finally {
    clearTimeout(id);
  }
}

/** قراءة كل مفاتيح البيانات بالتوازي — بدون النسخ الاحتياطية (توفير ~120 ميجا في كل فتحة). */
export async function fetchCloudData(): Promise<{ data: Record<string, any>; lastUpdated: number; ok: boolean }> {
  // الامتحانات بتحمل صور شهادات (base64) فبتاخد وقت أطول — مهلة أوسع عشان متسقطش
  const HEAVY_KEYS: Record<string, number> = { exams: 45000, lectures: 15000, changelog: 15000, archivedWeeks: 15000 };
  const results = await Promise.all(
    DATA_KEYS.map(async (key) => [
      key,
      await fetchJsonWithTimeout(`${FIREBASE_BASE}/${key}.json`, HEAVY_KEYS[key] || 12000)
    ] as const)
  );
  const meta = await fetchJsonWithTimeout(`${FIREBASE_BASE}/lastUpdated.json`, 5000);

  const data: Record<string, any> = {};
  let ok = false;
  results.forEach(([key, value]) => {
    if (value && value.__error === undefined) {
      ok = true;
      data[key] = value;
    }
  });
  const lastUpdated = typeof meta === 'number' ? meta : 0;
  return { data, lastUpdated, ok };
}

/** قائمة النسخ الاحتياطية بأسماء فقط (shallow) — مش بنحمّل 129 ميجا عشان نعرض القائمة. */
export async function fetchBackupKeys(): Promise<string[]> {
  const shallow = await fetchJsonWithTimeout(`${FIREBASE_BASE}/backups.json?shallow=true`, 8000);
  if (shallow && typeof shallow === 'object' && !shallow.__error) {
    return Object.keys(shallow).sort().reverse();
  }
  return [];
}

export async function fetchBackupEntry(key: string): Promise<any | null> {
  const entry = await fetchJsonWithTimeout(`${FIREBASE_BASE}/backups/${encodeURIComponent(key)}.json`, 15000);
  if (!entry || entry.__error) return null;
  return entry;
}

export function getSyncMeta() {
  return readMeta();
}

export function setCloudUpdated(ts: number) {
  const meta = readMeta();
  meta.lastCloudUpdated = ts;
  writeMeta(meta);
}

export function setLocalSaved(ts: number, fingerprints: Record<string, Record<string, string>>) {
  const meta = readMeta();
  meta.lastLocalSaved = ts;
  meta.lastFingerprints = fingerprints;
  writeMeta(meta);
}

export function getStoredFingerprints(): Record<string, Record<string, string>> {
  return readMeta().lastFingerprints;
}
