import { describe, expect, it } from "vitest";
import { friendlyError } from "@/lib/errors";

const OFFLINE = "Can't reach the server. Check your internet connection and try again.";
const SERVER = "Something went wrong on the server. Try again in a moment.";

describe("friendlyError", () => {
  it.each([
    "TypeError: Failed to fetch", // Chrome, via postgrest-js
    "Failed to fetch", // Chrome, via auth-js
    "NetworkError when attempting to fetch resource.", // Firefox
    "Load failed", // Safari
  ])("explains a dropped connection: %s", (message) => {
    expect(friendlyError({ message })).toBe(OFFLINE);
  });

  it("uses the call site's wording for duplicates, with a default", () => {
    const duplicate = { message: "duplicate key value", code: "23505" };
    expect(friendlyError(duplicate)).toBe("That already exists.");
    expect(friendlyError(duplicate, "A category with that name already exists.")).toBe(
      "A category with that name already exists.",
    );
  });

  it("explains permission errors", () => {
    expect(friendlyError({ message: "x", code: "42501" })).toBe(
      "You don't have permission to do that.",
    );
    expect(
      friendlyError({ message: 'new row violates row-level security policy for table "items"' }),
    ).toBe("You don't have permission to do that.");
  });

  it("explains the sign-in email rate limit", () => {
    expect(
      friendlyError({ message: "email rate limit exceeded", code: "over_email_send_rate_limit" }),
    ).toMatch(/Too many sign-in emails/);
  });

  it.each(["", "   ", "<!DOCTYPE html><html>502 Bad Gateway</html>", "HTTP 503"])(
    "hides outage pages and empty bodies: %j",
    (message) => {
      expect(friendlyError({ message })).toBe(SERVER);
    },
  );

  it("passes any other message through", () => {
    expect(friendlyError({ message: "Name is too long" })).toBe("Name is too long");
  });
});
