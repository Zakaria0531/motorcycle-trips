import { NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";

const RDW_URL = "https://opendata.rdw.nl/resource/m9d7-ebf2.json";

interface RdwVehicle {
  merk?: string;
  handelsbenaming?: string;
  voertuigsoort?: string;
  eerste_kleur?: string;
  massa_ledig_voertuig?: string;
  datum_eerste_toelating?: string;
}

/** RDW dates come back as "YYYYMMDD" strings — converts to "YYYY-MM-DD"
 * so it matches the Postgres `date` column and slots straight into an
 * `<input type="date">` value. */
function parseRdwDate(raw: string | undefined): string | null {
  if (!raw || raw.length !== 8) return null;
  const year = raw.slice(0, 4);
  const month = raw.slice(4, 6);
  const day = raw.slice(6, 8);
  return `${year}-${month}-${day}`;
}

/** Server-side proxy for RDW's public vehicle registry — kept here
 * (rather than called directly from the client) to centralize the
 * lookup/field-mapping logic in one place, even though the endpoint
 * itself needs no API key. */
export async function GET(request: Request) {
  const t = await getTranslations("apiErrors");
  const { searchParams } = new URL(request.url);
  const raw = searchParams.get("kenteken");
  const kenteken = raw?.replace(/[\s-]/g, "").toUpperCase() ?? "";

  if (!kenteken) {
    return NextResponse.json({ error: t("kentekenRequired") }, { status: 400 });
  }

  const url = new URL(RDW_URL);
  url.searchParams.set("kenteken", kenteken);

  let upstream: Response;
  try {
    upstream = await fetch(url.toString());
  } catch {
    return NextResponse.json({ error: t("rdwUnreachable") }, { status: 502 });
  }

  if (!upstream.ok) {
    return NextResponse.json({ error: t("rdwRejected") }, { status: 502 });
  }

  const results: RdwVehicle[] = await upstream.json();
  const vehicle = results[0];

  if (!vehicle) {
    return NextResponse.json({ found: false });
  }

  return NextResponse.json({
    found: true,
    licensePlate: kenteken,
    brand: vehicle.merk ?? null,
    model: vehicle.handelsbenaming ?? null,
    vehicleType: vehicle.voertuigsoort ?? null,
    color: vehicle.eerste_kleur ?? null,
    weightKg: vehicle.massa_ledig_voertuig ? Number(vehicle.massa_ledig_voertuig) : null,
    firstRegistered: parseRdwDate(vehicle.datum_eerste_toelating),
  });
}
