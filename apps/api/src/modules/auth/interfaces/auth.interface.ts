import { UserRole } from '@prisma/client';
export { UserRole };
// ==============================================================
// Auth Interfaces & Types
// ==============================================================



// 1. JWT Payload Interface
export interface JwtPayload {
  sub: string;           // User ID
  phone: string;
  role: UserRole;
  branchId?: string;     // Optional, for staff
  iat?: number;          // Issued at
  exp?: number;          // Expiration time
}

// 2. Auth Context (Injected into Request by AuthGuard)
export interface AuthUser {
  id: string;
  phone: string;
  role: UserRole;
  branchId?: string;
}

// 3. Login / Verification Response Interface
export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    name: string;
    phone: string;
    email?: string;
    role: UserRole;
    branchId?: string;
  };
}

// 4. Request OTP Response (e.g. for debug/dev mode to return OTP, strictly hidden in prod)
export interface RequestOtpResponse {
  message: string;
  expiresIn: number; // seconds
  // otp: string; // ONLY IN DEV ENVIRONMENT
}
