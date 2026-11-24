import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// Every test gets the fake Supabase client, so no test can reach the real
// project (Vitest still loads .env.local, so the real client would work).
// vi.mock is hoisted above imports, hence the dynamic import.
vi.mock("@/lib/supabase", async () => (await import("@/test/supabaseMock")).supabaseModuleMock);

afterEach(() => {
  cleanup();
});
