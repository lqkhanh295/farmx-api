# KIẾN TRÚC HỆ THỐNG GROWERLINK (FARMX PACKAGES 1B & 1C)

**Phạm vi:** Package `1B` (Grower & Spatial Plot Register) + Package `1C` (Cooperative Portal, Offtake Contracts, Advances & QR Input Custody) + Core `1A` Plumbing  
**Mô hình:** Modular Monolith (`farmx-api`) + Next.js Web/Coop Portal (`farmx-web`) + React Native Offline-First App (`farmx-mobile`)

---

## 1. Sơ đồ Kiến trúc Tổng thể (System Architecture)

```mermaid
flowchart TB
    subgraph Clients["1. TẦNG KÊNH NGƯỜI DÙNG"]
        W1["Company Web Console<br/>(Next.js + MapLibre GL JS MVT)<br/>Admin · Contract Officer · Warehouse"]
        W2["Cooperative Portal<br/>(Next.js Web)<br/>HTX Manager · Nhập hộ · Phân bổ lô"]
        M1["Field & Grower Mobile App<br/>(React Native / Expo · RAM 2GB)<br/>Offline SQLite · GPS Walking · QR 3 chạm"]
    end

    subgraph Edge["2. TẦNG BIÊN & BẢO MẬT (NestJS Guards)"]
        G1["HTTPS/TLS · CORS · Rate Limit"]
        G2["Auth Guard (JWT + Refresh + SMS OTP)"]
        G3["RBAC (6 Roles) ∩ Geographic Data Scope"]
        G4["Idempotency-Key & Audit Interceptor"]
    end

    subgraph Core["3. MODULAR MONOLITH (farmx-api · NestJS + TypeScript)"]
        direction LR
        M1A["Core 1A Module<br/>Org Tree · Master Data · Auth · NTF · DOC"]
        M1B["Package 1B: Growers & Coops<br/>Legal Profile · Vi Fuzzy Dedup · Exceptions"]
        M3S["Package 1B: Spatial (GIS)<br/>Polygon Valid · Overlap Control · MVT Tiles"]
        M1C["Package 1C: Contracts & Custody<br/>Contracts · Handovers · QR Lots · Advances"]
    end

    subgraph Data["4. TẦNG DỮ LIỆU & LƯU TRỮ"]
        DB[("PostgreSQL 16 + PostGIS<br/>pg_trgm · unaccent · ST_AsMVT<br/>22 Bảng chuẩn")]
        RD[("Redis 7<br/>OTP · Session · Idempotency Cache")]
        S3[("Object Storage (S3/MinIO)<br/>CCCD · Giấy tờ đất · Ảnh GPS")]
    end

    subgraph Downstream["5. GIAO ĐIỂM LIÊN NHÓM (Fixed IDs)"]
        D1["Gói 1D (Monitoring) & Gói 1E (Purchasing)<br/>Dùng chung grower_code · plot_code · lot_qr"]
    end

    Clients --> Edge
    Edge --> Core
    Core --> DB
    Core --> RD
    Core --> S3
    M1B -. "Shared IDs" .-> Downstream
    M3S -. "Shared IDs" .-> Downstream
    M1C -. "Shared QR & Advances" .-> Downstream
```

---

## 2. Luồng Chuỗi Bàn Giao Vật Tư QR & Tạm Ứng Hợp Đồng (3 Chặng)

```mermaid
sequenceDiagram
    actor WH as Warehouse Keeper
    participant API as GrowerLink API (1C)
    actor COOP as Cooperative Manager
    actor GRW as Grower (Mobile 3 chạm)

    WH->>API: Phát hành lô giống/phân (input_lots) + sinh QR FXL1 (không PII)
    API-->>WH: Xuất nhãn PDF tem QR dán thùng/bao

    Note over WH,COOP: Chặng 1: WAREHOUSE_TO_COOP
    COOP->>API: Quét QR lô hàng xác nhận nhận tại HTX (custody_handovers)
    API-->>API: Cập nhật lot.status = IN_COOP_CUSTODY

    Note over COOP,GRW: Chặng 2: COOP_TO_GROWER (gắn hợp đồng)
    COOP->>API: Phân bổ số lượng từ lô cho xã viên theo contract_id
    GRW->>API: Mở App -> Quét QR -> Chạm Xác nhận (<= 3 chạm, kèm GPS)
    API-->>API: Ghi custody_handovers = CONFIRMED
    API-->>API: Tự động sinh advances (INPUT_CREDIT) gắn contract_id
    API-->>GRW: Thông báo SMS/App số dư tạm ứng mới
```

---

## 3. Luồng Đăng ký Offline & Xử lý Gián đoạn Giữa vụ (Mentor Hard Problem #1)

```mermaid
flowchart LR
    subgraph Offline["Mobile CBVT (Offline-first)"]
        A1["Đăng ký Nông hộ + Đi bộ GPS"] --> A2["Lưu cục bộ SQLite + Idempotency-Key"]
        A2 --> A3["Có mạng -> Delta Sync"]
    end

    subgraph DedupOverlap["Kiểm tra Ràng buộc Server"]
        A3 --> B1{"Trùng CCCD hoặc<br/>Fuzzy Tiếng Việt >= 0.8?"}
        B1 -- "Có" --> B2["Chặn / Tạo duplicate_exceptions"]
        B1 -- "Không" --> B3{"Chồng lấn Polygon<br/>vượt ngưỡng 2%?"}
        B3 -- "Có" --> B4["Chặn / Tạo plot_overlap_exceptions"]
        B3 -- "Không" --> B5["Lưu hợp lệ + Cập nhật MVT Tile"]
    end

    subgraph Handover["Gián đoạn canh tác giữa vụ (Mentor)"]
        C1["Nông hộ gặp sự cố<br/>(không xóa cứng)"] --> C2["Tạo contract_handovers<br/>(TRANSFER / SUBLEASE / TAKEOVER)"]
        C2 --> C3["Đóng băng công nợ cũ<br/>(FROZEN_HANDOVER)"]
        C3 --> C4["Tạo hợp đồng kế tiếp<br/>cho hộ mới / HTX"]
    end
```
