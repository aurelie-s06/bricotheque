import { createHash } from 'node:crypto'
import limiter from '@adonisjs/limiter/services/main'
import User from '#models/user'

/** Failed logins accepted per address and IP, then per address from anywhere */
const FAILURES_PER_IP = 5
const FAILURES_PER_ACCOUNT = 30
/** Account emails (confirmation, reset…) one address can receive per hour */
const EMAILS_PER_HOUR = 5

/** Hashed: the keys stay short (255 characters in the database) and private */
const keyOf = (email: string) => createHash('sha256').update(email.toLowerCase()).digest('hex')

const perIp = () =>
  limiter.use({ requests: FAILURES_PER_IP, duration: '15 mins', blockDuration: '15 mins' })
const perAccount = () =>
  limiter.use({ requests: FAILURES_PER_ACCOUNT, duration: '1 hour', blockDuration: '15 mins' })
const emails = () => limiter.use({ requests: EMAILS_PER_HOUR, duration: '1 hour' })

/**
 * Limits tied to an account address. An IP address can be changed or
 * forged, so a limit per IP alone does not stop someone determined.
 */
export default class AccountLimits {
  /**
   * Checks the password. Only failures count. Returns the user, or the
   * number of seconds to wait; throws when the password is wrong.
   */
  static async verifyCredentials(
    ip: string,
    email: string,
    password: string
  ): Promise<{ user: User } | { waitSeconds: number }> {
    const key = keyOf(email)
    // The account limit must be the inner one: penalize() resets its own
    // counter when the callback does not throw, even if it was throttled.
    const [ipError, result] = await perIp().penalize(`login_${ip}_${key}`, () =>
      perAccount().penalize(`login_account_${key}`, () => User.verifyCredentials(email, password))
    )
    if (ipError) return { waitSeconds: ipError.response.availableIn }
    const [accountError, user] = result
    if (accountError) return { waitSeconds: accountError.response.availableIn }
    return { user }
  }

  /** After a password reset by email: the owner can log in right away */
  static async clearLogin(email: string) {
    await perAccount().delete(`login_account_${keyOf(email)}`)
  }

  /**
   * Sends an account email unless the address already got too many. Says
   * nothing to the visitor, so the answer does not reveal who has an account.
   */
  static async sendEmail(email: string, send: () => Promise<unknown>) {
    await emails().attempt(`account_email_${keyOf(email)}`, send)
  }
}
