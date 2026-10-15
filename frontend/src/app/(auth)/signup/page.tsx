import type { Metadata } from "next";
import { AuthScreen } from "@/features/auth/components/AuthScreen";

export const metadata: Metadata = {
  title: "Sign up · TalentLens",
};

export default function SignupPage() {
  return <AuthScreen mode="signup" />;
}
