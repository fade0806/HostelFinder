import { createFileRoute } from "@tanstack/react-router";
import { ForgotPage } from "@/prototype/pages";

export const Route = createFileRoute("/forgot")({
  component: ForgotPage,
});
