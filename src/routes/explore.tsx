import { createFileRoute } from "@tanstack/react-router";
import { ExplorePage } from "@/prototype/pages";

export const Route = createFileRoute("/explore")({
  component: ExplorePage,
});
