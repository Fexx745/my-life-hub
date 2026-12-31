import { isMockMode } from "@/lib/env";
import type { LineGateway } from "./line.gateway";
import { MockLineGateway } from "./line.mock";
import { RealLineGateway } from "./line.real";

let mockGateway: LineGateway | null = null;
let realGateway: LineGateway | null = null;

export function getLineGateway(): LineGateway {
  if (isMockMode()) {
    if (!mockGateway) mockGateway = new MockLineGateway();
    return mockGateway;
  }
  if (!realGateway) realGateway = new RealLineGateway();
  return realGateway;
}

export * from "./line.gateway";
export * from "./flex-builders";
export * from "./budget-alert.service";
export * from "./notification-log";
