# HSK 5 — Web App học từ vựng tiếng Trung

Ứng dụng web tối giản, **100% offline**, chạy ngay bằng HTML/CSS/JS thuần (không cần cài `npm` hay chạy server).

## Cách mở nhanh
- Nhấp đúp [index.html](index.html) để mở bằng trình duyệt (Chrome, Edge, Firefox, Safari).

## Tính năng
- **Dữ liệu đầy đủ:** 1.298 từ mới chuẩn **HSK 2.0**, chia thành **52 bài** (25 từ/bài, bài cuối 23 từ), sắp xếp theo độ phổ biến (`frequency`). Có Hán tự giản thể/phồn thể, Pinyin, nghĩa tiếng Việt, nghĩa tiếng Anh dự phòng, từ loại, lượng từ, và cách đọc khác.
- **Tab 1 — Flashcard:** Lọc theo bài / "Cần ôn lại" / "Tất cả", tìm kiếm xuyên suốt 1.298 từ (Hán tự, Pinyin có/không dấu, nghĩa Việt/Anh), lật thẻ (`Space` / click), chuyển thẻ (`←`/`→`), nút **Chưa nhớ** (`1`) / **Đã nhớ** (`2`), danh sách từ mở rộng.
- **Tab 2 — Trắc nghiệm nhanh:** Lấy ngẫu nhiên 10/20/30 câu từ toàn bộ 1.298 từ (hoặc theo bài / từ cần ôn lại), bật/tắt Pinyin, chấm ngay, tự động đưa câu sai vào danh sách cần ôn lại, phím tắt `1`–`4` và `Enter`.
- **Tab 3 — Tiến độ:** Lưu cục bộ qua `localStorage`, thống kê Đã thuộc / Cần ôn lại / Chưa học / tiến độ từng bài (bấm vào bài để học ngay), có nút đặt lại tiến độ kèm xác nhận.
- **Phát âm tiếng Trung:** Dùng Web Speech API (`zh-CN` nếu máy có sẵn gói giọng tiếng Trung).

## Cấu trúc thư mục
```text
hsk5/
├── index.html                    # Giao diện 3 tab
├── styles.css                    # Giao diện tối giản, responsive, hiệu ứng lật thẻ
├── app.js                        # Logic Flashcard, Quiz, Tiến độ, Search, TTS
├── data/
│   ├── raw/hsk5-old-exclusive.json
│   └── hsk5-vi.js                # Dữ liệu sạch đã ghép nghĩa Việt (305 KB)
├── scripts/
│   └── build-data.mjs            # Script ghép HSK 5 JSON + CVDICT.u8 -> hsk5-vi.js
└── tests/
    └── smoke.test.mjs            # Kiểm thử dữ liệu & logic cốt lõi
```

## Chạy kiểm thử & tái tạo dữ liệu
Nếu muốn chạy lại test hoặc build lại `data/hsk5-vi.js` (cần Node.js):

```bash
node --test tests/smoke.test.mjs
node scripts/build-data.mjs /duong-dan/toi/CVDICT.u8
```

## Nguồn dữ liệu & giấy phép
- Danh sách từ vựng & tần suất: [`drkameleon/complete-hsk-vocabulary`](https://github.com/drkameleon/complete-hsk-vocabulary) (MIT License)
- Nghĩa tiếng Việt: [`ph0ngp/CVDICT`](https://github.com/ph0ngp/CVDICT) (CC BY-SA 4.0)

*Lưu ý:* Nghĩa trong CVDICT được dịch tự động bằng AI rồi rà soát thủ công nên một vài từ hiếm có thể diễn đạt chưa thật tự nhiên; app kèm sẵn nghĩa tiếng Anh gốc để đối chiếu. Dữ liệu tiến độ lưu trên trình duyệt và sẽ mất nếu xóa cache/dữ liệu trang.
