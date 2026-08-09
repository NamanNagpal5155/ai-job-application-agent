import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Payment webhooks are disabled in demo mode." },
    { status: 400 }
  );
}
