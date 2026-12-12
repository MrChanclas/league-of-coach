import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ModerationModule } from '../moderation/moderation.module';
import { RankSnapshotsModule } from '../rank-snapshots/rank-snapshots.module';
import { RiotModule } from '../riot/riot.module';
import { AntiSmurfRule } from './anti-smurf/anti-smurf.rule';
import { EntryRefreshService } from './anti-smurf/entry-refresh.service';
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
  imports: [AuthModule, ModerationModule, RiotModule, RankSnapshotsModule],
  controllers: [TournamentsController],
  providers: [
    TournamentsService,
    TournamentEntryService,
    EntryRefreshService,
    TeamsService,
    FreeAgentsService,
    TeamReviewService,
    BracketService,
    EligibilityService,
    // Every entry check a player goes through.
    {
      provide: ELIGIBILITY_RULES,
      useValue: [new RankCapRule(), new AntiSmurfRule()],
    },
  ],
})
export class TournamentsModule {}
