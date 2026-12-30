import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/owner/bookings")({
  beforeLoad: () => {
    throw redirect({ to: "/owner" });
  },
});
