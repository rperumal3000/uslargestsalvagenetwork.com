interface Window {
  PilotCoreVisitor?: {
    record(kind: string, details?: Record<string, string>): void;
  };
}

