import { createFileRoute } from "@tanstack/react-router";
import { FeePage } from "@/prototype/pages";

export const Route = createFileRoute("/owner/fee")({
  component: FeePage,
});
