import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import { updateSession } from "../lib/supabase/proxy";

test("pages still load when Supabase isn't configured", async () => {
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const response = await updateSession(new NextRequest("http://localhost/"));
  assert.equal(response.status, 200);
});
