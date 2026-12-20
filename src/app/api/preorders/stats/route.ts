import { NextResponse } from "next/server";
import { withStaff } from "@/lib/api";
import { getPreorderStats } from "@/lib/preorders";

export const dynamic = "force-dynamic";

export const GET = withStaff(async () => {
  return NextResponse.json(await getPreorderStats());
});
