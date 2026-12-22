// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { notify, successNoticeMs, useNotice } from "../apps/web/src/shared/lib/notify";

describe("app notices", () => {
  afterEach(() => {
    act(() => notify.clear());
    vi.useRealTimers();
  });

  it("lets a success go by itself, and keeps an error until it is dismissed", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useNotice());

    act(() => notify.success("Link copied"));
    expect(result.current?.text).toBe("Link copied");
    act(() => vi.advanceTimersByTime(successNoticeMs));
    expect(result.current).toBeNull();

    act(() => notify.error("Could not save"));
    act(() => vi.advanceTimersByTime(successNoticeMs * 3));
    expect(result.current?.text).toBe("Could not save");
  });

  it("does not let an earlier success's timer close a newer notice", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useNotice());
    act(() => notify.success("First"));
    act(() => vi.advanceTimersByTime(successNoticeMs - 100));
    act(() => notify.error("Then an error"));
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current?.text).toBe("Then an error");
  });
});
