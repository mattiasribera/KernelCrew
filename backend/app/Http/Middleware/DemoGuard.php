<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Public demo: visitors share the seeded accounts, so changes that would lock the next visitor
 * out (profile/password edits, deactivating or deleting users) are refused while demo mode is on.
 */
class DemoGuard
{
    /** [method, path pattern] pairs refused in demo mode. */
    private const BLOCKED = [
        ['PUT', 'api/v1/profile'],
        ['POST', 'api/v1/auth/forgot-password'],
        ['POST', 'api/v1/auth/reset-password'],
        ['DELETE', 'api/v1/admin/users/*'],
        ['PATCH', 'api/v1/admin/users/*'],
    ];

    public function handle(Request $request, Closure $next): Response
    {
        if (config('app.demo')) {
            foreach (self::BLOCKED as [$method, $pattern]) {
                if ($request->isMethod($method) && $request->is($pattern)) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Esta acción está deshabilitada en la demo',
                    ], 403);
                }
            }
        }

        return $next($request);
    }
}
