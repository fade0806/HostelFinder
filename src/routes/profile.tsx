import { createFileRoute } from "@tanstack/react-router";
import { ProfilePage } from "@/prototype/pages";

export const Route = createFileRoute("/profile")({
  component: ProfilePage,
});
