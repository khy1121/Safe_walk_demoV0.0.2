// src/utils/recent.js
/**
 * 외부에서 호출해 최근 경로를 추가할 때 쓰는 헬퍼 (선택)
 * - OSRM 계산 완료 후 호출하면 MyPage의 최근 목록에 반영됨
*/

const KEY_RECENT = "sw_recent_routes";

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

/** 외부에서 '최근 경로'에 한 줄 추가 */
export function pushRecent(points) {
  const arr = loadJSON(KEY_RECENT, []);
  const item = {
    id: crypto.randomUUID?.() || String(Date.now()),
    points,
    createdAt: Date.now(),
  };
  const next = [item, ...arr].slice(0, 300);
  saveJSON(KEY_RECENT, next);
}

export { KEY_RECENT };
