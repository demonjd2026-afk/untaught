import { body, codeOf, handle, type Ctx } from "@/lib/server/http";
import { join } from "@/lib/server/live";

// A whole class can share one school address, so the limit allows for that.
export const POST = (req: Request, ctx: Ctx) =>
  handle(req, { name: "join", max: 120, seconds: 600 }, async (d) => join(d, await codeOf(ctx), (await body(req)).name));
