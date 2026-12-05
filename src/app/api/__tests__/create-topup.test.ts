import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createQueryMock } from "@/test-utils/queryMock";

const { adminMock, authGetUser } = vi.hoisted(() => ({
  adminMock: { from: vi.fn() },
  authGetUser: vi.fn(),
}));

vi.mock("@/app/utils/server", () => ({
  createClient: async () => ({ auth: { getUser: authGetUser } }),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => adminMock,
}));

import { POST } from "../create-topup/route";

const SUPABASE_URL = "https://test.supabase.co";
const PROOF_PREFIX = `${SUPABASE_URL}/storage/v1/object/public/proofs/`;

const validBody = {
  idProduct: 10,
  idGame: "12345678",
  amount: 100,
  paymentMethod: "QRIS",
  paymentProofUrl: undefined as unknown,
};

interface AdminResults {
  product?: { data: unknown; error: unknown };
  method?: { data: unknown; error: unknown };
  insert?: { data: unknown; error: unknown };
}

function mockAdmin({
  product = { data: { amount: ["100", "250"], price: [10000, 25000] }, error: null },
  method = { data: { idPaymentMethod: 1 }, error: null },
  insert = { data: { idTopup: 42 }, error: null },
}: AdminResults = {}) {
  adminMock.from.mockImplementation((table: string) => {
    if (table === "Products") return createQueryMock(product);
    if (table === "PaymentMethodDetail") return createQueryMock(method);
    if (table === "topup") return createQueryMock(insert);
    return createQueryMock({ data: null, error: null });
  });
}

function makeRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/create-topup", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const post = (body: unknown) => POST(makeRequest(body));

beforeEach(() => {
  adminMock.from.mockReset();
  authGetUser.mockReset();
  authGetUser.mockResolvedValue({
    data: { user: { id: "user-1" } },
    error: null,
  });
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE_URL);
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role-key");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/create-topup", () => {
  it("returns 401 when authentication errors", async () => {
    authGetUser.mockResolvedValue({ data: { user: null }, error: { message: "bad" } });

    const response = await post(validBody);

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
  });

  it("returns 401 when there is no authenticated user", async () => {
    authGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const response = await post(validBody);

    expect(response.status).toBe(401);
  });

  it("rejects a non-numeric product id", async () => {
    const response = await post({ ...validBody, idProduct: "abc" });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid product" });
  });

  it("rejects a non-positive product id", async () => {
    const response = await post({ ...validBody, idProduct: 0 });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid product" });
  });

  it("rejects a blank game id", async () => {
    const response = await post({ ...validBody, idGame: "   " });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid game ID" });
  });

  it("rejects a game id longer than 100 characters", async () => {
    const response = await post({ ...validBody, idGame: "a".repeat(101) });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid game ID" });
  });

  it("rejects a non-string game id", async () => {
    const response = await post({ ...validBody, idGame: 12345 });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid game ID" });
  });

  it("rejects a non-numeric amount", async () => {
    const response = await post({ ...validBody, amount: "abc" });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid amount" });
  });

  it("rejects a blank payment method", async () => {
    const response = await post({ ...validBody, paymentMethod: "" });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid payment method" });
  });

  it("rejects a payment method longer than 100 characters", async () => {
    const response = await post({ ...validBody, paymentMethod: "a".repeat(101) });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid payment method" });
  });

  it("returns 500 when the Supabase server configuration is missing", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await post(validBody);

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: "Server configuration error" });
    expect(consoleError).toHaveBeenCalled();
  });

  it("returns 400 when the product is not found", async () => {
    mockAdmin({ product: { data: null, error: { message: "not found" } } });

    const response = await post(validBody);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Product not found" });
  });

  it("returns 400 when the amount is not offered by the product", async () => {
    mockAdmin();

    const response = await post({ ...validBody, amount: 999 });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid topup amount for this product",
    });
  });

  it("returns 400 when the resolved server price is invalid", async () => {
    mockAdmin({
      product: { data: { amount: ["100"], price: [-5000] }, error: null },
    });

    const response = await post(validBody);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid product price" });
  });

  it("returns 400 when the payment method does not exist", async () => {
    mockAdmin({ method: { data: null, error: null } });

    const response = await post(validBody);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid payment method" });
  });

  it("returns 400 when the payment method lookup errors", async () => {
    mockAdmin({ method: { data: null, error: { message: "query failed" } } });

    const response = await post(validBody);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid payment method" });
  });

  it("rejects a payment proof URL outside the proofs bucket", async () => {
    mockAdmin();

    const response = await post({
      ...validBody,
      paymentProofUrl: "https://evil.example/proof.png",
    });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid payment proof URL",
    });
  });

  it("rejects a non-string payment proof URL", async () => {
    mockAdmin();

    const response = await post({ ...validBody, paymentProofUrl: 123 });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid payment proof URL",
    });
  });

  it("creates a topup without a proof URL", async () => {
    mockAdmin();

    const response = await post({ ...validBody, paymentProofUrl: "" });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ success: true, idTopup: 42 });
  });

  it("creates a topup with a valid proof URL", async () => {
    mockAdmin();

    const response = await post({
      ...validBody,
      paymentProofUrl: `${PROOF_PREFIX}payment-proofs/user-1/proof.png`,
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ success: true, idTopup: 42 });
  });

  it("returns 500 when the insert fails", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    mockAdmin({ insert: { data: null, error: { message: "db down" } } });

    const response = await post(validBody);

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Failed to create topup record",
    });
    expect(consoleError).toHaveBeenCalled();
  });

  it("returns 500 on an unexpected error", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    authGetUser.mockRejectedValue(new Error("auth down"));

    const response = await post(validBody);

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Failed to create topup",
    });
    expect(consoleError).toHaveBeenCalled();
  });

  it("returns 500 when the thrown value is not an Error instance", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    authGetUser.mockRejectedValue("auth down");

    const response = await post(validBody);

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Failed to create topup",
    });
    expect(consoleError).toHaveBeenCalled();
  });

  it("treats a JSON null body as missing fields and rejects the product", async () => {
    const response = await post("null");

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid product" });
  });

  it("treats non-array product amounts and prices as empty", async () => {
    mockAdmin({
      product: { data: { amount: null, price: null }, error: null },
    });

    const response = await post(validBody);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid topup amount for this product",
    });
  });
});
