import { createFileRoute } from "@tanstack/react-router";
import { NewListingPage } from "@/prototype/pages";

export const Route = createFileRoute("/owner/new")({
  component: NewListingPage,
});
