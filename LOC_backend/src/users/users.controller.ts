import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Put,
  Req,
} from '@nestjs/common';
import { z } from 'zod';
import type { CreateUserDto } from './dto/create-user.dto';
import { CreateUserSchema } from './dto/create-user.dto';
import type { ResolveMeDto } from './dto/resolve-me.dto';
import { ResolveMeSchema } from './dto/resolve-me.dto';
import type { UpdateUserDto } from './dto/update-user.dto';
import { UpdateUserSchema } from './dto/update-user.dto';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { UsersService } from './users.service';
import {
  ACCOUNT_PURPOSES,
  AccountPurposeService,
} from './account-purpose.service';
import { AuthzService } from '../auth/authz.service';
import type { AuthenticatedRequest } from '../auth/clerk-auth.guard';

const SetPurposeSchema = z.object({ purpose: z.enum(ACCOUNT_PURPOSES) });

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly accountPurpose: AccountPurposeService,
    private readonly authz: AuthzService,
  ) {}

  @Post()
  async create(
    @Req() request: AuthenticatedRequest,
    @Body(new ZodValidationPipe(CreateUserSchema)) createUserDto: CreateUserDto,
  ) {
    await this.authz.assertAdmin(request.clerkUserId);
    return this.usersService.create(createUserDto);
  }

  @Post('me')
  resolveMe(
    @Req() request: AuthenticatedRequest,
    @Body(new ZodValidationPipe(ResolveMeSchema)) body: ResolveMeDto,
  ) {
    return this.usersService.findOrCreateByClerkId(
      request.clerkUserId,
      body.name,
    );
  }

  // Called after the user links (or unlinks) Discord in Clerk.
  @Post('me/discord/sync')
  syncDiscord(@Req() request: AuthenticatedRequest) {
    return this.usersService.syncDiscordIdentity(request.clerkUserId);
  }

  // The answer to "torneo o análisis", and later the switch to analysis.
  @Put('me/purpose')
  async setPurpose(
    @Req() request: AuthenticatedRequest,
    @Body(new ZodValidationPipe(SetPurposeSchema))
    body: z.infer<typeof SetPurposeSchema>,
  ) {
    const userId = await this.authz.resolveUserId(request.clerkUserId);
    return this.accountPurpose.setPurpose(userId, body.purpose);
  }

  @Get('me/analysis-lock')
  async analysisLock(@Req() request: AuthenticatedRequest) {
    const userId = await this.authz.resolveUserId(request.clerkUserId);
    return { lock: await this.accountPurpose.analysisLock(userId) };
  }

  @Get()
  async findAll(@Req() request: AuthenticatedRequest) {
    await this.authz.assertAdmin(request.clerkUserId);
    return this.usersService.findAll();
  }

  @Get(':id')
  async findOne(@Req() request: AuthenticatedRequest, @Param('id') id: string) {
    await this.authz.assertUserOwnership(id, request.clerkUserId);
    return this.usersService.findOne(id);
  }

  @Get(':id/dashboard')
  async getDashboard(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    await this.authz.assertUserOwnership(id, request.clerkUserId);
    return this.usersService.getUserDashboard(id);
  }

  @Post(':id/onboarding-complete')
  async completeOnboarding(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    await this.authz.assertUserOwnership(id, request.clerkUserId);
    return this.usersService.markOnboardingCompleted(id);
  }

  @Patch(':id')
  async update(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdateUserSchema)) updateUserDto: UpdateUserDto,
  ) {
    await this.authz.assertUserOwnership(id, request.clerkUserId);
    return this.usersService.update(id, updateUserDto);
  }

  @Delete(':id')
  async remove(@Req() request: AuthenticatedRequest, @Param('id') id: string) {
    await this.authz.assertUserOwnership(id, request.clerkUserId);
    return this.usersService.remove(id);
  }
}
