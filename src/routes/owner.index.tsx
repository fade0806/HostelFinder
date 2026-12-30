import { createFileRoute } from "@tanstack/react-router";
import { OwnerPage } from "@/prototype/pages";

export const Route = createFileRoute("/owner/")({
  component: OwnerPage,
});
