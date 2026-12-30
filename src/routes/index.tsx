import { createFileRoute } from "@tanstack/react-router";
import { WelcomePage } from "@/prototype/pages";

export const Route = createFileRoute("/")({
  component: WelcomePage,
});
