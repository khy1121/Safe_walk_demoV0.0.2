// src/components/MyPage.jsx
import { useEffect, useMemo, useState } from "react";
import.meta.env.VITE_KAKAO_APP_KEY
/**
 * 로컬 스토리지 키
 */
const KEY_FAV = "sw_fav_routes";
const KEY_RECENT = "sw_recent_routes";

/**
 * "lat,lng | lat,lng | ..." 형태를 [{lat,lng},...] 로 파싱
 */
function parsePoints(text) {
  if (!text || typeof text !== "string") return [];
  return text
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((pair) => {
      const [a, b] = pair.split(",").map((t) => t.trim());
      const lat = Number(a);
      const lng = Number(b);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
      return { lat, lng };
    })
    .filter(Boolean);
}

/**
 * 경로 표시명 생성 (출발→도착)
 */
function routeLabel(points) {
  if (!Array.isArray(points) || points.length < 2) return "(경로)";
  const s = points[0];
  const e = points[points.length - 1];
  return `${s.lat.toFixed(4)},${s.lng.toFixed(4)} → ${e.lat.toFixed(4)},${e.lng.toFixed(4)}`;
}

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

/**
 * 아이템 형태:
 * {
 *   id: string,
 *   name: string,              // 사용자 지정 이름
 *   points: [{lat,lng}...],    // 경유 포함
 *   createdAt: number          // epoch ms
 * }
 */

export default function MyPage({ onOpenRoute }) {
  const [fav, setFav] = useState([]);
  const [recent, setRecent] = useState([]);

  // 입력 폼 상태
  const [name, setName] = useState("");
  const [pointsText, setPointsText] = useState("");

  useEffect(() => {
    setFav(loadJSON(KEY_FAV, []));
    setRecent(loadJSON(KEY_RECENT, []));
  }, []);

  // 자주 이용 경로 = recent를 라벨 기준으로 카운팅 상위 10개
  const frequent = useMemo(() => {
    const counter = new Map();
    for (const r of recent) {
      const key = routeLabel(r.points);
      const prev = counter.get(key) || { key, count: 0, sample: r };
      prev.count++;
      counter.set(key, prev);
    }
    return Array.from(counter.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }, [recent]);

  function addFavorite() {
    const pts = parsePoints(pointsText);
    if (pts.length < 2) {
      alert('좌표를 "위도,경도 | 위도,경도 | ..." 형식으로 최소 2개 입력하세요.');
      return;
    }
    const item = {
      id: crypto.randomUUID?.() || String(Date.now()),
      name: name?.trim() ? name.trim() : routeLabel(pts),
      points: pts,
      createdAt: Date.now(),
    };
    const next = [item, ...fav].slice(0, 200);
    setFav(next);
    saveJSON(KEY_FAV, next);
    setName("");
    setPointsText("");
  }

  function removeFavorite(id) {
    const next = fav.filter((x) => x.id !== id);
    setFav(next);
    saveJSON(KEY_FAV, next);
  }

  function clearRecent() {
    if (!confirm("최근 경로 기록을 모두 삭제할까요?")) return;
    setRecent([]);
    saveJSON(KEY_RECENT, []);
  }

  function exportAll() {
    const data = {
      favorites: fav,
      recent,
      exportedAt: new Date().toISOString(),
      version: 1,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `safe-walk-export-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function importAll(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const json = JSON.parse(reader.result);
        if (!json || typeof json !== "object") throw new Error("형식 오류");
        const f = Array.isArray(json.favorites) ? json.favorites : [];
        const r = Array.isArray(json.recent) ? json.recent : [];
        setFav(f);
        setRecent(r);
        saveJSON(KEY_FAV, f);
        saveJSON(KEY_RECENT, r);
        alert("가져오기가 완료되었습니다.");
      } catch (err) {
        console.error(err);
        alert("가져오기 실패: 올바른 JSON 파일이 아닙니다.");
      } finally {
        e.target.value = "";
      }
    };
    reader.readAsText(file);
  }

  const box = { border: "1px solid #eee", borderRadius: 12, padding: 12, background: "#fff" };
  const list = { display: "grid", gap: 8, marginTop: 8 };
  const small = { fontSize: 12, color: "#666" };
  const btn = {
    height: 32,
    padding: "0 10px",
    borderRadius: 8,
    border: "1px solid #ddd",
    background: "#fff",
    cursor: "pointer",
    fontSize: 13,
  };
  const primary = { ...btn, background: "#111", color: "#fff", borderColor: "#111" };

  return (
    <div style={{ padding: 12, display: "grid", gap: 12, maxWidth: 900, margin: "0 auto" }}>
      {/* 즐겨찾기 추가 */}
      <section style={box}>
        <h3 style={{ margin: 0, fontSize: 16 }}>즐겨찾기 추가</h3>
        <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
          <input
            placeholder="이름(선택) — 예: 집→학교"
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{ padding: "10px 12px", border: "1px solid #ddd", borderRadius: 8, fontSize: 14 }}
          />
          <textarea
            placeholder='좌표들: "위도,경도 | 위도,경도 | ..." (최소 2개)\n예) 37.5665,126.9780 | 37.5700,126.9920'
            value={pointsText}
            onChange={(e) => setPointsText(e.target.value)}
            rows={3}
            style={{ padding: "10px 12px", border: "1px solid #ddd", borderRadius: 8, fontSize: 14, resize: "vertical" }}
          />
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" style={primary} onClick={addFavorite}>추가</button>
            <button type="button" style={btn} onClick={exportAll}>내보내기</button>
            <label style={{ ...btn, display: "inline-flex", alignItems: "center", gap: 6 }}>
              가져오기
              <input type="file" accept="application/json" onChange={importAll} style={{ display: "none" }} />
            </label>
          </div>
          <div style={small}>
            팁: 지도에서 좌표를 클릭하면 클립보드로 복사되게 세팅해 두었다면 붙여넣어 쉽게 추가할 수 있어요.
          </div>
        </div>
      </section>

      {/* 즐겨찾기 목록 */}
      <section style={box}>
        <h3 style={{ margin: 0, fontSize: 16 }}>즐겨찾기</h3>
        {fav.length === 0 ? (
          <div style={small}>등록된 즐겨찾기가 없습니다.</div>
        ) : (
          <div style={list}>
            {fav.map((it) => (
              <div key={it.id} style={{ display: "grid", gap: 6, padding: 8, border: "1px solid #f0f0f0", borderRadius: 8 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <div style={{ fontWeight: 600 }}>{it.name || routeLabel(it.points)}</div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      style={btn}
                      onClick={() => onOpenRoute?.(it.points)}
                      title="경로 열기"
                    >
                      열기
                    </button>
                    <button
                      type="button"
                      style={{ ...btn, color: "#c00", borderColor: "#f3caca" }}
                      onClick={() => removeFavorite(it.id)}
                      title="삭제"
                    >
                      삭제
                    </button>
                  </div>
                </div>
                <div style={small}>{routeLabel(it.points)}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 최근 경로 */}
      <section style={box}>
        <h3 style={{ margin: 0, fontSize: 16 }}>최근 경로</h3>
        {recent.length === 0 ? (
          <div style={small}>최근 경로 기록이 없습니다.</div>
        ) : (
          <>
            <div style={{ ...small, marginBottom: 8 }}>
              가장 최근 항목이 상단에 표시됩니다.
            </div>
            <div style={list}>
              {recent.slice(0, 30).map((it) => (
                <div key={`${it.id}-${it.createdAt}`} style={{ display: "grid", gap: 6, padding: 8, border: "1px solid #f0f0f0", borderRadius: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <div>{routeLabel(it.points)}</div>
                    <button
                      type="button"
                      style={btn}
                      onClick={() => onOpenRoute?.(it.points)}
                    >
                      열기
                    </button>
                  </div>
                  <div style={small}>
                    {new Date(it.createdAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 8 }}>
              <button type="button" style={btn} onClick={clearRecent}>최근 기록 전체 삭제</button>
            </div>
          </>
        )}
      </section>

      {/* 자주 이용 경로 (recent 기반) */}
      <section style={box}>
        <h3 style={{ margin: 0, fontSize: 16 }}>자주 이용 경로(상위 10)</h3>
        {frequent.length === 0 ? (
          <div style={small}>자주 이용한 경로가 아직 없습니다.</div>
        ) : (
          <div style={list}>
            {frequent.map((f, idx) => (
              <div key={f.key} style={{ display: "grid", gap: 6, padding: 8, border: "1px solid #f0f0f0", borderRadius: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <div><b>#{idx + 1}</b> {f.key}</div>
                  <div style={small}>이용 {f.count}회</div>
                </div>
                <div>
                  <button
                    type="button"
                    style={btn}
                    onClick={() => onOpenRoute?.(f.sample.points)}
                  >
                    열기
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

