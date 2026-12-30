import { createFileRoute } from "@tanstack/react-router";
import { EditListingPage } from "@/prototype/pages";

export const Route = createFileRoute("/owner/edit/$id")({
  component: EditListingPage,
});
