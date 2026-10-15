import type { Metadata } from "next";
import { AuthScreen } from "@/features/auth/components/AuthScreen";
import { EXPIRED_REASON, NEXT_PARAM, REASON_PARAM, firstParam } from "@/features/auth/redirects";

export const metadata: Metadata = {
  title: "Log in · TalentLens",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  return (
    <AuthScreen
      mode="login"
      nextPath={firstParam(params[NEXT_PARAM])}
      showExpiredNotice={firstParam(params[REASON_PARAM]) === EXPIRED_REASON}
    />
  );
}
