import { useEffect, useState } from "react";
import { api } from "./session.ts";
/** Address other devices can open. "localhost" means nothing to a phone. */
export function useOrigin() {
  const [origin, setOrigin] = useState(location.origin);
  useEffect(() => {
    api<{ publicUrl: string | null; lan: string | null }>("/config")
      .then(({ publicUrl, lan }) => {
        if (publicUrl) setOrigin(publicUrl.replace(/\/$/, ""));
        else if (/^(localhost|127\.)/.test(location.hostname) && lan)
          setOrigin(`${location.protocol}//${lan}:${location.port}`);
      })
      .catch(() => {});
  }, []);
  return origin;
}
