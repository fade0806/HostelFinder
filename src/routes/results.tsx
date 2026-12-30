import { createFileRoute } from "@tanstack/react-router";
import { ResultsPage } from "@/prototype/pages";

export const Route = createFileRoute("/results")({
  component: ResultsPage,
});
