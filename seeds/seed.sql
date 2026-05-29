-- Seed topics
INSERT OR IGNORE INTO topics (id, name, category, is_active) VALUES
  ('topic-news', 'Tin tức trong ngày', 'news', 1),
  ('topic-business', 'Kinh doanh & thị trường', 'business', 1),
  ('topic-tech', 'Công nghệ', 'tech', 1),
  ('topic-sports', 'Thể thao', 'sports', 1),
  ('topic-music', 'Âm nhạc nhẹ', 'entertainment', 1),
  ('topic-health', 'Sức khỏe & lối sống', 'lifestyle', 1),
  ('topic-traffic', 'Giao thông đô thị', 'traffic', 1),
  ('topic-grab-tips', 'Mẹo tài xế công nghệ', 'driver', 1);

-- Sample content (published)
INSERT OR IGNORE INTO content_items (id, title, source_name, source_url, content_type, topic_id, summary_text, transcript_text, duration_seconds, status, published_at) VALUES
  ('content-001', 'Tóm tắt tin sáng: thời tiết và giao thông TP.HCM', 'DriveWave Editorial', NULL, 'briefing', 'topic-news',
   'Buổi sáng nay TP.HCM có mây rải rác, nhiệt độ khoảng 32°C. Một số tuyến đường vành đai có đông nhẹ.',
   'Xin chào, đây là bản tin DriveWave cho buổi sáng. Hôm nay thành phố có mây rải rác, nhiệt độ cao nhất khoảng 32 độ. Trên các tuyến vành đai phía Đông có lưu lượng tăng nhẹ vào giờ cao điểm.',
   90, 'published', datetime('now', '-2 days')),

  ('content-002', 'Thị trường chứng khoán Việt Nam: điểm nhấn tuần', 'DriveWave Markets', NULL, 'analysis', 'topic-business',
   'VN-Index dao động trong biên độ hẹp. Nhóm ngân hàng và bán lẻ được quan tâm.',
   'Tuần qua thị trường chứng khoán Việt Nam ghi nhận biên độ dao động hẹp. Nhà đầu tư theo dõi nhóm ngân hàng và bán lẻ.',
   120, 'published', datetime('now', '-1 days')),

  ('content-003', '5 mẹo giữ tỉnh táo khi lái ca đêm', 'DriveWave Driver', NULL, 'tips', 'topic-grab-tips',
   'Nghỉ ngắn 10 phút mỗi 2 giờ, uống đủ nước, tránh ăn quá no trước ca.',
   'Nếu bạn lái ca đêm, hãy nghỉ ngắn mười phút mỗi hai giờ, uống đủ nước và tránh ăn quá no.',
   75, 'published', datetime('now', '-3 hours')),

  ('content-004', 'Playlist nhẹ: jazz acoustic cho hành trình', 'DriveWave Music', NULL, 'music', 'topic-music',
   'Tuyển tập nhạc jazz acoustic nhẹ nhàng, phù hợp khi cần thư giãn.',
   'Chúng ta sẽ nghe một vài giai điệu jazz acoustic nhẹ, giúp bạn thư giãn trên đường.',
   180, 'published', datetime('now', '-5 hours')),

  ('content-005', 'Công nghệ xe điện tại Việt Nam', 'DriveWave Tech', NULL, 'feature', 'topic-tech',
   'Thị trường xe điện ghi nhận nhiều mẫu mới, hạ tầng sạc đang mở rộng tại các thành phố lớn.',
   'Thị trường xe điện tại Việt Nam đang có nhiều mẫu xe mới. Mạng lưới trạm sạc được mở rộng tại Hà Nội và TP.HCM.',
   100, 'published', datetime('now', '-12 hours')),

  ('content-006', 'Tin thể thao: bóng đá Việt Nam', 'DriveWave Sports', NULL, 'news', 'topic-sports',
   'Các đội tuyển chuẩn bị cho loạt trận quốc tế sắp tới.',
   'Đội tuyển quốc gia đang tập trung chuẩn bị cho loạt trận quốc tế trong tháng tới.',
   80, 'published', datetime('now', '-8 hours')),

  ('content-007', 'Stretching 3 phút trước khi lái', 'DriveWave Health', NULL, 'tips', 'topic-health',
   'Ba động tác kéo giãn cổ, vai và lưng trước khi vào ca.',
   'Trước khi lái, hãy thử ba động tác kéo giãn cổ, vai và lưng trong ba phút.',
   60, 'published', datetime('now', '-1 days')),

  ('content-008', 'Cập nhật giao thông nội đô Hà Nội', 'DriveWave Traffic', NULL, 'briefing', 'topic-traffic',
   'Một số nút giao thông trung tâm có đông nhẹ vào giờ tan sở.',
   'Tại Hà Nội, một số nút giao trung tâm ghi nhận đông nhẹ vào giờ tan sở chiều nay.',
   70, 'published', datetime('now', '-4 hours'));

-- Draft content for admin demo
INSERT OR IGNORE INTO content_items (id, title, source_name, content_type, topic_id, summary_text, duration_seconds, status) VALUES
  ('content-draft-001', 'Bản nháp: phỏng vấn startup logistics', 'DriveWave Editorial', 'feature', 'topic-business',
   'Bản nháp nội dung phỏng vấn.', 120, 'draft');

-- Sponsored placeholder
INSERT OR IGNORE INTO content_items (id, title, source_name, content_type, topic_id, summary_text, duration_seconds, status, published_at) VALUES
  ('content-sponsored-001', 'Nội dung tài trợ: ưu đãi dịch vụ xe (mẫu)', 'Sponsor Placeholder', 'sponsored', 'topic-grab-tips',
   'Đây là slot quảng cáo mẫu cho MVP. Không phải quảng cáo thật.', 30, 'published', datetime('now'));

INSERT OR IGNORE INTO sponsor_campaigns (id, name, sponsor_name, target_topic_id, content_item_id, status, start_date, end_date, frequency_cap) VALUES
  ('campaign-demo', 'Demo sponsor slot', 'Placeholder Sponsor', 'topic-grab-tips', 'content-sponsored-001', 'active', date('now', '-7 days'), date('now', '+30 days'), 2);

-- Demo admin user (password: admin123) — hash generated at runtime in seed script; SQL uses placeholder
-- Demo user created via API signup in README
