export type ServiceErrorCode =
  | "validation"
  | "unauthorized"
  | "not_found"
  | "conflict"
  | "invalid_state"
  | "data_layer";

export class ServiceError extends Error {
  readonly code: ServiceErrorCode;

  constructor(code: ServiceErrorCode, message: string) {
    super(message);
    this.name = "ServiceError";
    this.code = code;
  }
}

export function isServiceError(error: unknown): error is ServiceError {
  return error instanceof ServiceError;
}

export function toDataLayerError(error: unknown): ServiceError {
  if (isServiceError(error)) {
    return error;
  }

  return new ServiceError("data_layer", "The data operation could not be completed.");
}

export async function withDataLayerError<T>(operation: Promise<T>): Promise<T> {
  try {
    return await operation;
  } catch (error) {
    throw toDataLayerError(error);
  }
}
