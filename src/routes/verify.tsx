import { createFileRoute } from "@tanstack/react-router";
import { VerifyPage } from "@/prototype/pages";

export const Route = createFileRoute("/verify")({
  component: VerifyPage,
});
