-- ============================================================================
-- MALIQUE OIL AND GAS LIMITED — Complete Database Schema
-- Multi-Branch LPG Station Management Platform with Home Delivery
-- Target: Supabase (PostgreSQL + Auth + RLS)
-- ============================================================================

-- ============================================================================
-- 1. EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "postgis";          -- for lat/lng & distance calcs
CREATE EXTENSION IF NOT EXISTS "pg_trgm";           -- for fuzzy text search

-- ============================================================================
-- 2. ENUM TYPES
-- ============================================================================

CREATE TYPE public.user_role AS ENUM (
    'super_admin',
    'branch_manager',
    'staff',
    'rider'
);

CREATE TYPE public.user_status AS ENUM (
    'active',
    'inactive',
    'suspended'
);

CREATE TYPE public.product_category AS ENUM (
    'refill',
    'new_cylinder',
    'accessory'
);

CREATE TYPE public.order_type AS ENUM (
    'online',
    'phone'
);

CREATE TYPE public.order_status AS ENUM (
    'pending',
    'confirmed',
    'preparing',
    'out_for_delivery',
    'delivered',
    'cancelled'
);

CREATE TYPE public.payment_status_type AS ENUM (
    'pending',
    'paid',
    'partial',
    'refunded'
);

CREATE TYPE public.payment_method_type AS ENUM (
    'online',      -- Paystack / Flutterwave
    'cash',
    'transfer',
    'pos'
);

CREATE TYPE public.payment_record_status AS ENUM (
    'pending',
    'success',
    'failed',
    'refunded'
);

CREATE TYPE public.cylinder_status AS ENUM (
    'in_stock',
    'filled',
    'empty',
    'in_transit',
    'lost'
);

CREATE TYPE public.cylinder_type AS ENUM (
    'refill',
    'new'
);

CREATE TYPE public.delivery_status AS ENUM (
    'assigned',
    'picked_up',
    'in_transit',
    'delivered',
    'failed',
    'returned'
);

CREATE TYPE public.shift_type AS ENUM (
    'morning',
    'afternoon',
    'night',
    'full_day'
);

CREATE TYPE public.attendance_status AS ENUM (
    'present',
    'late',
    'absent',
    'half_day'
);

CREATE TYPE public.leave_type AS ENUM (
    'annual',
    'sick',
    'emergency',
    'maternity',
    'unpaid'
);

CREATE TYPE public.leave_status AS ENUM (
    'pending',
    'approved',
    'rejected'
);

CREATE TYPE public.payroll_status AS ENUM (
    'draft',
    'approved',
    'paid'
);

CREATE TYPE public.notification_type AS ENUM (
    'order',
    'attendance',
    'payment',
    'system',
    'delivery',
    'inventory'
);

CREATE TYPE public.branch_status AS ENUM (
    'active',
    'inactive',
    'maintenance'
);

CREATE TYPE public.fuel_type AS ENUM (
    'LPG'
);

-- ============================================================================
-- 3. HELPER FUNCTIONS
-- ============================================================================

-- 3a. Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3b. Generate order number: MOQ-YYYYMMDD-XXX
CREATE OR REPLACE FUNCTION public.generate_order_number()
RETURNS TEXT AS $$
DECLARE
    today DATE := CURRENT_DATE;
    prefix TEXT := 'MOQ';
    date_part TEXT := TO_CHAR(today, 'YYYYMMDD');
    seq INT;
    seq_part TEXT;
BEGIN
    SELECT COALESCE(
        MAX(
            CAST(
                SUBSTRING(order_number FROM 'MOQ-\d{8}-(\d+)$') AS INT
            )
        ), 0
    ) + 1
    INTO seq
    FROM public.orders
    WHERE order_number LIKE prefix || '-' || date_part || '-%';

    seq_part := LPAD(seq::TEXT, 3, '0');
    RETURN prefix || '-' || date_part || '-' || seq_part;
END;
$$ LANGUAGE plpgsql;

-- 3c. Calculate distance between two lat/lng points (Haversine, returns km)
CREATE OR REPLACE FUNCTION public.calculate_distance_km(
    lat1 DOUBLE PRECISION, lng1 DOUBLE PRECISION,
    lat2 DOUBLE PRECISION, lng2 DOUBLE PRECISION
)
RETURNS DOUBLE PRECISION AS $$
DECLARE
    R DOUBLE PRECISION := 6371; -- Earth radius in km
    dLat DOUBLE PRECISION;
    dLng DOUBLE PRECISION;
    a DOUBLE PRECISION;
    c DOUBLE PRECISION;
BEGIN
    dLat := RADIANS(lat2 - lat1);
    dLng := RADIANS(lng2 - lng1);
    a := SIN(dLat / 2) ^ 2
       + COS(RADIANS(lat1)) * COS(RADIANS(lat2))
       * SIN(dLng / 2) ^ 2;
    c := 2 * ATAN2(SQRT(a), SQRT(1 - a));
    RETURN R * c;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- 3d. Compute total_hours from clock_in/clock_out/break
CREATE OR REPLACE FUNCTION public.compute_total_hours(
    p_clock_in TIMESTAMPTZ,
    p_clock_out TIMESTAMPTZ,
    p_break_start TIME,
    p_break_end TIME
)
RETURNS NUMERIC(5,2) AS $$
DECLARE
    total INTERVAL;
    break_duration INTERVAL;
BEGIN
    IF p_clock_out IS NULL THEN
        RETURN 0;
    END IF;

    total := p_clock_out - p_clock_in;

    IF p_break_start IS NOT NULL AND p_break_end IS NOT NULL THEN
        break_duration := (p_break_end - p_break_start) * INTERVAL '1 minute';
        total := total - break_duration;
    END IF;

    RETURN ROUND(EXTRACT(EPOCH FROM total) / 3600.0, 2);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- 3e. Trigger: auto-set total_hours before insert/update on attendance
CREATE OR REPLACE FUNCTION public.fn_set_attendance_hours()
RETURNS TRIGGER AS $$
BEGIN
    NEW.total_hours := public.compute_total_hours(
        NEW.clock_in, NEW.clock_out, NEW.break_start, NEW.break_end
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3f. Trigger: auto-generate order_number on insert
CREATE OR REPLACE FUNCTION public.fn_set_order_number()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.order_number IS NULL OR NEW.order_number = '' THEN
        NEW.order_number := public.generate_order_number();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3g. Helper: get current user's role (for RLS)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role AS $$
    SELECT role FROM public.users WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- 3h. Helper: get current user's branch_id (for RLS)
CREATE OR REPLACE FUNCTION public.current_user_branch_id()
RETURNS UUID AS $$
    SELECT branch_id FROM public.users WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- 3i. Helper: check if current user is super_admin
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.users
        WHERE id = auth.uid() AND role = 'super_admin' AND status = 'active'
    );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- 3j. Helper: check if current user is branch_manager
CREATE OR REPLACE FUNCTION public.is_branch_manager()
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.users
        WHERE id = auth.uid() AND role = 'branch_manager' AND status = 'active'
    );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- 3k. Activity log helper
CREATE OR REPLACE FUNCTION public.log_activity(
    p_action TEXT,
    p_entity_type TEXT,
    p_entity_id UUID,
    p_metadata JSONB DEFAULT '{}'::JSONB
)
RETURNS VOID AS $$
DECLARE
    v_user_id UUID;
    v_branch_id UUID;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN RETURN; END IF;

    SELECT branch_id INTO v_branch_id FROM public.users WHERE id = v_user_id;

    INSERT INTO public.activity_logs (user_id, branch_id, action, entity_type, entity_id, metadata)
    VALUES (v_user_id, v_branch_id, p_action, p_entity_type, p_entity_id, p_metadata);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 4. TABLES
-- ============================================================================

-- --------------------------------------------------------------------------
-- 4.1  branches
-- --------------------------------------------------------------------------
CREATE TABLE public.branches (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            TEXT NOT NULL,
    address         TEXT NOT NULL,
    phone           TEXT,
    email           TEXT,
    latitude        DOUBLE PRECISION,
    longitude       DOUBLE PRECISION,
    location_point  GEOGRAPHY(POINT, 4326),
    operating_hours JSONB DEFAULT '{"mon":"08:00-20:00","tue":"08:00-20:00","wed":"08:00-20:00","thu":"08:00-20:00","fri":"08:00-20:00","sat":"08:00-18:00","sun":"closed"}'::JSONB,
    status          public.branch_status NOT NULL DEFAULT 'active',
    delivery_radius_km NUMERIC(5,2) DEFAULT 25.00,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_branches_status ON public.branches (status);
CREATE INDEX idx_branches_location ON public.branches USING GIST (location_point);

CREATE TRIGGER trg_branches_updated_at
    BEFORE UPDATE ON public.branches
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- --------------------------------------------------------------------------
-- 4.2  users  (extends Supabase auth.users)
-- --------------------------------------------------------------------------
CREATE TABLE public.users (
    id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email       TEXT NOT NULL UNIQUE,
    full_name   TEXT NOT NULL,
    phone       TEXT,
    role        public.user_role NOT NULL DEFAULT 'staff',
    branch_id   UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    avatar_url  TEXT,
    status      public.user_status NOT NULL DEFAULT 'active',
    last_login  TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_role ON public.users (role);
CREATE INDEX idx_users_branch ON public.users (branch_id);
CREATE INDEX idx_users_status ON public.users (status);
CREATE INDEX idx_users_email ON public.users (email);

CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON public.users
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- --------------------------------------------------------------------------
-- 4.3  customers
-- --------------------------------------------------------------------------
CREATE TABLE public.customers (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    full_name           TEXT NOT NULL,
    email               TEXT,
    phone               TEXT NOT NULL,
    address             TEXT,
    default_branch_id   UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    latitude            DOUBLE PRECISION,
    longitude           DOUBLE PRECISION,
    location_point      GEOGRAPHY(POINT, 4326),
    loyalty_points      INTEGER NOT NULL DEFAULT 0,
    total_spent         NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    order_count         INTEGER NOT NULL DEFAULT 0,
    notes               TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_customers_user ON public.customers (user_id);
CREATE INDEX idx_customers_phone ON public.customers (phone);
CREATE INDEX idx_customers_email ON public.customers (email);
CREATE INDEX idx_customers_branch ON public.customers (default_branch_id);
CREATE INDEX idx_customers_location ON public.customers USING GIST (location_point);
CREATE INDEX idx_customers_name_trgm ON public.customers USING GIN (full_name gin_trgm_ops);

CREATE TRIGGER trg_customers_updated_at
    BEFORE UPDATE ON public.customers
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- --------------------------------------------------------------------------
-- 4.4  products
-- --------------------------------------------------------------------------
CREATE TABLE public.products (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        TEXT NOT NULL,
    category    public.product_category NOT NULL,
    sizes       NUMERIC(5,1)[] NOT NULL DEFAULT '{}',   -- e.g. {3,5,6,12.5,25,50}
    base_price  NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    description TEXT,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    image_url   TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_products_category ON public.products (category);
CREATE INDEX idx_products_active ON public.products (is_active);

CREATE TRIGGER trg_products_updated_at
    BEFORE UPDATE ON public.products
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- --------------------------------------------------------------------------
-- 4.5  product_prices  (branch-specific pricing per size)
-- --------------------------------------------------------------------------
CREATE TABLE public.product_prices (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id      UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    branch_id       UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
    size_kg         NUMERIC(5,1) NOT NULL,
    price           NUMERIC(10,2) NOT NULL,
    cost_price      NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    effective_from  DATE NOT NULL DEFAULT CURRENT_DATE,
    effective_to    DATE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_product_price UNIQUE (product_id, branch_id, size_kg, effective_from)
);

CREATE INDEX idx_product_prices_product ON public.product_prices (product_id);
CREATE INDEX idx_product_prices_branch ON public.product_prices (branch_id);
CREATE INDEX idx_product_prices_effective ON public.product_prices (effective_from, effective_to);

-- --------------------------------------------------------------------------
-- 4.6  inventory
-- --------------------------------------------------------------------------
CREATE TABLE public.inventory (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id           UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
    product_id          UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    size_kg             NUMERIC(5,1) NOT NULL,
    quantity_on_hand    INTEGER NOT NULL DEFAULT 0,
    min_stock_level     INTEGER NOT NULL DEFAULT 5,
    max_capacity        INTEGER NOT NULL DEFAULT 500,
    last_restocked_at   TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_inventory_branch_product_size UNIQUE (branch_id, product_id, size_kg),
    CONSTRAINT chk_inventory_qty CHECK (quantity_on_hand >= 0)
);

CREATE INDEX idx_inventory_branch ON public.inventory (branch_id);
CREATE INDEX idx_inventory_product ON public.inventory (product_id);
CREATE INDEX idx_inventory_low_stock ON public.inventory (branch_id, quantity_on_hand)
    WHERE quantity_on_hand <= 10;

CREATE TRIGGER trg_inventory_updated_at
    BEFORE UPDATE ON public.inventory
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- --------------------------------------------------------------------------
-- 4.7  bulk_storage  (LPG bulk tank at each branch)
-- --------------------------------------------------------------------------
CREATE TABLE public.bulk_storage (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id               UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
    tank_name               TEXT NOT NULL,
    fuel_type               public.fuel_type NOT NULL DEFAULT 'LPG',
    capacity_liters         NUMERIC(10,2) NOT NULL,
    current_volume_liters   NUMERIC(10,2) NOT NULL DEFAULT 0,
    fill_percentage         NUMERIC(5,2) GENERATED ALWAYS AS (
        CASE WHEN capacity_liters > 0
            THEN (current_volume_liters / capacity_liters) * 100
            ELSE 0
        END
    ) STORED,
    last_measurement_at     TIMESTAMPTZ,
    measured_by             UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_bulk_current_le_capacity CHECK (current_volume_liters <= capacity_liters),
    CONSTRAINT chk_bulk_positive CHECK (current_volume_liters >= 0 AND capacity_liters > 0)
);

CREATE INDEX idx_bulk_storage_branch ON public.bulk_storage (branch_id);

CREATE TRIGGER trg_bulk_storage_updated_at
    BEFORE UPDATE ON public.bulk_storage
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- --------------------------------------------------------------------------
-- 4.8  orders
-- --------------------------------------------------------------------------
CREATE TABLE public.orders (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number    TEXT NOT NULL UNIQUE,
    customer_id     UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
    branch_id       UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
    order_type      public.order_type NOT NULL DEFAULT 'online',
    status          public.order_status NOT NULL DEFAULT 'pending',
    subtotal        NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    delivery_fee    NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    discount        NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    total_amount    NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    payment_status  public.payment_status_type NOT NULL DEFAULT 'pending',
    payment_method  public.payment_method_type,
    notes           TEXT,
    created_by      UUID REFERENCES public.users(id) ON DELETE SET NULL,
    delivered_at    TIMESTAMPTZ,
    cancelled_at    TIMESTAMPTZ,
    cancel_reason   TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_orders_number ON public.orders (order_number);
CREATE INDEX idx_orders_customer ON public.orders (customer_id);
CREATE INDEX idx_orders_branch ON public.orders (branch_id);
CREATE INDEX idx_orders_status ON public.orders (status);
CREATE INDEX idx_orders_payment ON public.orders (payment_status);
CREATE INDEX idx_orders_created ON public.orders (created_at DESC);
CREATE INDEX idx_orders_branch_status ON public.orders (branch_id, status);

CREATE TRIGGER trg_orders_set_number
    BEFORE INSERT ON public.orders
    FOR EACH ROW EXECUTE FUNCTION public.fn_set_order_number();

CREATE TRIGGER trg_orders_updated_at
    BEFORE UPDATE ON public.orders
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- --------------------------------------------------------------------------
-- 4.9  order_items
-- --------------------------------------------------------------------------
CREATE TABLE public.order_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id        UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    product_id      UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
    size_kg         NUMERIC(5,1) NOT NULL,
    quantity        INTEGER NOT NULL DEFAULT 1,
    unit_price      NUMERIC(10,2) NOT NULL,
    total_price     NUMERIC(10,2) NOT NULL,
    is_refill       BOOLEAN NOT NULL DEFAULT FALSE,
    cylinder_serial TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_order_item_qty CHECK (quantity > 0),
    CONSTRAINT chk_order_item_price CHECK (unit_price >= 0 AND total_price >= 0)
);

CREATE INDEX idx_order_items_order ON public.order_items (order_id);
CREATE INDEX idx_order_items_product ON public.order_items (product_id);

-- --------------------------------------------------------------------------
-- 4.10  cylinders
-- --------------------------------------------------------------------------
CREATE TABLE public.cylinders (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    serial_number       TEXT NOT NULL UNIQUE,
    size_kg             NUMERIC(5,1) NOT NULL,
    cylinder_type       public.cylinder_type NOT NULL DEFAULT 'new',
    status              public.cylinder_status NOT NULL DEFAULT 'in_stock',
    branch_id           UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    owner_customer_id   UUID REFERENCES public.customers(id) ON DELETE SET NULL,
    purchase_date       DATE,
    last_filled_at      TIMESTAMPTZ,
    last_inspected_at   TIMESTAMPTZ,
    inspection_due_date DATE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_cylinders_serial ON public.cylinders (serial_number);
CREATE INDEX idx_cylinders_status ON public.cylinders (status);
CREATE INDEX idx_cylinders_branch ON public.cylinders (branch_id);
CREATE INDEX idx_cylinders_owner ON public.cylinders (owner_customer_id);
CREATE INDEX idx_cylinders_size ON public.cylinders (size_kg);
CREATE INDEX idx_cylinders_inspection ON public.cylinders (inspection_due_date)
    WHERE inspection_due_date IS NOT NULL;

CREATE TRIGGER trg_cylinders_updated_at
    BEFORE UPDATE ON public.cylinders
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- --------------------------------------------------------------------------
-- 4.11  deliveries
-- --------------------------------------------------------------------------
CREATE TABLE public.deliveries (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id            UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    rider_id            UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    pickup_branch_id    UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
    delivery_address    TEXT NOT NULL,
    delivery_latitude   DOUBLE PRECISION,
    delivery_longitude  DOUBLE PRECISION,
    delivery_point      GEOGRAPHY(POINT, 4326),
    distance_km         NUMERIC(6,2),
    estimated_time      INTERVAL,
    actual_time         INTERVAL,
    status              public.delivery_status NOT NULL DEFAULT 'assigned',
    pickup_time         TIMESTAMPTZ,
    delivered_at        TIMESTAMPTZ,
    delivery_fee        NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    rider_note          TEXT,
    failure_reason      TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_deliveries_order ON public.deliveries (order_id);
CREATE INDEX idx_deliveries_rider ON public.deliveries (rider_id);
CREATE INDEX idx_deliveries_status ON public.deliveries (status);
CREATE INDEX idx_deliveries_branch ON public.deliveries (pickup_branch_id);
CREATE INDEX idx_deliveries_point ON public.deliveries USING GIST (delivery_point);

CREATE TRIGGER trg_deliveries_updated_at
    BEFORE UPDATE ON public.deliveries
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- --------------------------------------------------------------------------
-- 4.12  payments
-- --------------------------------------------------------------------------
CREATE TABLE public.payments (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id        UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
    amount          NUMERIC(10,2) NOT NULL,
    payment_method  public.payment_method_type NOT NULL,
    transaction_ref TEXT,
    gateway         TEXT,  -- 'paystack' | 'flutterwave' | NULL for cash/transfer
    status          public.payment_record_status NOT NULL DEFAULT 'pending',
    paid_at         TIMESTAMPTZ,
    confirmed_by    UUID REFERENCES public.users(id) ON DELETE SET NULL,
    receipt_url     TEXT,
    metadata        JSONB DEFAULT '{}'::JSONB,  -- gateway response payload
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_payment_amount CHECK (amount > 0)
);

CREATE INDEX idx_payments_order ON public.payments (order_id);
CREATE INDEX idx_payments_status ON public.payments (status);
CREATE INDEX idx_payments_ref ON public.payments (transaction_ref);
CREATE INDEX idx_payments_created ON public.payments (created_at DESC);

CREATE TRIGGER trg_payments_updated_at
    BEFORE UPDATE ON public.payments
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- --------------------------------------------------------------------------
-- 4.13  attendance
-- --------------------------------------------------------------------------
CREATE TABLE public.attendance (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    branch_id   UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
    clock_in    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    clock_out   TIMESTAMPTZ,
    shift_type  public.shift_type NOT NULL DEFAULT 'full_day',
    break_start TIME,
    break_end   TIME,
    total_hours NUMERIC(5,2) DEFAULT 0,
    status      public.attendance_status NOT NULL DEFAULT 'present',
    notes       TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_attendance_user_date UNIQUE (user_id, DATE(clock_in))
);

CREATE INDEX idx_attendance_user ON public.attendance (user_id);
CREATE INDEX idx_attendance_branch ON public.attendance (branch_id);
CREATE INDEX idx_attendance_date ON public.attendance (DATE(clock_in) DESC);
CREATE INDEX idx_attendance_user_date_range ON public.attendance (user_id, clock_in DESC);

CREATE TRIGGER trg_attendance_hours
    BEFORE INSERT OR UPDATE OF clock_out, break_start, break_end ON public.attendance
    FOR EACH ROW EXECUTE FUNCTION public.fn_set_attendance_hours();

CREATE TRIGGER trg_attendance_updated_at
    BEFORE UPDATE ON public.attendance
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- --------------------------------------------------------------------------
-- 4.14  shifts
-- --------------------------------------------------------------------------
CREATE TABLE public.shifts (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id   UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
    name        TEXT NOT NULL,
    start_time  TIME NOT NULL,
    end_time    TIME NOT NULL,
    min_staff   INTEGER NOT NULL DEFAULT 1,
    description TEXT,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_shift_times CHECK (start_time < end_time)
);

CREATE INDEX idx_shifts_branch ON public.shifts (branch_id);
CREATE INDEX idx_shifts_active ON public.shifts (branch_id) WHERE is_active = TRUE;

CREATE TRIGGER trg_shifts_updated_at
    BEFORE UPDATE ON public.shifts
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- --------------------------------------------------------------------------
-- 4.15  leave_requests
-- --------------------------------------------------------------------------
CREATE TABLE public.leave_requests (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    branch_id   UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
    leave_type  public.leave_type NOT NULL,
    start_date  DATE NOT NULL,
    end_date    DATE NOT NULL,
    days_count  NUMERIC(4,1) NOT NULL,
    reason      TEXT NOT NULL,
    status      public.leave_status NOT NULL DEFAULT 'pending',
    approved_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_leave_dates CHECK (end_date >= start_date),
    CONSTRAINT chk_leave_days CHECK (days_count > 0)
);

CREATE INDEX idx_leave_user ON public.leave_requests (user_id);
CREATE INDEX idx_leave_branch ON public.leave_requests (branch_id);
CREATE INDEX idx_leave_status ON public.leave_requests (status);
CREATE INDEX idx_leave_dates ON public.leave_requests (start_date, end_date);

CREATE TRIGGER trg_leave_updated_at
    BEFORE UPDATE ON public.leave_requests
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- --------------------------------------------------------------------------
-- 4.16  performance_reviews
-- --------------------------------------------------------------------------
CREATE TABLE public.performance_reviews (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    branch_id           UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
    review_period_start DATE NOT NULL,
    review_period_end   DATE NOT NULL,
    total_sales         NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    total_orders        INTEGER NOT NULL DEFAULT 0,
    attendance_rate     NUMERIC(5,2) NOT NULL DEFAULT 0.00,  -- percentage
    customer_rating     NUMERIC(3,2) DEFAULT 0.00,            -- 0.00 - 5.00
    manager_notes       TEXT,
    score               NUMERIC(5,2) DEFAULT 0.00,            -- overall score
    reviewed_by         UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_perf_dates CHECK (review_period_end >= review_period_start),
    CONSTRAINT chk_perf_attendance CHECK (attendance_rate BETWEEN 0 AND 100),
    CONSTRAINT chk_perf_rating CHECK (customer_rating BETWEEN 0 AND 5)
);

CREATE INDEX idx_perf_user ON public.performance_reviews (user_id);
CREATE INDEX idx_perf_branch ON public.performance_reviews (branch_id);
CREATE INDEX idx_perf_period ON public.performance_reviews (review_period_start, review_period_end);

CREATE TRIGGER trg_perf_updated_at
    BEFORE UPDATE ON public.performance_reviews
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- --------------------------------------------------------------------------
-- 4.17  payroll
-- --------------------------------------------------------------------------
CREATE TABLE public.payroll (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    branch_id       UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
    period          DATE NOT NULL,  -- first day of the month
    basic_salary    NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    allowances      NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    deductions      NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    overtime_hours  NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    overtime_pay    NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    bonus           NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    net_pay         NUMERIC(10,2) GENERATED ALWAYS AS (
        basic_salary + allowances + overtime_pay + bonus - deductions
    ) STORED,
    status          public.payroll_status NOT NULL DEFAULT 'draft',
    approved_by     UUID REFERENCES public.users(id) ON DELETE SET NULL,
    paid_at         TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_payroll_user_period UNIQUE (user_id, period),
    CONSTRAINT chk_payroll_positive CHECK (basic_salary >= 0)
);

CREATE INDEX idx_payroll_user ON public.payroll (user_id);
CREATE INDEX idx_payroll_branch ON public.payroll (branch_id);
CREATE INDEX idx_payroll_period ON public.payroll (period DESC);
CREATE INDEX idx_payroll_status ON public.payroll (status);

CREATE TRIGGER trg_payroll_updated_at
    BEFORE UPDATE ON public.payroll
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- --------------------------------------------------------------------------
-- 4.18  notifications
-- --------------------------------------------------------------------------
CREATE TABLE public.notifications (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title       TEXT NOT NULL,
    message     TEXT NOT NULL,
    type        public.notification_type NOT NULL DEFAULT 'system',
    is_read     BOOLEAN NOT NULL DEFAULT FALSE,
    link        TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON public.notifications (user_id);
CREATE INDEX idx_notifications_unread ON public.notifications (user_id, created_at DESC)
    WHERE is_read = FALSE;
CREATE INDEX idx_notifications_type ON public.notifications (type);
CREATE INDEX idx_notifications_created ON public.notifications (created_at DESC);

-- --------------------------------------------------------------------------
-- 4.19  activity_logs
-- --------------------------------------------------------------------------
CREATE TABLE public.activity_logs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    branch_id   UUID REFERENCES public.branches(id) ON DELETE SET NULL,
    action      TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id   UUID,
    metadata    JSONB DEFAULT '{}'::JSONB,
    ip_address  INET,
    user_agent  TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_activity_user ON public.activity_logs (user_id);
CREATE INDEX idx_activity_branch ON public.activity_logs (branch_id);
CREATE INDEX idx_activity_entity ON public.activity_logs (entity_type, entity_id);
CREATE INDEX idx_activity_action ON public.activity_logs (action);
CREATE INDEX idx_activity_created ON public.activity_logs (created_at DESC);
CREATE INDEX idx_activity_metadata ON public.activity_logs USING GIN (metadata);

-- --------------------------------------------------------------------------
-- 4.20  settings
-- --------------------------------------------------------------------------
CREATE TABLE public.settings (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id   UUID REFERENCES public.branches(id) ON DELETE CASCADE,  -- NULL = global
    key         TEXT NOT NULL,
    value       JSONB NOT NULL DEFAULT '{}'::JSONB,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_settings_key_branch UNIQUE (key, branch_id)
);

CREATE INDEX idx_settings_branch ON public.settings (branch_id);
CREATE INDEX idx_settings_key ON public.settings (key);

CREATE TRIGGER trg_settings_updated_at
    BEFORE UPDATE ON public.settings
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 5. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bulk_storage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cylinders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.performance_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 5.1  branches
-- ============================================================================

-- Super admin: full access
CREATE POLICY "branches_super_admin_all" ON public.branches
    FOR ALL USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- Branch manager & staff: read active branches, update own branch
CREATE POLICY "branches_staff_read" ON public.branches
    FOR SELECT
    USING (status = 'active');

CREATE POLICY "branches_manager_update_own" ON public.branches
    FOR UPDATE
    USING (
        public.is_branch_manager() AND id = public.current_user_branch_id()
    )
    WITH CHECK (id = public.current_user_branch_id());

-- Customers: read active branches
CREATE POLICY "branches_customer_read" ON public.branches
    FOR SELECT
    USING (status = 'active');

-- ============================================================================
-- 5.2  users
-- ============================================================================

-- Super admin: full access
CREATE POLICY "users_super_admin_all" ON public.users
    FOR ALL USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- Branch manager: read staff in own branch
CREATE POLICY "users_manager_read_branch" ON public.users
    FOR SELECT
    USING (
        public.is_branch_manager() AND (
            branch_id = public.current_user_branch_id()
            OR id = auth.uid()
        )
    );

CREATE POLICY "users_manager_update_branch" ON public.users
    FOR UPDATE
    USING (
        public.is_branch_manager()
        AND branch_id = public.current_user_branch_id()
    );

-- Staff: read own record + same branch colleagues
CREATE POLICY "users_staff_read" ON public.users
    FOR SELECT
    USING (
        branch_id = public.current_user_branch_id()
        OR id = auth.uid()
    );

-- Riders: read own record
CREATE POLICY "users_rider_read_own" ON public.users
    FOR SELECT
    USING (id = auth.uid());

-- Customers: read own record
CREATE POLICY "users_customer_read_own" ON public.users
    FOR SELECT
    USING (id = auth.uid());

-- Any authenticated user can update their own profile
CREATE POLICY "users_update_own" ON public.users
    FOR UPDATE
    USING (id = auth.uid())
    WITH CHECK (id = auth.uid());

-- ============================================================================
-- 5.3  customers
-- ============================================================================

-- Super admin: full access
CREATE POLICY "customers_super_admin_all" ON public.customers
    FOR ALL USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- Branch manager & staff: full access for own branch customers
CREATE POLICY "customers_branch_read" ON public.customers
    FOR SELECT
    USING (
        (public.is_branch_manager() OR public.current_user_role() = 'staff')
        AND (
            default_branch_id = public.current_user_branch_id()
            OR EXISTS (
                SELECT 1 FROM public.orders o
                WHERE o.customer_id = customers.id
                  AND o.branch_id = public.current_user_branch_id()
            )
        )
    );

CREATE POLICY "customers_branch_write" ON public.customers
    FOR ALL
    USING (
        (public.is_branch_manager() OR public.current_user_role() = 'staff')
        AND (
            default_branch_id = public.current_user_branch_id()
            OR default_branch_id IS NULL
        )
    )
    WITH CHECK (
        default_branch_id = public.current_user_branch_id()
        OR default_branch_id IS NULL
    );

-- Customers: read/update own record
CREATE POLICY "customers_read_own" ON public.customers
    FOR SELECT
    USING (user_id = auth.uid());

CREATE POLICY "customers_update_own" ON public.customers
    FOR UPDATE
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- Customers can insert their own profile during registration
CREATE POLICY "customers_insert_own" ON public.customers
    FOR INSERT
    WITH CHECK (user_id = auth.uid());

-- Riders: read customers for delivery purposes
CREATE POLICY "customers_rider_read" ON public.customers
    FOR SELECT
    USING (public.current_user_role() = 'rider');

-- ============================================================================
-- 5.4  products
-- ============================================================================

-- Everyone can read active products
CREATE POLICY "products_read_all" ON public.products
    FOR SELECT
    USING (is_active = TRUE OR public.is_super_admin());

-- Super admin: full management
CREATE POLICY "products_super_admin_all" ON public.products
    FOR ALL
    USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- Branch manager: can update products (soft toggle)
CREATE POLICY "products_manager_update" ON public.products
    FOR UPDATE
    USING (public.is_branch_manager())
    WITH CHECK (true);

-- ============================================================================
-- 5.5  product_prices
-- ============================================================================

-- Super admin: full access
CREATE POLICY "prices_super_admin_all" ON public.product_prices
    FOR ALL USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- Branch manager: read/write for own branch
CREATE POLICY "prices_manager_own_branch" ON public.product_prices
    FOR ALL
    USING (
        public.is_branch_manager() AND branch_id = public.current_user_branch_id()
    )
    WITH CHECK (branch_id = public.current_user_branch_id());

-- Staff: read prices for own branch
CREATE POLICY "prices_staff_read" ON public.product_prices
    FOR SELECT
    USING (branch_id = public.current_user_branch_id());

-- Customers: read active prices
CREATE POLICY "prices_customer_read" ON public.product_prices
    FOR SELECT
    USING (effective_from <= CURRENT_DATE AND (effective_to IS NULL OR effective_to >= CURRENT_DATE));

-- ============================================================================
-- 5.6  inventory
-- ============================================================================

-- Super admin: full access
CREATE POLICY "inventory_super_admin_all" ON public.inventory
    FOR ALL USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- Branch manager: full access for own branch
CREATE POLICY "inventory_manager_own_branch" ON public.inventory
    FOR ALL
    USING (
        public.is_branch_manager() AND branch_id = public.current_user_branch_id()
    )
    WITH CHECK (branch_id = public.current_user_branch_id());

-- Staff: read for own branch
CREATE POLICY "inventory_staff_read" ON public.inventory
    FOR SELECT
    USING (branch_id = public.current_user_branch_id());

-- ============================================================================
-- 5.7  bulk_storage
-- ============================================================================

-- Super admin: full access
CREATE POLICY "bulk_super_admin_all" ON public.bulk_storage
    FOR ALL USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- Branch manager: full access for own branch
CREATE POLICY "bulk_manager_own_branch" ON public.bulk_storage
    FOR ALL
    USING (
        public.is_branch_manager() AND branch_id = public.current_user_branch_id()
    )
    WITH CHECK (branch_id = public.current_user_branch_id());

-- Staff: read for own branch
CREATE POLICY "bulk_staff_read" ON public.bulk_storage
    FOR SELECT
    USING (branch_id = public.current_user_branch_id());

-- ============================================================================
-- 5.8  orders
-- ============================================================================

-- Super admin: full access
CREATE POLICY "orders_super_admin_all" ON public.orders
    FOR ALL USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- Branch manager: full access for own branch
CREATE POLICY "orders_manager_own_branch" ON public.orders
    FOR ALL
    USING (
        public.is_branch_manager() AND branch_id = public.current_user_branch_id()
    )
    WITH CHECK (branch_id = public.current_user_branch_id());

-- Staff: read/create/update for own branch
CREATE POLICY "orders_staff_read" ON public.orders
    FOR SELECT
    USING (branch_id = public.current_user_branch_id());

CREATE POLICY "orders_staff_insert" ON public.orders
    FOR INSERT
    WITH CHECK (
        branch_id = public.current_user_branch_id()
        AND created_by = auth.uid()
    );

CREATE POLICY "orders_staff_update" ON public.orders
    FOR UPDATE
    USING (branch_id = public.current_user_branch_id());

-- Customers: read own orders
CREATE POLICY "orders_customer_read" ON public.orders
    FOR SELECT
    USING (
        customer_id IN (
            SELECT id FROM public.customers WHERE user_id = auth.uid()
        )
    );

-- Customers can insert their own online orders
CREATE POLICY "orders_customer_insert" ON public.orders
    FOR INSERT
    WITH CHECK (
        order_type = 'online'
        AND customer_id IN (
            SELECT id FROM public.customers WHERE user_id = auth.uid()
        )
    );

-- Riders: read orders assigned to them for delivery
CREATE POLICY "orders_rider_read" ON public.orders
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.deliveries d
            WHERE d.order_id = orders.id AND d.rider_id = auth.uid()
        )
    );

-- Riders can update delivery-related status
CREATE POLICY "orders_rider_update_status" ON public.orders
    FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM public.deliveries d
            WHERE d.order_id = orders.id AND d.rider_id = auth.uid()
        )
    );

-- ============================================================================
-- 5.9  order_items
-- ============================================================================

-- Access follows orders access
CREATE POLICY "order_items_super_admin_all" ON public.order_items
    FOR ALL USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

CREATE POLICY "order_items_branch_access" ON public.order_items
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.orders o
            WHERE o.id = order_items.order_id
              AND (
                  o.branch_id = public.current_user_branch_id()
                  OR public.is_super_admin()
              )
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.orders o
            WHERE o.id = order_items.order_id
              AND o.branch_id = public.current_user_branch_id()
        )
    );

CREATE POLICY "order_items_customer_read" ON public.order_items
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.orders o
            JOIN public.customers c ON c.id = o.customer_id
            WHERE o.id = order_items.order_id
              AND c.user_id = auth.uid()
        )
    );

CREATE POLICY "order_items_customer_insert" ON public.order_items
    FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.orders o
            JOIN public.customers c ON c.id = o.customer_id
            WHERE o.id = order_items.order_id
              AND c.user_id = auth.uid()
              AND o.status = 'pending'
        )
    );

-- ============================================================================
-- 5.10  cylinders
-- ============================================================================

-- Super admin: full access
CREATE POLICY "cylinders_super_admin_all" ON public.cylinders
    FOR ALL USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- Branch manager: full access for own branch
CREATE POLICY "cylinders_manager_own_branch" ON public.cylinders
    FOR ALL
    USING (
        public.is_branch_manager() AND branch_id = public.current_user_branch_id()
    )
    WITH CHECK (branch_id = public.current_user_branch_id());

-- Staff: read for own branch
CREATE POLICY "cylinders_staff_read" ON public.cylinders
    FOR SELECT
    USING (branch_id = public.current_user_branch_id());

-- Customers: read own cylinders
CREATE POLICY "cylinders_customer_read" ON public.cylinders
    FOR SELECT
    USING (owner_customer_id IN (
        SELECT id FROM public.customers WHERE user_id = auth.uid()
    ));

-- ============================================================================
-- 5.11  deliveries
-- ============================================================================

-- Super admin: full access
CREATE POLICY "deliveries_super_admin_all" ON public.deliveries
    FOR ALL USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- Branch manager: full access for own branch
CREATE POLICY "deliveries_manager_own_branch" ON public.deliveries
    FOR ALL
    USING (
        public.is_branch_manager() AND pickup_branch_id = public.current_user_branch_id()
    )
    WITH CHECK (pickup_branch_id = public.current_user_branch_id());

-- Staff: read for own branch
CREATE POLICY "deliveries_staff_read" ON public.deliveries
    FOR SELECT
    USING (pickup_branch_id = public.current_user_branch_id());

-- Riders: read/update own deliveries
CREATE POLICY "deliveries_rider_read_own" ON public.deliveries
    FOR SELECT
    USING (rider_id = auth.uid());

CREATE POLICY "deliveries_rider_update_own" ON public.deliveries
    FOR UPDATE
    USING (rider_id = auth.uid())
    WITH CHECK (rider_id = auth.uid());

-- Customers: read delivery status for own orders
CREATE POLICY "deliveries_customer_read" ON public.deliveries
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.orders o
            JOIN public.customers c ON c.id = o.customer_id
            WHERE o.id = deliveries.order_id
              AND c.user_id = auth.uid()
        )
    );

-- ============================================================================
-- 5.12  payments
-- ============================================================================

-- Super admin: full access
CREATE POLICY "payments_super_admin_all" ON public.payments
    FOR ALL USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- Branch manager: read for own branch
CREATE POLICY "payments_manager_read" ON public.payments
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.orders o
            WHERE o.id = payments.order_id
              AND o.branch_id = public.current_user_branch_id()
        )
    );

CREATE POLICY "payments_manager_confirm" ON public.payments
    FOR UPDATE
    USING (
        public.is_branch_manager()
        AND EXISTS (
            SELECT 1 FROM public.orders o
            WHERE o.id = payments.order_id
              AND o.branch_id = public.current_user_branch_id()
        )
    );

-- Staff: read for own branch
CREATE POLICY "payments_staff_read" ON public.payments
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.orders o
            WHERE o.id = payments.order_id
              AND o.branch_id = public.current_user_branch_id()
        )
    );

-- Customers: read own payments
CREATE POLICY "payments_customer_read" ON public.payments
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.orders o
            JOIN public.customers c ON c.id = o.customer_id
            WHERE o.id = payments.order_id
              AND c.user_id = auth.uid()
        )
    );

-- Customers can insert (initiate online payment)
CREATE POLICY "payments_customer_insert" ON public.payments
    FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.orders o
            JOIN public.customers c ON c.id = o.customer_id
            WHERE o.id = payments.order_id
              AND c.user_id = auth.uid()
        )
    );

-- ============================================================================
-- 5.13  attendance
-- ============================================================================

-- Super admin: full access
CREATE POLICY "attendance_super_admin_all" ON public.attendance
    FOR ALL USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- Branch manager: full access for own branch
CREATE POLICY "attendance_manager_own_branch" ON public.attendance
    FOR ALL
    USING (
        public.is_branch_manager() AND branch_id = public.current_user_branch_id()
    )
    WITH CHECK (branch_id = public.current_user_branch_id());

-- Staff: read own, insert own clock-in
CREATE POLICY "attendance_staff_read_own" ON public.attendance
    FOR SELECT
    USING (user_id = auth.uid());

CREATE POLICY "attendance_staff_insert_own" ON public.attendance
    FOR INSERT
    WITH CHECK (
        user_id = auth.uid()
        AND branch_id = public.current_user_branch_id()
    );

CREATE POLICY "attendance_staff_update_own" ON public.attendance
    FOR UPDATE
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- 5.14  shifts
-- ============================================================================

-- Super admin: full access
CREATE POLICY "shifts_super_admin_all" ON public.shifts
    FOR ALL USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- Branch manager: full access for own branch
CREATE POLICY "shifts_manager_own_branch" ON public.shifts
    FOR ALL
    USING (
        public.is_branch_manager() AND branch_id = public.current_user_branch_id()
    )
    WITH CHECK (branch_id = public.current_user_branch_id());

-- Staff: read shifts for own branch
CREATE POLICY "shifts_staff_read" ON public.shifts
    FOR SELECT
    USING (branch_id = public.current_user_branch_id());

-- ============================================================================
-- 5.15  leave_requests
-- ============================================================================

-- Super admin: full access
CREATE POLICY "leave_super_admin_all" ON public.leave_requests
    FOR ALL USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- Branch manager: full access for own branch
CREATE POLICY "leave_manager_own_branch" ON public.leave_requests
    FOR ALL
    USING (
        public.is_branch_manager() AND branch_id = public.current_user_branch_id()
    )
    WITH CHECK (branch_id = public.current_user_branch_id());

-- Staff: read own, insert own
CREATE POLICY "leave_staff_read_own" ON public.leave_requests
    FOR SELECT
    USING (user_id = auth.uid());

CREATE POLICY "leave_staff_insert_own" ON public.leave_requests
    FOR INSERT
    WITH CHECK (
        user_id = auth.uid()
        AND branch_id = public.current_user_branch_id()
    );

-- ============================================================================
-- 5.16  performance_reviews
-- ============================================================================

-- Super admin: full access
CREATE POLICY "perf_super_admin_all" ON public.performance_reviews
    FOR ALL USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- Branch manager: full access for own branch
CREATE POLICY "perf_manager_own_branch" ON public.performance_reviews
    FOR ALL
    USING (
        public.is_branch_manager() AND branch_id = public.current_user_branch_id()
    )
    WITH CHECK (branch_id = public.current_user_branch_id());

-- Staff: read own reviews
CREATE POLICY "perf_staff_read_own" ON public.performance_reviews
    FOR SELECT
    USING (user_id = auth.uid());

-- ============================================================================
-- 5.17  payroll
-- ============================================================================

-- Super admin: full access
CREATE POLICY "payroll_super_admin_all" ON public.payroll
    FOR ALL USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- Branch manager: full access for own branch
CREATE POLICY "payroll_manager_own_branch" ON public.payroll
    FOR ALL
    USING (
        public.is_branch_manager() AND branch_id = public.current_user_branch_id()
    )
    WITH CHECK (branch_id = public.current_user_branch_id());

-- Staff: read own payroll
CREATE POLICY "payroll_staff_read_own" ON public.payroll
    FOR SELECT
    USING (user_id = auth.uid());

-- ============================================================================
-- 5.18  notifications
-- ============================================================================

-- Users can only read/update their own notifications
CREATE POLICY "notifications_own" ON public.notifications
    FOR ALL
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- Super admin can see all
CREATE POLICY "notifications_super_admin_all" ON public.notifications
    FOR ALL USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- ============================================================================
-- 5.19  activity_logs
-- ============================================================================

-- Super admin: full access
CREATE POLICY "activity_super_admin_all" ON public.activity_logs
    FOR ALL USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- Branch manager: read for own branch
CREATE POLICY "activity_manager_own_branch" ON public.activity_logs
    FOR SELECT
    USING (branch_id = public.current_user_branch_id());

-- Staff: read own logs
CREATE POLICY "activity_staff_read_own" ON public.activity_logs
    FOR SELECT
    USING (user_id = auth.uid()::TEXT OR user_id = auth.uid());

-- ============================================================================
-- 5.20  settings
-- ============================================================================

-- Super admin: full access
CREATE POLICY "settings_super_admin_all" ON public.settings
    FOR ALL USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- Branch manager: read/write for own branch settings
CREATE POLICY "settings_manager_own_branch" ON public.settings
    FOR ALL
    USING (
        public.is_branch_manager() AND branch_id = public.current_user_branch_id()
    )
    WITH CHECK (branch_id = public.current_user_branch_id());

-- Staff: read settings for own branch (and global)
CREATE POLICY "settings_staff_read" ON public.settings
    FOR SELECT
    USING (
        branch_id = public.current_user_branch_id()
        OR branch_id IS NULL
    );

-- ============================================================================
-- 6. ADDITIONAL TRIGGERS & BUSINESS LOGIC
-- ============================================================================

-- 6a. Update customer stats when order is delivered
CREATE OR REPLACE FUNCTION public.fn_update_customer_stats()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'delivered' AND OLD.status != 'delivered' THEN
        UPDATE public.customers
        SET order_count = order_count + 1,
            total_spent = total_spent + NEW.total_amount,
            loyalty_points = loyalty_points + FLOOR(NEW.total_amount / 100)  -- 1 point per 100 spent
        WHERE id = NEW.customer_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_customer_stats
    AFTER UPDATE OF status ON public.orders
    FOR EACH ROW EXECUTE FUNCTION public.fn_update_customer_stats();

-- 6b. Decrease inventory when order is confirmed
CREATE OR REPLACE FUNCTION public.fn_decrease_inventory_on_confirm()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'confirmed' AND OLD.status = 'pending' THEN
        -- Decrease inventory for each item in the order
        UPDATE public.inventory inv
        SET quantity_on_hand = GREATEST(0, inv.quantity_on_hand - oi.quantity),
            updated_at = NOW()
        FROM public.order_items oi
        WHERE oi.order_id = NEW.id
          AND inv.branch_id = NEW.branch_id
          AND inv.product_id = oi.product_id
          AND inv.size_kg = oi.size_kg;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_decrease_inventory
    AFTER UPDATE OF status ON public.orders
    FOR EACH ROW EXECUTE FUNCTION public.fn_decrease_inventory_on_confirm();

-- 6c. Low stock notification trigger
CREATE OR REPLACE FUNCTION public.fn_check_low_stock()
RETURNS TRIGGER AS $$
DECLARE
    v_branch_name TEXT;
BEGIN
    IF NEW.quantity_on_hand <= NEW.min_stock_level AND OLD.quantity_on_hand > NEW.min_stock_level THEN
        SELECT name INTO v_branch_name FROM public.branches WHERE id = NEW.branch_id;

        -- Notify branch manager
        INSERT INTO public.notifications (user_id, title, message, type)
        SELECT u.id,
               'Low Stock Alert',
               'Product ' || (SELECT p.name FROM public.products p WHERE p.id = NEW.product_id)
               || ' (' || NEW.size_kg || 'kg) is low on stock at ' || v_branch_name
               || '. Current quantity: ' || NEW.quantity_on_hand,
               'inventory'
        FROM public.users u
        WHERE u.branch_id = NEW.branch_id
          AND u.role IN ('branch_manager', 'super_admin')
          AND u.status = 'active';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_check_low_stock
    AFTER UPDATE OF quantity_on_hand ON public.inventory
    FOR EACH ROW EXECUTE FUNCTION public.fn_check_low_stock();

-- 6d. Auto-create notification when order status changes
CREATE OR REPLACE FUNCTION public.fn_order_status_notification()
RETURNS TRIGGER AS $$
DECLARE
    v_customer_user_id UUID;
    v_title TEXT;
    v_message TEXT;
BEGIN
    IF NEW.status != OLD.status THEN
        -- Find the customer's auth user id
        SELECT user_id INTO v_customer_user_id
        FROM public.customers WHERE id = NEW.customer_id;

        IF v_customer_user_id IS NOT NULL THEN
            CASE NEW.status
                WHEN 'confirmed' THEN
                    v_title := 'Order Confirmed';
                    v_message := 'Your order ' || NEW.order_number || ' has been confirmed.';
                WHEN 'preparing' THEN
                    v_title := 'Order Being Prepared';
                    v_message := 'Your order ' || NEW.order_number || ' is being prepared.';
                WHEN 'out_for_delivery' THEN
                    v_title := 'Order Out for Delivery';
                    v_message := 'Your order ' || NEW.order_number || ' is on its way!';
                WHEN 'delivered' THEN
                    v_title := 'Order Delivered';
                    v_message := 'Your order ' || NEW.order_number || ' has been delivered. Thank you!';
                WHEN 'cancelled' THEN
                    v_title := 'Order Cancelled';
                    v_message := 'Your order ' || NEW.order_number || ' has been cancelled.';
                ELSE
                    RETURN NEW;
            END CASE;

            INSERT INTO public.notifications (user_id, title, message, type, link)
            VALUES (v_customer_user_id, v_title, v_message, 'order', '/orders/' || NEW.id::TEXT);
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_order_status_notification
    AFTER UPDATE OF status ON public.orders
    FOR EACH ROW EXECUTE FUNCTION public.fn_order_status_notification();

-- 6e. Sync location_point from lat/lng on insert/update
CREATE OR REPLACE FUNCTION public.fn_sync_location_point()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL THEN
        NEW.location_point := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::GEOGRAPHY;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_branches_sync_point
    BEFORE INSERT OR UPDATE OF latitude, longitude ON public.branches
    FOR EACH ROW EXECUTE FUNCTION public.fn_sync_location_point();

CREATE TRIGGER trg_customers_sync_point
    BEFORE INSERT OR UPDATE OF latitude, longitude ON public.customers
    FOR EACH ROW EXECUTE FUNCTION public.fn_sync_location_point();

CREATE TRIGGER trg_deliveries_sync_point
    BEFORE INSERT OR UPDATE OF delivery_latitude, delivery_longitude ON public.deliveries
    FOR EACH ROW EXECUTE FUNCTION public.fn_sync_location_point();

-- 6f. Auto-calculate delivery distance on insert
CREATE OR REPLACE FUNCTION public.fn_calc_delivery_distance()
RETURNS TRIGGER AS $$
DECLARE
    v_branch_lat DOUBLE PRECISION;
    v_branch_lng DOUBLE PRECISION;
BEGIN
    IF NEW.delivery_latitude IS NOT NULL AND NEW.delivery_longitude IS NOT NULL THEN
        SELECT latitude, longitude INTO v_branch_lat, v_branch_lng
        FROM public.branches WHERE id = NEW.pickup_branch_id;

        IF v_branch_lat IS NOT NULL AND v_branch_lng IS NOT NULL THEN
            NEW.distance_km := public.calculate_distance_km(
                v_branch_lat, v_branch_lng,
                NEW.delivery_latitude, NEW.delivery_longitude
            );
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_deliveries_calc_distance
    BEFORE INSERT ON public.deliveries
    FOR EACH ROW EXECUTE FUNCTION public.fn_calc_delivery_distance();

-- ============================================================================
-- 7. VIEWS (convenience views for common queries)
-- ============================================================================

-- 7a. Current effective prices per branch
CREATE OR REPLACE VIEW public.v_current_prices AS
SELECT
    pp.product_id,
    p.name AS product_name,
    p.category,
    pp.branch_id,
    b.name AS branch_name,
    pp.size_kg,
    pp.price,
    pp.cost_price,
    pp.effective_from,
    pp.effective_to,
    ROUND(pp.price - pp.cost_price, 2) AS profit_per_unit
FROM public.product_prices pp
JOIN public.products p ON p.id = pp.product_id
JOIN public.branches b ON b.id = pp.branch_id
WHERE pp.effective_from <= CURRENT_DATE
  AND (pp.effective_to IS NULL OR pp.effective_to >= CURRENT_DATE);

-- 7b. Orders with customer and delivery info
CREATE OR REPLACE VIEW public.v_orders_full AS
SELECT
    o.*,
    c.full_name AS customer_name,
    c.phone AS customer_phone,
    c.address AS customer_address,
    b.name AS branch_name,
    u.full_name AS created_by_name,
    d.rider_id,
    d.status AS delivery_status,
    (SELECT u2.full_name FROM public.users u2 WHERE u2.id = d.rider_id) AS rider_name
FROM public.orders o
JOIN public.customers c ON c.id = o.customer_id
JOIN public.branches b ON b.id = o.branch_id
LEFT JOIN public.users u ON u.id = o.created_by
LEFT JOIN public.deliveries d ON d.order_id = o.id;

-- 7c. Daily sales summary per branch
CREATE OR REPLACE VIEW public.v_daily_sales AS
SELECT
    o.branch_id,
    b.name AS branch_name,
    DATE(o.created_at) AS sale_date,
    COUNT(*) AS total_orders,
    SUM(o.total_amount) AS total_revenue,
    SUM(o.subtotal) AS total_subtotal,
    SUM(o.delivery_fee) AS total_delivery_fees,
    SUM(o.discount) AS total_discounts,
    COUNT(*) FILTER (WHERE o.payment_status = 'paid') AS paid_orders,
    COUNT(*) FILTER (WHERE o.status = 'delivered') AS delivered_orders,
    COUNT(*) FILTER (WHERE o.status = 'cancelled') AS cancelled_orders
FROM public.orders o
JOIN public.branches b ON b.id = o.branch_id
GROUP BY o.branch_id, b.name, DATE(o.created_at);

-- 7d. Staff performance summary (current month)
CREATE OR REPLACE VIEW public.v_staff_performance AS
SELECT
    u.id AS user_id,
    u.full_name,
    u.branch_id,
    b.name AS branch_name,
    COUNT(DISTINCT o.id) AS orders_created,
    COALESCE(SUM(o.total_amount), 0) AS total_sales,
    COUNT(DISTINCT a.id) AS days_present,
    COALESCE(AVG(a.total_hours), 0) AS avg_hours_per_day
FROM public.users u
JOIN public.branches b ON b.id = u.branch_id
LEFT JOIN public.orders o ON o.created_by = u.id
    AND o.created_at >= DATE_TRUNC('month', CURRENT_DATE)
LEFT JOIN public.attendance a ON a.user_id = u.id
    AND a.clock_in >= DATE_TRUNC('month', CURRENT_DATE)
WHERE u.role IN ('staff', 'branch_manager')
  AND u.status = 'active'
GROUP BY u.id, u.full_name, u.branch_id, b.name;

-- 7e. Inventory status with product details
CREATE OR REPLACE VIEW public.v_inventory_status AS
SELECT
    i.*,
    p.name AS product_name,
    p.category,
    b.name AS branch_name,
    CASE
        WHEN i.quantity_on_hand <= 0 THEN 'out_of_stock'
        WHEN i.quantity_on_hand <= i.min_stock_level THEN 'low_stock'
        WHEN i.quantity_on_hand >= i.max_capacity THEN 'at_capacity'
        ELSE 'normal'
    END AS stock_status
FROM public.inventory i
JOIN public.products p ON p.id = i.product_id
JOIN public.branches b ON b.id = i.branch_id;

-- ============================================================================
-- 8. SEED DATA SUGGESTIONS
-- ============================================================================

-- NOTE: Run these manually or via Supabase Dashboard after schema creation.
-- Replace UUIDs and values as needed for your deployment.

/*
-- 8a. Create branches
INSERT INTO public.branches (name, address, phone, email, latitude, longitude, operating_hours) VALUES
('Malique Head Office - Lekki', '12 Admiralty Way, Lekki Phase 1, Lagos', '+234-801-234-5678', 'lekki@maliqueoilgas.com', 6.4281, 3.4463),
('Malique Branch - Ikeja', '45 Allen Avenue, Ikeja, Lagos', '+234-801-234-5679', 'ikeja@maliqueoilgas.com', 6.6018, 3.3515),
('Malique Branch - Victoria Island', '8 Adeola Odeku Street, VI, Lagos', '+234-801-234-5680', 'vi@maliqueoilgas.com', 6.4281, 3.4213);

-- 8b. Create products
INSERT INTO public.products (name, category, sizes, base_price, description) VALUES
('LPG Cylinder Refill', 'refill', ARRAY[3, 5, 6, 12.5, 25, 50], 0, 'Refill your LPG cylinder with premium cooking gas'),
('New LPG Cylinder', 'new_cylinder', ARRAY[3, 5, 6, 12.5, 25, 50], 0, 'Brand new LPG cylinder purchase'),
('Gas Hose', 'accessory', ARRAY[0], 3500, 'Reinforced LPG gas hose (1 meter)'),
('Gas Regulator', 'accessory', ARRAY[0], 5000, 'Standard LPG gas regulator'),
('Cylinder Rack', 'accessory', ARRAY[0], 8000, 'Metal cylinder holder/rack');

-- 8c. Create branch-specific prices
INSERT INTO public.product_prices (product_id, branch_id, size_kg, price, cost_price)
SELECT p.id, b.id, s.size, s.price, s.cost
FROM public.products p
CROSS JOIN public.branches b
CROSS JOIN LATERAL (
    VALUES
        (3::NUMERIC, 2500::NUMERIC, 1800::NUMERIC),
        (5, 4000, 2900),
        (6, 4800, 3500),
        (12.5, 9500, 7000),
        (25, 18000, 13500),
        (50, 35000, 26000)
) AS s(size, price, cost)
WHERE p.category = 'refill';

-- 8d. Create shifts
INSERT INTO public.shifts (branch_id, name, start_time, end_time, min_staff, description)
SELECT b.id, 'Morning Shift', '08:00', '14:00', 2, 'Morning shift staff'
FROM public.branches b;

INSERT INTO public.shifts (branch_id, name, start_time, end_time, min_staff, description)
SELECT b.id, 'Afternoon Shift', '14:00', '20:00', 2, 'Afternoon shift staff'
FROM public.branches b;

-- 8e. Global settings
INSERT INTO public.settings (branch_id, key, value) VALUES
(NULL, 'company_name', '"Malique Oil and Gas Limited"'),
(NULL, 'currency', '"NGN"'),
(NULL, 'currency_symbol', '"₦"'),
(NULL, 'loyalty_points_per_naira', '100'),
(NULL, 'delivery_base_fee', '500'),
(NULL, 'delivery_per_km_fee', '100'),
(NULL, 'min_order_amount', '2000'),
(NULL, 'tax_rate', '0'),
(NULL, 'support_phone', '"+234-800-MALIQUE"'),
(NULL, 'support_email', '"support@maliqueoilgas.com"');

-- 8f. Branch-specific settings
INSERT INTO public.settings (branch_id, key, value)
SELECT b.id, 'delivery_radius_km', '25'
FROM public.branches b;
*/

-- ============================================================================
-- 9. SUPABASE AUTH HOOKS (reference — configure in Supabase Dashboard)
-- ============================================================================

-- After a new user signs up via Supabase Auth, create a profile in public.users.
-- Configure this as a Postgres function triggered by auth.users INSERT:

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.users (id, email, full_name, phone, role, avatar_url)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
        COALESCE(NEW.raw_user_meta_data->>'phone', ''),
        COALESCE(NEW.raw_user_meta_data->>'role', 'staff')::public.user_role,
        COALESCE(NEW.raw_user_meta_data->>'avatar_url', '')
    )
    ON CONFLICT (id) DO NOTHING;

    -- If the user registered as a customer, also create a customer record
    IF COALESCE(NEW.raw_user_meta_data->>'role', '') = 'customer' THEN
        INSERT INTO public.customers (user_id, full_name, email, phone)
        VALUES (
            NEW.id,
            COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
            NEW.email,
            COALESCE(NEW.raw_user_meta_data->>'phone', '')
        )
        ON CONFLICT DO NOTHING;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger on auth.users (run once; requires Supabase service role or direct DB access)
-- Note: In Supabase, you may need to run this via the SQL editor with appropriate permissions.
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 10. STORAGE BUCKETS (run via Supabase Dashboard or API)
-- ============================================================================

/*
-- Create storage buckets (run in Supabase Dashboard > Storage or via API):
-- 1. "avatars"       — user profile pictures
-- 2. "products"      — product images
-- 3. "receipts"      — payment receipts
-- 4. "activity"      — activity-related uploads (e.g., delivery proof photos)

-- Example via SQL (if supported):
INSERT INTO storage.buckets (id, name, public) VALUES
    ('avatars', 'avatars', TRUE),
    ('products', 'products', TRUE),
    ('receipts', 'receipts', FALSE),
    ('activity', 'activity', FALSE);

-- RLS for storage:
CREATE POLICY "avatars_public_read" ON storage.objects
    FOR SELECT USING (bucket_id = 'avatars');

CREATE POLICY "avatars_auth_write" ON storage.objects
    FOR ALL USING (bucket_id = 'avatars' AND auth.uid() IS NOT NULL);

CREATE POLICY "products_public_read" ON storage.objects
    FOR SELECT USING (bucket_id = 'products');

CREATE POLICY "products_staff_write" ON storage.objects
    FOR ALL USING (
        bucket_id = 'products'
        AND EXISTS (
            SELECT 1 FROM public.users WHERE id = auth.uid()
            AND role IN ('super_admin', 'branch_manager')
        )
    );

CREATE POLICY "receipts_owner_read" ON storage.objects
    FOR SELECT USING (
        bucket_id = 'receipts'
        AND (storage.foldername(name))[1] = auth.uid()::TEXT
    );

CREATE POLICY "receipts_staff_write" ON storage.objects
    FOR ALL USING (
        bucket_id = 'receipts'
        AND EXISTS (
            SELECT 1 FROM public.users WHERE id = auth.uid()
            AND role IN ('super_admin', 'branch_manager', 'staff')
        )
    );
*/

-- ============================================================================
-- END OF SCHEMA
-- ============================================================================
