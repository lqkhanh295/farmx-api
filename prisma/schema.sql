-- ============================================================================
-- GROWERLINK (FARMX PACKAGES 1B & 1C) - PHYSICAL DATABASE SCHEMA
-- PostgreSQL 16 + PostGIS + pg_trgm + unaccent
-- Scope:
--   - Core 1A Plumbing: Org tree, Crops/Varieties/Inputs/Price lists,
--     Users/Roles/Geographic Data Scopes, OTP, Notifications, Attachments, Audit
--   - Package 1B: Legal Grower Register, Vietnamese Fuzzy Deduplication +
--     Exception Approval, Spatial Plot Register (PostGIS + MVT Vector Tiles),
--     Overlap Control + Exception Approval, Field Visits
--   - Package 1C: Cooperative Portal, Seasonal Offtake Contracts per Plot,
--     Mid-Season Contract/Plot Handovers (Mentor Hard Problem #1),
--     QR Input Lots (ISO/IEC 18004, no PII), 3-Hop QR Chain of Custody,
--     Contract Advances tied directly to confirmed handovers
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "unaccent";

-- Helper: Normalize Vietnamese text (strip diacritics, lowercase, collapse spaces)
CREATE OR REPLACE FUNCTION normalize_vi_text(input_text TEXT)
RETURNS TEXT
LANGUAGE SQL
IMMUTABLE
STRICT
AS $$
    SELECT regexp_replace(lower(unaccent(trim(input_text))), '\s+', ' ', 'g');
$$;

-- ============================================================================
-- 1. CORE 1A PLUMBING (ORG TREE, MASTER DATA, RBAC/GEO-SCOPE, AUDIT)
-- ============================================================================

CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(30) UNIQUE NOT NULL,
    name VARCHAR(150) NOT NULL,
    country_code VARCHAR(10) DEFAULT 'VN',
    currency_code VARCHAR(10) DEFAULT 'VND',
    timezone VARCHAR(50) DEFAULT 'Asia/Ho_Chi_Minh',
    overlap_tolerance_pct NUMERIC(5,2) NOT NULL DEFAULT 2.00,
    fuzzy_dedup_threshold NUMERIC(4,3) NOT NULL DEFAULT 0.800,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE org_units (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    parent_id UUID REFERENCES org_units(id),
    unit_type VARCHAR(20) NOT NULL CHECK (unit_type IN ('COMPANY', 'PROVINCE', 'REGION', 'STATION', 'AREA')),
    code VARCHAR(30) NOT NULL,
    name VARCHAR(150) NOT NULL,
    admin_region_code VARCHAR(30),
    version INT NOT NULL DEFAULT 1,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, code)
);

CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    code VARCHAR(40) NOT NULL, -- COMPANY_ADMIN, FIELD_OFFICER, COOP_MANAGER, CONTRACT_OFFICER, WAREHOUSE_KEEPER, GROWER
    name VARCHAR(100) NOT NULL,
    default_scope VARCHAR(15) NOT NULL, -- COMPANY, REGION, COOP, SELF
    permissions JSONB NOT NULL DEFAULT '{}',
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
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
    failed_attempts INT NOT NULL DEFAULT 0,
    locked_until TIMESTAMPTZ,
    consent_nd13 BOOLEAN NOT NULL DEFAULT FALSE,
    consent_at TIMESTAMPTZ,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'LOCKED', 'INACTIVE')),
    version INT NOT NULL DEFAULT 1,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, username),
    UNIQUE (tenant_id, phone)
);

CREATE TABLE user_role_scopes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id),
    role_id UUID NOT NULL REFERENCES roles(id),
    scope_level VARCHAR(15) NOT NULL CHECK (scope_level IN ('COMPANY', 'PROVINCE', 'REGION', 'STATION', 'AREA', 'COOP', 'SELF')),
    org_unit_ids UUID[] DEFAULT '{}',
    coop_id UUID,
    valid_from DATE NOT NULL DEFAULT CURRENT_DATE,
    valid_to DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE crops_and_varieties (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    crop_code VARCHAR(30) NOT NULL,       -- PASSION_FRUIT, DRAGON_FRUIT, PINEAPPLE
    crop_name VARCHAR(120) NOT NULL,
    variety_code VARCHAR(40) NOT NULL,
    variety_name VARCHAR(150) NOT NULL,
    cycle_days INT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, crop_code, variety_code)
);

CREATE TABLE input_catalog (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    input_type VARCHAR(20) NOT NULL CHECK (input_type IN ('SEEDLING', 'FERTILISER')),
    code VARCHAR(40) NOT NULL,
    name VARCHAR(150) NOT NULL,
    variety_id UUID REFERENCES crops_and_varieties(id),
    uom VARCHAR(20) NOT NULL, -- TRAY, TREE, BAG, KG
    standard_unit_price NUMERIC(14,2) NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, code)
);

CREATE TABLE price_lists (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    region_id UUID REFERENCES org_units(id),
    crop_code VARCHAR(30) NOT NULL,
    grade_code VARCHAR(30) NOT NULL,
    unit_price NUMERIC(14,2) NOT NULL,
    effective_from DATE NOT NULL,
    effective_to DATE,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    user_id UUID NOT NULL REFERENCES users(id),
    channel VARCHAR(15) NOT NULL CHECK (channel IN ('APP', 'SMS')),
    title VARCHAR(200) NOT NULL,
    body TEXT NOT NULL,
    ref_entity VARCHAR(50),
    ref_id UUID,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SENT', 'FAILED', 'READ')),
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE attachments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    entity_name VARCHAR(60) NOT NULL, -- GROWER_ID_CARD, LAND_DOC, PLOT_PHOTO, VISIT_PHOTO
    entity_id UUID NOT NULL,
    file_url TEXT NOT NULL,
    file_type VARCHAR(40),
    file_size_kb INT,
    gps_lat DOUBLE PRECISION,
    gps_lng DOUBLE PRECISION,
    captured_at TIMESTAMPTZ,
    uploaded_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    actor_id UUID REFERENCES users(id),
    action VARCHAR(60) NOT NULL,
    entity_name VARCHAR(80) NOT NULL,
    entity_id UUID,
    before_data JSONB,
    after_data JSONB,
    correlation_id VARCHAR(64),
    ip_address VARCHAR(45),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. PACKAGE 1B: GROWERS, COOPERATIVES, DEDUPLICATION & SPATIAL PLOTS
-- ============================================================================

CREATE TABLE cooperatives (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    region_id UUID NOT NULL REFERENCES org_units(id),
    code VARCHAR(30) NOT NULL,
    name VARCHAR(150) NOT NULL,
    tax_id VARCHAR(30),
    representative_name VARCHAR(120),
    phone VARCHAR(20),
    address TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED', 'INACTIVE')),
    version INT NOT NULL DEFAULT 1,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, code),
    UNIQUE (tenant_id, tax_id)
);

CREATE TABLE growers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    user_id UUID REFERENCES users(id),
    coop_id UUID REFERENCES cooperatives(id),
    region_id UUID NOT NULL REFERENCES org_units(id),
    field_officer_id UUID REFERENCES users(id),

    -- Fixed cross-team identifiers (shared with 1D & 1E)
    grower_code VARCHAR(30) NOT NULL,       -- GRW-{PROV}-{SEQ6}
    qr_code VARCHAR(64) NOT NULL,           -- FXG1:{UUID_NO_DASH} (ISO/IEC 18004, no PII)

    full_name VARCHAR(150) NOT NULL,
    normalized_name TEXT GENERATED ALWAYS AS (normalize_vi_text(full_name)) STORED,
    national_id_enc TEXT NOT NULL,          -- AES-256 encrypted CCCD/CMND
    national_id_hash VARCHAR(64) NOT NULL,  -- SHA-256 for exact dedup
    phone VARCHAR(20) NOT NULL,
    bank_account_enc TEXT,
    bank_name VARCHAR(80),
    address TEXT,
    has_smartphone BOOLEAN NOT NULL DEFAULT TRUE,

    -- Legal & verification state
    legal_status VARCHAR(25) NOT NULL DEFAULT 'PENDING_VERIFICATION'
        CHECK (legal_status IN ('PENDING_VERIFICATION', 'VERIFIED', 'DUPLICATE_HOLD', 'SUSPENDED')),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED', 'TRANSFERRED')),

    -- Offline sync & concurrency
    registered_by UUID REFERENCES users(id),
    entered_on_behalf_by UUID REFERENCES users(id),
    idempotency_key VARCHAR(64),
    version INT NOT NULL DEFAULT 1,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (tenant_id, grower_code),
    UNIQUE (tenant_id, qr_code),
    UNIQUE (tenant_id, national_id_hash),
    UNIQUE (tenant_id, idempotency_key)
);

CREATE TABLE duplicate_exceptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    candidate_grower_id UUID NOT NULL REFERENCES growers(id),
    matched_grower_id UUID NOT NULL REFERENCES growers(id),
    match_type VARCHAR(30) NOT NULL CHECK (match_type IN ('FUZZY_NAME', 'PHONE_MATCH', 'DIACRITIC_VARIANT')),
    similarity_score NUMERIC(4,3) NOT NULL,
    reason TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    requested_by UUID NOT NULL REFERENCES users(id),
    reviewed_by UUID REFERENCES users(id),
    reviewed_at TIMESTAMPTZ,
    review_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE plots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    grower_id UUID NOT NULL REFERENCES growers(id),
    coop_id UUID REFERENCES cooperatives(id),
    region_id UUID NOT NULL REFERENCES org_units(id),

    -- Fixed cross-team identifier (shared with 1D & 1E)
    plot_code VARCHAR(35) NOT NULL,         -- PLT-{PROV}-{COOP3}-{SEQ5}
    plot_name VARCHAR(150),
    land_doc_number VARCHAR(80),            -- So do / giay to dat
    land_tenure_type VARCHAR(25) NOT NULL DEFAULT 'OWNED'
        CHECK (land_tenure_type IN ('OWNED', 'LEASED', 'COOP_ALLOCATED', 'TRANSFERRED')),

    declared_area_ha NUMERIC(10,4) NOT NULL,
    measured_area_ha NUMERIC(10,4) NOT NULL,
    geom GEOMETRY(Polygon, 4326) NOT NULL,
    geom_3857 GEOMETRY(Polygon, 3857) GENERATED ALWAYS AS (ST_Transform(geom, 3857)) STORED,
    centroid GEOMETRY(Point, 4326) GENERATED ALWAYS AS (ST_Centroid(geom)) STORED,

    capture_method VARCHAR(20) NOT NULL CHECK (capture_method IN ('WEB_DRAW', 'MOBILE_GPS_WALK', 'IMPORT')),
    overlap_status VARCHAR(25) NOT NULL DEFAULT 'CLEAR'
        CHECK (overlap_status IN ('CLEAR', 'OVERLAP_BLOCKED', 'EXCEPTION_APPROVED')),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'INACTIVE', 'DISPUTED', 'TRANSFERRED')),

    idempotency_key VARCHAR(64),
    version INT NOT NULL DEFAULT 1,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_plot_geom_valid CHECK (ST_IsValid(geom)),
    UNIQUE (tenant_id, plot_code),
    UNIQUE (tenant_id, idempotency_key)
);

CREATE TABLE plot_overlap_exceptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    plot_id UUID NOT NULL REFERENCES plots(id),
    conflicting_plot_id UUID NOT NULL REFERENCES plots(id),
    overlap_area_ha NUMERIC(10,4) NOT NULL,
    overlap_pct NUMERIC(5,2) NOT NULL,
    reason TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    requested_by UUID NOT NULL REFERENCES users(id),
    reviewed_by UUID REFERENCES users(id),
    reviewed_at TIMESTAMPTZ,
    review_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE field_visits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    field_officer_id UUID NOT NULL REFERENCES users(id),
    grower_id UUID NOT NULL REFERENCES growers(id),
    plot_id UUID REFERENCES plots(id),
    visited_at TIMESTAMPTZ NOT NULL,
    gps_point GEOMETRY(Point, 4326),
    verification_result VARCHAR(25) NOT NULL CHECK (verification_result IN ('VERIFIED', 'NEEDS_CORRECTION', 'REJECTED')),
    notes TEXT,
    idempotency_key VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, idempotency_key)
);

-- ============================================================================
-- 3. PACKAGE 1C: CONTRACTS, MID-SEASON HANDOVERS, QR INPUT CUSTODY & ADVANCES
-- ============================================================================

CREATE TABLE contracts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    contract_no VARCHAR(40) NOT NULL,
    grower_id UUID NOT NULL REFERENCES growers(id),
    plot_id UUID NOT NULL REFERENCES plots(id),
    coop_id UUID REFERENCES cooperatives(id),
    season_code VARCHAR(30) NOT NULL,       -- e.g. 2026-S1
    crop_code VARCHAR(30) NOT NULL,
    committed_tons NUMERIC(12,3) NOT NULL CHECK (committed_tons > 0),
    unit_price NUMERIC(14,2) NOT NULL,
    advance_limit NUMERIC(14,2) NOT NULL DEFAULT 0,
    valid_from DATE NOT NULL,
    valid_to DATE NOT NULL,
    status VARCHAR(25) NOT NULL DEFAULT 'DRAFT'
        CHECK (status IN ('DRAFT', 'ACTIVE', 'SUSPENDED', 'HANDED_OVER', 'COMPLETED', 'TERMINATED')),
    created_by UUID REFERENCES users(id),
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMPTZ,
    version INT NOT NULL DEFAULT 1,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, contract_no)
);

-- Mentor Hard Problem #1: Mid-season grower disruption / transfer / sublease
-- Preserves full audit trail & freezes/transfers advances instead of deleting records
CREATE TABLE contract_handovers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    contract_id UUID NOT NULL REFERENCES contracts(id),
    plot_id UUID NOT NULL REFERENCES plots(id),
    from_grower_id UUID NOT NULL REFERENCES growers(id),
    to_grower_id UUID NOT NULL REFERENCES growers(id),
    handover_type VARCHAR(25) NOT NULL CHECK (handover_type IN ('TRANSFER', 'SUBLEASE', 'COOP_TAKEOVER', 'COMPANY_TAKEOVER')),
    reason TEXT NOT NULL,                   -- e.g. grower detained / force majeure / unable to cultivate
    effective_date DATE NOT NULL,
    frozen_advance_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
    transferred_advance_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
    new_contract_id UUID REFERENCES contracts(id),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    requested_by UUID NOT NULL REFERENCES users(id),
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Fixed cross-team input lot QR registry (ISO/IEC 18004, no PII)
CREATE TABLE input_lots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    input_id UUID NOT NULL REFERENCES input_catalog(id),
    lot_code VARCHAR(40) NOT NULL,          -- LOT-{TYPE}-{YYMM}-{SEQ5}
    qr_code VARCHAR(80) NOT NULL,           -- FXL1:{LOT_CODE}:{CHK4}
    warehouse_org_unit_id UUID NOT NULL REFERENCES org_units(id),
    issued_by UUID NOT NULL REFERENCES users(id),
    qty_issued NUMERIC(12,3) NOT NULL CHECK (qty_issued > 0),
    qty_remaining NUMERIC(12,3) NOT NULL CHECK (qty_remaining >= 0),
    unit_price NUMERIC(14,2) NOT NULL,
    manufactured_date DATE,
    expiry_date DATE,
    status VARCHAR(25) NOT NULL DEFAULT 'ISSUED'
        CHECK (status IN ('ISSUED', 'IN_COOP_CUSTODY', 'ALLOCATED', 'EXHAUSTED', 'RECALLED')),
    version INT NOT NULL DEFAULT 1,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, lot_code),
    UNIQUE (tenant_id, qr_code)
);

-- QR-confirmed chain of input custody: Company Warehouse -> Cooperative -> Grower
CREATE TABLE custody_handovers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    lot_id UUID NOT NULL REFERENCES input_lots(id),
    parent_handover_id UUID REFERENCES custody_handovers(id),
    handover_stage VARCHAR(25) NOT NULL
        CHECK (handover_stage IN ('WAREHOUSE_TO_COOP', 'COOP_TO_GROWER', 'WAREHOUSE_TO_GROWER')),
    from_actor_id UUID NOT NULL REFERENCES users(id),
    to_coop_id UUID REFERENCES cooperatives(id),
    to_grower_id UUID REFERENCES growers(id),
    contract_id UUID REFERENCES contracts(id),
    quantity NUMERIC(12,3) NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(14,2) NOT NULL,
    total_value NUMERIC(14,2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
    qr_scanned_value VARCHAR(80) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING_CONFIRM'
        CHECK (status IN ('PENDING_CONFIRM', 'CONFIRMED', 'DISPUTED', 'CANCELLED')),
    confirmed_by UUID REFERENCES users(id),
    confirmed_at TIMESTAMPTZ,
    gps_lat DOUBLE PRECISION,
    gps_lng DOUBLE PRECISION,
    idempotency_key VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, idempotency_key)
);

-- Advances & inputs on credit tied directly to contracts and QR custody handovers
CREATE TABLE advances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    advance_no VARCHAR(40) NOT NULL,
    contract_id UUID NOT NULL REFERENCES contracts(id),
    grower_id UUID NOT NULL REFERENCES growers(id),
    custody_handover_id UUID REFERENCES custody_handovers(id),
    advance_type VARCHAR(20) NOT NULL CHECK (advance_type IN ('INPUT_CREDIT', 'CASH')),
    principal_amount NUMERIC(14,2) NOT NULL CHECK (principal_amount > 0),
    remaining_amount NUMERIC(14,2) NOT NULL CHECK (remaining_amount >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('PENDING_APPROVAL', 'ACTIVE', 'FROZEN_HANDOVER', 'SETTLED', 'CANCELLED')),
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, advance_no)
);

-- ============================================================================
-- 4. INDEXES (GIS MVT PERFORMANCE + VIETNAMESE FUZZY DEDUPLICATION)
-- ============================================================================

-- Spatial indexes for 5,000+ plots MVT rendering & overlap queries
CREATE INDEX idx_plots_geom ON plots USING GIST (geom);
CREATE INDEX idx_plots_geom_3857 ON plots USING GIST (geom_3857);
CREATE INDEX idx_plots_tenant_region ON plots (tenant_id, region_id) WHERE is_deleted = FALSE;

-- Vietnamese diacritic-normalized fuzzy deduplication index (pg_trgm)
CREATE INDEX idx_growers_normalized_name_trgm ON growers USING GIN (normalized_name gin_trgm_ops);
CREATE INDEX idx_growers_tenant_phone ON growers (tenant_id, phone) WHERE is_deleted = FALSE;
CREATE INDEX idx_growers_tenant_coop ON growers (tenant_id, coop_id) WHERE is_deleted = FALSE;

-- Contract, Custody & Advance lookup indexes
CREATE INDEX idx_contracts_grower_season ON contracts (tenant_id, grower_id, season_code) WHERE is_deleted = FALSE;
CREATE INDEX idx_contracts_plot ON contracts (plot_id) WHERE is_deleted = FALSE;
CREATE INDEX idx_handovers_lot_stage ON custody_handovers (lot_id, handover_stage);
CREATE INDEX idx_handovers_grower ON custody_handovers (to_grower_id, status);
CREATE INDEX idx_advances_contract_status ON advances (contract_id, status);
CREATE INDEX idx_audit_logs_entity ON audit_logs (tenant_id, entity_name, entity_id, created_at DESC);

-- ============================================================================
-- 5. POSTGIS VECTOR TILES (MVT) FUNCTION — 5,000 PLOTS < 3 SECONDS (WP3)
-- ============================================================================

CREATE OR REPLACE FUNCTION get_plots_mvt(z INT, x INT, y INT, p_tenant_id UUID)
RETURNS BYTEA
LANGUAGE SQL
STABLE
PARALLEL SAFE
AS $$
    WITH bounds AS (
        SELECT ST_TileEnvelope(z, x, y) AS geom
    ),
    mvtgeom AS (
        SELECT
            p.id,
            p.plot_code,
            p.grower_id,
            p.coop_id,
            p.measured_area_ha,
            p.overlap_status,
            p.status,
            ST_AsMVTGeom(p.geom_3857, bounds.geom, 4096, 64, true) AS geom
        FROM plots p, bounds
        WHERE p.tenant_id = p_tenant_id
          AND p.is_deleted = FALSE
          AND ST_Intersects(p.geom_3857, bounds.geom)
    )
    SELECT ST_AsMVT(mvtgeom.*, 'plots', 4096, 'geom') FROM mvtgeom;
$$;
