import { Link } from "react-router";
import { DataRightsPanel } from "../components/DataRightsPanel";

export function PrivacyPage() {
  return (
    <main className="min-h-screen px-4 pb-20 pt-24 text-[#222222] sm:px-6 bg-white">
      <article className="mx-auto max-w-3xl rounded-[14px] border border-[#dddddd] bg-white p-6 sm:p-10 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-[#0084e6] font-mono">Quyền riêng tư</p>
        <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-[#222222]">Chính sách bảo mật Farely</h1>
        <p className="mt-2 text-xs text-[#6a6a6a]">Cập nhật ngày 16/12/2026</p>
        <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#3f3f3f]">
          <section>
            <h2 className="text-base font-bold text-[#222222]">Dữ liệu giá vé</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">Farely lưu các quan sát giá, tuyến bay, hãng hàng không, thời điểm ghi nhận và liên kết nguồn để xác định mặt bằng giá trung vị và kiểm tra tính xác thực. Giá quan sát không phải cam kết còn chỗ của hãng bay.</p>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">Dữ liệu bạn cung cấp</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">Khi tạo tài khoản hoặc đăng ký theo dõi giá, hệ thống xử lý địa chỉ email, tiêu chí tuyến bay, ngân sách và tuỳ chọn nhận tin. Farely không yêu cầu và không lưu trữ thông tin hộ chiếu, CCCD hay thông tin thẻ thanh toán ngân hàng.</p>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">Phân tích sử dụng</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">Sản phẩm chỉ ghi nhận các tương tác ẩn danh cơ bản như xem chi tiết, lưu cơ hội, chia sẻ và tạo cảnh báo nhằm cải thiện trải nghiệm người dùng.</p>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">Mục đích và chia sẻ</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">Dữ liệu chỉ được dùng để gửi thông báo giá vé mà bạn đã yêu cầu và phòng chống thư rác/lạm dụng. Farely không bán hoặc chia sẻ dữ liệu người dùng cho các bên quảng cáo thứ ba.</p>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">Bên thứ ba xử lý dữ liệu (Sub-processors)</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">Để vận hành dịch vụ, Farely sử dụng các đơn vị hạ tầng và xử lý dữ liệu phụ trợ sau:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs sm:text-sm text-[#6a6a6a]">
              <li><strong className="text-[#222222]">Supabase:</strong> Cơ sở dữ liệu PostgreSQL, xác thực tài khoản và hàm xử lý phía máy chủ.</li>
              <li><strong className="text-[#222222]">Cloudflare Turnstile:</strong> Xác minh chống bot và phòng ngừa lạm dụng tại các biểu mẫu đăng ký cảnh báo.</li>
              <li><strong className="text-[#222222]">Resend:</strong> Gửi email xác nhận (double opt-in) và thông báo biến động giá vé.</li>
              <li><strong className="text-[#222222]">Telegram:</strong> Gửi thông báo giá vé qua Telegram Bot API khi bạn chủ động đăng ký nhận tin qua Telegram.</li>
              <li><strong className="text-[#222222]">GitHub:</strong> Lưu trữ mã nguồn và chạy tác vụ thu thập dữ liệu, dọn dẹp định kỳ qua GitHub Actions.</li>
            </ul>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">Lưu trữ và chuyển dữ liệu xuyên biên giới</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">Dữ liệu của bạn có thể được lưu trữ và xử lý trên hạ tầng máy chủ đặt ngoài lãnh thổ Việt Nam (như Hoa Kỳ, Liên minh châu Âu hoặc Singapore) thông qua các nhà cung cấp nêu trên. Hệ thống áp dụng mã hoá truyền tải (HTTPS/TLS), phân quyền truy cập theo từng chủ sở hữu (Row-Level Security) và băm một chiều (SHA-256 kèm salt máy chủ) đối với địa chỉ IP/email dùng cho giới hạn tần suất yêu cầu.</p>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">Thời gian lưu trữ dữ liệu</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">Tác vụ dọn dẹp tự động (<code className="font-mono text-[11px]">run_retention_cleanup</code>) xoá dữ liệu theo các mốc thời gian cố định sau:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs sm:text-sm text-[#6a6a6a]">
              <li><strong className="text-[#222222]">2 ngày:</strong> Nhật ký giới hạn tần suất yêu cầu (<code className="font-mono text-[11px]">request_rate_limits</code>, chỉ lưu mã băm).</li>
              <li><strong className="text-[#222222]">7 ngày:</strong> Dữ liệu quan sát chuyến bay tạm thời (<code className="font-mono text-[11px]">flights</code>).</li>
              <li><strong className="text-[#222222]">30 ngày:</strong> Cảnh báo giá chưa xác nhận hoặc đã huỷ đăng ký (<code className="font-mono text-[11px]">user_alerts</code>).</li>
              <li><strong className="text-[#222222]">90 ngày:</strong> Sự kiện sử dụng sản phẩm ẩn danh (<code className="font-mono text-[11px]">product_events</code>) và nhật ký quét dữ liệu (<code className="font-mono text-[11px]">scan_runs</code>).</li>
              <li><strong className="text-[#222222]">180 ngày:</strong> Nhật ký gửi thông báo (<code className="font-mono text-[11px]">notification_deliveries</code>) và yêu cầu xoá tài khoản đã hoàn tất (<code className="font-mono text-[11px]">account_deletion_requests</code>).</li>
            </ul>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">Miễn trừ trách nhiệm đối với giải thích AI</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">Các nội dung tóm tắt hoặc giải thích cơ hội giá do AI hỗ trợ chỉ mang tính thông tin tham khảo dựa trên dữ liệu quan sát đã ghi nhận tại thời điểm tạo; đây không phải là lời khuyên du lịch, tư vấn tài chính hay cam kết về giá vé và tình trạng còn chỗ. Khi dữ liệu chưa đủ, hệ thống sẽ hiển thị tóm tắt tất định từ số liệu thực tế.</p>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">Quyền của bạn đối với dữ liệu</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">Bạn có thể huỷ theo dõi bất cứ lúc nào qua liên kết đính kèm trong email thông báo. Khi đăng nhập, bạn có thể tải toàn bộ dữ liệu hoặc yêu cầu xoá vĩnh viễn tài khoản bằng công cụ bên dưới.</p>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">Kênh liên hệ</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">Mọi yêu cầu liên quan đến quyền riêng tư và dữ liệu cá nhân, vui lòng liên hệ ban quản trị qua email: <a href="mailto:support@farely.manhtx.com" className="text-[#0084e6] hover:underline font-medium">support@farely.manhtx.com</a>.</p>
          </section>
        </div>
        <DataRightsPanel />
        <Link to="/terms" className="mt-8 inline-flex min-h-10 items-center rounded-lg border border-[#dddddd] bg-[#f7f7f7] px-4 font-semibold text-xs text-[#222222] hover:bg-[#ebebeb] transition">Xem điều khoản sử dụng</Link>
      </article>
    </main>
  );
}
