// src/components/AdminReports.jsx
import { useEffect, useMemo, useRef, useState } from "react";

/**
 * 로컬 스토리지 키 (ReportForm에서 제출 시 서버 대신 이 키로 저장했다고 가정)
 * 외부에서 저장할 때는 아래 포맷을 따르세요.
 */
const KEY_REPORTS = "sw_reports";

/**
 * 신고 데이터 포맷(권장)
 * {
 *   id: string,                     // uuid
 *   type: "조도 부족"|"사각지대"|"공사장"|"기타",
 *   desc: string,
 *   loc: { lat:number, lng:number },
 *   photoDataUrl?: string|null,     // 미리보기용(선택)
 *   createdAt: number,              // epoch ms
 *   // 어드민 필드:
 *   status: "pending"|"accepted"|"rejected"|"onhold",
 *   weight?: number,                // 0~1 권장 (기본 0.2)
 *   decayDays?: number,             // 30~180 권장 (기본 90)
 *   reviewedAt?: number|null
 * }
 */

/** 유틸: JSON 로드/세이브 */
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

/** 날짜 포맷 */
function fmtDate(ts) {
  if (!ts) return "-";
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")} ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
}

/** 상태 뱃지 색상 */
function statusColor(s) {
  switch (s) {
    case "accepted": return "#34C759";
    case "rejected": return "#FF3B30";
    case "onhold":   return "#FF9500";
    default:         return "#888";
  }
}

/** 어드민 페이지 본체 */
export default function AdminReports({ onApplyHotspots }) {
  const [items, setItems] = useState([]);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortKey, setSortKey] = useState("createdAt"); // createdAt | reviewedAt | weight
  const [sortDir, setSortDir] = useState("desc"); // asc | desc

  // 최초 로드
  useEffect(() => {
    const arr = loadJSON(KEY_REPORTS, []);
    setItems(arr);
  }, []);

  /** 저장 */
  function persist(next) {
    setItems(next);
    saveJSON(KEY_REPORTS, next);
  }

  /** 상태 변경 공통 */
  function setStatus(id, status) {
    const next = items.map(r => r.id === id ? {
      ...r,
      status,
      reviewedAt: Date.now(),
      // 기본값 보정
      weight: typeof r.weight === "number" ? r.weight : 0.2,
      decayDays: typeof r.decayDays === "number" ? r.decayDays : 90,
    } : r);
    persist(next);
  }

  /** 가중치/감쇠일 저장 */
  function saveWeights(id, weight, decayDays) {
    const w = Number(weight), d = Number(decayDays);
    if (!Number.isFinite(w) || w < 0 || w > 1) {
      alert("가중치는 0~1 사이의 숫자여야 합니다. 예) 0.2");
      return;
    }
    if (!Number.isFinite(d) || d < 7 || d > 365) {
      alert("감쇠일수는 7~365 사이로 입력하세요.");
      return;
    }
    const next = items.map(r => r.id === id ? {
      ...r, weight: w, decayDays: d
    } : r);
    persist(next);
  }

  /** 삭제 */
  function remove(id) {
    if (!confirm("이 신고를 완전히 삭제할까요? 이 작업은 되돌릴 수 없습니다.")) return;
    persist(items.filter(r => r.id !== id));
  }

  /** 내보내기/가져오기 */
  function exportAll() {
    const data = { reports: items, exportedAt: new Date().toISOString(), version: 1 };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `safe-walk-reports-${Date.now()}.json`; a.click();
    URL.revokeObjectURL(url);
  }
  const importRef = useRef(null);
  function importAll(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const json = JSON.parse(reader.result);
        const arr = Array.isArray(json.reports) ? json.reports : Array.isArray(json) ? json : null;
        if (!arr) throw new Error("형식 오류");
        persist(arr);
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

  /** 필터 + 검색 + 정렬된 리스트 */
  const filtered = useMemo(() => {
    const qq = q.trim().toLowerCase();
    let arr = items.filter(r => {
      const okStatus = statusFilter === "all" ? true : r.status === statusFilter;
      const okQuery = !qq
        || (r.type?.toLowerCase().includes(qq))
        || (r.desc?.toLowerCase().includes(qq))
        || String(r.loc?.lat ?? "").includes(qq)
        || String(r.loc?.lng ?? "").includes(qq);
      return okStatus && okQuery;
    });
    arr.sort((a, b) => {
      let va = a[sortKey] ?? 0;
      let vb = b[sortKey] ?? 0;
      if (typeof va === "string") va = va.toLowerCase();
      if (typeof vb === "string") vb = vb.toLowerCase();
      if (va < vb) return sortDir === "asc" ? -1 : 1;
      if (va > vb) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
    return arr;
  }, [items, q, statusFilter, sortKey, sortDir]);

  /** 승인된 신고들 → 핫스팟(가중치, 감쇠) 빌드하여 외부에 전달(선택) */
  function buildHotspots() {
    const now = Date.now();
    const accepted = items.filter(r => r.status === "accepted");
    const hs = accepted.map(r => {
      const ageDays = (now - (r.reviewedAt || r.createdAt)) / (1000 * 60 * 60 * 24);
      // 지수 감쇠: w * 0.5^(age/decay)
      const decay = Math.max(7, r.decayDays || 90);
      const eff = (r.weight ?? 0.2) * Math.pow(0.5, ageDays / decay);
      return {
        center: r.loc,
        radius: 120,          // 기본 반경(필요시 조정)
        weight: Number(eff.toFixed(4)),
        reportId: r.id,
        type: r.type,
      };
    });
    onApplyHotspots?.(hs);
    alert(`핫스팟 ${hs.length}개를 적용 콜백으로 전달했습니다.`);
  }

  /** 한 줄 카드 */
  function Card({ r }) {
    const [w, setW] = useState(typeof r.weight === "number" ? r.weight : 0.2);
    const [d, setD] = useState(typeof r.decayDays === "number" ? r.decayDays : 90);

    return (
      <div style={{ display: "grid", gap: 8, padding: 12, border: "1px solid #eee", borderRadius: 12, background: "#fff" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{
              display: "inline-block", width: 10, height: 10, borderRadius: 20,
              background: statusColor(r.status || "pending")
            }}/>
            <b>{r.type || "유형 미지정"}</b>
            <span style={{ color: "#666", fontSize: 12 }}>#{r.id?.slice(-6) || ""}</span>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button style={btn} onClick={() => setStatus(r.id, "accepted")}>승인</button>
            <button style={btn} onClick={() => setStatus(r.id, "onhold")}>보류</button>
            <button style={{ ...btn, color: "#c00", borderColor: "#f3caca" }} onClick={() => setStatus(r.id, "rejected")}>반려</button>
            <button style={{ ...btn, color: "#c00", borderColor: "#f3caca" }} onClick={() => remove(r.id)}>삭제</button>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 12 }}>
          <div style={{ display: "grid", gap: 6 }}>
            <div style={{ fontSize: 14, whiteSpace: "pre-wrap" }}>{r.desc || "-"}</div>
            <div style={{ fontSize: 12, color: "#666" }}>
              위치: {r.loc?.lat?.toFixed?.(6)},{r.loc?.lng?.toFixed?.(6)} |
              생성: {fmtDate(r.createdAt)} | 검토: {fmtDate(r.reviewedAt)}
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <label style={{ fontSize: 13, color: "#333" }}>가중치(0~1)</label>
              <input
                type="number" step="0.05" min="0" max="1"
                value={w}
                onChange={(e) => setW(e.target.value)}
                style={input}
              />
              <label style={{ fontSize: 13, color: "#333" }}>감쇠일(7~365)</label>
              <input
                type="number" step="1" min="7" max="365"
                value={d}
                onChange={(e) => setD(e.target.value)}
                style={input}
              />
              <button style={btn} onClick={() => saveWeights(r.id, w, d)}>저장</button>
            </div>
          </div>

          <div>
            {r.photoDataUrl ? (
              <img
                src={r.photoDataUrl}
                alt="증빙"
                style={{ width: 160, height: 120, objectFit: "cover", borderRadius: 8, border: "1px solid #eee" }}
              />
            ) : (
              <div style={{ width: 160, height: 120, border: "1px dashed #ddd", borderRadius: 8, display: "grid", placeItems: "center", color: "#999", fontSize: 12 }}>
                (사진 없음)
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const box = { border: "1px solid #eee", borderRadius: 12, padding: 12, background: "#fff" };
  const input = { height: 34, padding: "0 10px", border: "1px solid #ddd", borderRadius: 8, fontSize: 13 };
  const btn = { height: 32, padding: "0 10px", borderRadius: 8, border: "1px solid #ddd", background: "#fff", cursor: "pointer", fontSize: 13 };

  return (
    <div style={{ padding: 12, display: "grid", gap: 12, maxWidth: 1000, margin: "0 auto" }}>
      {/* 상단 툴바 */}
      <section style={box}>
        <h3 style={{ margin: 0, fontSize: 16 }}>신고 검토</h3>
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto auto auto auto auto", gap: 8, alignItems: "center", marginTop: 8 }}>
          <input
            placeholder="검색: 유형/설명/좌표"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            style={input}
          />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={input} title="상태 필터">
            <option value="all">전체</option>
            <option value="pending">대기</option>
            <option value="accepted">승인</option>
            <option value="onhold">보류</option>
            <option value="rejected">반려</option>
          </select>
          <select value={sortKey} onChange={(e) => setSortKey(e.target.value)} style={input} title="정렬 기준">
            <option value="createdAt">생성일</option>
            <option value="reviewedAt">검토일</option>
            <option value="weight">가중치</option>
          </select>
          <select value={sortDir} onChange={(e) => setSortDir(e.target.value)} style={input} title="정렬 방향">
            <option value="desc">내림차순</option>
            <option value="asc">오름차순</option>
          </select>
          <button style={btn} onClick={exportAll}>내보내기</button>
          <label style={{ ...btn, display: "inline-flex", alignItems: "center", gap: 6 }}>
            가져오기
            <input ref={importRef} type="file" accept="application/json" onChange={importAll} style={{ display: "none" }} />
          </label>
        </div>

        <div style={{ marginTop: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button style={btn} onClick={buildHotspots}>승인 건 기반 핫스팟 적용</button>
          <button style={{ ...btn, color: "#c00", borderColor: "#f3caca" }} onClick={() => {
            if (!confirm("모든 신고를 삭제할까요?")) return;
            persist([]);
          }}>전체 삭제</button>
        </div>
      </section>

      {/* 목록 */}
      <section style={{ display: "grid", gap: 10 }}>
        {filtered.length === 0 ? (
          <div style={{ color: "#666", fontSize: 13, padding: 12, border: "1px dashed #ddd", borderRadius: 12 }}>
            표시할 신고가 없습니다.
          </div>
        ) : (
          filtered.map(r => <Card key={r.id} r={r} />)
        )}
      </section>
    </div>
  );
}

/**
 * 외부 헬퍼: 승인된 신고들을 안전점수 계산에 사용할 "감쇠 가중 핫스팟"으로 변환
 * - AdminReports 내부 buildHotspots와 동일 로직을 제공(다른 곳에서도 재사용 가능)
 */
export function buildHotspotsFromReports(reports) {
  const now = Date.now();
  return (reports || [])
    .filter(r => r.status === "accepted")
    .map(r => {
      const ageDays = (now - (r.reviewedAt || r.createdAt)) / (1000 * 60 * 60 * 24);
      const decay = Math.max(7, r.decayDays || 90);
      const eff = (r.weight ?? 0.2) * Math.pow(0.5, ageDays / decay);
      return {
        center: r.loc,
        radius: 120,
        weight: Number(eff.toFixed(4)),
        reportId: r.id,
        type: r.type,
      };
    });
}
