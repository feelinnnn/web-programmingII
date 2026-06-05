"use client";

import { useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import "swagger-ui-react/swagger-ui.css";
import "./swagger-overrides.css";

const SwaggerUI = dynamic(
  () => import("swagger-ui-react"),
  {
    ssr: false,
  }
);

export default function SwaggerClient({
  spec,
}: {
  spec: object;
}) {
  // Replace relative server URL with current origin so "Try it out" works
  const resolvedSpec = useMemo(() => {
    if (typeof window === "undefined") return spec;
    const specStr = JSON.stringify(spec);
    const replaced = specStr.replace(/"url"\s*:\s*"\/"/, `"url":"${window.location.origin}"`);
    return JSON.parse(replaced);
  }, [spec]);

  return <SwaggerUI spec={resolvedSpec} />;
}