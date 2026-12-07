import { NextResponse } from 'next/server';
import { createClient } from './server';
import { admin } from './admin';

/**
 * The signed-in, active staff member for this request, or null.
 * API routes are not covered by the middleware auth redirect, so routes that
 * use the service-role client must call this first.
 */
export async function getStaffUser(): Promise<{ id: string; role: string } | null> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: staff } = await admin
    .from('staff')
    .select('id, role, active')
    .eq('id', user.id)
    .maybeSingle();

  if (!staff?.active) return null;
  return { id: staff.id, role: staff.role };
}

export type StaffRole = 'admin' | 'office' | 'tech';

/**
 * Route guard: the active staff member, or the 401/403 response to return.
 * Pass roles to limit the route; without roles any active staff member passes.
 *
 *   const staff = await requireStaff(['admin']);
 *   if (staff instanceof NextResponse) return staff;
 */
export async function requireStaff(
  roles?: readonly StaffRole[],
): Promise<{ id: string; role: string } | NextResponse> {
  let staff: { id: string; role: string } | null = null;
  try {
    staff = await getStaffUser();
  } catch {
    staff = null; // fail closed, e.g. when the service key is not configured
  }
  if (!staff) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (roles && !roles.includes(staff.role as StaffRole)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  return staff;
}
