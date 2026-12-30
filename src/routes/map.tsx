import { createFileRoute } from "@tanstack/react-router";
import { MapPage } from "@/prototype/pages";

export const Route = createFileRoute("/map")({
  component: MapPage,
});
