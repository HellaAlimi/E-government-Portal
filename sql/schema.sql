-- Enable pgcrypto for UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Departments
CREATE TABLE departments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    code TEXT UNIQUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Services offered by departments
CREATE TABLE services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    department_id UUID REFERENCES departments(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    code TEXT UNIQUE,
    description TEXT,
    fee NUMERIC(12,2) DEFAULT 0,
    requires_documents BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Roles enum
CREATE TYPE user_role AS ENUM ('citizen','officer','dept_head','admin');

-- 4. Users (citizens, officers, admins)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name TEXT NOT NULL,
    email TEXT UNIQUE,
    password_hash TEXT NOT NULL,
    national_id VARCHAR(64),
    dob DATE,
    phone VARCHAR(32),
    role user_role NOT NULL DEFAULT 'citizen',
    department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Request status enum
CREATE TYPE request_status AS ENUM ('submitted','under_review','approved','rejected','needs_info');

-- 6. Requests (applications submitted by citizens)
CREATE TABLE requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    service_id UUID REFERENCES services(id) ON DELETE RESTRICT,
    status request_status NOT NULL DEFAULT 'submitted',
    data JSONB,            -- store form fields
    fee_amount NUMERIC(12,2) DEFAULT 0,
    payment_status VARCHAR(16) DEFAULT 'pending', -- pending|paid|failed
    assigned_officer_id UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Uploaded documents
CREATE TABLE documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id UUID REFERENCES requests(id) ON DELETE CASCADE,
    filename TEXT,
    filepath TEXT,      -- local path or S3 key
    mimetype TEXT,
    size BIGINT,
    uploaded_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Payments (simulated)
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id UUID REFERENCES requests(id) ON DELETE CASCADE,
    amount NUMERIC(12,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'AFN',
    status VARCHAR(16) NOT NULL DEFAULT 'pending', -- pending|paid|failed
    transaction_ref TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Notifications
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    title TEXT,
    message TEXT,
    data JSONB,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. Indexes for faster search
CREATE INDEX idx_requests_status ON requests(status);
CREATE INDEX idx_requests_service ON requests(service_id);
CREATE INDEX idx_requests_user ON requests(user_id);
CREATE INDEX idx_requests_created_at ON requests(created_at);
