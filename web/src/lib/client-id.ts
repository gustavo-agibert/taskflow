// Identifies this browser tab (per page load). Sent with every request as
// X-Client-Id; the API stamps it on the live events a request causes, so
// this tab can skip its own echoes (see LiveSync). Not a secret, and the
// API trusts it for nothing else.
export const CLIENT_ID = crypto.randomUUID()
