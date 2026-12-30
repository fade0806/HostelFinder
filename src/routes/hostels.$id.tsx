import { createFileRoute } from "@tanstack/react-router";
import { HostelPage } from "@/prototype/pages";

export const Route = createFileRoute("/hostels/$id")({
  component: HostelPage,
});
