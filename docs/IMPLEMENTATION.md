# Phạm vi triển khai

## Mô hình đã chốt

Sàn nhiều chủ xe, không phải website của một đội xe duy nhất. Tài khoản User có thể đăng ký thêm hồ sơ chủ xe. Chủ xe chỉ quản lý tài sản/đơn của mình; Admin quản lý sàn; Employee đối soát và hỗ trợ theo quyền.

## Các nhóm chức năng đã có mã nguồn và giao diện

1. **Tìm xe/báo giá**: thông số có cấu trúc, địa điểm/lịch/bộ lọc, phân trang, giá cuối tuần, báo giá server, chính sách snapshot và dấu xác nhận, mã ưu đãi do chủ xe tài trợ.
2. **Chủ xe/xe đăng bán**: đăng ký, kiểm duyệt, giấy tờ riêng tư, ngân hàng nhận tiền, khóa/mở, gán xe cũ, rowversion, nhật ký tác nhân; xe mới cần đủ thông số và giấy tờ.
3. **Lịch/đơn**: chặn bảo trì/đơn ngoài, khoảng vệ sinh, chủ xe nhận/từ chối, hạn giữ chỗ và worker hết hạn; kiểm tra GPLX còn hạn và điều kiện loại xe đã được nhân viên đối chiếu.
4. **Tiền/hoa hồng**: nhiều giao dịch, tiền thuê/bảo đảm/phụ phí riêng; nhận thiếu/thừa; sổ biên lai duy nhất; hợp đồng sau giữ chỗ; quyết toán chủ xe và báo cáo tiền đã thực chi.
5. **Ngoại lệ**: yêu cầu hủy, sàn duyệt, hoàn tiền thực tế, no-show phải xác minh, gia hạn kiểm tra lại lịch, trả sớm hoàn theo thỏa thuận hai bên, đổi ngân hàng qua ticket.
6. **Giao nhận/chứng từ**: ảnh riêng tư, số km/xăng/pin/phụ kiện, hai bên xác nhận, phí km theo snapshot, hoàn bảo đảm, hợp đồng HTML in/lưu PDF và phụ lục.
7. **Chăm sóc/tiếp thị**: ticket hỗ trợ/tranh chấp/quyền dữ liệu, thông báo trong app, email outbox có retry và nhắc lịch, đánh giá từ chuyến thật, trang xe HTML server, sitemap theo tên miền thật.
8. **Vận hành**: thu hồi token sau đổi mật khẩu, proxy tin cậy, health endpoints, no-store cho API, giới hạn auth/upload; Docker/compose mẫu, CI và tài liệu sao lưu/nghiệm thu.

## Các phần cần đơn vị vận hành cung cấp hoặc thực hiện bên ngoài code

- Danh tính công ty/hộ kinh doanh, tên miền, chính sách được duyệt, thông tin thuế/hóa đơn và thủ tục sàn thương mại điện tử hiện hành.
- Hồ sơ chủ xe/xe, loại GPLX được chấp nhận, bảo hiểm và quy trình xử lý sự cố thực tế. Kiểm tra kỹ thuật không chứng minh giấy tờ là thật.
- SQL Server, SMTP, HTTPS/reverse proxy, nơi lưu bền vững, backup và nhân sự đối soát/hỗ trợ.
- Nếu cần tự động đối soát/chi tiền, SMS, định danh điện tử, ký số, hóa đơn: chọn nhà cung cấp và tài khoản hợp lệ trước khi tích hợp. Bản này vận hành thủ công có sổ đối soát, không có webhook giả.
- Kiểm thử tải, đồng thời và phục hồi trên môi trường triển khai thật.

## Giới hạn đã chủ động đặt

- Phiên bản hiện hỗ trợ xe tự lái tối đa 9 chỗ; không có tài xế/điều phối tài xế.
- Một chuyến không quá MaxRentalDays; tổng báo giá tối đa 1 tỷ VND để thống nhất giới hạn giao dịch.
- Một số hàng đợi quản trị và lịch sử hiển thị tối đa 100 bản ghi gần nhất; báo cáo đội xe tối đa 500 xe. Cần mở phân trang đầy đủ khi mở rộng quy mô.
- Xác nhận trên web và hợp đồng HTML không tự trở thành chữ ký số. Hoạt động pháp lý/nghiệp vụ phải được đơn vị vận hành rà soát.
- Thời hạn lưu dữ liệu là chính sách dự kiến; chưa tự xóa chứng từ/GPLX theo lịch khi còn nghĩa vụ hợp đồng hoặc tranh chấp. Yêu cầu quyền dữ liệu được nhân viên xử lý qua ticket.
- Email dùng cơ chế ít nhất một lần: retry sau sự cố có thể gây nhận lặp. Thông báo trong app là nguồn trạng thái chính xác.
