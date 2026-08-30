import { redirect } from "next/navigation";

// /ride with no slug isn't a real page — send visitors to the homepage.
// A Server Component redirect() issues the redirect before any HTML is
// sent, so there's no client-side flash of a dead page first.
export default function RideIndexPage() {
  redirect("/");
}
