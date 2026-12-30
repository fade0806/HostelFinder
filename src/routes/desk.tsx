import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/desk")({
  component: function Redirect() {
    return <Navigate to="/owner" />;
  },
});
