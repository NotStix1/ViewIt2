import jwt from 'jsonwebtoken';
import { env } from '../env.js';
// jsonwebtoken types allow expiresIn to be a string like '7d' or a number (seconds)
const DEFAULT_EXPIRES_IN = '7d';
export function signJwt(payload, expiresIn = DEFAULT_EXPIRES_IN) {
    const options = { algorithm: 'HS256', expiresIn: expiresIn };
    return jwt.sign(payload, env.JWT_SECRET, options);
}
export function verifyJwt(token) {
    try {
        const options = { algorithms: ['HS256'] };
        return jwt.verify(token, env.JWT_SECRET, options);
    }
    catch {
        return null;
    }
}
//# sourceMappingURL=jwt.js.map