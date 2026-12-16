# Kết quả kiểm tra ngày 16/10/2026

- Release build và publish thành công.
- 67 kiểm thử backend đạt: nghiệp vụ tiền/trạng thái và HTTP phân quyền.
- 7 kiểm thử frontend đạt: escape HTML, URL ảnh, module hành động và hủy hộp thoại.
- 51 file JavaScript qua kiểm tra cú pháp.
- Browser smoke đạt trên 17 trang ở kích thước điện thoại, có xem báo giá và gửi booking cùng consent/fingerprint. API dùng fixture.
- Model khớp migration; tạo được SQL nâng cấp idempotent.
- Gói publish không mang appsettings.Local.json, App_Data hoặc bản sao ảnh người dùng. Code/file người dùng được triển khai riêng.
- Kiểm tra git diff whitespace không có lỗi.

## Giới hạn xác nhận

HTTP tests dùng EF InMemory, service tests dùng mock. Chưa chứng minh khóa SQL, cạnh tranh đặt lịch, unique index và nâng cấp dữ liệu trên SQL Server thật.
Đã thử kết nối chỉ đọc bằng Microsoft.Data.SqlClient theo cấu hình hiện có; không kết nối được (SQL error 2). Không thay đổi schema hoặc dữ liệu.
Chưa gửi SMTP thật, chưa xác nhận giao dịch ngân hàng, chưa chạy Docker và chưa xuất bản website. Cần thực hiện các bước trong DEPLOYMENT.md trước khi mở nhận khách.

Việc kiểm thử kỹ thuật không xác nhận tính thật của hồ sơ, điều khoản pháp lý, nghĩa vụ thuế hoặc phạm vi bảo hiểm. Đây là phần đơn vị vận hành phải đối chiếu khi nghiệm thu.
