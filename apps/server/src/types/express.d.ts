// Ensure Node/Express types are available to the project and silence early editor errors.
import 'express';
import 'node';

declare global {
  namespace Express {
    interface UserPayload {
      id: string;
      email: string;
    }
    interface Request {
      user?: UserPayload;
    }
  }
}

export {};