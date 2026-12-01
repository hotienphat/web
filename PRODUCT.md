# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

HTML5, CSS3 thuần (`style.css` với CSS Custom Properties & Dual Theme Dark/Light), JavaScript ES6+ thuần; kết hợp Three.js r128 + OrbitControls (WebGL 3D), GSAP 3.12.5, FontAwesome 6.5.1 (qua CDN) và MediaPipe Hands (nạp động cho Camera AI cử chỉ tay). *(Kèm `Portfolio.jsx` là bản tham khảo độc lập bằng React + Tailwind CSS v4 + Framer Motion).*

## Users

Nhà tuyển dụng, đối tác công việc, bạn bè, người quen và cộng đồng trực tuyến. Họ muốn tìm hiểu về Hồ Tiến Phát, xem/tải CV, đánh giá kỹ năng và các dự án thực tế, tương tác trải nghiệm 3D, hoặc liên hệ và ủng hộ (donate).

## Product Purpose

Đóng vai trò là không gian số cá nhân (Portfolio) của Hồ Tiến Phát (Lake Fot). Mục tiêu chính là thể hiện kỹ năng lập trình web & đồ họa tương tác để tìm kiếm cơ hội việc làm, cung cấp CV PDF tải nhanh, chia sẻ dự án/công cụ cá nhân, các liên kết nhanh và tính năng nhận donate.

## Positioning

Một trang portfolio cá nhân không chỉ hiển thị thông tin khô khan mà còn mang tính tương tác và giải trí cao. Việc kết hợp trình phát nhạc dạng Music Dock + Drawer kèm Dynamic Island hiển thị lời bài hát đồng bộ, không gian cây 3D 4 mùa điều khiển bằng cử chỉ tay qua Camera AI (MediaPipe Hands), thẻ sinh viên vật lý Lanyard Badge và các hiệu ứng Canvas (particles, cursor trail) giúp tạo ấn tượng khác biệt mạnh mẽ so với các trang CV/Portfolio thông thường.

## Operating Context

Người dùng truy cập qua trình duyệt web trên cả desktop và thiết bị di động (hỗ trợ cả chế độ tối Dark Moss Green và chế độ sáng Light Theme). Giao diện được thiết kế để người dùng có thể thư giãn nghe nhạc, tương tác 3D trong khi duyệt qua thông tin, CV và các dự án của tác giả.

## Capabilities and Constraints

- Trang web tĩnh (Static Site) chạy trực tiếp không cần build tool phức tạp (`index.html` + `style.css` + `data.js` / `script.js` / `tree.js`), dễ dàng triển khai trên GitHub Pages.
- Tận dụng HTML5 Canvas cho hiệu ứng nền sinh động (hệ thống hạt nền và vệt con trỏ chuột trên desktop) và Three.js WebGL cho mô hình cây 3D 4 mùa.
- Tích hợp **Camera AI cử chỉ tay (MediaPipe Hands)** nạp theo nhu cầu và xử lý 100% cục bộ trên trình duyệt (xoay cây 3D, thu phóng, đổi 4 mùa bằng 1–4 ngón tay).
- Trình phát nhạc tùy biến dạng **Music Dock nổi bên trái + Slide-out Drawer** kết hợp **Dynamic Island Lyrics Pill** ở thanh điều hướng trên cùng để đồng bộ lời bài hát theo thời gian thực.
- Hỗ trợ xem trực tiếp và tải về **CV PDF** (`assets/CV_Ho_Tien_Phat_Portfolio.pdf`), chuyển đổi giao diện Dark/Light dạng sóng tròn (View Transitions API), cùng tính năng hiện/ẩn mã QR và sao chép STK quyên góp (MoMo, VietinBank).
- Ràng buộc: Hai tệp nhạc định dạng `.flac` trong `assets/` có dung lượng lớn (~60 MB và ~67 MB; đã tối ưu `preload = 'metadata'` để không tải sẵn toàn bộ khi vừa vào trang) và ảnh thẻ JPEG (~1.6 MB) nên cần nén/tối ưu thêm nếu muốn thu gọn kích thước repository.

## Brand Commitments

- Tên định danh: Hồ Tiến Phát (Fot / Lake Fot).
- Thông tin cốt lõi: Sinh viên ngành Công nghệ thông tin tại trường HUTECH, quê quán Lâm Đồng.
- Giọng điệu (Tone & Voice): Thân thiện, cởi mở, hướng tới cộng đồng ("Chào mừng bạn!", "Mời mình một ly cà phê").

## Evidence on Hand

- Tài nguyên hình ảnh & tài liệu thực tế trong `assets/`: Avatar (`avt.png`), ảnh chân dung tách nền (`xoaphong.png`), ảnh thẻ (`hinhthe.jpg`, `anhthe.jpg`), logo HUTECH (`hutech.png`), ảnh bìa nhạc (`LVE.jpg`, `spin.jpg`, `Phepmaulogo.jpg`, `CGDH.jpg`), CV PDF (`CV_Ho_Tien_Phat_Portfolio.pdf`), mã QR (`Momo.png`, `Viettin.png`).
- Thông tin quyên góp thực tế (MoMo, VietinBank) và email liên hệ (`tienfot208@gmail.com`).
- Các liên kết mạng xã hội & sản phẩm thực tế (Facebook, Instagram, Threads, YouTube, Kỷ Luật Online, Tạo Khung Avatar, Hệ Thống Trực Nề Nếp).

## Product Principles

1. **Trải nghiệm cá nhân hóa:** Dùng âm nhạc, lời bài hát đồng bộ (Dynamic Island) và tương tác 3D/vật lý làm cầu nối cảm xúc với người xem.
2. **Cân bằng giữa chuyên nghiệp và thú vị:** Cung cấp đầy đủ thông tin, dự án thực tế và CV PDF cho nhà tuyển dụng nhưng vẫn giữ được cá tính sáng tạo của thế hệ trẻ.
3. **Giữ kiến trúc đơn giản, hiệu quả:** Phát triển trên nền tảng web thuần túy (`style.css` + Vanilla JS) để tối ưu việc bảo trì và có thể triển khai nhanh chóng trên GitHub Pages mà không cần build pipeline phức tạp.
