import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ModerationModule } from '../moderation/moderation.module';
import { BracketService } from './bracket.service';
import { ELIGIBILITY_RULES } from './eligibility/eligibility-rule';
import { EligibilityService } from './eligibility/eligibility.service';
import { RankCapRule } from './eligibility/rank-cap.rule';
import { FreeAgentsService } from './free-agents.service';
import { TeamReviewService } from './team-review.service';
import { TeamsService } from './teams.service';
import { TournamentEntryService } from './tournament-entry.service';
import { TournamentsController } from './tournaments.controller';
import { TournamentsService } from './tournaments.service';

@Module({
  imports: [AuthModule, ModerationModule],
  controllers: [TournamentsController],
  providers: [
    TournamentsService,
    TournamentEntryService,
    TeamsService,
    FreeAgentsService,
    TeamReviewService,
    BracketService,
    EligibilityService,
    // Every entry check a player goes through. The smurf criteria go here.
    { provide: ELIGIBILITY_RULES, useValue: [new RankCapRule()] },
  ],
})
export class TournamentsModule {}
