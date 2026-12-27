import { createHash } from 'node:crypto'
import { SessionLucidUserProvider } from '@adonisjs/auth/session'
import type { Secret } from '@adonisjs/core/helpers'
import type User from '#models/user'

/** Changes with the password, without giving anything about it */
const fingerprint = (user: User) =>
  createHash('sha256').update(user.password).digest('hex').slice(0, 32)

const sessionId = (user: User) => `${user.id}.${fingerprint(user)}`

/**
 * The session keeps "id.fingerprint of the password" instead of the id
 * alone: changing or resetting the password logs out every other device.
 * (Sessions live in cookies, so they cannot be deleted from the server.)
 *
 * "Stay logged in" tokens live in the database: they are deleted when the
 * password changes (PasswordReset.consumeAll).
 */
export class PasswordBoundUserProvider extends SessionLucidUserProvider<typeof User> {
  async createUserForGuard(user: User) {
    const guardUser = await super.createUserForGuard(user)
    return { ...guardUser, getId: () => sessionId(user) }
  }

  /** A valid token gives the same identifier as a session ("id.fingerprint") */
  async verifyRememberToken(tokenValue: Secret<string>) {
    const token = await super.verifyRememberToken(tokenValue)
    if (!token) return null
    const found = await super.findById(Number(token.tokenableId))
    if (!found) return null
    return Object.assign(Object.create(Object.getPrototypeOf(token)), token, {
      tokenableId: sessionId(found.getOriginal()),
    }) as typeof token
  }

  async findById(identifier: string | number | BigInt) {
    const value = String(identifier)
    const found = await super.findById(Number(value.split('.')[0]) || 0)
    if (!found || sessionId(found.getOriginal()) !== value) return null
    return this.createUserForGuard(found.getOriginal())
  }
}
