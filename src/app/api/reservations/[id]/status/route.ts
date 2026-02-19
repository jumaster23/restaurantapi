import { NextRequest, NextResponse } from "next/server";
import { getReservationById, updateReservationStatus } from "@/db/reservations";
import { badRequest, notFound, unprocessable } from "@/lib/reservationLogic";

type ReservationStatus = "PENDING" | "CONFIRMED" | "CANCELLED" | "COMPLETED" | "NO_SHOW";

const VALID_STATUSES: ReservationStatus[] = ["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED", "NO_SHOW"];

const ALLOWED_TRANSITIONS: Record<ReservationStatus, ReservationStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["CANCELLED", "COMPLETED", "NO_SHOW"],
  CANCELLED: [],
  COMPLETED: [],
  NO_SHOW: [],
};

interface RouteParams {
  params: { id: string };
}

export async function PATCH(req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = params;
    const body = await req.json();
    const { status } = body;

    if (!status) {
      return NextResponse.json(badRequest("Field 'status' is required."), { status: 400 });
    }

    if (!VALID_STATUSES.includes(status)) {
      return NextResponse.json(
        badRequest(`Invalid status '${status}'. Must be one of: ${VALID_STATUSES.join(", ")}`),
        { status: 400 }
      );
    }

    const reservation = await getReservationById(id);
    if (!reservation) {
      return NextResponse.json(notFound("Reservation"), { status: 404 });
    }

    const allowed = ALLOWED_TRANSITIONS[reservation.status as ReservationStatus] ?? [];
    if (!allowed.includes(status)) {
      return NextResponse.json(
        unprocessable(
          `Cannot transition from '${reservation.status}' to '${status}'. ` +
          (allowed.length > 0
            ? `Allowed transitions: ${allowed.join(", ")}.`
            : `Status '${reservation.status}' is a terminal state.`)
        ),
        { status: 422 }
      );
    }

    const updated = await updateReservationStatus(id, status);
    return NextResponse.json({
      message: `Reservation status updated to '${status}'.`,
      data: updated,
    });
  } catch {
    return NextResponse.json({ error: "Failed to update reservation status" }, { status: 500 });
  }
}