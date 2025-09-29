import { Routes, Route, NavLink, useNavigate } from 'react-router-dom'
import './App.css'

// 페이지/컴포넌트
import MapView from './components/MapView.jsx'
import RoutePanel from './components/RoutePanel.jsx'
import ReportForm from './components/ReportForm.jsx'
import MyPage from './components/MyPage.jsx'
import AdminReports from './components/AdminReports.jsx'

// 홈(기본 지도 페이지)
function Home() {
  return (
    <div className="page-map">
      <MapView />
    </div>
  )
}

// 신고 페이지 래퍼 (데모 제출 핸들러)
function ReportPage() {
  const nav = useNavigate()
  function handleSubmit(payload){
    // TODO: 서버 업로드 연동
    console.log('신고 제출:', payload)
    alert('신고가 접수되었습니다. (데모)')
    nav('/admin') // 데모: 어드민 페이지로 이동
  }
  return <ReportForm onSubmit={handleSubmit} />
}

//어드민 페이지에서 바로 보기위해 로컬스토리지에 저장
//function ReportPage() {
//   const nav = useNavigate();

//   function saveReportToLocal(payload) {
//     const KEY = 'sw_reports';
//     const prev = JSON.parse(localStorage.getItem(KEY) || '[]');
//     const item = {
//       id: crypto.randomUUID?.() || String(Date.now()),
//       ...payload,
//       createdAt: Date.now(),
//       status: 'pending',
//     };
//     localStorage.setItem(KEY, JSON.stringify([item, ...prev]));
//   }

//   function handleSubmit(payload) {
//     saveReportToLocal(payload);
//     alert('신고가 접수되었습니다. (로컬 저장)');
//     nav('/admin');
//   }

//   return <ReportForm onSubmit={handleSubmit} />;
// }

// 마이페이지 래퍼 (경로 열기 콜백)
function MyPageRouteWrapper() {
  const nav = useNavigate()
  function handleOpenRoute(points){
    // /route로 이동해서 직접 입력/계산하게 유도
    console.log('열기 요청 경로:', points)
    nav('/route')
  }
  return <MyPage onOpenRoute={handleOpenRoute} />
}

// 어드민 페이지 래퍼 (승인 핫스팟 콜백)
function AdminPage() {
  function handleApplyHotspots(hotspots) {
    console.log('적용할 핫스팟:', hotspots)
    alert(`핫스팟 ${hotspots.length}개를 콘솔로 전달했습니다. (실서비스에선 점수 계산에 반영)`)
  }
  return <AdminReports onApplyHotspots={handleApplyHotspots} />
}

function NotFound() {
  return <div className="notfound">페이지를 찾을 수 없습니다.</div>
}

export default function App() {
  return (
    <>
      <nav className="topnav">
        <div className="brand">SafeWalk</div>
        <div className="links">
          <NavLink to="/" end>지도</NavLink>
          <NavLink to="/route">경로</NavLink>
          <NavLink to="/report">신고</NavLink>
          <NavLink to="/mypage">마이</NavLink>
          <NavLink to="/admin">어드민</NavLink>
        </div>
      </nav>

      <main className="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/route" element={<RoutePanel />} />
          <Route path="/report" element={<ReportPage />} />
          <Route path="/mypage" element={<MyPageRouteWrapper />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  )
}
