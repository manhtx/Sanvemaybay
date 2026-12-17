import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PublicClientError as RealPublicClientError } from "../lib/clientDiagnostics";

const LOCAL_STORAGE_WATCHES_KEY = "farely_local_watches_v1";

function createMemoryStorage(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem: vi.fn((key: string) => store.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      store.set(key, String(value));
    }),
    removeItem: vi.fn((key: string) => {
      store.delete(key);
    }),
    clear: vi.fn(() => {
      store.clear();
    }),
    key: vi.fn((index: number) => Array.from(store.keys())[index] ?? null),
    get length() {
      return store.size;
    },
  };
}

interface MockSupabase {
  auth: {
    getSession: ReturnType<typeof vi.fn>;
  };
  from: ReturnType<typeof vi.fn>;
  functions: {
    invoke: ReturnType<typeof vi.fn>;
  };
}

function createMockSupabase(): MockSupabase {
  return {
    auth: {
      getSession: vi.fn(),
    },
    from: vi.fn(),
    functions: {
      invoke: vi.fn(),
    },
  };
}

async function loadDataModules(options: {
  isSupabaseConfigured: boolean;
  supabase?: MockSupabase;
}) {
  vi.resetModules();
  const mockSupabase = options.supabase ?? createMockSupabase();
  const reportClientIssue = vi.fn();

  vi.doMock("../lib/supabase", () => ({
    isSupabaseConfigured: options.isSupabaseConfigured,
    supabase: mockSupabase,
  }));

  vi.doMock("../lib/clientDiagnostics", () => ({
    PublicClientError: RealPublicClientError,
    reportClientIssue,
  }));

  const [watchApi, alertApi, routeApi] = await Promise.all([
    import("./watchApi"),
    import("./alertApi"),
    import("./routeApi"),
  ]);

  return {
    watchApi,
    alertApi,
    routeApi,
    mockSupabase,
    reportClientIssue,
  };
}

describe("watchApi", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", createMemoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("recovers gracefully from corrupt localStorage JSON in getWatches", async () => {
    vi.stubGlobal(
      "localStorage",
      createMemoryStorage({
        [LOCAL_STORAGE_WATCHES_KEY]: "{not-valid-json",
      }),
    );

    const { watchApi, mockSupabase } = await loadDataModules({
      isSupabaseConfigured: false,
    });

    const watches = await watchApi.getWatches();
    expect(watches).toEqual([]);
    expect(mockSupabase.auth.getSession).not.toHaveBeenCalled();
  });

  it("falls back to localStorage watches when Supabase is unconfigured", async () => {
    const localWatch = {
      id: "local-1",
      originCode: "HAN",
      originName: "Hà Nội",
      destinationCode: "BKK",
      destinationName: "Bangkok",
      status: "monitoring",
      frequency: "instant",
      email: "traveler@example.com",
      channel: "email",
      createdAt: "2026-08-01T00:00:00.000Z",
      updatedAt: "2026-08-01T00:00:00.000Z",
    };

    vi.stubGlobal(
      "localStorage",
      createMemoryStorage({
        [LOCAL_STORAGE_WATCHES_KEY]: JSON.stringify([localWatch]),
      }),
    );

    const { watchApi, mockSupabase } = await loadDataModules({
      isSupabaseConfigured: false,
    });

    const watches = await watchApi.getWatches();
    expect(watches).toEqual([localWatch]);
    expect(mockSupabase.auth.getSession).not.toHaveBeenCalled();
  });

  it("creates and persists a local watch when Supabase is unconfigured", async () => {
    const storage = createMemoryStorage();
    vi.stubGlobal("localStorage", storage);

    const { watchApi, mockSupabase } = await loadDataModules({
      isSupabaseConfigured: false,
    });

    const result = await watchApi.createWatch({
      originCode: "SGN",
      originName: "TP.HCM",
      destinationCode: "TYO",
      destinationName: "Tokyo",
      targetPrice: 6_500_000,
      email: "traveler@example.com",
    });

    expect(result.success).toBe(true);
    expect(result.watchId).toBeTruthy();
    expect(mockSupabase.auth.getSession).not.toHaveBeenCalled();

    const saved = JSON.parse(storage.getItem(LOCAL_STORAGE_WATCHES_KEY) || "[]");
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      id: result.watchId,
      originCode: "SGN",
      destinationCode: "TYO",
      targetPrice: 6_500_000,
      status: "monitoring",
    });
  });

  it("marks watch as sync_failed and saves locally when authenticated insert fails", async () => {
    const storage = createMemoryStorage();
    vi.stubGlobal("localStorage", storage);

    const mockSupabase = createMockSupabase();
    mockSupabase.auth.getSession.mockResolvedValue({
      data: { session: { user: { id: "user-123", email: "user@example.com" } } },
    });
    const insertMock = vi.fn().mockResolvedValue({
      error: { message: "db insert failed" },
    });
    mockSupabase.from.mockReturnValue({ insert: insertMock });

    const { watchApi, reportClientIssue } = await loadDataModules({
      isSupabaseConfigured: true,
      supabase: mockSupabase,
    });

    const result = await watchApi.createWatch({
      originCode: "HAN",
      originName: "Hà Nội",
      destinationCode: "SIN",
      destinationName: "Singapore",
      targetPrice: 3_200_000,
      email: "user@example.com",
    });

    expect(result).toMatchObject({
      success: false,
      error: "Không thể kích hoạt theo dõi trên máy chủ.",
    });
    expect(result.watchId).toBeTruthy();
    expect(reportClientIssue).toHaveBeenCalledWith("watch_activation_failed");

    const saved = JSON.parse(storage.getItem(LOCAL_STORAGE_WATCHES_KEY) || "[]");
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      id: result.watchId,
      status: "sync_failed",
    });
  });

  it("marks watch as sync_failed when anonymous Turnstile setup fails", async () => {
    const storage = createMemoryStorage();
    vi.stubGlobal("localStorage", storage);

    const mockSupabase = createMockSupabase();
    mockSupabase.auth.getSession.mockResolvedValue({
      data: { session: null },
    });
    mockSupabase.functions.invoke.mockResolvedValue({
      data: { success: false },
      error: null,
    });

    const { watchApi, reportClientIssue } = await loadDataModules({
      isSupabaseConfigured: true,
      supabase: mockSupabase,
    });

    const result = await watchApi.createWatch({
      originCode: "HAN",
      originName: "Hà Nội",
      destinationCode: "BKK",
      destinationName: "Bangkok",
      targetPrice: 2_500_000,
      email: "anon@example.com",
      turnstileToken: "bad-token",
    });

    expect(result).toMatchObject({
      success: false,
      error: "Xác thực bảo vệ không thành công.",
    });
    expect(mockSupabase.functions.invoke).toHaveBeenCalledWith(
      "setup-alert",
      expect.objectContaining({
        body: expect.objectContaining({
          turnstile_token: "bad-token",
        }),
      }),
    );
    expect(reportClientIssue).toHaveBeenCalledWith("watch_anonymous_activation_failed");

    const saved = JSON.parse(storage.getItem(LOCAL_STORAGE_WATCHES_KEY) || "[]");
    expect(saved).toHaveLength(1);
    expect(saved[0].status).toBe("sync_failed");
  });

  it("deduplicates remote and local watches by id while preserving unique local watches", async () => {
    const localWatches = [
      {
        id: "shared-id",
        originCode: "HAN",
        originName: "Hà Nội",
        destinationCode: "BKK",
        destinationName: "Local Duplicate",
        status: "monitoring",
        frequency: "instant",
        email: "user@example.com",
        channel: "email",
        createdAt: "2026-08-01T00:00:00.000Z",
        updatedAt: "2026-08-01T00:00:00.000Z",
      },
      {
        id: "local-only-id",
        originCode: "DAD",
        originName: "Đà Nẵng",
        destinationCode: "ICN",
        destinationName: "Seoul",
        status: "sync_failed",
        frequency: "daily",
        email: "user@example.com",
        channel: "email",
        createdAt: "2026-08-02T00:00:00.000Z",
        updatedAt: "2026-08-02T00:00:00.000Z",
      },
    ];

    vi.stubGlobal(
      "localStorage",
      createMemoryStorage({
        [LOCAL_STORAGE_WATCHES_KEY]: JSON.stringify(localWatches),
      }),
    );

    const mockSupabase = createMockSupabase();
    mockSupabase.auth.getSession.mockResolvedValue({
      data: { session: { user: { id: "user-123", email: "user@example.com" } } },
    });

    const orderMock = vi.fn().mockResolvedValue({
      data: [
        {
          id: "shared-id",
          user_id: "user-123",
          origin_code: "HAN",
          destination: "Bangkok Remote",
          destination_code: "BKK",
          target_price: 2_100_000,
          latest_price: 2_000_000,
          status: "active",
          frequency: "instant",
          email: "user@example.com",
          notify_telegram: false,
          created_at: "2026-08-01T00:00:00.000Z",
          updated_at: "2026-08-03T00:00:00.000Z",
        },
      ],
      error: null,
    });
    const eqMock = vi.fn().mockReturnValue({ order: orderMock });
    const selectMock = vi.fn().mockReturnValue({ eq: eqMock });
    mockSupabase.from.mockReturnValue({ select: selectMock });

    const { watchApi } = await loadDataModules({
      isSupabaseConfigured: true,
      supabase: mockSupabase,
    });

    const merged = await watchApi.getWatches();
    expect(merged).toHaveLength(2);
    expect(merged.map((w) => w.id)).toEqual(["shared-id", "local-only-id"]);
    expect(merged[0].destinationName).toBe("Bangkok Remote");
    expect(merged[0].status).toBe("matched");
    expect(merged[1].destinationName).toBe("Seoul");
  });

  it("falls back to local watches and reports issue when remote watch fetch returns error", async () => {
    const localWatch = {
      id: "local-fallback",
      originCode: "HAN",
      originName: "Hà Nội",
      destinationCode: "BKK",
      destinationName: "Bangkok",
      status: "monitoring",
      frequency: "instant",
      email: "user@example.com",
      channel: "email",
      createdAt: "2026-08-01T00:00:00.000Z",
      updatedAt: "2026-08-01T00:00:00.000Z",
    };

    vi.stubGlobal(
      "localStorage",
      createMemoryStorage({
        [LOCAL_STORAGE_WATCHES_KEY]: JSON.stringify([localWatch]),
      }),
    );

    const mockSupabase = createMockSupabase();
    mockSupabase.auth.getSession.mockResolvedValue({
      data: { session: { user: { id: "user-123", email: "user@example.com" } } },
    });
    const orderMock = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "remote query failed" },
    });
    const eqMock = vi.fn().mockReturnValue({ order: orderMock });
    const selectMock = vi.fn().mockReturnValue({ eq: eqMock });
    mockSupabase.from.mockReturnValue({ select: selectMock });

    const { watchApi, reportClientIssue } = await loadDataModules({
      isSupabaseConfigured: true,
      supabase: mockSupabase,
    });

    const watches = await watchApi.getWatches();
    expect(watches).toEqual([localWatch]);
    expect(reportClientIssue).toHaveBeenCalledWith("watch_fetch_remote_failed");
  });
});

describe("alertApi", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  const sampleAlert = {
    destination: "Bangkok",
    destination_code: "BKK",
    origin_code: "HAN",
    budget: 2_500_000,
    notify_telegram: false,
    notify_email: true,
    email: "traveler@example.com",
    channel: "email",
  };

  it("throws PublicClientError('alert_service_unconfigured') when Supabase is unconfigured", async () => {
    const { alertApi } = await loadDataModules({
      isSupabaseConfigured: false,
    });

    await expect(alertApi.createAlerts([sampleAlert], "token-123")).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof RealPublicClientError && err.code === "alert_service_unconfigured",
    );

    await expect(
      alertApi.manageAlert("confirm", { token: "abc" }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof RealPublicClientError && err.code === "alert_service_unconfigured",
    );
  });

  it("throws PublicClientError('alert_create_failed') and reports transport failure on invoke error", async () => {
    const mockSupabase = createMockSupabase();
    mockSupabase.functions.invoke.mockResolvedValue({
      data: null,
      error: { message: "network timeout" },
    });

    const { alertApi, reportClientIssue } = await loadDataModules({
      isSupabaseConfigured: true,
      supabase: mockSupabase,
    });

    await expect(alertApi.createAlerts([sampleAlert], "token-123")).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof RealPublicClientError && err.code === "alert_create_failed",
    );
    expect(reportClientIssue).toHaveBeenCalledWith("alert_create_transport_failed");
  });

  it("throws PublicClientError('alert_create_rejected') when setup-alert returns success=false", async () => {
    const mockSupabase = createMockSupabase();
    mockSupabase.functions.invoke.mockResolvedValue({
      data: { success: false, message: "invalid payload" },
      error: null,
    });

    const { alertApi, reportClientIssue } = await loadDataModules({
      isSupabaseConfigured: true,
      supabase: mockSupabase,
    });

    await expect(alertApi.createAlerts([sampleAlert], "token-123")).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof RealPublicClientError && err.code === "alert_create_rejected",
    );
    expect(reportClientIssue).toHaveBeenCalledWith("alert_create_rejected");
  });

  it("returns data when createAlerts succeeds", async () => {
    const mockSupabase = createMockSupabase();
    mockSupabase.functions.invoke.mockResolvedValue({
      data: { success: true, alert_ids: ["alert-1"] },
      error: null,
    });

    const { alertApi, reportClientIssue } = await loadDataModules({
      isSupabaseConfigured: true,
      supabase: mockSupabase,
    });

    const result = await alertApi.createAlerts([sampleAlert], "token-123");
    expect(result).toEqual({ success: true, alert_ids: ["alert-1"] });
    expect(reportClientIssue).not.toHaveBeenCalled();
  });

  it("throws PublicClientError('alert_manage_failed') on manageAlert transport error and success=false", async () => {
    const mockSupabase = createMockSupabase();
    mockSupabase.functions.invoke
      .mockResolvedValueOnce({
        data: null,
        error: { message: "edge function unreachable" },
      })
      .mockResolvedValueOnce({
        data: { success: false },
        error: null,
      });

    const { alertApi, reportClientIssue } = await loadDataModules({
      isSupabaseConfigured: true,
      supabase: mockSupabase,
    });

    await expect(
      alertApi.manageAlert("confirm", { token: "tok-1" }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof RealPublicClientError && err.code === "alert_manage_failed",
    );
    expect(reportClientIssue).toHaveBeenCalledWith("alert_manage_transport_failed");

    await expect(
      alertApi.manageAlert("unsubscribe", { alert_id: "a-1", signature: "sig-1" }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof RealPublicClientError && err.code === "alert_manage_failed",
    );
    expect(reportClientIssue).toHaveBeenCalledWith("alert_manage_rejected");
  });

  it("returns data when manageAlert succeeds", async () => {
    const mockSupabase = createMockSupabase();
    mockSupabase.functions.invoke.mockResolvedValue({
      data: { success: true, status: "confirmed" },
      error: null,
    });

    const { alertApi } = await loadDataModules({
      isSupabaseConfigured: true,
      supabase: mockSupabase,
    });

    const result = await alertApi.manageAlert("confirm", { token: "tok-ok" });
    expect(result).toEqual({ success: true, status: "confirmed" });
    expect(mockSupabase.functions.invoke).toHaveBeenCalledWith("manage-alert", {
      body: { action: "confirm", token: "tok-ok" },
    });
  });
});

describe("routeApi", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("returns empty array when Supabase is unconfigured", async () => {
    const { routeApi, mockSupabase } = await loadDataModules({
      isSupabaseConfigured: false,
    });

    const routes = await routeApi.getTrackedRoutes();
    expect(routes).toEqual([]);
    expect(mockSupabase.from).not.toHaveBeenCalled();
  });

  it("reports tracked_routes_unavailable and returns empty array on query error", async () => {
    const mockSupabase = createMockSupabase();
    const orderSecondMock = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "permission denied" },
    });
    const orderFirstMock = vi.fn().mockReturnValue({ order: orderSecondMock });
    const eqMock = vi.fn().mockReturnValue({ order: orderFirstMock });
    const selectMock = vi.fn().mockReturnValue({ eq: eqMock });
    mockSupabase.from.mockReturnValue({ select: selectMock });

    const { routeApi, reportClientIssue } = await loadDataModules({
      isSupabaseConfigured: true,
      supabase: mockSupabase,
    });

    const routes = await routeApi.getTrackedRoutes();
    expect(routes).toEqual([]);
    expect(reportClientIssue).toHaveBeenCalledWith("tracked_routes_unavailable");
  });

  it("maps tracked_routes rows to TrackedRoute objects", async () => {
    const mockSupabase = createMockSupabase();
    const orderSecondMock = vi.fn().mockResolvedValue({
      data: [
        {
          id: "route-1",
          origin_code: "HAN",
          origin_name: "Hà Nội",
          destination_code: "BKK",
          destination_name: "Bangkok",
          country: "Thái Lan",
          region: "asia",
        },
        {
          id: "route-2",
          origin_code: "SGN",
          origin_name: "TP.HCM",
          destination_code: "DAD",
          destination_name: "Đà Nẵng",
          country: "Việt Nam",
          region: "domestic",
        },
      ],
      error: null,
    });
    const orderFirstMock = vi.fn().mockReturnValue({ order: orderSecondMock });
    const eqMock = vi.fn().mockReturnValue({ order: orderFirstMock });
    const selectMock = vi.fn().mockReturnValue({ eq: eqMock });
    mockSupabase.from.mockReturnValue({ select: selectMock });

    const { routeApi, reportClientIssue } = await loadDataModules({
      isSupabaseConfigured: true,
      supabase: mockSupabase,
    });

    const routes = await routeApi.getTrackedRoutes();
    expect(routes).toEqual([
      {
        id: "route-1",
        originCode: "HAN",
        originName: "Hà Nội",
        destinationCode: "BKK",
        destinationName: "Bangkok",
        country: "Thái Lan",
        region: "asia",
      },
      {
        id: "route-2",
        originCode: "SGN",
        originName: "TP.HCM",
        destinationCode: "DAD",
        destinationName: "Đà Nẵng",
        country: "Việt Nam",
        region: "domestic",
      },
    ]);
    expect(mockSupabase.from).toHaveBeenCalledWith("tracked_routes");
    expect(eqMock).toHaveBeenCalledWith("enabled", true);
    expect(reportClientIssue).not.toHaveBeenCalled();
  });
});
