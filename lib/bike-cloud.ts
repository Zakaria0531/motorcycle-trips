import { createClient } from "./supabase/client";

/** Every function below is only ever called once a Supabase user session
 * exists, which itself requires a configured client — so a null client
 * here means a caller bypassed that check. */
function requireClient() {
  const supabase = createClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

export interface Bike {
  licensePlate: string | null;
  brand: string | null;
  model: string | null;
  vehicleType: string | null;
  color: string | null;
  weightKg: number | null;
  /** ISO "YYYY-MM-DD", matching the Postgres `date` column. */
  firstRegistered: string | null;
  nickname: string | null;
  funFacts: string[] | null;
  createdAt: string;
  updatedAt: string;
}

export interface BikeInput {
  licensePlate: string | null;
  brand: string | null;
  model: string | null;
  vehicleType: string | null;
  color: string | null;
  weightKg: number | null;
  firstRegistered: string | null;
  nickname: string | null;
}

interface BikeRow {
  license_plate: string | null;
  brand: string | null;
  model: string | null;
  vehicle_type: string | null;
  color: string | null;
  weight_kg: number | null;
  first_registered: string | null;
  nickname: string | null;
  fun_facts: string[] | null;
  created_at: string;
  updated_at: string;
}

const BIKE_COLUMNS =
  "license_plate, brand, model, vehicle_type, color, weight_kg, first_registered, nickname, fun_facts, created_at, updated_at";

function rowToBike(row: BikeRow): Bike {
  return {
    licensePlate: row.license_plate,
    brand: row.brand,
    model: row.model,
    vehicleType: row.vehicle_type,
    color: row.color,
    weightKg: row.weight_kg,
    firstRegistered: row.first_registered,
    nickname: row.nickname,
    funFacts: row.fun_facts,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Null when the signed-in user hasn't set up a bike record yet — not an
 * error, the "My Bike" page treats this as "show the first-time setup
 * form" instead. RLS already scopes this to the caller's own row. */
export async function loadBike(): Promise<Bike | null> {
  const supabase = requireClient();
  const { data, error } = await supabase.from("bikes").select(BIKE_COLUMNS).maybeSingle();
  if (error) throw error;
  return data ? rowToBike(data as BikeRow) : null;
}

/** Creates or updates the caller's bike row. Deliberately never touches
 * `fun_facts` — that column is only ever written by the fun-facts route
 * handler, so editing brand/model/etc. here can't accidentally clear or
 * invalidate an already-generated set of facts. */
export async function saveBike(userId: string, input: BikeInput): Promise<Bike> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from("bikes")
    .upsert(
      {
        user_id: userId,
        license_plate: input.licensePlate,
        brand: input.brand,
        model: input.model,
        vehicle_type: input.vehicleType,
        color: input.color,
        weight_kg: input.weightKg,
        first_registered: input.firstRegistered,
        nickname: input.nickname,
      },
      { onConflict: "user_id" }
    )
    .select(BIKE_COLUMNS)
    .single();
  if (error) throw error;
  return rowToBike(data as BikeRow);
}
