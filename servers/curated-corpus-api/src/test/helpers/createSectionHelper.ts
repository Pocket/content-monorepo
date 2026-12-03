import { Prisma, PrismaClient, Section } from '.prisma/client';
import { faker } from '@faker-js/faker';

import { ScheduledSurfacesEnum, ActivitySource, IABMetadata } from 'content-common';

// optional information you can provide when creating an section
export interface CreateSectionHelperOptionalInput {
  createSource?: ActivitySource;
  externalId?: string;
  scheduledSurfaceGuid?: ScheduledSurfacesEnum;
  iab?: IABMetadata,
  title?: string;
  description?: string;
  active?: boolean;
  disabled?: boolean;
  heroTitle?: string;
  heroDescription?: string;
  startDate?: Date;
  endDate?: Date;
  autoUpdateMetadata?: boolean;
}

// create an array of scheduled surface guids for random selection
const scheduledSurfaceGuids = Object.values(ScheduledSurfacesEnum).map(
  (value) => value,
);

/**
 * A helper function that creates a sample section for testing or local development.
 * @param prisma
 * @param data
 */
export async function createSectionHelper(
  prisma: PrismaClient,
  data: CreateSectionHelperOptionalInput,
): Promise<Section> {
  const createSectionDefaults = {
    createSource: faker.helpers.arrayElement([
      ActivitySource.MANUAL,
      ActivitySource.ML,
    ]),
    externalId: faker.string.uuid(),
    scheduledSurfaceGuid: faker.helpers.arrayElement(scheduledSurfaceGuids),
    title: faker.lorem.sentence(10),
    active: true,
    disabled: false
  };

  const inputs: Prisma.SectionCreateInput = {
    ...createSectionDefaults,
    ...data,
  };

  return await prisma.section.create({
    data: inputs,
  });
}
