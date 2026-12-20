"use client";

import { useEffect, useState } from "react";
import { checkBackend } from "@/lib/api";

export default function ApiTestPage() {
  const [data, setData] = useState<unknown>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    checkBackend()
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-950 text-white p-6">
      <div className="rounded-2xl border border-slate-700 p-10 text-center">
        <h1 className="text-3xl font-bold mb-6">
          AI News Portal
        </h1>

        {data ? (
          <div className="text-green-400">
            <h2 className="text-xl font-bold">
              Backend Connected!
            </h2>
            <pre>{JSON.stringify(data, null, 2)}</pre>
          </div>
        ) : error ? (
          <p className="text-red-400">{error}</p>
        ) : (
          <p className="text-yellow-400">Connecting...</p>
        )}
      </div>
    </main>
  );
}
