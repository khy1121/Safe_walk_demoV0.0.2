// src/components/PlaceSearchInput.jsx
import { useEffect, useMemo, useRef, useState } from "react";

/**
 * PlaceSearchInput
 * - 카카오 장소 키워드 검색 자동완성
 * props:
 *  - kakao: window.kakao (필수: services.Places 사용)
 *  - label: 라벨 텍스트
 *  - placeholder?: string
 *  - defaultText?: string
 *  - onSelect?: ({ lat, lng, name, address }) => void
 */
export default function PlaceSearchInput({
  kakao,
  label,
  placeholder = "장소명, 주소, 건물명…",
  defaultText = "",
  onSelect,
}) {
  const [q, setQ] = useState(defaultText);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const boxRef = useRef(null);
  const places = useMemo(() => kakao ? new kakao.maps.services.Places() : null, [kakao]);

  // 바깥 클릭시 목록 닫기
  useEffect(() => {
    function onDoc(e) { if (!boxRef.current?.contains(e.target)) setOpen(false); }
    document.addEventListener("click", onDoc);
    return () => document.removeEventListener("click", onDoc);
  }, []);
  
  //출발 도착 지도 클릭시 기본값 입력 
   useEffect(() => { setQ(defaultText || ""); }, [defaultText]);

  // 디바운스 검색
  useEffect(() => {
    if (!places || !q?.trim()) { setItems([]); return; }
    const t = setTimeout(() => {
      places.keywordSearch(q.trim(), (data, status) => {
        if (status === kakao.maps.services.Status.OK) {
          const mapped = data.slice(0, 8).map(d => ({
            name: d.place_name,
            address: d.road_address_name || d.address_name || "",
            lat: Number(d.y),
            lng: Number(d.x),
          }));
          setItems(mapped);
          setOpen(true);
        } else {
          setItems([]);
          setOpen(false);
        }
      });
    }, 220);
    return () => clearTimeout(t);
  }, [q, places, kakao]);

  return (
    <div ref={boxRef} style={{ position: "relative" }}>
      <label style={{ display: "block", fontSize: 13, marginBottom: 6 }}>{label}</label>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => items.length && setOpen(true)}
        placeholder={placeholder}
        style={{
          width: "100%", padding: "10px 12px", border: "1px solid #ddd",
          borderRadius: 8, fontSize: 14
        }}
      />
      {open && items.length > 0 && (
        <div style={{
          position: "absolute", zIndex: 20, left: 0, right: 0, top: "100%",
          background: "#fff", border: "1px solid #eee", borderRadius: 8, marginTop: 6,
          boxShadow: "0 8px 24px rgba(0,0,0,0.08)", overflow: "hidden"
        }}>
          {items.map((it, i) => (
            <button
              key={i}
              type="button"
              onClick={() => { setQ(it.name); setOpen(false); onSelect?.(it); }}
              style={{
                display: "block", width: "100%", textAlign: "left",
                padding: "10px 12px", border: "0", background: "white", cursor: "pointer"
              }}
            >
              <div style={{ fontWeight: 600 }}>{it.name}</div>
              <div style={{ fontSize: 12, color: "#666" }}>{it.address}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
