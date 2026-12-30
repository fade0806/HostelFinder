import { createFileRoute } from "@tanstack/react-router";
import { SavedPage } from "@/prototype/pages";

export const Route = createFileRoute("/saved")({
  component: SavedPage,
});
