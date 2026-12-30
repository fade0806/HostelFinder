import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/visit-confirmed")({
  beforeLoad: () => {
    throw redirect({ to: "/saved" });
  },
});
