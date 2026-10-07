import { redirect } from "next/navigation";

// The roles dashboard is the recruiter's home (S1-B3).
export default function HomePage() {
  redirect("/roles");
}
