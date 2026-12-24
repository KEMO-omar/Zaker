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
const TOMB_KEY = 'kareem_tombstones_v1';

/** العناصر المحذوفة على الجهاز ده: "collection:id" -> وقت الحذف. */
function readTombstones(): Tombstones {
  try {
    const raw = localStorage.getItem(TOMB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed as Tombstones;
    }
  } catch {}
  return {};
}

function writeTombstones(next: Tombstones) {
  try {
    localStorage.setItem(TOMB_KEY, JSON.stringify(next));
  } catch {}
}

export function getTombstones(): Tombstones {
  return readTombstones();
}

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

  // العناصر اللي اتحذفت على الجهاز ده أو على جهاز تاني مبتترجعش
  const tombstones = mergeTombstones(readTombstones(), (result.deletedItems || {}) as Tombstones);
  ENTITY_COLLECTIONS.forEach((col) => {
    result[col] = toArrayValue(result[col]).filter((item: any) => {
      const id = entityId(col, item);
      if (!id) return true;
      const dead = tombstones[`${col}:${id}`];
      if (!dead) return true;
      return (Number(item.updatedAt) || 0) > dead;
    });
  });
  result.deletedItems = tombstones;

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
  // المفاتيح اللي جاية في الطلب بس — أي مفتاح مش موجود ميتلمسش خالص
  const present = new Set(Object.keys(data).filter((k) => (data as any)[k] !== undefined));
  const { changed, removed } = diffAgainstSnapshot(data, meta.lastFingerprints);
  ENTITY_COLLECTIONS.forEach((col) => {
    if (!present.has(col)) {
      changed[col] = [];
      removed[col] = [];
    }
  });
  const changedCount = Object.values(changed).reduce((sum, ids) => sum + ids.length, 0);
  const removedCount = Object.values(removed).reduce((sum, ids) => sum + ids.length, 0);

  // اللي اتشال من القايمة بيتسجل كـ tombstone عشان ميرجعش من جهاز تاني.
  // حاجز أمان: اختفاء جماعي (أكتر من 50 عنصر في حفظة واحدة) مش حذف من المستخدم —
  // بنعتبره خطأ برمجي ومش بنسجل أي tombstone.
  if (removedCount > 50) {
    console.warn('[sync] تجاهلت تسجيل حذف جماعي:', removedCount);
    ENTITY_COLLECTIONS.forEach((col) => { removed[col] = []; });
  }
  if (removedCount > 0 && removedCount <= 50) {
    const tombstones = readTombstones();
    ENTITY_COLLECTIONS.forEach((col) => {
      (removed[col] || []).forEach((id) => {
        tombstones[`${col}:${id}`] = now;
      });
    });
    writeTombstones(tombstones);
  }

  // مفيش أي تعديل من الجهاز ده؟ يبقى مفيش داعي نكتب فوق السحابة خالص.
  if (changedCount === 0 && removedCount === 0) {
    const probe = await fetchCloudData();
    if (probe.ok && probe.lastUpdated > meta.lastCloudUpdated) {
      lastState = { ...lastState, mode: 'cloud' };
      setCloudUpdated(probe.lastUpdated);
      return true;
    }
    return true;
  }

  let payload = stampChanged(data, changed, now);
  payload.deletedItems = mergeTombstones(readTombstones(), (payload.deletedItems || {}) as Tombstones);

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

  // حماية الكوليكشنات: ممنوع نكتب كوليكشن فاضي على السحابة إلا لو السحابة نفسها
  // فاضية. من غير الحماية دي، أي حفظ بيحصل قبل ما الداتا تتقرا (أو بـ ref لسه فاضي)
  // بيكتب {} وFirebase بيمسح المفتاح كله — ده اللي ضيّع exemptions.
  const cloudCounts: Record<string, number> = {};
  if (cloud.ok) {
    ['sessions', 'exemptions', 'weeklyTasks', 'lectures', 'officialExams', 'archivedWeeks', 'exams', 'subjects'].forEach((col) => {
      cloudCounts[col] = toArrayValue((cloud.data as any)?.[col]).length;
    });
  }
  const cloudIsEmpty = (col: string) => cloud.ok && cloudCounts[col] === 0;
  const putCollection = (col: string, value: any) => {
    if (toArrayValue(value).length === 0 && !cloudIsEmpty(col)) {
      console.warn(`[sync] مش هكتب «${col}» فاضية — السحابة فيها ${cloudCounts[col] ?? '؟'} عنصر، مش هخاطر بمسحهم.`);
      return;
    }
    put(col, value);
  };

  if (present.has('exams')) putCollection('exams', examsObj);
  if (present.has('sessions')) putCollection('sessions', sessionsObj);
  if (present.has('exemptions')) putCollection('exemptions', exemptionsObj);
  if (present.has('weeklyTasks')) putCollection('weeklyTasks', toArrayValue(payload.weeklyTasks));
  if (present.has('completedTaskIds')) put('completedTaskIds', toArrayValue(payload.completedTaskIds));
  if (present.has('lectures')) putCollection('lectures', toArrayValue(payload.lectures));
  if (present.has('archivedWeeks')) putCollection('archivedWeeks', toArrayValue(payload.archivedWeeks));
  if (present.has('officialExams')) putCollection('officialExams', toArrayValue(payload.officialExams));
  if (present.has('changelog')) put('changelog', toArrayValue(payload.changelog).slice(0, 400));
  if (present.has('subjects')) putCollection('subjects', toArrayValue(payload.subjects));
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
  const tombstones: Tombstones = mergeTombstones(readTombstones(), currentDeleted || {});
  tombstones[`${collection}:${id}`] = Date.now();
  writeTombstones(tombstones);
  return tombstones;
}

export { DATA_KEYS };
