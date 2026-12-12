import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { z } from 'zod';
import { AuthzService } from '../auth/authz.service';
import type { AuthenticatedRequest } from '../auth/clerk-auth.guard';
import { Public } from '../auth/public.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { BracketService } from './bracket.service';
import { FreeAgentsService } from './free-agents.service';
import { TeamReviewService } from './team-review.service';
import { TeamsService } from './teams.service';
import {
  AddFreeAgentsSchema,
  CreateTeamSchema,
  CreateTournamentSchema,
  FormTeamSchema,
  FreeAgentSchema,
  JoinTeamSchema,
  RecordResultSchema,
  ReviewTeamSchema,
  type CreateTeamInput,
  type CreateTournamentInput,
  type FormTeamInput,
  type FreeAgentInput,
  type RecordResultInput,
  type ReviewTeamInput,
} from './tournaments.schemas';
import { TournamentsService } from './tournaments.service';

// Who may act on a tournament, team or match is checked inside the services.
@Controller('tournaments')
export class TournamentsController {
  constructor(
    private readonly authz: AuthzService,
    private readonly tournaments: TournamentsService,
    private readonly teams: TeamsService,
    private readonly freeAgents: FreeAgentsService,
    private readonly review: TeamReviewService,
    private readonly bracket: BracketService,
  ) {}

  private me(request: AuthenticatedRequest) {
    return this.authz.resolveUserId(request.clerkUserId);
  }

  // ─── Public: the tournament page works without an account ───────────

  @Public()
  @Get('open')
  listOpen() {
    return this.tournaments.listOpen();
  }

  @Public()
  @Get('by-slug/:slug')
  getPublic(@Param('slug') slug: string, @Query('acceso') code?: string) {
    return this.tournaments.getPublic(slug, code);
  }

  @Public()
  @Get('invites/:code')
  getInvite(@Param('code') code: string) {
    return this.teams.getInvite(code);
  }

  // ─── Signed-in players ───────────────────────────────────────────────

  @Get('me')
  async mine(@Req() request: AuthenticatedRequest) {
    const userId = await this.me(request);
    const [isCreator, created, teams, freeAgent] = await Promise.all([
      this.tournaments.isApprovedCreator(userId),
      this.tournaments.listMine(userId),
      this.teams.listMine(userId),
      this.freeAgents.listMine(userId),
    ]);
    return { isCreator, created, teams, freeAgent };
  }

  @Post('by-slug/:slug/teams')
  async createTeam(
    @Req() request: AuthenticatedRequest,
    @Param('slug') slug: string,
    @Body(new ZodValidationPipe(CreateTeamSchema)) body: CreateTeamInput,
  ) {
    return this.teams.create(slug, await this.me(request), body);
  }

  @Post('by-slug/:slug/free-agents')
  async signUpFreeAgent(
    @Req() request: AuthenticatedRequest,
    @Param('slug') slug: string,
    @Body(new ZodValidationPipe(FreeAgentSchema)) body: FreeAgentInput,
  ) {
    return this.freeAgents.signUp(slug, await this.me(request), body);
  }

  @Delete('free-agents/:id')
  async withdrawFreeAgent(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.freeAgents.withdraw(id, await this.me(request));
  }

  @Post('invites/:code/join')
  async join(
    @Req() request: AuthenticatedRequest,
    @Param('code') code: string,
    @Body(new ZodValidationPipe(JoinTeamSchema))
    body: z.infer<typeof JoinTeamSchema>,
  ) {
    return this.teams.join(code, await this.me(request), body.accountId);
  }

  @Delete('members/:memberId')
  async removeMember(
    @Req() request: AuthenticatedRequest,
    @Param('memberId') memberId: string,
  ) {
    return this.teams.removeMember(memberId, await this.me(request));
  }

  @Delete('teams/:teamId')
  async removeTeam(
    @Req() request: AuthenticatedRequest,
    @Param('teamId') teamId: string,
  ) {
    return this.teams.removeTeam(teamId, await this.me(request));
  }

  // ─── Creators ────────────────────────────────────────────────────────

  @Post()
  async create(
    @Req() request: AuthenticatedRequest,
    @Body(new ZodValidationPipe(CreateTournamentSchema))
    body: CreateTournamentInput,
  ) {
    return this.tournaments.create(await this.me(request), body);
  }

  @Delete(':id')
  async remove(@Req() request: AuthenticatedRequest, @Param('id') id: string) {
    return this.tournaments.remove(id, await this.me(request));
  }

  @Get(':id/review')
  async listForReview(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.review.list(id, await this.me(request));
  }

  @Post('teams/:teamId/review')
  async decide(
    @Req() request: AuthenticatedRequest,
    @Param('teamId') teamId: string,
    @Body(new ZodValidationPipe(ReviewTeamSchema)) body: ReviewTeamInput,
  ) {
    return this.review.decide(teamId, await this.me(request), body);
  }

  @Post(':id/free-agents/team')
  async formTeam(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(FormTeamSchema)) body: FormTeamInput,
  ) {
    return this.freeAgents.formTeam(id, await this.me(request), body);
  }

  @Post('teams/:teamId/free-agents')
  async addFreeAgents(
    @Req() request: AuthenticatedRequest,
    @Param('teamId') teamId: string,
    @Body(new ZodValidationPipe(AddFreeAgentsSchema))
    body: z.infer<typeof AddFreeAgentsSchema>,
  ) {
    return this.freeAgents.addToTeam(
      teamId,
      await this.me(request),
      body.freeAgentIds,
    );
  }

  @Post(':id/bracket')
  async generateBracket(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.bracket.generate(id, await this.me(request));
  }

  @Post('matches/:matchId/result')
  async recordResult(
    @Req() request: AuthenticatedRequest,
    @Param('matchId') matchId: string,
    @Body(new ZodValidationPipe(RecordResultSchema)) body: RecordResultInput,
  ) {
    return this.bracket.recordResult(matchId, await this.me(request), body);
  }
}
