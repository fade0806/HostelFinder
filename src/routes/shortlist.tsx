import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/shortlist")({
  component: function Redirect() {
    return <Navigate to="/saved" />;
  },
});
