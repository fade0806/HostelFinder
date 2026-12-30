import { createFileRoute } from "@tanstack/react-router";
import { SignupPage } from "@/prototype/pages";

export const Route = createFileRoute("/signup")({
  component: SignupPage,
});
