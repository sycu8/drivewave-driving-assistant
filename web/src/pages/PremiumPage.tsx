import { AppShell, BigButton, Card } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';

export function PremiumPage() {
  const { profile, entitlements, refresh } = useAuth();
  const isPremium = profile?.premiumStatus === 'premium';

  async function togglePlan() {
    await api('/api/me/profile', {
      method: 'PUT',
      body: JSON.stringify({ premiumStatus: isPremium ? 'free' : 'premium' }),
    });
    await refresh();
  }

  return (
    <AppShell title="Gói nghe">
      <div className="space-y-4">
        <Card>
          <h2 className="text-xl font-bold">Free</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-300">
            <li>Radio cá nhân hoá cơ bản</li>
            <li>Có thể có slot tài trợ mẫu (MVP)</li>
            <li>Tối đa {entitlements?.maxSessionMinutes ?? 45} phút / phiên</li>
          </ul>
        </Card>
        <Card className="border-sky-700/50">
          <h2 className="text-xl font-bold text-sky-300">Premium</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-300">
            <li>Không quảng cáo / slot tài trợ</li>
            <li>Phiên nghe dài hơn (tới 120 phút)</li>
            <li>Ưu tiên nội dung mới (sắp có)</li>
          </ul>
          <p className="mt-4 text-xs text-amber-400">
            TODO: tích hợp thanh toán (MoMo, VNPay, App Store) — nút dưới chỉ mô phỏng MVP.
          </p>
        </Card>

        <Card>
          <p className="text-sm text-slate-400">
            Trạng thái hiện tại: <strong className="text-white">{profile?.premiumStatus ?? 'free'}</strong>
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Nội dung tài trợ luôn được gắn nhãn rõ ràng. DriveWave không hiển thị đối tác giả trong MVP.
          </p>
          <div className="mt-4">
            <BigButton onClick={togglePlan}>
              {isPremium ? 'Chuyển về Free (demo)' : 'Nâng cấp Premium (demo)'}
            </BigButton>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
