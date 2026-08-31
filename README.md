# 🎯 IELTS Shadowing AI Studio

Ứng dụng web luyện nói tiếng Anh và **IELTS Speaking** chuyên sâu theo phương pháp **Shadowing thông minh trên nền tảng YouTube**, tích hợp trí tuệ nhân tạo (AI) nhận diện giọng nói, chấm chữa phát âm chuẩn IPA thời gian thực và quản lý lịch sử học tập.

---

## ✨ Tính Năng Nổi Bật

- 🎬 **YouTube Smart Shadowing**: Dán bất kỳ link video YouTube nào để tự động trích xuất phụ đề song ngữ Anh - Việt.
- ⚡ **Real-time Live Sync & Autoscroll**: Cuộn và làm nổi bật từng câu thoại theo thời gian thực (~30 FPS) khi video đang phát.
- 🗣️ **AI Speech Evaluation & Chấm Điểm Phát Âm**:
  - Nhận diện giọng nói trực tiếp qua Micro bằng Web Speech API.
  - So khớp chi tiết từng từ (Word-by-word Diff), phát hiện từ phát âm sai hoặc bị sót.
  - Chấm điểm độ chính xác (Accuracy), độ lưu loát (Fluency) và ước tính band điểm IELTS Speaking tương ứng.
- 📖 **100% Phiên Âm Quốc Tế (Standard IPA)**: Tự động tạo phiên âm IPA chuẩn xác cho từng câu nói.
- ⏱️ **Bộ Tinh Chỉnh Mốc Thời Gian (Time Fine-Tuning)**: Cho phép tăng/giảm `[-0.2s]` / `[+0.2s]` mốc bắt đầu/kết thúc câu trực quan và lưu vĩnh viễn.
- 🎧 **Chế Độ Nghe Kép**: Lựa chọn giữa âm thanh gốc của video YouTube hoặc **Giọng AI Chuẩn phòng thu (Studio Crystal-Clear)** 100% không tạp âm.
- 📚 **Quản Lý Lịch Sử Bài Học (History Manager)**: Tự động lưu các bài đã import với ảnh thumbnail, số lượng câu thoại và hỗ trợ xóa có xác nhận an toàn.
- 📱 **Tương Thích Mọi Thiết Bị (100% Responsive)**: Tối ưu hoàn hảo cho Mobile (iPhone/Android), iPad/Tablet và Desktop/Laptop.
- 🌓 **Chế Độ Giao Diện Sáng / Tối (Light & Dark Theme)**.

---

## 🛠️ Công Nghệ Sử Dụng

- **Frontend**: HTML5, Vanilla CSS3 (Custom Glassmorphism Design System, CSS Grid & Flexbox), ES6+ JavaScript.
- **Backend**: Python 3 (`http.server`, `youtube_transcript_api`, `gruut`, `eng_to_ipa`).
- **AI & Audio**: Web Speech Synthesis & Recognition API, HTML5 Canvas Web Audio Waveform Visualizer.

---

## 🚀 Hướng Dẫn Cài Đặt & Chạy Cục Bộ

### 1. Yêu cầu hệ thống:
- Python 3.8 trở lên.

### 2. Cài đặt các thư viện cần thiết:
```bash
pip install -r requirements.txt
```

### 3. Khởi chạy Web Server:
```bash
python server.py
```

### 4. Mở ứng dụng:
Truy cập trình duyệt tại: **`http://localhost:3000`**

---

## 🌐 Hướng Dẫn Deploy Lên Cloud (Render.com)

1. Đẩy mã nguồn lên GitHub.
2. Vào **[Render.com](https://render.com/)** $\rightarrow$ Tạo **New Web Service** $\rightarrow$ Kết nối Repository này.
3. Cấu hình:
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `python server.py`
4. Nhấn **Deploy** và nhận link website miễn phí!

---

## 📄 Bản quyền
Phát triển bởi **trluwc**. Phục vụ mục đích học tập và nâng cao kỹ năng IELTS Speaking.
