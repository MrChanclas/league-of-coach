import { Controller, Get, Req } from '@nestjs/common';
import { AuthzService } from '../auth/authz.service';
import type { AuthenticatedRequest } from '../auth/clerk-auth.guard';
import { ModerationService } from './moderation.service';

@Controller('moderation')
export class ModerationController {
  constructor(
    private readonly authz: AuthzService,
    private readonly moderation: ModerationService,
  ) {}

  /** The signed-in user's own strikes, for the alert shown on every tab. */
  @Get('standing')
  async standing(@Req() request: AuthenticatedRequest) {
    return this.moderation.getStanding(
      await this.authz.resolveUserId(request.clerkUserId),
    );
  }
}
