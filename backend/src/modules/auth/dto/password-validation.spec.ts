import { describe, expect, it } from '@jest/globals';
import { validate } from 'class-validator';
import { CreateInternalUserDto } from '../../users/dto/users.dto';
import { ResetPasswordDto } from './auth.dto';

describe('password DTO validation', () => {
  it.each([
    ['reset password', ResetPasswordDto, 'newPassword', { token: 'reset-token' }],
    [
      'internal user',
      CreateInternalUserDto,
      'password',
      { fullName: 'Staff Member', email: 'staff@example.com', role: 'admin' },
    ],
  ])('rejects weak passwords for %s DTOs', async (_label, Dto, property, fields) => {
    const dto = Object.assign(new Dto(), fields, { [property]: 'password' });
    const errors = await validate(dto);

    expect(errors.find((error) => error.property === property)).toBeDefined();
  });

  it.each([
    ['reset password', ResetPasswordDto, 'newPassword', { token: 'reset-token' }],
    [
      'internal user',
      CreateInternalUserDto,
      'password',
      { fullName: 'Staff Member', email: 'staff@example.com', role: 'admin' },
    ],
  ])('accepts a password meeting the policy for %s DTOs', async (_label, Dto, property, fields) => {
    const dto = Object.assign(new Dto(), fields, { [property]: 'StrongPass1' });
    const errors = await validate(dto);

    expect(errors.find((error) => error.property === property)).toBeUndefined();
  });
});
