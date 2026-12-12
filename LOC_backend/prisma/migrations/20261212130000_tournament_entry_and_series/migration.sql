-- AlterTable
ALTER TABLE "Tournament" ADD COLUMN     "accessCode" TEXT,
ADD COLUMN     "bestOf" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "entryMode" TEXT NOT NULL DEFAULT 'open',
ADD COLUMN     "finalBestOf" INTEGER NOT NULL DEFAULT 3;

-- AlterTable
ALTER TABLE "TournamentMatch" ADD COLUMN     "scoreA" INTEGER,
ADD COLUMN     "scoreB" INTEGER;

-- CreateTable
CREATE TABLE "TournamentFreeAgent" (
    "id" TEXT NOT NULL,
    "tournamentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "roles" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TournamentFreeAgent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TournamentFreeAgent_userId_idx" ON "TournamentFreeAgent"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "TournamentFreeAgent_tournamentId_userId_key" ON "TournamentFreeAgent"("tournamentId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "TournamentFreeAgent_tournamentId_accountId_key" ON "TournamentFreeAgent"("tournamentId", "accountId");

-- CreateIndex
CREATE UNIQUE INDEX "Tournament_accessCode_key" ON "Tournament"("accessCode");

-- AddForeignKey
ALTER TABLE "TournamentFreeAgent" ADD CONSTRAINT "TournamentFreeAgent_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentFreeAgent" ADD CONSTRAINT "TournamentFreeAgent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentFreeAgent" ADD CONSTRAINT "TournamentFreeAgent_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "LolAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

