import { prisma } from '@shubham/database';
import { userBelongsToDepartment } from '@/lib/auth/department-access';
import type { AuthenticatedUser } from '@/lib/auth/require-user';
import { checkGenericStatusChange } from '@/lib/challan-transitions.mjs';
import { workflowIssuing, workflowReceiving } from '@/lib/work-items-server';

/** Challan header quantities: changed only through Edit Challan (lib/challan-edit-server.ts), or by an administrator. */
const HEADER_QUANTITY_FIELDS = ['fabricIn', 'fabricOut', 'fabricUnit', 'defectivePieces', 'defectiveUnit', 'defectiveShelfLocation', 'defectReason'] as const;

/**
 * The generic status routes take a status and remarks. Quantities sent with them would skip Edit Challan's rules
 * (issuing department only, not once closed, a reason, an audit entry), so they are refused unless the user is
 * an administrator. Returns the error, or null.
 */
export function headerQuantityChangeError(body: Record<string, unknown> | null | undefined, user: AuthenticatedUser): string | null {
  if (user.isAdmin || !body) return null;
  const sent = HEADER_QUANTITY_FIELDS.filter((k) => body[k] !== undefined && body[k] !== null);
  return sent.length ? 'Challan quantities are changed with Edit Challan, which checks and records every change.' : null;
}

/**
 * Whether a status change requested through the generic challan routes is allowed (see
 * lib/challan-transitions.mjs). A challan is engine-managed when a department screen tracks its quantities:
 * its route belongs to a department workflow, or work items, transfers or dyeing orders point at it.
 */
export async function checkChallanStatusChange(
  challan: { id: string; status: string; fromDepartment: string; toDepartment: string; challanType: string },
  to: unknown,
  user: AuthenticatedUser,
) {
  if (to === undefined || to === null || to === '') return { ok: true as const };
  const linked = await prisma.challan.findUnique({
    where: { id: challan.id },
    select: {
      _count: {
        select: { workItemsInbound: true, workTransfers: true, dyeingInboundOrders: true, dyeingQc1Orders: true, dyeingQcTransfers: true },
      },
    },
  });
  const engineManaged =
    Boolean(workflowReceiving(challan) || workflowIssuing(challan.fromDepartment, challan.toDepartment)) ||
    Object.values(linked?._count ?? {}).some((n) => n > 0);
  return checkGenericStatusChange(challan.status, String(to), {
    engineManaged,
    isSender: userBelongsToDepartment(user, challan.fromDepartment),
    isReceiver: userBelongsToDepartment(user, challan.toDepartment),
    isAdmin: user.isAdmin,
  });
}
