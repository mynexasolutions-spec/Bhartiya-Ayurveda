import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MIGRATION_HINT = "Database migration pending: run migrations/add_noc_issued_column.sql in the Supabase SQL Editor.";

const failed = (context, error, fallback) => {
  console.error(`${context}:`, error.message);
  const missing = /noc_issued_at/i.test(error.message);
  return NextResponse.json({ error: missing ? MIGRATION_HINT : fallback }, { status: 500 });
};

/** Issue the NOC for a student who already has a registration number. */
export async function PUT(request, { params }) {
  const session = await requireAdmin(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = params;
    if (!UUID_RE.test(id)) {
      return NextResponse.json({ error: "Invalid application id" }, { status: 400 });
    }

    const { data: reg, error: fetchError } = await supabaseAdmin
      .from("student_registrations")
      .select("status, reg_cert_suffix, noc_issued_at")
      .eq("id", id)
      .maybeSingle();

    if (fetchError) return failed("NOC lookup error", fetchError, "Failed to load application");
    if (!reg) return NextResponse.json({ error: "Application not found" }, { status: 404 });
    if (reg.status !== "approved") {
      return NextResponse.json({ error: "Only approved applications can be issued a NOC." }, { status: 400 });
    }
    if (!reg.reg_cert_suffix) {
      return NextResponse.json({ error: "Issue the registration number first." }, { status: 400 });
    }

    // Keep the original issue date if it is issued again.
    const issuedAt = reg.noc_issued_at ?? new Date().toISOString();

    const { error: updateError } = await supabaseAdmin
      .from("student_registrations")
      .update({ noc_issued_at: issuedAt })
      .eq("id", id);

    if (updateError) return failed("NOC issue error", updateError, "Failed to issue the NOC");

    return NextResponse.json({ ok: true, noc_issued_at: issuedAt });
  } catch (err) {
    console.error("NOC PUT error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

/** Withdraw only the NOC: the Registration Certificate stays available. */
export async function DELETE(request, { params }) {
  const session = await requireAdmin(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = params;
    if (!UUID_RE.test(id)) {
      return NextResponse.json({ error: "Invalid application id" }, { status: 400 });
    }

    const { error } = await supabaseAdmin
      .from("student_registrations")
      .update({ noc_issued_at: null })
      .eq("id", id);

    if (error) return failed("NOC revoke error", error, "Failed to withdraw the NOC");

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("NOC DELETE error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
