import { notFound } from "next/navigation";
import { isMockMode } from "@/lib/env";
import { LinePreviewClient } from "@/components/dev/line-preview-client";

export default function LinePreviewPage() {
  if (!isMockMode()) {
    notFound();
  }

  return <LinePreviewClient />;
}
