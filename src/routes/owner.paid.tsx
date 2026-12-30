import { createFileRoute } from "@tanstack/react-router";
import { PaidPage } from "@/prototype/pages";

export const Route = createFileRoute("/owner/paid")({
  component: PaidPage,
});
