# Reader Sidebar and Feedback Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Sửa sidebar 360px và thêm góp ý được lưu trên backend trên nhánh feedback đã được kiểm tra.
**Architecture:** Component và provider hiện có xử lý hiển thị, chuẩn hóa lựa chọn cũ. Hộp thoại đổi tài liệu dùng DocumentProvider. Góp ý đi qua API client, endpoint/service/repository/model theo quy ước dự án.
**Tech Stack:** React/TypeScript/Tailwind, FastAPI/Pydantic/SQLAlchemy/PostgreSQL, Vitest/Playwright/pytest.
**Spec:** ../specs/2026-12-07-reader-feedback-design.md

## Global Constraints
- Bảng Giao diện rộng 360px; sáu phông, sáu theme; chữ tối thiểu 14px, tên phông một dòng.
- Không thêm thư viện; mọi request frontend qua lib/api.ts; UI tiếng Việt, màu token Tailwind và component common.
- Chỉ thay tài liệu khi nhập thành công; góp ý chỉ báo thành công sau backend lưu.
- Nhánh feedback do người dùng chỉ định, không chuyển nhánh, không commit/push tự động.

## Review Focus
- Cài đặt cũ từ localStorage/API phải chuyển atkinson→inter và giữ nguyên theme navy. Người dùng yêu cầu khôi phục Đen sau khi xem sidebar 360px.
- Không tràn ngang hay cắt tooltip khi dùng thanh cuộn cổ điển; focus, 360px và theme tối.
- Hủy/lỗi nhập tệp không xóa tài liệu, Escape và focus hoạt động.
- Góp ý lỗi không mất nội dung; đổi loại không gửi trường ẩn; chống bấm gửi trùng.
- API kiểm tra giới hạn/chuỗi trắng/email, không lộ phản hồi người khác.

## Task 1: Sidebar và tài liệu mới
- [x] Thêm test hành vi chuẩn hóa cài đặt và hủy/mở tài liệu mới; chạy thấy fail.
- [x] Sửa provider/API types, ThemeDock, AppearancePanel, ReadingPanel, ToolRail và nơi dùng ở reader/vocabulary/homepage/accessibility; xóa tải font không dùng. Cập nhật backend DisplaySettings chấp nhận và chuẩn hóa lựa chọn cũ.
- [x] Thêm hộp thoại nhập dùng component có sẵn; kiểm tra focus, hủy, lỗi tệp, mở thành công. Sửa ba lỗi lint baseline trong subtree đọc.
- [x] Chạy test liên quan, TypeScript/lint, kiểm tra giao diện bằng Chrome.

## Task 2: Góp ý
- [x] Thêm test API/schema/service cho guest/auth, validation và persistence; chạy thấy fail.
- [x] Thêm model/schema/repository/service/endpoint + migration sau head hiện tại. Thêm export CSV cục bộ; không có GET công khai.
- [x] Thêm frontend lib/feedback.ts qua apiFetch, ba mẫu form dùng Button/Input hiện có; test gửi, lỗi, thay loại và pending.
- [x] Cập nhật docs và bỏ cấu hình mailto không còn dùng. Chạy toàn bộ pytest, frontend test/lint/tsc/build, kiểm tra luồng trên Chrome.

## Task 3: Review
- [x] Reviewer độc lập xem diff chưa commit; xử lý phát hiện quan trọng và kiểm tra lại phần sửa.
- [x] Báo kết quả cùng giới hạn kiểm thử và migration cần áp dụng; không commit/push.

