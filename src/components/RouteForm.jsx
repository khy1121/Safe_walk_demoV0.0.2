// src/components/RouteForm.jsx
import { forwardRef, useImperativeHandle, useState } from "react";
import PlaceSearchInput from "./PlaceSearchInput.jsx";

/**
 * RouteForm
 * - 출발/도착(+경유) 입력
 * - 장소명 검색(Places) + 지도 클릭 주입(외부에서 setField 호출)
 * props:
 *  - kakao: window.kakao (Places 사용)
 *  - onRouteSubmit: ({ points, preference }) => void
 *  - onPickOnMap?: (field) => void     // 지도에서 선택 모드 알림(선택)
 *
 * ref API:
 *  - setField({ type:"start"|"via"|"end", index?:number, value:{lat,lng,label?} })
 */
const RouteForm = forwardRef(function RouteForm(
  { kakao, onRouteSubmit, onPickOnMap },
  ref
) {
  const [start, setStart] = useState({ text: "", point: null });
  const [end, setEnd] = useState({ text: "", point: null });
  const [vias, setVias] = useState([]); // [{ text, point }]
  const [preference, setPreference] = useState("safe");

  useImperativeHandle(ref, () => ({
    setField({ type, index, value }) {
      const label = value.label || `${value.lat.toFixed(6)},${value.lng.toFixed(6)}`;
      if (type === "start") setStart({ text: label, point: { lat: value.lat, lng: value.lng } });
      else if (type === "end") setEnd({ text: label, point: { lat: value.lat, lng: value.lng } });
      else if (type === "via") {
        setVias(prev => {
          const next = [...prev];
          if (typeof index === "number" && next[index]) {
            next[index] = { text: label, point: { lat: value.lat, lng: value.lng } };
          }
          return next;
        });
      }
    }
  }), []);

  function addVia() {
    setVias(v => [...v, { text: "", point: null }]);
  }
  function removeVia(i) {
    setVias(v => v.filter((_, idx) => idx !== i));
  }

  function buildPoints() {
    const list = [];
    if (start.point) list.push(start.point);
    vias.forEach(v => v.point && list.push(v.point));
    if (end.point) list.push(end.point);
    return list;
  }

  function submit(e) {
    e.preventDefault();
    const pts = buildPoints();
    if (pts.length < 2) {
      alert("출발과 도착을 입력해 주세요.");
      return;
    }
    onRouteSubmit?.({ points: pts, preference });
  }

  const btn = {
    height: 34, padding: "0 10px", borderRadius: 8,
    border: "1px solid #ddd", background: "#fff", cursor: "pointer", fontSize: 13
  };
  const secondary = { ...btn };
  const pickBtn = { ...btn, borderStyle: "dashed" };
  const primary = { ...btn, background: "#111", color: "#fff", borderColor: "#111" };

  return (
    <form onSubmit={submit} style={{ display: "grid", gap: 12, padding: 12 }}>
      <PlaceSearchInput
        kakao={kakao}
        label="출발"
        placeholder="장소/주소로 검색하거나, 지도에서 선택"
        defaultText={start.text}
        onSelect={(p) => setStart({ text: p.name, point: { lat: p.lat, lng: p.lng } })}
      />
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" style={pickBtn} onClick={() => onPickOnMap?.({ type: "start" })}>
          지도에서 선택
        </button>
        {start.point && (
          <button type="button" style={secondary} onClick={() => setStart({ text: "", point: null })}>
            지우기
          </button>
        )}
      </div>

      {vias.map((via, i) => (
        <div key={i} style={{ display: "grid", gap: 8 }}>
          <PlaceSearchInput
            kakao={kakao}
            label={`경유 ${i + 1}`}
            defaultText={via.text}
            onSelect={(p) => {
              const next = [...vias];
              next[i] = { text: p.name, point: { lat: p.lat, lng: p.lng } };
              setVias(next);
            }}
          />
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" style={pickBtn} onClick={() => onPickOnMap?.({ type: "via", index: i })}>
              지도에서 선택
            </button>
            <button type="button" style={secondary} onClick={() => removeVia(i)}>삭제</button>
          </div>
        </div>
      ))}
      <button type="button" style={secondary} onClick={addVia}>+ 경유 추가</button>

      <PlaceSearchInput
        kakao={kakao}
        label="도착"
        placeholder="장소/주소로 검색하거나, 지도에서 선택"
        defaultText={end.text}
        onSelect={(p) => setEnd({ text: p.name, point: { lat: p.lat, lng: p.lng } })}
      />
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" style={pickBtn} onClick={() => onPickOnMap?.({ type: "end" })}>
          지도에서 선택
        </button>
        {end.point && (
          <button type="button" style={secondary} onClick={() => setEnd({ text: "", point: null })}>
            지우기
          </button>
        )}
      </div>

      <div style={{ display: "grid", gap: 6 }}>
        <label style={{ fontSize: 13 }}>경로 유형</label>
        <div style={{ display: "flex", gap: 8 }}>
          <label><input type="radio" name="pref" checked={preference === "safe"} onChange={() => setPreference("safe")} /> 안전</label>
          <label><input type="radio" name="pref" checked={preference === "shortest"} onChange={() => setPreference("shortest")} /> 최단</label>
        </div>
      </div>

      <button type="submit" style={primary}>경로 찾기</button>
    </form>
  );
});

export default RouteForm;
