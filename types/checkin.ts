export type CheckInResult = "valid" | "duplicate" | "invalid";

export interface CheckIn {
  id: string;
  ticketCode: string;
  ticketName: string;
  method: string;
  at: string;
}

/** Ringkasan tiket event untuk dashboard gate. */
export interface GateSummary {
  total: number;
  checkedIn: number;
  remaining: number;
  voided: number;
}
