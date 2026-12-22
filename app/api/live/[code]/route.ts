import { bearer, body, codeOf, handle, type Ctx } from "@/lib/server/http";
import { act, Refusal, teacherView, type Action } from "@/lib/server/live";

export const GET = (req: Request, ctx: Ctx) =>
  handle(req, { name: "teacher", max: 600, seconds: 600 }, async (d) => teacherView(d, await codeOf(ctx), bearer(req)));

export const POST = (req: Request, ctx: Ctx) =>
  handle(req, { name: "act", max: 200, seconds: 600 }, async (d) => {
    const code = await codeOf(ctx);
    await act(d, code, bearer(req), read(await body(req)));
  });

function read(b: Record<string, unknown>): Action {
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  switch (b.type) {
    case "next":
      if (Number.isInteger(b.step)) return { type: "next", step: b.step as number };
      break;
    case "fill":
      return { type: "fill", teaching: b.teaching === true };
    case "approve":
      return { type: "approve", name: text(b.name), teacher: text(b.teacher) };
    case "withdraw":
      return { type: "withdraw", name: text(b.name) };
    case "redraw":
    case "delete":
      return { type: b.type };
  }
  throw new Refusal("The request could not be read.");
}
