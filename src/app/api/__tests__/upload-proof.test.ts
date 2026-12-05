import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { adminMock, authGetUser, uploadMock, getPublicUrlMock } = vi.hoisted(() => {
  const upload = vi.fn();
  const getPublicUrl = vi.fn();
  const storageFrom = vi.fn(() => ({ upload, getPublicUrl }));
  return {
    authGetUser: vi.fn(),
    uploadMock: upload,
    getPublicUrlMock: getPublicUrl,
    adminMock: { storage: { from: storageFrom } },
  };
});

vi.mock("@/app/utils/server", () => ({
  createClient: async () => ({ auth: { getUser: authGetUser } }),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => adminMock,
}));

import { POST } from "../upload-proof/route";

const SUPABASE_URL = "https://test.supabase.co";
const MAX_FILE_SIZE = 5 * 1024 * 1024;

const JPG = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const GIF = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61];
const WEBP = [0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50];

const makeFile = (bytes: number[], name = "proof.bin", type = "application/octet-stream") =>
  new File([new Uint8Array(bytes)], name, { type });

function makeRequest(file?: File): NextRequest {
  const formData = new FormData();
  if (file) formData.append("file", file);
  return new NextRequest("http://localhost/api/upload-proof", {
    method: "POST",
    body: formData,
  });
}

beforeEach(() => {
  authGetUser.mockReset();
  authGetUser.mockResolvedValue({
    data: { user: { id: "user-1" } },
    error: null,
  });
  uploadMock.mockReset();
  uploadMock.mockResolvedValue({ error: null });
  getPublicUrlMock.mockReset();
  getPublicUrlMock.mockReturnValue({
    data: { publicUrl: "https://cdn.test/proofs/payment-proofs/user-1/proof.png" },
  });
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE_URL);
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role-key");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/upload-proof", () => {
  it("returns 401 when authentication fails", async () => {
    authGetUser.mockResolvedValue({ data: { user: null }, error: { message: "no" } });

    const response = await POST(makeRequest(makeFile(PNG)));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
  });

  it("returns 401 when there is no user", async () => {
    authGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const response = await POST(makeRequest(makeFile(PNG)));

    expect(response.status).toBe(401);
  });

  it("rejects a request without a file", async () => {
    const response = await POST(makeRequest());

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "No file provided" });
  });

  it("rejects an empty file", async () => {
    const response = await POST(makeRequest(makeFile([])));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "File size must be between 1 byte and 5MB",
    });
  });

  it("rejects a file larger than 5 MB", async () => {
    const response = await POST(
      makeRequest(makeFile(new Array(MAX_FILE_SIZE + 1).fill(0))),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "File size must be between 1 byte and 5MB",
    });
  });

  it.each([
    ["JPG", JPG, "jpg", "image/jpeg"],
    ["PNG", PNG, "png", "image/png"],
    ["GIF", GIF, "gif", "image/gif"],
    ["WEBP", WEBP, "webp", "image/webp"],
  ])("accepts a valid %s image", async (_label, bytes, ext, contentType) => {
    const response = await POST(makeRequest(makeFile(bytes, `proof.${ext}`)));

    expect(response.status).toBe(200);
    const body = (await response.json()) as { url: string; path: string };
    expect(body.url).toBe("https://cdn.test/proofs/payment-proofs/user-1/proof.png");
    expect(body.path).toMatch(new RegExp(`^payment-proofs/user-1/[0-9a-f-]+\\.${ext}$`));

    expect(uploadMock).toHaveBeenCalledWith(
      expect.stringMatching(new RegExp(`^payment-proofs/user-1/[0-9a-f-]+\\.${ext}$`)),
      expect.any(Buffer),
      expect.objectContaining({ contentType, cacheControl: "3600", upsert: false }),
    );
  });

  it("rejects a RIFF container that is not WEBP", async () => {
    const riff = [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x58];

    const response = await POST(makeRequest(makeFile(riff)));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "File must be a valid JPG, PNG, GIF, or WEBP image",
    });
  });

  it("rejects unknown file contents", async () => {
    const response = await POST(makeRequest(makeFile([0x00, 0x01, 0x02, 0x03])));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "File must be a valid JPG, PNG, GIF, or WEBP image",
    });
  });

  it("rejects a file too short to contain a signature", async () => {
    const response = await POST(makeRequest(makeFile([0xff, 0xd8])));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "File must be a valid JPG, PNG, GIF, or WEBP image",
    });
  });

  it("rejects a file whose decoded buffer is empty", async () => {
    vi.spyOn(File.prototype, "arrayBuffer").mockResolvedValue(new ArrayBuffer(0));

    const response = await POST(makeRequest(makeFile(PNG)));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid file size" });
  });

  it("rejects a file whose decoded buffer exceeds the size limit", async () => {
    vi.spyOn(File.prototype, "arrayBuffer").mockResolvedValue(
      new ArrayBuffer(MAX_FILE_SIZE + 1),
    );

    const response = await POST(makeRequest(makeFile(PNG)));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid file size" });
  });

  it("returns 500 when the form data error is not an Error instance", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const brokenRequest = {
      formData: () => Promise.reject("malformed body"),
    } as unknown as NextRequest;

    const response = await POST(brokenRequest);

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: "Failed to upload file" });
    expect(consoleError).toHaveBeenCalled();
  });

  it("returns 500 when storage configuration is missing", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await POST(makeRequest(makeFile(PNG)));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: "Server configuration error" });
    expect(consoleError).toHaveBeenCalled();
  });

  it("returns 500 when the storage upload fails", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    uploadMock.mockResolvedValue({ error: { message: "storage down" } });

    const response = await POST(makeRequest(makeFile(PNG)));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: "Upload failed" });
    expect(consoleError).toHaveBeenCalled();
  });

  it("returns 500 when reading the form data throws", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const brokenRequest = {
      formData: () => Promise.reject(new Error("malformed body")),
    } as unknown as NextRequest;

    const response = await POST(brokenRequest);

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: "Failed to upload file" });
    expect(consoleError).toHaveBeenCalled();
  });
});
