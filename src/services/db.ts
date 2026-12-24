/**
 * db — القراءة والحفظ الآمن.
 * بيستخدم syncEngine عشان يمنع تاب قديم إنه يمسح شغل أحدث.
 */
import {
  DATA_KEYS,
  ENTITY_COLLECTIONS,
  buildFingerprints,
  diffAgainstSnapshot,
  entityId,
  fetchCloudData,
  getSyncMeta,
  mergeTombstones,
  setCloudUpdated,
  setLocalSaved,
  toArrayValue,
  type Tombstones
} from './syncEngine';

const CACHE_KEY = 'kareem_db_cache';
const PENDING_KEY = 'kareem_pending_offline_sync';

function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export function readCache(): any {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return null;
}

export function writeCache(data: any) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // التخزين المحلي اتملى: بنشيل صور الشهادات من الكاش بس (السحابة فيها الأصل)
    try {
      const slim = {
        ...data,
        exams: toArrayValue(data?.exams).map((ex: any) =>
          ex && typeof ex.certificateImage === 'string' && ex.certificateImage.length > 40000
            ? { ...ex, certificateImage: '' }
            : ex
        )
      };
      localStorage.setItem(CACHE_KEY, JSON.stringify(slim));
    } catch {}
  }
}

export function markPending(pending: boolean) {
  try {
    if (pending) localStorage.setItem(PENDING_KEY, '1');
    else localStorage.removeItem(PENDING_KEY);
    window.dispatchEvent(new CustomEvent('kareem-pending-sync-changed', { detail: pending }));
  } catch {}
}

export function isPending(): boolean {
  try {
    return localStorage.getItem(PENDING_KEY) === '1';
  } catch {
    return false;
  }
}

export interface SyncState {
  cloudUpdated: number;
  localSaved: number;
  mode: 'cloud' | 'local' | 'merged' | 'offline';
  conflicts: number;
}

let lastState: SyncState = { cloudUpdated: 0, localSaved: 0, mode: 'local', conflicts: 0 };

export function getSyncState(): SyncState {
  return lastState;
}

/** بيضيف updatedAt للعناصر اللي المستخدم عدّلها على الجهاز ده بس. */
function stampChanged(data: Record<string, any>, changed: Record<string, string[]>, now: number) {
  const out: Record<string, any> = { ...data };
  ENTITY_COLLECTIONS.forEach((col) => {
    const ids = new Set(changed[col] || []);
    if (ids.size === 0) return;
    out[col] = toArrayValue(data[col]).map((item) => {
      const id = entityId(col, item);
      if (id && ids.has(id)) return { ...item, updatedAt: now };
      return item;
    });
  });
  return out;
}

/** دمج بسيط وآمن: اتحاد بالـ id، الأحدث updatedAt يكسب، والمحذوف بالـ tombstone مبيظهرش. */
function mergeData(cloud: Record<string, any>, local: Record<string, any>, now: number) {
  const out: Record<string, any> = {};
  const tombstones: Tombstones = mergeTombstones(
    (cloud.deletedItems || {}) as Tombstones,
    (local.deletedItems || {}) as Tombstones
  );

  ENTITY_COLLECTIONS.forEach((col) => {
    const byId = new Map<string, any>();
    const order: string[] = [];
    const push = (item: any) => {
      const id = entityId(col, item);
      if (!id) return;
      const existing = byId.get(id);
      if (!existing) {
        byId.set(id, item);
        order.push(id);
      } else {
        const a = Number(existing.updatedAt) || 0;
        const b = Number(item.updatedAt) || 0;
        if (b > a) byId.set(id, item);
      }
    };
    toArrayValue(cloud[col]).forEach(push);
    toArrayValue(local[col]).forEach(push);

    const list: any[] = [];
    order.forEach((id) => {
      const item = byId.get(id);
      if (!item) return;
      const dead = tombstones[`${col}:${id}`];
      if (dead && (Number(item.updatedAt) || 0) <= dead) return;
      list.push(item);
    });
    out[col] = list;
  });

  // مفاتيح مش مجموعات: السحابة تكسب لو أحدث، وإلا المحلي
  const cloudTs = Number(cloud.__lastUpdated) || 0;
  const localTs = Number(local.__lastUpdated) || 0;
  ['completedTaskIds', 'activeWeekStartKey', 'customAiInstructions', 'displayTimeMode', 'theme', 'vizMode'].forEach((key) => {
    if (key === 'completedTaskIds') {
      const set = new Set<string>();
      toArrayValue(cloud[key]).forEach((v: any) => set.add(String(v)));
      toArrayValue(local[key]).forEach((v: any) => set.add(String(v)));
      out[key] = Array.from(set);
      return;
    }
    out[key] = cloudTs >= localTs ? cloud[key] : local[key];
    if (out[key] === undefined) out[key] = local[key];
  });

  out.deletedItems = tombstones;
  return out;
}

/** قراءة: السحابة أولاً، مع دمج أي تعديلات محلية لسه ما اتحفظتش. */
export async function dbFetchDbData(): Promise<any> {
  const cached = readCache();
  if (isOffline()) {
    lastState = { ...lastState, mode: 'offline' };
    return cached;
  }

  const meta = getSyncMeta();
  const cloud = await fetchCloudData();
  if (!cloud.ok) {
    lastState = { ...lastState, mode: 'offline' };
    return cached;
  }

  const cloudData: Record<string, any> = { ...cloud.data, __lastUpdated: cloud.lastUpdated };
  const pending = isPending();
  const { changed } = diffAgainstSnapshot(cached || {}, meta.lastFingerprints);
  const hasLocalEdits = pending && Object.values(changed).some((ids) => ids.length > 0);

  let result: Record<string, any>;
  if (cached && hasLocalEdits) {
    result = mergeData(cloudData, cached, Date.now());
    lastState = { ...lastState, mode: 'merged', conflicts: 0 };
  } else {
    // مفيش تعديلات محلية معلّقة: السحابة هي الحقيقة، بس بنكمّل بالكاش لو مفتاح ناقص
    result = mergeData(cloudData, {}, Date.now());
    lastState = { ...lastState, mode: 'cloud', conflicts: 0 };
  }

  result.__lastUpdated = cloud.lastUpdated;
  writeCache(result);
  setCloudUpdated(cloud.lastUpdated);
  setLocalSaved(Date.now(), buildFingerprints(result));
  markPending(false);
  lastState = {
    cloudUpdated: cloud.lastUpdated,
    localSaved: Date.now(),
    mode: lastState.mode,
    conflicts: lastState.conflicts
  };
  return result;
}

/** حفظ: بيوقف لو مفيش تغيير حقيقي، وبيدمج لو السحابة اتغيرت من جهاز تاني. */
export async function dbSaveDbData(data: Record<string, any>): Promise<boolean> {
  writeCache(data);

  if (isOffline()) {
    markPending(true);
    return false;
  }

  const now = Date.now();
  const meta = getSyncMeta();
  const { changed } = diffAgainstSnapshot(data, meta.lastFingerprints);
  const changedCount = Object.values(changed).reduce((sum, ids) => sum + ids.length, 0);

  // مفيش أي تعديل من الجهاز ده؟ يبقى مفيش داعي نكتب فوق السحابة خالص.
  if (changedCount === 0) {
    const probe = await fetchCloudData();
    if (probe.ok && probe.lastUpdated > meta.lastCloudUpdated) {
      lastState = { ...lastState, mode: 'cloud' };
      setCloudUpdated(probe.lastUpdated);
      return true;
    }
    return true;
  }

  let payload = stampChanged(data, changed, now);

  // لو السحابة اتعدلت من جهاز تاني بعد آخر قراءة، بندمج الأول بدل ما نكتب فوقها
  const cloud = await fetchCloudData();
  if (cloud.ok) {
    if (cloud.lastUpdated > meta.lastCloudUpdated) {
      const merged = mergeData({ ...cloud.data, __lastUpdated: cloud.lastUpdated }, payload, now);
      // العناصر اللي المستخدم عدّلها هنا تفضل أحدث
      ENTITY_COLLECTIONS.forEach((col) => {
        const ids = new Set(changed[col] || []);
        if (!ids.size) return;
        merged[col] = toArrayValue(merged[col]).map((item: any) => {
          const id = entityId(col, item);
          return id && ids.has(id) ? { ...item, updatedAt: now } : item;
        });
      });
      payload = merged;
      lastState = { ...lastState, mode: 'merged' };
    }
    setCloudUpdated(cloud.lastUpdated);
  }

  const examsObj: Record<string, any> = {};
  toArrayValue(payload.exams).forEach((e: any) => {
    if (e && e.id) examsObj[e.id] = e;
  });
  const sessionsObj: Record<string, any> = {};
  toArrayValue(payload.sessions).forEach((s: any) => {
    const k = s.fbKey || s.id || (s.tsStart ? `ts_${s.tsStart}` : null);
    if (k) sessionsObj[k] = s;
  });
  const exemptionsObj: Record<string, any> = {};
  toArrayValue(payload.exemptions).forEach((x: any) => {
    const k = x.fbKey || x.id || (x.timestamp ? `exm_${x.timestamp}` : null);
    if (k) exemptionsObj[k] = x;
  });

  const base = 'https://shapap-13c58-default-rtdb.firebaseio.com/shapap';
  const writes: Promise<Response>[] = [];
  const put = (path: string, body: any) =>
    writes.push(
      fetch(`${base}/${path}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      }).catch(() => new Response(null, { status: 0 }))
    );

  put('exams', examsObj);
  put('sessions', sessionsObj);
  put('exemptions', exemptionsObj);
  put('weeklyTasks', toArrayValue(payload.weeklyTasks));
  put('completedTaskIds', toArrayValue(payload.completedTaskIds));
  put('lectures', toArrayValue(payload.lectures));
  put('archivedWeeks', toArrayValue(payload.archivedWeeks));
  put('officialExams', toArrayValue(payload.officialExams));
  put('changelog', toArrayValue(payload.changelog).slice(0, 400));
  put('subjects', toArrayValue(payload.subjects));
  put('deletedItems', payload.deletedItems || {});
  put('customAiInstructions', payload.customAiInstructions || '');
  if (payload.activeWeekStartKey) put('activeWeekStartKey', payload.activeWeekStartKey);
  if (payload.displayTimeMode) put('displayTimeMode', payload.displayTimeMode);
  if (payload.theme) put('theme', payload.theme);
  if (payload.vizMode) put('vizMode', payload.vizMode);
  put('lastUpdated', now);

  const results = await Promise.all(writes);
  const ok = results.some((r) => r && r.ok);

  if (ok) {
    markPending(false);
    setLocalSaved(now, buildFingerprints(payload));
    setCloudUpdated(now);
    lastState = { cloudUpdated: now, localSaved: now, mode: lastState.mode, conflicts: 0 };
  } else {
    markPending(true);
  }
  return ok;
}

/** تسجيل حذف صريح عشان العنصر المحذوف ميرجعش من جهاز تاني. */
export function markDeleted(collection: string, id: string | number, currentDeleted?: Tombstones): Tombstones {
  const tombstones: Tombstones = { ...(currentDeleted || {}) };
  tombstones[`${collection}:${id}`] = Date.now();
  return tombstones;
}

export { DATA_KEYS };
