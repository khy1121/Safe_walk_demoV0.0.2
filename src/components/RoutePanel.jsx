// src/components/RoutePanel.jsx
import { useCallback, useRef, useState } from "react";
import MapView from "./MapView.jsx";
import RouteForm from "./RouteForm.jsx";
import useRouting from "../hooks/useRouting.js";
import useSafety from "../hooks/useSafety.js";

const BLUE = "#3366FF";

export default function RoutePanel() {
  const mapRef = useRef(null);
  const formRef = useRef(null); // RouteForm 제어용
  const mapCtxRef = useRef({ map: null, kakao: null, geocoder: null });
  const [kakaoObj, setKakaoObj] = useState(null);
  const pickTargetRef = useRef(null); // { type:'start'|'via'|'end', index? }

  // OSRM
  const { getRoute, loading, error } = useRouting({
    baseUrl: import.meta.env.VITE_OSRM_BASE || "https://router.project-osrm.org",
  });

  // 샘플 데이터(실제 데이터로 교체 가능)
  const sampleCctv = [
    { lat: 37.5669, lng: 126.9785 },
    { lat: 37.5682, lng: 126.9850 },
    { lat: 37.5690, lng: 126.9900 },
  ];
  function fakeCrimeZ(lat, lng) {
    if (lat > 37.567 && lat < 37.571 && lng > 126.982 && lng < 126.992) return 0.6;
    return 0.2;
  }

  const { scoreSegments } = useSafety({
    cctvPoints: sampleCctv,
    crimeZFn: fakeCrimeZ,
    targetSegLen: 40,
  });

  const [summary, setSummary] = useState(null);

  const drawShortest = useCallback((coords) => {
    mapRef.current?.clearPolylines?.();
    mapRef.current?.drawSegments?.([{ path: coords, color: BLUE, weight: 6, opacity: 0.95 }]);
  }, []);

  const drawSafeColored = useCallback(
    (coords) => {
      mapRef.current?.clearPolylines?.();
      const segs = scoreSegments(coords);

      mapRef.current?.drawSegments?.(
        segs.map((s) => ({
          path: s.path,
          color: s.color,
          weight: 6,
          opacity: 0.95,
        }))
      );

      const n = segs.length || 1;
      const avg = segs.reduce((acc, s) => acc + s.score, 0) / n;
      const red = segs.filter((s) => s.score <= 50).length;
      const orange = segs.filter((s) => s.score > 50 && s.score < 70).length;
      const yellow = segs.filter((s) => s.score >= 70 && s.score < 80).length;
      const green = segs.filter((s) => s.score >= 80).length;

      setSummary({ avg: Math.round(avg), red, orange, yellow, green, total: n });
    },
    [scoreSegments]
  );

  // 지도에서 클릭했을 때: 선택 모드일 경우 해당 필드 자동 채우기(역지오코딩 라벨)
  const handleMapClick = useCallback((e) => {
    const target = pickTargetRef.current;
    if (!target) return;

    const { kakao, geocoder } = mapCtxRef.current;
    const lat = e.latLng.getLat();
    const lng = e.latLng.getLng();
    const fallback = `${lat.toFixed(6)},${lng.toFixed(6)}`;

    if (geocoder) {
      geocoder.coord2Address(lng, lat, (result, status) => {
        let label = fallback;
        if (status === kakao.maps.services.Status.OK && result?.[0]) {
          const r = result[0];
          label = r.road_address?.address_name || r.address?.address_name || fallback;
        }
        formRef.current?.setField({
          type: target.type,
          index: target.index,
          value: { lat, lng, label },
        });
      });
    } else {
      formRef.current?.setField({
        type: target.type,
        index: target.index,
        value: { lat, lng, label: fallback },
      });
    }

    // 한 번 입력하면 선택 모드 종료 + 커서 원복
    pickTargetRef.current = null;
    const mapDiv = mapCtxRef.current.map?.getNode?.();
    if (mapDiv) mapDiv.style.cursor = "";
  }, []);

  // RouteForm에서 "지도에서 선택" 눌렀을 때
  function handlePickOnMap(field) {
    pickTargetRef.current = field; // { type, index? }
    // 커서 피드백
    const mapDiv = mapCtxRef.current.map?.getNode?.();
    if (mapDiv) mapDiv.style.cursor = "crosshair";
  }

  async function handleRouteSubmit({ points, preference }) {
    try {
      const { coords, distance, duration } = await getRoute({
        profile: import.meta.env.VITE_OSRM_BASE ? "foot" : "driving", // 자체 서버 있으면 foot
        points,
        overview: "full",
      });

      if (coords[0]) mapRef.current?.setCenter?.(coords[0], 5);

      if (preference === "shortest") {
        drawShortest(coords);
        setSummary({ avg: null, red: 0, orange: 0, yellow: 0, green: 0, total: 0 });
      } else {
        drawSafeColored(coords);
      }

      console.log("거리(m):", Math.round(distance), "시간(s):", Math.round(duration));
    } catch (e) {
      if (e.name === "AbortError") return;
      console.error(e);
      alert(e.message || e);
    }
  }

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(320px, 380px) 1fr",
        height: "calc(100vh - 56px)",
      }}
    >
      <aside style={{ overflow: "auto", borderRight: "1px solid #eee" }}>
        <div style={{ padding: 12, borderBottom: "1px solid #f0f0f0", background: "#fafafa" }}>
          <h3 style={{ margin: 0, fontSize: 16 }}>경로 찾기</h3>
          <div style={{ fontSize: 12, color: "#666", marginTop: 4 }}>
            장소 검색 또는 <b>지도에서 선택</b>으로 출발/경유/도착을 지정하세요.
          </div>
        </div>

        {/* kakao 전달 + ref 연결(PlaceSearchInput/역지오코딩용) */}
        <RouteForm
          key={kakaoObj ? 'kakao-ready' : 'kakao-pending'}  // ★ kakao 준비되면 리마운트
          ref={formRef}
          kakao={kakaoObj}
          onRouteSubmit={handleRouteSubmit}
          onPickOnMap={handlePickOnMap}
        />

        <div style={{ padding: 12, borderTop: "1px solid #f0f0f0" }}>
          <h4 style={{ margin: "0 0 8px 0" }}>결과 요약</h4>
          {loading && <div>경로 계산 중…</div>}
          {error && <div style={{ color: "#c00" }}>{String(error.message || error)}</div>}

          {summary ? (
            <div style={{ fontSize: 14, lineHeight: 1.7 }}>
              {summary.avg != null && (
                <div>
                  평균 안전점수 <b>{summary.avg}</b>점
                </div>
              )}
              <div style={{ display: "grid", gridTemplateColumns: "auto auto", gap: 6, marginTop: 6 }}>
                <div>빨강(≤50)</div>
                <b>{summary.red}</b>
                <div>주황(51~69)</div>
                <b>{summary.orange}</b>
                <div>노랑(70~79)</div>
                <b>{summary.yellow}</b>
                <div>초록(≥80)</div>
                <b>{summary.green}</b>
              </div>
              <div style={{ marginTop: 6, fontSize: 12, color: "#666" }}>총 세그먼트: {summary.total}</div>
            </div>
          ) : (
            <div style={{ fontSize: 13, color: "#666" }}>아직 계산된 결과가 없습니다. 출발/도착을 입력해 주세요.</div>
          )}
        </div>
      </aside>

      <MapView
        ref={mapRef}
        onReady={({ map, kakao }) => {
          mapCtxRef.current = {
            map,
            kakao,
            geocoder: new kakao.maps.services.Geocoder(),
          };
          setKakaoObj(kakao); // ★ 상태로 올려서 리렌더/리마운트 유도
          // 지도 클릭: 선택 모드일 때만 RouteForm에 주입
          kakao.maps.event.addListener(map, "click", handleMapClick);
        }}
      />
    </div>
  );
}
