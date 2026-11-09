/*
 * The HTTP statuses the app and its tests name, declared once: a status is imported from here, never written as a
 * number or a local constant (the `http-status` semgrep rule in .semgrep/ enforces it).
 */
export const HTTP_OK = 200;
export const HTTP_CREATED = 201;
export const HTTP_ACCEPTED = 202;
export const HTTP_NO_CONTENT = 204;
/** The last of the 2xx statuses: any from HTTP_OK up to this one says the request succeeded. */
export const HTTP_LAST_SUCCESS = 299;
export const HTTP_BAD_REQUEST = 400;
export const HTTP_UNAUTHORIZED = 401;
export const HTTP_FORBIDDEN = 403;
export const HTTP_NOT_FOUND = 404;
export const HTTP_CONFLICT = 409;
export const HTTP_UNPROCESSABLE = 422;
export const HTTP_UNAVAILABLE = 503;
