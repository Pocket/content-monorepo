-- AlterTable
ALTER TABLE `Section` ADD COLUMN `autoUpdateTitleAndExcerpt` BOOLEAN NOT NULL DEFAULT false;

-- Turn it on for the enabled ML Sections in the feeds editorial chose in
-- https://mozilla-hub.atlassian.net/browse/HNT-4029. The feed id is the
-- externalId before any locale or experiment suffix, such as 'sports' in
-- 'sports__exp5050__lDE_DE'.
UPDATE `Section` SET `autoUpdateTitleAndExcerpt` = true
WHERE `createSource` = 'ML' AND `active` = true AND `disabled` = false AND (
  (`scheduledSurfaceGuid` = 'NEW_TAB_EN_US' AND SUBSTRING_INDEX(`externalId`, '__', 1) IN (
    'arts', 'business', 'education-science', 'government', 'headlines',
    'health', 'mlb', 'movies', 'music', 'nba', 'nfl', 'nhl', 'soccer',
    'sports', 'tech', 'tv'
  ))
  OR (`scheduledSurfaceGuid` <> 'NEW_TAB_EN_US' AND SUBSTRING_INDEX(`externalId`, '__', 1) IN (
    'arts', 'government', 'headlines', 'sports'
  ))
);
