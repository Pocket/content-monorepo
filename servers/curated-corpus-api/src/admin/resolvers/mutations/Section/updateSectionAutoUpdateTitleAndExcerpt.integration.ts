import { print } from 'graphql';
import request from 'supertest';

import { ApolloServer } from '@apollo/server';
import { PrismaClient } from '.prisma/client';

import {
  ActivitySource,
  MozillaAccessGroup,
  ScheduledSurfacesEnum,
} from 'content-common';

import { client } from '../../../../database/client';
import { clearDb, createSectionHelper } from '../../../../test/helpers';
import { ACCESS_DENIED_ERROR } from '../../../../shared/types';
import { UPDATE_SECTION_AUTO_UPDATE_TITLE_AND_EXCERPT } from '../sample-mutations.gql';
import { startServer } from '../../../../express';
import { IAdminContext } from '../../../context';

describe('mutations: Section (updateSectionAutoUpdateTitleAndExcerpt)', () => {
  let app: Express.Application;
  let db: PrismaClient;
  let graphQLUrl: string;
  let server: ApolloServer<IAdminContext>;

  const headers = {
    name: 'Test User',
    username: 'test.user@test.com',
    groups: `group1,group2,${MozillaAccessGroup.SCHEDULED_SURFACE_CURATOR_FULL}`,
  };

  beforeAll(async () => {
    // port 0 tells express to dynamically assign an available port
    ({ app, adminServer: server, adminUrl: graphQLUrl } = await startServer(0));
    db = client();
  });

  afterAll(async () => {
    await server.stop();
    await clearDb(db);
    await db.$disconnect();
  });

  beforeEach(async () => {
    await createSectionHelper(db, {
      externalId: 'sports',
      createSource: ActivitySource.ML,
      scheduledSurfaceGuid: ScheduledSurfacesEnum.NEW_TAB_EN_US,
      active: true,
    });
  });

  afterEach(async () => {
    await clearDb(db);
  });

  it('should turn on autoUpdateTitleAndExcerpt', async () => {
    const result = await request(app)
      .post(graphQLUrl)
      .set(headers)
      .send({
        query: print(UPDATE_SECTION_AUTO_UPDATE_TITLE_AND_EXCERPT),
        variables: {
          data: { externalId: 'sports', autoUpdateTitleAndExcerpt: true },
        },
      });

    expect(result.body.errors).toBeUndefined();
    expect(
      result.body.data?.updateSectionAutoUpdateTitleAndExcerpt
        .autoUpdateTitleAndExcerpt,
    ).toBe(true);
  });

  it('should fail if the Section does not exist', async () => {
    const result = await request(app)
      .post(graphQLUrl)
      .set(headers)
      .send({
        query: print(UPDATE_SECTION_AUTO_UPDATE_TITLE_AND_EXCERPT),
        variables: {
          data: { externalId: 'missing', autoUpdateTitleAndExcerpt: true },
        },
      });

    expect(result.body.errors?.[0].extensions?.code).toEqual('NOT_FOUND');
  });

  it('should fail if the user cannot write to the surface', async () => {
    const result = await request(app)
      .post(graphQLUrl)
      .set({ ...headers, groups: 'group1' })
      .send({
        query: print(UPDATE_SECTION_AUTO_UPDATE_TITLE_AND_EXCERPT),
        variables: {
          data: { externalId: 'sports', autoUpdateTitleAndExcerpt: true },
        },
      });

    expect(result.body.errors?.[0].message).toContain(ACCESS_DENIED_ERROR);
  });
});
