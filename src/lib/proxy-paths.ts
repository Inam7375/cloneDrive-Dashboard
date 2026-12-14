/**
 * The API paths the browser may reach through this site: staff sign-in, staff screens, tracking links.
 * Everything else (the mobile app's API) stays off this origin.
 */
export const isForwardable = (path: string) =>
  /^(staff\/auth\/(otp\/request|sign-in|enroll|mfa|sign-out|me)|admin\/[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*|track\/[A-Za-z0-9_-]{20,100})$/.test(path);
