import { AppShell, BigButton, Card, SectionTitle } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { useState } from 'react';

export function PremiumPage() {
  const { profile, entitlements, refresh } = useAuth();
  const isPremium = profile?.premiumStatus === 'premium';
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function upgrade() {
    setLoading(true);
    setError('');
    try {
      await api('/api/subscription/upgrade', { method: 'POST' });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể nâng cấp Premium.');
    } finally {
      setLoading(false);
    }
  }

  async function downgrade() {
    setLoading(true);
    setError('');
    try {
      await api('/api/subscription/downgrade', { method: 'POST' });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể thay đổi gói.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell title="Gói nghe" subtitle="Chọn gói phù hợp với bạn">
      <div className="space-y-3">
        <Card className={!isPremium ? 'ring-1 ring-cyan-500/30' : ''}>
          <SectionTitle>Free</SectionTitle>
          <ul className="mt-2 space-y-2 text-sm text-slate-400">
            <li>• Radio cá nhân hoá cơ bản</li>
            <li>• Có thể có nội dung tài trợ (gắn nhãn rõ ràng)</li>
            <li>• Tối đa {entitlements?.maxSessionMinutes ?? 60} phút / phiên</li>
          </ul>
        </Card>

        <Card glow className={isPremium ? 'ring-1 ring-cyan-500/40' : ''}>
          <SectionTitle>Premium</SectionTitle>
          <ul className="mt-2 space-y-2 text-sm text-slate-300">
            <li>✓ Không quảng cáo / slot tài trợ</li>
            <li>✓ Phiên nghe tới 120 phút</li>
            <li>✓ Ưu tiên nội dung mới (sắp có)</li>
          </ul>
          <p className="mt-3 text-xs text-slate-500">99.000đ/tháng — thanh toán MoMo/VNPay sắp ra mắt.</p>
        </Card>

        <Card>
          <p className="text-sm text-slate-400">
            Trạng thái: <strong className="text-white capitalize">{profile?.premiumStatus ?? 'free'}</strong>
          </p>
          {error && <p className="mt-2 rounded-lg bg-rose-950/40 px-3 py-2 text-sm text-rose-300">{error}</p>}
          <div className="mt-4">
            <BigButton disabled={loading} onClick={isPremium ? downgrade : upgrade}>
              {loading ? 'Đang xử lý...' : isPremium ? 'Chuyển về Free (demo)' : 'Nâng cấp Premium (demo)'}
            </BigButton>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
