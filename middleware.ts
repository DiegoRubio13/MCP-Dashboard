import { NextRequest, NextResponse } from 'next/server';
import { AuthService } from '@/lib/auth';

// Rate limiting store (in production, use Redis or similar)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Apply rate limiting to API routes
  if (pathname.startsWith('/api/')) {
    const rateLimitResult = checkRateLimit(request);
    if (!rateLimitResult.allowed) {
      return new NextResponse(
        JSON.stringify({ 
          error: 'Too many requests', 
          retryAfter: rateLimitResult.retryAfter 
        }),
        { 
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': rateLimitResult.retryAfter.toString()
          }
        }
      );
    }
  }

  // Apply authentication to protected API routes
  if (pathname.startsWith('/api/') && shouldProtectRoute(pathname)) {
    const authResult = checkAuth(request);
    if (!authResult.authenticated) {
      return new NextResponse(
        JSON.stringify({ error: authResult.error }),
        { 
          status: authResult.status,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }

    // Add user info to headers for API routes
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-user-id', authResult.user!.userId);
    requestHeaders.set('x-user-email', authResult.user!.email);
    requestHeaders.set('x-user-role', authResult.user!.role);

    return NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
  }

  return NextResponse.next();
}

function checkRateLimit(request: NextRequest): { allowed: boolean; retryAfter: number } {
  const ip = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown';
  const now = Date.now();
  const windowMs = 60 * 1000; // 1 minute
  const maxRequests = 100; // requests per window

  const key = `${ip}:${Math.floor(now / windowMs)}`;
  const current = rateLimitStore.get(key) || { count: 0, resetTime: now + windowMs };

  if (current.count >= maxRequests && now < current.resetTime) {
    return { 
      allowed: false, 
      retryAfter: Math.ceil((current.resetTime - now) / 1000) 
    };
  }

  rateLimitStore.set(key, { 
    count: current.count + 1, 
    resetTime: current.resetTime 
  });

  // Cleanup old entries
  setTimeout(() => {
    for (const [key, value] of rateLimitStore.entries()) {
      if (now > value.resetTime) {
        rateLimitStore.delete(key);
      }
    }
  }, windowMs);

  return { allowed: true, retryAfter: 0 };
}

function shouldProtectRoute(pathname: string): boolean {
  const protectedRoutes = [
    '/api/dashboard',
    '/api/user',
    '/api/admin'
  ];

  const publicRoutes = [
    '/api/chat', // Allow public access to chat for demo
    '/api/chat-simple', // Simple chat endpoint
    '/api/chat-logs', // Chat with real Firebase data
    '/api/dashboard', // Allow public access to dashboard for demo
    '/api/auth/login',
    '/api/auth/register',
    '/api/health',
    '/api/seed',
    '/api/query',
    '/api/dashboard-direct',
    '/api/firebase-data' // Check existing Firebase data
  ];

  // Check if route is explicitly public
  if (publicRoutes.some(route => pathname.startsWith(route))) {
    return false;
  }

  // Check if route should be protected
  return protectedRoutes.some(route => pathname.startsWith(route));
}

function checkAuth(request: NextRequest): {
  authenticated: boolean;
  user?: any;
  error?: string;
  status: number;
} {
  const authHeader = request.headers.get('authorization');
  const token = AuthService.extractTokenFromHeader(authHeader);

  if (!token) {
    return {
      authenticated: false,
      error: 'Authorization token required',
      status: 401
    };
  }

  const payload = AuthService.verifyToken(token);
  if (!payload) {
    return {
      authenticated: false,
      error: 'Invalid or expired token',
      status: 401
    };
  }

  return {
    authenticated: true,
    user: payload,
    status: 200
  };
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files
     */
    '/((?!_next/static|_next/image|favicon.ico|public).*)',
  ],
};