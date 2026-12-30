import { createFileRoute } from "@tanstack/react-router";
import { HelpPage } from "@/prototype/pages";

export const Route = createFileRoute("/help")({
  component: HelpPage,
});
