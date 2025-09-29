// src/components/ReportForm.jsx
import { useEffect, useRef, useState } from "react";

/**
 * props:
 *  - defaultType?: string
 *  - defaultDesc?: string
 *  - defaultLatLng?: {lat,lng}
 *  - onSubmit?: (payload) => void
 *
 * payload 예:
 * {
 *   type: "조도 부족" | "사각지대" | "공사장" | "기타",
 *   desc: "설명",
 *   loc: { lat: number, lng: number },
 *   photoFile?: File | null,
 *   photoDataUrl?: string | null,
 *   consent: boolean
 * }
 */
export default function ReportForm({
  defaultType = "조도 부족",
  defaultDesc = "",
  defaultLatLng = null,
  onSubmit,
}) {
  const [type, setType] = useState(defaultType);
  const [desc, setDesc] = useState(defaultDesc);
  const [lat, setLat] = useState(defaultLatLng?.lat ?? "");
  const [lng, setLng] = useState(defaultLatLng?.lng ?? "");
  const [consent, setConsent] = useState(false);

  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPreview(reader.result);
    reader.readAsDataURL(file);
  }, [file]);

  function validate() {
    if (!type) return "유형을 선택해 주세요.";
    if (!desc || desc.trim().length < 5) return "설명을 5자 이상 입력해 주세요.";
    const latNum = Number(lat), lngNum = Number(lng);
    if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) {
      return "위치 좌표를 올바르게 입력해 주세요.";
    }
    if (latNum < -90 || latNum > 90 || lngNum < -180 || lngNum > 180) {
      return "위도/경도 범위를 확인해 주세요.";
    }
    if (!consent) return "개인정보/사실 확인에 동의가 필요합니다.";
    return "";
  }

  function handleSubmit(e) {
    e.preventDefault();
    const msg = validate();
    if (msg) {
      alert(msg);
      return;
    }
    onSubmit?.({
      type,
      desc: desc.trim(),
      loc: { lat: Number(lat), lng: Number(lng) },
      photoFile: file ?? null,
      photoDataUrl: preview ?? null,
      consent,
    });
  }

  function fillCurrentLocation() {
    if (!navigator.geolocation) {
      alert("이 기기에서 위치 서비스를 사용할 수 없습니다.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setLat(latitude.toFixed(6));
        setLng(longitude.toFixed(6));
      },
      (err) => {
        console.error(err);
        alert("현재 위치를 가져오지 못했습니다.");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  }

  function clearPhoto() {
    setFile(null);
    setPreview(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  const inputStyle = {
    width: "100%",
    padding: "10px 12px",
    border: "1px solid #ddd",
    borderRadius: 8,
    fontSize: 14,
  };
  const btn = {
    height: 38,
    padding: "0 12px",
    borderRadius: 8,
    border: "1px solid #ddd",
    background: "#fff",
    cursor: "pointer",
    fontSize: 14,
  };
  const primary = { ...btn, background: "#111", color: "#fff", borderColor: "#111" };

  return (
    <form onSubmit={handleSubmit} style={{ display: "grid", gap: 12, padding: 12 }}>
      <h3 style={{ margin: 0, fontSize: 16 }}>위험 신고</h3>

      <div>
        <label style={{ display: "block", fontSize: 13, marginBottom: 6 }}>유형</label>
        <select value={type} onChange={(e) => setType(e.target.value)} style={inputStyle}>
          <option>조도 부족</option>
          <option>사각지대</option>
          <option>공사장</option>
          <option>기타</option>
        </select>
      </div>

      <div>
        <label style={{ display: "block", fontSize: 13, marginBottom: 6 }}>설명</label>
        <textarea
          rows={4}
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          placeholder="상세 설명을 입력해 주세요. (사진이 있다면 함께 첨부)"
          style={{ ...inputStyle, resize: "vertical" }}
        />
      </div>

      <div style={{ display: "grid", gap: 8 }}>
        <label style={{ display: "block", fontSize: 13 }}>위치 (위도, 경도)</label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 8 }}>
          <input
            placeholder="위도 예) 37.5665"
            value={lat}
            onChange={(e) => setLat(e.target.value)}
            style={inputStyle}
          />
          <input
            placeholder="경도 예) 126.9780"
            value={lng}
            onChange={(e) => setLng(e.target.value)}
            style={inputStyle}
          />
          <button type="button" style={btn} onClick={fillCurrentLocation} title="현위치 채우기">
            📍현위치
          </button>
        </div>
      </div>

      <div>
        <label style={{ display: "block", fontSize: 13, marginBottom: 6 }}>증빙(사진)</label>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          style={{ fontSize: 13 }}
        />
        {preview && (
          <div style={{ marginTop: 8 }}>
            <img
              src={preview}
              alt="첨부 미리보기"
              style={{ maxWidth: "100%", borderRadius: 8, border: "1px solid #eee" }}
            />
            <div style={{ marginTop: 6 }}>
              <button type="button" style={btn} onClick={clearPhoto}>사진 제거</button>
            </div>
          </div>
        )}
      </div>

      <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13 }}>
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          style={{ marginTop: 3 }}
        />
        <span>
          본 신고는 사실에 근거하며, 개인정보 및 타인의 권리를 침해하지 않음을 확인합니다.
          (허위 신고 시 서비스 이용 제한 등의 조치가 있을 수 있습니다.)
        </span>
      </label>

      <div style={{ display: "flex", gap: 8 }}>
        <button type="submit" style={primary}>제출</button>
        <button
          type="button"
          style={btn}
          onClick={() => {
            setType("조도 부족");
            setDesc("");
            setLat(defaultLatLng?.lat ?? "");
            setLng(defaultLatLng?.lng ?? "");
            setConsent(false);
            clearPhoto();
          }}
        >
          초기화
        </button>
      </div>
    </form>
  );
}
