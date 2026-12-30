import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/visit/$id")({
  beforeLoad: () => {
    throw redirect({ to: "/results" });
  },
});
