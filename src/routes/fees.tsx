import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/fees")({
  component: function Redirect() {
    return <Navigate to="/owner/fee" />;
  },
});
