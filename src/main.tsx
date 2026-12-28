import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
// Before the router reads the address: a reset link puts its tokens in the hash.
import "./lib/recovery";
import App from "./App";
import { currentPath, navigate } from "./lib/router";

// A bare address opens the dashboard.
if (currentPath() === "/") navigate("/dashboard", { replace: true });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
