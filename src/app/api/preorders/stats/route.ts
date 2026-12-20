import { NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/api";
import { getPreorderStats } from "@/lib/preorders";

export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async () => {
  return NextResponse.json(await getPreorderStats());
});
