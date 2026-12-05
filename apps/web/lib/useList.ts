"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";

export function useList<T>(path: string) {
  const [data, setData] = useState<T[]>([]);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setError(null);
      setData(await api<T[]>(path));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    }
  }, [path]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, error, reload, setData };
}
