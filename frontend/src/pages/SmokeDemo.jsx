import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { SmokeCardDemo } from "@/components/ui/demo";

export default function SmokeDemo() {
  return (
    <div className="container" style={{ padding: "40px 16px 80px" }}>
      <div style={{ marginBottom: "24px" }}>
        <Link
          to="/"
          className="btn btn-secondary btn-sm"
          style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}
        >
          <ArrowLeft size={16} /> Back to Campus Code
        </Link>
      </div>

      <SmokeCardDemo />
    </div>
  );
}
