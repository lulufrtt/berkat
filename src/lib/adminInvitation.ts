import { supabase, isSupabaseConfigured } from './supabase'

/**
 * Admin invitation redemption — SERVER-VERIFIED.
 *
 * The invitation code exists only in the database (public.admin_invitations,
 * migration 0009); the frontend never knows a valid code. The RPC checks the
 * code, marks it used, and upgrades the CURRENT user's profile role to admin
 * atomically. Without a valid code the upgrade simply fails — a user who
 * tries to register "as admin" without one ends up as a regular customer.
 *
 * Demo mode: never grants admin (returns false), because granting admin
 * through unauthenticated local state would violate the security model.
 */
export async function redeemAdminInvitation(code: string): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false
  const trimmed = code.trim()
  if (trimmed.length < 6) return false
  const { data, error } = await supabase.rpc('redeem_admin_invitation', {
    p_code: trimmed,
  })
  if (error) return false
  return Boolean(data)
}
