import * as React from "react";
import { Loader2 } from "lucide-react";
import { Button } from "./button";
import { cn } from "../../lib/util";

const LoadingButton = React.forwardRef(
  (
    {
      loading = false,
      loadingText,
      disabled = false,
      children,
      className,
      ...props
    },
    ref
  ) => {
    return (
      <Button
        ref={ref}
        disabled={loading || disabled}
        aria-busy={loading || undefined}
        className={cn(className)}
        {...props}
      >
        {loading ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>{loadingText || children}</span>
          </>
        ) : (
          children
        )}
      </Button>
    );
  }
);

LoadingButton.displayName = "LoadingButton";

export { LoadingButton };
