import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  ServiceUnavailableException,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { Public } from '../auth/public.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { DiscordService } from '../discord/discord.service';
import {
  ADMIN_SESSION_TTL_MS,
  issueAdminToken,
  verifyAdminCredentials,
} from './admin-credentials';
import { AdminSessionGuard } from './admin-session.guard';
import {
  AdminLoginSchema,
  GiveStrikeSchema,
  ListUsersQuerySchema,
  SetCreatorSchema,
  UpdateUserSchema,
  type AdminLoginInput,
  type GiveStrikeInput,
  type UpdateUserInput,
} from './admin.schemas';
import { AdminService } from './admin.service';
import { UsersService } from '../users/users.service';

// The admin is not a Clerk user, so these routes skip the global Clerk guard.
@Public()
@Controller('admin')
export class AdminAuthController {
  constructor(private readonly discord: DiscordService) {}

  // Tight on purpose: this is the only password the site checks itself.
  @Throttle({ default: { ttl: 15 * 60_000, limit: 5 } })
  @Post('login')
  login(@Body(new ZodValidationPipe(AdminLoginSchema)) body: AdminLoginInput) {
    const secret = process.env.ADMIN_SESSION_SECRET;
    if (!secret) {
      throw new ServiceUnavailableException(
        'El acceso de admin no está configurado.',
      );
    }

    const isValid = verifyAdminCredentials(body.username, body.password, {
      username: process.env.ADMIN_USERNAME,
      passwordHash: process.env.ADMIN_PASSWORD_HASH,
    });
    if (!isValid) {
      throw new UnauthorizedException('Usuario o contraseña incorrectos.');
    }

    this.discord.notifySession(
      '🛡️ Alguien inició sesión en el panel de admin.',
    );
    return {
      token: issueAdminToken(secret),
      expiresAt: new Date(Date.now() + ADMIN_SESSION_TTL_MS),
    };
  }
}

@Public()
@UseGuards(AdminSessionGuard)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly users: UsersService,
    private readonly discord: DiscordService,
  ) {}

  @Get('overview')
  overview() {
    return this.admin.overview();
  }

  @Get('users')
  listUsers(
    @Query(new ZodValidationPipe(ListUsersQuerySchema))
    query: z.infer<typeof ListUsersQuerySchema>,
  ) {
    return this.admin.listUsers(query.search);
  }

  @Get('users/:id/strikes')
  listUserStrikes(@Param('id') id: string) {
    return this.admin.listUserStrikes(id);
  }

  @Post('users/:id/strikes')
  giveStrike(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(GiveStrikeSchema)) body: GiveStrikeInput,
  ) {
    return this.admin.giveStrike(id, body);
  }

  // Only approved creators can open tournaments.
  @Post('users/:id/creator')
  setCreator(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(SetCreatorSchema))
    body: z.infer<typeof SetCreatorSchema>,
  ) {
    return this.admin.setCreator(id, body.approved);
  }

  @Patch('users/:id')
  updateUser(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdateUserSchema)) body: UpdateUserInput,
  ) {
    return this.admin.updateUser(id, body);
  }

  // Everything goes with them: accounts, teams, tournaments and their Clerk login.
  @Delete('users/:id')
  async deleteUser(@Param('id') id: string) {
    const name = await this.admin.userName(id);
    await this.users.remove(id);
    this.discord.notifySession(`🗑️ El admin borró al usuario **${name}**.`);
    return { ok: true };
  }

  @Post('strikes/:id/revoke')
  revokeStrike(@Param('id') id: string) {
    return this.admin.revokeStrike(id);
  }
}
