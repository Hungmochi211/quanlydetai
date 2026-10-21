-- Tạo bảng LoaiMaDeTai để quản lý các loại tiền tố mã đề tài
IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'LoaiMaDeTai')
BEGIN
    CREATE TABLE LoaiMaDeTai (
        id INT IDENTITY(1,1) PRIMARY KEY,
        maLoai NVARCHAR(50) NOT NULL UNIQUE,
        tenLoai NVARCHAR(255) NULL,
        moTa NVARCHAR(500) NULL,
        kichHoat BIT NOT NULL DEFAULT 1,
        ngayTao DATETIME NOT NULL DEFAULT GETDATE(),
        ngayCapNhat DATETIME NOT NULL DEFAULT GETDATE()
    );

    -- Dữ liệu khởi tạo mặc định
    INSERT INTO LoaiMaDeTai (maLoai, tenLoai, moTa, kichHoat)
    VALUES 
        (N'SV2024-', N'Đề tài sinh viên 2024', N'Mã tiền tố đề tài NCKH sinh viên năm 2024', 1),
        (N'SV2025-', N'Đề tài sinh viên 2025', N'Mã tiền tố đề tài NCKH sinh viên năm 2025', 1),
        (N'SV2026-', N'Đề tài sinh viên 2026', N'Mã tiền tố đề tài NCKH sinh viên năm 2026', 1),
        (N'SV2027-', N'Đề tài sinh viên 2027', N'Mã tiền tố đề tài NCKH sinh viên năm 2027', 1),
        (N'SV2028-', N'Đề tài sinh viên 2028', N'Mã tiền tố đề tài NCKH sinh viên năm 2028', 1);
END
GO
