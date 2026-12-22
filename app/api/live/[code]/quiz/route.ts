import { bearer, body, codeOf, handle, type Ctx } from "@/lib/server/http";
import { studentView, submit } from "@/lib/server/live";

export const GET = (req: Request, ctx: Ctx) =>
  handle(req, { name: "student", max: 6000, seconds: 600 }, async (d) => studentView(d, await codeOf(ctx), bearer(req)));

export const POST = (req: Request, ctx: Ctx) =>
  handle(req, { name: "submit", max: 300, seconds: 600 }, async (d) => {
    const b = await body(req);
    await submit(d, await codeOf(ctx), bearer(req), { quiz: b.quiz, answers: b.answers });
  });
