import type User from '#models/user'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class UserTransformer extends BaseTransformer<User> {
  toObject() {
    return this.pick(this.resource, [
      'id',
      'username',
      'email',
      'isAdmin',
      // The "notify me at release" buttons show whether the emails are on
      'wishlistAlerts',
      'createdAt',
      'updatedAt',
    ])
  }
}
