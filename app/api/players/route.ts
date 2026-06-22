import { asc, eq } from "drizzle-orm";
import { getReadyDb } from "@/db";
import { players } from "@/db/schema";
import { assertAdminPin, type AdminPinPayload } from "@/lib/admin-auth";
import { HttpError, routeError } from "@/lib/http";
import { colorForName, normalizeName } from "@/lib/scoreboard";

type PlayerPayload = AdminPinPayload & {
  name?: string;
};

export async function GET() {
  try {
    const db = await getReadyDb();
    const rows = await db.select().from(players).orderBy(asc(players.name));
    return Response.json({ players: rows });
  } catch (error) {
    return routeError(error);
  }
}

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as PlayerPayload;
    assertAdminPin(payload.adminPin);
    const name = cleanName(payload.name);
    const normalizedName = normalizeName(name);
    const db = await getReadyDb();
    const [existingPlayer] = await db
      .select()
      .from(players)
      .where(eq(players.normalizedName, normalizedName))
      .limit(1);

    if (existingPlayer) {
      return Response.json({ player: existingPlayer });
    }

    const [player] = await db
      .insert(players)
      .values({
        name,
        normalizedName,
        color: colorForName(name),
      })
      .returning();

    return Response.json({ player }, { status: 201 });
  } catch (error) {
    return routeError(error);
  }
}

function cleanName(value: string | undefined) {
  const name = value?.trim().replace(/\s+/g, " ") ?? "";
  if (name.length < 2) {
    throw new HttpError(400, "Player name must be at least 2 characters.");
  }
  return name;
}
