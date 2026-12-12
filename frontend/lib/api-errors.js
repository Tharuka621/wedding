export function apiErrorResponse(route, error, message, status = 500) {
    console.error(`[api ${route}]`, error);
    return Response.json({ error: message }, { status });
}
