import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSession, installFakeSupabase, type FakeSupabase } from "@/test/fakeSupabase";
import { ApiError, SessionExpiredError } from "./errors";
import { apiRequest } from "./request";

vi.mock("@/lib/supabase/client", async () => {
  const { fakeSupabaseClient } = await import("@/test/fakeSupabase");
  return { getSupabaseClient: fakeSupabaseClient };
});

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const notAuthenticated = () =>
  jsonResponse(401, { error: { code: "not_authenticated", message: "Not authenticated." } });

let supabase: FakeSupabase;
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  supabase = installFakeSupabase(fakeSession("recruiter@example.com", "token-1"));
  vi.stubGlobal("fetch", fetchMock);
});

function authorizationOfCall(callIndex: number): string | undefined {
  const init = fetchMock.mock.calls[callIndex][1];
  return (init?.headers as Record<string, string>).Authorization;
}

describe("apiRequest", () => {
  it("sends the access token to the backend and returns the body", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { user_id: "u-1" }));

    await expect(apiRequest("/me")).resolves.toEqual({ user_id: "u-1" });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("http://api.test/me");
    expect(authorizationOfCall(0)).toBe("Bearer token-1");
  });

  it("returns nothing for a 202 with an empty body (re-evaluate, Spec 5)", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 202 }));

    await expect(apiRequest("/roles/r/candidates/c/re-evaluate", { method: "POST" })).resolves.toBeUndefined();
  });

  it("renews the session once and repeats the request once on 401 (S1-E12)", async () => {
    supabase.auth.refreshSession.mockResolvedValueOnce({
      data: { session: fakeSession("recruiter@example.com", "token-2") },
      error: null,
    });
    fetchMock
      .mockResolvedValueOnce(notAuthenticated())
      .mockResolvedValueOnce(jsonResponse(200, { user_id: "u-1" }));

    await expect(apiRequest("/me")).resolves.toEqual({ user_id: "u-1" });

    expect(supabase.auth.refreshSession).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(authorizationOfCall(1)).toBe("Bearer token-2");
    expect(supabase.auth.signOut).not.toHaveBeenCalled();
  });

  it("ends the session when it cannot be renewed (S1-E1)", async () => {
    supabase.auth.refreshSession.mockResolvedValueOnce({
      data: { session: null },
      error: new Error("Invalid Refresh Token"),
    } as never);
    fetchMock.mockResolvedValueOnce(notAuthenticated());

    await expect(apiRequest("/me")).rejects.toBeInstanceOf(SessionExpiredError);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("ends the session when the repeated request is still refused, without a third try", async () => {
    fetchMock.mockResolvedValueOnce(notAuthenticated()).mockResolvedValueOnce(notAuthenticated());

    await expect(apiRequest("/me")).rejects.toBeInstanceOf(SessionExpiredError);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(supabase.auth.refreshSession).toHaveBeenCalledTimes(1);
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("does not call the backend without a session (S1-E10: logged out in another tab)", async () => {
    supabase.changeSession(null, "SIGNED_OUT");

    await expect(apiRequest("/me")).rejects.toBeInstanceOf(SessionExpiredError);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps a 503 answer to the service unavailable message", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(503, { error: { code: "service_unavailable", message: "x" } }),
    );

    const error = await apiRequest("/me").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).kind).toBe("service_unavailable");
    expect((error as ApiError).message).toBe(
      "The service is temporarily unavailable. Please try again later.",
    );
  });

  it("maps an unknown or non-JSON error answer to the generic message (NFR-26)", async () => {
    fetchMock.mockResolvedValueOnce(new Response("<html>Bad gateway</html>", { status: 502 }));

    const error = await apiRequest("/me").catch((caught: unknown) => caught);

    expect((error as ApiError).kind).toBe("unexpected");
    expect((error as ApiError).message).toBe("Something went wrong. Please try again.");
  });

  it("keeps the field paths and rule codes of a validation error", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(422, {
        error: {
          code: "validation_failed",
          message: "Some fields are not valid.",
          fields: [
            { field: "title", rule: "english_only" },
            { field: "required_skills.1", rule: "duplicate" },
            { field: 3, rule: "ignored: not a string path" },
          ],
        },
      }),
    );

    const error = (await apiRequest("/roles").catch((caught: unknown) => caught)) as ApiError;

    expect(error.kind).toBe("validation_failed");
    expect(error.fields).toEqual([
      { field: "title", rule: "english_only" },
      { field: "required_skills.1", rule: "duplicate" },
    ]);
  });

  it.each(["edit_conflict", "role_limit_reached", "not_found"] as const)(
    "maps the %s code to its kind",
    async (code) => {
      fetchMock.mockResolvedValueOnce(jsonResponse(409, { error: { code, message: "x" } }));

      const error = (await apiRequest("/roles").catch((caught: unknown) => caught)) as ApiError;

      expect(error.kind).toBe(code);
      expect(error.fields).toEqual([]);
    },
  );

  it("maps a request that never completed to a network error", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    const error = await apiRequest("/me").catch((caught: unknown) => caught);

    expect((error as ApiError).kind).toBe("network");
    expect((error as ApiError).message).toBe("Something went wrong. Please try again.");
  });

  it("sends a JSON body with its content type", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, {}));

    await apiRequest("/roles", { method: "POST", body: { title: "Data Analyst" } });

    const init = fetchMock.mock.calls[0][1];
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe(JSON.stringify({ title: "Data Analyst" }));
    expect((init?.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
  });

  it("accepts an answer with no content, such as a delete (204)", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

    await expect(apiRequest("/roles/r-1/candidates/c-1", { method: "DELETE" })).resolves.toBeUndefined();
  });
});
