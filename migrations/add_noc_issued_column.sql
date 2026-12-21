-- ============================================================
-- NOC is issued separately from the Registration Certificate
-- Run this once in the Supabase Dashboard -> SQL Editor,
-- BEFORE deploying the code that uses it.
--
-- reg_cert_suffix set       -> Registration Certificate downloadable
-- noc_issued_at also set    -> NOC downloadable (same number, NOC prefix)
-- ============================================================

ALTER TABLE student_registrations
  ADD COLUMN IF NOT EXISTS noc_issued_at timestamptz;

-- Students who already have a registration number will NOT have a NOC until the admin issues it.
-- To keep their NOC available instead, also run:
-- UPDATE student_registrations SET noc_issued_at = reg_cert_issued_at WHERE reg_cert_suffix IS NOT NULL;
