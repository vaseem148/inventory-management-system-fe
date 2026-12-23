// The session lives in the browser (an access token in memory, a refresh cookie for /api/auth only), so pages
// render there. The server still sends the HTML shell with the right lang and dir, and runs the /api proxy.
export const ssr = false
export const prerender = false
