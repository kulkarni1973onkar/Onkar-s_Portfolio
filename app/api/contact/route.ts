import { validateContact, type ContactInput } from "@/lib/contact";
import { allow, backendUrl, clientIp, isSameOrigin, proxyHeaders } from "@/lib/server/backend";

export const runtime = "nodejs";

/**
 * Validates on the server, then asks the backend to deliver. When no backend mailer
 * is configured it answers `relay`, and the browser sends through the site's existing
 * EmailJS service so the form keeps working.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  if (!allow(`contact:${clientIp(request)}`, 5, 10 * 60_000))
    return Response.json({ error: "Too many messages. Please try again later." }, { status: 429 });

  const raw = await request.text();
  if (raw.length > 10_000) return Response.json({ error: "Message is too large." }, { status: 413 });

  let input: Partial<ContactInput>;
  try {
    input = JSON.parse(raw) ?? {};
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  // Bots fill the hidden field. Report success and drop the message.
  if (input.website) return Response.json({ status: "delivered" });

  const errors = validateContact(input);
  if (Object.keys(errors).length) return Response.json({ error: "Please fix the highlighted fields.", errors }, { status: 422 });

  const url = backendUrl();
  if (url) {
    try {
      const res = await fetch(`${url}/api/v1/contact`, {
        method: "POST",
        headers: proxyHeaders(request),
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(12_000),
      });
      if (res.status === 429) return Response.json({ error: "Too many messages. Please try again later." }, { status: 429 });
      if (res.ok && ((await res.json()) as { status?: string }).status === "delivered")
        return Response.json({ status: "delivered" });
    } catch {
      // Backend down: fall back to the browser relay below.
    }
  }
  return Response.json({ status: "relay" });
}
