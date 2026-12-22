import { body, handle } from "@/lib/server/http";
import { createClass } from "@/lib/server/live";

export const POST = (req: Request) =>
  handle(req, { name: "create", max: 20, seconds: 3600 }, async (d) => {
    const b = await body(req);
    return createClass(d, { students: b.students, itemsPerSkill: b.itemsPerSkill });
  });
