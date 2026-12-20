import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

import { ApiError } from "./api";

export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
) {
  if (error instanceof ApiError) {
    setError("root" as Path<T>, { message: error.message });
    if (error.errors && typeof error.errors === "object") {
      for (const [field, messages] of Object.entries(error.errors)) {
        if (["non_field_errors", "detail"].includes(field)) continue;
        const message = Array.isArray(messages) ? messages[0] : String(messages);
        setError(field as Path<T>, { message });
      }
    }
    return;
  }
  setError("root" as Path<T>, { message: "Something went wrong. Please try again." });
}
