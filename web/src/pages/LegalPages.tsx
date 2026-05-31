import { Link } from 'react-router-dom';
import { Card } from '../components/Layout';

export function PrivacyPage() {
  return (
    <div className="app-bg mx-auto min-h-dvh max-w-lg px-4 py-8 safe-top">
      <Link to="/preferences" className="text-sm text-cyan-400">← Quay lại</Link>
      <h1 className="mt-4 text-2xl font-bold">Chính sách quyền riêng tư</h1>
      <Card className="mt-4 space-y-3 text-sm text-slate-400">
        <p>DriveWave thu thập tối thiểu dữ liệu cần thiết để cá nhân hoá radio cho tài xế.</p>
        <p><strong className="text-slate-200">Dữ liệu thu thập:</strong> email, tên, thành phố, chủ đề yêu thích, lịch sử nghe, sự kiện tương tác.</p>
        <p><strong className="text-slate-200">Vị trí:</strong> Chúng tôi không lưu GPS chính xác. Chỉ lưu thành phố và nhãn tuyến do bạn nhập.</p>
        <p><strong className="text-slate-200">Xóa dữ liệu:</strong> Liên hệ support@drivewave.app để yêu cầu xóa tài khoản.</p>
        <p className="text-xs text-slate-600">Bản nháp MVP — cập nhật trước khi ra mắt chính thức.</p>
      </Card>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="app-bg mx-auto min-h-dvh max-w-lg px-4 py-8 safe-top">
      <Link to="/preferences" className="text-sm text-cyan-400">← Quay lại</Link>
      <h1 className="mt-4 text-2xl font-bold">Điều khoản sử dụng</h1>
      <Card className="mt-4 space-y-3 text-sm text-slate-400">
        <p>DriveWave là dịch vụ radio cá nhân hỗ trợ tài xế. Không sử dụng khi cần tập trung hoàn toàn vào điều khiển phương tiện nếu luật địa phương cấm.</p>
        <p>Nội dung tài trợ luôn được gắn nhãn. Gói Premium loại bỏ slot tài trợ tiêu chuẩn.</p>
        <p className="text-xs text-slate-600">Bản nháp MVP — cập nhật trước khi ra mắt chính thức.</p>
      </Card>
    </div>
  );
}
