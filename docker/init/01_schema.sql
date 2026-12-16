-- ============================================================================
-- FARMX - PHYSICAL DATABASE SCHEMA (PostgreSQL 16 + PostGIS)
-- Covers all 26 Modules / 224 FRs (GĐ1, GĐ2, GĐ3 & Gói E SAP Ready)
-- Standard Base Columns per FRS Section 14.5
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- ============================================================================
-- 1. NHÓM NỀN TẢNG & TỔ CHỨC (ADM, MDM, NTF, DOC) — Gói 1A
-- ============================================================================

CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(30) UNIQUE NOT NULL,
    name VARCHAR(150) NOT NULL,
    country_code VARCHAR(10) DEFAULT 'VN',
    currency_code VARCHAR(10) DEFAULT 'VND',
    timezone VARCHAR(50) DEFAULT 'Asia/Ho_Chi_Minh',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    is_deleted BOOLEAN DEFAULT FALSE
);

CREATE TABLE org_units (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    parent_id UUID REFERENCES org_units(id),
    unit_type VARCHAR(20) NOT NULL CHECK (unit_type IN ('COMPANY','FACTORY','STATION','AREA')),
    code VARCHAR(30) NOT NULL,
    name VARCHAR(150) NOT NULL,
    admin_region_code VARCHAR(30),
    external_id VARCHAR(64),
    source_system VARCHAR(20) DEFAULT 'FARMX',
    version INT DEFAULT 1,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (tenant_id, code)
);

CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    code VARCHAR(40) NOT NULL,
    name VARCHAR(100) NOT NULL,
    default_scope VARCHAR(10) NOT NULL, -- S1..S8
    permissions JSONB NOT NULL DEFAULT '{}', -- RBAC matrix (Phụ lục A.1)
    is_deleted BOOLEAN DEFAULT FALSE,
    UNIQUE (tenant_id, code)
);

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    org_unit_id UUID REFERENCES org_units(id),
    username VARCHAR(80),
    phone VARCHAR(20),
    email VARCHAR(120),
    password_hash TEXT,
    full_name VARCHAR(150) NOT NULL,
    failed_attempts INT DEFAULT 0,
    locked_until TIMESTAMPTZ,
    mfa_enabled BOOLEAN DEFAULT FALSE,
    consent_nd13 BOOLEAN DEFAULT FALSE,
    consent_at TIMESTAMPTZ,
    status VARCHAR(20) DEFAULT 'ACTIVE',
    version INT DEFAULT 1,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE user_role_scopes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id),
    role_id UUID NOT NULL REFERENCES roles(id),
    scope_level VARCHAR(10) NOT NULL, -- S1..S8
    scope_ref_ids UUID[] DEFAULT '{}', -- factory/station/area/coop IDs
    valid_from DATE NOT NULL DEFAULT CURRENT_DATE,
    valid_to DATE,
    is_delegation BOOLEAN DEFAULT FALSE, -- FR-ADM-12
    approved_by UUID REFERENCES users(id)
);

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    actor_id UUID REFERENCES users(id),
    action VARCHAR(50) NOT NULL,
    entity_name VARCHAR(80) NOT NULL,
    entity_id UUID,
    before_data JSONB,
    after_data JSONB,
    correlation_id VARCHAR(64),
    ip_address VARCHAR(45),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE master_catalogs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    catalog_type VARCHAR(40) NOT NULL, -- CROP, VARIETY, SEASON, SOIL_TYPE, GRADE, CERT_TYPE, PEST, TASK_CATEGORY
    code VARCHAR(40) NOT NULL,
    name_vi VARCHAR(150) NOT NULL,
    name_en VARCHAR(150),
    attributes JSONB DEFAULT '{}',
    valid_from DATE,
    valid_to DATE,
    external_id VARCHAR(64),
    source_system VARCHAR(20) DEFAULT 'FARMX',
    sync_status VARCHAR(20) DEFAULT 'LOCAL',
    synced_at TIMESTAMPTZ,
    is_active BOOLEAN DEFAULT TRUE,
    is_deleted BOOLEAN DEFAULT FALSE,
    UNIQUE (tenant_id, catalog_type, code)
);

CREATE TABLE materials (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    material_type VARCHAR(30) NOT NULL CHECK (material_type IN ('SEEDLING','FERTILIZER','PESTICIDE','TOOL')),
    code VARCHAR(40) NOT NULL,
    name VARCHAR(150) NOT NULL,
    uom VARCHAR(20) NOT NULL,
    active_ingredient VARCHAR(150),
    phi_days INT DEFAULT 0, -- Pre-Harvest Interval
    mrl_limit NUMERIC(10,4),
    is_banned BOOLEAN DEFAULT FALSE, -- BR-04
    max_dose_per_ha NUMERIC(10,3),
    external_id VARCHAR(64), -- SAP Material
    source_system VARCHAR(20) DEFAULT 'FARMX',
    sync_status VARCHAR(20) DEFAULT 'LOCAL',
    synced_at TIMESTAMPTZ,
    is_deleted BOOLEAN DEFAULT FALSE,
    UNIQUE (tenant_id, code)
);

CREATE TABLE price_lists (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    region_id UUID REFERENCES org_units(id),
    crop_code VARCHAR(40) NOT NULL,
    grade_code VARCHAR(30) NOT NULL,
    unit_price NUMERIC(14,2) NOT NULL,
    effective_from DATE NOT NULL,
    effective_to DATE,
    external_id VARCHAR(64), -- SAP Condition
    source_system VARCHAR(20) DEFAULT 'FARMX',
    is_deleted BOOLEAN DEFAULT FALSE
);

CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    user_id UUID REFERENCES users(id),
    channel VARCHAR(20) NOT NULL, -- IN_APP, PUSH, SMS, ZALO, EMAIL
    title VARCHAR(200) NOT NULL,
    body TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'PENDING',
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE attachments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    entity_name VARCHAR(60) NOT NULL,
    entity_id UUID NOT NULL,
    file_url TEXT NOT NULL,
    file_type VARCHAR(30),
    file_size_kb INT,
    gps_lat DOUBLE PRECISION,
    gps_lng DOUBLE PRECISION,
    captured_at TIMESTAMPTZ,
    uploaded_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 2. VÙNG TRỒNG, NÔNG HỘ & HTX (LND, GRW, COP) — Gói 1B & 1C
-- ============================================================================

CREATE TABLE cooperatives (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    factory_id UUID REFERENCES org_units(id),
    station_id UUID REFERENCES org_units(id),
    code VARCHAR(30) NOT NULL,
    name VARCHAR(150) NOT NULL,
    tax_id VARCHAR(30) UNIQUE,
    representative VARCHAR(120),
    phone VARCHAR(20),
    address TEXT,
    external_id VARCHAR(64), -- SAP Business Partner
    source_system VARCHAR(20) DEFAULT 'FARMX',
    sync_status VARCHAR(20) DEFAULT 'LOCAL',
    status VARCHAR(20) DEFAULT 'ACTIVE',
    version INT DEFAULT 1,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE growers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    user_id UUID REFERENCES users(id),
    coop_id UUID REFERENCES cooperatives(id),
    station_id UUID REFERENCES org_units(id),
    area_id UUID REFERENCES org_units(id),
    cbvt_id UUID REFERENCES users(id),
    grower_code VARCHAR(30) NOT NULL,
    grower_type VARCHAR(30) NOT NULL, -- INDIVIDUAL, HOUSEHOLD, COOP_GROUP, ENTERPRISE
    grower_group VARCHAR(20) DEFAULT 'LINKED', -- CORE (Nhóm 1), LINKED (Nhóm 2)
    full_name VARCHAR(150) NOT NULL,
    cccd_tax_enc TEXT NOT NULL, -- AES-256 encrypted
    cccd_hash VARCHAR(64) UNIQUE NOT NULL, -- BR-01 uniqueness check
    phone VARCHAR(20) NOT NULL,
    bank_account_enc TEXT, -- AES-256 encrypted
    bank_name VARCHAR(80),
    qr_code VARCHAR(64) UNIQUE NOT NULL,
    rank_grade VARCHAR(5), -- A, B, C
    reputation_score INT DEFAULT 100,
    risk_level VARCHAR(10) DEFAULT 'GREEN', -- GREEN, YELLOW, RED
    status VARCHAR(20) DEFAULT 'ACTIVE',
    version INT DEFAULT 1,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (tenant_id, grower_code)
);

CREATE TABLE grower_certifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    grower_id UUID NOT NULL REFERENCES growers(id),
    cert_type VARCHAR(50) NOT NULL, -- GLOBALGAP, VIETGAP, ORGANIC...
    cert_number VARCHAR(80) NOT NULL,
    issuer VARCHAR(120),
    issued_date DATE NOT NULL,
    expiry_date DATE NOT NULL, -- BR-06: alert 90/60/30d
    file_url TEXT,
    status VARCHAR(20) DEFAULT 'VALID'
);

CREATE TABLE fields (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    grower_id UUID NOT NULL REFERENCES growers(id),
    region_id UUID REFERENCES org_units(id),
    field_code VARCHAR(30) NOT NULL,
    land_owner_name VARCHAR(150),
    land_origin VARCHAR(30), -- OWNED, RENTED
    soil_type VARCHAR(40),
    area_ha NUMERIC(10,4) NOT NULL,
    distance_km NUMERIC(8,2),
    geom GEOMETRY(Polygon, 4326), -- PostGIS WGS84
    centroid GEOMETRY(Point, 4326),
    irrigation_info JSONB DEFAULT '{}',
    status VARCHAR(20) DEFAULT 'ACTIVE',
    version INT DEFAULT 1,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (tenant_id, field_code)
);
CREATE INDEX idx_fields_geom ON fields USING GIST (geom);

CREATE TABLE soil_analyses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    field_id UUID NOT NULL REFERENCES fields(id),
    sampled_date DATE NOT NULL,
    ph NUMERIC(4,2),
    organic_matter NUMERIC(5,2),
    npk_metrics JSONB DEFAULT '{}', -- N, P2O5, K2O, Ca, Mg, CEC...
    recommendation TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 3. HỢP ĐỒNG, ĐẦU TƯ, KHO & VƯỜN ƯƠM (CTR, INV, NUR) — Gói 1C & 2A
-- ============================================================================

CREATE TABLE contracts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    contract_no VARCHAR(40) NOT NULL,
    contract_type VARCHAR(30) NOT NULL, -- INVEST, OFFTAKE, BOTH
    party_type VARCHAR(30) NOT NULL, -- DN_HTX, HTX_GROWER, DN_GROWER
    coop_id UUID REFERENCES cooperatives(id),
    grower_id UUID REFERENCES growers(id),
    season_code VARCHAR(30) NOT NULL,
    crop_code VARCHAR(40) NOT NULL,
    committed_tons NUMERIC(12,3) NOT NULL,
    monthly_plan JSONB DEFAULT '{}',
    price_mode VARCHAR(20) NOT NULL, -- FIXED, MARKET, FLOOR
    unit_price NUMERIC(14,2),
    invest_limit NUMERIC(14,2) DEFAULT 0, -- BR-03
    valid_from DATE NOT NULL,
    valid_to DATE NOT NULL,
    external_id VARCHAR(64),
    status VARCHAR(20) DEFAULT 'DRAFT',
    approved_by UUID REFERENCES users(id),
    version INT DEFAULT 1,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (tenant_id, contract_no)
);

CREATE TABLE contract_fields (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    contract_id UUID NOT NULL REFERENCES contracts(id),
    field_id UUID NOT NULL REFERENCES fields(id),
    contracted_area_ha NUMERIC(10,4) NOT NULL -- BR-02: sum <= field.area_ha
);

CREATE TABLE supply_orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    order_no VARCHAR(40) NOT NULL,
    order_level VARCHAR(20) NOT NULL, -- GROWER_REQ, HTX_CONSOLIDATED
    parent_order_id UUID REFERENCES supply_orders(id),
    coop_id UUID REFERENCES cooperatives(id),
    grower_id UUID REFERENCES growers(id),
    status VARCHAR(20) DEFAULT 'DRAFT', -- BR-13: HTX approve -> DN confirm
    external_id VARCHAR(64), -- SAP Sales Order
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE supply_order_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    supply_order_id UUID NOT NULL REFERENCES supply_orders(id),
    material_id UUID NOT NULL REFERENCES materials(id),
    quantity NUMERIC(12,3) NOT NULL,
    unit_price NUMERIC(14,2) DEFAULT 0
);

CREATE TABLE warehouses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    owner_type VARCHAR(20) NOT NULL, -- STATION, HTX, NURSERY
    owner_id UUID NOT NULL,
    code VARCHAR(30) NOT NULL,
    name VARCHAR(120) NOT NULL
);

CREATE TABLE inventory_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    warehouse_id UUID NOT NULL REFERENCES warehouses(id),
    material_id UUID NOT NULL REFERENCES materials(id),
    tx_type VARCHAR(20) NOT NULL, -- INBOUND, OUTBOUND, ISSUE_GROWER
    quantity NUMERIC(12,3) NOT NULL,
    qr_verified BOOLEAN DEFAULT FALSE, -- BR-14
    ref_entity VARCHAR(40),
    ref_id UUID,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE advances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    slip_no VARCHAR(40) NOT NULL,
    advance_type VARCHAR(20) NOT NULL, -- CASH, MATERIAL, SEEDLING, SERVICE
    grower_id UUID NOT NULL REFERENCES growers(id),
    contract_id UUID NOT NULL REFERENCES contracts(id),
    amount NUMERIC(14,2) NOT NULL,
    remaining_amount NUMERIC(14,2) NOT NULL,
    interest_rate NUMERIC(5,2) DEFAULT 0,
    otp_verified BOOLEAN DEFAULT FALSE,
    status VARCHAR(20) DEFAULT 'PENDING',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE seedling_batches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    batch_code VARCHAR(50) UNIQUE NOT NULL, -- Thùng -> Lô -> Patch
    variety_code VARCHAR(40) NOT NULL,
    nursery_id UUID REFERENCES org_units(id),
    qty_total INT NOT NULL,
    germination_rate NUMERIC(5,2),
    qr_payload VARCHAR(120) UNIQUE NOT NULL,
    assigned_field_id UUID REFERENCES fields(id),
    external_batch_id VARCHAR(64), -- SAP Batch
    status VARCHAR(20) DEFAULT 'IN_NURSERY',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 4. CANH TÁC DAP, NHẬT KÝ, BVTV, GIÁM SÁT & DỰ BÁO (FPL, CLM, CAT, MON, FCT)
-- ============================================================================

CREATE TABLE crop_processes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    crop_code VARCHAR(40) NOT NULL,
    name VARCHAR(150) NOT NULL,
    version_no INT DEFAULT 1,
    stages_dap JSONB NOT NULL, -- [{dap_day, stage, task_category, material_id, dose}]
    is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE task_orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    field_id UUID NOT NULL REFERENCES fields(id),
    process_id UUID REFERENCES crop_processes(id),
    task_category VARCHAR(40) NOT NULL,
    title VARCHAR(150) NOT NULL,
    scheduled_date DATE NOT NULL,
    dap_day INT,
    status VARCHAR(20) DEFAULT 'PENDING',
    assigned_to UUID REFERENCES users(id)
);

CREATE TABLE activity_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    log_no VARCHAR(40) NOT NULL,
    field_id UUID NOT NULL REFERENCES fields(id),
    task_order_id UUID REFERENCES task_orders(id),
    task_category VARCHAR(40) NOT NULL,
    activity_date TIMESTAMPTZ NOT NULL,
    materials_used JSONB DEFAULT '[]', -- [{material_id, qty, dose_ha, phi_days}]
    phi_safe_date DATE, -- BR-05: max(activity_date + phi_days)
    gps_lat DOUBLE PRECISION,
    gps_lng DOUBLE PRECISION,
    photo_url TEXT,
    source_channel VARCHAR(20) NOT NULL, -- MOBILE_GROWER, MOBILE_CBVT, WEB, IOT
    entered_by UUID NOT NULL REFERENCES users(id), -- BR-20
    verified_by_cbvt BOOLEAN DEFAULT FALSE,
    idempotency_key VARCHAR(64) UNIQUE, -- BR-10 offline sync
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE field_visits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    slip_no VARCHAR(40) NOT NULL,
    cbvt_id UUID NOT NULL REFERENCES users(id),
    grower_id UUID NOT NULL REFERENCES growers(id),
    field_id UUID NOT NULL REFERENCES fields(id),
    planned_date DATE NOT NULL,
    checkin_at TIMESTAMPTZ,
    checkin_gps GEOMETRY(Point, 4326), -- BR-11 <= 200m
    is_gps_valid BOOLEAN DEFAULT FALSE,
    growth_metrics JSONB DEFAULT '{}',
    loss_pct NUMERIC(5,2) DEFAULT 0,
    diary_audit_status VARCHAR(20), -- MATCH, MISMATCH
    risk_result VARCHAR(10), -- GREEN, YELLOW, RED (BR-19)
    photo_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE pest_observations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    field_id UUID NOT NULL REFERENCES fields(id),
    pest_code VARCHAR(40) NOT NULL,
    severity VARCHAR(20) NOT NULL,
    affected_pct NUMERIC(5,2),
    ai_diagnosis JSONB,
    photo_url TEXT,
    observed_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE yield_forecasts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    slip_no VARCHAR(40) NOT NULL,
    grower_id UUID NOT NULL REFERENCES growers(id),
    field_id UUID NOT NULL REFERENCES fields(id),
    contract_id UUID REFERENCES contracts(id),
    target_month DATE NOT NULL,
    grower_reg_kg NUMERIC(12,3) DEFAULT 0,
    theoretical_kg NUMERIC(12,3) DEFAULT 0,
    field_adjust_pct NUMERIC(5,2) DEFAULT 0,
    locked_kg NUMERIC(12,3) DEFAULT 0,
    variance_pct NUMERIC(5,2) DEFAULT 0, -- BR-16 +-20% alert
    status VARCHAR(20) DEFAULT 'DRAFT', -- LOCKED, PUSHED_SAP
    locked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 5. THU MUA, CÂN, THANH TOÁN & TRUY XUẤT (HRV, PRC, STL, TRC) — Gói 1E & 3A
-- ============================================================================

CREATE TABLE harvest_schedules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    grower_id UUID NOT NULL REFERENCES growers(id),
    field_id UUID NOT NULL REFERENCES fields(id),
    requested_date DATE NOT NULL,
    estimated_kg NUMERIC(12,3) NOT NULL,
    phi_checked BOOLEAN NOT NULL DEFAULT FALSE, -- BR-05
    status VARCHAR(20) DEFAULT 'PENDING'
);

CREATE TABLE collection_receipts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    coop_id UUID NOT NULL REFERENCES cooperatives(id),
    grower_id UUID NOT NULL REFERENCES growers(id),
    field_id UUID NOT NULL REFERENCES fields(id),
    collection_qr VARCHAR(64) UNIQUE NOT NULL, -- BR-14 & BR-17
    gross_kg NUMERIC(12,3) NOT NULL,
    collected_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE delivery_orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    order_no VARCHAR(40) NOT NULL,
    coop_id UUID REFERENCES cooperatives(id),
    factory_id UUID NOT NULL REFERENCES org_units(id),
    vehicle_plate VARCHAR(20),
    driver_id UUID REFERENCES users(id),
    scheduled_arrival TIMESTAMPTZ,
    external_po_id VARCHAR(64), -- SAP PO / Inbound Delivery
    status VARCHAR(20) DEFAULT 'SCHEDULED'
);

CREATE TABLE produce_receipts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    receipt_no VARCHAR(40) UNIQUE NOT NULL,
    delivery_order_id UUID REFERENCES delivery_orders(id),
    grower_id UUID NOT NULL REFERENCES growers(id),
    field_id UUID NOT NULL REFERENCES fields(id),
    contract_id UUID REFERENCES contracts(id),
    weight_in_kg NUMERIC(12,3) NOT NULL,
    weight_out_kg NUMERIC(12,3) NOT NULL,
    net_kg NUMERIC(12,3) NOT NULL,
    grade_code VARCHAR(30) NOT NULL,
    deduction_pct NUMERIC(5,2) DEFAULT 0,
    payable_kg NUMERIC(12,3) NOT NULL, -- BR-07
    batch_code VARCHAR(50) UNIQUE NOT NULL, -- Traceability batch
    scale_raw_payload JSONB,
    external_gr_id VARCHAR(64), -- SAP GR / QM
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE settlement_statements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    statement_no VARCHAR(40) UNIQUE NOT NULL,
    grower_id UUID NOT NULL REFERENCES growers(id),
    period_from DATE NOT NULL,
    period_to DATE NOT NULL,
    gross_amount NUMERIC(14,2) NOT NULL,
    deduct_interest NUMERIC(14,2) DEFAULT 0, -- BR-08 order: 1. interest
    deduct_material NUMERIC(14,2) DEFAULT 0, -- 2. material
    deduct_cash NUMERIC(14,2) DEFAULT 0,     -- 3. cash
    bonus_amount NUMERIC(14,2) DEFAULT 0,
    net_payable NUMERIC(14,2) NOT NULL,
    status VARCHAR(20) DEFAULT 'DRAFT', -- APPROVED, PAID, SYNCED_SAP
    external_fi_id VARCHAR(64),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE traceability_batches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    batch_code VARCHAR(50) UNIQUE NOT NULL,
    seedling_batch_id UUID REFERENCES seedling_batches(id),
    field_id UUID NOT NULL REFERENCES fields(id),
    receipt_id UUID REFERENCES produce_receipts(id),
    public_qr_token VARCHAR(64) UNIQUE NOT NULL,
    snapshot_json JSONB NOT NULL,
    data_hash VARCHAR(64) NOT NULL, -- SHA-256
    blockchain_tx_hash VARCHAR(100), -- FR-TRC-06 / FR-ADV-04
    blockchain_network VARCHAR(40),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 6. MỞ RỘNG GĐ2–GĐ3 & SAP INTEGRATION (IRR, RES, SUP, CST, ADV, INT)
-- ============================================================================

CREATE TABLE irrigation_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    field_id UUID NOT NULL REFERENCES fields(id),
    water_volume_m3 NUMERIC(10,2),
    weather_snapshot JSONB, -- Open-Meteo API
    iot_sensor_data JSONB,  -- MQTT Mock
    irrigated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE labor_equipment_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    field_id UUID NOT NULL REFERENCES fields(id),
    worker_name VARCHAR(120),
    equipment_code VARCHAR(40),
    hours_worked NUMERIC(6,2),
    cost_amount NUMERIC(12,2) DEFAULT 0,
    logged_date DATE NOT NULL
);

CREATE TABLE support_tickets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    ticket_no VARCHAR(40) UNIQUE NOT NULL,
    grower_id UUID NOT NULL REFERENCES growers(id),
    ticket_type VARCHAR(30) NOT NULL, -- CONSULT, COMPLAINT, SEED_WARRANTY, TRAINING
    voice_audio_url TEXT,
    photo_url TEXT,
    ai_response TEXT,
    assigned_to UUID REFERENCES users(id),
    sla_due_at TIMESTAMPTZ,
    status VARCHAR(20) DEFAULT 'OPEN',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE reward_points (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    grower_id UUID NOT NULL REFERENCES growers(id),
    points INT NOT NULL,
    reason VARCHAR(120) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE cost_ledgers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    field_id UUID NOT NULL REFERENCES fields(id),
    season_code VARCHAR(30) NOT NULL,
    cost_category VARCHAR(30) NOT NULL, -- MATERIAL, LABOR, MACHINE, IRRIGATION, OVERHEAD
    amount NUMERIC(14,2) NOT NULL,
    esg_co2e_kg NUMERIC(12,3) DEFAULT 0, -- FR-ADV-05
    recorded_at DATE NOT NULL
);

CREATE TABLE sap_sync_outbox (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    flow_code VARCHAR(20) NOT NULL, -- FR-INT-01..10
    direction VARCHAR(15) NOT NULL, -- SAP_TO_FX, FX_TO_SAP
    entity_name VARCHAR(60) NOT NULL,
    entity_id UUID,
    payload JSONB NOT NULL,
    status VARCHAR(20) DEFAULT 'PENDING', -- SUCCESS, FAILED, RETRY
    retry_count INT DEFAULT 0,
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    synced_at TIMESTAMPTZ
);
