import { createFileRoute } from "@tanstack/react-router";
import { UniversitiesPage } from "@/prototype/pages";

export const Route = createFileRoute("/universities")({
  component: UniversitiesPage,
});
