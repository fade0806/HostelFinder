import { createFileRoute } from "@tanstack/react-router";
import { LoginPage } from "@/prototype/pages";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});
