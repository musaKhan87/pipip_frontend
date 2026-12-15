import { useEffect, useState } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../config/api";

function isLocalPreviewUrl(value) {
  return (
    typeof value === "string" &&
    (value.startsWith("data:") || value.startsWith("blob:"))
  );
}

/**
 * Renders an image fetched through an authenticated backend proxy endpoint
 * (or session-scoped proxy endpoint), falling back only to local
 * client-side data/blob previews or non-protected asset paths.
 */
export default function AuthenticatedImage({
  endpointPath = null,
  fallbackSrc = null,
  alt = "KYC Document",
  className = "",
  ...imgProps
}) {
  const safeLocalFallback = isLocalPreviewUrl(fallbackSrc) ? fallbackSrc : null;
  const [resolvedSrc, setResolvedSrc] = useState(
    () => safeLocalFallback || (!endpointPath && fallbackSrc ? fallbackSrc : null)
  );

  useEffect(() => {
    if (safeLocalFallback) {
      setResolvedSrc(safeLocalFallback);
      return undefined;
    }

    if (!endpointPath) {
      setResolvedSrc(fallbackSrc || null);
      return undefined;
    }

    let cancelled = false;
    let objectUrl = null;
    const controller = new AbortController();

    axios
      .get(`${API_BASE_URL}${endpointPath}`, {
        responseType: "blob",
        signal: controller.signal,
      })
      .then((res) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(res.data);
        setResolvedSrc(objectUrl);
      })
      .catch(() => {
        if (!cancelled) {
          setResolvedSrc("/placeholder.svg");
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [endpointPath, safeLocalFallback, fallbackSrc]);

  if (!resolvedSrc) {
    return (
      <div
        className={`${className} animate-pulse bg-muted flex items-center justify-center`}
        aria-label={alt}
      />
    );
  }

  return <img src={resolvedSrc} alt={alt} className={className} {...imgProps} />;
}
