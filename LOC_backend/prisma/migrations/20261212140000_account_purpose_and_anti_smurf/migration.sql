-- AlterTable
ALTER TABLE "LolAccount" ADD COLUMN     "entryCheckedAt" TIMESTAMP(3),
ADD COLUMN     "rankedInactivity" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "accountPurpose" TEXT;

-- Everyone who registered before the question existed came for the analysis.
UPDATE "User" SET "accountPurpose" = 'analysis';
