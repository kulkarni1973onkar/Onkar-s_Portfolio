import { backendUrl } from "@/lib/server/backend";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({ status: "ok", backendConfigured: backendUrl() !== null });
}
